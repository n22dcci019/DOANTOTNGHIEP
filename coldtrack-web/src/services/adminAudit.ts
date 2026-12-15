import type { NhatKyHoatDong } from '../mock/types';
import type { Driver } from './adminTypes';
import { rangeVi } from './adminTypes';
import type { ApiMeResponse } from './apiClient';
import type { LiveDeviceSummary } from './devicesApi';
import { formatShipmentCode } from './shipmentCode';

export interface ApiAuditLogRow {
  id: string | number;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string;
  payload: Record<string, unknown> | null;
  created_at: string;
}

interface AuditContext {
  me: ApiMeResponse | null;
  drivers: Map<string, Driver>;
  customers: Set<string>;
  devices: Map<string, LiveDeviceSummary>;
  shipmentCodes: Map<string, string>;
  tripShipments: Map<string, string>;
}

const roles = new Map([
  ['admin', 'Quản trị viên'],
  ['driver', 'Tài xế'],
  ['customer', 'Khách hàng'],
]);

const actions = new Map([
  ['assistant.voice_query', 'Hỏi trợ lý'],
  ['profiles.update', 'Cập nhật hồ sơ'],
  ['profiles.update_notifications', 'Cập nhật thông báo'],
  ['account.activate', 'Kích hoạt tài khoản'],
  ['account.suspend', 'Tạm khóa tài khoản'],
  ['settings.update_thresholds', 'Cập nhật ngưỡng nhiệt độ'],
  ['shipments.create', 'Tạo lô hàng'],
  ['shipments.update', 'Cập nhật lô hàng'],
  ['shipments.submit', 'Gửi yêu cầu vận chuyển'],
  ['shipments.approve', 'Duyệt lô hàng'],
  ['shipments.reject', 'Từ chối lô hàng'],
  ['shipments.assign', 'Phân công vận chuyển'],
  ['shipments.cancel', 'Hủy lô hàng'],
  ['shipments.depart', 'Bắt đầu vận chuyển'],
  ['shipments.complete', 'Hoàn thành lô hàng'],
  ['trips.create', 'Tạo chuyến'],
  ['trips.depart', 'Xuất phát'],
  ['trips.complete', 'Hoàn thành chuyến'],
  ['trips.cancel', 'Hủy chuyến'],
  ['trips.update_notes', 'Cập nhật ghi chú chuyến'],
  ['trips.proof', 'Xác nhận giao hàng'],
  ['trips.allocate_manual_off', 'Cho phép tắt lạnh thủ công'],
  ['delivery_proofs.create', 'Thêm bằng chứng giao hàng'],
  ['alerts.opened', 'Phát hiện cảnh báo'],
  ['alerts.recurred', 'Cảnh báo tái diễn'],
  ['alerts.recovered', 'Điều kiện trở lại bình thường'],
  ['alerts.acknowledge', 'Xác nhận cảnh báo'],
  ['alerts.resolve', 'Xử lý cảnh báo'],
  ['notifications.mark_read', 'Đánh dấu đã đọc'],
  ['temperature_configs.create', 'Tạo cấu hình nhiệt độ'],
  ['temperature_configs.admin_device_range', 'Đặt ngưỡng nhiệt thiết bị'],
  ['temperature_configs.supersede', 'Thay thế cấu hình nhiệt độ'],
  ['devices.allocate_config_version', 'Cấp phiên bản cấu hình'],
  ['devices.dispatch_call', 'Yêu cầu gọi điều phối'],
  ['device_commands.create', 'Tạo lệnh thiết bị'],
  ['device_commands.supersede', 'Thay thế lệnh thiết bị'],
  ['device_commands.admin_relay_control', 'Điều khiển làm lạnh'],
  ['device_commands.create_relay', 'Điều khiển làm lạnh'],
  ['device_commands.set_network_mode', 'Chọn chế độ mạng'],
  ['device_commands.set_wifi', 'Cài đặt Wi-Fi'],
  ['device_commands.scan_wifi', 'Quét Wi-Fi'],
  ['device_commands.get_network_status', 'Kiểm tra kết nối mạng'],
  ['outbox_events.create', 'Đưa lệnh vào hàng đợi'],
]);

const intents = new Map([
  ['check_temperature', 'Kiểm tra nhiệt độ'],
  ['recommend_temperature', 'Gợi ý nhiệt độ theo loại hàng'],
  ['check_alerts', 'Kiểm tra cảnh báo'],
  ['check_device_status', 'Kiểm tra trạng thái thiết bị'],
  ['check_offline', 'Kiểm tra thiết bị mất kết nối'],
  ['check_excursions', 'Kiểm tra nhiệt độ vượt ngưỡng'],
  ['check_door_and_cooling', 'Kiểm tra cửa và hệ thống làm lạnh'],
  ['check_threshold_version', 'Kiểm tra phiên bản ngưỡng nhiệt'],
  ['check_shipment_info', 'Tra cứu lô hàng'],
  ['add_trip_note', 'Yêu cầu thêm ghi chú chuyến'],
  ['acknowledge_alert', 'Yêu cầu xác nhận cảnh báo'],
  ['forbidden_change_threshold', 'Yêu cầu đổi ngưỡng nhiệt'],
  ['forbidden_other_data', 'Yêu cầu dữ liệu ngoài phạm vi'],
  ['help_capabilities', 'Hỏi cách sử dụng trợ lý'],
  ['out_of_scope', 'Câu hỏi ngoài phạm vi'],
]);

function actorOf(row: ApiAuditLogRow, context: AuditContext) {
  const id = row.actor_id;
  if (!id) return { nguoiThucHien: 'Hệ thống', vaiTro: 'Hệ thống' };

  const self = context.me?.id === id ? context.me : null;
  const driver = context.drivers.get(id);
  const knownRole = self?.role_code ?? (driver ? 'driver' : context.customers.has(id) ? 'customer' : '');
  const role = roles.get(String(row.payload?.role)) ?? roles.get(knownRole);
  const name = self?.full_name?.trim() || driver?.name;
  return {
    nguoiThucHien: name || `${role ?? 'Tài khoản'} #${id.slice(0, 8)}`,
    vaiTro: role ?? 'Chưa xác định',
  };
}

function auditDetail(row: ApiAuditLogRow, context: AuditContext) {
  const payload = row.payload ?? {};
  const id = row.entity_id;
  const parts: string[] = [];
  if (row.action === 'assistant.voice_query') {
    parts.push(intents.get(String(payload.intent)) ?? 'Truy vấn trợ lý');
    if (typeof payload.allowed === 'boolean') parts.push(payload.allowed ? 'Được phép' : 'Bị từ chối');
  } else if (row.action === 'profiles.update') {
    parts.push(id === row.actor_id ? 'Thông tin cá nhân' : `Hồ sơ #${id.slice(0, 8)}`);
  } else if (row.action === 'profiles.update_notifications') {
    for (const [key, label] of [['email', 'Email'], ['sms', 'SMS'], ['temperature', 'Cảnh báo nhiệt']]) {
      if (typeof payload[key] === 'boolean') parts.push(`${label} ${payload[key] ? 'bật' : 'tắt'}`);
    }
  } else if (row.entity === 'alerts') {
    parts.push(`Cảnh báo #${id.slice(0, 8)}`);
  } else if (row.entity === 'account_access') {
    parts.push(context.drivers.get(id)?.name ?? `Tài khoản #${id.slice(0, 8)}`);
  }

  const tripId = row.entity === 'trips' ? id : String(payload.trip_id ?? '');
  const shipmentId = row.entity === 'shipments' ? id : context.tripShipments.get(tripId) ?? payload.shipment_id;
  if (typeof shipmentId === 'string') {
    parts.push(context.shipmentCodes.get(shipmentId) ?? formatShipmentCode(shipmentId, row.created_at));
  } else if (tripId) {
    parts.push(`Chuyến #${tripId.slice(0, 8)}`);
  }
  const deviceId = row.entity === 'devices' ? id : String(payload.device_id ?? '');
  if (deviceId) parts.push(context.devices.get(deviceId)?.device_code ?? `Thiết bị #${deviceId.slice(0, 8)}`);
  if (row.entity === 'device_commands') {
    if (payload.mode === 'auto') parts.push('Tự động');
    else if (payload.state === 'on' || payload.state === 'off') parts.push(payload.state === 'on' ? 'Bật lạnh' : 'Tắt lạnh');
  }
  const min = payload.target_min ?? payload.defaultMin;
  const max = payload.target_max ?? payload.defaultMax;
  if (typeof min === 'number' && typeof max === 'number') parts.push(rangeVi(min, max));
  const version = payload.version ?? payload.config_version_no;
  if (typeof version === 'number') parts.push(`Phiên bản ${version}`);
  if (typeof payload.reason === 'string' && payload.reason.trim()) parts.push(payload.reason.trim());
  if (typeof payload.command_id === 'string') parts.push(`Lệnh #${payload.command_id.slice(0, 8)}`);
  return parts.join(' · ') || `Bản ghi #${row.id}`;
}

export function formatAuditLog(row: ApiAuditLogRow, context: AuditContext): NhatKyHoatDong {
  return {
    id: String(row.id),
    thoiGian: row.created_at,
    ...actorOf(row, context),
    hanhDong: actions.get(row.action) ?? 'Hoạt động khác',
    chiTiet: auditDetail(row, context),
  };
}
