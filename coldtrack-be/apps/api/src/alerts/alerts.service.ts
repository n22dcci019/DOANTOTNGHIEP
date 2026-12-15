import { Inject, Injectable } from '@nestjs/common';
import { sql, type Transaction } from 'kysely';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, assertVersion, type ApiRequest } from '../../../../libs/api/errors.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import type { AlertVersionDto, NotificationsQueryDto, ResolveAlertDto } from './alerts.dto.js';

type Principal = NonNullable<ApiRequest['principal']>;

@Injectable()
export class AlertsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  private scoped(tx: Transaction<DB>, principal: Principal) {
    let query = tx.selectFrom('alerts').selectAll('alerts');
    // Match the existing alerts_scoped_read / customer_owns_alert_trip policy.
    if (principal.roleCode === 'driver') query = query.where(sql<boolean>`exists (
      select 1 from public.trips t where t.id=alerts.trip_id and t.driver_id=${principal.userId}::uuid)`);
    else if (principal.roleCode === 'customer') query = query.where(sql<boolean>`exists (
      select 1 from public.trips t join public.shipments s on s.id=t.shipment_id
      where t.id=alerts.trip_id and s.customer_id=${principal.userId}::uuid)`);
    else if (principal.roleCode !== 'admin') query = query.where(sql<boolean>`false`);
    return query;
  }

  private audit(tx: Transaction<DB>, principal: Principal, action: string, entity: string, id: string, payload: Record<string, string | number>) {
    return tx.insertInto('audit_logs').values({ actor_id: principal.userId, action, entity, entity_id: id,
      created_at: sql<Date>`now()`, payload }).execute();
  }

  async list(principal: Principal, status?: string) {
    return asService(this.db, tx => {
      let query = this.scoped(tx, principal);
      if (status !== undefined) query = query.where('status', '=', status);
      return query.orderBy('opened_at', 'desc').orderBy('id', 'desc').execute();
    });
  }

  async get(principal: Principal, id: string) {
    return asService(this.db, async tx => {
      const alert = await this.scoped(tx, principal).where('alerts.id', '=', id).executeTakeFirst();
      if (!alert) throw new ApiError('NOT_FOUND');
      const events = await tx.selectFrom('alert_events').selectAll().where('alert_id', '=', id)
        .orderBy('created_at').orderBy('id').execute();
      return { ...alert, alert_events: events };
    });
  }

  async transition(principal: Principal, id: string, action: 'acknowledge' | 'resolve', body: AlertVersionDto | ResolveAlertDto) {
    return asService(this.db, async tx => {
      // Required order: lock -> scope/role -> transition -> version -> writes.
      const alert = await tx.selectFrom('alerts').selectAll().where('id', '=', id).forUpdate().executeTakeFirst();
      if (!alert) throw new ApiError('NOT_FOUND');
      if (!(await this.scoped(tx, principal).where('alerts.id', '=', id).executeTakeFirst())) throw new ApiError('NOT_FOUND');
      if (action === 'resolve' ? principal.roleCode !== 'admin' : !['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('FORBIDDEN');
      if (action === 'acknowledge' ? alert.status !== 'open' : !['open', 'acknowledged'].includes(alert.status)) throw new ApiError('UNPROCESSABLE');
      assertVersion(alert, body.version);
      const resolved = action === 'resolve';
      const note = resolved ? (body as ResolveAlertDto).resolution_note.trim() : undefined;
      const updated = await tx.updateTable('alerts').set({
        ...(resolved ? { status: 'resolved', resolved_at: sql<Date>`now()`, resolved_by: principal.userId, resolution_note: note }
          : { status: 'acknowledged', acknowledged_at: sql<Date>`now()`, acknowledged_by: principal.userId }),
        version: sql<number>`version + 1`,
      }).where('id', '=', id).where('version', '=', body.version).returningAll().executeTakeFirstOrThrow();
      const eventType = resolved ? 'resolved' : 'acknowledged';
      await tx.insertInto('alert_events').values({ alert_id: id, event_type: eventType, actor_id: principal.userId,
        created_at: sql<Date>`now()`, payload: { version: updated.version, ...(resolved ? { resolution_note: note! } : {}) } }).execute();
      await this.audit(tx, principal, `alerts.${action}`, 'alerts', id, { from_status: alert.status, status: updated.status, version: updated.version });
      return updated;
    });
  }

  async activeAlerts(principal: Principal) {
    if (!['admin', 'driver'].includes(principal.roleCode)) throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      const result = await sql<{
        id: string; title: string; body: string; alert_id: string; version: number; created_at: Date;
      }>`
        with latest as (
        select distinct on (a.id) n.id,n.title,n.body,a.id as alert_id,a.version,n.created_at,n.read_at
        from public.notifications n
        join public.alerts a on a.id::text=n.payload->>'alert_id' and a.version::text=n.payload->>'version'
        join public.trips t on t.id=a.trip_id and t.device_id=a.device_id
        join public.devices d on d.id=t.device_id
        where n.user_id=${principal.userId}::uuid and n.type in ('alert.opened','alert.reminder')
          and (${principal.roleCode === 'admin'} or t.driver_id=${principal.userId}::uuid)
          and t.status='in_transit' and not d.is_simulated and d.status='active'
          and a.status='open' and a.recovered_at is null and a.resolved_at is null
        order by a.id,n.created_at desc,n.id desc)
        select id,title,body,alert_id,version,created_at from latest
        where read_at is null order by created_at desc`.execute(tx);
      return result.rows;
    });
  }

  private cursor(value: string) {
    try {
      if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error();
      const decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Record<string, unknown>;
      if (Object.keys(decoded).sort().join(',') !== 'created_at,id' || typeof decoded.id !== 'string' ||
        !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(decoded.id) || typeof decoded.created_at !== 'string' ||
        !/^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(decoded.created_at) || !Number.isFinite(Date.parse(decoded.created_at)) ||
        new Date(decoded.created_at).toISOString() !== decoded.created_at.replace(/(\.\d{3})\d{3}Z$/, '$1Z')) throw new Error();
      return { id: decoded.id, created_at: decoded.created_at };
    } catch { throw new ApiError('VALIDATION_FAILED'); }
  }

  async notifications(principal: Principal, query: NotificationsQueryDto) {
    const cursor = query.cursor === undefined ? undefined : this.cursor(query.cursor);
    return asService(this.db, async tx => {
      let rows = tx.selectFrom('notifications').selectAll().select(sql<string>`
        to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`.as('cursor_time'))
        .where('user_id', '=', principal.userId);
      if (cursor) rows = rows.where(sql<boolean>`(created_at,id)<(${cursor.created_at}::timestamptz,${cursor.id}::uuid)`);
      const found = await rows.orderBy('created_at', 'desc').orderBy('id', 'desc').limit(query.limit + 1).execute();
      const page = found.slice(0, query.limit); const last = page.at(-1);
      return { items: page.map(({ cursor_time, ...item }) => { void cursor_time; return item; }),
        next_cursor: found.length > query.limit && last ? Buffer.from(JSON.stringify({ created_at: last.cursor_time, id: last.id })).toString('base64url') : null };
    });
  }

  async read(principal: Principal, id: string) {
    return asService(this.db, async tx => {
      const notification = await tx.selectFrom('notifications').selectAll().where('id', '=', id)
        .where('user_id', '=', principal.userId).forUpdate().executeTakeFirst();
      if (!notification) throw new ApiError('NOT_FOUND');
      const updated = notification.read_at === null ? await tx.updateTable('notifications').set({ read_at: sql<Date>`now()` })
        .where('id', '=', id).where('user_id', '=', principal.userId).returningAll().executeTakeFirstOrThrow() : notification;
      await this.audit(tx, principal, 'notifications.mark_read', 'notifications', id, { already_read: notification.read_at === null ? 0 : 1 });
      return updated;
    });
  }
}
