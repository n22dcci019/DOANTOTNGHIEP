// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createAdminMockData } from '../../mock/admin';
import { devicesApi, type LiveDeviceLatestState, type LiveDeviceSummary } from '../../services/devicesApi';
import { FleetMap } from './FleetMap';

const device: LiveDeviceSummary = {
  id: 'device-1', device_code: 'CT-001', is_simulated: false, status: 'active', vehicle: null,
  last_seen_at: null, connection_state: 'online', last_received_at: null,
};
const sample: LiveDeviceLatestState = {
  device_id: device.id, gps_fix: true, lat: 10.775, lng: 106.70833,
  connection_state: 'online', last_fresh_sample_at: '2026-12-14T08:00:00Z',
  temperature_c: -19, humidity_pct: null, door_open: null, last_received_at: null,
  relay_state: null, control_mode: null, config_version_no: null, manual_expires_at: null, updated_at: null,
};

function mapAt(now: string) {
  const second = { ...device, id: 'device-2', device_code: 'CT-002', vehicle: { id: 'v2', plate: '51C-801.02' } };
  const data = { ...createAdminMockData(), now, shipments: [], vehicles: [], devices: [second, device] };
  return <MemoryRouter><FleetMap data={data} /></MemoryRouter>;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Admin device GPS without a shipment', () => {
  it('tracks the unassigned CT-001, clears a lost fix and restores the live marker on refresh', async () => {
    const latest = vi.spyOn(devicesApi, 'getLatestState')
      .mockResolvedValueOnce(sample)
      .mockResolvedValueOnce({ ...sample, gps_fix: false, gps_status: 'no_fix' })
      .mockResolvedValueOnce({ ...sample, lat: 10.8 });
    const { container, rerender } = render(mapAt('2026-12-14T08:00:00Z'));
    await screen.findByText('10.77500, 106.70833');
    expect(latest).toHaveBeenCalledWith(device.id, expect.any(AbortSignal));
    await waitFor(() => expect(container.querySelector('.coldtrack-vehicle-marker')?.textContent).toBe('CT-001'));
    expect(screen.getByRole('link', { name: /Chỉ đường/ }).getAttribute('href')).toContain('10.775,106.70833');

    rerender(mapAt('2026-12-14T08:00:10Z'));
    await screen.findByText('GPS đang tìm vệ tinh');
    await waitFor(() => expect(container.querySelector('.coldtrack-vehicle-marker')).toBeNull());
    expect(screen.queryByRole('link', { name: /Chỉ đường/ })).toBeNull();

    rerender(mapAt('2026-12-14T08:00:20Z'));
    await screen.findByText('10.80000, 106.70833');
    await waitFor(() => expect(container.querySelector('.coldtrack-vehicle-marker')?.textContent).toBe('CT-001'));
  });

  it('keeps demo coordinates separate and uses the selected device after switching', async () => {
    const latest = vi.spyOn(devicesApi, 'getLatestState').mockImplementation(async id => ({
      ...sample, device_id: id, lat: id === device.id ? sample.lat : 11,
    }));
    const { container } = render(mapAt('2026-12-14T08:00:00Z'));
    await screen.findByText('10.77500, 106.70833');
    fireEvent.click(screen.getByRole('button', { name: /^Giả lập GPS/ }));
    expect(container.querySelector('.coldtrack-vehicle-marker')?.textContent).toBe('GPS giả lập');
    fireEvent.change(screen.getByLabelText('Chọn thiết bị GPS'), { target: { value: 'CT-002' } });
    await screen.findByText('11.00000, 106.70833');
    expect(latest).toHaveBeenLastCalledWith('device-2', expect.any(AbortSignal));
    await waitFor(() => expect(container.querySelector('.coldtrack-vehicle-marker')?.textContent).toBe('51C-801.02'));
  });
});
