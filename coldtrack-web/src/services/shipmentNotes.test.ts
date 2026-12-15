import { describe, expect, it } from 'vitest';
import { mapApiShipmentToCustomer } from './customerApiService';
import { formatShipmentCode } from './shipmentCode';
import { parseWarehouseNotes, resolveShipmentWeightKg } from './shipmentNotes';

describe('parseWarehouseNotes', () => {
  it('reads optional shipment pins without mixing them with the customer note', () => {
    const raw = 'Tuyến: Chợ Bến Thành -> Bến xe Miền Đông | Tọa độ lấy: 10.772530, 106.698037 | Tọa độ giao: 10.814942, 106.710701 | Ghi chú: Gọi trước';
    expect(parseWarehouseNotes(raw)).toEqual({
      diemLay: 'Chợ Bến Thành',
      diemGiao: 'Bến xe Miền Đông',
      pins: { pickup: { lat: 10.77253, lng: 106.698037 }, delivery: { lat: 10.814942, lng: 106.710701 } },
      ghiChu: 'Gọi trước',
    });
    expect(parseWarehouseNotes('Tọa độ lấy: 101, 50').pins).toBeUndefined();
    expect(parseWarehouseNotes('Ghi chú: Liên hệ | Tọa độ lấy: 10, 106')).toEqual({ ghiChu: 'Liên hệ | Tọa độ lấy: 10, 106' });
  });

  it('parses structured warehouse_notes created by customerApiService', () => {
    const raw =
      'Tuyến: Kho lạnh KCN Sóng Thần 1, Dĩ An, Bình Dương -> Kho lạnh Tân Tạo, Bình Tân, TP.HCM | Khối lượng: 1000 kg | Đóng gói: Pallet quấn màng co cách nhiệt | Khởi hành dự kiến: 2026-12-11 19:41';

    expect(parseWarehouseNotes(raw)).toEqual({
      diemLay: 'Kho lạnh KCN Sóng Thần 1, Dĩ An, Bình Dương',
      diemGiao: 'Kho lạnh Tân Tạo, Bình Tân, TP.HCM',
      khoiLuongKg: 1000,
      quyCachDongGoi: 'Pallet quấn màng co cách nhiệt',
      thoiGianKhoiHanh: '11/12/2026 19:41',
    });
  });

  it('supports unicode arrow in route', () => {
    expect(parseWarehouseNotes('Tuyến: Điểm A → Điểm B | Khối lượng: 500 kg')).toEqual({
      diemLay: 'Điểm A',
      diemGiao: 'Điểm B',
      khoiLuongKg: 500,
    });
  });

  it('parses valid weight formats and rejects non-positive or invalid values', () => {
    expect(parseWarehouseNotes('Khối lượng: 1000 kg').khoiLuongKg).toBe(1000);
    expect(parseWarehouseNotes('Khối lượng: 1000.5 kg').khoiLuongKg).toBe(1000.5);
    expect(parseWarehouseNotes('Khối lượng: 1000,5 kg').khoiLuongKg).toBe(1000.5);
    expect(parseWarehouseNotes('Khối lượng: 1,000 kg').khoiLuongKg).toBe(1000);
    expect(parseWarehouseNotes('Khối lượng: 1.250,5 kg').khoiLuongKg).toBe(1250.5);
    expect(parseWarehouseNotes('Khối lượng: 1,250.5 kg').khoiLuongKg).toBe(1250.5);
    expect(parseWarehouseNotes('Khối lượng: 0 kg').khoiLuongKg).toBeUndefined();
    expect(parseWarehouseNotes('Khối lượng: -5 kg').khoiLuongKg).toBeUndefined();
    expect(parseWarehouseNotes('Khối lượng: abc kg').khoiLuongKg).toBeUndefined();
  });

  it('preserves pipe characters inside custom Ghi chú', () => {
    const raw =
      'Tuyến: A -> B | Khối lượng: 250 kg | Ghi chú: Giao giờ hành chính | Gọi trước 15 phút';

    expect(parseWarehouseNotes(raw)).toEqual({
      diemLay: 'A',
      diemGiao: 'B',
      khoiLuongKg: 250,
      ghiChu: 'Giao giờ hành chính | Gọi trước 15 phút',
    });
  });

  it('preserves unstructured plain text in ghiChu', () => {
    expect(parseWarehouseNotes('Hàng dễ vỡ, giữ lạnh liên tục.')).toEqual({
      ghiChu: 'Hàng dễ vỡ, giữ lạnh liên tục.',
    });
  });

  it('returns empty object for null or blank strings', () => {
    expect(parseWarehouseNotes(null)).toEqual({});
    expect(parseWarehouseNotes(undefined)).toEqual({});
    expect(parseWarehouseNotes('   ')).toEqual({});
  });
});

describe('resolveShipmentWeightKg', () => {
  it('prefers direct weight_kg over parsed notes and falls back to 0', () => {
    expect(resolveShipmentWeightKg({ weight_kg: 1200 }, { khoiLuongKg: 1000 })).toBe(1200);
    expect(resolveShipmentWeightKg({ weight_kg: '1500' }, { khoiLuongKg: 1000 })).toBe(1500);
    expect(resolveShipmentWeightKg({ weight_kg: null }, { khoiLuongKg: 1000 })).toBe(1000);
    expect(resolveShipmentWeightKg({}, {})).toBe(0);
  });
});

describe('mapApiShipmentToCustomer', () => {
  it('maps warehouse_notes metadata onto CustomerShipment fields', () => {
    const mapped = mapApiShipmentToCustomer({
      id: 'cf036bbf-e30a-4a93-805e-ce49b38c35dc',
      customer_id: '4d6cd08a-0000-0000-0000-000000000000',
      product_type: 'Thủy hải sản đông lạnh',
      temp_min: -18,
      temp_max: -16,
      warehouse_notes:
        'Tuyến: Kho lạnh KCN Sóng Thần 1, Dĩ An, Bình Dương -> Kho lạnh Tân Tạo, Bình Tân, TP.HCM | Khối lượng: 1000 kg | Đóng gói: Pallet quấn màng co cách nhiệt | Khởi hành dự kiến: 2026-12-11 19:41',
      status: 'pending_review',
      rejected_reason: null,
      version: 2,
      created_at: '2026-12-11T11:42:02.268Z',
      updated_at: '2026-12-11T11:42:02.268Z',
    });

    expect(mapped).toMatchObject({
      ma: formatShipmentCode('cf036bbf-e30a-4a93-805e-ce49b38c35dc', '2026-12-11T11:42:02.268Z'),
      tenHang: 'Thủy hải sản đông lạnh',
      khoiLuongKg: 1000,
      quyCachDongGoi: 'Pallet quấn màng co cách nhiệt',
      diemLay: 'Kho lạnh KCN Sóng Thần 1, Dĩ An, Bình Dương',
      diemGiao: 'Kho lạnh Tân Tạo, Bình Tân, TP.HCM',
      thoiGianKhoiHanh: '11/12/2026 19:41',
      trangThai: 'Chờ điều phối duyệt',
      ghiChu: undefined,
    });
  });
});
