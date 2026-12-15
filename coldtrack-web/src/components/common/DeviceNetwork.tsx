import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Eye, EyeOff, Radio, RefreshCw, Wifi } from 'lucide-react';
import { ApiRequestError } from '../../services/apiClient';
import { devicesApi, pickPreferredDevice, type LiveDeviceSummary } from '../../services/devicesApi';
import { networkApi, type NetworkCommand, type NetworkMode, type NetworkRequest, type NetworkState } from '../../services/networkApi';
import './deviceNetwork.css';

const modes = {
  AUTO: 'AUTO · Ưu tiên Wi-Fi, dự phòng 4G',
  WIFI_ONLY: 'Chỉ Wi-Fi',
  '4G_ONLY': 'Chỉ 4G',
};
const actions = {
  set_wifi: 'Đổi Wi-Fi',
  scan_wifi: 'Quét Wi-Fi',
  set_network_mode: 'Đổi chế độ mạng',
  get_network_status: 'Cập nhật trạng thái',
};
const reasons: Record<string, string> = {
  interrupted: 'Thiết bị đã khởi động lại khi thử kết nối.',
  wifi_failed: 'Kiểm tra tên mạng, mật khẩu và vùng phủ sóng.',
  mqtt_unreachable: 'Wi-Fi chưa kết nối được máy chủ MQTT.',
  storage_failed: 'Thiết bị không lưu được cấu hình.',
  cellular_failed: 'Chưa kết nối được 4G. Hãy kiểm tra SIM và vùng phủ sóng.',
  no_saved_wifi: 'Hãy lưu một mạng Wi-Fi trước.',
  scan_failed: 'Thiết bị chưa quét được Wi-Fi. Hãy thử lại.',
  trial_timeout: 'Kết nối thử quá hạn.',
  publish_failed: 'Máy chủ chưa gửi được lệnh.',
};
function pending(command?: NetworkCommand | null) {
  return command?.status === 'queued' || command?.status === 'sent';
}

function feedback(command: NetworkCommand) {
  const label = actions[command.type];
  if (pending(command)) return label + ' · Đang chờ thiết bị xác nhận…';
  if (command.status === 'acked_applied') return label + ' thành công.';
  if (command.status === 'timed_out') return label + ' quá hạn. Hãy cập nhật trạng thái để kiểm tra kết nối.';
  return label + ' thất bại. ' + (reasons[command.reason || command.failure_reason || ''] ?? 'Hãy kiểm tra kết nối và thử lại.');
}

const byteLength = (value: string) => new TextEncoder().encode(value).length;

function NetworkControls({ device }: { device: LiveDeviceSummary }) {
  const [state, setState] = useState<NetworkState>();
  const [draft, setDraft] = useState<NetworkMode>();
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [scanId, setScanId] = useState('');
  const report = state?.report;
  const command = state?.command;
  const commandsDisabled = sending || pending(command) || !state?.configured || !state.online || !!loadError;
  const mode = draft ?? report?.mode ?? 'AUTO';
  const results = scanId && scanId === report?.scan_id ? report.nearby : null;

  useEffect(() => {
    if (sending) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      let delay = 10000;
      try {
        const data = await networkApi.read(device.id, AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]));
        if (controller.signal.aborted) return;
        setState(data);
        setLoadError('');
        if (pending(data.command) || (scanId && data.command?.command_id === scanId &&
          data.command.status === 'acked_applied' && data.report?.scan_id !== scanId &&
          Date.parse(data.command.expires_at) > Date.now())) delay = 2000;
      } catch (failure) {
        if (controller.signal.aborted) return;
        if (failure instanceof ApiRequestError && failure.status === 404) {
          setState(undefined);
          setLoadError('Máy chủ chưa hỗ trợ cấu hình mạng cho thiết bị này.');
          return;
        }
        setLoadError('Không tải được trạng thái mạng.');
      }
      timer = setTimeout(refresh, delay);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [device.id, sending, revision, scanId]);

  async function send(input: NetworkRequest) {
    if (commandsDisabled) return;
    setSending(true);
    setError('');
    try {
      const queued = await networkApi.send(device.id, input);
      setState(previous => previous && { ...previous, command: queued });
      if (input.type === 'scan_wifi') setScanId(queued.command_id);
      if (input.type === 'set_wifi') {
        setPassword('');
        setVisible(false);
      }
      setDraft(undefined);
    } catch (err) {
      setError(err instanceof ApiRequestError && err.status === 409
        ? 'Thiết bị đang xử lý lệnh khác. Vui lòng thử lại sau.'
        : err instanceof Error ? err.message : 'Chưa gửi được lệnh.');
    } finally {
      setSending(false);
    }
  }

  function connect(event: FormEvent) {
    event.preventDefault();
    if (commandsDisabled) return;
    if (!ssid.trim() || byteLength(ssid) > 32 || /[\u0000-\u001f\u007f]/.test(ssid)) {
      setError('Tên Wi-Fi phải có từ 1 đến 32 byte và không chứa ký tự điều khiển.');
      return;
    }
    if (password !== '' && (byteLength(password) < 8 || byteLength(password) > 63)) {
      setError('Mật khẩu Wi-Fi phải để trống (mạng mở) hoặc có từ 8 đến 63 byte.');
      return;
    }
    void send({ type: 'set_wifi', ssid, password });
  }

  return (
    <div className="ct-net-body">
      {loadError && <div role="alert">{loadError} <button type="button" onClick={() => setRevision(v => v + 1)}>Thử lại</button></div>}
      {!state && !loadError && <span role="status">Đang tải thông tin mạng…</span>}
      {state && <>
        <div className="ct-net-row">
          <div>
            <strong>{state.online ? 'Trực tuyến' : 'Ngoại tuyến'}{report && (report.transport === 'wifi'
              ? ' · Wi-Fi ' + report.ssid + ' · ' + report.rssi + ' dBm' : ' · 4G')}</strong>
            <div className="ct-net-note">
              {report ? (report.cellular_ready ? '4G sẵn sàng' : '4G chưa xác nhận') : 'Chưa nhận báo cáo mạng'}
              {state.received_at && ' · ' + new Date(state.received_at).toLocaleString('vi-VN')}
            </div>
          </div>
          {state.configured ? (
            <button type="button" disabled={commandsDisabled} onClick={() => void send({ type: 'get_network_status' })}>
              <RefreshCw size={16} /> Cập nhật
            </button>
          ) : (
            <button type="button" onClick={() => setRevision(value => value + 1)}>
              <RefreshCw size={16} /> Kiểm tra lại
            </button>
          )}
        </div>
        {!state.configured && <p role="status">
          {device.status === 'active' && !device.is_simulated
            ? `Máy chủ chưa nạp được khóa cấu hình mạng cho ${device.device_code}. Bạn có thể nhập trước Wi-Fi mới và gửi sau khi máy chủ có khóa.`
            : 'Cần chọn thiết bị thật đã kích hoạt để gửi lệnh.'}
        </p>}
        {!state.online && <p>Đang hiển thị dữ liệu gần nhất. Cần kết nối Wi-Fi hoặc 4G để nhận lệnh.</p>}
        <div className="ct-net-grid">
          <div className="ct-net-stack">
            <label>Chế độ kết nối
              <select disabled={commandsDisabled} value={mode} onChange={e => setDraft(e.target.value as NetworkMode)}>
                {Object.entries(modes).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </label>
            <button type="button" disabled={commandsDisabled || mode === report?.mode}
              onClick={() => void send({ type: 'set_network_mode', mode })}>Áp dụng chế độ</button>
            <strong>Wi-Fi đã lưu · {report?.saved.length ?? 0}/5</strong>
            {report?.saved.length ? <ol>{report.saved.map(item => <li key={item}>{item}</li>)}</ol> : <span>Chưa có mạng đã lưu</span>}
            <div className="ct-net-note">Mạng vừa thử thành công được ưu tiên đầu tiên. Khi đủ 5 mạng, mạng mới thay thế mạng cuối.</div>
          </div>
          <form className="ct-net-stack" onSubmit={connect}>
            <div className="ct-net-row"><strong>Wi-Fi mới</strong>
              <button type="button" disabled={commandsDisabled} onClick={() => void send({ type: 'scan_wifi' })}>
                <Radio size={17}/> Quét gần thiết bị
              </button>
            </div>
            {results && (results.length ? <div className="ct-net-list" aria-label="Mạng tìm thấy">
              {results.map(ap => <button type="button" key={ap.ssid} disabled={sending}
                aria-pressed={ssid === ap.ssid} onClick={() => { setSsid(ap.ssid); setPassword(''); setError(''); }}>
                <span>{ap.ssid}</span><small>{ap.secured ? ap.rssi + ' dBm' : 'Mạng mở'}</small>
              </button>)}
            </div> : <span>Không tìm thấy mạng Wi-Fi.</span>)}
            <label>Tên Wi-Fi (SSID)
              <input autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={sending} value={ssid}
                onChange={e => { setSsid(e.target.value); setPassword(''); setError(''); }} required />
            </label>
            <div className="ct-net-password">
              <label>Mật khẩu Wi-Fi
                <input type={visible ? 'text' : 'password'} autoComplete="new-password" disabled={sending}
                  placeholder="Để trống nếu Wi-Fi không có mật khẩu"
                  value={password} onChange={e => { setPassword(e.target.value); setError(''); }} />
              </label>
              <button type="button" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
            </div>
            {report?.mode === '4G_ONLY' && <div className="ct-net-note">Kết nối Wi-Fi thành công sẽ bật AUTO.</div>}
            <button className="ct-net-primary" type="submit" disabled={commandsDisabled}>Kiểm tra và kết nối</button>
          </form>
        </div>
        {error ? <div role="alert">{error}</div> : <div role="status" aria-live="polite"
          className={command && !pending(command) && command.status !== 'acked_applied' ? 'ct-net-failed' : undefined}>
          {sending ? 'Đang gửi lệnh…' : command && feedback(command)}
        </div>}
      </>}
    </div>
  );
}

function NetworkDevicePicker() {
  const [devices, setDevices] = useState<LiveDeviceSummary[]>();
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    devicesApi.listDevices(controller.signal).then(items => {
      if (controller.signal.aborted) return;
      const real = items.filter(device => !device.is_simulated && device.status === 'active');
      setDevices(real);
      setSelected(pickPreferredDevice(real)?.id ?? '');
    }).catch(() => { if (!controller.signal.aborted) setError('Chưa tải được danh sách thiết bị.'); });
    return () => controller.abort();
  }, [revision]);
  const device = devices?.find(item => item.id === selected);
  if (!devices && !error) return <div role="status">Đang tải thiết bị…</div>;
  if (!device) return (
    <div role={error ? 'alert' : 'status'} className="ct-net-row">
      {error || 'Chưa có ESP32 thật đã kích hoạt để đổi Wi-Fi.'}
      <button type="button" onClick={() => {
        setError('');
        setDevices(undefined);
        setRevision(value => value + 1);
      }}><RefreshCw size={16} /> Tải lại thiết bị</button>
    </div>
  );
  return <>
    <label className="ct-net-picker">Thiết bị
      <select value={selected} onChange={e => setSelected(e.target.value)}>
        {devices?.map(item => <option key={item.id} value={item.id}>{item.device_code}{item.vehicle && ' · ' + item.vehicle.plate}</option>)}
      </select>
    </label>
    <NetworkControls key={selected} device={device}/>
  </>;
}

export function DeviceNetworkPage() {
  return (
    <div className="ct-net ct-net-page">
      <h1>Đổi Wi-Fi từ xa</h1>
      <NetworkDevicePicker />
    </div>
  );
}

export function DeviceNetwork({ device, initiallyOpen = false }: { device?: LiveDeviceSummary; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return <section className="ct-net">
    <button type="button" className="ct-net-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Wifi size={19}/> Mạng Wi-Fi và 4G <ChevronDown size={17} />
    </button>
    {open && (device ? <NetworkControls key={device.id} device={device}/> : <NetworkDevicePicker/>)}
  </section>;
}
