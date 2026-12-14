import 'reflect-metadata';
import { Kysely, PostgresDialect, sql } from 'kysely';
import { connect } from 'mqtt';
import pg from 'pg';
import { validateEnvironment } from '../config/environment.js';
import { resolveServiceMqttConfig, safeMqttErrorCode } from './mqtt-tls.js';

// Infrastructure only: no telemetry subscriptions, ACKs or command publication.
export async function startTransport(role: 'ingest' | 'publisher') {
  const env = validateEnvironment(process.env);
  const transport = resolveServiceMqttConfig(role, process.env);
  const db = new Kysely<Record<string, never>>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({
        connectionString: env.DATABASE_URL,
        connectionTimeoutMillis: 2000,
        query_timeout: 2000,
      }).on('error', () => console.warn(`${role}: DB disconnected`)),
    }),
  });
  const mqtt = connect(transport.url, {
    ...(transport.ca ? { ca: transport.ca } : {}),
    ...(transport.servername ? { servername: transport.servername } : {}),
    username: transport.username,
    password: transport.password,
    rejectUnauthorized: true,
    reconnectPeriod: 5000,
    connectTimeout: transport.connectTimeoutMs,
    protocolVersion: transport.protocolVersion,
    clientId: `coldtrack-${role}`,
  });
  mqtt.on('connect', () => console.log(`${role}: MQTT connected`));
  mqtt.on('error', (error) =>
    console.warn(`${role}: MQTT connection error (${safeMqttErrorCode(error)}); retrying`),
  );
  let wasConnected = false;
  let checking = false;
  const checkDatabase = async () => {
    if (checking) return;
    checking = true;
    try {
      await sql`select 1`.execute(db);
      if (!wasConnected) console.log(`${role}: DB connected`);
      wasConnected = true;
    } catch {
      console.warn(`${role}: DB connection error; retrying`);
      wasConnected = false;
    } finally {
      checking = false;
    }
  };
  await checkDatabase();
  const interval = setInterval(() => void checkDatabase(), 5000);
  const shutdown = async () => {
    clearInterval(interval);
    await mqtt.endAsync(true);
    await db.destroy();
  };
  process.once('SIGTERM', () => void shutdown());
  process.once('SIGINT', () => void shutdown());
}
