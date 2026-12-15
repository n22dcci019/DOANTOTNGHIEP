import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Download, Truck, Wifi } from 'lucide-react';
import { DataGate, DataTable, Filters, SearchBox, SelectFilter, Tabs, PageHeading, Status, StatePanel, KeyValues, Panel } from '../../components/admin/AdminUI';
import { DeviceLocation, FleetMap, TelemetryCards } from '../../components/admin/FleetMap';
import { LiveDevicesPanel } from '../../components/admin/LiveDevicesPanel';
import { StatCard } from '../../components/common/StatCard';
import { Drawer } from '../../components/common/Drawer';
import { dateVi, numberVi, temperatureVi, rangeVi } from '../../services/adminTypes';
import type { AdminData } from '../../services/adminTypes';
import { exportCsv } from './ShipmentPages';
function VehicleList({ data }: { data: AdminData }) {
  const { hash } = useLocation();
  const [query, setQuery] = useState(''); const [state, setState] = useState(''); const [type, setType] = useState(''); const [map, setMap] = useState(false);
  useEffect(() => {
    if (hash === '#iot-live-monitor') {
      document.getElementById('iot-live-monitor')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  }, [hash]);
  const rows = data.vehicles.filter(item => (!state || item.trangThai === state) && (!type || item.loaiXe === type) && `${item.bienSo} ${item.taiXeHienTai ?? ''} ${item.maThietBi}`.toLowerCase().includes(query.trim().toLowerCase()));
  const visibleVehicles = new Set(rows.map(vehicle => vehicle.id));
  const devices = data.devices?.filter(device => device.vehicle
    ? visibleVehicles.has(device.vehicle.id)
    : !state && !type && device.device_code.toLowerCase().includes(query.trim().toLowerCase()));
  return <><PageHeading title="Xe" subtitle="Quản lý đội xe và trạng thái thiết bị giám sát" actions={<>
    <Link className="admin-secondary" to="/admin/wifi"><Wifi size={16} />Đổi Wi-Fi ESP32</Link>
    <button className="admin-secondary" onClick={() => exportCsv('doi-xe', ['Biển số', 'Loại xe', 'Tải trọng (kg)', 'Trạng thái', 'Thiết bị'], rows.map(item => [item.bienSo, item.loaiXe, item.taiTrongKg, item.trangThai, item.maThietBi]))}><Download size={15} />Xuất CSV</button>
  </>} /><div className="admin-stats three"><StatCard title="Tổng số xe" value={numberVi(data.vehicles.length)} subtitle="Toàn bộ đội xe" icon={<Truck size={18} />} /><StatCard title="Đang hoạt động" value={numberVi(data.vehicles.filter(item => item.trangThai === 'Đang hoạt động').length)} subtitle="Giám sát vận chuyển" /><StatCard title="Xe rảnh" value={numberVi(data.vehicles.filter(item => item.trangThai === 'Rảnh').length)} subtitle="Sẵn sàng phân công" /></div><Tabs value={state} onChange={setState} items={[{ value: '', label: 'Tất cả', count: data.vehicles.length }, ...['Đang hoạt động', 'Rảnh', 'Đang bảo trì', 'Mất kết nối'].map(value => ({ value, label: value, count: data.vehicles.filter(item => item.trangThai === value).length }))]} /><Filters reset={() => { setQuery(''); setState(''); setType(''); }}><SearchBox value={query} onChange={setQuery} placeholder="Tìm biển số xe, tài xế, mã thiết bị…" /><SelectFilter label="Loại xe" value={type} onChange={setType} options={[...new Set(data.vehicles.map(item => item.loaiXe))]} /><button className="admin-secondary" onClick={() => setMap(!map)}>{map ? 'Xem dạng bảng' : 'Xem trên bản đồ'}</button></Filters>{map ? <FleetMap data={{ ...data, vehicles: rows, devices }} /> : <DataTable title="Danh sách phương tiện" data={rows} rowKey={item => item.id} pageSize={data.pageSize} filterKey={`${query}|${state}|${type}`} columns={[
    { key: 'bienSo', header: 'Biển số', render: item => <Link className="admin-cell-code" title={item.bienSo} to={`/admin/xe/${item.id}`}>{item.bienSo}</Link> }, { key: 'loaiXe', header: 'Loại xe', render: item => <><span className="admin-cell-nowrap">{item.loaiXe}</span><small className="admin-cell-nowrap">{numberVi(item.taiTrongKg)} kg</small></> }, { key: 'taiXeHienTai', header: 'Tài xế' }, { key: 'trip', header: 'Chuyến hiện tại', render: item => { const trip = data.shipments.find(shipment => shipment.maXe === item.bienSo && shipment.trangThai !== 'Hoàn thành'); return trip ? <Link className="admin-cell-code" title={trip.ma} to={`/admin/lo-hang/${trip.ma}`}>{trip.ma}</Link> : '—'; } }, { key: 'temp', header: 'Nhiệt độ thùng', render: item => temperatureVi(item.nhietDoThung) }, { key: 'maThietBi', header: 'Thiết bị', render: item => <span className="admin-cell-code" title={item.maThietBi}>{item.maThietBi || '—'}</span> }, { key: 'trangThai', header: 'Trạng thái', render: item => <Status label={item.trangThai} /> }, { key: 'capNhatLuc', header: 'Cập nhật lần cuối', render: item => <span className="admin-cell-nowrap">{item.capNhatLuc ? dateVi(item.capNhatLuc) : '—'}</span> }, { key: 'action', header: 'Thao tác', render: item => <Link className="admin-cell-nowrap" to={`/admin/xe/${item.id}`}>Xem chi tiết</Link> },
  ]} />}<div id="iot-live-monitor" style={{ marginTop: 24 }}><LiveDevicesPanel temperature={data.settings?.temperature} /></div></>;
}

export function VehiclesPage({ detail = false }: { detail?: boolean }) {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <DataGate>{data => {
      const vehicle = data.vehicles.find(item => item.id === id);
      const device = data.devices?.find(item => item.vehicle?.id === id);
      const trip = data.shipments.find(item => item.maXe === vehicle?.bienSo);
      const point = trip ? data.telemetry[trip.ma]?.at(-1) : undefined;

      return (
        <>
          <VehicleList data={data} />
          {detail && (
            <Drawer isOpen title={vehicle?.bienSo ?? 'Chi tiết xe'} onClose={() => navigate('/admin/xe')} width="max-w-2xl">
              {vehicle ? (
                <div className="admin-stack">
                  <Status label={vehicle.trangThai} />
                  <KeyValues items={[
                    ['Loại phương tiện', vehicle.loaiXe],
                    ['Tải trọng', `${numberVi(vehicle.taiTrongKg)} kg`],
                    ['Tài xế điều khiển', vehicle.taiXeHienTai],
                    ['Thiết bị giám sát', vehicle.maThietBi],
                    ['Dải nhiệt hỗ trợ', rangeVi(vehicle.nhietDoMinHoTro, vehicle.nhietDoMaxHoTro)],
                  ]} />
                  {device && (
                    <Panel title="Vị trí GPS thiết bị">
                      <DeviceLocation key={device.id} device={device} refreshAt={data.now} />
                    </Panel>
                  )}
                  {(!device || point) && (
                    <Panel title="Chỉ số cảm biến IoT tức thời">
                      {!device && <p className="admin-muted">Vị trí hiện tại · {vehicle.viTriHienTai}</p>}
                      <TelemetryCards point={point} />
                    </Panel>
                  )}
                  <Panel title="Hành trình phương tiện">
                    <p className="admin-muted">
                      {trip ? `${trip.diemLay} → ${trip.diemGiao}` : 'Chưa có chuyến đang vận chuyển.'}
                    </p>
                  </Panel>
                  {trip && (
                    <div className="admin-actions">
                      <Link className="admin-secondary" to={`/admin/lo-hang/${trip.ma}`}>Xem lô hàng</Link>
                      {trip.soDienThoaiTaiXe && (
                        <a className="admin-secondary" href={`tel:${trip.soDienThoaiTaiXe.replace(/\s/g, '')}`}>Gọi tài xế</a>
                      )}
                    </div>
                  )}
                </div>
              ) : <StatePanel type="empty" message="Không tìm thấy phương tiện." />}
            </Drawer>
          )}
        </>
      );
    }}</DataGate>
  );
}
