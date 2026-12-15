import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navigation } from 'lucide-react';
import type { AdminData, Telemetry } from '../../services/adminTypes';
import { temperatureVi } from '../../services/adminTypes';
import { Panel, StatePanel } from './AdminUI';
import { RealtimeDeviceMap } from '../map/RealtimeDeviceMap';
import { nextSimulatedPoint, type SimulatedGpsPoint } from '../../utils/gpsSimulator';
import { devicesApi, pickPreferredDevice, type LiveDeviceLatestState, type LiveDeviceSummary } from '../../services/devicesApi';
import { formatVnTruckPlate } from '../../services/vehiclePlate';

function plateOf(device: LiveDeviceSummary) {
  return device.vehicle ? formatVnTruckPlate(device.vehicle.plate, device.device_code) : undefined;
}

export function DeviceLocation({
  device, refreshAt, height = 320, isCritical = false,
}: {
  device: LiveDeviceSummary;
  refreshAt: string;
  height?: number;
  isCritical?: boolean;
}) {
  const [latest, setLatest] = useState<LiveDeviceLatestState | null>(null);
  const [error, setError] = useState('');

  // Follow the admin refresh cycle, fetching only the device currently in view.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void devicesApi.getLatestState(device.id, signal).then(state => {
      if (signal.aborted) return;
      setLatest(state);
      setError('');
    }).catch(failure => {
      if (!signal.aborted) setError(failure instanceof Error ? failure.message : 'Không thể tải vị trí thiết bị.');
    });
    return () => controller.abort();
  }, [device.id, refreshAt]);

  if (error) return <StatePanel type="error" message={error} />;
  if (latest?.device_id !== device.id) return <StatePanel type="loading" message="Đang tải vị trí thiết bị…" />;

  const online = (latest.connection_state ?? device.connection_state) === 'online';
  return (
    <>
      {!online && (
        <p className="admin-muted">
          {latest.gps_fix ? 'Thiết bị ngoại tuyến · Vị trí ghi nhận lần cuối' : 'Thiết bị chưa kết nối'}
        </p>
      )}
      <RealtimeDeviceMap
        deviceCode={device.device_code}
        vehiclePlate={plateOf(device)}
        lat={latest.lat}
        lng={latest.lng}
        gpsFix={latest.gps_fix}
        gpsStatus={latest.gps_status}
        lastUpdatedAt={latest.last_fresh_sample_at ?? latest.last_received_at}
        temperatureC={latest.temperature_c}
        isCritical={isCritical}
        height={height}
      />
    </>
  );
}

export function DemoMap({ running, height, isCritical }: { running: boolean; height?: number; isCritical?: boolean }) {
  const [trail, setTrail] = useState<SimulatedGpsPoint[]>(() => [nextSimulatedPoint(0)]);
  const step = useRef(1);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const point = nextSimulatedPoint(step.current++);
      setTrail(prev => [...prev.slice(-59), point]);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [running]);

  const point = trail[trail.length - 1];
  return (
    <RealtimeDeviceMap
      deviceCode="GPS giả lập"
      lat={point.lat}
      lng={point.lng}
      lastUpdatedAt={point.recorded_at}
      temperatureC={point.temperature_c}
      isCritical={isCritical}
      trail={trail}
      height={height}
    />
  );
}

export function FleetMap({ data, shipmentsOnly = false }: { data: AdminData; shipmentsOnly?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const running = data.shipments.filter(item => item.trangThai === 'Đang vận chuyển');
  const byCode = new Map(running.map(item => [item.maThietBi, item]));
  const devices = data.devices?.filter(item => !shipmentsOnly || byCode.has(item.device_code));
  const options = devices?.map(device => ({
    code: device.device_code, plate: plateOf(device), simulated: device.is_simulated,
  })) ?? data.vehicles
    .filter(vehicle => !shipmentsOnly || byCode.has(vehicle.maThietBi))
    .map(vehicle => ({ code: vehicle.maThietBi, plate: vehicle.bienSo, simulated: true }));

  const preferred = devices && pickPreferredDevice(devices);
  const current = options.find(item => item.code === selected)
    ?? options.find(item => item.code === preferred?.device_code)
    ?? options[0];
  const device = devices?.find(item => item.device_code === current?.code);
  const simulating = current?.code === demoCode;
  const shipment = current && byCode.get(current.code);
  const isCritical = !!shipment && data.alerts.some(alert =>
    alert.maLo === shipment.ma && alert.mucDo === 'Nghiêm trọng' && !alert.daXuLy);
  const height = expanded ? 520 : 320;

  return (
    <Panel
      title={shipmentsOnly ? 'Bản đồ lô hàng đang vận chuyển' : 'Vị trí GPS thiết bị'}
      className={expanded && current ? 'admin-map-expanded' : ''}
      actions={current && (
        <div className="admin-actions">
          <button
            type="button"
            className="admin-secondary"
            aria-pressed={simulating}
            onClick={() => setDemoCode(simulating ? '' : current.code)}
          >
            <Navigation size={14} />
            {simulating ? 'Dừng giả lập GPS' : 'Giả lập GPS (10s/lần)'}
          </button>
          <button type="button" className="admin-secondary" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Đóng toàn màn hình' : 'Xem toàn màn hình'}
          </button>
        </div>
      )}
    >
      {!current ? (
        <StatePanel type="empty" message={shipmentsOnly ? 'Chưa có lô hàng đang vận chuyển.' : 'Chưa có thiết bị phù hợp.'} />
      ) : (
        <div className="admin-stack">
          <div className="admin-actions">
            <label className="admin-filter">
              <select
                aria-label="Chọn thiết bị GPS"
                value={current.code}
                onChange={event => {
                  setSelected(event.target.value);
                  setDemoCode('');
                }}
              >
                {options.map(item => (
                  <option key={item.code} value={item.code}>
                    {item.code}{item.plate ? ' · ' + item.plate : ''}{item.simulated ? ' (Mô phỏng)' : ''}
                  </option>
                ))}
              </select>
            </label>
            {shipment ? (
              <Link to={`/admin/lo-hang/${shipment.ma}`}>{shipment.ma} · {shipment.diemLay} → {shipment.diemGiao}</Link>
            ) : <span className="admin-muted">Chưa có chuyến đang vận chuyển</span>}
          </div>
          {device && !simulating ? (
            <DeviceLocation key={device.id} device={device} refreshAt={data.now} isCritical={isCritical} height={height} />
          ) : (
            <DemoMap key={current.code} running={simulating} height={height} isCritical={isCritical} />
          )}
        </div>
      )}
    </Panel>
  );
}

export function TelemetryCards({ point }: { point?: Telemetry }) {
  return point ? (
    <div className="admin-keyvalues">
      <div><dt>Nhiệt độ</dt><dd>{temperatureVi(point.temperature)}</dd></div>
      <div><dt>Độ ẩm</dt><dd>{new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(point.humidity)}%</dd></div>
      <div><dt>Vị trí GPS</dt><dd>{point.location}</dd></div>
      <div><dt>Mạng viễn thông</dt><dd>{point.connection}</dd></div>
      <div><dt>Mức pin thiết bị</dt><dd>{point.battery}%</dd></div>
    </div>
  ) : (
    <StatePanel type="empty" message="Thiết bị chưa gửi dữ liệu cảm biến." />
  );
}
