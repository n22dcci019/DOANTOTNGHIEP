import { useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AuthField } from '../../components/common/Auth';
import { DataGate, DataTable, PageHeading, Panel, StatePanel, ErrorNotice, Message, SaveButton, ThermalScale } from '../../components/admin/AdminUI';
import { useAdmin } from '../../services/AdminContext';
import { dateVi, rangeVi, validateThresholds } from '../../services/adminTypes';
import type { AdminData, Settings, TemperatureConfig } from '../../services/adminTypes';
import { validateEmail } from '../../auth/validation';
function ProfileForm({ settings }: { settings: Settings }) {
  const { service, refresh } = useAdmin();
  const [draft, setDraft] = useState<typeof settings.profile | null>(null);
  const profile = draft ?? settings.profile;
  const [loading, setLoading] = useState(false); const [error, setError] = useState<unknown>(); const [saved, setSaved] = useState(false); const [errors, setErrors] = useState<Record<string, string>>({});
  const fieldChange = (key: 'ten' | 'email' | 'soDienThoai' | 'donVi', value: string) => { setDraft({ ...profile, [key]: value }); setErrors({ ...errors, [key]: '' }); setSaved(false); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = {
      ten: profile.ten.trim() ? '' : 'Vui lòng nhập họ và tên.',
      email: validateEmail(profile.email),
      soDienThoai: /^(\+84|0)\d{9}$/.test((profile.soDienThoai ?? '').replace(/\s/g, '')) ? '' : 'Vui lòng nhập số điện thoại hợp lệ.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || loading) return;
    setLoading(true);
    setError(undefined);
    setSaved(false);
    try {
      await service.saveProfile(profile);
      await refresh();
      setDraft(null);
      setSaved(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  };
  return <Panel title="Thông tin tài khoản"><form className="admin-form" noValidate onSubmit={submit}><ErrorNotice error={error} /><Message success>{saved && 'Thông tin tài khoản đã được cập nhật thành công!'}</Message><div className="admin-form-grid"><AuthField id="settings-name" label="Họ và tên" value={profile.ten} error={errors.ten} onChange={event => fieldChange('ten', event.target.value)} disabled={loading} /><AuthField id="settings-role" label="Vai trò" readOnly value="Quản trị viên Hub" /><AuthField id="settings-email" label="Email" type="email" value={profile.email} error={errors.email} onChange={event => fieldChange('email', event.target.value)} disabled={loading} /><AuthField id="settings-phone" label="Số điện thoại" type="tel" value={profile.soDienThoai ?? ''} error={errors.soDienThoai} onChange={event => fieldChange('soDienThoai', event.target.value)} disabled={loading} /></div><AuthField id="settings-company" label="Công ty" value={profile.donVi ?? ''} onChange={event => fieldChange('donVi', event.target.value)} disabled={loading} /><div className="admin-form-footer"><button type="button" className="admin-secondary" disabled={loading} onClick={() => { setDraft(null); setErrors({}); setError(undefined); setSaved(false); }}>Hủy</button><SaveButton loading={loading} /></div></form></Panel>;
}
function NotificationForm({ settings }: { settings: Settings }) {
  const { service, refresh } = useAdmin(); const [notifications, setNotifications] = useState(settings.notifications); const [loading, setLoading] = useState(false); const [error, setError] = useState<unknown>(); const [saved, setSaved] = useState(false);
  const options = [{ key: 'email' as const, title: 'Email', description: 'Nhận thông báo qua email khi đơn được duyệt.' }, { key: 'sms' as const, title: 'SMS', description: 'Nhận thông báo qua SMS kèm thông tin xe, tài xế và mã lô hàng.' }, { key: 'temperature' as const, title: 'Cảnh báo nhiệt độ', description: 'Nhận thông báo khi nhiệt độ vượt ngưỡng của lô hàng.' }];
  return <Panel title="Kênh nhận thông báo"><form className="admin-form" onSubmit={async event => { event.preventDefault(); if (loading) return; setLoading(true); setError(undefined); try { await service.saveNotifications(notifications); await refresh(); setSaved(true); } catch (failure) { setError(failure); } finally { setLoading(false); } }}><p className="admin-muted">Chọn cách hệ thống gửi thông báo khi đơn hàng được duyệt hoặc có cảnh báo.</p><ErrorNotice error={error} /><Message success>{saved && 'Đã lưu cài đặt thông báo.'}</Message>{options.map(option => <label className="admin-toggle-row" key={option.key}><div><strong>{option.title}</strong><p>{option.description}</p></div><input type="checkbox" role="switch" aria-label={option.title} checked={notifications[option.key]} disabled={loading} onChange={event => { setNotifications({ ...notifications, [option.key]: event.target.checked }); setSaved(false); }} /></label>)}<div className="admin-form-footer"><button type="button" className="admin-secondary" disabled={loading} onClick={() => { setNotifications(settings.notifications); setSaved(false); setError(undefined); }}>Hủy</button><SaveButton loading={loading} /></div></form></Panel>;
}
function ThresholdForm({ settings, data }: { settings: Settings; data: AdminData }) {
  const { service, refresh } = useAdmin(); const config = settings.temperature;
  const initial = { defaultMin: String(config.defaultMin), defaultMax: String(config.defaultMax), nearMargin: String(config.nearMargin), criticalMargin: String(config.criticalMargin) };
  const [values, setValues] = useState(initial); const [reason, setReason] = useState(''); const [loading, setLoading] = useState(false); const [error, setError] = useState<unknown>(); const [saved, setSaved] = useState(false); const [submitted, setSubmitted] = useState(false);
  const numeric: TemperatureConfig = { ...config, ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim() ? Number(value) : NaN])) };
  const thermalError = validateThresholds(numeric);
  const field = (key: keyof typeof values, label: string) => <AuthField id={`threshold-${key}`} label={label} type="number" step="any" value={values[key]} disabled={loading} onChange={event => { setValues({ ...values, [key]: event.target.value }); setSaved(false); }} />;
  return <div className="admin-stack"><Panel title="Ngưỡng nhiệt độ hệ thống"><form className="admin-form" noValidate onSubmit={async event => { event.preventDefault(); setSubmitted(true); if (thermalError || !reason.trim() || loading) return; setLoading(true); setError(undefined); try { await service.saveThresholds(numeric, reason); await refresh(); setReason(''); setSubmitted(false); setSaved(true); } catch (failure) { setError(failure); } finally { setLoading(false); } }}><p className="admin-muted">Áp dụng cho các lô hàng tạo sau thời điểm lưu. Không thay đổi dải nhiệt của lô đang vận chuyển.</p><ErrorNotice error={error} /><Message success>{saved && 'Đã lưu ngưỡng nhiệt độ. Áp dụng cho đơn tạo sau thời điểm này.'}</Message><section className="admin-detail-group"><h3>1. Giới hạn hợp lệ toàn hệ thống</h3><div className="admin-form-grid"><AuthField id="system-min" label="Nhiệt độ thấp nhất cho phép" readOnly value={config.min} /><AuthField id="system-max" label="Nhiệt độ cao nhất cho phép" readOnly value={config.max} /></div><p className="admin-muted">Mọi dải nhiệt phải nằm trong khoảng {rangeVi(config.min, config.max)}.</p></section><section className="admin-detail-group"><h3>2. Dải mặc định khi tạo đơn</h3><div className="admin-form-grid">{field('defaultMin', 'Nhiệt độ tối thiểu mặc định (°C)')}{field('defaultMax', 'Nhiệt độ tối đa mặc định (°C)')}</div>{thermalError && <p role="alert" className="auth-error">{thermalError}</p>}</section><section className="admin-detail-group"><h3>3. Ngưỡng cảnh báo</h3><div className="admin-form-grid">{field('nearMargin', 'Tiến sát ngưỡng khi cách biên nhỏ hơn (°C)')}{field('criticalMargin', 'Nghiêm trọng khi vượt biên từ (°C)')}</div></section><section className="admin-detail-group"><h3>Xem trước thang nhiệt độ</h3>{!thermalError && <ThermalScale config={numeric} />}</section><label><span>Lý do thay đổi *</span><textarea rows={3} value={reason} aria-label="Lý do thay đổi" aria-invalid={submitted && !reason.trim()} aria-describedby={submitted && !reason.trim() ? 'threshold-reason-error' : undefined} disabled={loading} onChange={event => { setReason(event.target.value); setSaved(false); }} />{submitted && !reason.trim() && <p role="alert" id="threshold-reason-error" className="auth-error">Vui lòng nhập lý do thay đổi để lưu vết kiểm toán.</p>}</label><div className="admin-form-footer"><button type="button" className="admin-secondary" disabled={loading} onClick={() => { setValues(initial); setReason(''); setSubmitted(false); setSaved(false); setError(undefined); }}>Hủy</button><SaveButton loading={loading} /></div></form></Panel><DataTable title="Lịch sử thay đổi" data={data.logs.filter(log => log.hanhDong === 'Thay đổi ngưỡng nhiệt độ')} rowKey={item => item.id} pageSize={data.pageSize} columns={[{ key: 'time', header: 'Thời gian', render: item => dateVi(item.thoiGian) }, { key: 'nguoiThucHien', header: 'Người thực hiện' }, { key: 'chiTiet', header: 'Thay đổi và lý do', render: item => <div className="admin-log-detail">{item.chiTiet}</div> }]} /></div>;
}
function SettingsContent({ data }: { data: AdminData }) {
  const [params, setParams] = useSearchParams(); const settings = data.settings;
  if (!settings) return <StatePanel type="empty" message="Chưa có thông tin cài đặt tài khoản." />;
  const tabs = [{ value: 'account', label: 'Tài khoản' }, { value: 'notifications', label: 'Thông báo' }, ...(settings.thresholdDesignId ? [{ value: 'thresholds', label: 'Ngưỡng nhiệt độ hệ thống' }] : [])];
  const requested = params.get('tab') ?? 'account'; const active = tabs.some(tab => tab.value === requested) ? requested : 'account';
  return <><PageHeading title="Cài đặt" subtitle="Quản lý thông tin tài khoản, thông báo và các thông số hiển thị hệ thống." /><div className="admin-settings"><div className="admin-settings-nav" role="tablist" aria-label="Cài đặt">{tabs.map(tab => <button key={tab.value} role="tab" aria-selected={active === tab.value} onClick={() => setParams({ tab: tab.value })}>{tab.label}</button>)}</div><div role="tabpanel" aria-label={tabs.find(tab => tab.value === active)!.label}>{active === 'account' ? <ProfileForm settings={settings} /> : active === 'notifications' ? <NotificationForm settings={settings} /> : <ThresholdForm settings={settings} data={data} />}</div></div></>;
}
export function SettingsPage() { return <DataGate>{data => <SettingsContent data={data} />}</DataGate>; }

