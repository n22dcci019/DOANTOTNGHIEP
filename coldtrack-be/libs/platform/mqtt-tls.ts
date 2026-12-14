import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';

export type MqttServiceRole = 'ingest' | 'publisher';

export type ResolvedServiceMqtt = {
  url: string;
  ca?: Buffer;
  servername?: string;
  username: string;
  password: string;
  protocolVersion: 4 | 5;
  connectTimeoutMs: number;
  publishTimeoutMs: number;
  syncAckTimeoutMs: number;
  isLocal: boolean;
};

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]', 'mosquitto']);

export function isLocalBrokerHost(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname.toLowerCase());
}

export function tlsServerNameForHost(hostname: string): string | undefined {
  const clean = hostname.replace(/^\[|\]$/g, '');
  return isIP(clean) === 0 ? clean : undefined;
}

export function parseMqttTlsUrl(rawUrl: string | undefined, errorMessage: string): URL {
  if (!rawUrl?.trim()) throw new Error(errorMessage);
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error(errorMessage);
  }
  if (url.protocol !== 'mqtts:' || !url.hostname || url.username || url.password) {
    throw new Error(errorMessage);
  }
  if (url.hostname.includes('REPLACE_WITH_')) {
    throw new Error('MQTT_URL still contains a placeholder hostname; set your Cloud MQTT cluster URL');
  }
  return url;
}

export function readOptionalCa(caFile: string | undefined): Buffer | undefined {
  const trimmed = caFile?.trim();
  return trimmed ? readFileSync(trimmed) : undefined;
}

export function parseProtocolVersion(raw: string | undefined): 4 | 5 {
  if (!raw?.trim()) return 5;
  const trimmed = raw.trim();
  if (trimmed === '4') return 4;
  if (trimmed === '5') return 5;
  throw new Error('MQTT_PROTOCOL_VERSION must be 4 or 5');
}

function parsePositiveMs(raw: string | undefined, fallback: number, name: string): number {
  if (!raw?.trim()) return fallback;
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < 500 || value > 60000) {
    throw new Error(`${name} must be an integer between 500 and 60000`);
  }
  return value;
}

export function tlsOptionsForUrl(
  url: URL,
  caFile?: string,
): { ca?: Buffer; rejectUnauthorized: true; servername?: string } {
  const ca = readOptionalCa(caFile);
  const servername = tlsServerNameForHost(url.hostname);
  return {
    ...(ca ? { ca } : {}),
    rejectUnauthorized: true,
    ...(servername ? { servername } : {}),
  };
}

export function safeMqttErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'unknown';
  const candidate = error as { code?: unknown; errno?: unknown; reasonCode?: unknown };
  if (typeof candidate.code === 'string' || typeof candidate.code === 'number') return String(candidate.code);
  if (typeof candidate.reasonCode === 'number') return `rc_${candidate.reasonCode}`;
  if (typeof candidate.errno === 'number') return `errno_${candidate.errno}`;
  return 'unknown';
}

export function resolveServiceMqttConfig(role: MqttServiceRole, env: NodeJS.ProcessEnv): ResolvedServiceMqtt {
  const label = role === 'ingest' ? 'Ingest' : 'Publisher';
  const expectedService = `svc-${role}`;
  const errorMessage = `${label} requires TLS and ${expectedService} credentials`;
  const url = parseMqttTlsUrl(env.MQTT_URL, errorMessage);
  const isLocal = isLocalBrokerHost(url.hostname);

  const caFile = env.MQTT_CA_FILE?.trim();
  if (isLocal && !caFile) {
    throw new Error(errorMessage);
  }

  const hasExplicitUser = env.SERVICE_USER !== undefined;
  const explicitUser = env.SERVICE_USER?.trim();
  const explicitPassword = env.SERVICE_PASSWORD?.trim();
  const fallbackUser = (
    role === 'ingest'
      ? env.MQTT_INGEST_USERNAME
      : (env.MQTT_PUBLISHER_USERNAME ?? env.MQTT_WORKER_USERNAME)
  )?.trim();
  const fallbackPassword = (
    role === 'ingest'
      ? env.MQTT_INGEST_PASSWORD
      : (env.MQTT_PUBLISHER_PASSWORD ?? env.MQTT_WORKER_PASSWORD)
  )?.trim();

  const username = hasExplicitUser ? explicitUser : !isLocal ? fallbackUser : undefined;
  const password = hasExplicitUser ? explicitPassword : !isLocal ? fallbackPassword : undefined;

  if (!username || !password) {
    throw new Error(errorMessage);
  }
  if (/REPLACE_WITH_/i.test(username) || /REPLACE_WITH_/i.test(password)) {
    throw new Error(`MQTT credentials for ${role} still contain placeholder values`);
  }
  if (isLocal) {
    if (username !== expectedService) throw new Error(errorMessage);
  } else if ((/^svc-/i.test(username) && username !== expectedService) || /^SIM-0[1-4]$/i.test(username)) {
    throw new Error(errorMessage);
  }

  const tls = tlsOptionsForUrl(url, caFile);
  const protocolVersion = parseProtocolVersion(env.MQTT_PROTOCOL_VERSION);
  const connectTimeoutMs = parsePositiveMs(
    env.MQTT_CONNECT_TIMEOUT_MS,
    isLocal ? (role === 'ingest' ? 2000 : 1000) : 10000,
    'MQTT_CONNECT_TIMEOUT_MS',
  );
  const publishTimeoutMs = parsePositiveMs(
    env.MQTT_PUBLISH_TIMEOUT_MS,
    isLocal ? 2000 : 12000,
    'MQTT_PUBLISH_TIMEOUT_MS',
  );
  const syncAckTimeoutMs = parsePositiveMs(
    env.MQTT_SYNC_ACK_TIMEOUT_MS,
    isLocal ? 2500 : 10000,
    'MQTT_SYNC_ACK_TIMEOUT_MS',
  );

  return {
    url: url.toString(),
    ...(tls.ca ? { ca: tls.ca } : {}),
    ...(tls.servername ? { servername: tls.servername } : {}),
    username,
    password,
    protocolVersion,
    connectTimeoutMs,
    publishTimeoutMs,
    syncAckTimeoutMs,
    isLocal,
  };
}
