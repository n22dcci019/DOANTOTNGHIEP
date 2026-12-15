// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../auth/AuthContext';
import { MobileAppPage } from './MobileAppPage';
import { MobileCustomerView } from './MobileCustomerView';
import { MobileDriverView } from './MobileDriverView';
import { MobileManagerView } from './MobileManagerView';
import * as mobileApi from '../../services/mobileApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('/mobile PWA app views', () => {
  it('renders MobileLoginView when unauthenticated on /mobile', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/mobile']}>
          <Routes>
            <Route path="/mobile" element={<MobileAppPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await screen.findByRole('heading', { name: 'Đăng nhập hệ thống' });
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeTruthy();
  });

  it('renders MobileCustomerView shipments and sends voice query from Hỏi trợ lý sheet', async () => {
    vi.spyOn(mobileApi, 'fetchMySummary').mockResolvedValue({
      me: {
        id: 'cust-1',
        full_name: 'Nguyễn Thiện Hưng',
        email: 'hung@example.com',
        role_code: 'customer',
        scope_label: 'Phạm vi cá nhân • Khách hàng',
      },
      suggestions: ['Lô hàng của tôi đang ở đâu?'],
      shipments: [
        {
          shipment_id: 'ship-1',
          shipment_code: 'CT-2026-CF03',
          product_type: 'Thủy hải sản đông lạnh',
          status: 'in_transit',
          status_label: 'Đang vận chuyển',
          temp_min: -18,
          temp_max: -16,
          current_temperature_c: -17.2,
          open_alerts_count: 0,
        },
      ],
    } satisfies mobileApi.MobileCustomerSummary);

    const voiceSpy = vi.spyOn(mobileApi, 'sendVoiceQuery').mockResolvedValue({
      allowed: true,
      role_code: 'customer',
      scope_label: 'Phạm vi cá nhân • Khách hàng',
      intent: 'shipment_status',
      classifier: 'local',
      display_text: 'Lô CT-2026-CF03 đang vận chuyển, nhiệt độ -17,2 °C.',
      spoken_text: 'Lô CT-2026-CF03 đang vận chuyển.',
      suggestions: [],
    });

    render(<MobileCustomerView onLogout={vi.fn()} />);

    await screen.findByText('CT-2026-CF03');
    expect(screen.getByText('Thủy hải sản đông lạnh')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Hỏi trợ lý/i }));
    const input = await screen.findByLabelText('Nhập câu hỏi nghiệp vụ');
    fireEvent.change(input, { target: { value: 'Kiểm tra lô hàng' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));

    await waitFor(() => {
      expect(voiceSpy).toHaveBeenCalledWith('Kiểm tra lô hàng', {
        tripId: undefined,
        shipmentId: undefined,
      });
    });
    await screen.findByText('Lô CT-2026-CF03 đang vận chuyển, nhiệt độ -17,2 °C.');
  });

  it('renders MobileDriverView telemetry, alert ack, and inline assistant pending action', async () => {
    vi.spyOn(mobileApi, 'fetchMySummary').mockResolvedValue({
      me: {
        id: 'drv-1',
        full_name: 'Trần Minh Khoa',
        email: 'driver@example.com',
        role_code: 'driver',
        scope_label: 'Phạm vi cá nhân • Tài xế',
      },
      dispatch_hotline: '1900 6868',
      suggestions: ['Kiểm tra nhiệt độ'],
      active_trip: {
        trip_id: 'trip-1',
        trip_code: 'CT-2026-0156',
        shipment_id: 'ship-1',
        status: 'in_transit',
        status_label: 'Đang vận chuyển',
        version: 2,
        product_type: 'Thủy hải sản đông lạnh',
        vehicle_plate: '51D-800.11',
        device_id: 'dev-1',
        device_code: 'ESP32-01',
        target_min: -20,
        target_max: -18,
        temperature_c: -18.5,
        humidity_pct: 65,
        door_open: false,
        connection_state: 'online',
        control_mode: 'auto',
        alerts: [
          {
            id: 'alert-1',
            type: 'high_temp',
            title: 'Nhiệt độ vượt ngưỡng cao',
            status: 'open',
            version: 1,
          },
        ],
      },
    } satisfies mobileApi.MobileDriverSummary);

    const ackSpy = vi.spyOn(mobileApi, 'acknowledgeAlert').mockResolvedValue();

    render(<MobileDriverView onLogout={vi.fn()} />);

    await screen.findByText('Chuyến CT-2026-0156');
    expect(screen.getByText('Đã đóng')).toBeTruthy();
    expect(screen.getByText('65.0%')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => {
      expect(ackSpy).toHaveBeenCalledWith({ alertId: 'alert-1', alertVersion: 1 });
    });
  });

  it('renders MobileManagerView and opens MobileManagerThresholdView with confirmation sheet', async () => {
    vi.spyOn(mobileApi, 'fetchMySummary').mockResolvedValue({
      me: {
        id: 'mgr-1',
        full_name: 'Quản trị ColdTrack',
        email: 'admin@example.com',
        role_code: 'admin',
        scope_label: 'Phạm vi quản lý • Điều phối',
      },
      suggestions: ['Có cảnh báo nào đang mở?'],
      open_alerts_count: 1,
      trips: [
        {
          trip_id: 'trip-1',
          trip_code: 'CT-2026-0156',
          shipment_id: 'ship-1',
          status: 'in_transit',
          status_label: 'Đang vận chuyển',
          version: 3,
          product_type: 'Tôm đông lạnh',
          driver_name: 'Trần Minh Khoa',
          device_id: 'dev-1',
          device_code: 'ESP32-01',
          connection_state: 'online',
          target_min: 2,
          target_max: 8,
          server_config_version_no: 2,
          device_config_version_no: 2,
        },
      ],
    } satisfies mobileApi.MobileManagerSummary);

    vi.spyOn(mobileApi, 'listTemperatureConfigs').mockResolvedValue([]);
    vi.spyOn(mobileApi, 'getDeviceLatestState').mockResolvedValue({
      device_id: 'dev-1',
      connection_state: 'online',
      config_version_no: 2,
    });

    render(<MobileManagerView onLogout={vi.fn()} />);

    await screen.findByText('CT-2026-0156');
    fireEvent.click(screen.getByText('CT-2026-0156'));

    await screen.findByText('Ngưỡng nhiệt CT-2026-0156');
    const send = vi.spyOn(mobileApi, 'createTemperatureConfig');
    const query = vi.spyOn(mobileApi, 'sendVoiceQuery').mockResolvedValue({
      allowed: true, role_code: 'admin', scope_label: 'Điều phối', classifier: 'gemini',
      intent: 'recommend_temperature', display_text: 'Tôm đông lạnh từ -22 đến -18 °C',
      spoken_text: 'Tôm đông lạnh', suggestions: [], pending_action: null,
      temperature_recommendation: { product_id: 'seafood', label: 'Thủy hải sản đông lạnh', min: -22, max: -18 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hỏi AI về nhiệt độ' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gợi ý nhiệt độ cho Tôm đông lạnh' }));
    const fill = await screen.findByRole('button', { name: 'Điền ngưỡng' });
    expect(query).toHaveBeenCalledWith('Gợi ý nhiệt độ cho Tôm đông lạnh', expect.anything());
    expect(screen.getByText('Mục tiêu: 2,0 °C đến 8,0 °C')).toBeTruthy();
    fireEvent.click(fill);
    expect(screen.getByText('Mục tiêu: -22,0 °C đến -18,0 °C')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tăng ngưỡng cao' }));
    fireEvent.click(screen.getByRole('button', { name: /Bảo quản mát/ }));
    expect(screen.getByText('Mục tiêu: 2,0 °C đến 8,0 °C')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Test nhiệt độ phòng/ }));
    expect(screen.getByText('Mục tiêu: 22,0 °C đến 26,0 °C')).toBeTruthy();

    const submitBtn = screen.getByRole('button', { name: /Thiết lập & Xác nhận phiên bản/i });
    fireEvent.click(submitBtn);

    await screen.findByText(/Xác nhận ban hành phiên bản v3/i);
  });
});
