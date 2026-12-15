// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LiveDevicesPanel } from './LiveDevicesPanel';
import { getTelemetryWindow } from '../../services/devicesApi';
import type { DevicesApiClient, LiveDeviceLatestState, LiveDeviceSummary, LiveTelemetryResponse } from '../../services/devicesApi';

afterEach(cleanup);

const recentIso = (offsetMs = 5_000) => new Date(Date.now() - offsetMs).toISOString();

const ct001: LiveDeviceSummary = {
  id: '3b43dacf-fa7d-43c2-978c-63a23314e621',
  device_code: 'CT-001',
  is_simulated: false,
  status: 'active',
  vehicle: { id: 'veh-1', plate: 'DEMO-CT-001' },
  last_seen_at: null,
  connection_state: 'online',
  last_received_at: recentIso(),
};

const sim01: LiveDeviceSummary = {
  id: 'sim-01-uuid',
  device_code: 'SIM-01',
  is_simulated: true,
  status: 'active',
  vehicle: { id: 'veh-2', plate: '51C-888.01' },
  last_seen_at: null,
  connection_state: 'offline',
  last_received_at: '2026-12-09T07:00:00.000Z',
};

function createFakeApi(overrides: Partial<DevicesApiClient> = {}): DevicesApiClient {
  const states: Record<string, LiveDeviceLatestState> = {
    [ct001.id]: {
      device_id: ct001.id,
      temperature_c: 13.5,
      humidity_pct: null,
      door_open: null,
      gps_fix: false,
      lat: null,
      lng: null,
      connection_state: 'online',
      last_received_at: recentIso(),
      last_fresh_sample_at: recentIso(6_000),
      relay_state: 'off',
      control_mode: null,
      config_version_no: null,
      target_min: -22,
      target_max: -18,
      manual_expires_at: null,
      updated_at: recentIso(),
    },
    [sim01.id]: {
      device_id: sim01.id,
      temperature_c: -19.2,
      humidity_pct: 60,
      door_open: false,
      gps_fix: true,
      lat: 10.77,
      lng: 106.7,
      connection_state: 'offline',
      last_received_at: '2026-12-09T07:00:00.000Z',
      last_fresh_sample_at: '2026-12-09T07:00:00.000Z',
      relay_state: 'on',
      control_mode: 'auto',
      config_version_no: 1,
      manual_expires_at: null,
      updated_at: '2026-12-09T07:00:00.000Z',
    },
  };

  const telemetryByDevice: Record<string, LiveTelemetryResponse> = {
    [ct001.id]: {
      from: '2026-12-08T08:23:54.000Z',
      to: '2026-12-09T08:23:54.000Z',
      items: [
        {
          id: '348',
          device_id: ct001.id,
          trip_id: null,
          temperature_c: 13.5,
          humidity_pct: null,
          door_open: null,
          gps_fix: false,
          lat: null,
          lng: null,
          relay_state: 'off',
          control_mode: null,
          out_of_range: true,
          is_backfill: false,
          measured_at_device: '2026-12-09T08:23:54.000Z',
          received_at: '2026-12-09T08:23:54.763Z',
          sequence_no: 54,
        },
        {
          id: '347',
          device_id: ct001.id,
          trip_id: null,
          temperature_c: 26,
          humidity_pct: null,
          door_open: null,
          gps_fix: false,
          lat: null,
          lng: null,
          relay_state: 'off',
          control_mode: null,
          out_of_range: true,
          is_backfill: false,
          measured_at_device: '2026-12-09T08:23:44.000Z',
          received_at: '2026-12-09T08:23:44.763Z',
          sequence_no: 53,
        },
      ],
    },
    [sim01.id]: {
      from: '2026-12-08T07:00:00.000Z',
      to: '2026-12-09T07:00:00.000Z',
      items: [
        {
          id: '101',
          device_id: sim01.id,
          trip_id: null,
          temperature_c: -19.2,
          humidity_pct: 60,
          door_open: false,
          gps_fix: true,
          lat: 10.77,
          lng: 106.7,
          relay_state: 'on',
          control_mode: 'auto',
          out_of_range: false,
          is_backfill: false,
          measured_at_device: '2026-12-09T07:00:00.000Z',
          received_at: '2026-12-09T07:00:01.000Z',
          sequence_no: 12,
        },
      ],
    },
  };

  return {
    hasSession: vi.fn(async () => true),
    listDevices: vi.fn(async () => [sim01, ct001]),
    getLatestState: vi.fn(async id => states[id]),
    getTelemetry: vi.fn(async id => telemetryByDevice[id]),
    sendRelayCommand: vi.fn(async (deviceId, input) => {
      if (input.mode === 'manual') {
        states[deviceId] = {
          ...states[deviceId],
          relay_state: input.state,
          control_mode: 'manual',
          manual_expires_at: null,
        };
      } else {
        states[deviceId] = {
          ...states[deviceId],
          control_mode: 'auto',
          manual_expires_at: null,
        };
      }
      return {
        command_id: 'cmd-123',
        device_id: deviceId,
        type: input.mode === 'manual' ? ('set_relay_manual' as const) : ('set_relay_auto' as const),
        state: input.mode === 'manual' ? input.state : null,
        duration_seconds: null,
        status: 'queued',
        issued_at: '2026-12-10T00:00:00.000Z',
        expires_at: '2026-12-10T00:00:30.000Z',
      };
    }),
    sendTemperatureConfig: vi.fn(async (deviceId, input) => {
      const nextVer = (states[deviceId].config_version_no ?? 0) + 1;
      states[deviceId] = {
        ...states[deviceId],
        config_version_no: nextVer,
        target_min: input.target_min,
        target_max: input.target_max,
      };
      return {
        id: 'cfg-123',
        command_id: 'cmd-temp-123',
        device_id: deviceId,
        config_version_no: nextVer,
        target_min: input.target_min,
        target_max: input.target_max,
        status: 'queued',
        issued_at: '2026-12-10T00:00:00.000Z',
        expires_at: '2026-12-10T00:00:30.000Z',
      };
    }),
    getCommandStatus: vi.fn(async commandId => ({
      command_id: commandId,
      device_id: ct001.id,
      trip_id: null,
      type: 'set_relay_manual',
      status: 'acked_applied' as const,
      failure_reason: null,
      issued_at: '2026-12-10T00:00:00.000Z',
      expires_at: '2026-12-10T00:00:30.000Z',
      acks: [],
    })),
    ...overrides,
  };
}

describe('getTelemetryWindow', () => {
  it('includes all readings once across the API limit and excludes the next window', async () => {
    const start = Date.parse('2026-01-01T00:00:00.000Z');
    const api = createFakeApi();
    const template = (await api.getTelemetry(ct001.id)).items[0];
    const rows = Array.from({ length: 721 }, (_, i) => ({
      ...template, id: String(i), received_at: new Date(start + i * 5000).toISOString(),
    })).reverse();
    api.getTelemetry = async (_, limit, __, range) => ({
      ...range!,
      items: rows.filter(row => row.received_at >= range!.from && row.received_at <= range!.to).slice(0, limit),
    });

    const points = await getTelemetryWindow(api, ct001.id, start, start + 3_600_000, new AbortController().signal);
    expect(points.map(row => row.id)).toEqual(rows.slice(1).map(row => row.id));
  });
});

describe('LiveDevicesPanel', () => {
  it('calls dispatch only on an explicit click for CT-001 and tracks the existing call across device changes', async () => {
    const idle = { call_id: null, state: 'idle', active: false };
    const queued = { call_id: 'call-1', state: 'queued', active: true };
    const startDispatchCall = vi.fn().mockResolvedValue(queued);
    const getDispatchCall = vi.fn().mockResolvedValueOnce(idle)
      .mockResolvedValue({ ...queued, state: 'ringing' });
    const api = createFakeApi({ startDispatchCall, getDispatchCall });
    render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);
    const name = 'Gọi điều phối ngay';
    const button = await screen.findByRole('button', { name });
    expect(startDispatchCall).not.toHaveBeenCalled();
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText('Đang đổ chuông…');
    expect(startDispatchCall).toHaveBeenCalledExactlyOnceWith(ct001.id, expect.any(AbortSignal));
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Chọn thiết bị IoT'), { target: { value: sim01.id } });
    await waitFor(() => expect(screen.queryByRole('button', { name })).toBeNull());
    fireEvent.change(screen.getByLabelText('Chọn thiết bị IoT'), { target: { value: ct001.id } });
    await screen.findByText('Đang đổ chuông…');
    expect(startDispatchCall).toHaveBeenCalledTimes(1);
  });

  it('shows a failed call request and allows the admin to retry', async () => {
    const api = createFakeApi({
      getDispatchCall: vi.fn().mockResolvedValue({ call_id: null, state: 'idle', active: false }),
      startDispatchCall: vi.fn().mockRejectedValue(new Error('Lỗi kết nối khi gọi')),
    });
    render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);
    const button = await screen.findByRole('button', { name: 'Gọi điều phối ngay' });
    fireEvent.click(button);
    await screen.findByText('Lỗi kết nối khi gọi');
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });

  it('defaults to CT-001 real hardware, renders live temperature, chart, and readings table', async () => {
    const api = createFakeApi();
    render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);

    expect(await screen.findByText('Nhiệt độ CT-001')).toBeTruthy();
    expect(screen.getAllByText('13,5 °C').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Trực tuyến').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('51C-801.01')).toBeTruthy();
    expect(screen.getByText('#54')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Biểu đồ nhiệt độ trực tiếp/ })).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: 'Chọn thiết bị IoT' }), {
      target: { value: sim01.id },
    });
    expect(await screen.findByText('Nhiệt độ SIM-01')).toBeTruthy();
    expect(screen.getAllByText('-19,2 °C').length).toBeGreaterThanOrEqual(1);
  });

  it('keeps the selected Vietnam-time log and plot in sync across live refreshes and navigation', async () => {
    const api = createFakeApi();
    const live = await api.getTelemetry(ct001.id);
    const getTelemetry = vi.fn<DevicesApiClient['getTelemetry']>(async (_, __, ___, range) => {
      if (!range) return live;
      return {
        ...range,
        items: [{
          ...live.items[0], received_at: range.from, measured_at_device: null,
          temperature_c: -12.8, sequence_no: 19,
        }],
      };
    });
    render(<LiveDevicesPanel api={{ ...api, getTelemetry }} pollIntervalMs={0} />);
    await screen.findByText('#54');
    fireEvent.change(screen.getByLabelText('Xem từ (giờ Việt Nam)'), { target: { value: '2026-10-04T00:05' } });
    fireEvent.change(screen.getByLabelText('Khoảng thời gian'), { target: { value: '1800000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xem log' }));

    expect(await screen.findByText('#19')).toBeTruthy();
    expect(getTelemetry.mock.calls.at(-1)?.[3]).toEqual({
      from: '2026-10-03T17:05:00.000Z', to: '2026-10-03T17:35:00.000Z',
    });
    expect(screen.getByRole('img', { name: /Biểu đồ nhiệt độ lịch sử.*-12,8 °C/ })).toBeTruthy();
    expect(screen.queryByText('#54')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    await waitFor(() => expect(getTelemetry).toHaveBeenCalledTimes(3));
    expect(screen.getByText('#19')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cũ hơn' }));
    expect(await screen.findByText('23:35:00 03/10/2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mới hơn' }));
    expect(await screen.findByText('00:05:00 04/10/2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mới nhất' }));
    expect(await screen.findByText('#54')).toBeTruthy();
    expect(screen.queryByText('#19')).toBeNull();
  });

  it('can find an old log even when the last 24 hours are empty', async () => {
    const api = createFakeApi();
    const stored = await api.getTelemetry(ct001.id);
    const getTelemetry = vi.fn<DevicesApiClient['getTelemetry']>(async (_, __, ___, range) =>
      range ? stored : { ...stored, items: [] },
    );
    render(<LiveDevicesPanel api={{ ...api, getTelemetry }} pollIntervalMs={0} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tìm mẫu cũ hơn' }));
    expect(await screen.findByText('#54')).toBeTruthy();
    expect(getTelemetry.mock.calls[1][3]?.from).toBe('1970-01-01T00:00:00.000Z');
    expect(getTelemetry.mock.calls[2][3]?.to).toBe('2026-12-09T08:23:54.764Z');
  });

  it('cancels pending history requests on return to live or a device switch', async () => {
    const api = createFakeApi();
    const pending: AbortSignal[] = [];
    const getTelemetry: DevicesApiClient['getTelemetry'] = (id, limit, signal, range) => {
      if (!range || !signal) return api.getTelemetry(id, limit, signal);
      pending.push(signal);
      return new Promise(resolve => {
        signal.addEventListener('abort', () => resolve({ ...range, items: [] }), { once: true });
      });
    };
    render(<LiveDevicesPanel api={{ ...api, getTelemetry }} pollIntervalMs={0} />);
    await screen.findByText('#54');
    fireEvent.click(screen.getByRole('button', { name: 'Cũ hơn' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mới nhất' }));
    expect(pending[0].aborted).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cũ hơn' }));
    fireEvent.change(screen.getByLabelText('Chọn thiết bị IoT'), { target: { value: sim01.id } });
    expect(await screen.findByText('#12')).toBeTruthy();
    expect(pending[1].aborted).toBe(true);
    expect(screen.queryByText('#54')).toBeNull();
  });

  it('shows error state and recovers on retry', async () => {
    let failedOnce = false;
    const api = createFakeApi({
      listDevices: vi.fn(async () => {
        if (!failedOnce) {
          failedOnce = true;
          throw new Error('Không kết nối được API');
        }
        return [ct001];
      }),
    });

    render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Không kết nối được API')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Nhiệt độ CT-001')).toBeTruthy();
  });

  it('stays hidden when no live auth session exists', async () => {
    const api = createFakeApi({ hasSession: vi.fn(async () => false) });
    const { container } = render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);
    await waitFor(() => expect(api.hasSession).toHaveBeenCalledTimes(1));
    expect(container.firstChild).toBeNull();
  });

  it('sends manual ON, manual OFF, and Auto commands from Admin panel and refreshes state', async () => {
    const api = createFakeApi();
    render(<LiveDevicesPanel api={api} pollIntervalMs={0} commandPollIntervalMs={0} />);
    await screen.findByText('Nhiệt độ CT-001');

    fireEvent.click(screen.getByRole('button', { name: /Bật thủ công \(ON\)/ }));
    await waitFor(() =>
      expect(api.sendRelayCommand).toHaveBeenCalledWith(
        ct001.id,
        { mode: 'manual', state: 'on' },
        expect.any(AbortSignal),
      ),
    );
    expect(await screen.findByText(/Thiết bị đã bật relay thủ công \(ON\)/)).toBeTruthy();
    expect(screen.getByText('Thủ công (ưu tiên cao hơn nhiệt độ)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Tắt thủ công \(OFF\)/ }));
    await waitFor(() =>
      expect(api.sendRelayCommand).toHaveBeenCalledWith(
        ct001.id,
        { mode: 'manual', state: 'off' },
        expect.any(AbortSignal),
      ),
    );
    expect(await screen.findByText(/Thiết bị đã tắt relay thủ công \(OFF\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Tự động \(Auto\)/ }));
    await waitFor(() =>
      expect(api.sendRelayCommand).toHaveBeenCalledWith(
        ct001.id,
        { mode: 'auto' },
        expect.any(AbortSignal),
      ),
    );
    expect(await screen.findByText(/Thiết bị đã chuyển về chế độ Tự động theo nhiệt độ/)).toBeTruthy();
  });

  it('shows clear error alert when command is rejected or timed out', async () => {
    const api = createFakeApi({
      getCommandStatus: vi.fn(async commandId => ({
        command_id: commandId,
        device_id: ct001.id,
        trip_id: null,
        type: 'set_relay_manual',
        status: 'acked_rejected' as const,
        failure_reason: null,
        issued_at: '2026-12-10T00:00:00.000Z',
        expires_at: '2026-12-10T00:00:30.000Z',
        acks: [
          {
            ack_id: 'ack-1',
            result: 'rejected' as const,
            reason: 'min_switch_interval',
            retry_after_seconds: 18,
            received_at: '2026-12-10T00:00:01.000Z',
          },
        ],
      })),
    });

    render(<LiveDevicesPanel api={api} pollIntervalMs={0} commandPollIntervalMs={0} />);
    await screen.findByText('Nhiệt độ CT-001');

    fireEvent.click(screen.getByRole('button', { name: /Bật thủ công \(ON\)/ }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('18 giây');
  });

  it('treats stale DB online state as offline with cached-snapshot warning and distinct API/GPS labels', async () => {
    const staleAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const staleDevice: LiveDeviceSummary = {
      ...ct001,
      connection_state: 'online',
      last_received_at: staleAt,
      updated_at: staleAt,
    };
    const api = createFakeApi({
      listDevices: vi.fn(async () => [staleDevice]),
      getLatestState: vi.fn(async () => ({
        device_id: ct001.id,
        temperature_c: 25,
        humidity_pct: null,
        door_open: null,
        gps_fix: false,
        lat: null,
        lng: null,
        connection_state: 'online' as const,
        last_received_at: staleAt,
        last_fresh_sample_at: staleAt,
        relay_state: 'off' as const,
        control_mode: 'manual' as const,
        config_version_no: null,
        manual_expires_at: null,
        updated_at: staleAt,
      })),
      getTelemetry: vi.fn(async () => ({
        from: staleAt,
        to: new Date().toISOString(),
        items: [],
      })),
    });

    render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);

    expect(await screen.findByText('Nhiệt độ CT-001')).toBeTruthy();
    expect(screen.getAllByText('Ngoại tuyến').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Trực tuyến')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('dữ liệu lưu gần nhất');
    expect(screen.getByText(/Lần đo cuối \(đã ngắt\):/)).toBeTruthy();
    expect(screen.getByText(/Lưu gần nhất/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tạm dừng tự tải lại API/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Giả lập GPS bản đồ \(Demo\)/ })).toBeTruthy();
  });

  it('fills the draft from each cargo group without sending a device command', async () => {
    const api = createFakeApi();
    render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);
    await screen.findByText('Nhiệt độ CT-001');
    const select = screen.getByRole('combobox', { name: 'Mặt hàng' }) as HTMLSelectElement;
    expect(select.querySelectorAll('optgroup')).toHaveLength(4);
    expect(select.querySelectorAll('optgroup option')).toHaveLength(15);
    const min = screen.getByLabelText(/Ngưỡng thấp — Tắt sò lạnh/) as HTMLInputElement;
    const max = screen.getByLabelText(/Ngưỡng cao — Bật sò lạnh/) as HTMLInputElement;
    for (const [id, low, high] of [
      ['ice-cream', '-24', '-20'], ['pasteurized-milk', '2', '4'],
      ['ambient-pharma', '15', '25'], ['tropical-produce', '10', '15'],
    ]) {
      fireEvent.change(select, { target: { value: id } });
      expect([min.value, max.value]).toEqual([low, high]);
    }
    expect(api.sendTemperatureConfig).not.toHaveBeenCalled();
  });

  it('keeps edits across refreshes and resets to the next trip on the same device', async () => {
    const api = createFakeApi();
    const baseState = await api.getLatestState(ct001.id);
    let trip = { id: 'a', product_type: 'Kem', target_min: -23, target_max: -20 };
    api.getLatestState = vi.fn(async () => ({ ...baseState, active_trip: trip }));
    render(<LiveDevicesPanel api={api} pollIntervalMs={0} commandPollIntervalMs={0} />);
    await screen.findByText('Nhiệt độ CT-001');
    const min = screen.getByLabelText(/Ngưỡng thấp — Tắt sò lạnh/) as HTMLInputElement;
    const max = screen.getByLabelText(/Ngưỡng cao — Bật sò lạnh/) as HTMLInputElement;
    expect([min.value, max.value]).toEqual(['-23', '-20']);
    fireEvent.change(min, { target: { value: '-24' } });
    const refresh = screen.getByRole('button', { name: 'Làm mới' });
    fireEvent.click(refresh);
    await waitFor(() => expect((refresh as HTMLButtonElement).disabled).toBe(false));
    expect(min.value).toBe('-24');
    trip = { id: 'b', product_type: 'Sữa thanh trùng', target_min: 1.5, target_max: 4.5 };
    fireEvent.click(refresh);
    await screen.findByText('Sữa thanh trùng');
    expect([min.value, max.value]).toEqual(['1.5', '4.5']);
    fireEvent.change(min, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Dùng ngưỡng của chuyến' }));
    expect(min.value).toBe('1.5');
    fireEvent.click(screen.getByRole('button', { name: /Áp dụng ngưỡng nhiệt/ }));
    expect(api.sendTemperatureConfig).toHaveBeenCalledWith(
      ct001.id, { trip_id: 'b', target_min: 1.5, target_max: 4.5 }, expect.any(AbortSignal),
    );
    await screen.findByText(/Đã áp dụng ngưỡng nhiệt mới/);
  });

  it('validates and sends auto temperature thresholds from Admin IoT panel and refreshes applied range', async () => {
    const api = createFakeApi();
    render(<LiveDevicesPanel api={api} pollIntervalMs={0} commandPollIntervalMs={0} />);
    await screen.findByText('Nhiệt độ CT-001');

    expect(screen.getByText(/Ngưỡng hiện tại: -22 °C → -18 °C/)).toBeTruthy();

    const minInput = screen.getByLabelText(/Ngưỡng thấp — Tắt sò lạnh/);
    const maxInput = screen.getByLabelText(/Ngưỡng cao — Bật sò lạnh/);
    fireEvent.change(minInput, { target: { value: '24' } });
    fireEvent.change(maxInput, { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: /Áp dụng ngưỡng nhiệt/ }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('ít nhất 2°C');
    expect(api.sendTemperatureConfig).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Bảo quản mát/ }));
    expect((minInput as HTMLInputElement).value).toBe('2');
    expect((maxInput as HTMLInputElement).value).toBe('8');
    expect(api.sendTemperatureConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Test nhiệt độ phòng \(22°C → 26°C\)/ }));
    fireEvent.click(screen.getByRole('button', { name: /Áp dụng ngưỡng nhiệt/ }));

    await waitFor(() =>
      expect(api.sendTemperatureConfig).toHaveBeenCalledWith(
        ct001.id,
        { target_min: 22, target_max: 26 },
        expect.any(AbortSignal),
      ),
    );
    expect(await screen.findByText(/Đã áp dụng ngưỡng nhiệt mới \(22 °C → 26 °C, v1\) xuống CT-001\./)).toBeTruthy();
    expect(screen.getByText(/Ngưỡng hiện tại: 22 °C → 26 °C \(v1\)/)).toBeTruthy();
  });

  it('renders door open/close counts and ultrasonic sensor status in cards and telemetry table', async () => {
    const api = createFakeApi({
      getLatestState: vi.fn(async () => ({
        device_id: ct001.id,
        temperature_c: 13.5,
        humidity_pct: null,
        door_open: true,
        door_open_count: 4,
        door_close_count: 3,
        door_sensor_status: 'ok',
        door_distance_cm: 24.5,
        door_threshold_cm: 15,
        gps_fix: false,
        lat: null,
        lng: null,
        connection_state: 'online' as const,
        last_received_at: recentIso(),
        last_fresh_sample_at: recentIso(6_000),
        relay_state: 'off' as const,
        control_mode: 'auto' as const,
        config_version_no: 1,
        target_min: -22,
        target_max: -18,
        manual_expires_at: null,
        updated_at: recentIso(),
      })),
      getTelemetry: vi.fn(async () => ({
        from: '2026-12-08T08:23:54.000Z',
        to: '2026-12-09T08:23:54.000Z',
        items: [
          {
            id: '348',
            device_id: ct001.id,
            trip_id: null,
            temperature_c: 13.5,
            humidity_pct: null,
            door_open: true,
            door_sensor_status: 'ok',
            door_distance_cm: 24.5,
            door_threshold_cm: 15,
            gps_fix: false,
            lat: null,
            lng: null,
            relay_state: 'off' as const,
            control_mode: 'auto' as const,
            out_of_range: true,
            is_backfill: false,
            measured_at_device: '2026-12-09T08:23:54.000Z',
            received_at: '2026-12-09T08:23:54.763Z',
            sequence_no: 54,
          },
          {
            id: '347',
            device_id: ct001.id,
            trip_id: null,
            temperature_c: 14.0,
            humidity_pct: null,
            door_open: null,
            door_sensor_status: 'no_echo_or_disconnected',
            door_distance_cm: null,
            door_threshold_cm: 15,
            gps_fix: false,
            lat: null,
            lng: null,
            relay_state: 'off' as const,
            control_mode: 'auto' as const,
            out_of_range: true,
            is_backfill: false,
            measured_at_device: '2026-12-09T08:23:44.000Z',
            received_at: '2026-12-09T08:23:44.763Z',
            sequence_no: 53,
          },
        ],
      })),
    });

    render(<LiveDevicesPanel api={api} pollIntervalMs={0} />);

    expect(await screen.findByText('Cửa thùng (Siêu âm)')).toBeTruthy();
    expect(screen.getByText('Đang mở')).toBeTruthy();
    expect(screen.getByText('Mở 4 · Đóng 3')).toBeTruthy();
    expect(screen.getByText('Hoạt động tốt')).toBeTruthy();
    expect(screen.getByText('Mở (24,5 cm)')).toBeTruthy();
    expect(screen.getByText('Mất tín hiệu / chưa gắn')).toBeTruthy();
  });
});

