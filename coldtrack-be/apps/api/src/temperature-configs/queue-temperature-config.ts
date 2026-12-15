import { randomUUID } from 'node:crypto';
import { sql, type Transaction } from 'kysely';
import type { DB } from '../../../../libs/database/schema.js';
import { checkNetworkIdle } from '../devices/network.service.js';

function audit(tx: Transaction<DB>, action: string, entity: string, id: string, actor: string, payload: Record<string, string | number>) {
  return tx.insertInto('audit_logs').values({ action, entity, entity_id: id, actor_id: actor, payload, created_at: new Date() }).execute();
}

// The caller holds the device lock. Allocate, supersede and enqueue in the same transaction.
export async function queueTemperatureConfig(
  tx: Transaction<DB>,
  actorId: string,
  device: { id: string; next_config_version_no: number },
  tripId: string | null,
  body: { target_min: number; target_max: number },
) {
  await checkNetworkIdle(tx, device.id);
  const latest = await tx.selectFrom('device_latest_state').select('config_version_no')
    .where('device_id', '=', device.id).executeTakeFirst();
  const configVersion = Math.max(device.next_config_version_no, (latest?.config_version_no ?? 0) + 1);
  await tx.updateTable('devices').set({ next_config_version_no: configVersion + 1 }).where('id', '=', device.id).execute();

  const superseded = await tx.updateTable('temperature_config_versions').set({ status: 'superseded',
    version: sql<number>`version + 1`, updated_at: new Date() }).where('device_id', '=', device.id)
    .where('status', 'in', ['approved', 'sent']).returning(['id', 'config_version_no']).execute();
  for (const previous of superseded) await audit(tx, 'temperature_configs.supersede', 'temperature_config_versions', previous.id,
    actorId, { device_id: device.id, config_version_no: previous.config_version_no });

  const failed = await tx.updateTable('device_commands').set({ status: 'failed', failure_reason: 'superseded_command', updated_at: new Date() })
    .where('device_id', '=', device.id).where('status', 'in', ['queued', 'sent']).returning(['command_id']).execute();
  for (const previous of failed) await audit(tx, 'device_commands.supersede', 'device_commands', previous.command_id,
    actorId, { device_id: device.id });

  const issued = (await sql<{ now: Date }>`select clock_timestamp() as now`.execute(tx)).rows[0].now;
  const expires = new Date(issued.getTime() + 30000);
  const config = await tx.insertInto('temperature_config_versions').values({ device_id: device.id, trip_id: tripId,
    config_version_no: configVersion, target_min: body.target_min, target_max: body.target_max,
    status: 'approved', issued_by: actorId, issued_at: issued,
  }).returningAll().executeTakeFirstOrThrow();
  const commandId = randomUUID();
  const payload = { schema_version: 1, command_id: commandId, type: 'set_target_range', config_version_no: configVersion,
    target_min: body.target_min, target_max: body.target_max, issued_at: issued.toISOString(), expires_at: expires.toISOString() };
  await tx.insertInto('device_commands').values({ command_id: commandId, type: 'set_target_range', device_id: device.id,
    trip_id: tripId, config_version_id: config.id, payload, issued_at: issued, expires_at: expires,
    status: 'queued', issued_by: actorId,
  }).execute();
  const outbox = await tx.insertInto('outbox_events').values({ topic: 'device_command.enqueued',
    payload: { command_id: commandId, device_id: device.id }, status: 'pending',
  }).returning('id').executeTakeFirstOrThrow();

  const scope = { device_id: device.id, config_version_no: configVersion };
  if (tripId) {
    await audit(tx, 'temperature_configs.create', 'temperature_config_versions', config.id, actorId,
      { ...scope, trip_id: tripId });
  } else {
    await audit(tx, 'temperature_configs.admin_device_range', 'temperature_config_versions', config.id, actorId,
      { ...scope, target_min: body.target_min, target_max: body.target_max });
  }
  await audit(tx, 'device_commands.create', 'device_commands', commandId, actorId,
    { device_id: device.id, config_version_id: config.id });
  await audit(tx, 'outbox_events.create', 'outbox_events', outbox.id, actorId, { command_id: commandId });
  await audit(tx, 'devices.allocate_config_version', 'devices', device.id, actorId, { config_version_no: configVersion });
  return { config, commandId, issued, expires };
}
