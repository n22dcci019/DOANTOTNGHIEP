import { Inject, Injectable } from '@nestjs/common';
import { sql, type Transaction } from 'kysely';
import { randomUUID } from 'node:crypto';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, assertVersion, type ApiRequest } from '../../../../libs/api/errors.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import type { CreateRelayCommandDto } from './relay-commands.dto.js';

type Principal = NonNullable<ApiRequest['principal']>;
const OFF_BUDGET_SECONDS = 1200;

@Injectable()
export class RelayCommandsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  private async scoped(tx: Transaction<DB>, principal: Principal, id: string) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('NOT_FOUND');
    let query = tx.selectFrom('trips').selectAll().where('id', '=', id);
    if (principal.roleCode === 'driver') query = query.where('driver_id', '=', principal.userId);
    const trip = await query.executeTakeFirst();
    if (!trip) throw new ApiError('NOT_FOUND');
    return trip;
  }

  private audit(tx: Transaction<DB>, action: string, entity: string, id: string, actor: string, payload: Record<string, string | number>) {
    return tx.insertInto('audit_logs').values({ action, entity, entity_id: id, actor_id: actor, payload, created_at: new Date() }).execute();
  }

  async create(principal: Principal, id: string, body: CreateRelayCommandDto) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('FORBIDDEN');
    try {
      return await asService(this.db, async tx => {
        const scope = await this.scoped(tx, principal, id);
        // Consistent parent -> trip -> device order across trip/config/relay APIs.
        const parent = await tx.selectFrom('shipments').select('id').where('id', '=', scope.shipment_id)
          .where('deleted_at', 'is', null).forUpdate().executeTakeFirst();
        let query = tx.selectFrom('trips').selectAll().where('id', '=', id).where('shipment_id', '=', scope.shipment_id);
        if (principal.roleCode === 'driver') query = query.where('driver_id', '=', principal.userId);
        const trip = await query.forUpdate().executeTakeFirst();
        if (!parent || !trip) throw new ApiError('NOT_FOUND');
        if (trip.status !== 'in_transit') throw new ApiError('UNPROCESSABLE');
        assertVersion(trip, body.version);
        await tx.selectFrom('devices').select('id').where('id', '=', trip.device_id).forUpdate().executeTakeFirstOrThrow();
        const fresh = await tx.selectFrom('device_latest_state').select('device_id').where('device_id', '=', trip.device_id)
          .where('last_fresh_sample_at', '>=', sql<Date>`clock_timestamp() - interval '60 seconds'`)
          .where('last_fresh_sample_at', '<=', sql<Date>`clock_timestamp()`).executeTakeFirst();
        if (!fresh) throw new ApiError('UNPROCESSABLE');
        const remaining = OFF_BUDGET_SECONDS - trip.manual_off_issued_seconds;
        if (body.state === 'off' && body.duration_seconds > remaining) {
          throw new ApiError('CONFLICT', { remaining_seconds: remaining });
        }
        const pending = await tx.selectFrom('device_commands').select('id').where('device_id', '=', trip.device_id)
          .where('status', 'in', ['queued', 'sent']).executeTakeFirst();
        if (pending) throw new ApiError('CONFLICT');
        const issued = (await sql<{ now: Date }>`select clock_timestamp() as now`.execute(tx)).rows[0].now;
        const expires = new Date(issued.getTime() + 30000);
        const commandId = randomUUID();
        const payload = { schema_version: 1, command_id: commandId, type: 'set_relay_manual', state: body.state,
          duration_seconds: body.duration_seconds, issued_at: issued.toISOString(), expires_at: expires.toISOString() };
        await tx.insertInto('device_commands').values({ command_id: commandId, device_id: trip.device_id, trip_id: trip.id,
          type: 'set_relay_manual', state: body.state, duration_seconds: body.duration_seconds, payload,
          issued_by: principal.userId, issued_at: issued, expires_at: expires, status: 'queued',
        }).execute();
        const used = trip.manual_off_issued_seconds + (body.state === 'off' ? body.duration_seconds : 0);
        if (body.state === 'off') {
          // This counter is a shared, nonrefundable allocation ledger for admin
          // and driver. Deliberately do NOT increment trips.version (option B).
          await tx.updateTable('trips').set({ manual_off_issued_seconds: sql<number>`manual_off_issued_seconds + ${body.duration_seconds}`,
            updated_at: new Date() }).where('id', '=', trip.id).execute();
          await this.audit(tx, 'trips.allocate_manual_off', 'trips', trip.id, principal.userId,
            { command_id: commandId, duration_seconds: body.duration_seconds, manual_off_issued_seconds: used });
        }
        const outbox = await tx.insertInto('outbox_events').values({ topic: 'device_command.enqueued',
          payload: { command_id: commandId, device_id: trip.device_id }, status: 'pending',
        }).returning('id').executeTakeFirstOrThrow();
        await this.audit(tx, 'device_commands.create_relay', 'device_commands', commandId, principal.userId,
          { trip_id: trip.id, state: body.state, duration_seconds: body.duration_seconds });
        await this.audit(tx, 'outbox_events.create', 'outbox_events', outbox.id, principal.userId, { command_id: commandId });
        return { command_id: commandId, status: 'queued', manual_off_remaining_seconds: OFF_BUDGET_SECONDS - used };
      });
    } catch (error) {
      // The existing partial unique index is the final defense against any
      // producer that does not cooperate with the device row lock.
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') throw new ApiError('CONFLICT');
      throw error;
    }
  }

  async list(principal: Principal, id: string) {
    return asService(this.db, async tx => {
      const trip = await this.scoped(tx, principal, id);
      const commands = await tx.selectFrom('device_commands').select(['command_id', 'state', 'duration_seconds', 'status', 'failure_reason', 'issued_by', 'issued_at', 'expires_at'])
        .where('trip_id', '=', id).where('type', '=', 'set_relay_manual').orderBy('issued_at').orderBy('id').execute();
      return { commands, manual_off_issued_seconds: trip.manual_off_issued_seconds,
        manual_off_remaining_seconds: OFF_BUDGET_SECONDS - trip.manual_off_issued_seconds };
    });
  }
}
