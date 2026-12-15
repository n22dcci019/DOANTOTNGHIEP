import { apiRequest } from './apiClient';
import type { ApiAlertRow, ApiTripRow } from './adminApiService';
import type { LiveDeviceSummary } from './devicesApi';

export interface Notice {
  id: string;
  alert_id: string;
  version: number;
  title: string;
  body: string;
}

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  read_at: string | null;
  payload: { alert_id?: string; version?: number } | null;
}

// The older API only exposes the signed-in user's notification inbox, newest first.
export async function readInboxAlerts(signal: AbortSignal): Promise<Notice[]> {
  const { items } = await apiRequest<{ items: NotificationRow[] }>('/api/v1/notifications?limit=100', { signal });
  const newest = new Map<string, NotificationRow>();
  for (const item of items) {
    if (item.type !== 'alert.opened' && item.type !== 'alert.reminder') continue;
    const id = item.payload?.alert_id;
    if (id && !newest.has(id)) newest.set(id, item);
  }
  const unread = [...newest.entries()].filter(([, item]) => item.read_at === null);
  if (!unread.length) return [];

  const [alerts, trips, devices] = await Promise.all([
    apiRequest<ApiAlertRow[]>('/api/v1/alerts?status=open', { signal }),
    apiRequest<ApiTripRow[]>('/api/v1/trips', { signal }),
    apiRequest<LiveDeviceSummary[]>('/api/v1/devices', { signal }),
  ]);
  const activeDevices = new Set(devices.filter(d => !d.is_simulated && d.status === 'active').map(d => d.id));
  const running = new Map(trips.filter(t => t.status === 'in_transit').map(t => [t.id, t.device_id]));
  const open = new Map(alerts.filter(a =>
    a.status === 'open' && !a.recovered_at && !a.resolved_at &&
    activeDevices.has(a.device_id) && running.get(a.trip_id) === a.device_id,
  ).map(a => [a.id, a]));

  const notices: Notice[] = [];
  for (const [alertId, item] of unread) {
    const alert = open.get(alertId);
    if (alert && alert.version === item.payload?.version) {
      notices.push({ id: item.id, title: item.title, body: item.body, alert_id: alert.id, version: alert.version });
    }
  }
  return notices;
}
