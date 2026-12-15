import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Circle,
  MinusCircle,
  PlusCircle,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react';
import {
  commandFailureReasonVi,
  commandStatusVi,
  configStatusVi,
  createTemperatureConfig,
  formatDateTimeVi,
  formatRangeVi,
  formatTempVi,
  getDeviceCommand,
  getDeviceLatestState,
  listTemperatureConfigs,
  validateThresholdRange,
  type MobileDeviceCommandStatus,
  type MobileManagedTripItem,
  type MobileTemperatureConfigVersion,
} from '../../services/mobileApi';
import { MobileThermalBar } from './MobileThermalBar';
import { TemperaturePresets } from '../../components/common/TemperaturePresets';

interface MobileManagerThresholdViewProps {
  trip: MobileManagedTripItem;
  issuerName: string;
  onBack: () => void;
}

export function MobileManagerThresholdView({
  trip,
  issuerName,
  onBack,
}: MobileManagerThresholdViewProps) {
  const initialMin = Math.min(24, Math.max(-25, trip.target_min));
  const initialMax = Math.min(26, Math.max(-23, trip.target_max));
  const validInit = initialMax - initialMin >= 2;

  const [targetMin, setTargetMin] = useState(validInit ? initialMin : -20.0);
  const [targetMax, setTargetMax] = useState(validInit ? initialMax : -18.0);
  const [deviceConfigVersionNo, setDeviceConfigVersionNo] = useState<number | null>(
    trip.device_config_version_no ?? null,
  );
  const [deviceConnState, setDeviceConnState] = useState(trip.connection_state);
  const [history, setHistory] = useState<MobileTemperatureConfigVersion[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [activeCommandId, setActiveCommandId] = useState<string | null>(null);
  const [pendingVersionNo, setPendingVersionNo] = useState<number | null>(null);
  const [commandStatus, setCommandStatus] = useState<MobileDeviceCommandStatus | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 3500);
  }, []);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [list, latest] = await Promise.all([
        listTemperatureConfigs(trip.trip_id),
        getDeviceLatestState(trip.device_id),
      ]);
      setHistory([...list].reverse());
      if (latest.config_version_no !== undefined && latest.config_version_no !== null) {
        setDeviceConfigVersionNo(latest.config_version_no);
      }
      if (latest.connection_state) {
        setDeviceConnState(latest.connection_state);
      }
    } catch {
      // Keep existing state if refresh fails.
    } finally {
      setLoadingHistory(false);
    }
  }, [trip.device_id, trip.trip_id]);

  useEffect(() => {
    void loadHistory();
    return () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
      }
    };
  }, [loadHistory]);

  const nextVersionNo = Math.max(
    deviceConfigVersionNo ?? 0,
    trip.server_config_version_no ?? 0,
    ...history.map(h => h.config_version_no),
  ) + 1;

  const currentActiveConfig = history.find(h => ['approved', 'sent', 'applied'].includes(h.status)) ?? null;
  const serverVer = currentActiveConfig?.config_version_no ?? trip.server_config_version_no ?? null;
  const inSync = serverVer !== null && serverVer === deviceConfigVersionNo;
  const validationError = validateThresholdRange(targetMin, targetMax);

  const stepMin = (delta: number) => {
    const next = Math.round((targetMin + delta) * 2) / 2;
    if (next >= -25.0 && next <= targetMax - 2.0) {
      setTargetMin(next);
    }
  };

  const stepMax = (delta: number) => {
    const next = Math.round((targetMax + delta) * 2) / 2;
    if (next <= 26.0 && next >= targetMin + 2.0) {
      setTargetMax(next);
    }
  };

  const startCommandPolling = (commandId: string, pendingVer: number) => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
    }
    let ticks = 0;
    pollRef.current = window.setInterval(async () => {
      ticks += 1;
      setRemainingSeconds(prev => Math.max(0, prev - 2));
      try {
        const [cmd, latest] = await Promise.all([
          getDeviceCommand(commandId),
          getDeviceLatestState(trip.device_id),
        ]);
        setCommandStatus(cmd);
        if (latest.config_version_no !== undefined && latest.config_version_no !== null) {
          setDeviceConfigVersionNo(latest.config_version_no);
        }
        if (latest.connection_state) {
          setDeviceConnState(latest.connection_state);
        }
        const terminal = ['acked_applied', 'acked_rejected', 'timed_out', 'failed'].includes(
          cmd.status,
        );
        const telemetryMatched = latest.config_version_no === pendingVer;
        if (
          (terminal && telemetryMatched) ||
          ['acked_rejected', 'timed_out', 'failed'].includes(cmd.status) ||
          ticks >= 18
        ) {
          if (pollRef.current !== null) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
          }
          await loadHistory();
        }
      } catch {
        // Ignore transient polling errors.
      }
    }, 2000);
  };

  const submitConfig = async () => {
    setConfirmOpen(false);
    setSubmitting(true);
    try {
      const result = await createTemperatureConfig({
        tripId: trip.trip_id,
        targetMin,
        targetMax,
        tripVersion: trip.version,
      });
      const cmdId = result.command_id ?? '';
      setActiveCommandId(cmdId || null);
      setPendingVersionNo(result.config_version_no);
      setCommandStatus({
        command_id: cmdId,
        status: 'queued',
        acks: [],
      });
      setRemainingSeconds(30);
      if (cmdId) {
        startCommandPolling(cmdId, result.config_version_no);
      }
      await loadHistory();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể ban hành ngưỡng mới.');
    } finally {
      setSubmitting(false);
    }
  };

  const online = deviceConnState === 'online';

  return (
    <>
      <header className="cm-appbar">
        <button
          type="button"
          className="cm-icon-btn"
          aria-label="Quay lại"
          onClick={onBack}
        >
          <ArrowLeft size={19} />
        </button>
        <div className="cm-appbar-title-wrap">
          <h1 className="cm-appbar-title">Ngưỡng nhiệt {trip.trip_code}</h1>
        </div>
        <button
          type="button"
          className="cm-icon-btn"
          aria-label="Làm mới"
          onClick={() => void loadHistory()}
        >
          <RefreshCw size={18} />
        </button>
      </header>

      <main className="cm-content" style={{ paddingBottom: 24 }}>
        <section className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="cm-row-between">
            <strong style={{ fontSize: 15 }}>
              {trip.product_type} • {trip.device_code}
            </strong>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: online ? '#16a34a' : '#64748b',
              }}
            >
              {online ? 'Trực tuyến' : 'Ngoại tuyến'}
            </span>
          </div>
          <div className="cm-kpi-grid">
            <div className="cm-kpi-box" style={{ background: '#e0f2fe', borderColor: '#bae6fd' }}>
              <div className="cm-kpi-label" style={{ color: '#0369a1' }}>
                Phiên bản máy chủ
              </div>
              <div className="cm-kpi-value" style={{ color: '#0369a1', fontSize: 16 }}>
                {serverVer !== null ? `v${serverVer}` : 'Chưa có'}
              </div>
            </div>
            <div
              className="cm-kpi-box"
              style={{
                background: inSync ? '#dcfce7' : '#fef3c7',
                borderColor: inSync ? '#bbf7d0' : '#fde68a',
              }}
            >
              <div className="cm-kpi-label" style={{ color: inSync ? '#15803d' : '#b45309' }}>
                Thiết bị đang chạy
              </div>
              <div
                className="cm-kpi-value"
                style={{ color: inSync ? '#15803d' : '#b45309', fontSize: 16 }}
              >
                {deviceConfigVersionNo !== null ? `v${deviceConfigVersionNo}` : 'Chưa rõ'}
              </div>
            </div>
          </div>
        </section>

        <section className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
              Thiết lập phiên bản mới (v{nextVersionNo})
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Từ -25°C đến 26°C • Bước 0,5°C • Độ rộng tối thiểu 2°C
            </div>
          </div>

          <TemperaturePresets
            key={trip.trip_id}
            product={trip.product_type}
            tripRange={currentActiveConfig ?? trip}
            min={targetMin}
            max={targetMax}
            disabled={submitting}
            onSelect={(min, max) => {
              setTargetMin(min);
              setTargetMax(max);
            }}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, color: '#475569' }}>
              Ngưỡng thấp: <strong>{formatTempVi(targetMin)}</strong>
              <input
                type="range"
                min={-25}
                max={24}
                step={0.5}
                value={targetMin}
                onChange={e => setTargetMin(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ fontSize: 12, color: '#475569' }}>
              Ngưỡng cao: <strong>{formatTempVi(targetMax)}</strong>
              <input
                type="range"
                min={-23}
                max={26}
                step={0.5}
                value={targetMax}
                onChange={e => setTargetMax(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
          </div>

          <div className="cm-kpi-grid">
            <div className="cm-stepper-box">
              <div style={{ fontSize: 11, color: '#64748b' }}>Ngưỡng thấp</div>
              <div className="cm-stepper-controls">
                <button
                  type="button"
                  className="cm-icon-btn-dark"
                  aria-label="Giảm ngưỡng thấp"
                  onClick={() => stepMin(-0.5)}
                >
                  <MinusCircle size={19} />
                </button>
                <strong style={{ fontSize: 14 }}>{formatTempVi(targetMin)}</strong>
                <button
                  type="button"
                  className="cm-icon-btn-dark"
                  aria-label="Tăng ngưỡng thấp"
                  onClick={() => stepMin(0.5)}
                >
                  <PlusCircle size={19} />
                </button>
              </div>
            </div>

            <div className="cm-stepper-box">
              <div style={{ fontSize: 11, color: '#64748b' }}>Ngưỡng cao</div>
              <div className="cm-stepper-controls">
                <button
                  type="button"
                  className="cm-icon-btn-dark"
                  aria-label="Giảm ngưỡng cao"
                  onClick={() => stepMax(-0.5)}
                >
                  <MinusCircle size={19} />
                </button>
                <strong style={{ fontSize: 14 }}>{formatTempVi(targetMax)}</strong>
                <button
                  type="button"
                  className="cm-icon-btn-dark"
                  aria-label="Tăng ngưỡng cao"
                  onClick={() => stepMax(0.5)}
                >
                  <PlusCircle size={19} />
                </button>
              </div>
            </div>
          </div>

          {validationError && (
            <div style={{ fontSize: 12, fontWeight: 600, color: '#dc2626' }}>
              {validationError}
            </div>
          )}

          <MobileThermalBar
            targetMin={targetMin}
            targetMax={targetMax}
            currentTemp={trip.temperature_c}
          />

          <button
            type="button"
            className="cm-btn-primary"
            disabled={submitting || validationError !== null}
            onClick={() => setConfirmOpen(true)}
          >
            <Send size={16} />
            {submitting ? 'Đang gửi...' : `Thiết lập & Xác nhận phiên bản v${nextVersionNo}`}
          </button>
        </section>

        {activeCommandId && commandStatus && (
          <AckStepperCard
            commandStatus={commandStatus}
            pendingVersionNo={pendingVersionNo}
            deviceConfigVersionNo={deviceConfigVersionNo}
            remainingSeconds={remainingSeconds}
          />
        )}

        <section className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
            Lịch sử phiên bản ngưỡng
          </div>
          {loadingHistory ? (
            <div style={{ fontSize: 13, color: '#64748b', padding: 8 }}>Đang tải lịch sử...</div>
          ) : history.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b' }}>
              Chưa có phiên bản ngưỡng nào được ban hành.
            </div>
          ) : (
            history.map(item => (
              <div
                key={item.id}
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: 10,
                }}
              >
                <div className="cm-row-between">
                  <strong style={{ fontSize: 14 }}>Phiên bản v{item.config_version_no}</strong>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color:
                        item.status === 'applied'
                          ? '#16a34a'
                          : item.status === 'failed'
                            ? '#dc2626'
                            : '#64748b',
                    }}
                  >
                    {configStatusVi(item.status)}
                  </span>
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  Dải: {formatRangeVi(item.target_min, item.target_max)}
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Ban hành: {formatDateTimeVi(item.issued_at)}
                </div>
                {item.applied_at && (
                  <div style={{ fontSize: 11, color: '#15803d' }}>
                    Áp dụng: {formatDateTimeVi(item.applied_at)}
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      </main>

      {confirmOpen && (
        <div className="cm-sheet-backdrop" onClick={() => setConfirmOpen(false)}>
          <div className="cm-sheet" onClick={e => e.stopPropagation()}>
            <div className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="cm-row-gap">
                <BadgeCheck size={20} color="#0284c7" />
                <strong style={{ fontSize: 17 }}>
                  Xác nhận ban hành phiên bản v{nextVersionNo}
                </strong>
              </div>
              <ConfirmRow label="Mã lô / Chuyến" value={trip.trip_code} />
              <ConfirmRow label="Thiết bị giám sát" value={trip.device_code} />
              <ConfirmRow label="Dải cũ" value={formatRangeVi(
                currentActiveConfig?.target_min ?? trip.target_min,
                currentActiveConfig?.target_max ?? trip.target_max,
              )} />
              <ConfirmRow
                label={`Dải mới (v${nextVersionNo})`}
                value={formatRangeVi(targetMin, targetMax)}
              />
              <ConfirmRow label="Người ban hành" value={issuerName} />
              <ConfirmRow label="Thời hạn xác nhận ACK" value="30 giây" />
              <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                Phiên bản ngưỡng cũ sẽ chuyển sang trạng thái &ldquo;Đã thay thế&rdquo; và hệ thống
                sẽ gửi lệnh cấu hình mới xuống thiết bị.
              </p>
              <div className="cm-kpi-grid" style={{ marginTop: 4 }}>
                <button
                  type="button"
                  className="cm-btn-outline"
                  onClick={() => setConfirmOpen(false)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="cm-btn-primary"
                  style={{ height: 42 }}
                  onClick={() => void submitConfig()}
                >
                  Xác nhận ban hành
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="cm-toast">{toast}</div>}
    </>
  );
}

function ConfirmRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="cm-row-between" style={{ fontSize: 13 }}>
      <span style={{ color: '#64748b' }}>{label}</span>
      <strong style={{ color: '#0f172a' }}>{value}</strong>
    </div>
  );
}

function AckStepperCard({
  commandStatus,
  pendingVersionNo,
  deviceConfigVersionNo,
  remainingSeconds,
}: {
  commandStatus: MobileDeviceCommandStatus;
  pendingVersionNo: number | null;
  deviceConfigVersionNo: number | null;
  remainingSeconds: number;
}) {
  const st = commandStatus.status;
  const step1 = true;
  const step2 = ['sent', 'acked_applied', 'acked_rejected'].includes(st);
  const step3 = st === 'acked_applied';
  const step4 = pendingVersionNo !== null && deviceConfigVersionNo === pendingVersionNo;
  const failed = ['acked_rejected', 'timed_out', 'failed'].includes(st);

  return (
    <section
      className="cm-card"
      style={{ borderColor: failed ? '#fecaca' : '#bae6fd', display: 'flex', flexDirection: 'column', gap: 8 }}
    >
      <div className="cm-row-between">
        <strong style={{ fontSize: 15 }}>
          Xác nhận từ thiết bị (v{pendingVersionNo ?? ''})
        </strong>
        {!failed && !step4 && remainingSeconds > 0 && (
          <span style={{ fontSize: 12, fontWeight: 700, color: '#0284c7' }}>
            {remainingSeconds}s
          </span>
        )}
      </div>
      <StepRow label="1. Đã duyệt & cấp phiên bản" done={step1} error={false} />
      <StepRow label="2. Đã gửi lệnh xuống thiết bị" done={step2} error={false} />
      <StepRow label="3. Thiết bị xác nhận áp dụng (ACK)" done={step3} error={failed} />
      <StepRow label="4. Telemetry xác thực đang chạy phiên bản mới" done={step4} error={false} />
      {failed && (
        <div style={{ fontSize: 12, fontWeight: 600, color: '#dc2626' }}>
          {commandStatusVi(st)}
          {commandStatus.failure_reason
            ? `: ${commandFailureReasonVi(commandStatus.failure_reason)}`
            : ''}
        </div>
      )}
    </section>
  );
}

function StepRow({ label, done, error }: { label: string; done: boolean; error: boolean }) {
  const color = error ? '#dc2626' : done ? '#16a34a' : '#94a3b8';
  return (
    <div className="cm-row-gap" style={{ fontSize: 13 }}>
      {error ? (
        <XCircle size={17} color={color} />
      ) : done ? (
        <CheckCircle2 size={17} color={color} />
      ) : (
        <Circle size={17} color={color} />
      )}
      <span style={{ color: done || error ? '#0f172a' : '#64748b' }}>{label}</span>
    </div>
  );
}
