import { describe, expect, it } from 'vitest';
import {
  REAL_DEVICE_HEARTBEAT_TIMEOUT_MS,
  SIMULATED_DEVICE_HEARTBEAT_TIMEOUT_MS,
  pickPreferredDevice,
  resolveEffectiveConnectionState,
  type LiveDeviceSummary,
} from './devicesApi';

describe('devicesApi.resolveEffectiveConnectionState', () => {
  const nowMs = Date.parse('2026-12-12T08:00:00.000Z');

  it('flips stale real device online status to offline after 90s', () => {
    expect(
      resolveEffectiveConnectionState({
        connectionState: 'online',
        lastReceivedAt: new Date(nowMs - 15_000).toISOString(),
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

  it('returns offline when updatedAt is explicitly null and lastReceivedAt is null', () => {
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

describe('pickPreferredDevice', () => {
  it('prefers CT-001 over simulated devices', () => {
    const sim: LiveDeviceSummary = {
      id: '1',
      device_code: 'SIM-01',
      is_simulated: true,
      status: 'active',
      vehicle: null,
      last_seen_at: null,
      connection_state: 'online',
      last_received_at: null,
    };
    const real: LiveDeviceSummary = {
      id: '2',
      device_code: 'CT-001',
      is_simulated: false,
      status: 'active',
      vehicle: null,
      last_seen_at: null,
      connection_state: 'offline',
      last_received_at: null,
    };
    expect(pickPreferredDevice([sim, real])?.id).toBe('2');
  });
});
