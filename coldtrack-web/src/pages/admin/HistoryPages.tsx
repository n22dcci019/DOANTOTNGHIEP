import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Route } from 'lucide-react';
import { DataGate, DataTable, Filters, SearchBox, SelectFilter, PageHeading, Status, StatePanel, KeyValues, Chart } from '../../components/admin/AdminUI';
import { StatCard } from '../../components/common/StatCard';
import { Drawer } from '../../components/common/Drawer';
import { TripRouteDrawerSection } from '../../components/map/TripRouteDrawerSection';
import { dateKey, dateVi, numberVi, temperatureVi } from '../../services/adminTypes';
import type { AdminData, HistoryTrip } from '../../services/adminTypes';
import { loadLocalSavedTrips, saveLocalCompletedTrip } from '../../services/tripRouteApi';
import { calculateRouteDistanceKm, filterStationaryPoints, formatDurationVi } from '../../utils/geo';
import { DEMO_ROUTE_COORDINATES } from '../../utils/gpsSimulator';

function DateFilters({ from, to, setFrom, setTo }: { from: string; to: string; setFrom: (value: string) => void; setTo: (value: string) => void }) {
  return (
    <>
      <label className="admin-date">Từ ngày<input type="date" aria-label="Từ ngày" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} /></label>
      <label className="admin-date">Đến ngày<input type="date" aria-label="Đến ngày" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} /></label>
    </>
  );
}

function mergeHistoryWithLocal(apiHistory: HistoryTrip[]): HistoryTrip[] {
  const localTrips = loadLocalSavedTrips();
  const seen = new Set(apiHistory.map(item => item.ma));
  const localRows: HistoryTrip[] = localTrips
    .filter(item => !seen.has(item.code) && !seen.has(item.id))
    .map(item => ({
      ma: item.code,
      ngayChay: item.completed_at.slice(0, 10),
      tenHang: item.product,
      tuyenDuong: item.routeLabel,
      xeBienSo: item.vehiclePlate,
      taiXeTen: item.driverName,
      khachHangTen: 'Khách hàng',
      daiNhiet: '-20 °C → -18 °C',
      rangeMin: -20,
      rangeMax: -18,
      ketQua: 'Đúng nhiệt độ',
      nhietDoKetThuc: item.points.at(-1)?.temperature_c ?? -19,
      trangThaiDatChuan: 'Đạt chuẩn',
      soLanCanhBao: 0,
      tripId: item.id,
      departedAt: item.departed_at,
      completedAt: item.completed_at,
      distanceKm: item.total_distance_km,
      durationSeconds: item.total_duration_seconds,
    }));
  return [...localRows, ...apiHistory];
}

function HistoryList({ data, onRefreshLocal }: { data: AdminData; onRefreshLocal: () => void }) {
  const [query, setQuery] = useState('');
  const [product, setProduct] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const combined = mergeHistoryWithLocal(data.history);
  const rows = combined.filter(
    item =>
      (!product || item.tenHang === product) &&
      (!status || item.ketQua === status) &&
      (!from || dateKey(item.ngayChay) >= from) &&
      (!to || dateKey(item.ngayChay) <= to) &&
      `${item.ma} ${item.tuyenDuong} ${item.tenHang} ${item.taiXeTen} ${item.xeBienSo}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  const handleSimulateCompletedTrip = () => {
    const now = Date.now();
    const rawPoints = DEMO_ROUTE_COORDINATES.map((coord, idx) => ({
      lat: coord.lat,
      lng: coord.lng,
      temperature_c: Number((-19.1 + Math.sin(idx * 0.4) * 0.4).toFixed(1)),
      recorded_at: new Date(now - (DEMO_ROUTE_COORDINATES.length - 1 - idx) * 10000).toISOString(),
    }));
    // Include a stationary duplicate point to verify deduplication
    const withDuplicate = [rawPoints[0], { ...rawPoints[0] }, ...rawPoints.slice(1)];
    const filtered = filterStationaryPoints(withDuplicate, 10);
    const distanceKm = calculateRouteDistanceKm(filtered);
    const departedAt = filtered[0].recorded_at;
    const completedAt = filtered[filtered.length - 1].recorded_at;
    const durationSec = Math.max(10, Math.round((new Date(completedAt).getTime() - new Date(departedAt).getTime()) / 1000));
    const suffix = String(now).slice(-4);

    saveLocalCompletedTrip({
      id: `sim-trip-${now}`,
      code: `CT-${new Date(now).getFullYear()}-${suffix}`,
      product: 'Hải sản đông lạnh (Giả lập)',
      routeLabel: 'Khu CNC Thủ Đức → Chợ Bình Điền',
      vehiclePlate: '51C-889.10',
      driverName: 'Tài xế Giả lập',
      departed_at: departedAt,
      completed_at: completedAt,
      total_distance_km: distanceKm,
      total_duration_seconds: durationSec,
      points: filtered,
    });
    onRefreshLocal();
  };

  return (
    <>
      <PageHeading
        title="Lịch sử chuyến đi"
        subtitle="Tra cứu các chuyến đã hoàn thành, quãng đường di chuyển (Haversine) và phát lại tuyến đường trên bản đồ."
        actions={
          <button type="button" className="admin-secondary" onClick={handleSimulateCompletedTrip}>
            <Route size={15} />
            Lưu chuyến giả lập (test lịch sử)
          </button>
        }
      />
      <div className="admin-stats three">
        <StatCard title="Chuyến hoàn thành" value={numberVi(rows.length)} subtitle="Trong khoảng thời gian đã chọn" />
        <StatCard
          title="Đúng nhiệt độ"
          value={`${numberVi(rows.filter(item => item.ketQua === 'Đúng nhiệt độ').length)}/${numberVi(rows.length)}`}
          subtitle="Nhiệt độ thực tế nằm trong dải yêu cầu"
        />
        <StatCard
          title="Có cảnh báo"
          value={numberVi(rows.filter(item => item.ketQua === 'Có cảnh báo').length)}
          subtitle="Có ít nhất một lần vượt ngưỡng"
        />
      </div>
      <Filters
        reset={() => {
          setQuery('');
          setProduct('');
          setStatus('');
          setFrom('');
          setTo('');
        }}
      >
        <SearchBox value={query} onChange={setQuery} />
        <DateFilters from={from} to={to} setFrom={setFrom} setTo={setTo} />
        <SelectFilter
          label="Loại hàng"
          value={product}
          onChange={setProduct}
          options={[...new Set(combined.map(item => item.tenHang))]}
        />
        <SelectFilter
          label="Trạng thái"
          value={status}
          onChange={setStatus}
          options={['Đúng nhiệt độ', 'Có cảnh báo']}
        />
      </Filters>
      <DataTable
        title="Danh sách chuyến đã hoàn thành"
        data={rows}
        rowKey={item => item.ma}
        pageSize={data.pageSize}
        filterKey={`${query}|${product}|${status}|${from}|${to}`}
        columns={[
          { key: 'ma', header: 'Mã lô hàng', render: item => <Link to={`/admin/lich-su/${item.ma}`}>{item.ma}</Link> },
          { key: 'tenHang', header: 'Loại hàng' },
          { key: 'tuyenDuong', header: 'Tuyến đường' },
          {
            key: 'xe',
            header: 'Biển số / Tài xế',
            render: item => (
              <>
                {item.xeBienSo}
                <small>{item.taiXeTen}</small>
              </>
            ),
          },
          {
            key: 'distance',
            header: 'Quãng đường / Thời lượng',
            render: item => (
              <>
                {item.distanceKm != null ? `${numberVi(item.distanceKm, 2)} km` : '—'}
                <small>{formatDurationVi(item.durationSeconds)}</small>
              </>
            ),
          },
          {
            key: 'temp',
            header: 'Nhiệt độ kết thúc',
            render: item => (
              <>
                {temperatureVi(item.nhietDoKetThuc)}
                <small>
                  <Status label={item.trangThaiDatChuan} />
                </small>
              </>
            ),
          },
          { key: 'date', header: 'Hoàn thành', render: item => dateVi(item.ngayChay) },
          { key: 'state', header: 'Trạng thái', render: item => <Status label={item.ketQua} /> },
          { key: 'action', header: 'Hành động', render: item => <Link to={`/admin/lich-su/${item.ma}`}>Xem</Link> },
        ]}
      />
    </>
  );
}

export function HistoryPage({ detail = false }: { detail?: boolean }) {
  const { ma } = useParams();
  const navigate = useNavigate();
  const [, setLocalTick] = useState(0);
  return (
    <DataGate>
      {data => {
        const combined = mergeHistoryWithLocal(data.history);
        const trip = combined.find(item => item.ma === ma);
        const points = trip ? data.telemetry[trip.ma] ?? [] : [];
        return (
          <>
            <HistoryList data={data} onRefreshLocal={() => setLocalTick(t => t + 1)} />
            {detail && (
              <Drawer isOpen title={`Chi tiết chuyến ${ma ?? ''}`} onClose={() => navigate('/admin/lich-su')} width="max-w-2xl">
                <div className="admin-stack">
                  {trip ? (
                    <>
                      <Status label={trip.ketQua} />
                      <KeyValues
                        items={[
                          ['Tuyến đường', trip.tuyenDuong],
                          ['Loại hàng', trip.tenHang],
                          ['Biển số xe', trip.xeBienSo],
                          ['Tài xế', trip.taiXeTen],
                          ['Dải yêu cầu', trip.daiNhiet],
                          ['Nhiệt độ kết thúc', temperatureVi(trip.nhietDoKetThuc)],
                          ['Quãng đường', trip.distanceKm != null ? `${numberVi(trip.distanceKm, 2)} km` : 'Đang tính từ GPS'],
                          ['Thời lượng', formatDurationVi(trip.durationSeconds)],
                          ['Số lần cảnh báo', numberVi(trip.soLanCanhBao)],
                          ['Hoàn thành', dateVi(trip.ngayChay)],
                        ]}
                      />
                      <h3 className="font-semibold">Bản đồ hành trình & Phát lại tuyến đường</h3>
                      <TripRouteDrawerSection
                        tripId={trip.tripId ?? trip.ma}
                        departedAt={trip.departedAt}
                        completedAt={trip.completedAt}
                      />
                      <h3 className="font-semibold">Biểu đồ nhiệt độ</h3>
                      <Chart points={points} min={trip.rangeMin} max={trip.rangeMax} />
                      <p className="admin-muted">
                        {trip.trangThaiDatChuan} · {numberVi(trip.soLanCanhBao)} lần cảnh báo trong chuyến.
                      </p>
                    </>
                  ) : (
                    <StatePanel type="empty" message="Không tìm thấy chuyến trong lịch sử." />
                  )}
                </div>
              </Drawer>
            )}
          </>
        );
      }}
    </DataGate>
  );
}

function LogList({ data }: { data: AdminData }) {
  const [query, setQuery] = useState('');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const rows = data.logs.filter(
    item =>
      (!actor || item.nguoiThucHien === actor) &&
      (!action || item.hanhDong === action) &&
      (!from || dateKey(item.thoiGian) >= from) &&
      (!to || dateKey(item.thoiGian) <= to) &&
      `${item.hanhDong} ${item.chiTiet} ${item.nguoiThucHien}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <PageHeading title="Nhật ký hoạt động" subtitle="Ghi lại các thao tác của người dùng trên hệ thống để kiểm tra và truy vết." />
      <div className="admin-stats three">
        <StatCard
          title="Hoạt động hôm nay"
          value={numberVi(rows.filter(item => dateKey(item.thoiGian) === dateKey(data.now)).length)}
          subtitle="Theo bộ lọc hiện tại"
        />
        <StatCard
          title="Thay đổi cấu hình"
          value={numberVi(rows.filter(item => /ngưỡng|cấu hình/i.test(item.hanhDong)).length)}
          subtitle="Cấu hình nhiệt độ được cập nhật"
        />
        <StatCard
          title="Xử lý cảnh báo"
          value={numberVi(rows.filter(item => item.hanhDong === 'Xử lý cảnh báo').length)}
          subtitle="Cảnh báo đã được xác nhận"
        />
      </div>
      <Filters
        reset={() => {
          setQuery('');
          setActor('');
          setAction('');
          setFrom('');
          setTo('');
        }}
      >
        <SearchBox value={query} onChange={setQuery} placeholder="Tìm người thực hiện, hành động, mã lô hàng…" />
        <DateFilters from={from} to={to} setFrom={setFrom} setTo={setTo} />
        <SelectFilter label="Người thực hiện" value={actor} onChange={setActor} options={[...new Set(data.logs.map(item => item.nguoiThucHien))]} />
        <SelectFilter label="Loại hành động" value={action} onChange={setAction} options={[...new Set(data.logs.map(item => item.hanhDong))]} />
      </Filters>
      <DataTable
        title="Danh sách hoạt động"
        data={rows}
        rowKey={item => item.id}
        pageSize={data.pageSize}
        filterKey={`${query}|${actor}|${action}|${from}|${to}`}
        columns={[
          { key: 'time', header: 'Thời gian', render: item => dateVi(item.thoiGian) },
          { key: 'nguoiThucHien', header: 'Người thực hiện' },
          { key: 'vaiTro', header: 'Vai trò' },
          { key: 'hanhDong', header: 'Hành động' },
          { key: 'chiTiet', header: 'Chi tiết', width: '40%', render: item => <div className="admin-log-detail">{item.chiTiet}</div> },
        ]}
      />
    </>
  );
}
export function LogsPage() {
  return <DataGate>{data => <LogList data={data} />}</DataGate>;
}
