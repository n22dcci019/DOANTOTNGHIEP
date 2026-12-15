import { Inject, Injectable } from '@nestjs/common';
import { createCipheriv, randomBytes, randomUUID } from 'node:crypto';
import { sql, type Transaction } from 'kysely';
import { asService } from '../../../../libs/api/auth.js';
import { ApiError, type ApiRequest } from '../../../../libs/api/errors.js';
import { DATABASE, type Database } from '../../../../libs/database/database.module.js';
import type { DB } from '../../../../libs/database/schema.js';
import { networkRequest, networkSnapshot, networkTypes } from '../../../../libs/network.js';
import { resolveEffectiveConnectionState } from '../../../../libs/device-connection.js';

type Principal = NonNullable<ApiRequest['principal']>;

function deviceKey(code: string) {
  const key = process.env['NETWORK_KEY_' + code.replaceAll('-', '_')];
  return key && /^[a-f0-9]{64}$/i.test(key) ? Buffer.from(key, 'hex') : null;
}

// Only ciphertext travels through the command table, worker and MQTT broker.
// The authenticated header binds each request to one device and lifetime.
export function sealNetworkCommand(code: string, data: unknown, issued: Date) {
  const parsed = networkRequest.safeParse(data);
  if (!parsed.success) throw new ApiError('VALIDATION_FAILED');
  const { type, ...parameters } = parsed.data;
  const key = deviceKey(code);
  if (!key) throw new ApiError('UNPROCESSABLE');
  const commandId = randomUUID();
  const ttl = type === 'set_wifi' || type === 'set_network_mode' ? 120000 : 30000;
  const expires = new Date(issued.getTime() + ttl);
  const header = {
    schema_version: 1, device_code: code, command_id: commandId, type,
    issued_at: issued.toISOString(), expires_at: expires.toISOString(),
  };
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from([code, commandId, type, header.issued_at, header.expires_at].join('|')));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(parameters)), cipher.final()]);
  const box = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
  return { expires, payload: { ...header, box } };
}

// Both temperature endpoints can supersede existing control commands. A network
// trial may already be running offline and must finish before another mutation.
export async function checkNetworkIdle(tx: Transaction<DB>, id: string) {
  const pending = await tx.selectFrom('device_commands').select('id')
    .where('device_id', '=', id).where('type', 'in', networkTypes)
    .where('status', 'in', ['queued', 'sent']).where('expires_at', '>', sql<Date>`clock_timestamp()`)
    .executeTakeFirst();
  if (pending) throw new ApiError('CONFLICT');
}

@Injectable()
export class NetworkService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async read(principal: Principal, id: string) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      const device = await tx.selectFrom('devices as d')
        .leftJoin('device_latest_state as s', 's.device_id', 'd.id')
        .select(['d.device_code', 'd.status', 'd.is_simulated', 's.connection_state', 's.last_received_at', 's.updated_at'])
        .where('d.id', '=', id).executeTakeFirst();
      if (!device) throw new ApiError('NOT_FOUND');
      const event = await tx.selectFrom('device_events')
        .select(['received_at', sql<unknown>`payload->'payload'`.as('report')])
        .where('device_id', '=', id).where('type', '=', 'network_status')
        .orderBy('received_at', 'desc').orderBy('id', 'desc').limit(1).executeTakeFirst();
      const report = networkSnapshot.safeParse(event?.report);
      const command = await tx.selectFrom('device_commands as c')
        .select(['c.command_id', 'c.type', 'c.expires_at', 'c.failure_reason',
          sql<string>`case when c.status in ('queued', 'sent') and c.expires_at <= clock_timestamp()
            then 'timed_out' else c.status end`.as('status'),
          sql<string | null>`(select reason from device_command_acks a where a.command_id=c.id
            order by a.received_at asc limit 1)`.as('reason')])
        .where('c.device_id', '=', id).where('c.type', 'in', networkTypes)
        .orderBy('c.issued_at', 'desc').orderBy('c.id', 'desc').limit(1).executeTakeFirst();
      return {
        configured: device.status === 'active' && !device.is_simulated && !!deviceKey(device.device_code),
        online: resolveEffectiveConnectionState({
          connectionState: device.connection_state, lastReceivedAt: device.last_received_at,
          updatedAt: device.updated_at, isSimulated: device.is_simulated,
        }) === 'online',
        received_at: event?.received_at ?? null, report: report.success ? report.data : null,
        command: command ?? null,
      };
    });
  }

  async enqueue(principal: Principal, id: string, body: unknown) {
    if (principal.roleCode !== 'admin') throw new ApiError('FORBIDDEN');
    return asService(this.db, async tx => {
      const device = await tx.selectFrom('devices').select(['device_code', 'status', 'is_simulated'])
        .where('id', '=', id).forUpdate().executeTakeFirst();
      if (!device) throw new ApiError('NOT_FOUND');
      if (device.is_simulated || device.status !== 'active') throw new ApiError('UNPROCESSABLE');
      const issued = (await sql<{ now: Date }>`select clock_timestamp() as now`.execute(tx)).rows[0].now;
      const { payload, expires } = sealNetworkCommand(device.device_code, body, issued);
      await tx.updateTable('device_commands')
        .set({ status: 'timed_out', failure_reason: 'expired', updated_at: issued })
        .where('device_id', '=', id).where('status', 'in', ['queued', 'sent'])
        .where('expires_at', '<=', issued).execute();
      const busy = await tx.selectFrom('device_commands').select('id')
        .where('device_id', '=', id).where('status', 'in', ['queued', 'sent']).executeTakeFirst();
      if (busy) throw new ApiError('CONFLICT');

      const metadata = { command_id: payload.command_id, device_id: id };
      await tx.insertInto('device_commands').values({
        ...metadata, type: payload.type, payload, issued_by: principal.userId, status: 'queued',
        issued_at: issued, expires_at: expires,
      }).execute();
      await tx.insertInto('outbox_events').values({
        topic: 'device_command.enqueued', payload: metadata, status: 'pending',
      }).execute();
      await tx.insertInto('audit_logs').values({
        action: 'device_commands.' + payload.type, entity: 'device_commands', entity_id: payload.command_id,
        actor_id: principal.userId, payload: metadata, created_at: issued,
      }).execute();
      return { ...metadata, type: payload.type, status: 'queued', expires_at: expires };
    });
  }
}
