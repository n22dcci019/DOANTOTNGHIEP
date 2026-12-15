// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../../App';
import { demoSession } from '../../auth/demoSession.fixture';
import { MOCK_USERS } from '../../mock/data';
import { DeviceNetwork } from './DeviceNetwork';
import { ApiRequestError } from '../../services/apiClient';
import { networkApi, type NetworkState } from '../../services/networkApi';
import { devicesApi, type LiveDeviceSummary } from '../../services/devicesApi';

const device: LiveDeviceSummary = {
  id: 'ct1', device_code: 'CT-001', status: 'active', is_simulated: false,
  connection_state: 'online', vehicle: null, last_seen_at: null, last_received_at: null,
};
const state: NetworkState = {
  configured: true, online: true, received_at: null, command: null,
  report: { mode: 'AUTO', transport: '4g', ssid: null, rssi: null, cellular_ready: true,
    saved: ['Kho'], scan_id: 'previous', nearby: [{ ssid: 'Kho cũ', rssi: -60, secured: true }] },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DeviceNetwork', () => {
  it('opens Wi-Fi controls from the admin sidebar and retries an empty device list', async () => {
    const list = vi.spyOn(devicesApi, 'listDevices')
      .mockResolvedValueOnce([{ ...device, id: 'sim', device_code: 'SIM-01', is_simulated: true }])
      .mockResolvedValueOnce([device]);
    const read = vi.spyOn(networkApi, 'read').mockResolvedValue(state);
    demoSession(MOCK_USERS.admin);
    window.history.replaceState({}, '', '/admin');
    render(<App />);
    fireEvent.click(await screen.findByRole('link', { name: 'Wi-Fi ESP32' }));
    expect(window.location.pathname).toBe('/admin/wifi');
    expect(await screen.findByRole('heading', { name: 'Đổi Wi-Fi từ xa' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Tải lại thiết bị' }));
    expect(await screen.findByLabelText('Tên Wi-Fi (SSID)')).toBeTruthy();
    expect(screen.getByLabelText('Mật khẩu Wi-Fi')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quét gần thiết bị' })).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(2);
    expect(read).toHaveBeenCalledWith(device.id, expect.anything());
  });

  it('stops polling a missing network endpoint and lets the user retry after a server update', async () => {
    const read = vi.spyOn(networkApi, 'read')
      .mockRejectedValueOnce(new ApiRequestError('Not found', 404))
      .mockResolvedValue(state);
    render(<DeviceNetwork device={device} initiallyOpen />);
    await screen.findByText(/Máy chủ chưa hỗ trợ/);
    expect(screen.queryByLabelText('Mật khẩu Wi-Fi')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await screen.findByText('Trực tuyến · 4G');
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('binds scan results to the issued request and clears credentials when changing devices', async () => {
    vi.spyOn(devicesApi, 'listDevices').mockResolvedValue([device, { ...device, id: 'ct2', device_code: 'CT-002' }]);
    const read = vi.spyOn(networkApi, 'read').mockResolvedValue(state);
    const command = { command_id: 'scan', type: 'scan_wifi', expires_at: new Date(Date.now() + 30000).toISOString() } as const;
    const send = vi.spyOn(networkApi, 'send').mockResolvedValue({ ...command, status: 'queued' });
    render(<DeviceNetwork initiallyOpen />);
    await screen.findByText('Trực tuyến · 4G');
    expect(screen.queryByText('Kho cũ')).toBeNull();
    read.mockResolvedValue({ ...state, command: { ...command, status: 'acked_applied' },
      report: { ...state.report!, scan_id: 'scan', nearby: [{ ssid: 'Kho mới', rssi: -55, secured: true }] } });
    fireEvent.click(screen.getByText('Quét gần thiết bị'));
    fireEvent.click(await screen.findByText('Kho mới'));
    expect(send).toHaveBeenCalledWith('ct1', { type: 'scan_wifi' });
    fireEvent.change(screen.getByLabelText('Mật khẩu Wi-Fi'), { target: { value: 'temporary' } });
    fireEvent.change(screen.getByLabelText('Thiết bị'), { target: { value: 'ct2' } });
    await waitFor(() => expect((screen.getByLabelText('Mật khẩu Wi-Fi') as HTMLInputElement).value).toBe(''));
    expect(screen.queryByText('Kho mới')).toBeNull();
  });

  it('disables changes while offline and never presents queued as confirmed', async () => {
    vi.spyOn(networkApi, 'read').mockResolvedValue({ ...state, online: false, command: {
      command_id: 'trial', type: 'set_wifi', status: 'sent', expires_at: new Date(Date.now() + 120000).toISOString(),
    } });
    render(<DeviceNetwork device={device} initiallyOpen />);
    await screen.findByText(/Đang chờ thiết bị xác nhận/);
    expect((screen.getByText('Kiểm tra và kết nối') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText('Đổi Wi-Fi thành công.')).toBeNull();
  });
});
