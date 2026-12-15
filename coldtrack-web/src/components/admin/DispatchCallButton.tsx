import { useEffect, useRef, useState } from 'react';
import { PhoneCall } from 'lucide-react';
import { ApiRequestError } from '../../services/apiClient';
import type { DispatchCall } from '../../services/devicesApi';

const labels: Record<string, string> = {
  idle: '',
  queued: 'Đang gửi lệnh đến CT-001…',
  sent: 'Đã gửi lệnh, đang chờ CT-001 phản hồi…',
  dialing: 'SIM đang quay số…',
  ringing: 'Đang đổ chuông…',
  connected: 'Điều phối đã nghe máy',
  ended: 'Cuộc gọi đã kết thúc',
  disconnected: 'Cuộc gọi bị ngắt trước khi kết nối',
  busy: 'Số điều phối đang bận',
  no_answer: 'Điều phối chưa nghe máy',
  ring_timeout: 'Hết thời gian chờ nghe máy',
  interrupted: 'Cuộc gọi bị gián đoạn',
  cancelled: 'Đã hủy cuộc gọi',
  expired: 'Lệnh gọi đã hết hạn',
  failed: 'SIM gọi không thành công',
  storage_error: 'CT-001 gặp lỗi lưu lệnh gọi',
  hangup_unconfirmed: 'Chưa xác nhận được kết thúc cuộc gọi',
  unconfirmed: 'Chưa nhận được xác nhận từ CT-001',
  offline: 'CT-001 đã mất kết nối trước khi gọi',
};

type CallRequest = (deviceId: string, signal?: AbortSignal) => Promise<DispatchCall>;

interface Props {
  deviceId: string;
  enabled: boolean;
  start: CallRequest;
  read: CallRequest;
}

export function DispatchCallButton({ deviceId, enabled, start, read }: Props) {
  const [call, setCall] = useState<DispatchCall | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const submission = useRef<AbortController | null>(null);

  useEffect(() => () => submission.current?.abort(), []);

  useEffect(() => {
    if (sending) return;
    const controller = new AbortController();
    let timer: number;
    let failures = 0;
    async function refresh() {
      try {
        const current = await read(deviceId, controller.signal);
        if (controller.signal.aborted) return;
        setCall(current);
        setStatusUnavailable(false);
        failures = 0;
        if (current.active) {
          setError('');
          timer = window.setTimeout(refresh, 1500);
        }
      } catch {
        if (controller.signal.aborted) return;
        setStatusUnavailable(true);
        if (++failures < 4) timer = window.setTimeout(refresh, 5000);
        else setCall(null);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [deviceId, read, sending]);

  async function placeCall() {
    if (!enabled || submission.current || call?.active) return;
    const controller = new AbortController();
    submission.current = controller;
    setSending(true);
    setError('');
    setStatusUnavailable(false);
    try {
      const result = await start(deviceId, controller.signal);
      if (!controller.signal.aborted) setCall(result);
    } catch (reason) {
      if (controller.signal.aborted) return;
      const status = reason instanceof ApiRequestError ? reason.status : 0;
      if (status === 409) setError('SIM đang được ưu tiên cho cuộc gọi cảnh báo.');
      else if (status === 422) setError('CT-001 chưa sẵn sàng gọi. Hãy kiểm tra kết nối.');
      else setError(reason instanceof Error ? reason.message : 'Chưa gửi được yêu cầu gọi.');
    } finally {
      submission.current = null;
      if (!controller.signal.aborted) setSending(false);
    }
  }

  const disabled = !enabled || sending || Boolean(call?.active);
  const message = statusUnavailable ? 'Chưa cập nhật được trạng thái cuộc gọi.' : call && labels[call.state];
  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
      <button
        type="button"
        className="admin-primary"
        style={{
          backgroundColor: disabled ? '#475569' : '#047857',
          borderColor: 'transparent',
          cursor: disabled ? 'not-allowed' : 'pointer',
          minHeight: 38,
        }}
        title={enabled ? 'Dùng SIM trên CT-001 gọi số điều phối đã cấu hình' : 'CT-001 cần hoạt động và trực tuyến để gọi'}
        disabled={disabled}
        onClick={() => void placeCall()}
      >
        <PhoneCall size={16} aria-hidden />
        {sending ? 'Đang yêu cầu gọi…' : 'Gọi điều phối ngay'}
      </button>
      {error && <span role="alert" style={{ color: '#b91c1c', fontSize: 13 }}>{error}</span>}
      {!error && !sending && message && <span role="status" className="admin-muted">{message}</span>}
    </div>
  );
}
