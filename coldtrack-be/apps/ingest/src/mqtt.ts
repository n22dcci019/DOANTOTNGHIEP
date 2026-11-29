import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { connect, type IClientOptions } from 'mqtt';
import type { SyncAck } from './schemas.js';

export function ingestOptions(env: NodeJS.ProcessEnv) {
  const url = env.MQTT_URL ? new URL(env.MQTT_URL) : undefined;
  if (!url || url.protocol !== 'mqtts:' || url.username || url.password || !env.MQTT_CA_FILE || env.SERVICE_USER !== 'svc-ingest' || !env.SERVICE_PASSWORD) {
    throw new Error('Ingest requires TLS and svc-ingest credentials');
  }
  return { url: url.toString(), options: { ca: readFileSync(env.MQTT_CA_FILE), rejectUnauthorized: true,
    username: env.SERVICE_USER, password: env.SERVICE_PASSWORD, protocolVersion: 5, clean: true,
    connectTimeout: 2000 } satisfies IClientOptions };
}

export async function publishSyncAck(transport: ReturnType<typeof ingestOptions>, ack: SyncAck) {
  // No offline/reconnect queue: after a failed sync-ack the device resends its
  // durable record and the DB-backed dedup path acknowledges it again.
  const client = connect(transport.url, { ...transport.options, clientId: `ingest-ack-${randomUUID()}`, reconnectPeriod: 0 });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => done(new Error('sync_ack_timeout')), 2500);
      const done = (error?: Error | null) => { clearTimeout(timer); if (error) reject(error); else resolve(); };
      client.once('error', done); client.once('close', () => done(new Error('sync_ack_disconnected')));
      client.once('connect', () => client.publish(`devices/${ack.device_code}/sync-acks`, JSON.stringify(ack), { qos: 1, retain: false }, error => done(error)));
    });
  } finally { await client.endAsync(true); }
}
