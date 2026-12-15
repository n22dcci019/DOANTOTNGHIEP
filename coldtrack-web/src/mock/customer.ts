import { MOCK_LICH_SU, MOCK_USERS } from './data';
import { buildProductCatalog } from '../rules/productCatalog';
import type { CustomerConfig, CustomerSettings } from '../services/customerTypes';
import type { TemperatureConfig } from '../services/adminTypes';
import type { NguoiDung } from './types';
export function customerMockConfig(temperature: TemperatureConfig, pageSize: number): CustomerConfig {
  return {
    temperature: { ...temperature }, pageSize, maxWeightKg: 5000, maxNotesLength: 500, timeZoneOffset: '+07:00',
    products: buildProductCatalog(temperature),
    // Approximate OpenStreetMap landmarks for the demo depots. Customers can refine the pins.
    locations: [
      { id: 'hcm', label: 'Kho lạnh Tân Tạo, Bình Tân, TP.HCM', point: { lat: 10.742002, lng: 106.590909 } },
      { id: 'bd', label: 'Kho lạnh KCN Sóng Thần 1, Dĩ An, Bình Dương', point: { lat: 10.890354, lng: 106.750340 } },
      { id: 'ct', label: 'Trung tâm phân phối Mega, Cần Thơ', point: { lat: 10.022969, lng: 105.760855 } },
      { id: 'dn', label: 'Siêu thị Mega Mall, Biên Hòa, Đồng Nai', point: { lat: 10.957407, lng: 106.814356 } },
      { id: 'cl', label: 'Hub Kho lạnh Cát Lái, TP.HCM', point: { lat: 10.766797, lng: 106.795477 } },
    ],
    packaging: [
      'Thùng xốp bảo ôn tiêu chuẩn',
      'Pallet quấn màng co cách nhiệt',
      'Thùng nhựa chuyên dụng có nắp đậy',
      'Hòm lạnh chuyên dụng y tế (đá gel)',
      'Sọt nhựa thông khí bảo quản nông sản',
    ],
  };
}
// Existing historical fixtures have company names only. This explicit owner index
// prevents a new account with the same company name from inheriting their history.
export const CUSTOMER_HISTORY_OWNERS = Object.fromEntries(MOCK_LICH_SU.map(trip => [trip.ma, MOCK_USERS.khachHang.id]));
export function initialCustomerSettings(actor: NguoiDung): CustomerSettings { return { profile: structuredClone(actor), notifications: { email: true, sms: false, temperature: true } }; }
