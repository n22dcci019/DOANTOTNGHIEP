import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { sql, type Transaction } from 'kysely';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, type ApiRequest } from '../../../../libs/api/errors.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import { resolveEffectiveConnectionState } from '../../../../libs/device-connection.js';
import {
  callWindowSeconds, dispatchStatus, escalationTopic, liveDevice, manualCallTopic,
} from '../../../../libs/dispatch-call.js';

type Principal = NonNullable<ApiRequest['principal']>;

async function recentCall(tx: Transaction<DB>, deviceId: string) {
  const call = await tx.selectFrom('outbox_events as o')
    .select([
      'o.attempts', 'o.last_error', 'o.status',
      sql<string>`o.payload->>'call_id'`.as('call_id'),
      sql<number>`extract(epoch from clock_timestamp() - o.created_at)::float8`.as('age'),
      sql<string | null>`(select e.payload->'payload'->>'state' from public.device_events e
        where e.device_id = ${deviceId}::uuid and e.type = 'voice_call_status'
          and e.received_at >= o.created_at
          and e.payload->'payload'->>'call_id' = o.payload->>'call_id'
        order by coalesce(e.measured_at, e.received_at) desc, e.received_at desc, e.id desc limit 1)`.as('report'),
    ])
    .where('o.topic', '=', manualCallTopic)
    .where(sql<boolean>`o.payload->>'device_id' = ${deviceId}`)
    .where('o.created_at', '>', sql<Date>`clock_timestamp() - interval '2 minutes'`)
    .orderBy('o.id', 'desc').limit(1).executeTakeFirst();
  return call ? dispatchStatus(call) : { call_id: null, state: 'idle', active: false };
}

@Injectable()
export class DispatchCallService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async latest(principal: Principal, id: string) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    return asService(this.db, tx => recentCall(tx, id));
  }

  async start(principal: Principal, id: string) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      // Serialize clicks from different tabs and operators on the same modem.
      const device = await tx.selectFrom('devices')
        .select(['id', 'device_code', 'status', 'is_simulated'])
        .where('id', '=', id).forUpdate().executeTakeFirst();
      if (!device) throw new ApiError('NOT_FOUND');
      if (device.device_code !== liveDevice || device.is_simulated || device.status !== 'active') {
        throw new ApiError('UNPROCESSABLE');
      }

      const previous = await recentCall(tx, device.id);
      if (previous.active) return previous;
      const state = await tx.selectFrom('device_latest_state')
        .select(['connection_state', 'last_received_at', 'updated_at'])
        .where('device_id', '=', device.id).executeTakeFirst();
      const issued = (await sql<{ now: Date }>`select clock_timestamp() as now`.execute(tx)).rows[0].now;
      if (resolveEffectiveConnectionState({
        connectionState: state?.connection_state, lastReceivedAt: state?.last_received_at,
        updatedAt: state?.updated_at, nowMs: issued.getTime(),
      }) !== 'online') throw new ApiError('UNPROCESSABLE');

      // Give the scheduled alert priority over a manual request on the same SIM.
      const escalation = await tx.selectFrom('outbox_events')
        .select('id').where('topic', '=', escalationTopic).where('status', '=', 'pending')
        .where(sql<boolean>`payload->>'stage' = 'call'`)
        .where(sql<boolean>`(payload->>'due')::timestamptz between
          clock_timestamp() - ${callWindowSeconds} * interval '1 second' and
          clock_timestamp() + ${callWindowSeconds} * interval '1 second'`)
        .executeTakeFirst();
      if (escalation) throw new ApiError('CONFLICT');

      const payload = { device_id: device.id, call_id: randomUUID() };
      await tx.insertInto('outbox_events').values({
        topic: manualCallTopic, payload, created_at: issued, available_at: issued,
      }).execute();
      await tx.insertInto('audit_logs').values({
        action: 'devices.dispatch_call', entity: 'devices', entity_id: device.id,
        actor_id: principal.userId, payload, created_at: issued,
      }).execute();
      return { call_id: payload.call_id, state: 'queued', active: true };
    });
  }
}
