import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, LogOut, Mic, RefreshCw } from 'lucide-react';
import {
  fetchMySummary,
  formatRangeVi,
  type MobileManagedTripItem,
  type MobileManagerSummary,
} from '../../services/mobileApi';
import { DeviceNetwork } from '../../components/common/DeviceNetwork';
import { MobileManagerThresholdView } from './MobileManagerThresholdView';
import { MobileVoiceAssistantPanel } from './MobileVoiceAssistantPanel';

interface MobileManagerViewProps {
  onLogout: () => Promise<void> | void;
}

export function MobileManagerView({ onLogout }: MobileManagerViewProps) {
  const [summary, setSummary] = useState<MobileManagerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<MobileManagedTripItem | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMySummary<MobileManagerSummary>();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách chuyến.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (selectedTrip) {
    return (
      <MobileManagerThresholdView
        trip={selectedTrip}
        issuerName={summary?.me.full_name ?? 'Người quản lý'}
        onBack={() => {
          setSelectedTrip(null);
          void load();
        }}
      />
    );
  }

  const me = summary?.me;
  const trips = summary?.trips ?? [];

  return (
    <>
      <header className="cm-appbar">
        <div className="cm-appbar-title-wrap">
          <h1 className="cm-appbar-title">Quản lý ngưỡng nhiệt độ</h1>
          <p className="cm-appbar-subtitle">{me?.full_name ?? 'Người quản lý'}</p>
        </div>
        <div className="cm-appbar-actions">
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

      <main className="cm-content">
        <DeviceNetwork initiallyOpen={new URLSearchParams(window.location.search).has('network')} />
        {loading ? (
          <div className="cm-card" style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
            Đang tải danh sách chuyến...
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
            {summary && (
              <div className="cm-kpi-grid">
                <div className="cm-kpi-box">
                  <div className="cm-kpi-label">Chuyến đang quản lý</div>
                  <div className="cm-kpi-value" style={{ color: '#0284c7' }}>
                    {trips.length}
                  </div>
                </div>
                <div className="cm-kpi-box">
                  <div className="cm-kpi-label">Cảnh báo mở</div>
                  <div className="cm-kpi-value" style={{ color: '#dc2626' }}>
                    {summary.open_alerts_count}
                  </div>
                </div>
              </div>
            )}

            {trips.length === 0 ? (
              <div className="cm-card" style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                Hiện chưa có chuyến đang vận chuyển hoặc chờ xuất phát.
              </div>
            ) : (
              trips.map(trip => {
                const inSync =
                  trip.server_config_version_no !== null &&
                  trip.server_config_version_no !== undefined &&
                  trip.server_config_version_no === trip.device_config_version_no;

                return (
                  <button
                    key={trip.trip_id}
                    type="button"
                    className="cm-card-click"
                    onClick={() => setSelectedTrip(trip)}
                  >
                    <div className="cm-row-between">
                      <div className="cm-row-gap">
                        <strong style={{ fontSize: 16 }}>{trip.trip_code}</strong>
                        <span className="cm-pill cm-pill-blue" style={{ fontSize: 11 }}>
                          {trip.status_label}
                        </span>
                      </div>
                      <ChevronRight size={18} color="#64748b" />
                    </div>
                    <div style={{ fontSize: 13, color: '#334155', marginTop: 6 }}>
                      {trip.product_type} • Tài xế: {trip.driver_name}
                    </div>
                    <div className="cm-row-between" style={{ marginTop: 8 }}>
                      <strong style={{ fontSize: 13 }}>
                        Ngưỡng: {formatRangeVi(trip.target_min, trip.target_max)}
                      </strong>
                      <span
                        className={`cm-pill ${inSync ? 'cm-pill-green' : 'cm-pill-amber'}`}
                        style={{ fontSize: 11 }}
                      >
                        {trip.server_config_version_no !== null &&
                        trip.server_config_version_no !== undefined
                          ? inSync
                            ? `Đồng bộ v${trip.server_config_version_no}`
                            : `Máy chủ v${trip.server_config_version_no} / TB ${trip.device_config_version_no ?? '-'}`
                          : 'Chưa cấp phiên bản'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </>
        )}
      </main>

      <button
        type="button"
        className="cm-fab"
        disabled={!summary}
        onClick={() => setVoiceOpen(true)}
      >
        <Mic size={18} />
        Tra cứu nhanh
      </button>

      {voiceOpen && summary && (
        <div className="cm-sheet-backdrop" onClick={() => setVoiceOpen(false)}>
          <div className="cm-sheet" onClick={e => e.stopPropagation()}>
            <MobileVoiceAssistantPanel
              scopeLabel={summary.me.scope_label}
              suggestions={summary.suggestions}
              onActionCompleted={load}
              onClose={() => setVoiceOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
