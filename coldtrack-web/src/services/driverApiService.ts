import { driverMockConfig, initialDriverSettings } from '../mock/driver';
import type { CanhBao, NguoiDung } from '../mock/types';
import { rangeVi } from './adminTypes';
import type { HistoryTrip, Telemetry, TemperatureConfig } from './adminTypes';
import { mapAlertSeverityVi, mapAlertTitleVi, type ApiAlertRow, type ApiTripRow } from './adminApiService';
import { apiRequest, ApiRequestError, updateMyProfileApi } from './apiClient';
import { readMyProfile } from './profileApi';
import { devicesApi } from './devicesApi';
import { DriverError } from './driverTypes';
import type { DriverData, DriverRuntime, DriverService, DriverSettings, DriverTrip } from './driverTypes';
import { formatShipmentCode } from './shipmentCode';
import { formatVnTruckPlate } from './vehiclePlate';

const DEFAULT_TEMPERATURE: TemperatureConfig = {
  min: -25,
  max: 25,
  defaultMin: -20,
  defaultMax: -18,
  nearMargin: 1,
  criticalMargin: 2,
};

const DEMO_HISTORY_TEMP_NOTE = '';
void DEMO_HISTORY_TEMP_NOTE;

export function createDriverApiService(actor: NguoiDung): DriverService {
  const tripVersions = new Map<string, number>();
  const codeToTripId = new Map<string, string>();
  const alertVersions = new Map<string, number>();
  let notifications: DriverSettings['notifications'] = initialDriverSettings(actor).notifications;

  return {
    async load(signal?: AbortSignal): Promise<DriverData> {
      const [trips, alertRows, me, notifRes] = await Promise.all([
        apiRequest<ApiTripRow[]>('/api/v1/trips', { signal }),
        apiRequest<ApiAlertRow[]>('/api/v1/alerts', { signal }),
        readMyProfile(signal).catch(() => null),
        apiRequest<DriverSettings['notifications']>('/api/v1/me/notifications', { signal }).catch(() => null),
      ]);
      signal?.throwIfAborted();
      if (notifRes) notifications = notifRes;

      tripVersions.clear();
      codeToTripId.clear();
      alertVersions.clear();
      for (const t of trips) {
        tripVersions.set(t.id, t.version);
        const code = formatShipmentCode(t.shipment_id, t.created_at);
        codeToTripId.set(code, t.id);
        codeToTripId.set(t.id, t.id);
      }
      for (const a of alertRows) alertVersions.set(a.id, a.version);

      const active = trips.find(t => t.status === 'in_transit') ?? trips.find(t => t.status === 'scheduled') ?? null;
      let latest = null;
      let points: Telemetry[] = [];

      if (active?.device_id) {
        const [latestRes, telemetryRes] = await Promise.all([
          devicesApi.getLatestState(active.device_id, signal).catch(() => null),
          devicesApi.getTelemetry(active.device_id, 30, signal).catch(() => null),
        ]);
        latest = latestRes;
        if (telemetryRes) {
          points = telemetryRes.items
            .filter(item => item.temperature_c !== null)
            .map(item => ({
              time: item.measured_at_device ?? item.received_at,
              temperature: item.temperature_c as number,
              humidity: item.humidity_pct ?? 0,
              battery: 100,
              connection: 'Đã kết nối',
              location: item.gps_fix && item.lat != null && item.lng != null ? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}` : 'Đang cập nhật GPS',
            }))
            .reverse();
        }
      }

      const current: DriverTrip | null = active
        ? {
            ma: formatShipmentCode(active.shipment_id, active.created_at),
            tenHang: active.product_type ?? 'Lô hàng lạnh',
            soThung: 0,
            khoiLuongKg: 0,
            diemLay: 'Kho lạnh gửi hàng',
            diemGiao: 'Điểm nhận hàng',
            thoiGianKhoiHanh: active.departed_at ?? active.created_at,
            trangThai: active.status === 'in_transit' ? 'Đang vận chuyển' : 'Chờ xuất phát',
            maTaiXe: active.driver_id,
            maThietBi: active.device_id,
            daiNhietMin: active.target_min ?? -20,
            daiNhietMax: active.target_max ?? -18,
            nhietDoHienTai: latest?.temperature_c ?? points.at(-1)?.temperature,
            tenKhachHang: 'Khách hàng',
            ghiChu: active.driver_notes ?? undefined,
          }
        : null;

      const runtime: DriverRuntime | null = active
        ? {
            connected: latest?.connection_state === 'online',
            refrigeratorConnected: latest?.relay_state !== null && latest?.connection_state === 'online',
            door: latest?.door_open === true ? 'Đang mở' : latest?.door_open === false ? 'Đã đóng' : 'Không xác định',
            location:
              latest?.gps_fix && latest.lat != null && latest.lng != null
                ? `${latest.lat.toFixed(4)}, ${latest.lng.toFixed(4)}`
                : 'Đang cập nhật GPS',
            seal: `NP-${active.id.slice(0, 8)}`,
            pendingRecords: 0,
            packaging: 'Tiêu chuẩn',
          }
        : null;

      const alerts: CanhBao[] = active
        ? alertRows
            .filter(a => a.trip_id === active.id)
            .map(a => {
              const alertType = a.type ?? a.alert_type;
              const statusLabel =
                a.status === 'open' ? 'Đang mở' : a.status === 'acknowledged' ? 'Đã xác nhận' : 'Đã xử lý';
              return {
                id: a.id,
                maLo: formatShipmentCode(active.shipment_id, active.created_at),
                thoiGian: a.opened_at,
                mucDo: mapAlertSeverityVi(alertType, a.severity),
                tieuDe: mapAlertTitleVi(alertType),
                noiDung: `Trạng thái: ${statusLabel}`,
                daXuLy: a.status === 'resolved',
                ghiChuXuLy: a.resolution_note ?? undefined,
                thoiGianXuLy: a.resolved_at ?? undefined,
              };
            })
        : [];

      const history: HistoryTrip[] = trips
        .filter(t => t.status === 'completed')
        .map(t => {
          const isPass = t.result !== 'violation' && t.result !== 'failed';
          const min = t.target_min ?? -20;
          const max = t.target_max ?? -18;
          return {
            ma: formatShipmentCode(t.shipment_id, t.created_at),
            ngayChay: (t.completed_at ?? t.created_at).slice(0, 10),
            tenHang: t.product_type ?? 'Lô hàng lạnh',
            tuyenDuong: 'Kho lạnh gửi hàng → Điểm nhận hàng',
            xeBienSo: formatVnTruckPlate(t.vehicle_id),
            taiXeTen: me?.full_name ?? actor.ten,
            khachHangTen: 'Khách hàng',
            daiNhiet: rangeVi(min, max),
            rangeMin: min,
            rangeMax: max,
            ketQua: isPass ? 'Đúng nhiệt độ' : 'Có cảnh báo',
            nhietDoKetThuc: t.final_temperature_c ?? undefined,
            trangThaiDatChuan: isPass ? 'Đạt chuẩn' : 'Không đạt',
            soLanCanhBao: alertRows.filter(a => a.trip_id === t.id).length,
            driverId: t.driver_id,
            tripId: t.id,
            departedAt: t.departed_at,
            completedAt: t.completed_at,
            distanceKm: t.total_distance_km ?? null,
            durationSeconds: t.total_duration_seconds ?? null,
          };
        });

      const profile: NguoiDung = me
        ? {
            ...actor,
            id: me.id,
            profileVersion: me.version,
            ten: me.full_name?.trim() || actor.ten,
            email: me.email || actor.email,
            soDienThoai: me.phone ?? actor.soDienThoai,
          }
        : actor;

      return {
        current,
        runtime,
        alerts,
        points,
        history,
        adjustments: [],
        acknowledgements: alertRows
          .filter(a => a.acknowledged_at)
          .map(a => ({
            alertId: a.id,
            driverId: actor.id,
            note: 'Đã xác nhận',
            time: a.acknowledged_at as string,
          })),
        settings: { profile, notifications: { ...notifications } },
        config: driverMockConfig(DEFAULT_TEMPERATURE, 7),
        now: new Date().toISOString(),
      };
    },

    async setTemperature(_tripId: string, _target: number): Promise<void> {
      throw new DriverError('Thay đổi dải nhiệt độ mục tiêu do Điều phối thực hiện.');
    },

    async requestAdjustment(_tripId: string, _input): Promise<void> {
      throw new DriverError('Vui lòng liên hệ Điều phối để cập nhật dải nhiệt độ chuyến.');
    },

    async reportIncident(tripId: string, input): Promise<void> {
      const realTripId = codeToTripId.get(tripId) ?? tripId;
      const version = tripVersions.get(realTripId);
      if (version === undefined) throw new DriverError('Không tìm thấy chuyến hiện tại.');
      try {
        await apiRequest(`/api/v1/trips/${encodeURIComponent(realTripId)}/notes`, {
          method: 'PATCH',
          body: { version, driver_notes: `[${input.type}] ${input.description.trim()}` },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new DriverError(err.message);
        throw err;
      }
    },

    async acknowledgeAlert(_tripId: string, alertId: string, _note: string): Promise<void> {
      const version = alertVersions.get(alertId);
      if (version === undefined) throw new DriverError('Không tìm thấy cảnh báo. Vui lòng tải lại.');
      try {
        await apiRequest(`/api/v1/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
          method: 'POST',
          body: { version },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new DriverError(err.message);
        throw err;
      }
    },

    async finishTrip(tripId: string, _reason: string): Promise<void> {
      const realTripId = codeToTripId.get(tripId) ?? tripId;
      const version = tripVersions.get(realTripId);
      if (version === undefined) throw new DriverError('Không tìm thấy chuyến hiện tại.');
      try {
        await apiRequest(`/api/v1/trips/${encodeURIComponent(realTripId)}/complete`, {
          method: 'POST',
          body: { version },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new DriverError(err.message);
        throw err;
      }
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
        if (err instanceof ApiRequestError) throw new DriverError(err.message);
        throw err;
      }
    },

    async saveNotifications(next: DriverSettings['notifications']): Promise<void> {
      try {
        notifications = await apiRequest<DriverSettings['notifications']>('/api/v1/me/notifications', {
          method: 'PATCH',
          body: {
            email: Boolean(next.email),
            sms: Boolean(next.sms),
            temperature: Boolean(next.temperature),
          },
        });
      } catch (err) {
        if (err instanceof ApiRequestError) throw new DriverError(err.message);
        throw err;
      }
    },

    async setConnection(_tripId: string, _connected: boolean): Promise<void> {
      throw new DriverError('Trạng thái kết nối được cập nhật trực tiếp từ thiết bị IoT.');
    },
  };
}
