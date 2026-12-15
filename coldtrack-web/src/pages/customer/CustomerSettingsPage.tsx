import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AuthField } from '../../components/common/Auth';
import { PageHeading, Panel, StatePanel, Message, ErrorNotice, SaveButton } from '../../components/admin/AdminUI';
import { validateEmail } from '../../auth/validation';
import { useCustomer } from '../../services/CustomerContext';
import type { CustomerSettings } from '../../services/customerTypes';
import { CustomerGate } from './CustomerGate';
function SettingsForm({ settings }: { settings: CustomerSettings }) {
  const { service, refresh } = useCustomer(); const [params, setParams] = useSearchParams(); const tab = params.get('tab') === 'notifications' ? 'notifications' : 'account';
  const [draft, setDraft] = useState<typeof settings.profile | null>(null);
  const profile = draft ?? settings.profile;
  const [notifications, setNotifications] = useState(settings.notifications);
  const [loading, setLoading] = useState(false); const [error, setError] = useState<unknown>(); const [errors, setErrors] = useState<Record<string, string>>({}); const [saved, setSaved] = useState(false);
  const change = (key: 'ten' | 'email' | 'soDienThoai' | 'donVi', value: string) => { setDraft({ ...profile, [key]: value }); setErrors({ ...errors, [key]: '' }); setSaved(false); };
  const cancel = () => { setDraft(null); setNotifications(settings.notifications); setSaved(false); setErrors({}); setError(undefined); };
  const options = [{ key: 'email' as const, title: 'Email', description: 'Nhận thông báo qua email khi đơn được duyệt.' }, { key: 'sms' as const, title: 'SMS', description: 'Nhận cập nhật về yêu cầu vận chuyển của bạn qua SMS.' }, { key: 'temperature' as const, title: 'Cảnh báo nhiệt độ', description: 'Nhận thông báo khi nhiệt độ lô hàng vượt ngưỡng yêu cầu.' }];
  return <><PageHeading title="Cài đặt" subtitle="Quản lý thông tin tài khoản và các kênh nhận thông báo của bạn." /><div className="admin-settings customer-settings"><div className="admin-settings-nav" role="tablist" aria-label="Cài đặt khách hàng">{[{ value: 'account', label: 'Tài khoản' }, { value: 'notifications', label: 'Thông báo' }].map(item => <button key={item.value} role="tab" aria-selected={tab === item.value} disabled={loading} onClick={() => { setParams({ tab: item.value }); setSaved(false); setError(undefined); }}>{item.label}</button>)}</div><div role="tabpanel" aria-label={tab === 'account' ? 'Tài khoản' : 'Thông báo'}><Panel title={tab === 'account' ? 'Thông tin tài khoản' : 'Kênh nhận thông báo'}><form className="admin-form" noValidate onSubmit={async event => { event.preventDefault(); if (loading) return; setError(undefined); setSaved(false); if (tab === 'account') { const next = { ten: profile.ten.trim() ? '' : 'Vui lòng nhập họ và tên.', email: validateEmail(profile.email), soDienThoai: /^(\+84|0)\d{9}$/.test((profile.soDienThoai ?? '').replace(/\s/g, '')) ? '' : 'Vui lòng nhập số điện thoại hợp lệ.' }; setErrors(next); if (Object.values(next).some(Boolean)) return; }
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
  }}><ErrorNotice error={error} /><Message success>{saved && (tab === 'account' ? 'Thông tin tài khoản đã được cập nhật thành công!' : 'Đã lưu cài đặt thông báo.')}</Message>{tab === 'account' ? <><div className="admin-form-grid"><AuthField id="customer-name" label="Họ và tên" value={profile.ten} error={errors.ten} disabled={loading} onChange={event => change('ten', event.target.value)} /><AuthField id="customer-role" label="Vai trò" value="Khách hàng" readOnly /><AuthField id="customer-email" label="Email" type="email" value={profile.email} error={errors.email} disabled={loading} onChange={event => change('email', event.target.value)} /><AuthField id="customer-phone" label="Số điện thoại" type="tel" value={profile.soDienThoai ?? ''} error={errors.soDienThoai} disabled={loading} onChange={event => change('soDienThoai', event.target.value)} /></div><AuthField id="customer-company" label="Công ty" value={profile.donVi ?? ''} disabled={loading} onChange={event => change('donVi', event.target.value)} /></> : <><p className="admin-muted">Chọn cách hệ thống gửi thông báo khi đơn hàng được duyệt hoặc có cảnh báo.</p>{options.map(item => <label className="admin-toggle-row" key={item.key}><div><strong>{item.title}</strong><p>{item.description}</p></div><input type="checkbox" role="switch" aria-label={item.title} checked={notifications[item.key]} disabled={loading} onChange={event => { setNotifications({ ...notifications, [item.key]: event.target.checked }); setSaved(false); }} /></label>)}</>}<div className="admin-form-footer"><button className="admin-secondary" type="button" disabled={loading} onClick={cancel}>Hủy</button><SaveButton loading={loading} /></div></form></Panel></div></div></>;
}
export function CustomerSettingsPage() { return <CustomerGate>{data => data.settings ? <SettingsForm settings={data.settings} /> : <StatePanel type="empty" message="Chưa có thông tin cài đặt tài khoản." />}</CustomerGate>; }
