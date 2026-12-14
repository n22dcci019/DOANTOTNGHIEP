import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parse } from 'dotenv';
import { connectAsync } from 'mqtt';
import { safeMqttErrorCode } from '../libs/platform/mqtt-tls.js';

const args = new Set(process.argv.slice(2));
const watchMode = args.has('--watch');
const caPath = resolve(process.env.MQTT_CA_FILE || 'infra/mosquitto/certs/ca.crt');
const ca = readFileSync(caPath);
const loopbackUrl = process.env.MQTT_LOCAL_URL || 'mqtts://127.0.0.1:8883';
const lanUrl = process.env.MQTT_LAN_URL || 'mqtts://192.168.1.40:8883';

function loadEnvFile(relativePath: string) {
  const full = resolve(relativePath);
  if (!existsSync(full)) throw new Error(`Missing ${relativePath}`);
  return parse(readFileSync(full));
}

async function probe(
  label: string,
  url: string,
  username: string,
  password: string,
  servername?: string,
) {
  const client = await connectAsync(url, {
    ca,
    rejectUnauthorized: true,
    ...(servername ? { servername } : {}),
    username,
    password,
    protocolVersion: 5,
    connectTimeout: 4000,
    reconnectPeriod: 0,
    clean: true,
    clientId: `coldtrack-local-probe-${label}-${randomUUID().slice(0, 8)}`,
  });
  try {
    console.log(`PASS [${label}] -> ${url}${servername ? ` (TLS name=${servername})` : ''}`);
  } finally {
    await client.endAsync(true);
  }
}

async function runCheck() {
  const ingest = loadEnvFile('secrets/services/svc-ingest.env');
  const publisher = loadEnvFile('secrets/services/svc-publisher.env');
  const ct001 = loadEnvFile('secrets/devices/CT-001.env');
  let failed = false;

  const targets: Array<[string, string, string, string, string | undefined]> = [
    ['svc-ingest@loopback', loopbackUrl, ingest.SERVICE_USER, ingest.SERVICE_PASSWORD, undefined],
    ['svc-publisher@loopback', loopbackUrl, publisher.SERVICE_USER, publisher.SERVICE_PASSWORD, undefined],
    ['CT-001@loopback', loopbackUrl, ct001.DEVICE_CODE, ct001.DEVICE_PASSWORD, undefined],
    ['CT-001@LAN', lanUrl, ct001.DEVICE_CODE, ct001.DEVICE_PASSWORD, 'mosquitto'],
  ];

  for (const [label, url, user, pass, servername] of targets) {
    try {
      await probe(label, url, user, pass, servername);
    } catch (error) {
      failed = true;
      console.error(`FAIL [${label}] -> ${url}: ${safeMqttErrorCode(error)}`);
    }
  }
  if (failed) process.exit(1);
}

async function runWatch() {
  const ingest = loadEnvFile('secrets/services/svc-ingest.env');
  const topics = [
    'devices/+/telemetry',
    'devices/+/status',
    'devices/+/events',
    'devices/+/command-acks',
  ];
  const client = await connectAsync(loopbackUrl, {
    ca,
    rejectUnauthorized: true,
    username: ingest.SERVICE_USER,
    password: ingest.SERVICE_PASSWORD,
    protocolVersion: 5,
    connectTimeout: 4000,
    reconnectPeriod: 2000,
    clean: true,
    clientId: `coldtrack-local-watch-${randomUUID().slice(0, 8)}`,
  });
  await client.subscribeAsync(topics, { qos: 1 });
  console.log(`Watching local Mosquitto TLS (${loopbackUrl}) on:\n  ${topics.join('\n  ')}\nPress Ctrl+C to stop.\n`);
  client.on('message', (topic, payload, packet) => {
    const stamp = new Date().toISOString();
    let rendered = payload.toString('utf8');
    try {
      rendered = JSON.stringify(JSON.parse(rendered));
    } catch {
      /* raw payload */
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

