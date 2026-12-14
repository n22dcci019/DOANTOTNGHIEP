import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navigation } from 'lucide-react';
import type { AdminData, Telemetry } from '../../services/adminTypes';
import { temperatureVi } from '../../services/adminTypes';
import { Panel, StatePanel } from './AdminUI';
import { RealtimeDeviceMap } from '../map/RealtimeDeviceMap';
import { nextSimulatedPoint, type SimulatedGpsPoint } from '../../utils/gpsSimulator';

export function FleetMap({ data }: { data: AdminData }) {
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [simTrail, setSimTrail] = useState<SimulatedGpsPoint[]>(() => [nextSimulatedPoint(0)]);
  const stepRef = useRef(1);

  const vehicles = data.shipments.filter(item => item.trangThai === 'Đang vận chuyển');
  const current = vehicles.find(item => item.ma === selected) ?? vehicles[0];

  useEffect(() => {
    if (!simulating) return;
    const timer = window.setInterval(() => {
      const point = nextSimulatedPoint(stepRef.current++);
      setSimTrail(prev => [...prev.slice(-59), point]);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [simulating]);

  const latestSim = simTrail[simTrail.length - 1];
  const isCritical = current
    ? data.alerts.some(alert => alert.maLo === current.ma && alert.mucDo === 'Nghiêm trọng' && !alert.daXuLy)
    : false;

  return (
    <Panel
      title="Bản đồ xe đang hoạt động"
      className={expanded ? 'admin-map-expanded' : ''}
      actions={
        <div className="admin-actions">
          <button
            type="button"
            className="admin-secondary"
            onClick={() => setSimulating(prev => !prev)}
          >
            <Navigation size={14} />
            {simulating ? 'Dừng giả lập GPS' : 'Giả lập GPS (10s/lần)'}
          </button>
          <button
            type="button"
            className="admin-secondary"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Đóng toàn màn hình' : 'Xem toàn màn hình'}
          </button>
        </div>
      }
    >
      {!vehicles.length ? (
        <StatePanel type="empty" message="Chưa có xe đang hoạt động trên bản đồ." />
      ) : (
        <div className="admin-stack">
          {vehicles.length > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {vehicles.slice(0, data.pageSize).map(item => (
                <button
                  key={item.ma}
                  type="button"
                  className={current?.ma === item.ma ? 'admin-primary' : 'admin-secondary'}
                  onClick={() => setSelected(item.ma)}
                >
                  {item.maXe ?? item.ma} · {temperatureVi(item.nhietDoHienTai)}
                </button>
              ))}
            </div>
          )}
          <RealtimeDeviceMap
            deviceCode={current?.maXe ?? current?.ma ?? 'IoT'}
            vehiclePlate={current?.maXe ?? current?.ma}
            lat={latestSim.lat}
            lng={latestSim.lng}
            gpsFix
            lastUpdatedAt={latestSim.recorded_at}
            temperatureC={current?.nhietDoHienTai ?? latestSim.temperature_c}
            isCritical={isCritical}
            trail={simTrail.map(p => ({ lat: p.lat, lng: p.lng, time: p.recorded_at, temperature: p.temperature_c }))}
            height={expanded ? 520 : 320}
          />
          {current && (
            <div className="admin-muted" style={{ fontSize: 12 }}>
              Đang theo dõi: <Link to={`/admin/lo-hang/${current.ma}`}>{current.ma} · {current.maXe ?? 'Chưa gắn xe'}</Link> ({current.diemLay} → {current.diemGiao})
            </div>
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
