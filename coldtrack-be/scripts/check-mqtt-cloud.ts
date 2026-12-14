import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parse } from 'dotenv';
import { connectAsync } from 'mqtt';
import {
  parseMqttTlsUrl,
  parseProtocolVersion,
  resolveServiceMqttConfig,
  safeMqttErrorCode,
  tlsOptionsForUrl,
} from '../libs/platform/mqtt-tls.js';

const args = new Set(process.argv.slice(2));
const watchMode = args.has('--watch');
const envPath = resolve(process.env.CLOUD_ENV_FILE ?? '.env.cloud');

if (!existsSync(envPath)) {
  console.error(`Missing ${envPath}. Copy .env.cloud.example to .env.cloud and fill in your HiveMQ Cloud URL and credentials.`);
  process.exit(1);
}

const fileEnv = parse(readFileSync(envPath));
const mergedEnv: NodeJS.ProcessEnv = { ...fileEnv, ...process.env };

async function probeAccount(label: string, url: string, options: Parameters<typeof connectAsync>[1]) {
  const client = await connectAsync(url, {
    ...options,
    clientId: `coldtrack-probe-${label}-${randomUUID().slice(0, 8)}`,
    reconnectPeriod: 0,
    clean: true,
  });
  try {
    console.log(`PASS [${label}]: TLS verified + authenticated to ${new URL(url).host}`);
  } finally {
    await client.endAsync(true);
  }
}

async function runCheck() {
  let failed = false;
  for (const role of ['ingest', 'publisher'] as const) {
    try {
      const cfg = resolveServiceMqttConfig(role, mergedEnv);
      await probeAccount(role, cfg.url, {
        ...(cfg.ca ? { ca: cfg.ca } : {}),
        ...(cfg.servername ? { servername: cfg.servername } : {}),
        rejectUnauthorized: true,
        username: cfg.username,
        password: cfg.password,
        protocolVersion: cfg.protocolVersion,
        connectTimeout: cfg.connectTimeoutMs,
      });
    } catch (error) {
      failed = true;
      const reason = error instanceof Error && !('code' in error) ? error.message : safeMqttErrorCode(error);
      console.error(`FAIL [${role}]: ${reason}`);
    }
  }

  const deviceUser = mergedEnv.MQTT_DEVICE_USERNAME?.trim();
  const devicePass = mergedEnv.MQTT_DEVICE_PASSWORD?.trim();
  if (deviceUser && devicePass && !/REPLACE_WITH_/i.test(deviceUser) && !/REPLACE_WITH_/i.test(devicePass)) {
    try {
      const url = parseMqttTlsUrl(mergedEnv.MQTT_URL, 'Invalid MQTT_URL');
      const tls = tlsOptionsForUrl(url, mergedEnv.MQTT_CA_FILE);
      await probeAccount(`device:${mergedEnv.MQTT_DEVICE_CODE?.trim() || 'CT-001'}`, url.toString(), {
        ...tls,
        username: deviceUser,
        password: devicePass,
        protocolVersion: parseProtocolVersion(mergedEnv.MQTT_PROTOCOL_VERSION),
        connectTimeout: 10000,
      });
    } catch (error) {
      failed = true;
      const reason = error instanceof Error && !('code' in error) ? error.message : safeMqttErrorCode(error);
      console.error(`FAIL [device]: ${reason}`);
    }
  } else {
    console.log('SKIP [device]: MQTT_DEVICE_USERNAME/MQTT_DEVICE_PASSWORD not configured in .env.cloud');
  }

  if (failed) process.exit(1);
}

async function runWatch() {
  const cfg = resolveServiceMqttConfig('ingest', mergedEnv);
  const deviceCode = mergedEnv.MQTT_DEVICE_CODE?.trim() || '+';
  const topics = [
    `devices/${deviceCode}/telemetry`,
    `devices/${deviceCode}/status`,
    `devices/${deviceCode}/events`,
    `devices/${deviceCode}/sync-acks`,
    `devices/${deviceCode}/command-acks`,
  ];
  const client = await connectAsync(cfg.url, {
    ...(cfg.ca ? { ca: cfg.ca } : {}),
    ...(cfg.servername ? { servername: cfg.servername } : {}),
    rejectUnauthorized: true,
    username: cfg.username,
    password: cfg.password,
    protocolVersion: cfg.protocolVersion,
    connectTimeout: cfg.connectTimeoutMs,
    reconnectPeriod: 3000,
    clean: true,
    clientId: `coldtrack-watch-${randomUUID().slice(0, 8)}`,
  });
  await client.subscribeAsync(topics, { qos: 1 });
  console.log(`Watching ${new URL(cfg.url).host} on topics:\n  ${topics.join('\n  ')}\nPress Ctrl+C to stop.\n`);
  client.on('message', (topic, payload, packet) => {
    const stamp = new Date().toISOString();
    let rendered = payload.toString('utf8');
    try {
      rendered = JSON.stringify(JSON.parse(rendered));
    } catch {
      /* raw text */
    }
    console.log(`[${stamp}] ${topic}${packet.retain ? ' (retained)' : ''}\n  ${rendered}`);
  });
  client.on('error', (error) => {
    console.warn(`[MQTT error] code=${safeMqttErrorCode(error)}`);
  });
  const shutdown = async () => {
    await client.endAsync(true);
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

void (watchMode ? runWatch() : runCheck());
