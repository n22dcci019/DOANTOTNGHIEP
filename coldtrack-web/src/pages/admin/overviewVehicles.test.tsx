// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, configure, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../auth/AuthContext';
import { AdminProvider } from '../../services/AdminContext';
import { createMockAdminService } from '../../services/adminService';
import { OverviewPage } from './ShipmentPages';
import { VehiclesPage } from './VehiclesPage';

configure({ asyncUtilTimeout: 3000 });
afterEach(cleanup);

function renderRoute(path: string) {
  const service = createMockAdminService({ demo: true, delayMs: 0 });
  return render(
    <AuthProvider>
      <AdminProvider service={service}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/admin" element={<OverviewPage />} />
            <Route path="/admin/xe" element={<VehiclesPage />} />
          </Routes>
        </MemoryRouter>
      </AdminProvider>
    </AuthProvider>,
  );
}

describe('OverviewPage and VehiclesPage layout separation', () => {
  it('renders operational overview without LiveDevicesPanel and links to /admin/xe#iot-live-monitor', async () => {
    const { container } = renderRoute('/admin');

    await screen.findByRole('heading', { name: 'Tổng quan' });
    expect(screen.getByText('Các chuyến đang được giám sát')).toBeTruthy();
    expect(screen.getByText('Chờ xuất phát')).toBeTruthy();
    expect(screen.getByText('Hoàn thành hôm nay')).toBeTruthy();
    expect(screen.getByText('Cảnh báo đang mở')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Lô hàng đang vận chuyển' })).toBeTruthy();

    const iotLink = screen.getByRole('link', { name: 'Giám sát thiết bị IoT' });
    expect(iotLink.getAttribute('href')).toBe('/admin/xe#iot-live-monitor');
    expect(container.querySelector('#iot-live-monitor')).toBeNull();
    expect(screen.queryByText('Giám sát thiết bị IoT trực tiếp (dữ liệu thật từ API)')).toBeNull();
  });

  it('renders fleet KPIs and vehicle table before the IoT live monitor section', async () => {
    const { container } = renderRoute('/admin/xe');

    await screen.findByRole('heading', { name: 'Xe' });
    expect(screen.getByText('Tổng số xe')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Đổi Wi-Fi ESP32' }).getAttribute('href')).toBe('/admin/wifi');
    const tableHeading = screen.getByRole('heading', { name: 'Danh sách phương tiện' });
    const monitor = container.querySelector('#iot-live-monitor');
    expect(monitor).toBeTruthy();
    expect(tableHeading.compareDocumentPosition(monitor!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
