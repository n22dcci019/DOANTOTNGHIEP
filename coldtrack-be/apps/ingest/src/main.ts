import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { connect } from 'mqtt';
import pg from 'pg';
import { validateEnvironment } from '../../../libs/config/environment.js';
import { safeMqttErrorCode } from '../../../libs/platform/mqtt-tls.js';
import { Ingest } from './ingest.js';
import { ingestOptions, publishSyncAck } from './mqtt.js';

const env = validateEnvironment(process.env);
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 4, connectionTimeoutMillis: 2000 });
const log = (record: Record<string, unknown>) => console.log(JSON.stringify(record));
pool.on('error', () => log({ event: 'ingest_db_disconnected' }));
const transport = ingestOptions(process.env);
const ingest = new Ingest(pool, log);
const client = connect(transport.url, { ...transport.options, clientId: `coldtrack-ingest-${randomUUID()}`, reconnectPeriod: 1000 });
let pending: Promise<void> = Promise.resolve(); let stopping = false;
client.on('error', (error) =>
  log({ event: 'ingest_mqtt_disconnected', code: safeMqttErrorCode(error) }));
client.on('connect', () => {
  client.subscribe(['devices/+/telemetry', 'devices/+/events', 'devices/+/status', 'devices/+/command-acks'], { qos: 1 }, (error, granted) => {
    if (error || granted?.some(item => item.qos >= 128)) { log({ event: 'ingest_subscription_failed' }); return; }
    log({ event: 'ingest_ready' });
  });
});
client.on('message', (topic, payload, packet) => {
  if (stopping) return;
  // Preserve receive order, especially online/offline Last Will status packets.
  pending = pending.then(async () => {
    const ack = await ingest.accept(topic, payload, packet.retain);
    if (!ack) return;
    try { await publishSyncAck(transport, ack); log({ event: 'sync_ack_published', ...ack }); }
    catch (error) { log({ event: 'sync_ack_failed', ...ack, code: safeMqttErrorCode(error) }); }
  }).catch(() => log({ event: 'ingest_handler_failed' }));
});
const shutdown = async () => { stopping = true; await client.endAsync(true); await pending; await pool.end(); };
process.once('SIGTERM', () => void shutdown()); process.once('SIGINT', () => void shutdown());
