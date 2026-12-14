import { adminService } from './adminService';
import { apiRequest, getApiBaseUrl, hasRealApiSession } from './apiClient';
import { mapShipmentStatusVi } from './customerApiService';
import type { ApiShipmentRow } from './customerApiService';
import { formatShipmentCode } from './shipmentCode';
import { parseWarehouseNotes } from './shipmentNotes';
import { landingMockPresets, landingMockRecords, LANDING_TESTIMONIALS, LANDING_MOCK_OPTIONS } from '../mock/landing';
import type { PublicTracking, Testimonial } from '../mock/landing';
import type { ProductPreset } from './customerTypes';
import type { AdminData, DemoState } from './adminTypes';

export interface LandingData {
  products: ProductPreset[];
  preview: PublicTracking | null;
  testimonials: Testimonial[];
  sampleCodes: string[];
  codeMaxLength: number;
  isLiveSamples?: boolean;
}

export interface LandingService {
  load(): Promise<LandingData>;
  lookup(code: string): Promise<PublicTracking | null>;
  setDemoState?(state: DemoState): void;
}

function mapApiShipmentToTracking(row: ApiShipmentRow): PublicTracking {
  const parsed = parseWarehouseNotes(row.warehouse_notes);
  const origin = parsed.diemLay ?? 'Kho lạnh gửi hàng';
  const destination = parsed.diemGiao ?? 'Điểm nhận hàng';
  const min = Number(row.temp_min);
  const max = Number(row.temp_max);
  const status = mapShipmentStatusVi(row.status);
  const isApprovedOrLater = ['approved', 'scheduled', 'in_transit', 'completed'].includes(row.status);
  const isInTransitOrLater = ['in_transit', 'completed'].includes(row.status);
  const isCompleted = row.status === 'completed';
  const isRejected = row.status === 'rejected' || row.status === 'cancelled';

  return {
    code: formatShipmentCode(row.id, row.created_at),
    product: row.product_type,
    status,
    min: Number.isFinite(min) ? min : -20,
    max: Number.isFinite(max) ? max : -18,
    temperature: undefined,
    humidity: 0,
    location: isInTransitOrLater ? destination : origin,
    eta: parsed.thoiGianKhoiHanh ?? row.created_at,
    origin,
    destination,
    isLive: true,
    milestones: [
      {
        title: 'Đã tiếp nhận yêu cầu',
        time: row.created_at,
        location: origin,
        done: true,
      },
      {
        title: isRejected ? 'Đã từ chối / hủy' : 'Điều phối duyệt & phân công',
        time: row.updated_at,
        location: origin,
        done: isApprovedOrLater || isRejected,
      },
      {
        title: 'Đang vận chuyển',
        time: parsed.thoiGianKhoiHanh ?? row.updated_at,
        location: `${origin} → ${destination}`,
        done: isInTransitOrLater,
      },
      {
        title: 'Giao thành công',
        time: row.updated_at,
        location: destination,
        done: isCompleted,
      },
    ],
  };
}

export function createLandingService(
  options = { demo: import.meta.env.VITE_DEMO === 'true', delayMs: LANDING_MOCK_OPTIONS.delayMs },
  source: { load: () => Promise<AdminData>; setDemoState?: (state: DemoState) => void } = adminService,
): LandingService {
  let scenario: DemoState = 'data';
  const records = async () => {
    if (options.delayMs) await new Promise(resolve => setTimeout(resolve, options.delayMs));
    if (scenario === 'error') throw new Error('Không thể tải dữ liệu minh họa.');
    const data = await source.load();
    const products = scenario === 'empty' || !data.settings ? [] : landingMockPresets(data.settings.temperature, data.pageSize);
    return { products, samples: landingMockRecords(products) };
  };

  return {
    async load() {
      const { products, samples } = await records();
      let sampleCodes = samples.map(item => item.code);
      let isLiveSamples = false;

      if (getApiBaseUrl() && (await hasRealApiSession())) {
        const rows = await apiRequest<ApiShipmentRow[]>('/api/v1/shipments').catch(() => null);
        if (rows) {
          const ordered = [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
          sampleCodes = ordered.slice(0, 5).map(r => formatShipmentCode(r.id, r.created_at));
          isLiveSamples = true;
        }
      }

      return {
        products,
        preview: samples[0] ?? null,
        testimonials: scenario === 'empty' ? [] : structuredClone(LANDING_TESTIMONIALS),
        sampleCodes,
        codeMaxLength: LANDING_MOCK_OPTIONS.codeMaxLength,
        isLiveSamples,
      };
    },

    async lookup(code) {
      const normalized = code.trim().toUpperCase();
      if (!normalized || normalized.length > LANDING_MOCK_OPTIONS.codeMaxLength) return null;

      if (getApiBaseUrl() && (await hasRealApiSession())) {
        const rows = await apiRequest<ApiShipmentRow[]>('/api/v1/shipments');
        const matched = rows.find(
          r => formatShipmentCode(r.id, r.created_at) === normalized || r.id.toUpperCase() === normalized,
        );
        return matched ? mapApiShipmentToTracking(matched) : null;
      }

      const { samples } = await records();
      return samples.find(item => item.code === normalized) ?? null;
    },

    setDemoState(state) {
      if (options.demo) {
        scenario = state;
        source.setDemoState?.('data');
      }
    },
  };
}

export const landingService = createLandingService();
