import { afterEach, expect, it, vi } from 'vitest';
import { readInboxAlerts } from './alertNotices';
import * as api from './apiClient';

afterEach(() => vi.restoreAllMocks());

it('keeps only the newest unread notification for an active alert on a real, running trip', async () => {
  const notice = (id: string, alertId: string, read = false) => ({
    id, type: 'alert.opened', title: 'Cảnh báo', body: 'CT-001',
    read_at: read ? '2026-12-14T08:00:00Z' : null, payload: { alert_id: alertId, version: 2 },
  });
  const alert = { trip_id: 'trip', device_id: 'real', status: 'open', version: 2 };
  const rows = new Map<string, unknown>([
    ['/api/v1/notifications?limit=100', { items: [
      notice('1', 'live'), notice('2', 'live'), notice('3', 'read', true), notice('4', 'read'),
      notice('5', 'recovered'), notice('6', 'old'), notice('7', 'sim'), notice('8', 'finished'),
    ] }],
    ['/api/v1/alerts?status=open', [
      { ...alert, id: 'live' }, { ...alert, id: 'read' }, { ...alert, id: 'old', version: 3 },
      { ...alert, id: 'recovered', recovered_at: '2026-12-14T09:00:00Z' },
      { ...alert, id: 'sim', trip_id: 'sim-trip', device_id: 'sim' },
      { ...alert, id: 'finished', trip_id: 'completed-trip' },
    ]],
    ['/api/v1/trips', [
      { id: 'trip', status: 'in_transit', device_id: 'real' },
      { id: 'sim-trip', status: 'in_transit', device_id: 'sim' },
      { id: 'completed-trip', status: 'completed', device_id: 'real' },
    ]],
    ['/api/v1/devices', [
      { id: 'real', status: 'active', is_simulated: false },
      { id: 'sim', status: 'active', is_simulated: true },
    ]],
  ]);
  vi.spyOn(api, 'apiRequest').mockImplementation(async path => rows.get(path));
  expect(await readInboxAlerts(new AbortController().signal)).toEqual([
    { id: '1', alert_id: 'live', version: 2, title: 'Cảnh báo', body: 'CT-001' },
  ]);
});
