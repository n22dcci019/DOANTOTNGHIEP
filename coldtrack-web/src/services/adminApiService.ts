import type { CanhBao, LoHang, MucDoCanhBao, NguoiDung, NhatKyHoatDong, Xe } from '../mock/types';
import { AdminError, rangeVi, validateShipmentThresholds, validateThresholds } from './adminTypes';
import type { AdminData, AdminService, Assignment, Driver, HistoryTrip, Settings, TemperatureConfig } from './adminTypes';
import { apiRequest, ApiRequestError, updateMyProfileApi } from './apiClient';
import { readMyProfile } from './profileApi';
import type { ApiShipmentRow } from './customerApiService';
import { mapShipmentStatusVi } from './customerApiService';
import type { LiveDeviceSummary } from './devicesApi';
import { parseWarehouseNotes, resolveShipmentWeightKg } from './shipmentNotes';
import { formatShipmentCode } from './shipmentCode';
import { formatVnTruckPlate } from './vehiclePlate';
import { formatAuditLog, type ApiAuditLogRow } from './adminAudit';

export interface ApiTripRow {
  product_type?: string;
  target_min?: number;
  target_max?: number;
  final_temperature_c?: number | null;
  id: string;
  shipment_id: string;
  vehicle_id: string;
  driver_id: string;
  device_id: string;
  status: string;
  departed_at: string | null;
  completed_at: string | null;
  total_distance_km?: number | null;
  total_duration_seconds?: number | null;
  result: string | null;
  driver_notes: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ApiAlertRow {
  id: string;
  trip_id: string;
  device_id: string;
  type?: string;
  alert_type?: string;
  severity?: string;
  status: string;
  opened_at: string;
  acknowledged_at: string | null;
  recovered_at?: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
  version: number;
}

interface ApiDriverRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  role_code: string;
  status: string;
  vehicle: { id: string; plate: string } | null;
  current_trip: {
    id: string;
    status: string;
    shipment_id: string;
    device_id: string;
    vehicle_id: string;
  } | null;
}

function mapDriver(row: ApiDriverRow): Driver {
  const fullName = row.full_name?.trim();
  const email = row.email?.trim() || (fullName?.includes('@') ? fullName : undefined);
  const label = email?.toLowerCase().endsWith('@example.test') ? 'Tài xế kiểm thử' : 'Tài xế';
  const available = row.status === 'active' && !row.current_trip;
  let statusLabel = available ? 'Rảnh' : 'Đang hoạt động';
  if (row.status === 'suspended') statusLabel = 'Tạm khóa';
  else if (row.status === 'pending') statusLabel = 'Chờ duyệt';
  else if (row.current_trip?.status === 'scheduled') statusLabel = 'Chờ xuất phát';
  return {
    id: row.id,
    userId: row.id,
    name: fullName && !fullName.includes('@') ? fullName : `${label} #${row.id.slice(0, 8)}`,
    phone: row.phone?.trim() ?? '',
    email,
    available,
    statusLabel,
  };
}

interface ApiAuditLogsResponse {
  items: ApiAuditLogRow[];
  next_cursor: string | null;
}

export function mapAlertTitleVi(type?: string): string {
  switch (type) {
    case 'temp_high':
      return 'Nhiệt độ vượt ngưỡng cao';
    case 'temp_low':
      return 'Nhiệt độ dưới ngưỡng thấp';
    case 'door_open':
      return 'Cửa thùng hàng mở lâu';
    case 'connection_lost':
      return 'Mất kết nối thiết bị';
    default:
      return type || 'Cảnh báo hệ thống';
  }
}

export function mapAlertSeverityVi(type?: string, severity?: string): MucDoCanhBao {
  if (severity === 'critical' || severity === 'high') return 'Nghiêm trọng';
  if (severity === 'warning' || severity === 'medium') return 'Cảnh báo';
  if (severity === 'info' || severity === 'low') return 'Thông tin';
  if (type === 'temp_high' || type === 'temp_low') return 'Nghiêm trọng';
  if (type === 'door_open' || type === 'connection_lost') return 'Cảnh báo';
  return 'Cảnh báo';
}

export function createAdminApiService(): AdminService {
  const shipmentVersions = new Map<string, { version: number; status: string }>();
  const shipmentCodeToId = new Map<string, string>();
  const tripVersions = new Map<string, number>();
  const shipmentToTrip = new Map<string, ApiTripRow>();
  const alertVersions = new Map<string, number>();
  const vehicleToDevice = new Map<string, string>();

  let localTemperature: TemperatureConfig = {
    min: -25,
    max: 25,
    defaultMin: -20,
    defaultMax: -18,
    nearMargin: 1,
    criticalMargin: 2,
  };
  let localNotifications: Settings['notifications'] = {
    email: true,
    sms: false,
    temperature: true,
  };

  return {
    async load(signal?: AbortSignal): Promise<AdminData> {
      const [shipmentRows, tripRows, alertRows, deviceRows, driverRows, auditRes, me, notifRes, threshRes] = await Promise.all([
        apiRequest<ApiShipmentRow[]>('/api/v1/shipments', { signal }),
        apiRequest<ApiTripRow[]>('/api/v1/trips', { signal }),
        apiRequest<ApiAlertRow[]>('/api/v1/alerts', { signal }),
        apiRequest<LiveDeviceSummary[]>('/api/v1/devices', { signal }),
        apiRequest<ApiDriverRow[]>('/api/v1/drivers', { signal }),
        apiRequest<ApiAuditLogsResponse>('/api/v1/audit-logs?limit=50', { signal }),
        readMyProfile(signal).catch(() => null),
        apiRequest<Settings['notifications']>('/api/v1/me/notifications', { signal }).catch(() => null),
        apiRequest<TemperatureConfig>('/api/v1/settings/temperature-thresholds', { signal }).catch(() => null),
      ]);
      signal?.throwIfAborted();
      if (notifRes) localNotifications = notifRes;
      if (threshRes) localTemperature = threshRes;

      shipmentVersions.clear();
      shipmentCodeToId.clear();
      tripVersions.clear();
      shipmentToTrip.clear();
      alertVersions.clear();
      vehicleToDevice.clear();

      const deviceById = new Map<string, LiveDeviceSummary>();
      const vehiclePlateById = new Map<string, string>();
      for (const dev of deviceRows) {
        deviceById.set(dev.id, dev);
        if (dev.vehicle) {
          vehicleToDevice.set(dev.vehicle.id, dev.id);
          vehiclePlateById.set(dev.vehicle.id, formatVnTruckPlate(dev.vehicle.plate, dev.device_code));
        }
      }

      const drivers = driverRows.map(mapDriver);
      const driverById = new Map(drivers.map(driver => [driver.id, driver]));

      const tripToShipmentId = new Map<string, string>();
      const activeVehicleIds = new Set<string>();
      for (const trip of tripRows) {
        tripVersions.set(trip.id, trip.version);
        shipmentToTrip.set(trip.shipment_id, trip);
        tripToShipmentId.set(trip.id, trip.shipment_id);
        if (trip.status === 'scheduled' || trip.status === 'in_transit') {
          activeVehicleIds.add(trip.vehicle_id);
        }
      }

      const shipmentById = new Map<string, ApiShipmentRow>();
      const shipmentCodeById = new Map<string, string>();
      const requests: LoHang[] = [];
      const shipments: LoHang[] = [];
      const orderedShipments = [...shipmentRows].sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
      );

      for (const row of orderedShipments) {
        shipmentById.set(row.id, row);
        shipmentVersions.set(row.id, { version: row.version, status: row.status });
        const code = formatShipmentCode(row.id, row.created_at);
        shipmentCodeById.set(row.id, code);
        shipmentCodeToId.set(code, row.id);
        shipmentCodeToId.set(row.id, row.id);
        const trip = shipmentToTrip.get(row.id);
        const driver = trip ? driverById.get(trip.driver_id) : undefined;
        const dev = trip ? deviceById.get(trip.device_id) : undefined;
        const min = Number(trip?.target_min ?? row.temp_min);
        const max = Number(trip?.target_max ?? row.temp_max);
        const parsed = parseWarehouseNotes(row.warehouse_notes);

        const mapped: LoHang = {
          ma: code,
          tenHang: row.product_type,
          soThung: 0,
          khoiLuongKg: resolveShipmentWeightKg(row, parsed),
          quyCachDongGoi: parsed.quyCachDongGoi,
          diemLay: parsed.diemLay ?? 'Kho lạnh gửi hàng',
          diemGiao: parsed.diemGiao ?? 'Điểm nhận hàng',
          thoiGianKhoiHanh: trip?.departed_at ?? parsed.thoiGianKhoiHanh ?? row.created_at,
          thoiGianHoanThanh: trip?.completed_at ?? undefined,
          trangThai: mapShipmentStatusVi(row.status),
          maXe: trip ? vehiclePlateById.get(trip.vehicle_id) : undefined,
          maTaiXe: trip?.driver_id,
          tenTaiXe: driver?.name,
          soDienThoaiTaiXe: driver?.phone || undefined,
          maThietBi: dev?.device_code,
          daiNhietMin: Number.isFinite(min) ? min : -20,
          daiNhietMax: Number.isFinite(max) ? max : -18,
          khachHangId: row.customer_id,
          tenKhachHang: row.customer_id.slice(0, 8),
          ghiChu: parsed.ghiChu,
          lyDoTuChoi: row.rejected_reason ?? undefined,
        };

        if (row.status === 'pending_review' || row.status === 'draft' || (row.status === 'approved' && !trip)) {
          mapped.trangThai = 'Chờ điều phối duyệt';
          requests.push(mapped);
        } else {
          shipments.push(mapped);
        }
      }

      const vehicles: Xe[] = deviceRows
        .filter((d): d is LiveDeviceSummary & { vehicle: { id: string; plate: string } } => d.vehicle !== null)
        .map(d => {
          const isBusy = activeVehicleIds.has(d.vehicle.id);
          const isOffline = d.connection_state === 'offline';
          return {
            id: d.vehicle.id,
            bienSo: formatVnTruckPlate(d.vehicle.plate, d.device_code),
            loaiXe: d.is_simulated ? 'Xe đông lạnh (Mô phỏng)' : 'Xe đông lạnh',
            taiTrongKg: 5000,
            trangThai: isBusy ? 'Đang hoạt động' : isOffline ? 'Mất kết nối' : 'Rảnh',
            maThietBi: d.device_code,
            nhietDoMinHoTro: -25,
            nhietDoMaxHoTro: 25,
            viTriHienTai: 'Đang cập nhật GPS',
            capNhatLuc: d.last_received_at ?? d.last_seen_at ?? new Date().toISOString(),
          };
        });

      const alerts: CanhBao[] = alertRows.map(a => {
        alertVersions.set(a.id, a.version);
        const alertType = a.type ?? a.alert_type;
        const statusLabel =
          a.status === 'open' ? 'Đang mở' : a.status === 'acknowledged' ? 'Đã xác nhận' : 'Đã xử lý';
        const shipmentId = tripToShipmentId.get(a.trip_id);
        return {
          id: a.id,
          maLo: shipmentId ? (shipmentCodeById.get(shipmentId) ?? formatShipmentCode(shipmentId, a.opened_at)) : a.trip_id,
          thoiGian: a.opened_at,
          mucDo: mapAlertSeverityVi(alertType, a.severity),
          tieuDe: mapAlertTitleVi(alertType),
          noiDung: `Thiết bị ${deviceById.get(a.device_id)?.device_code ?? a.device_id} · Trạng thái: ${statusLabel}`,
          daXuLy: a.status === 'resolved',
          ghiChuXuLy: a.resolution_note ?? undefined,
          thoiGianXuLy: a.resolved_at ?? undefined,
        };
      });

      const history: HistoryTrip[] = tripRows
        .filter(t => t.status === 'completed')
        .map(t => {
          const sh = shipmentById.get(t.shipment_id);
          const parsed = parseWarehouseNotes(sh?.warehouse_notes);
          const min = Number(t.target_min ?? sh?.temp_min ?? -20);
          const max = Number(t.target_max ?? sh?.temp_max ?? -18);
          const isPass = t.result !== 'violation' && t.result !== 'failed';
          return {
            ma: sh ? (shipmentCodeById.get(sh.id) ?? formatShipmentCode(sh.id, sh.created_at)) : formatShipmentCode(t.shipment_id, t.created_at),
            ngayChay: (t.completed_at ?? t.created_at).slice(0, 10),
            tenHang: sh?.product_type ?? 'Lô hàng lạnh',
            tuyenDuong: `${parsed.diemLay ?? 'Kho lạnh gửi hàng'} → ${parsed.diemGiao ?? 'Điểm nhận hàng'}`,
            xeBienSo: vehiclePlateById.get(t.vehicle_id) ?? '—',
            taiXeTen: driverById.get(t.driver_id)?.name ?? '—',
            khachHangTen: sh?.customer_id.slice(0, 8) ?? '—',
            daiNhiet: rangeVi(min, max),
            rangeMin: min,
            rangeMax: max,
            ketQua: isPass ? 'Đúng nhiệt độ' : 'Có cảnh báo',
            nhietDoKetThuc: t.final_temperature_c ?? undefined,
            trangThaiDatChuan: isPass ? 'Đạt chuẩn' : 'Không đạt',
            soLanCanhBao: alertRows.filter(a => a.trip_id === t.id).length,
            driverId: t.driver_id,
            customerId: sh?.customer_id,
            tripId: t.id,
            departedAt: t.departed_at,
            completedAt: t.completed_at,
            distanceKm: t.total_distance_km ?? null,
            durationSeconds: t.total_duration_seconds ?? null,
          };
        });

      const auditContext = {
        me,
        drivers: driverById,
        customers: new Set(shipmentRows.map(row => row.customer_id)),
        devices: deviceById,
        shipmentCodes: shipmentCodeById,
        tripShipments: tripToShipmentId,
      };
      const logs: NhatKyHoatDong[] = (auditRes.items ?? []).map(row => formatAuditLog(row, auditContext));

      const profile: NguoiDung = {
        id: me?.id ?? '',
        profileVersion: me?.version,
        ten: me?.full_name?.trim() || 'Điều phối viên',
        email: me?.email ?? '',
        soDienThoai: me?.phone ?? undefined,
        vaiTro: 'dieu-phoi',
        nhanHienThi: 'Điều phối',
      };

      return {
        shipments,
        requests,
        devices: deviceRows,
        vehicles,
        drivers,
        alerts,
        history,
        logs,
        telemetry: {},
        settings: {
          profile,
          notifications: { ...localNotifications },
          temperature: { ...localTemperature },
          thresholdDesignId: 'system-default',
        },
        now: new Date().toISOString(),
        pageSize: 7,
        mapPoints: [],
      };
    },

    async approve(id: string, input: Assignment): Promise<void> {
      const error = validateShipmentThresholds(localTemperature, input.min, input.max);
      if (error) throw new AdminError(error, 'temperature');
      const deviceId = vehicleToDevice.get(input.vehicleId);
      if (!deviceId) throw new AdminError('Xe được chọn chưa gắn thiết bị giám sát IoT.', 'vehicle');

      const realId = shipmentCodeToId.get(id) ?? id;
      const meta = shipmentVersions.get(realId);
      if (!meta) throw new AdminError('Không tìm thấy thông tin lô hàng. Vui lòng tải lại.');

      try {
        let currentVersion = meta.version;
        if (meta.status === 'pending_review') {
          const approved = await apiRequest<ApiShipmentRow>(`/api/v1/shipments/${encodeURIComponent(realId)}/approve`, {
            method: 'POST',
            body: { version: currentVersion },
          });
          currentVersion = approved.version;
          shipmentVersions.set(realId, { version: currentVersion, status: 'approved' });
        }
        await apiRequest(`/api/v1/shipments/${encodeURIComponent(realId)}/assign`, {
          method: 'POST',
          body: {
            version: currentVersion,
            vehicle_id: input.vehicleId,
            driver_id: input.driverId,
            device_id: deviceId,
            target_min: input.min,
            target_max: input.max,
          },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new AdminError(err.message);
        throw err;
      }
    },

    async reject(id: string, reason: string): Promise<void> {
      if (!reason.trim()) throw new AdminError('Vui lòng nhập lý do từ chối.', 'reason');
      const realId = shipmentCodeToId.get(id) ?? id;
      const meta = shipmentVersions.get(realId);
      if (!meta) throw new AdminError('Không tìm thấy thông tin lô hàng. Vui lòng tải lại.');
      try {
        await apiRequest(`/api/v1/shipments/${encodeURIComponent(realId)}/reject`, {
          method: 'POST',
          body: { version: meta.version, rejected_reason: reason.trim() },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new AdminError(err.message);
        throw err;
      }
    },

    async resolveAlert(id: string, note: string): Promise<void> {
      if (!note.trim()) throw new AdminError('Vui lòng nhập ghi chú xử lý.', 'note');
      const version = alertVersions.get(id);
      if (version === undefined) throw new AdminError('Không tìm thấy cảnh báo. Vui lòng tải lại.');
      try {
        await apiRequest(`/api/v1/alerts/${encodeURIComponent(id)}/resolve`, {
          method: 'POST',
          body: { version, resolution_note: note.trim() },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new AdminError(err.message);
        throw err;
      }
    },

    async updateTripRange(id: string, min: number, max: number, reason: string): Promise<void> {
      if (!reason.trim()) throw new AdminError('Vui lòng nhập lý do thay đổi.');
      const realId = shipmentCodeToId.get(id) ?? id;
      const trip = shipmentToTrip.get(realId);
      const tripId = trip?.id ?? realId;
      const version = trip?.version ?? tripVersions.get(tripId);
      if (version === undefined) throw new AdminError('Không tìm thấy chuyến đang hoạt động để cập nhật dải nhiệt.');
      try {
        await apiRequest(`/api/v1/trips/${encodeURIComponent(tripId)}/temperature-configs`, {
          method: 'POST',
          body: { version, target_min: min, target_max: max },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new AdminError(err.message);
        throw err;
      }
    },

    async finishManagedTrip(_id: string, _reason: string): Promise<void> {
      throw new AdminError('Hoàn thành chuyến cần tài xế tải ảnh bằng chứng giao hàng và xác nhận trên ứng dụng tài xế.');
    },

    async reportManagedIncident(_id: string, _type: string, _description: string): Promise<void> {
      throw new AdminError('Hệ thống cảnh báo được sinh tự động từ dữ liệu cảm biến IoT trên backend.');
    },

    async saveProfile(profile: NguoiDung): Promise<void> {
      try {
        await updateMyProfileApi({
          version: profile.profileVersion,
          full_name: profile.ten,
          phone: profile.soDienThoai,
          email: profile.email,
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new AdminError(err.message);
        throw err;
      }
    },

    async saveNotifications(notifications: Settings['notifications']): Promise<void> {
      try {
        localNotifications = await apiRequest<Settings['notifications']>('/api/v1/me/notifications', {
          method: 'PATCH',
          body: {
            email: Boolean(notifications.email),
            sms: Boolean(notifications.sms),
            temperature: Boolean(notifications.temperature),
          },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new AdminError(err.message);
        throw err;
      }
    },

    async saveThresholds(config: TemperatureConfig, reason: string): Promise<void> {
      const error = validateThresholds(config);
      if (error) throw new AdminError(error, 'temperature');
      if (!reason.trim()) throw new AdminError('Vui lòng nhập lý do thay đổi để lưu vết kiểm toán.', 'reason');
      try {
        localTemperature = await apiRequest<TemperatureConfig>('/api/v1/settings/temperature-thresholds', {
          method: 'PATCH',
          body: {
            defaultMin: config.defaultMin,
            defaultMax: config.defaultMax,
            nearMargin: config.nearMargin,
            criticalMargin: config.criticalMargin,
            reason: reason.trim(),
          },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new AdminError(err.message);
        throw err;
      }
    },
  };
}
