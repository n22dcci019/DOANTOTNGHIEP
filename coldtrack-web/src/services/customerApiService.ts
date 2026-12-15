import { customerMockConfig, initialCustomerSettings } from '../mock/customer';
import type { NguoiDung, TrangThaiLoHang } from '../mock/types';
import type { TemperatureConfig } from './adminTypes';
import { rangeVi } from './adminTypes';
import { apiRequest, ApiRequestError, updateMyProfileApi } from './apiClient';
import { readMyProfile } from './profileApi';
import { CustomerError } from './customerTypes';
import type { CustomerData, CustomerService, CustomerSettings, CustomerShipment, CustomerTrip, ShipmentForm } from './customerTypes';
import { formatCoordinates } from '../utils/geo';
import { shipmentJourney, validateShipmentForm } from './customerValidation';
import { parseWarehouseNotes, resolveShipmentWeightKg } from './shipmentNotes';
import { formatShipmentCode } from './shipmentCode';

export interface ApiShipmentRow {
  id: string;
  customer_id: string;
  product_type: string;
  temp_min: number | string;
  temp_max: number | string;
  weight_kg?: number | string | null;
  warehouse_notes: string | null;
  status: string;
  rejected_reason: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

const DEFAULT_TEMPERATURE: TemperatureConfig = {
  min: -25,
  max: 25,
  defaultMin: -20,
  defaultMax: -18,
  nearMargin: 1,
  criticalMargin: 2,
};

export function mapShipmentStatusVi(status: string): TrangThaiLoHang {
  switch (status) {
    case 'draft':
    case 'pending_review':
      return 'Chờ điều phối duyệt';
    case 'approved':
    case 'scheduled':
      return 'Chờ xuất phát';
    case 'in_transit':
      return 'Đang vận chuyển';
    case 'completed':
      return 'Hoàn thành';
    case 'rejected':
    case 'cancelled':
      return 'Từ chối';
    default:
      return 'Chờ điều phối duyệt';
  }
}

export function mapApiShipmentToCustomer(row: ApiShipmentRow): CustomerShipment {
  const min = Number(row.temp_min);
  const max = Number(row.temp_max);
  const parsed = parseWarehouseNotes(row.warehouse_notes);
  return {
    ma: formatShipmentCode(row.id, row.created_at),
    tenHang: row.product_type,
    soThung: 0,
    khoiLuongKg: resolveShipmentWeightKg(row, parsed),
    quyCachDongGoi: parsed.quyCachDongGoi,
    diemLay: parsed.diemLay ?? 'Kho lạnh gửi hàng',
    diemGiao: parsed.diemGiao ?? 'Điểm nhận hàng',
    pins: parsed.pins,
    thoiGianKhoiHanh: parsed.thoiGianKhoiHanh ?? row.created_at,
    trangThai: mapShipmentStatusVi(row.status),
    daiNhietMin: Number.isFinite(min) ? min : -20,
    daiNhietMax: Number.isFinite(max) ? max : -18,
    nhietDoMucTieu: Number.isFinite(min) && Number.isFinite(max) ? (min + max) / 2 : -19,
    dungSai: Number.isFinite(min) && Number.isFinite(max) ? (max - min) / 2 : 1,
    ghiChu: parsed.ghiChu,
    lyDoTuChoi: row.rejected_reason ?? undefined,
  };
}

export function mapApiShipmentToCustomerTrip(row: ApiShipmentRow): CustomerTrip {
  const min = Number(row.temp_min);
  const max = Number(row.temp_max);
  const parsed = parseWarehouseNotes(row.warehouse_notes);
  return {
    ma: formatShipmentCode(row.id, row.created_at),
    ngayChay: row.created_at.slice(0, 10),
    tenHang: row.product_type,
    tuyenDuong: `${parsed.diemLay ?? 'Kho lạnh gửi hàng'} → ${parsed.diemGiao ?? 'Điểm nhận hàng'}`,
    daiNhiet: rangeVi(min, max),
    ketQua: 'Đúng nhiệt độ',
    nhietDoKetThuc: (min + max) / 2,
    trangThaiDatChuan: 'Đạt chuẩn',
    soLanCanhBao: 0,
    rangeMin: min,
    rangeMax: max,
  };
}

export function createCustomerApiService(actor: NguoiDung): CustomerService {
  let draft: ShipmentForm | null = null;
  let notifications: CustomerSettings['notifications'] = initialCustomerSettings(actor).notifications;

  return {
    async load(signal?: AbortSignal): Promise<CustomerData> {
      const [rows, me, notifRes, threshRes] = await Promise.all([
        apiRequest<ApiShipmentRow[]>('/api/v1/shipments', { signal }),
        readMyProfile(signal).catch(() => null),
        apiRequest<CustomerSettings['notifications']>('/api/v1/me/notifications', { signal }).catch(() => null),
        apiRequest<TemperatureConfig>('/api/v1/settings/temperature-thresholds', { signal }).catch(() => null),
      ]);
      signal?.throwIfAborted();
      if (notifRes) notifications = notifRes;
      const tempConfig = threshRes ?? DEFAULT_TEMPERATURE;
      const shipments = rows.map(mapApiShipmentToCustomer);
      const history = rows.filter(r => r.status === 'completed').map(mapApiShipmentToCustomerTrip);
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
        shipments,
        history,
        settings: { profile, notifications: { ...notifications } },
        config: customerMockConfig(tempConfig, 7),
        draft: draft ? structuredClone(draft) : null,
        now: new Date().toISOString(),
      };
    },

    async createShipment(input: ShipmentForm): Promise<CustomerShipment> {
      const config = customerMockConfig(DEFAULT_TEMPERATURE, 7);
      const now = new Date().toISOString();
      const fields = validateShipmentForm(input, config, now);
      if (Object.keys(fields).length) {
        throw new CustomerError('Vui lòng kiểm tra thông tin lô hàng.', fields);
      }

      const productLabel = config.products.find(p => p.id === input.product)?.label ?? input.product;
      const { pickup, delivery } = shipmentJourney(input, config);
      const target = Number(input.target);
      const tolerance = Number(input.tolerance);
      const tempMin = Math.round((target - tolerance) * 2) / 2;
      const tempMax = Math.round((target + tolerance) * 2) / 2;
      if (tempMax - tempMin < 2) {
        throw new CustomerError('Khoảng nhiệt độ (tối đa − tối thiểu) cần đạt tối thiểu 2 °C (dung sai ≥ 1 °C).', {
          tolerance: 'Dung sai tối thiểu 1 °C để đảm bảo khoảng nhiệt rộng ít nhất 2 °C.',
        });
      }

      const weightKg = Number(input.weight);
      const noteParts = [
        `Tuyến: ${pickup.label} -> ${delivery.label}`,
        pickup.point ? `Tọa độ lấy: ${formatCoordinates(pickup.point)}` : '',
        delivery.point ? `Tọa độ giao: ${formatCoordinates(delivery.point)}` : '',
        `Khối lượng: ${weightKg} kg`,
        input.packaging ? `Đóng gói: ${input.packaging}` : '',
        input.date && input.time ? `Khởi hành dự kiến: ${input.date} ${input.time}` : '',
        input.notes.trim() ? `Ghi chú: ${input.notes.trim()}` : '',
      ].filter(Boolean);

      const warehouseNotes = noteParts.join(' | ');
      if (warehouseNotes.length > 2000) throw new CustomerError('Vui lòng rút ngắn địa chỉ hoặc ghi chú vận chuyển.');
      try {
        const created = await apiRequest<ApiShipmentRow>('/api/v1/shipments', {
          method: 'POST',
          body: {
            product_type: productLabel,
            temp_min: tempMin,
            temp_max: tempMax,
            warehouse_notes: warehouseNotes,
          },
        });
        const submitted = await apiRequest<ApiShipmentRow>(
          `/api/v1/shipments/${encodeURIComponent(created.id)}/submit`,
          {
            method: 'POST',
            body: { version: created.version },
          },
        );
        draft = null;
        return mapApiShipmentToCustomer(submitted);
      } catch (error) {
        if (error instanceof ApiRequestError) throw new CustomerError(error.message);
        throw error;
      }
    },

    async saveDraft(input: ShipmentForm): Promise<void> {
      draft = structuredClone(input);
    },

    async saveProfile(profile: NguoiDung): Promise<void> {
      try {
        await updateMyProfileApi({
          version: profile.profileVersion,
          full_name: profile.ten,
          phone: profile.soDienThoai,
          email: profile.email,
        });
      } catch (error) {
        if (error instanceof ApiRequestError) throw new CustomerError(error.message);
        throw error;
      }
    },

    async saveNotifications(next: CustomerSettings['notifications']): Promise<void> {
      try {
        notifications = await apiRequest<CustomerSettings['notifications']>('/api/v1/me/notifications', {
          method: 'PATCH',
          body: {
            email: Boolean(next.email),
            sms: Boolean(next.sms),
            temperature: Boolean(next.temperature),
          },
        });
      } catch (error) {
        if (error instanceof ApiRequestError) throw new CustomerError(error.message);
        throw error;
      }
    },
  };
}
