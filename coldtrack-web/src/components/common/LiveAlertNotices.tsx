import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { getSupabaseClient } from '../../auth/supabase';
import { ApiRequestError, apiRequest, getApiBaseUrl } from '../../services/apiClient';
import { readInboxAlerts, type Notice } from '../../services/alertNotices';
import { acknowledgeAlert } from '../../services/mobileApi';
import './liveAlertNotices.css';

export function LiveAlertNotices() {
  const { currentUser, isAuthenticated } = useAuth();
  if (!isAuthenticated || !getApiBaseUrl() || import.meta.env.VITE_DEMO === 'true' ||
      !['tai-xe', 'dieu-phoi'].includes(currentUser.vaiTro)) return null;
  // The deployed API predates both versioned /me responses and active-alerts.
  return <NoticeList key={currentUser.id} userId={currentUser.id} legacy={currentUser.profileVersion === undefined} />;
}

function NoticeList({ userId, legacy }: { userId: string; legacy: boolean }) {
  const [items, setItems] = useState<Notice[]>([]);
  const [inboxOnly, setInboxOnly] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let pending: AbortController | undefined;
    const refresh = async () => {
      pending?.abort();
      pending = new AbortController();
      const { signal } = pending;
      try {
        const notices = legacy || inboxOnly
          ? await readInboxAlerts(signal)
          : await apiRequest<Notice[]>('/api/v1/notifications/active-alerts', { signal });
        if (!signal.aborted && Array.isArray(notices)) setItems(notices);
      } catch (failure) {
        if (!signal.aborted && failure instanceof ApiRequestError && failure.status === 404) setInboxOnly(true);
        // A temporary loss of connectivity should not dismiss a visible alert.
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    let unsubscribe: (() => void) | undefined;
    try {
      const supabase = getSupabaseClient();
      const channel = supabase.channel(`alert-notices-${userId}`)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'realtime_signals',
          filter: `target_user_id=eq.${userId}`,
        }, refresh)
        .subscribe();
      unsubscribe = () => { void supabase.removeChannel(channel); };
    } catch {
      // Keep refreshing via the authenticated API when Realtime is unavailable.
    }
    return () => {
      pending?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      unsubscribe?.();
    };
  }, [userId, revision, legacy, inboxOnly]);

  const respond = async (notice: Notice, acknowledge: boolean) => {
    if (busy) return;
    setBusy(notice.id);
    setError('');
    try {
      if (acknowledge) {
        await acknowledgeAlert({ alertId: notice.alert_id, alertVersion: notice.version });
      } else {
        await apiRequest(`/api/v1/notifications/${notice.id}/read`, { method: 'POST', body: {} });
      }
      setItems(current => current.filter(item => item.id !== notice.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa gửi được xác nhận.');
    } finally {
      setRevision(value => value + 1);
      setBusy('');
    }
  };

  if (!items.length) return null;
  return (
    <aside className="ct-live-notices" aria-label="Cảnh báo cần xác nhận">
      {items.map(item => (
        <section key={item.id} role="alert">
          <BellRing size={19} aria-hidden="true" />
          <div>
            <strong>{item.title}</strong>
            <p>{item.body}</p>
            <button disabled={!!busy} onClick={() => void respond(item, true)}>
              {busy === item.id ? 'Đang gửi…' : 'Xác nhận đã nhận'}
            </button>
          </div>
          <button aria-label="Ẩn thông báo, giữ cảnh báo đang mở" disabled={!!busy}
            onClick={() => void respond(item, false)}>
            <X size={18} />
          </button>
        </section>
      ))}
      {error && <p role="alert">{error}</p>}
    </aside>
  );
}
