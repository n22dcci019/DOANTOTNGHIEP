import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Clock,
  DoorOpen,
  Droplets,
  LogOut,
  PhoneCall,
  Play,
  Radio,
  RefreshCw,
  Snowflake,
  Truck,
} from 'lucide-react';
import {
  acknowledgeAlert,
  departTrip,
  fetchMySummary,
  formatRangeVi,
  formatTempVi,
  formatTimeShortVi,
  thermalBadgeColors,
  trangThaiNhietDo,
  type MobileAlertItem,
  type MobileDriverSummary,
  type MobileDriverTripDetail,
} from '../../services/mobileApi';
import { MobileThermalBar } from './MobileThermalBar';
import { MobileVoiceAssistantPanel } from './MobileVoiceAssistantPanel';

interface MobileDriverViewProps {
  onLogout: () => Promise<void> | void;
}

export function MobileDriverView({ onLogout }: MobileDriverViewProps) {
  const [summary, setSummary] = useState<MobileDriverSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 3500);
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await fetchMySummary<MobileDriverSummary>();
      setSummary(data);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Không thể tải thông tin chuyến.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      void load(true);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  const handleAckAlert = async (alert: MobileAlertItem) => {
    try {
      await acknowledgeAlert({ alertId: alert.id, alertVersion: alert.version });
      showToast('Đã xác nhận tiếp nhận cảnh báo.');
      await load(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xác nhận cảnh báo.');
    }
  };

  const handleDepart = async (trip: MobileDriverTripDetail) => {
    try {
      await departTrip({ tripId: trip.trip_id, tripVersion: trip.version });
      showToast('Đã xác nhận bắt đầu khởi hành.');
      await load(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xác nhận khởi hành.');
    }
  };

  const trip = summary?.active_trip ?? null;
  const me = summary?.me;

  return (
    <>
      <header className="cm-appbar">
        <div className="cm-appbar-title-wrap">
          <h1 className="cm-appbar-title">
            {trip ? `Chuyến ${trip.trip_code}` : 'Chuyến hiện tại'}
          </h1>
          <p className="cm-appbar-subtitle">{me?.full_name ?? 'Tài xế ColdTrack'}</p>
        </div>
        <div className="cm-appbar-actions">
          {summary && (
            <a
              href={`tel:${summary.dispatch_hotline.replace(/\s+/g, '')}`}
              className="cm-icon-btn"
              aria-label="Gọi trực ban"
              title={`Gọi trực ban ${summary.dispatch_hotline}`}
              onClick={() => showToast(`Số trực ban điều phối: ${summary.dispatch_hotline}`)}
            >
              <PhoneCall size={18} />
            </a>
          )}
          <button
            type="button"
            className="cm-icon-btn"
            aria-label="Làm mới"
            title="Làm mới"
            onClick={() => void load()}
          >
            <RefreshCw size={18} />
          </button>
          <button
            type="button"
            className="cm-icon-btn"
            aria-label="Đăng xuất"
            title="Đăng xuất"
            onClick={() => void onLogout()}
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="cm-content" style={{ paddingBottom: 24 }}>
        {loading ? (
          <div className="cm-card" style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
            Đang tải dữ liệu chuyến...
          </div>
        ) : error ? (
          <div className="cm-card" style={{ textAlign: 'center', padding: 24 }}>
            <p style={{ margin: '0 0 12px', color: '#dc2626', fontSize: 14 }}>{error}</p>
            <button type="button" className="cm-btn-primary" onClick={() => void load()}>
              Thử lại
            </button>
          </div>
        ) : (
          <>
            {!trip ? (
              <div className="cm-card" style={{ textAlign: 'center', padding: 24 }}>
                <Truck size={36} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                  Bạn chưa có chuyến đang vận chuyển được phân công.
                </div>
              </div>
            ) : (
              <>
                <DriverHeroCard trip={trip} />
                <DriverSensorGrid trip={trip} />
                {trip.alerts.length > 0 && (
                  <DriverAlertCard alert={trip.alerts[0]} onAck={handleAckAlert} />
                )}
                <DriverShipmentInfoCard trip={trip} onDepart={handleDepart} />
              </>
            )}

            <MobileVoiceAssistantPanel
              scopeLabel={me?.scope_label ?? 'Phạm vi cá nhân • Tài xế'}
              suggestions={summary?.suggestions ?? ['Kiểm tra nhiệt độ', 'Có cảnh báo gì không?']}
              tripId={trip?.trip_id}
              onActionCompleted={() => load(true)}
            />
          </>
        )}
      </main>

      {toast && <div className="cm-toast">{toast}</div>}
    </>
  );
}

function DriverHeroCard({ trip }: { trip: MobileDriverTripDetail }) {
  const temp = trip.temperature_c;
  const thermal =
    temp !== null && temp !== undefined
      ? trangThaiNhietDo(temp, trip.target_min, trip.target_max)
      : null;
  const thermalColors = thermal ? thermalBadgeColors(thermal) : null;
  const isOnline = trip.connection_state === 'online';

  return (
    <section className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="cm-row-between">
        <span className="cm-pill cm-pill-blue">{trip.status_label}</span>
        <span className="cm-row-gap" style={{ fontSize: 12, color: '#475569', fontWeight: 500 }}>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              background: isOnline ? '#16a34a' : '#94a3b8',
              display: 'inline-block',
            }}
          />
          {trip.device_code} • {isOnline ? 'Trực tuyến' : 'Ngoại tuyến'}
        </span>
      </div>

      <div className="cm-row-between">
        <div className="cm-hero-temp">{formatTempVi(temp)}</div>
        {thermal && thermalColors && (
          <span
            className="cm-pill"
            style={{ background: thermalColors.bg, color: thermalColors.color, fontWeight: 700 }}
          >
            {thermal}
          </span>
        )}
      </div>

      <div style={{ fontSize: 13, color: '#475569' }}>
        Ngưỡng đang áp dụng: {formatRangeVi(trip.target_min, trip.target_max)}
        {trip.config_version_no !== null && trip.config_version_no !== undefined
          ? ` • Phiên bản v${trip.config_version_no}`
          : ''}
      </div>

      <MobileThermalBar
        targetMin={trip.target_min}
        targetMax={trip.target_max}
        currentTemp={temp}
      />
    </section>
  );
}

function formatUltrasonicDriverLabel(
  status?: string | null,
  distanceCm?: number | null,
): string {
  if (status === 'ok') {
    if (distanceCm !== null && distanceCm !== undefined && Number.isFinite(distanceCm)) {
      return `Tốt (${distanceCm.toFixed(1).replace('.', ',')} cm)`;
    }
    return 'Hoạt động tốt';
  }
  switch (status) {
    case 'no_echo_or_disconnected':
      return 'Mất tín hiệu';
    case 'out_of_range':
      return 'Ngoài phạm vi';
    case 'non_finite':
      return 'Lỗi dữ liệu';
    case 'not_sampled':
      return 'Chưa lấy mẫu';
    default:
      return 'Chưa có';
  }
}

function DriverSensorGrid({ trip }: { trip: MobileDriverTripDetail }) {
  const doorLabel =
    trip.door_open === true ? 'Đang mở' : trip.door_open === false ? 'Đã đóng' : 'Chưa rõ';
  const doorColor =
    trip.door_open === true ? '#dc2626' : trip.door_open === false ? '#16a34a' : '#0284c7';
  const doorCountLabel = `Mở ${trip.door_open_count ?? 0} · Đóng ${trip.door_close_count ?? 0}`;
  const ultrasonicLabel = formatUltrasonicDriverLabel(trip.door_sensor_status, trip.door_distance_cm);
  const ultrasonicColor =
    trip.door_sensor_status === 'ok'
      ? '#16a34a'
      : trip.door_sensor_status
        ? '#dc2626'
        : '#0284c7';
  const humidityLabel =
    trip.humidity_pct !== null && trip.humidity_pct !== undefined
      ? `${trip.humidity_pct.toFixed(1)}%`
      : 'Chưa có';
  const coolingLabel = trip.control_mode === 'manual_off' ? 'Tắt thủ công' : 'Tự động';
  const updatedLabel = formatTimeShortVi(trip.last_received_at);

  return (
    <section className="cm-sensor-grid">
      <div className="cm-sensor-tile">
        <DoorOpen size={20} color={doorColor} />
        <div>
          <div className="cm-sensor-label">Cửa thùng</div>
          <div className="cm-sensor-value">{doorLabel}</div>
        </div>
      </div>
      <div className="cm-sensor-tile">
        <ArrowLeftRight size={20} color="#7c3aed" />
        <div>
          <div className="cm-sensor-label">Đóng / mở cửa</div>
          <div className="cm-sensor-value">{doorCountLabel}</div>
        </div>
      </div>
      <div className="cm-sensor-tile">
        <Radio size={20} color={ultrasonicColor} />
        <div>
          <div className="cm-sensor-label">Cảm biến siêu âm</div>
          <div className="cm-sensor-value">{ultrasonicLabel}</div>
        </div>
      </div>
      <div className="cm-sensor-tile">
        <Droplets size={20} color="#0284c7" />
        <div>
          <div className="cm-sensor-label">Độ ẩm</div>
          <div className="cm-sensor-value">{humidityLabel}</div>
        </div>
      </div>
      <div className="cm-sensor-tile">
        <Snowflake size={20} color="#0284c7" />
        <div>
          <div className="cm-sensor-label">Máy lạnh</div>
          <div className="cm-sensor-value">{coolingLabel}</div>
        </div>
      </div>
      <div className="cm-sensor-tile">
        <Clock size={20} color="#0284c7" />
        <div>
          <div className="cm-sensor-label">Cập nhật lúc</div>
          <div className="cm-sensor-value">{updatedLabel}</div>
        </div>
      </div>
    </section>
  );
}

function DriverAlertCard({
  alert,
  onAck,
}: {
  alert: MobileAlertItem;
  onAck: (alert: MobileAlertItem) => Promise<void>;
}) {
  return (
    <section className="cm-alert-box">
      <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#991b1b' }}>{alert.title}</div>
        <div style={{ fontSize: 12, color: '#b91c1c' }}>
          {alert.status === 'open' ? 'Chờ xác nhận đã nhận' : 'Đã tiếp nhận'}
        </div>
      </div>
      {alert.status === 'open' && (
        <button type="button" className="cm-btn-text-danger" onClick={() => void onAck(alert)}>
          Xác nhận
        </button>
      )}
    </section>
  );
}

function DriverShipmentInfoCard({
  trip,
  onDepart,
}: {
  trip: MobileDriverTripDetail;
  onDepart: (trip: MobileDriverTripDetail) => Promise<void>;
}) {
  const configMismatch =
    trip.config_version_no !== null &&
    trip.config_version_no !== undefined &&
    trip.device_config_version_no !== trip.config_version_no;

  return (
    <section className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>
        Hàng hóa: {trip.product_type}
      </div>
      {trip.vehicle_plate && (
        <div style={{ fontSize: 13, color: '#475569' }}>Phương tiện: {trip.vehicle_plate}</div>
      )}
      {trip.driver_notes && (
        <div style={{ fontSize: 13, color: '#475569' }}>Ghi chú chuyến: {trip.driver_notes}</div>
      )}
      {trip.status === 'scheduled' && (
        <>
          <button
            type="button"
            className="cm-btn-primary"
            style={{ width: '100%', marginTop: 8 }}
            disabled={configMismatch}
            onClick={() => void onDepart(trip)}
          >
            <Play size={16} />
            Bắt đầu khởi hành
          </button>
          {configMismatch && (
            <div style={{ fontSize: 12, color: '#d97706' }}>
              Thiết bị chưa đồng bộ phiên bản ngưỡng mới nhất.
            </div>
          )}
        </>
      )}
    </section>
  );
}
