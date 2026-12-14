import { memo, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Radio } from 'lucide-react';
import { numberVi, temperatureVi } from '../../services/adminTypes';
import { getTelemetryWindow } from '../../services/devicesApi';
import type { DevicesApiClient, LiveDeviceSummary, LiveTelemetryPoint } from '../../services/devicesApi';
import { Badge } from '../common/Badge';
import { formatDateTimeVi, formatDistanceCmVi, formatDoorSensorStatusLabel } from './deviceFormat';
import { TemperaturePlot } from './TemperaturePlot';
import './deviceTemperatureHistory.css';

const minute = 60_000;
const defaultDuration = 10 * minute;

type Props = {
  api: DevicesApiClient;
  device: LiveDeviceSummary;
  livePoints: LiveTelemetryPoint[];
  lastSyncedAt: string | null;
  loading: boolean;
};

type TimeWindow = { from: number; to: number };
type HistoryWindow = TimeWindow & { points: LiveTelemetryPoint[] };

function localMinute(time: number) {
  // datetime-local has no zone. The whole device log uses Vietnam time (UTC+7).
  return new Date(time + 7 * 60 * minute).toISOString().slice(0, 16);
}

function liveWindow(points: LiveTelemetryPoint[], now: number): TimeWindow {
  const to = points.length ? Date.parse(points[0].received_at) + 1 : now;
  const first = points.at(-1);
  const start = first ? Date.parse(first.received_at) : to;
  return { from: to - start < 1000 ? to - defaultDuration : start, to };
}

export function DeviceTemperatureHistory({ api, device, livePoints, lastSyncedAt, loading }: Props) {
  const [openedAt] = useState(Date.now);
  const [history, setHistory] = useState<HistoryWindow | null>(null);
  const [draftStart, setDraftStart] = useState<string | null>(null);
  const [duration, setDuration] = useState(defaultDuration);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [noEarlier, setNoEarlier] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const now = lastSyncedAt ? Date.parse(lastSyncedAt) : openedAt;
  const live = liveWindow(livePoints, now);
  const { from, to } = history ?? live;
  const points = history?.points ?? livePoints;
  const temperatures = points.map(row => row.temperature_c).filter(value => value !== null);
  const busy = pending || (loading && !history);

  function showLive() {
    request.current?.abort();
    setHistory(null);
    setDraftStart(null);
    setDuration(defaultDuration);
    setError('');
    setNoEarlier(false);
    setPending(false);
  }

  async function showHistory(range: TimeWindow, findPrevious = false) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setPending(true);
    setError('');
    setNoEarlier(false);
    try {
      let { from, to } = range;
      if (findPrevious) {
        // Skip periods without transmissions, including devices offline for over 24 hours.
        const previous = await api.getTelemetry(device.id, 2, signal, {
          from: new Date(0).toISOString(),
          to: new Date(to).toISOString(),
        });
        if (signal.aborted) return;
        const sample = previous.items.find(row => Date.parse(row.received_at) < to);
        if (!sample) {
          setNoEarlier(true);
          return;
        }
        to = Date.parse(sample.received_at) + 1;
        from = to - duration;
      }
      const rows = await getTelemetryWindow(api, device.id, from, to, signal);
      if (signal.aborted) return;
      setHistory({ from, to, points: rows });
      setDraftStart(null);
    } catch (failure) {
      if (!signal.aborted) setError(failure instanceof Error ? failure.message : 'Không tải được nhật ký nhiệt độ.');
    } finally {
      if (!signal.aborted) setPending(false);
    }
  }

  function openWindow(start: number) {
    const time = Date.now();
    if (!Number.isFinite(start) || start > time) {
      setError('Chọn thời điểm hợp lệ đến hiện tại.');
      return;
    }
    void showHistory({ from: start, to: Math.min(start + duration, time + 1) });
  }

  function move(fraction: number) {
    const step = Math.abs(fraction) === 1 ? duration : Math.min(to - from, duration);
    const start = from + Math.round(fraction * step);
    if (fraction > 0 && (start >= Date.now() || (livePoints.length && start >= live.from))) {
      showLive();
      return;
    }
    openWindow(start);
  }

  return (
    <section className="temperature-history" aria-label="Lịch sử nhiệt độ" aria-busy={busy}>
      <div className="temperature-toolbar">
        <h3>Biểu đồ nhiệt độ ({device.device_code})</h3>
        <div className="admin-actions">
          <button className="admin-secondary" type="button" disabled={busy || noEarlier} onClick={() => move(-1)}>
            <ChevronLeft size={15} /> Cũ hơn
          </button>
          <button className="admin-secondary" type="button" disabled={busy || !history} onClick={() => move(1)}>
            Mới hơn <ChevronRight size={15} />
          </button>
          <button
            type="button"
            className={history || pending ? 'admin-secondary' : 'admin-primary'}
            aria-pressed={!history && !pending}
            onClick={showLive}
          >
            <Radio size={15} /> Mới nhất
          </button>
        </div>
      </div>
      <form className="temperature-filter" onSubmit={event => {
        event.preventDefault();
        openWindow(Date.parse(`${draftStart ?? localMinute(from)}+07:00`));
      }}>
        <label>
          Xem từ (giờ Việt Nam)
          <input
            type="datetime-local"
            required
            max={localMinute(now)}
            onFocus={event => { event.currentTarget.max = localMinute(Date.now()); }}
            value={draftStart ?? localMinute(from)}
            onChange={event => setDraftStart(event.target.value)}
          />
        </label>
        <select aria-label="Khoảng thời gian" value={duration} onChange={event => setDuration(Number(event.target.value))}>
          <option value={10 * minute}>10 phút</option>
          <option value={30 * minute}>30 phút</option>
          <option value={60 * minute}>1 giờ</option>
        </select>
        <button className="admin-secondary" type="submit" disabled={busy}>Xem log</button>
      </form>
      {error && <p role="alert" className="auth-error">{error}</p>}
      <div className="temperature-summary" aria-live="polite">
        <strong>{history ? 'Lịch sử' : 'Mới nhất'}</strong>
        {busy ? 'Đang tải mẫu đo…' : (
          <>
            <span>{formatDateTimeVi(new Date(from).toISOString())} – {formatDateTimeVi(new Date(to).toISOString())}</span>
            <span>{numberVi(points.length)} mẫu</span>
            {temperatures.length > 0 && (
              <span>Thấp nhất {temperatureVi(Math.min(...temperatures))} · Cao nhất {temperatureVi(Math.max(...temperatures))}</span>
            )}
          </>
        )}
      </div>
      {temperatures.length > 0 ? (
        <>
          <TemperaturePlot
            key={history ? `${from}-${to}` : 'live'}
            points={points}
            from={from}
            to={to}
            live={!history}
            onPan={move}
          />
          <p className="admin-muted">Kéo ngang để xem khoảng khác. Chạm hoặc rê chuột để xem từng mẫu theo giờ máy chủ nhận.</p>
        </>
      ) : (
        <div className="temperature-empty">
          {!busy && (
            <>
              <p>{history ? 'Khoảng này chưa có mẫu nhiệt độ hợp lệ.' : 'Chưa có mẫu nhiệt độ hợp lệ trong 24 giờ qua.'}</p>
              {noEarlier ? <p>Không tìm thấy mẫu cũ hơn.</p> : (
                <button
                  type="button"
                  className="admin-secondary"
                  onClick={() => void showHistory({ from: 0, to: !history && !points.length ? Date.now() : from }, true)}
                >
                  Tìm mẫu cũ hơn
                </button>
              )}
            </>
          )}
        </div>
      )}
      {points.length > 0 && (
        <>
          <h3>Nhật ký mẫu đo ({device.device_code})</h3>
          <TelemetryLog key={history ? from : 'live'} points={points} />
        </>
      )}
    </section>
  );
}

const TelemetryLog = memo(function TelemetryLog({ points }: { points: LiveTelemetryPoint[] }) {
  return (
    <div className="temperature-log" tabIndex={0} role="region" aria-label="Nhật ký mẫu đo">
      <table>
        <thead>
          <tr>
            <th>Nhiệt độ</th>
            <th>Server nhận</th>
            <th>Đo tại ESP32</th>
            <th>STT gói (#Seq)</th>
            <th>Relay</th>
            <th>Chế độ</th>
            <th>Cửa / Siêu âm</th>
            <th>Trạng thái dải</th>
          </tr>
        </thead>
        <tbody>
          {points.map(row => (
            <tr key={row.id}>
              <td>{temperatureVi(row.temperature_c ?? undefined)}</td>
              <td>{formatDateTimeVi(row.received_at)}</td>
              <td>{formatDateTimeVi(row.measured_at_device)}</td>
              <td>{row.sequence_no !== null ? `#${numberVi(row.sequence_no)}` : '—'}</td>
              <td>{row.relay_state ? row.relay_state.toUpperCase() : '—'}</td>
              <td>{row.control_mode ? row.control_mode.toUpperCase() : '—'}</td>
              <td>
                {row.door_open === true ? (
                  <Badge
                    label={
                      row.door_distance_cm != null
                        ? `Mở (${formatDistanceCmVi(row.door_distance_cm)})`
                        : 'Đang mở'
                    }
                    variant="orange"
                  />
                ) : row.door_open === false ? (
                  <Badge
                    label={
                      row.door_distance_cm != null
                        ? `Đóng (${formatDistanceCmVi(row.door_distance_cm)})`
                        : 'Đã đóng'
                    }
                    variant="green"
                  />
                ) : row.door_sensor_status && row.door_sensor_status !== 'ok' ? (
                  <Badge
                    label={formatDoorSensorStatusLabel(row.door_sensor_status)}
                    variant="red"
                  />
                ) : (
                  <span className="admin-muted">—</span>
                )}
              </td>
              <td>
                <Badge
                  label={row.out_of_range ? 'Ngoài dải chuẩn' : 'Trong ngưỡng'}
                  variant={row.out_of_range ? 'orange' : 'green'}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
