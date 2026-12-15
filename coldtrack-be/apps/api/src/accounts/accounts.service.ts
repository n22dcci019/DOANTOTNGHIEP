import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sql, type Transaction } from 'kysely';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, assertVersion } from '../../../../libs/api/errors.js';
import type {
  AuditLogsQueryDto,
  CreateAccountDto,
  UpdateNotificationPreferencesDto,
  UpdateProfileDto,
  UpdateTemperatureThresholdsDto,
} from './accounts.dto.js';

const isUniqueConflict = (error: unknown) => typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';

@Injectable()
export class AccountsService {
  private authClient?: SupabaseClient;
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly config: ConfigService,
  ) {}

  private auth(): SupabaseClient {
    return this.authClient ??= createClient(this.config.getOrThrow<string>('SUPABASE_URL'),
      this.config.get<string>('SUPABASE_SECRET_KEY') || this.config.getOrThrow<string>('SUPABASE_SERVICE_ROLE_KEY'), {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10000) }) },
      });
  }

  private audit(tx: Transaction<DB>, action: string, entity: string, id: string, actor: string, payload: Record<string, string | number>) {
    return tx.insertInto('audit_logs').values({
      action, entity, entity_id: id, actor_id: actor, payload, created_at: new Date(),
    }).execute();
  }

  async getMe(userId: string) {
    return asService(this.db, async tx => {
      const account = await tx.selectFrom('profiles as p')
        .innerJoin('account_access as a', 'a.user_id', 'p.id')
        .innerJoin('roles as r', 'r.id', 'a.role_id')
        .select(['p.id', 'p.full_name', 'p.phone', 'p.email', 'p.version', 'r.code as role_code', 'a.status'])
        .where('p.id', '=', userId).executeTakeFirst();
      if (account?.status === 'pending') throw new ApiError('ACCOUNT_PENDING');
      if (!account || account.status !== 'active') throw new ApiError('ACCOUNT_INACTIVE');
      return account;
    });
  }

  async createAccount(actorRole: string, body: CreateAccountDto) {
    if (actorRole !== 'admin') throw new ApiError('FORBIDDEN');
    if (body.role === 'admin' || body.role === 'customer') throw new ApiError('VALIDATION_FAILED');
    const role = await asService(this.db, tx => tx.selectFrom('roles').select(['id', 'code'])
      .where('code', '=', body.role).executeTakeFirst());
    if (!role) throw new ApiError('VALIDATION_FAILED');

    let created;
    try {
      created = await this.auth().auth.admin.createUser({
        email: body.email, password: body.password, email_confirm: true,
        app_metadata: { coldtrack_role: role.code },
        user_metadata: { full_name: body.full_name },
      });
    } catch {
      // Do not pass Auth diagnostics or credentials to the exception logger.
      throw new ApiError('INTERNAL');
    }
    if (created.error?.code === 'email_exists' || created.error?.code === 'user_already_exists') {
      throw new ApiError('EMAIL_ALREADY_EXISTS');
    }
    if (created.error || !created.data.user) throw new ApiError('INTERNAL');
    // The Auth trigger owns profile/access provisioning; do not insert twice.
    return { id: created.data.user.id, email: created.data.user.email ?? body.email, role: role.code };
  }

  async updateProfile(userId: string, body: UpdateProfileDto) {
    try {
      return await asService(this.db, async tx => {
        const profile = await tx.selectFrom('profiles').selectAll().where('id', '=', userId).executeTakeFirst();
        if (!profile) throw new ApiError('NOT_FOUND');
        assertVersion(profile, body.version);
        if (body.email !== undefined) {
          const duplicate = await tx.selectFrom('profiles').select('id').where(sql<boolean>`lower(email) = ${body.email.toLowerCase()}`)
            .where('id', '!=', userId).executeTakeFirst();
          if (duplicate) throw new ApiError('CONFLICT');
        }
        const updated = await tx.updateTable('profiles').set({
          ...(body.full_name !== undefined ? { full_name: body.full_name } : {}),
          ...(body.phone !== undefined ? { phone: body.phone } : {}),
          ...(body.email !== undefined ? { email: body.email } : {}),
          version: sql<number>`version + 1`,
        }).where('id', '=', userId).where('version', '=', body.version).returningAll().executeTakeFirst();
        if (!updated) {
          const current = await tx.selectFrom('profiles').select('version').where('id', '=', userId).executeTakeFirstOrThrow();
          throw new ApiError('VERSION_CONFLICT', { current_version: current.version });
        }
        await this.audit(tx, 'profiles.update', 'profiles', userId, userId, { version: updated.version });
        return updated;
      });
    } catch (error) {
      if (isUniqueConflict(error)) throw new ApiError('CONFLICT');
      throw error;
    }
  }


  async setStatus(actor: string, userId: string, status: 'active' | 'suspended') {
    if (status === 'suspended' && actor === userId) throw new ApiError('UNPROCESSABLE');
    return asService(this.db, async tx => {
      const updated = await tx.updateTable('account_access').set({
        status, version: sql<number>`version + 1`,
        ...(status === 'active' ? { activated_by: actor, activated_at: new Date() } : {}),
      }).where('user_id', '=', userId).returning(['user_id', 'status', 'version']).executeTakeFirst();
      if (!updated) throw new ApiError('NOT_FOUND');
      await this.audit(tx, status === 'active' ? 'account.activate' : 'account.suspend', 'account_access', userId, actor, { status });
      return updated;
    });
  }

  async listDrivers(actorRole: string) {
    if (actorRole !== 'admin') throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      const drivers = await tx.selectFrom('profiles as p')
        .innerJoin('account_access as a', 'a.user_id', 'p.id')
        .innerJoin('roles as r', 'r.id', 'a.role_id')
        .select([
          'p.id',
          'p.full_name',
          'p.phone',
          'p.email',
          'a.status',
          'r.code as role_code',
        ])
        .where('r.code', '=', 'driver')
        .orderBy('p.full_name')
        .orderBy('p.id')
        .execute();

      const activeTrips = await tx.selectFrom('trips as t')
        .innerJoin('vehicles as v', 'v.id', 't.vehicle_id')
        .select([
          't.id',
          't.driver_id',
          't.shipment_id',
          't.device_id',
          't.status',
          'v.id as vehicle_id',
          'v.plate as vehicle_plate',
        ])
        .where('t.status', 'in', ['scheduled', 'in_transit'])
        .orderBy('t.departed_at', 'desc')
        .orderBy('t.created_at', 'desc')
        .execute();

      const assignmentByDriver = new Map<string, (typeof activeTrips)[number]>();
      for (const trip of activeTrips) {
        if (!assignmentByDriver.has(trip.driver_id)) {
          assignmentByDriver.set(trip.driver_id, trip);
        }
      }

      return drivers.map(driver => {
        const assigned = assignmentByDriver.get(driver.id);
        return {
          id: driver.id,
          full_name: driver.full_name,
          phone: driver.phone,
          email: driver.email,
          role_code: driver.role_code,
          status: driver.status,
          vehicle: assigned ? { id: assigned.vehicle_id, plate: assigned.vehicle_plate } : null,
          current_trip: assigned ? {
            id: assigned.id,
            status: assigned.status,
            shipment_id: assigned.shipment_id,
            device_id: assigned.device_id,
            vehicle_id: assigned.vehicle_id,
          } : null,
        };
      });
    });
  }

  private auditCursor(value: string) {
    try {
      if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error();
      const decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Record<string, unknown>;
      if (Object.keys(decoded).sort().join(',') !== 'created_at,id' || typeof decoded.id !== 'string' ||
        !/^\d+$/.test(decoded.id) || typeof decoded.created_at !== 'string' ||
        !/^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(decoded.created_at) || !Number.isFinite(Date.parse(decoded.created_at)) ||
        new Date(decoded.created_at).toISOString() !== decoded.created_at.replace(/(\.\d{3})\d{3}Z$/, '$1Z')) throw new Error();
      return { id: decoded.id, created_at: decoded.created_at };
    } catch { throw new ApiError('VALIDATION_FAILED'); }
  }

  async listAuditLogs(actorRole: string, query: AuditLogsQueryDto) {
    if (actorRole !== 'admin') throw new ApiError('FORBIDDEN');
    const cursor = query.cursor === undefined ? undefined : this.auditCursor(query.cursor);
    return asService(this.db, async tx => {
      let rows = tx.selectFrom('audit_logs')
        .selectAll()
        .select(sql<string>`to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`.as('cursor_time'));
      if (cursor) {
        rows = rows.where(sql<boolean>`(created_at, id) < (${cursor.created_at}::timestamptz, ${cursor.id}::bigint)`);
      }
      const found = await rows.orderBy('created_at', 'desc').orderBy('id', 'desc').limit(query.limit + 1).execute();
      const page = found.slice(0, query.limit);
      const last = page.at(-1);
      return {
        items: page.map(({ cursor_time, ...item }) => { void cursor_time; return item; }),
        next_cursor: found.length > query.limit && last
          ? Buffer.from(JSON.stringify({ created_at: last.cursor_time, id: String(last.id) })).toString('base64url')
          : null,
      };
    });
  }

  async getNotificationPreferences(userId: string) {
    return asService(this.db, async tx => {
      const latest = await tx.selectFrom('audit_logs')
        .select('payload')
        .where('entity', '=', 'notification_preferences')
        .where('entity_id', '=', userId)
        .orderBy('created_at', 'desc')
        .orderBy('id', 'desc')
        .limit(1)
        .executeTakeFirst();
      const raw = (latest?.payload ?? null) as Record<string, unknown> | null;
      return {
        email: typeof raw?.email === 'boolean' ? raw.email : true,
        sms: typeof raw?.sms === 'boolean' ? raw.sms : false,
        temperature: typeof raw?.temperature === 'boolean' ? raw.temperature : true,
      };
    });
  }

  async updateNotificationPreferences(userId: string, body: UpdateNotificationPreferencesDto) {
    const next = { email: Boolean(body.email), sms: Boolean(body.sms), temperature: Boolean(body.temperature) };
    return asService(this.db, async tx => {
      await tx.insertInto('audit_logs').values({
        action: 'profiles.update_notifications',
        entity: 'notification_preferences',
        entity_id: userId,
        actor_id: userId,
        payload: next,
        created_at: new Date(),
      }).execute();
      return next;
    });
  }

  async getTemperatureThresholds() {
    return asService(this.db, async tx => {
      const latest = await tx.selectFrom('audit_logs')
        .select('payload')
        .where('entity', '=', 'system_temperature_thresholds')
        .orderBy('created_at', 'desc')
        .orderBy('id', 'desc')
        .limit(1)
        .executeTakeFirst();
      const raw = (latest?.payload ?? null) as Record<string, unknown> | null;
      return {
        min: -25,
        max: 25,
        defaultMin: typeof raw?.defaultMin === 'number' ? raw.defaultMin : -20,
        defaultMax: typeof raw?.defaultMax === 'number' ? raw.defaultMax : -18,
        nearMargin: typeof raw?.nearMargin === 'number' ? raw.nearMargin : 1,
        criticalMargin: typeof raw?.criticalMargin === 'number' ? raw.criticalMargin : 2,
      };
    });
  }

  async updateTemperatureThresholds(actorId: string, actorRole: string, body: UpdateTemperatureThresholdsDto) {
    if (actorRole !== 'admin') throw new ApiError('FORBIDDEN');
    if (body.defaultMin >= body.defaultMax || body.criticalMargin <= body.nearMargin) {
      throw new ApiError('VALIDATION_FAILED');
    }
    const next = {
      min: -25,
      max: 25,
      defaultMin: body.defaultMin,
      defaultMax: body.defaultMax,
      nearMargin: body.nearMargin,
      criticalMargin: body.criticalMargin,
    };
    return asService(this.db, async tx => {
      await tx.insertInto('audit_logs').values({
        action: 'settings.update_thresholds',
        entity: 'system_temperature_thresholds',
        entity_id: actorId,
        actor_id: actorId,
        payload: { ...next, reason: body.reason },
        created_at: new Date(),
      }).execute();
      return next;
    });
  }
}
