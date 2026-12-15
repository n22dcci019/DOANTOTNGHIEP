import { apiRequest } from './apiClient';
import { trangThaiNhietDo, type TrangThaiNhietDo } from '../rules/nhietDo';

export { trangThaiNhietDo };
export type { TrangThaiNhietDo };

export interface MobileMeProfile {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role_code: string;
  scope_label: string;
}

export interface MobileAlertItem {
  id: string;
  type: string;
  title: string;
  status: string;
  opened_at?: string | null;
  acknowledged_at?: string | null;
  version: number;
}

export interface MobileDriverTripDetail {
  trip_id: string;
  trip_code: string;
  shipment_id: string;
  status: string;
  status_label: string;
  version: number;
  product_type: string;
  vehicle_plate?: string | null;
  driver_notes?: string | null;
  warehouse_notes?: string | null;
  device_id: string;
  device_code: string;
  target_min: number;
  target_max: number;
  config_version_no?: number | null;
  config_status?: string | null;
  device_config_version_no?: number | null;
  temperature_c?: number | null;
  thermal_status?: string | null;
  humidity_pct?: number | null;
  door_open?: boolean | null;
  door_open_count?: number;
  door_close_count?: number;
  door_sensor_status?: string | null;
  door_distance_cm?: number | null;
  door_threshold_cm?: number | null;
  gps_fix?: boolean;
  lat?: number | null;
  lng?: number | null;
  connection_state: string;
  relay_state?: string | null;
  control_mode?: string | null;
  last_received_at?: string | null;
  alerts: MobileAlertItem[];
}

export interface MobileDriverSummary {
  me: MobileMeProfile;
  dispatch_hotline: string;
  suggestions: string[];
  active_trip: MobileDriverTripDetail | null;
}

export interface MobileCustomerShipmentItem {
  shipment_id: string;
  shipment_code: string;
  product_type: string;
  status: string;
  status_label: string;
  temp_min: number;
  temp_max: number;
  current_temperature_c?: number | null;
  thermal_status?: string | null;
  last_updated_at?: string | null;
  open_alerts_count: number;
  warehouse_notes?: string | null;
  rejected_reason?: string | null;
}

export interface MobileCustomerSummary {
  me: MobileMeProfile;
  suggestions: string[];
  shipments: MobileCustomerShipmentItem[];
}

export interface MobileManagedTripItem {
  trip_id: string;
  trip_code: string;
  shipment_id: string;
  status: string;
  status_label: string;
  version: number;
  product_type: string;
  driver_name: string;
  device_id: string;
  device_code: string;
  connection_state: string;
  temperature_c?: number | null;
  target_min: number;
  target_max: number;
  server_config_version_no?: number | null;
  server_config_status?: string | null;
  device_config_version_no?: number | null;
  last_received_at?: string | null;
}

export interface MobileManagerSummary {
  me: MobileMeProfile;
  suggestions: string[];
  open_alerts_count: number;
  trips: MobileManagedTripItem[];
}

export interface MobileTemperatureConfigVersion {
  id: string;
  config_version_no: number;
  target_min: number;
  target_max: number;
  status: string;
  issued_at?: string | null;
  applied_at?: string | null;
  failure_reason?: string | null;
}

export interface MobileDeviceCommandAck {
  ack_id: string;
  result: string;
  reason?: string | null;
  received_at?: string | null;
}

export interface MobileDeviceCommandStatus {
  command_id: string;
  status: string;
  failure_reason?: string | null;
  issued_at?: string | null;
  expires_at?: string | null;
  acks: MobileDeviceCommandAck[];
}

export interface MobileDeviceLatestState {
  device_id: string;
  temperature_c?: number | null;
  connection_state?: string | null;
  config_version_no?: number | null;
  last_received_at?: string | null;
}

export interface MobilePendingVoiceAction {
  type: string;
  label: string;
  payload: Record<string, unknown>;
}

export interface TemperatureRecommendation {
  product_id: string;
  label: string;
  min: number;
  max: number;
}

export interface MobileVoiceQueryResponse {
  temperature_recommendation?: TemperatureRecommendation;
  context_cargo?: string;
  context_device_code?: string | null;
  allowed: boolean;
  role_code: string;
  scope_label: string;
  intent: string;
  classifier: string;
  display_text: string;
  spoken_text: string;
  suggestions: string[];
  pending_action?: MobilePendingVoiceAction | null;
}

export function fetchMySummary<T>(): Promise<T> {
  return apiRequest<T>('/api/v1/assistant/my-summary');
}

export function sendVoiceQuery(
  text: string,
  opts?: { tripId?: string; shipmentId?: string; contextDeviceCode?: string; contextCargo?: string },
): Promise<MobileVoiceQueryResponse> {
  const body: Record<string, string> = { text };
  if (opts?.tripId) body.trip_id = opts.tripId;
  if (opts?.shipmentId) body.shipment_id = opts.shipmentId;
  if (opts?.contextDeviceCode) body.context_device_code = opts.contextDeviceCode;
  if (opts?.contextCargo) body.context_cargo = opts.contextCargo;
  return apiRequest<MobileVoiceQueryResponse>('/api/v1/assistant/voice-query', {
    method: 'POST',
    body,
    idempotent: false,
  });
}

export async function listTemperatureConfigs(tripId: string): Promise<MobileTemperatureConfigVersion[]> {
  const rows = await apiRequest<MobileTemperatureConfigVersion[]>(`/api/v1/trips/${tripId}/temperature-configs`);
  return rows.map(row => ({ ...row, target_min: Number(row.target_min), target_max: Number(row.target_max) }));
}

export function createTemperatureConfig(params: {
  tripId: string;
  targetMin: number;
  targetMax: number;
  tripVersion: number;
}): Promise<MobileTemperatureConfigVersion & { command_id?: string }> {
  return apiRequest<MobileTemperatureConfigVersion & { command_id?: string }>(
    `/api/v1/trips/${params.tripId}/temperature-configs`,
    {
      method: 'POST',
      idempotent: true,
      body: {
        target_min: params.targetMin,
        target_max: params.targetMax,
        version: params.tripVersion,
      },
    },
  );
}

export function getDeviceCommand(commandId: string): Promise<MobileDeviceCommandStatus> {
  return apiRequest<MobileDeviceCommandStatus>(`/api/v1/device-commands/${commandId}`);
}

export function getDeviceLatestState(deviceId: string): Promise<MobileDeviceLatestState> {
  return apiRequest<MobileDeviceLatestState>(`/api/v1/devices/${deviceId}/latest-state`);
}

export function updateTripNotes(params: {
  tripId: string;
  notes: string;
  tripVersion: number;
}): Promise<void> {
  return apiRequest<void>(`/api/v1/trips/${params.tripId}/notes`, {
    method: 'PATCH',
    idempotent: true,
    body: {
      driver_notes: params.notes,
      version: params.tripVersion,
    },
  });
}

export function acknowledgeAlert(params: {
  alertId: string;
  alertVersion: number;
}): Promise<void> {
  return apiRequest<void>(`/api/v1/alerts/${params.alertId}/acknowledge`, {
    method: 'POST',
    idempotent: true,
    body: { version: params.alertVersion },
  });
}

export function departTrip(params: {
  tripId: string;
  tripVersion: number;
}): Promise<void> {
  return apiRequest<void>(`/api/v1/trips/${params.tripId}/depart`, {
    method: 'POST',
    idempotent: true,
    body: { version: params.tripVersion },
  });
}

export function validateThresholdRange(min: number, max: number): string | null {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return 'Vui lòng nhập đầy đủ ngưỡng nhiệt độ.';
  }
  if (min < -25.0 || max > 26.0) {
    return 'Dải nhiệt độ phải nằm trong khoảng từ -25°C đến 26°C.';
  }
  if (Math.round(min * 2) !== min * 2 || Math.round(max * 2) !== max * 2) {
    return 'Ngưỡng nhiệt độ phải là bội số của 0,5°C.';
  }
  if (max - min < 2.0) {
    return 'Khoảng cách giữa ngưỡng tối đa và tối thiểu phải từ 2,0°C trở lên.';
  }
  return null;
}

export function formatTempVi(value?: number | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Chưa có dữ liệu';
  }
  return `${value.toFixed(1).replace('.', ',')} °C`;
}

export function formatRangeVi(min: number, max: number): string {
  return `${formatTempVi(min)} đến ${formatTempVi(max)}`;
}

export function formatDateTimeVi(iso?: string | null): string {
  if (!iso) return 'Chưa có dữ liệu';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Chưa có dữ liệu';
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatTimeShortVi(iso?: string | null): string {
  if (!iso) return '--:--';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '--:--';
  return dt.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function configStatusVi(status?: string | null): string {
  switch (status) {
    case 'applied':
      return 'Đã áp dụng';
    case 'sent':
      return 'Đã gửi thiết bị';
    case 'approved':
      return 'Đã duyệt';
    case 'failed':
      return 'Thất bại';
    case 'superseded':
      return 'Đã thay thế';
    default:
      return 'Chưa cấu hình';
  }
}

export function commandStatusVi(status?: string | null): string {
  switch (status) {
    case 'queued':
      return 'Đang xếp hàng gửi';
    case 'sent':
      return 'Đã gửi xuống thiết bị';
    case 'acked_applied':
      return 'Thiết bị đã xác nhận áp dụng';
    case 'acked_rejected':
      return 'Thiết bị từ chối lệnh';
    case 'timed_out':
      return 'Quá thời hạn xác nhận (30s)';
    case 'failed':
      return 'Gửi lệnh thất bại';
    default:
      return status ?? 'Đang xử lý';
  }
}

export function commandFailureReasonVi(reason?: string | null): string {
  switch (reason) {
    case 'superseded_command':
      return 'Đã bị thay thế bởi phiên bản mới hơn';
    case 'confirmation_timeout':
      return 'Hết thời hạn 30 giây chờ thiết bị phản hồi';
    case 'publish_failed':
      return 'Không thể phát lệnh xuống thiết bị';
    case 'device_failed':
      return 'Thiết bị báo lỗi khi áp dụng';
    case 'expired':
      return 'Lệnh đã hết hạn';
    default:
      return reason ?? '';
  }
}

export function thermalBadgeColors(status: TrangThaiNhietDo): { color: string; bg: string } {
  switch (status) {
    case 'Trong ngưỡng':
      return { color: '#16A34A', bg: '#DCFCE7' };
    case 'Tiến sát ngưỡng':
      return { color: '#D97706', bg: '#FEF3C7' };
    case 'Vượt ngưỡng':
      return { color: '#EA580C', bg: '#FFEDD5' };
    case 'Nghiêm trọng':
      return { color: '#DC2626', bg: '#FEE2E2' };
  }
}
