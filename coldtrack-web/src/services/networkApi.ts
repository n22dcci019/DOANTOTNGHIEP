import { apiRequest } from './apiClient';

export type NetworkMode = 'AUTO' | 'WIFI_ONLY' | '4G_ONLY';
export type NetworkRequest =
  | { type: 'scan_wifi' | 'get_network_status' }
  | { type: 'set_network_mode'; mode: NetworkMode }
  | { type: 'set_wifi'; ssid: string; password: string };

export interface NetworkCommand {
  command_id: string;
  type: NetworkRequest['type'];
  status: 'queued' | 'sent' | 'acked_applied' | 'acked_rejected' | 'failed' | 'timed_out';
  reason?: string | null;
  failure_reason?: string | null;
  expires_at: string;
}

export interface NetworkState {
  configured: boolean;
  online: boolean;
  received_at: string | null;
  command: NetworkCommand | null;
  report: {
    mode: NetworkMode;
    transport: 'wifi' | '4g';
    ssid: string | null;
    rssi: number | null;
    cellular_ready: boolean;
    saved: string[];
    scan_id: string | null;
    nearby: { ssid: string; rssi: number; secured: boolean }[];
  } | null;
}

const path = (id: string) => '/api/v1/devices/' + encodeURIComponent(id) + '/network';

export const networkApi = {
  read: (id: string, signal: AbortSignal) => apiRequest<NetworkState>(path(id), { signal }),
  send: (id: string, body: NetworkRequest) =>
    apiRequest<NetworkCommand>(path(id) + '-commands', { method: 'POST', body }),
};
