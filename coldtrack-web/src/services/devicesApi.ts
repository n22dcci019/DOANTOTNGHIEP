import { apiRequest, getApiAccessToken, getApiBaseUrl } from './apiClient';

export interface LiveDeviceSummary {
  id: string;
  device_code: string;
  is_simulated: boolean;
  status: string;
  vehicle: { id: string; plate: string } | null;
  last_seen_at: string | null;
  connection_state: 'online' | 'offline' | null;
  last_received_at: string | null;
  updated_at?: string | null;
}

export const REAL_DEVICE_HEARTBEAT_TIMEOUT_MS = 90_000;
export const SIMULATED_DEVICE_HEARTBEAT_TIMEOUT_MS = 120_000;

function parseTimestampMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function resolveEffectiveConnectionState(input: {
  connectionState: string | null | undefined;
  lastReceivedAt?: string | null;
  updatedAt?: string | null;
  isSimulated?: boolean;
  nowMs?: number;
}): 'online' | 'offline' | null {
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
    return input.updatedAt !== undefined ? 'offline' : 'online';
  }

  const timeoutMs = input.isSimulated
    ? SIMULATED_DEVICE_HEARTBEAT_TIMEOUT_MS
    : REAL_DEVICE_HEARTBEAT_TIMEOUT_MS;
  const nowMs = input.nowMs ?? Date.now();
  return nowMs - latestActivityMs > timeoutMs ? 'offline' : 'online';
}

interface ActiveDeviceTrip {
  id: string;
  product_type: string;
  target_min: number;
  target_max: number;
}

export interface LiveDeviceLatestState {
  active_trip?: ActiveDeviceTrip | null;
  device_id: string;
  temperature_c: number | null;
  humidity_pct: number | null;
  door_open: boolean | null;
  door_open_count?: number;
  door_close_count?: number;
  door_sensor_status?: string | null;
  door_distance_cm?: number | null;
  door_threshold_cm?: number | null;
  gps_fix: boolean;
  gps_status?: string | null;
  lat: number | null;
  lng: number | null;
  connection_state: 'online' | 'offline' | null;
  last_received_at: string | null;
  last_fresh_sample_at: string | null;
  relay_state: 'on' | 'off' | null;
  control_mode: 'auto' | 'manual' | null;
  config_version_no: number | null;
  target_min?: number | null;
  target_max?: number | null;
  manual_expires_at: string | null;
  updated_at: string | null;
}

export interface LiveTelemetryPoint {
  id: string;
  device_id: string;
  trip_id: string | null;
  temperature_c: number | null;
  humidity_pct: number | null;
  door_open: boolean | null;
  door_sensor_status?: string | null;
  door_distance_cm?: number | null;
  door_threshold_cm?: number | null;
  gps_fix: boolean;
  lat: number | null;
  lng: number | null;
  relay_state: 'on' | 'off' | null;
  control_mode: 'auto' | 'manual' | null;
  out_of_range: boolean;
  is_backfill: boolean;
  measured_at_device: string | null;
  received_at: string;
  sequence_no: number | null;
}

export interface TelemetryRange {
  from: string;
  to: string;
}

export interface LiveTelemetryResponse extends TelemetryRange {
  items: LiveTelemetryPoint[];
}

export type RelayCommandInput =
  | { mode: 'manual'; state: 'on' | 'off'; duration_seconds?: number | null }
  | { mode: 'auto' };

export interface RelayCommandResponse {
  command_id: string;
  device_id: string;
  type: 'set_relay_manual' | 'set_relay_auto';
  state: 'on' | 'off' | null;
  duration_seconds: number | null;
  status: string;
  issued_at: string;
  expires_at: string;
}

export interface DeviceCommandAck {
  ack_id: string;
  result: 'applied' | 'rejected' | 'failed';
  reason: string | null;
  retry_after_seconds: number | null;
  received_at: string;
}

export interface DeviceCommandStatus {
  command_id: string;
  device_id: string;
  trip_id: string | null;
  type: string;
  status: 'queued' | 'sent' | 'acked_applied' | 'acked_rejected' | 'timed_out' | 'failed';
  failure_reason: string | null;
  issued_at: string;
  expires_at: string;
  acks: DeviceCommandAck[];
}

export interface DeviceRelayCommandHistoryItem {
  command_id: string;
  type: string;
  state: 'on' | 'off' | null;
  duration_seconds: number | null;
  status: string;
  failure_reason: string | null;
  issued_at: string;
  expires_at: string;
  ack: Omit<DeviceCommandAck, 'ack_id'> | null;
}

export interface DeviceTemperatureConfigInput {
  trip_id?: string | null;
  target_min: number;
  target_max: number;
}

export interface DeviceTemperatureConfigResponse {
  id: string;
  command_id: string;
  device_id: string;
  config_version_no: number;
  target_min: number;
  target_max: number;
  status: string;
  issued_at: string;
  expires_at: string;
}

export interface DispatchCall {
  call_id: string | null;
  state: string;
  active: boolean;
}

export interface DevicesApiClient {
  startDispatchCall?(deviceId: string, signal?: AbortSignal): Promise<DispatchCall>;
  getDispatchCall?(deviceId: string, signal?: AbortSignal): Promise<DispatchCall>;
  hasSession(): Promise<boolean>;
  listDevices(signal?: AbortSignal): Promise<LiveDeviceSummary[]>;
  getLatestState(deviceId: string, signal?: AbortSignal): Promise<LiveDeviceLatestState>;
  getTelemetry(deviceId: string, limit?: number, signal?: AbortSignal, range?: TelemetryRange): Promise<LiveTelemetryResponse>;
  sendRelayCommand(deviceId: string, input: RelayCommandInput, signal?: AbortSignal): Promise<RelayCommandResponse>;
  sendTemperatureConfig?(deviceId: string, input: DeviceTemperatureConfigInput, signal?: AbortSignal): Promise<DeviceTemperatureConfigResponse>;
  getCommandStatus(commandId: string, signal?: AbortSignal): Promise<DeviceCommandStatus>;
  listRelayCommands?(deviceId: string, signal?: AbortSignal): Promise<DeviceRelayCommandHistoryItem[]>;
}

const TELEMETRY_PAGE_LIMIT = 500;

// The API filters by server receipt time, newest first, with both endpoints inclusive.
// Use half-open windows so a sample on the boundary belongs to exactly one page.
export async function getTelemetryWindow(
  api: DevicesApiClient,
  deviceId: string,
  from: number,
  to: number,
  signal: AbortSignal,
): Promise<LiveTelemetryPoint[]> {
  const { items } = await api.getTelemetry(deviceId, TELEMETRY_PAGE_LIMIT, signal, {
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
  });
  signal.throwIfAborted();
  if (items.length < TELEMETRY_PAGE_LIMIT) {
    return items.filter(item => Date.parse(item.received_at) < to);
  }

  // A full page can hide older samples, including ones sharing a timestamp.
  const middle = Math.floor((from + to) / 2);
  if (middle === from) throw new Error('Có quá nhiều mẫu trong cùng một mili giây để tải đủ nhật ký.');
  const newer = await getTelemetryWindow(api, deviceId, middle, to, signal);
  const older = await getTelemetryWindow(api, deviceId, from, middle, signal);
  return newer.concat(older);
}

export function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeActiveTrip(value: unknown): ActiveDeviceTrip | null {
  if (!value || typeof value !== 'object') return null;
  const trip = value as Record<string, unknown>;
  const min = toNullableNumber(trip.target_min);
  const max = toNullableNumber(trip.target_max);
  if (typeof trip.id !== 'string' || typeof trip.product_type !== 'string' ||
      min === null || max === null || min >= max) return null;
  return { id: trip.id, product_type: trip.product_type, target_min: min, target_max: max };
}

function normalizeLatestState(raw: Record<string, unknown>): LiveDeviceLatestState {
  const lastReceivedAt = typeof raw.last_received_at === 'string' ? raw.last_received_at : null;
  const updatedAt = typeof raw.updated_at === 'string' ? raw.updated_at : null;
  const rawState =
    raw.connection_state === 'online' || raw.connection_state === 'offline' ? raw.connection_state : null;

  return {
    device_id: String(raw.device_id ?? ''),
    temperature_c: toNullableNumber(raw.temperature_c),
    humidity_pct: toNullableNumber(raw.humidity_pct),
    door_open: typeof raw.door_open === 'boolean' ? raw.door_open : null,
    door_open_count: toNullableNumber(raw.door_open_count) ?? 0,
    door_close_count: toNullableNumber(raw.door_close_count) ?? 0,
    door_sensor_status: typeof raw.door_sensor_status === 'string' ? raw.door_sensor_status : null,
    door_distance_cm: toNullableNumber(raw.door_distance_cm),
    door_threshold_cm: toNullableNumber(raw.door_threshold_cm),
    gps_fix: raw.gps_fix === true,
    gps_status: typeof raw.gps_status === 'string' ? raw.gps_status : null,
    lat: toNullableNumber(raw.lat),
    lng: toNullableNumber(raw.lng),
    connection_state: resolveEffectiveConnectionState({
      connectionState: rawState,
      lastReceivedAt,
      updatedAt,
      isSimulated: true,
    }),
    last_received_at: lastReceivedAt,
    last_fresh_sample_at: typeof raw.last_fresh_sample_at === 'string' ? raw.last_fresh_sample_at : null,
    relay_state: raw.relay_state === 'on' || raw.relay_state === 'off' ? raw.relay_state : null,
    control_mode: raw.control_mode === 'auto' || raw.control_mode === 'manual' ? raw.control_mode : null,
    config_version_no: toNullableNumber(raw.config_version_no),
    active_trip: normalizeActiveTrip(raw.active_trip),
    target_min: toNullableNumber(raw.target_min),
    target_max: toNullableNumber(raw.target_max),
    manual_expires_at: typeof raw.manual_expires_at === 'string' ? raw.manual_expires_at : null,
    updated_at: updatedAt,
  };
}

function normalizeTelemetryPoint(raw: Record<string, unknown>): LiveTelemetryPoint {
  return {
    id: String(raw.id ?? ''),
    device_id: String(raw.device_id ?? ''),
    trip_id: typeof raw.trip_id === 'string' ? raw.trip_id : null,
    temperature_c: toNullableNumber(raw.temperature_c),
    humidity_pct: toNullableNumber(raw.humidity_pct),
    door_open: typeof raw.door_open === 'boolean' ? raw.door_open : null,
    door_sensor_status: typeof raw.door_sensor_status === 'string' ? raw.door_sensor_status : null,
    door_distance_cm: toNullableNumber(raw.door_distance_cm),
    door_threshold_cm: toNullableNumber(raw.door_threshold_cm),
    gps_fix: Boolean(raw.gps_fix),
    lat: toNullableNumber(raw.lat),
    lng: toNullableNumber(raw.lng),
    relay_state: raw.relay_state === 'on' || raw.relay_state === 'off' ? raw.relay_state : null,
    control_mode: raw.control_mode === 'auto' || raw.control_mode === 'manual' ? raw.control_mode : null,
    out_of_range: Boolean(raw.out_of_range),
    is_backfill: Boolean(raw.is_backfill),
    measured_at_device: typeof raw.measured_at_device === 'string' ? raw.measured_at_device : null,
    received_at: String(raw.received_at ?? ''),
    sequence_no: toNullableNumber(raw.sequence_no),
  };
}

export function pickPreferredDevice(devices: LiveDeviceSummary[]): LiveDeviceSummary | undefined {
  return (
    devices.find(item => item.device_code === 'CT-001') ??
    devices.find(item => !item.is_simulated && item.connection_state === 'online') ??
    devices.find(item => !item.is_simulated) ??
    devices[0]
  );
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) throw new Error('Chưa cấu hình VITE_API_URL.');
  const token = await getApiAccessToken();
  if (!token) throw new Error('Phiên đăng nhập chưa sẵn sàng để gọi API.');

  const response = await fetch(`${base}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (response.status === 401) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  if (response.status === 403) throw new Error('Tài khoản hiện tại không có quyền xem dữ liệu thiết bị IoT.');
  if (!response.ok) throw new Error(`API thiết bị trả về lỗi HTTP ${response.status}.`);
  return (await response.json()) as T;
}

export const devicesApi: DevicesApiClient = {
  startDispatchCall(deviceId, signal) {
    return apiRequest<DispatchCall>(`/api/v1/devices/${encodeURIComponent(deviceId)}/dispatch-call`, {
      method: 'POST', body: {}, signal,
    });
  },
  getDispatchCall(deviceId, signal) {
    return apiRequest<DispatchCall>(`/api/v1/devices/${encodeURIComponent(deviceId)}/dispatch-call`, { signal });
  },
  async hasSession() {
    return (await getApiAccessToken()) !== null;
  },
  async listDevices(signal) {
    const items = await fetchJson<LiveDeviceSummary[]>('/api/v1/devices', signal);
    return items.map(item => ({
      ...item,
      connection_state: resolveEffectiveConnectionState({
        connectionState: item.connection_state,
        lastReceivedAt: item.last_received_at,
        updatedAt: item.updated_at,
        isSimulated: item.is_simulated,
      }),
    }));
  },
  async getLatestState(deviceId, signal) {
    const raw = await fetchJson<Record<string, unknown>>(`/api/v1/devices/${encodeURIComponent(deviceId)}/latest-state`, signal);
    return normalizeLatestState(raw);
  },
  async getTelemetry(deviceId, limit = 60, signal, range) {
    const query = new URLSearchParams({ limit: String(limit), ...range });
    const raw = await fetchJson<{ items?: Record<string, unknown>[]; from?: string; to?: string }>(
      `/api/v1/devices/${encodeURIComponent(deviceId)}/telemetry?${query}`,
      signal,
    );
    return {
      items: (raw.items ?? []).map(normalizeTelemetryPoint),
      from: String(raw.from ?? ''),
      to: String(raw.to ?? ''),
    };
  },
  async sendRelayCommand(deviceId, input, signal) {
    const base = getApiBaseUrl();
    if (!base) throw new Error('Chưa cấu hình VITE_API_URL.');
    const token = await getApiAccessToken();
    if (!token) throw new Error('Phiên đăng nhập chưa sẵn sàng để gọi API.');

    const response = await fetch(`${base}/api/v1/devices/${encodeURIComponent(deviceId)}/relay-commands`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify(input),
      signal,
    });
    if (response.status === 401) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    if (response.status === 403) throw new Error('Tài khoản hiện tại không có quyền điều khiển relay.');
    if (response.status === 409) throw new Error('Đang có lệnh khác chờ thiết bị xử lý. Vui lòng thử lại sau giây lát.');
    if (response.status === 422) throw new Error('Thiết bị hiện không ở trạng thái sẵn sàng nhận lệnh.');
    if (!response.ok) throw new Error(`Không thể gửi lệnh điều khiển relay (HTTP ${response.status}).`);
    return (await response.json()) as RelayCommandResponse;
  },
  async sendTemperatureConfig(deviceId, input, signal) {
    const base = getApiBaseUrl();
    if (!base) throw new Error('Chưa cấu hình VITE_API_URL.');
    const token = await getApiAccessToken();
    if (!token) throw new Error('Phiên đăng nhập chưa sẵn sàng để gọi API.');

    const response = await fetch(`${base}/api/v1/devices/${encodeURIComponent(deviceId)}/temperature-configs`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify(input),
      signal,
    });
    if (response.status === 400) {
      throw new Error('Ngưỡng nhiệt chưa hợp lệ (phải trong [-40°C, +60°C], chênh lệch tối thiểu 2°C, bước 0,5°C).');
    }
    if (response.status === 401) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    if (response.status === 403) throw new Error('Tài khoản hiện tại không có quyền chỉnh ngưỡng nhiệt thiết bị.');
    if (response.status === 409) throw new Error('Chuyến xe đã thay đổi hoặc thiết bị đang xử lý lệnh khác. Hãy làm mới trước khi gửi lại.');
    if (response.status === 422) throw new Error('Thiết bị hiện không ở trạng thái sẵn sàng nhận ngưỡng nhiệt.');
    if (!response.ok) throw new Error(`Không thể gửi ngưỡng nhiệt xuống thiết bị (HTTP ${response.status}).`);
    return (await response.json()) as DeviceTemperatureConfigResponse;
  },
  async getCommandStatus(commandId, signal) {
    return fetchJson<DeviceCommandStatus>(`/api/v1/device-commands/${encodeURIComponent(commandId)}`, signal);
  },
  async listRelayCommands(deviceId, signal) {
    const raw = await fetchJson<{ commands?: DeviceRelayCommandHistoryItem[] }>(
      `/api/v1/devices/${encodeURIComponent(deviceId)}/relay-commands`,
      signal,
    );
    return raw.commands ?? [];
  },
};

