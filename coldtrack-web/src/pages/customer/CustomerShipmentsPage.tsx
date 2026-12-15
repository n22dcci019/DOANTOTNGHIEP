import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import { DataTable, Filters, SearchBox, SelectFilter, Tabs, PageHeading, Status, StatePanel, KeyValues, Message } from '../../components/admin/AdminUI';
import { Drawer } from '../../components/common/Drawer';
import { temperatureVi, rangeVi, numberVi, dateVi } from '../../services/adminTypes';
import { trangThaiNhietDo } from '../../rules/nhietDo';
import type { CustomerData, CustomerShipment } from '../../services/customerTypes';
import { SavedShipmentRoute } from './ShipmentRoutePreview';
import { CustomerGate } from './CustomerGate';
export function ShipmentStatus({ shipment }: { shipment: CustomerShipment }) {
  return <div className="admin-stack"><Status label={shipment.trangThai} /><KeyValues items={[[ 'Loại hàng', shipment.tenHang ], [ 'Khối lượng', `${numberVi(shipment.khoiLuongKg, 2)} kg` ], [ 'Điểm lấy hàng', shipment.diemLay ], [ 'Điểm giao hàng', shipment.diemGiao ], [ 'Khởi hành dự kiến', dateVi(shipment.thoiGianKhoiHanh) ], [ 'Giờ dự kiến đến', shipment.thoiGianDuKienGiao ? dateVi(shipment.thoiGianDuKienGiao) : 'Chờ điều phối xác nhận' ], [ 'Dải nhiệt yêu cầu', rangeVi(shipment.daiNhietMin, shipment.daiNhietMax) ], [ 'Nhiệt độ hiện tại', temperatureVi(shipment.nhietDoHienTai ?? shipment.nhietDoKetThuc) ], [ 'Quy cách đóng gói', shipment.quyCachDongGoi ?? '—' ]]} />
    {shipment.pins?.pickup && shipment.pins.delivery && (
      <section aria-label="Hành trình dự kiến">
        <h3>Đường ô tô dự kiến</h3>
        <SavedShipmentRoute pins={shipment.pins} origin={shipment.diemLay} destination={shipment.diemGiao} />
      </section>
    )}
    {shipment.nhietDoHienTai != null && <Status label={trangThaiNhietDo(shipment.nhietDoHienTai, shipment.daiNhietMin, shipment.daiNhietMax)} />}<p className="admin-muted">{shipment.trangThai === 'Chờ điều phối duyệt' ? 'Yêu cầu đã được chuyển đến Điều phối để duyệt và phân công phương tiện.' : 'Trạng thái được cập nhật từ dữ liệu giám sát của lô hàng.'}</p>{shipment.ghiChu && <div><strong>Ghi chú vận chuyển</strong><p className="admin-muted">{shipment.ghiChu}</p></div>}{shipment.lyDoTuChoi && <Message>Lý do từ chối: {shipment.lyDoTuChoi}</Message>}</div>;
}
function ShipmentList({ data }: { data: CustomerData }) {
  const [params, setParams] = useSearchParams(); const location = useLocation(); const navigate = useNavigate();
  const query = params.get('q') ?? '', status = params.get('status') ?? '', product = params.get('product') ?? '', selected = params.get('ma');
  const update = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next, { replace: true }); };
  const rows = data.shipments.filter(item => (!status || item.trangThai === status) && (!product || item.tenHang === product) && `${item.ma} ${item.tenHang} ${item.diemLay} ${item.diemGiao}`.toLowerCase().includes(query.trim().toLowerCase()));
  const shipment = data.shipments.find(item => item.ma === selected);
  const createdId = (location.state as { createdId?: string } | null)?.createdId;
  const created = data.shipments.find(item => item.ma === createdId);
  const tabs = [{ value: '', label: 'Tất cả', count: data.shipments.length }, ...['Chờ điều phối duyệt', 'Chờ xuất phát', 'Đang vận chuyển', 'Hoàn thành', 'Từ chối'].map(value => ({ value, label: value, count: data.shipments.filter(item => item.trangThai === value).length }))];
  return <><PageHeading title="Lô hàng của tôi" subtitle="Theo dõi trạng thái và nhiệt độ các lô hàng thực phẩm đông lạnh của bạn." actions={<Link className="admin-secondary customer-primary" to="/kh/tao-lo-hang"><PlusCircle size={16} />Tạo lô hàng</Link>} />{created && <Message success>Đã gửi yêu cầu tạo lô hàng thành công! Mã lô hàng: {created.ma}. Chờ điều phối duyệt.</Message>}<Tabs value={status} onChange={value => update('status', value)} items={tabs} /><Filters reset={() => setParams({})}><SearchBox value={query} onChange={value => update('q', value)} /><SelectFilter label="Loại hàng" value={product} onChange={value => update('product', value)} options={[...new Set(data.shipments.map(item => item.tenHang))]} /></Filters><DataTable title="Danh sách lô hàng của tôi" data={rows} rowKey={item => item.ma} pageSize={data.config?.pageSize ?? Math.max(1, rows.length)} filterKey={`${query}|${status}|${product}`} columns={[
    { key: 'ma', header: 'Mã lô hàng', render: item => <Link to={`?${new URLSearchParams({ ...Object.fromEntries(params), ma: item.ma })}`}>{item.ma}</Link> }, { key: 'tenHang', header: 'Loại hàng' }, { key: 'route', header: 'Tuyến đường', render: item => <div className="admin-route">{item.diemLay}<small>→ {item.diemGiao}</small></div> }, { key: 'range', header: 'Dải nhiệt yêu cầu', render: item => rangeVi(item.daiNhietMin, item.daiNhietMax) }, { key: 'temp', header: 'Nhiệt độ hiện tại', render: item => temperatureVi(item.nhietDoHienTai ?? item.nhietDoKetThuc) }, { key: 'status', header: 'Trạng thái', render: item => <Status label={item.trangThai} /> }, { key: 'time', header: 'Khởi hành dự kiến', render: item => dateVi(item.thoiGianKhoiHanh) }, { key: 'action', header: 'Thao tác', render: item => <button className="customer-text-button" onClick={() => update('ma', item.ma)}>Xem trạng thái</button> },
  ]} />{selected && <Drawer isOpen title={`Trạng thái lô hàng ${selected}`} onClose={() => { const next = new URLSearchParams(params); next.delete('ma'); navigate({ pathname: location.pathname, search: next.toString() }, { replace: true, state: location.state }); }}>{shipment ? <ShipmentStatus shipment={shipment} /> : <StatePanel type="empty" message="Không tìm thấy lô hàng thuộc tài khoản của bạn." />}</Drawer>}</>;
}
export function CustomerShipmentsPage() { return <CustomerGate>{data => <ShipmentList data={data} />}</CustomerGate>; }
