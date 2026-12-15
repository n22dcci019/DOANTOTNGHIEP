import { afterEach, expect, it, vi } from 'vitest';
import { createAdminApiService } from './adminApiService';
import * as api from './apiClient';

const testEmail = 'rt38-e652e73d-d320-4832-8bb2-71ca6b2dfdc8@example.test';
const driver = { id: 'dcab1f6c-abcd-497c-8138-af86454018fa', email: testEmail, status: 'active', phone: null };

function loadAdmin(logs: object[] = []) {
  const responses = new Map<string, unknown>([
    ['/api/v1/me', { id: 'admin-1', full_name: 'Quản trị demo', role_code: 'admin', version: 3 }],
    ['/api/v1/drivers', [
      { ...driver, full_name: testEmail, current_trip: null },
      { ...driver, id: 'driver-b', full_name: 'Nguyễn Hùng', status: 'suspended' },
    ]],
    ['/api/v1/audit-logs?limit=50', { items: logs }],
  ]);
  vi.spyOn(api, 'apiRequest').mockImplementation(async path => responses.get(path) ?? []);
  return createAdminApiService().load();
}

afterEach(() => vi.restoreAllMocks());

it('assigns the reviewed range and retries assignment using the already approved shipment', async () => {
  const shipment = {
    id: 'shipment-a', customer_id: 'customer-a', status: 'pending_review', version: 2,
    product_type: 'Kem', temp_min: -24, temp_max: -20, created_at: '2026-12-15T01:00:00Z',
  };
  const assign = '/api/v1/shipments/shipment-a/assign';
  const approve = '/api/v1/shipments/shipment-a/approve';
  let attempt = 0;
  const request = vi.spyOn(api, 'apiRequest').mockImplementation(async path => {
    if (path === '/api/v1/shipments') return [shipment];
    if (path === '/api/v1/devices') return [{ id: 'd', device_code: 'CT-001', vehicle: { id: 'v', plate: '51C-001' } }];
    if (path === approve) return { version: 3 };
    if (path === assign && ++attempt === 1) throw new Error('busy');
    if (path === '/api/v1/settings/temperature-thresholds') return null;
    return [];
  });
  const service = createAdminApiService();
  const data = await service.load();
  const choice = { vehicleId: 'v', driverId: driver.id, min: -23, max: -20 };
  await expect(service.approve(data.requests[0].ma, choice)).rejects.toThrow('busy');
  await service.approve(data.requests[0].ma, choice);
  expect(request.mock.calls.filter(([path]) => path === approve)).toHaveLength(1);
  expect(request).toHaveBeenLastCalledWith(assign, {
    method: 'POST',
    body: { version: 3, vehicle_id: 'v', device_id: 'd', driver_id: driver.id, target_min: -23, target_max: -20 },
  });
});

it('keeps drivers identifiable and searchable when a test email is stored as the name', async () => {
  const { drivers } = await loadAdmin();
  expect(drivers[0]).toMatchObject({
    id: driver.id, name: 'Tài xế kiểm thử #dcab1f6c', email: testEmail, phone: '', available: true,
  });
  expect(drivers[1]).toMatchObject({ name: 'Nguyễn Hùng', available: false, statusLabel: 'Tạm khóa' });
});

it('formats actors, actions and details without showing raw audit payloads', async () => {
  const base = { actor_id: 'admin-1', entity_id: 'admin-1', created_at: '2026-12-14T12:00:00Z' };
  const { logs } = await loadAdmin([
    { ...base, id: 1, action: 'assistant.voice_query', entity: 'assistant',
      payload: { role: 'admin', intent: 'check_temperature', allowed: true, classifier: 'local' } },
    { ...base, id: 2, actor_id: 'driver-b', entity_id: 'driver-b', action: 'profiles.update',
      entity: 'profiles', payload: { version: 7 } },
    { ...base, id: 3, actor_id: null, action: 'alerts.opened', entity: 'alerts', payload: null },
    { ...base, id: 4, actor_id: 'other', action: 'future.event', entity: 'unknown', payload: { field: 'raw' } },
  ]);
  expect(logs[0]).toMatchObject({
    nguoiThucHien: 'Quản trị demo', vaiTro: 'Quản trị viên',
    hanhDong: 'Hỏi trợ lý', chiTiet: 'Kiểm tra nhiệt độ · Được phép',
  });
  expect(logs[1]).toMatchObject({
    nguoiThucHien: 'Nguyễn Hùng', vaiTro: 'Tài xế',
    hanhDong: 'Cập nhật hồ sơ', chiTiet: 'Thông tin cá nhân · Phiên bản 7',
  });
  expect(logs[2]).toMatchObject({ nguoiThucHien: 'Hệ thống', vaiTro: 'Hệ thống' });
  expect(logs[3]).toMatchObject({ vaiTro: 'Chưa xác định', chiTiet: 'Bản ghi #4' });
});
