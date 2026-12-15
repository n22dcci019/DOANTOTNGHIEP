import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AuthField } from '../../components/common/Auth';
import { PageHeading, Panel, StatePanel, Message, ErrorNotice, SaveButton } from '../../components/admin/AdminUI';
import { validateEmail } from '../../auth/validation';
import { useDriver } from '../../services/DriverContext';
import type { DriverSettings } from '../../services/driverTypes';
import { DriverGate } from './DriverGate';
function Settings({ settings }: { settings: DriverSettings }) {
  const { service, refresh } = useDriver(); const [params, setParams] = useSearchParams(); const tab = params.get('tab') === 'notifications' ? 'notifications' : 'account';
  const [draft, setDraft] = useState<typeof settings.profile | null>(null);
  const profile = draft ?? settings.profile;
  const [notifications, setNotifications] = useState(settings.notifications); const [loading, setLoading] = useState(false); const [error, setError] = useState<unknown>(); const [errors, setErrors] = useState<Record<string, string>>({}); const [saved, setSaved] = useState(false);
  const change = (key: 'ten' | 'email' | 'soDienThoai' | 'donVi', value: string) => { setDraft({ ...profile, [key]: value }); setErrors({ ...errors, [key]: '' }); setSaved(false); };
  const options = [{ key: 'email' as const, title: 'Email', description: 'Nhận thông báo liên quan đến chuyến được phân công.' }, { key: 'sms' as const, title: 'SMS', description: 'Nhận thông báo chuyến và sự cố qua tin nhắn.' }, { key: 'temperature' as const, title: 'Cảnh báo nhiệt độ', description: 'Nhận thông báo khi nhiệt độ chuyến đang chạy vượt ngưỡng.' }];
  return <><PageHeading title="Cài đặt" subtitle="Quản lý thông tin tài khoản tài xế và các kênh nhận thông báo." /><div className="admin-settings"><div className="admin-settings-nav" role="tablist" aria-label="Cài đặt tài xế">{[{ value: 'account', label: 'Tài khoản' }, { value: 'notifications', label: 'Thông báo' }].map(item => <button key={item.value} role="tab" aria-selected={tab === item.value} disabled={loading} onClick={() => { setParams({ tab: item.value }); setSaved(false); setError(undefined); }}>{item.label}</button>)}</div><div role="tabpanel" aria-label={tab === 'account' ? 'Tài khoản' : 'Thông báo'}><Panel title={tab === 'account' ? 'Thông tin tài khoản' : 'Kênh nhận thông báo'}><form className="admin-form driver-form" noValidate aria-label="Cài đặt tài xế" onSubmit={async event => { event.preventDefault(); if (loading) return; setError(undefined); setSaved(false); if (tab === 'account') { const next = { ten: profile.ten.trim() ? '' : 'Vui lòng nhập họ và tên.', email: validateEmail(profile.email), soDienThoai: /^(\+84|0)\d{9}$/.test((profile.soDienThoai ?? '').replace(/\s/g, '')) ? '' : 'Vui lòng nhập số điện thoại hợp lệ.' }; setErrors(next); if (Object.values(next).some(Boolean)) return; }
    setLoading(true);
    try {
      if (tab === 'account') await service.saveProfile(profile);
      else await service.saveNotifications(notifications);
      await refresh();
      if (tab === 'account') setDraft(null);
      setSaved(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  }}><ErrorNotice error={error} /><Message success>{saved && (tab === 'account' ? 'Thông tin tài khoản đã được cập nhật thành công!' : 'Đã lưu cài đặt thông báo.')}</Message>{tab === 'account' ? <><div className="admin-form-grid"><AuthField id="driver-name" label="Họ và tên" value={profile.ten} error={errors.ten} disabled={loading} onChange={event => change('ten', event.target.value)} /><AuthField id="driver-role" label="Vai trò" value="Tài xế" readOnly /><AuthField id="driver-email" label="Email" type="email" value={profile.email} error={errors.email} disabled={loading} onChange={event => change('email', event.target.value)} /><AuthField id="driver-phone" label="Số điện thoại" type="tel" value={profile.soDienThoai ?? ''} error={errors.soDienThoai} disabled={loading} onChange={event => change('soDienThoai', event.target.value)} /></div><AuthField id="driver-company" label="Đơn vị công tác" value={profile.donVi ?? ''} disabled={loading} onChange={event => change('donVi', event.target.value)} /></> : <>{options.map(item => <label className="admin-toggle-row" key={item.key}><div><strong>{item.title}</strong><p>{item.description}</p></div><input type="checkbox" role="switch" aria-label={item.title} checked={notifications[item.key]} disabled={loading} onChange={event => { setNotifications({ ...notifications, [item.key]: event.target.checked }); setSaved(false); }} /></label>)}</>}<div className="admin-form-footer"><button className="admin-secondary" type="button" disabled={loading} onClick={() => { setDraft(null); setNotifications(settings.notifications); setErrors({}); setSaved(false); setError(undefined); }}>Hủy</button><SaveButton loading={loading} /></div></form></Panel></div></div></>;
}
export function DriverSettingsPage() { return <DriverGate>{data => data.settings ? <Settings settings={data.settings} /> : <StatePanel type="empty" message="Chưa có thông tin cài đặt tài khoản tài xế." />}</DriverGate>; }
