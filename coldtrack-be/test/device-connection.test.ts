import { describe, expect, it } from '@jest/globals';
import {
  REAL_DEVICE_HEARTBEAT_TIMEOUT_MS,
  SIMULATED_DEVICE_HEARTBEAT_TIMEOUT_MS,
  resolveEffectiveConnectionState,
} from '../libs/device-connection.js';

describe('resolveEffectiveConnectionState', () => {
  const nowMs = Date.parse('2026-12-12T08:00:00.000Z');

  it('returns null for null or unknown connection states', () => {
    expect(resolveEffectiveConnectionState({ connectionState: null, nowMs })).toBeNull();
    expect(resolveEffectiveConnectionState({ connectionState: undefined, nowMs })).toBeNull();
    expect(resolveEffectiveConnectionState({ connectionState: 'unknown', nowMs })).toBeNull();
  });

  it('returns offline immediately when DB connection_state is offline even with fresh timestamps', () => {
    const fresh = new Date(nowMs - 1_000).toISOString();
    expect(
      resolveEffectiveConnectionState({
        connectionState: 'offline',
        lastReceivedAt: fresh,
        updatedAt: fresh,
        nowMs,
      }),
    ).toBe('offline');
  });

  it('keeps real hardware online within 90s and flips to offline after 90s', () => {
    expect(
      resolveEffectiveConnectionState({
        connectionState: 'online',
        lastReceivedAt: new Date(nowMs - 10_000).toISOString(),
        isSimulated: false,
        nowMs,
      }),
    ).toBe('online');

    expect(
      resolveEffectiveConnectionState({
        connectionState: 'online',
        lastReceivedAt: new Date(nowMs - REAL_DEVICE_HEARTBEAT_TIMEOUT_MS - 1_000).toISOString(),
        isSimulated: false,
        nowMs,
      }),
    ).toBe('offline');
  });

  it('uses 120s timeout for simulated devices', () => {
    expect(
      resolveEffectiveConnectionState({
        connectionState: 'online',
        lastReceivedAt: new Date(nowMs - 100_000).toISOString(),
        isSimulated: true,
        nowMs,
      }),
    ).toBe('online');

    expect(
      resolveEffectiveConnectionState({
        connectionState: 'online',
        lastReceivedAt: new Date(nowMs - SIMULATED_DEVICE_HEARTBEAT_TIMEOUT_MS - 1_000).toISOString(),
        isSimulated: true,
        nowMs,
      }),
    ).toBe('offline');
  });

  it('treats newly connected devices with fresh updatedAt as online even before first telemetry', () => {
    expect(
      resolveEffectiveConnectionState({
        connectionState: 'online',
        lastReceivedAt: null,
        updatedAt: new Date(nowMs - 5_000),
        isSimulated: false,
        nowMs,
      }),
    ).toBe('online');
  });

  it('returns offline when online has no valid timestamps', () => {
    expect(
      resolveEffectiveConnectionState({
        connectionState: 'online',
        lastReceivedAt: null,
        updatedAt: null,
        nowMs,
      }),
    ).toBe('offline');
  });
});
