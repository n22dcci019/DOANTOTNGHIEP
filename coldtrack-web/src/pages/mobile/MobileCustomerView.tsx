import { useCallback, useEffect, useState } from 'react';
import { LogOut, Mic, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  fetchMySummary,
  formatRangeVi,
  formatTempVi,
  thermalBadgeColors,
  trangThaiNhietDo,
  type MobileCustomerShipmentItem,
  type MobileCustomerSummary,
} from '../../services/mobileApi';
import { MobileVoiceAssistantPanel } from './MobileVoiceAssistantPanel';

interface MobileCustomerViewProps {
  onLogout: () => Promise<void> | void;
}

export function MobileCustomerView({ onLogout }: MobileCustomerViewProps) {
  const [summary, setSummary] = useState<MobileCustomerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMySummary<MobileCustomerSummary>();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách lô hàng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const me = summary?.me;
  const shipments = summary?.shipments ?? [];

  return (
    <>
      <header className="cm-appbar">
        <div className="cm-appbar-title-wrap">
          <h1 className="cm-appbar-title">Lô hàng của tôi</h1>
          <p className="cm-appbar-subtitle">{me?.full_name ?? 'Khách hàng'}</p>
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
        {loading ? (
          <div className="cm-card" style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
            Đang tải dữ liệu lô hàng...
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
            <div className="cm-scope-banner">
              <ShieldCheck size={16} style={{ flexShrink: 0 }} />
              <span>
                {me?.scope_label ?? 'Phạm vi cá nhân • Khách hàng'} — Chỉ hiển thị các lô hàng thuộc tài khoản của bạn.
              </span>
            </div>

            {shipments.length === 0 ? (
              <div className="cm-card" style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
                Tài khoản của bạn chưa có lô hàng nào.
              </div>
            ) : (
              shipments.map(item => <CustomerShipmentCard key={item.shipment_id} item={item} />)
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
        Hỏi trợ lý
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

function CustomerShipmentCard({ item }: { item: MobileCustomerShipmentItem }) {
  const temp = item.current_temperature_c;
  const thermal =
    temp !== null && temp !== undefined
      ? trangThaiNhietDo(temp, item.temp_min, item.temp_max)
      : null;
  const thermalColors = thermal ? thermalBadgeColors(thermal) : null;

  return (
    <article className="cm-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div className="cm-row-between">
        <strong style={{ fontSize: 16, color: '#0f172a' }}>{item.shipment_code}</strong>
        <span className="cm-pill cm-pill-neutral">{item.status_label}</span>
      </div>
      <div style={{ fontSize: 14, color: '#334155' }}>{item.product_type}</div>
      <div style={{ fontSize: 13, color: '#64748b' }}>
        Dải nhiệt yêu cầu: {formatRangeVi(item.temp_min, item.temp_max)}
      </div>
      {temp !== null && temp !== undefined && thermal && thermalColors && (
        <div className="cm-row-between" style={{ marginTop: 4 }}>
          <strong style={{ fontSize: 14, color: '#0f172a' }}>
            Nhiệt độ hiện tại: {formatTempVi(temp)}
          </strong>
          <span
            className="cm-pill"
            style={{ background: thermalColors.bg, color: thermalColors.color, fontWeight: 700 }}
          >
            {thermal}
          </span>
        </div>
      )}
      {item.open_alerts_count > 0 && (
        <div style={{ fontSize: 12, fontWeight: 600, color: '#dc2626', marginTop: 2 }}>
          Cảnh báo đang mở: {item.open_alerts_count}
        </div>
      )}
      {item.rejected_reason && (
        <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 2 }}>
          Lý do từ chối: {item.rejected_reason}
        </div>
      )}
    </article>
  );
}
