export const REAL_DEVICE_HEARTBEAT_TIMEOUT_MS = 90_000;
export const SIMULATED_DEVICE_HEARTBEAT_TIMEOUT_MS = 120_000;

export type DeviceConnectionState = 'online' | 'offline' | null;

function parseTimestampMs(value: Date | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function resolveEffectiveConnectionState(input: {
  connectionState: string | null | undefined;
  lastReceivedAt?: Date | string | null;
  updatedAt?: Date | string | null;
  isSimulated?: boolean;
  nowMs?: number;
}): DeviceConnectionState {
  if (input.connectionState !== 'online' && input.connectionState !== 'offline') {
    return null;
  }
  if (input.connectionState === 'offline') {
    return 'offline';
  }

  const receivedMs = parseTimestampMs(input.lastReceivedAt);
  const updatedMs = parseTimestampMs(input.updatedAt);
  const latestActivityMs =
    receivedMs !== null && updatedMs !== null
      ? Math.max(receivedMs, updatedMs)
      : (receivedMs ?? updatedMs);

  if (latestActivityMs === null) {
    return 'offline';
  }

  const timeoutMs = input.isSimulated
    ? SIMULATED_DEVICE_HEARTBEAT_TIMEOUT_MS
    : REAL_DEVICE_HEARTBEAT_TIMEOUT_MS;
  const nowMs = input.nowMs ?? Date.now();
  return nowMs - latestActivityMs > timeoutMs ? 'offline' : 'online';
}
