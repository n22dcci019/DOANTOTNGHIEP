import { randomUUID } from 'node:crypto';
import { connect, type IClientOptions } from 'mqtt';
import { resolveServiceMqttConfig } from '../../../libs/platform/mqtt-tls.js';
import type { SyncAck } from './schemas.js';

export function ingestOptions(env: NodeJS.ProcessEnv) {
  const resolved = resolveServiceMqttConfig('ingest', env);
  return {
    url: resolved.url,
    syncAckTimeoutMs: resolved.syncAckTimeoutMs,
    options: {
      ...(resolved.ca ? { ca: resolved.ca } : {}),
      ...(resolved.servername ? { servername: resolved.servername } : {}),
      rejectUnauthorized: true,
      username: resolved.username,
      password: resolved.password,
      protocolVersion: resolved.protocolVersion,
      clean: true,
      connectTimeout: resolved.connectTimeoutMs,
    } satisfies IClientOptions,
  };
}

export async function publishSyncAck(transport: ReturnType<typeof ingestOptions>, ack: SyncAck) {
  // No offline/reconnect queue: after a failed sync-ack the device resends its
  // durable record and the DB-backed dedup path acknowledges it again.
  const client = connect(transport.url, { ...transport.options, clientId: `ingest-ack-${randomUUID()}`, reconnectPeriod: 0 });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => done(new Error('sync_ack_timeout')), transport.syncAckTimeoutMs);
      const done = (error?: Error | null) => { clearTimeout(timer); if (error) reject(error); else resolve(); };
      client.once('error', done); client.once('close', () => done(new Error('sync_ack_disconnected')));
      client.once('connect', () => client.publish(`devices/${ack.device_code}/sync-acks`, JSON.stringify(ack), { qos: 1, retain: false }, error => done(error)));
    });
  } finally { await client.endAsync(true); }
}
