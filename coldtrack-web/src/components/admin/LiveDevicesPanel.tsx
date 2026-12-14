import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Cpu,
  DoorOpen,
  Navigation,
  Pause,
  Play,
  Power,
  Radio,
  RefreshCw,
  Thermometer,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Badge } from '../common/Badge';
import { StatCard } from '../common/StatCard';
import { Panel, StatePanel } from './AdminUI';
import { RealtimeDeviceMap } from '../map/RealtimeDeviceMap';
import { nextSimulatedPoint, type SimulatedGpsPoint } from '../../utils/gpsSimulator';
import { devicesApi, pickPreferredDevice, resolveEffectiveConnectionState } from '../../services/devicesApi';
import type {
  DevicesApiClient,
  LiveDeviceLatestState,
  LiveDeviceSummary,
  LiveTelemetryPoint,
} from '../../services/devicesApi';
import { numberVi, temperatureVi } from '../../services/adminTypes';
import { formatVnTruckPlate } from '../../services/vehiclePlate';

const POLL_INTERVAL_MS = 10000;

function formatDateTimeVi(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

function formatTimeOnlyVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

function formatDoorSensorStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case 'ok':
      return 'Hoạt động tốt';
    case 'no_echo_or_disconnected':
      return 'Mất tín hiệu / chưa gắn';
    case 'out_of_range':
      return 'Ngoài phạm vi đo';
    case 'non_finite':
      return 'Lỗi đọc dữ liệu';
    case 'not_sampled':
      return 'Chưa lấy mẫu';
    default:
      return 'Chưa có dữ liệu';
  }
}

function formatDistanceCmVi(distanceCm: number | null | undefined): string {
  if (distanceCm === null || distanceCm === undefined || !Number.isFinite(distanceCm)) return '—';
  return `${numberVi(distanceCm, 1)} cm`;
}

function LiveTemperatureChart({ points }: { points: LiveTelemetryPoint[] }) {
  const valid = useMemo(
    () =>
      [...points]
        .filter((item): item is LiveTelemetryPoint & { temperature_c: number } => item.temperature_c !== null)
        .reverse(),
    [points],
  );

  if (!valid.length) {
    return <StatePanel type="empty" message="Thiết bị chưa có mẫu nhiệt độ hợp lệ trong 24 giờ qua." />;
  }

  const values = valid.map(item => item.temperature_c);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = Math.max(1, (rawMax - rawMin) * 0.15);
  const low = Math.floor((rawMin - pad) * 10) / 10;
  const high = Math.ceil((rawMax + pad) * 10) / 10;
  const span = Math.max(0.5, high - low);

  const left = 54;
  const right = 620;
  const top = 18;
  const bottom = 162;
  const width = right - left;
  const height = bottom - top;

  const xAt = (index: number) =>
    valid.length === 1 ? left + width / 2 : left + (index / (valid.length - 1)) * width;
  const yAt = (temp: number) => bottom - ((temp - low) / span) * height;

  const linePoints = valid.map((item, index) => `${xAt(index).toFixed(1)},${yAt(item.temperature_c).toFixed(1)}`).join(' ');
  const areaPoints = `${xAt(0).toFixed(1)},${bottom} ${linePoints} ${xAt(valid.length - 1).toFixed(1)},${bottom}`;
  const ticks = [low, low + span / 2, high];
  const labelStep = Math.max(1, Math.ceil(valid.length / 5));

  return (
    <div className="admin-chart">
      <svg
        viewBox="0 0 640 192"
        role="img"
        aria-label={`Biểu đồ nhiệt độ trực tiếp từ thiết bị, dao động từ ${temperatureVi(rawMin)} đến ${temperatureVi(rawMax)}`}
      >
        <defs>
          <linearGradient id="live-temp-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map(tick => (
          <g key={tick}>
            <line x1={left} x2={right} y1={yAt(tick)} y2={yAt(tick)} stroke="#e2e8f0" strokeDasharray="4 4" />
            <text x="4" y={yAt(tick) + 4} fontSize="11" fill="#64748b">
              {numberVi(tick, 1)}°C
            </text>
          </g>
        ))}
        {valid.length > 1 && <polygon points={areaPoints} fill="url(#live-temp-fill)" />}
        {valid.length > 1 && (
          <polyline points={linePoints} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
        )}
        {valid.map((item, index) => {
          const isLatest = index === valid.length - 1;
          const cx = xAt(index);
          const cy = yAt(item.temperature_c);
          return (
            <circle
              key={item.id || `${index}-${item.received_at}`}
              cx={cx}
              cy={cy}
              r={isLatest ? 5 : 3}
              fill={isLatest ? '#1d4ed8' : '#60a5fa'}
              stroke="white"
              strokeWidth="1.5"
            >
              <title>
                {`#${item.sequence_no ?? '—'} · ${temperatureVi(item.temperature_c)} · ${formatDateTimeVi(item.measured_at_device ?? item.received_at)}`}
              </title>
            </circle>
          );
        })}
        {valid.map((item, index) =>
          index % labelStep === 0 || index === valid.length - 1 ? (
            <text
              key={`lbl-${item.id || index}`}
              x={xAt(index)}
              y="182"
              fontSize="10"
              textAnchor={index === 0 ? 'start' : index === valid.length - 1 ? 'end' : 'middle'}
              fill="#64748b"
            >
              {formatTimeOnlyVi(item.measured_at_device ?? item.received_at)}
            </text>
          ) : null,
        )}
      </svg>
      <p className="admin-muted">
        Đang hiển thị {numberVi(valid.length)} mẫu đo thật gần nhất (từ trái sang phải: cũ → mới). Di chuột vào từng điểm để xem chi tiết.
      </p>
    </div>
  );
}

export function LiveDevicesPanel({
  api = devicesApi,
  pollIntervalMs = POLL_INTERVAL_MS,
  commandPollIntervalMs = 1000,
}: {
  api?: DevicesApiClient;
  pollIntervalMs?: number;
  commandPollIntervalMs?: number;
}) {
  const [sessionReady, setSessionReady] = useState<boolean | null>(null);
  const [devices, setDevices] = useState<LiveDeviceSummary[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [latest, setLatest] = useState<LiveDeviceLatestState | null>(null);
  const [telemetry, setTelemetry] = useState<LiveTelemetryPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [simulatingGps, setSimulatingGps] = useState(false);
  const [simTrail, setSimTrail] = useState<SimulatedGpsPoint[]>([]);
  const [commandBusy, setCommandBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<'on' | 'off' | 'auto' | null>(null);
  const [commandFeedback, setCommandFeedback] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [targetMinInput, setTargetMinInput] = useState('');
  const [targetMaxInput, setTargetMaxInput] = useState('');
  const [tempDirty, setTempDirty] = useState(false);
  const [tempBusy, setTempBusy] = useState(false);
  const [tempFeedback, setTempFeedback] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(null);
  const simStepRef = useRef(0);
  const selectedRef = useRef('');
  const commandAbortRef = useRef<AbortController | null>(null);
  const tempAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);

  const loadSnapshot = useCallback(
    async (explicitDeviceId?: string, signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const list = await api.listDevices(signal);
        if (signal?.aborted) return;
        setDevices(list);
        const currentId = explicitDeviceId ?? selectedRef.current;
        const chosen =
          list.find(item => item.id === currentId) ??
          pickPreferredDevice(list);

        if (!chosen) {
          setSelectedId('');
          setLatest(null);
          setTelemetry([]);
          setLastSyncedAt(new Date().toISOString());
          return;
        }

        if (chosen.id !== selectedRef.current) {
          selectedRef.current = chosen.id;
          setSelectedId(chosen.id);
        }

        const [stateResult, telemetryResult] = await Promise.all([
          api.getLatestState(chosen.id, signal),
          api.getTelemetry(chosen.id, 60, signal),
        ]);
        if (signal?.aborted) return;
        setLatest(stateResult);
        setTelemetry(telemetryResult.items);
        setLastSyncedAt(new Date().toISOString());
      } catch (failure) {
        if (signal?.aborted) return;
        setError(failure instanceof Error ? failure.message : 'Không thể tải dữ liệu trực tiếp từ API.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [api],
  );

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    void api.hasSession().then(has => {
      if (!active) return;
      setSessionReady(has);
      if (has) void loadSnapshot(undefined, controller.signal);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, loadSnapshot]);

  useEffect(() => {
    if (!sessionReady || !autoRefresh || pollIntervalMs <= 0) return;
    const timer = window.setInterval(() => {
      void loadSnapshot();
    }, pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [sessionReady, autoRefresh, pollIntervalMs, loadSnapshot]);

  useEffect(() => {
    if (!simulatingGps) return;
    const pushStep = () => {
      const point = nextSimulatedPoint(simStepRef.current++);
      setSimTrail(prev => [...prev.slice(-59), point]);
    };
    if (simTrail.length === 0) pushStep();
    const timer = window.setInterval(pushStep, 10000);
    return () => window.clearInterval(timer);
  }, [simulatingGps, simTrail.length]);

  useEffect(() => {
    if (tempDirty) return;
    if (latest?.target_min != null && latest?.target_max != null) {
      setTargetMinInput(String(latest.target_min));
      setTargetMaxInput(String(latest.target_max));
    } else if (selectedId && targetMinInput === '' && targetMaxInput === '') {
      setTargetMinInput('-22');
      setTargetMaxInput('-18');
    }
  }, [latest?.target_min, latest?.target_max, selectedId, tempDirty, targetMinInput, targetMaxInput]);

  useEffect(() => {
    return () => {
      commandAbortRef.current?.abort();
      tempAbortRef.current?.abort();
    };
  }, []);

  const handleSelectDevice = (nextId: string) => {
    commandAbortRef.current?.abort();
    tempAbortRef.current?.abort();
    setCommandFeedback(null);
    setTempFeedback(null);
    setTempDirty(false);
    setTargetMinInput('');
    setTargetMaxInput('');
    setSelectedId(nextId);
    selectedRef.current = nextId;
    void loadSnapshot(nextId);
  };

  const handleRelayCommand = async (action: 'on' | 'off' | 'auto') => {
    if (!selectedDevice) return;
    commandAbortRef.current?.abort();
    const controller = new AbortController();
    commandAbortRef.current = controller;

    setCommandBusy(true);
    setPendingAction(action);
    setCommandFeedback({
      tone: 'info',
      text:
        action === 'on'
          ? 'Đang gửi lệnh bật thủ công (ON) xuống thiết bị...'
          : action === 'off'
            ? 'Đang gửi lệnh tắt thủ công (OFF) xuống thiết bị...'
            : 'Đang gửi lệnh chuyển về chế độ Tự động (Auto)...',
    });

    try {
      const created = await api.sendRelayCommand(
        selectedDevice.id,
        action === 'auto' ? { mode: 'auto' } : { mode: 'manual', state: action },
        controller.signal,
      );

      const deadline = Date.now() + 35000;
      let status = await api.getCommandStatus(created.command_id, controller.signal);
      while ((status.status === 'queued' || status.status === 'sent') && Date.now() < deadline) {
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => {
            controller.signal.removeEventListener('abort', onAbort);
            resolve();
          }, Math.max(0, commandPollIntervalMs));
          const onAbort = () => {
            window.clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          };
          controller.signal.addEventListener('abort', onAbort, { once: true });
        });
        status = await api.getCommandStatus(created.command_id, controller.signal);
      }

      if (controller.signal.aborted) return;

      if (status.status === 'acked_applied') {
        await loadSnapshot(selectedDevice.id, controller.signal);
        setCommandFeedback({
          tone: 'success',
          text:
            action === 'on'
              ? 'Thiết bị đã bật relay thủ công (ON) — ưu tiên cao hơn điều kiện nhiệt độ.'
              : action === 'off'
                ? 'Thiết bị đã tắt relay thủ công (OFF) — ưu tiên cao hơn điều kiện nhiệt độ.'
                : 'Thiết bị đã chuyển về chế độ Tự động theo nhiệt độ.',
        });
      } else if (status.status === 'acked_rejected') {
        const ack = status.acks[0];
        const reason = ack?.reason ?? 'rejected';
        const message =
          reason === 'min_switch_interval'
            ? `Thiết bị đang trong thời gian bảo vệ relay, vui lòng thử lại sau ${ack?.retry_after_seconds ?? 45} giây.`
            : reason === 'time_unknown'
              ? 'Thiết bị chưa đồng bộ giờ NTP nên từ chối lệnh.'
              : reason === 'expired'
                ? 'Lệnh hết hạn trước khi thiết bị tiếp nhận.'
                : `Thiết bị từ chối lệnh (${reason}).`;
        setCommandFeedback({ tone: 'error', text: message });
      } else if (status.status === 'timed_out') {
        setCommandFeedback({
          tone: 'error',
          text: 'Thiết bị không phản hồi trong 30 giây (hết hạn lệnh). Kiểm tra kết nối MQTT của thiết bị.',
        });
      } else {
        setCommandFeedback({
          tone: 'error',
          text: 'Gửi lệnh tới thiết bị thất bại. Vui lòng thử lại.',
        });
      }
    } catch (failure) {
      if (failure instanceof DOMException && failure.name === 'AbortError') return;
      setCommandFeedback({
        tone: 'error',
        text: failure instanceof Error ? failure.message : 'Không thể gửi lệnh điều khiển relay.',
      });
    } finally {
      if (commandAbortRef.current === controller) {
        setCommandBusy(false);
        setPendingAction(null);
      }
    }
  };

  const handleTemperatureConfigSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedDevice || !api.sendTemperatureConfig) return;

    const minVal = targetMinInput.trim() ? Number(targetMinInput.trim()) : NaN;
    const maxVal = targetMaxInput.trim() ? Number(targetMaxInput.trim()) : NaN;
    if (
      !Number.isFinite(minVal) ||
      !Number.isFinite(maxVal) ||
      minVal < -40 ||
      maxVal > 60 ||
      maxVal - minVal < 2 ||
      !Number.isInteger(minVal * 2) ||
      !Number.isInteger(maxVal * 2)
    ) {
      setTempFeedback({
        tone: 'error',
        text: 'Ngưỡng nhiệt phải trong [-40°C, +60°C], Ngưỡng cao hơn Ngưỡng thấp ít nhất 2°C và theo bước 0,5°C.',
      });
      return;
    }

    tempAbortRef.current?.abort();
    const controller = new AbortController();
    tempAbortRef.current = controller;

    setTempBusy(true);
    setTempFeedback({
      tone: 'info',
      text: `Đang gửi ngưỡng nhiệt (${temperatureVi(minVal)} → ${temperatureVi(maxVal)}) xuống ${selectedDevice.device_code}...`,
    });

    try {
      const created = await api.sendTemperatureConfig(
        selectedDevice.id,
        { target_min: minVal, target_max: maxVal },
        controller.signal,
      );

      const deadline = Date.now() + 35000;
      let status = await api.getCommandStatus(created.command_id, controller.signal);
      while ((status.status === 'queued' || status.status === 'sent') && Date.now() < deadline) {
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => {
            controller.signal.removeEventListener('abort', onAbort);
            resolve();
          }, Math.max(0, commandPollIntervalMs));
          const onAbort = () => {
            window.clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          };
          controller.signal.addEventListener('abort', onAbort, { once: true });
        });
        status = await api.getCommandStatus(created.command_id, controller.signal);
      }

      if (controller.signal.aborted) return;

      if (status.status === 'acked_applied') {
        setTempDirty(false);
        await loadSnapshot(selectedDevice.id, controller.signal);
        const modeHint =
          latest?.control_mode === 'manual'
            ? ' Thiết bị đang ở chế độ Thủ công — bấm Tự động (Auto) để relay chạy theo ngưỡng này.'
            : '';
        setTempFeedback({
          tone: 'success',
          text: `Đã áp dụng ngưỡng nhiệt mới (${temperatureVi(minVal)} → ${temperatureVi(maxVal)}, v${created.config_version_no}) xuống ${selectedDevice.device_code}.${modeHint}`,
        });
      } else if (status.status === 'acked_rejected') {
        const ack = status.acks[0];
        const reason = ack?.reason ?? 'rejected';
        const message =
          reason === 'invalid_range'
            ? 'Thiết bị từ chối dải nhiệt không hợp lệ.'
            : reason === 'stale_config_version'
              ? 'Phiên bản cấu hình bị cũ hơn trên thiết bị. Vui lòng thử gửi lại.'
              : reason === 'time_unknown'
                ? 'Thiết bị chưa đồng bộ giờ NTP nên từ chối lệnh.'
                : reason === 'expired'
                  ? 'Lệnh hết hạn trước khi thiết bị tiếp nhận.'
                  : `Thiết bị từ chối lệnh (${reason}).`;
        setTempFeedback({ tone: 'error', text: message });
      } else if (status.status === 'timed_out') {
        setTempFeedback({
          tone: 'error',
          text: 'Thiết bị không phản hồi trong 30 giây (hết hạn lệnh). Kiểm tra kết nối MQTT của thiết bị.',
        });
      } else {
        setTempFeedback({
          tone: 'error',
          text: 'Gửi ngưỡng nhiệt xuống thiết bị thất bại. Vui lòng thử lại.',
        });
      }
    } catch (failure) {
      if (failure instanceof DOMException && failure.name === 'AbortError') return;
      setTempFeedback({
        tone: 'error',
        text: failure instanceof Error ? failure.message : 'Không thể gửi ngưỡng nhiệt xuống thiết bị.',
      });
    } finally {
      if (tempAbortRef.current === controller) {
        setTempBusy(false);
      }
    }
  };

  const selectedDevice = devices.find(item => item.id === selectedId) ?? null;
  const temps = telemetry
    .map(item => item.temperature_c)
    .filter((value): value is number => value !== null);
  const minTemp = temps.length ? Math.min(...temps) : null;
  const maxTemp = temps.length ? Math.max(...temps) : null;

  // Hide gracefully when rendering in mock/unauthenticated test harness without a Supabase session.
  if (!sessionReady) return null;

  const effectiveConnectionState = resolveEffectiveConnectionState({
    connectionState: latest?.connection_state ?? selectedDevice?.connection_state ?? null,
    lastReceivedAt: latest?.last_received_at ?? selectedDevice?.last_received_at ?? null,
    updatedAt: latest?.updated_at,
    isSimulated: selectedDevice?.is_simulated ?? false,
  });
  const isOnline = effectiveConnectionState === 'online';
  const connectionLabel =
    effectiveConnectionState === 'online'
      ? 'Trực tuyến'
      : effectiveConnectionState === 'offline'
        ? 'Ngoại tuyến'
        : 'Chưa kết nối';
  const lastPacketAt = latest?.last_received_at ?? selectedDevice?.last_received_at ?? null;
  const lastSampleAt = latest?.last_fresh_sample_at ?? latest?.last_received_at ?? null;
  const hasCachedSnapshot =
    !isOnline && Boolean(lastPacketAt || lastSampleAt || (latest && latest.temperature_c !== null));
  const relayLabel =
    latest?.relay_state === 'on'
      ? 'Đang bật (ON)'
      : latest?.relay_state === 'off'
        ? 'Đang tắt (OFF)'
        : '—';
  const doorSensorStatus = latest?.door_sensor_status ?? null;
  const doorSensorOk = doorSensorStatus === 'ok';
  const doorSensorError = doorSensorStatus !== null && doorSensorStatus !== 'ok';
  const doorStateLabel =
    latest?.door_open === true
      ? 'Đang mở'
      : latest?.door_open === false
        ? 'Đã đóng'
        : doorSensorError
          ? 'Lỗi cảm biến'
          : 'Chưa rõ';
  const doorOpenCount = latest?.door_open_count ?? 0;
  const doorCloseCount = latest?.door_close_count ?? 0;
  const doorThresholdCm = latest?.door_threshold_cm ?? 15;

  return (
    <div style={{ marginBottom: 24 }}>
      <Panel
        title="Giám sát thiết bị IoT trực tiếp (dữ liệu thật từ API)"
        actions={
          <div className="admin-actions">
            {devices.length > 0 && (
              <label className="admin-filter">
                <span className="sr-only">Chọn thiết bị IoT</span>
                <select
                  aria-label="Chọn thiết bị IoT"
                  value={selectedId}
                  style={{ maxWidth: 260 }}
                  onChange={event => handleSelectDevice(event.target.value)}
                >
                  {devices.map(device => (
                    <option key={device.id} value={device.id}>
                      {device.device_code}
                      {device.vehicle ? ` · ${formatVnTruckPlate(device.vehicle.plate, device.device_code)}` : ''}
                      {device.is_simulated ? ' (Mô phỏng)' : ' (Phần cứng thật)'}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              className="admin-secondary"
              title="Tự động gọi lại API máy chủ mỗi 10 giây để kiểm tra dữ liệu mới từ thiết bị thật (không phải giả lập)"
              onClick={() => setAutoRefresh(prev => !prev)}
            >
              {autoRefresh ? <Pause size={14} /> : <Play size={14} />}
              {autoRefresh ? 'Tạm dừng tự tải lại API' : 'Bật tự tải lại API (10s)'}
            </button>
            <button
              type="button"
              className="admin-secondary"
              title="Chỉ mô phỏng vị trí xe trên bản đồ demo ở trình duyệt, không ảnh hưởng dữ liệu cảm biến thật"
              style={
                simulatingGps
                  ? { background: '#fffbeb', borderColor: '#d97706', color: '#b45309', fontWeight: 600 }
                  : undefined
              }
              onClick={() => setSimulatingGps(prev => !prev)}
            >
              <Navigation size={14} />
              {simulatingGps ? 'Dừng giả lập GPS bản đồ' : 'Giả lập GPS bản đồ (Demo)'}
            </button>
            <button
              type="button"
              className="admin-secondary"
              disabled={loading}
              onClick={() => void loadSnapshot()}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Làm mới
            </button>
          </div>
        }
      >
        {error ? (
          <StatePanel type="error" message={error} retry={() => void loadSnapshot()} />
        ) : !selectedDevice && loading ? (
          <StatePanel type="loading" message="Đang tải dữ liệu thiết bị từ máy chủ API…" />
        ) : !selectedDevice ? (
          <StatePanel type="empty" message="Chưa có thiết bị IoT nào trong hệ thống." />
        ) : (
          <div className="admin-stack">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <strong style={{ fontSize: 16, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Cpu size={17} color="#2563eb" />
                  {selectedDevice.device_code}
                </strong>
                <Badge label={connectionLabel} variant={isOnline ? 'green' : 'gray'} />
                <Badge
                  label={selectedDevice.is_simulated ? 'Thiết bị mô phỏng' : 'Phần cứng ESP32'}
                  variant={selectedDevice.is_simulated ? 'gray' : 'blue'}
                  dot={false}
                />
                {selectedDevice.vehicle && (
                  <span className="admin-muted">Xe gắn thiết bị: <strong>{formatVnTruckPlate(selectedDevice.vehicle.plate, selectedDevice.device_code)}</strong></span>
                )}
              </div>
              <span className="admin-muted">
                Kiểm tra API lúc: {formatDateTimeVi(lastSyncedAt)}
                {autoRefresh ? ' · Tự tải lại API mỗi 10 giây' : ' · Đang tạm dừng tự tải lại'}
              </span>
            </div>

            {hasCachedSnapshot && (
              <div
                role="status"
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 500,
                  background: '#fffbeb',
                  color: '#92400e',
                  border: '1px solid #fde68a',
                }}
              >
                Thiết bị đang ngoại tuyến (gói gần nhất: {formatDateTimeVi(lastPacketAt ?? lastSampleAt)}). Các chỉ số
                bên dưới là dữ liệu lưu gần nhất trong cơ sở dữ liệu, không phải tín hiệu đang phát trực tiếp.
              </div>
            )}

            <div className="admin-stats" style={{ marginBottom: 0 }}>
              <StatCard
                highlight={isOnline}
                title={`Nhiệt độ ${selectedDevice.device_code}`}
                value={temperatureVi(latest?.temperature_c ?? undefined)}
                subtitle={
                  isOnline
                    ? `Mẫu đo mới nhất: ${formatDateTimeVi(lastSampleAt)}`
                    : lastSampleAt
                      ? `Lần đo cuối (đã ngắt): ${formatDateTimeVi(lastSampleAt)}`
                      : 'Chưa có mẫu đo'
                }
                icon={<Thermometer size={18} />}
                iconBgColor={isOnline ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}
              />
              <StatCard
                title="Kết nối MQTT"
                value={connectionLabel}
                subtitle={
                  lastPacketAt
                    ? `Gói gần nhất: ${formatDateTimeVi(lastPacketAt)}`
                    : 'Chưa từng nhận gói tin'
                }
                icon={isOnline ? <Wifi size={18} /> : <WifiOff size={18} />}
                iconBgColor={isOnline ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'}
              />
              <StatCard
                title="Relay / Sò lạnh"
                value={relayLabel}
                subtitle={`${
                  latest?.control_mode === 'manual'
                    ? 'Thủ công (ghi đè tự động)'
                    : latest?.control_mode === 'auto'
                      ? 'Tự động theo nhiệt độ'
                      : 'Chưa báo chế độ'
                }${!isOnline && latest?.relay_state !== null ? ' · Lưu gần nhất' : ''}`}
                icon={<Power size={18} />}
                iconBgColor={
                  isOnline && latest?.relay_state === 'on' ? 'bg-sky-50 text-sky-600' : 'bg-slate-100 text-slate-600'
                }
              />
              <StatCard
                title="Số mẫu gần đây (24h)"
                value={numberVi(telemetry.length)}
                subtitle={
                  minTemp !== null && maxTemp !== null
                    ? `Min ${temperatureVi(minTemp)} · Max ${temperatureVi(maxTemp)}`
                    : 'Đang chờ mẫu nhiệt độ'
                }
                icon={<Activity size={18} />}
                iconBgColor="bg-indigo-50 text-indigo-600"
              />
            </div>

            <div className="admin-stats three" style={{ marginBottom: 0 }}>
              <StatCard
                title="Cửa thùng (Siêu âm)"
                value={doorStateLabel}
                subtitle={
                  latest?.door_distance_cm != null
                    ? `Khoảng cách: ${formatDistanceCmVi(latest.door_distance_cm)} (ngưỡng > ${numberVi(doorThresholdCm, 0)} cm)`
                    : doorSensorError
                      ? `Siêu âm: ${formatDoorSensorStatusLabel(doorSensorStatus)}`
                      : 'Chưa nhận tín hiệu cửa thùng'
                }
                icon={<DoorOpen size={18} />}
                iconBgColor={
                  latest?.door_open === true
                    ? 'bg-amber-50 text-amber-600'
                    : latest?.door_open === false
                      ? 'bg-emerald-50 text-emerald-600'
                      : doorSensorError
                        ? 'bg-rose-50 text-rose-600'
                        : 'bg-slate-100 text-slate-600'
                }
              />
              <StatCard
                title="Đóng / mở cửa (24h)"
                value={`Mở ${numberVi(doorOpenCount)} · Đóng ${numberVi(doorCloseCount)}`}
                subtitle="Số lần chuyển trạng thái trong 24 giờ qua"
                icon={<ArrowLeftRight size={18} />}
                iconBgColor="bg-violet-50 text-violet-600"
              />
              <StatCard
                title="Cảm biến siêu âm"
                value={formatDoorSensorStatusLabel(doorSensorStatus)}
                subtitle={
                  doorSensorOk
                    ? latest?.door_distance_cm != null
                      ? `Đo được ${formatDistanceCmVi(latest.door_distance_cm)} · Ngưỡng mở > ${numberVi(doorThresholdCm, 0)} cm`
                      : 'Cảm biến HC-SR04 phản hồi bình thường'
                    : doorSensorError
                      ? 'Kiểm tra dây TRIG/ECHO của cảm biến siêu âm HC-SR04'
                      : 'Chưa nhận trạng thái cảm biến siêu âm'
                }
                icon={<Radio size={18} />}
                iconBgColor={
                  doorSensorOk
                    ? 'bg-emerald-50 text-emerald-600'
                    : doorSensorError
                      ? 'bg-rose-50 text-rose-600'
                      : 'bg-slate-100 text-slate-600'
                }
              />
            </div>

            <div
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 16,
                background: '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13, color: '#0f172a' }}>
                    Điều khiển Relay / Sò lạnh thủ công ({selectedDevice.device_code})
                  </strong>
                  <Badge
                    label={
                      latest?.control_mode === 'manual'
                        ? 'Thủ công (ưu tiên cao hơn nhiệt độ)'
                        : latest?.control_mode === 'auto'
                          ? 'Tự động theo nhiệt độ'
                          : 'Chưa xác định chế độ'
                    }
                    variant={latest?.control_mode === 'manual' ? 'orange' : latest?.control_mode === 'auto' ? 'blue' : 'gray'}
                  />
                </div>
                {latest?.control_mode === 'manual' && (
                  <span className="admin-muted">
                    {latest.manual_expires_at
                      ? `Hết hạn thủ công: ${formatDateTimeVi(latest.manual_expires_at)}`
                      : 'Giữ cho đến khi bấm Tự động (Auto)'}
                  </span>
                )}
              </div>

              <div className="admin-actions">
                <button
                  type="button"
                  className="admin-secondary"
                  aria-pressed={latest?.control_mode === 'manual' && latest?.relay_state === 'on'}
                  disabled={commandBusy || selectedDevice.status !== 'active'}
                  onClick={() => void handleRelayCommand('on')}
                  style={
                    latest?.control_mode === 'manual' && latest?.relay_state === 'on'
                      ? { background: '#eff6ff', borderColor: '#2563eb', color: '#1d4ed8', fontWeight: 600 }
                      : undefined
                  }
                >
                  <Power size={14} />
                  {pendingAction === 'on' ? 'Đang bật (ON)...' : 'Bật thủ công (ON)'}
                </button>
                <button
                  type="button"
                  className="admin-secondary"
                  aria-pressed={latest?.control_mode === 'manual' && latest?.relay_state === 'off'}
                  disabled={commandBusy || selectedDevice.status !== 'active'}
                  onClick={() => void handleRelayCommand('off')}
                  style={
                    latest?.control_mode === 'manual' && latest?.relay_state === 'off'
                      ? { background: '#fef2f2', borderColor: '#dc2626', color: '#dc2626', fontWeight: 600 }
                      : undefined
                  }
                >
                  <Power size={14} />
                  {pendingAction === 'off' ? 'Đang tắt (OFF)...' : 'Tắt thủ công (OFF)'}
                </button>
                <button
                  type="button"
                  className="admin-secondary"
                  aria-pressed={latest?.control_mode === 'auto'}
                  disabled={commandBusy || selectedDevice.status !== 'active'}
                  onClick={() => void handleRelayCommand('auto')}
                  style={
                    latest?.control_mode === 'auto'
                      ? { background: '#ecfdf5', borderColor: '#059669', color: '#047857', fontWeight: 600 }
                      : undefined
                  }
                >
                  <RefreshCw size={14} />
                  {pendingAction === 'auto' ? 'Đang chuyển Auto...' : 'Tự động (Auto)'}
                </button>
              </div>

              <p className="admin-muted" style={{ margin: 0 }}>
                Khi bật/tắt thủ công trên web, trạng thái relay được ưu tiên cao hơn điều kiện nhiệt độ cho tới khi bạn bấm Tự động (Auto).
                {!isOnline ? ' Lưu ý: thiết bị đang ngoại tuyến, lệnh sẽ hết hạn sau 30 giây nếu không kết nối.' : ''}
              </p>

              {commandFeedback && (
                <div
                  role={commandFeedback.tone === 'error' ? 'alert' : 'status'}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 500,
                    background:
                      commandFeedback.tone === 'error'
                        ? '#fef2f2'
                        : commandFeedback.tone === 'success'
                          ? '#ecfdf5'
                          : '#eff6ff',
                    color:
                      commandFeedback.tone === 'error'
                        ? '#b91c1c'
                        : commandFeedback.tone === 'success'
                          ? '#047857'
                          : '#1d4ed8',
                    border:
                      commandFeedback.tone === 'error'
                        ? '1px solid #fecaca'
                        : commandFeedback.tone === 'success'
                          ? '1px solid #a7f3d0'
                          : '1px solid #bfdbfe',
                  }}
                >
                  {commandFeedback.text}
                </div>
              )}
            </div>

            <div
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: 16,
                background: '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13, color: '#0f172a' }}>
                    Điều kiện ngưỡng nhiệt tự động ({selectedDevice.device_code})
                  </strong>
                  {latest?.target_min != null && latest?.target_max != null ? (
                    <Badge
                      label={`Ngưỡng hiện tại: ${temperatureVi(latest.target_min)} → ${temperatureVi(latest.target_max)}${latest.config_version_no ? ` (v${latest.config_version_no})` : ''}`}
                      variant="blue"
                    />
                  ) : (
                    <Badge label="Chưa có ngưỡng từ thiết bị" variant="gray" />
                  )}
                </div>
              </div>

              <p className="admin-muted" style={{ margin: 0 }}>
                Khi ở chế độ Tự động (Auto): nhiệt độ &gt; Ngưỡng cao (Max) → Bật sò lạnh (ON); nhiệt độ &lt; Ngưỡng thấp (Min) → Tắt sò lạnh (OFF).
              </p>

              <div className="admin-actions">
                <button
                  type="button"
                  className="admin-secondary"
                  disabled={tempBusy}
                  onClick={() => {
                    setTargetMinInput('-22');
                    setTargetMaxInput('-18');
                    setTempDirty(true);
                    setTempFeedback(null);
                  }}
                >
                  Đông lạnh (-22°C → -18°C)
                </button>
                <button
                  type="button"
                  className="admin-secondary"
                  disabled={tempBusy}
                  onClick={() => {
                    setTargetMinInput('2');
                    setTargetMaxInput('8');
                    setTempDirty(true);
                    setTempFeedback(null);
                  }}
                >
                  Bảo quản mát (2°C → 8°C)
                </button>
                <button
                  type="button"
                  className="admin-secondary"
                  disabled={tempBusy}
                  onClick={() => {
                    setTargetMinInput('22');
                    setTargetMaxInput('26');
                    setTempDirty(true);
                    setTempFeedback(null);
                  }}
                >
                  Test nhiệt phòng (22°C → 26°C)
                </button>
              </div>

              <form
                onSubmit={event => void handleTemperatureConfigSubmit(event)}
                style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}
              >
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#334155', minWidth: 180 }}>
                  <span>Ngưỡng thấp — Tắt sò lạnh (°C)</span>
                  <input
                    id="device-target-min"
                    type="number"
                    step="0.5"
                    min="-40"
                    max="60"
                    value={targetMinInput}
                    disabled={tempBusy}
                    onChange={event => {
                      setTargetMinInput(event.target.value);
                      setTempDirty(true);
                      setTempFeedback(null);
                    }}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: 13,
                    }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#334155', minWidth: 180 }}>
                  <span>Ngưỡng cao — Bật sò lạnh (°C)</span>
                  <input
                    id="device-target-max"
                    type="number"
                    step="0.5"
                    min="-40"
                    max="60"
                    value={targetMaxInput}
                    disabled={tempBusy}
                    onChange={event => {
                      setTargetMaxInput(event.target.value);
                      setTempDirty(true);
                      setTempFeedback(null);
                    }}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: 13,
                    }}
                  />
                </label>

                <button
                  type="submit"
                  className="admin-secondary"
                  disabled={tempBusy || commandBusy || selectedDevice.status !== 'active' || !api.sendTemperatureConfig}
                  style={{ background: '#eff6ff', borderColor: '#2563eb', color: '#1d4ed8', fontWeight: 600 }}
                >
                  <Thermometer size={14} />
                  {tempBusy ? 'Đang gửi ngưỡng nhiệt...' : 'Áp dụng ngưỡng nhiệt'}
                </button>
              </form>

              {tempFeedback && (
                <div
                  role={tempFeedback.tone === 'error' ? 'alert' : 'status'}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 500,
                    background:
                      tempFeedback.tone === 'error'
                        ? '#fef2f2'
                        : tempFeedback.tone === 'success'
                          ? '#ecfdf5'
                          : '#eff6ff',
                    color:
                      tempFeedback.tone === 'error'
                        ? '#b91c1c'
                        : tempFeedback.tone === 'success'
                          ? '#047857'
                          : '#1d4ed8',
                    border:
                      tempFeedback.tone === 'error'
                        ? '1px solid #fecaca'
                        : tempFeedback.tone === 'success'
                          ? '1px solid #a7f3d0'
                          : '1px solid #bfdbfe',
                  }}
                >
                  {tempFeedback.text}
                </div>
              )}
            </div>

            <div>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginBottom: 10 }}>
                Bản đồ vị trí GPS thời gian thực (Leaflet + OpenStreetMap)
              </h3>
              <RealtimeDeviceMap
                deviceCode={selectedDevice.device_code}
                vehiclePlate={selectedDevice.vehicle ? formatVnTruckPlate(selectedDevice.vehicle.plate, selectedDevice.device_code) : undefined}
                lat={simulatingGps && simTrail.length ? simTrail[simTrail.length - 1].lat : (latest?.lat ?? null)}
                lng={simulatingGps && simTrail.length ? simTrail[simTrail.length - 1].lng : (latest?.lng ?? null)}
                gpsFix={simulatingGps && simTrail.length ? true : (latest?.gps_fix ?? false)}
                lastUpdatedAt={
                  simulatingGps && simTrail.length
                    ? simTrail[simTrail.length - 1].recorded_at
                    : (latest?.last_fresh_sample_at ?? latest?.last_received_at)
                }
                temperatureC={
                  simulatingGps && simTrail.length
                    ? simTrail[simTrail.length - 1].temperature_c
                    : latest?.temperature_c
                }
                trail={
                  simulatingGps && simTrail.length
                    ? simTrail.map(p => ({ lat: p.lat, lng: p.lng, time: p.recorded_at, temperature: p.temperature_c }))
                    : [...telemetry]
                        .filter(item => item.gps_fix && item.lat !== null && item.lng !== null)
                        .reverse()
                        .map(item => ({
                          lat: item.lat as number,
                          lng: item.lng as number,
                          time: item.measured_at_device ?? item.received_at,
                          temperature: item.temperature_c,
                        }))
                }
              />
            </div>

            <div>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginBottom: 10 }}>
                Biểu đồ nhiệt độ thời gian thực ({selectedDevice.device_code})
              </h3>
              <LiveTemperatureChart points={telemetry} />
            </div>

            {telemetry.length > 0 && (
              <div>
                <h3 style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginBottom: 10 }}>
                  10 mẫu đo mới nhất từ thiết bị ({selectedDevice.device_code})
                </h3>
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '10px 12px' }}>STT gói (#Seq)</th>
                        <th style={{ padding: '10px 12px' }}>Nhiệt độ</th>
                        <th style={{ padding: '10px 12px' }}>Đo tại ESP32</th>
                        <th style={{ padding: '10px 12px' }}>Server nhận</th>
                        <th style={{ padding: '10px 12px' }}>Relay</th>
                        <th style={{ padding: '10px 12px' }}>Chế độ</th>
                        <th style={{ padding: '10px 12px' }}>Cửa / Siêu âm</th>
                        <th style={{ padding: '10px 12px' }}>Trạng thái dải</th>
                      </tr>
                    </thead>
                    <tbody>
                      {telemetry.slice(0, 10).map(row => (
                        <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '9px 12px', fontWeight: 600, color: '#0f172a' }}>
                            {row.sequence_no !== null ? `#${numberVi(row.sequence_no)}` : '—'}
                          </td>
                          <td style={{ padding: '9px 12px', fontWeight: 600, color: '#1d4ed8' }}>
                            {temperatureVi(row.temperature_c ?? undefined)}
                          </td>
                          <td style={{ padding: '9px 12px', color: '#334155' }}>
                            {formatDateTimeVi(row.measured_at_device)}
                          </td>
                          <td style={{ padding: '9px 12px', color: '#64748b' }}>
                            {formatDateTimeVi(row.received_at)}
                          </td>
                          <td style={{ padding: '9px 12px', color: '#334155' }}>
                            {row.relay_state ? row.relay_state.toUpperCase() : '—'}
                          </td>
                          <td style={{ padding: '9px 12px', color: '#334155' }}>
                            {row.control_mode ? row.control_mode.toUpperCase() : '—'}
                          </td>
                          <td style={{ padding: '9px 12px' }}>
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
                          <td style={{ padding: '9px 12px' }}>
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
              </div>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
