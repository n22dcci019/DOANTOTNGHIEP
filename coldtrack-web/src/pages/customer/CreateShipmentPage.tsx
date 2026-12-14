import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthField } from '../../components/common/Auth';
import { ActionButton, PageHeading, Panel, KeyValues, Status, StatePanel, Message, ErrorNotice } from '../../components/admin/AdminUI';
import { Drawer } from '../../components/common/Drawer';
import { rangeVi, numberVi, dateVi, temperatureVi } from '../../services/adminTypes';
import { useCustomer } from '../../services/CustomerContext';
import { CustomerError, emptyShipmentForm } from '../../services/customerTypes';
import type { CustomerConfig, CustomerData, ShipmentForm } from '../../services/customerTypes';
import { productDefaults, validateShipmentForm } from '../../services/customerValidation';
import { PRODUCT_CATEGORIES } from '../../rules/productCatalog';
import { CustomerGate } from './CustomerGate';
import './customer.css';
function ShipmentSummary({ values, config }: { values: ShipmentForm; config: CustomerConfig }) {
  const product = config.products.find(item => item.id === values.product); const target = Number(values.target), tolerance = Number(values.tolerance);
  const range = values.target.trim() && values.tolerance.trim() && Number.isFinite(target) && Number.isFinite(tolerance) && tolerance > 0 ? rangeVi(target - tolerance, target + tolerance) : 'Chưa chọn';
  const recRange = product ? rangeVi(product.min ?? product.target - product.tolerance, product.max ?? product.target + product.tolerance) : null;
  return <Panel title="Tóm tắt đơn hàng" actions={<Status label="Nháp" />}><KeyValues items={[[ 'Hành trình', `${config.locations.find(item => item.id === values.pickup)?.label ?? 'Chưa chọn điểm lấy'} → ${config.locations.find(item => item.id === values.delivery)?.label ?? 'Chưa chọn điểm giao'}` ], [ 'Hàng hóa', product ? `${product.label} · ${values.weight && Number.isFinite(Number(values.weight)) ? numberVi(Number(values.weight), 2) : '—'} kg` : 'Chưa chọn' ], ...(product && recRange ? [[ 'Chuẩn khuyến nghị', `${recRange} (${product.sourceType === 'report' ? 'Báo cáo Mục 1.3' : 'Chuẩn quốc tế/TCVN'})` ] as [string, string]] : []), [ 'Đóng gói', values.packaging || 'Chưa chọn' ], [ 'Nhiệt độ mục tiêu', values.target ? temperatureVi(target) : 'Chưa chọn' ], [ 'Dung sai', values.tolerance ? `± ${temperatureVi(tolerance)}` : 'Chưa chọn' ], [ 'Dải nhiệt độ yêu cầu', range ], [ 'Khởi hành dự kiến', values.date && values.time ? dateVi(`${values.date}T${values.time}:00${config.timeZoneOffset}`) : 'Chưa chọn' ]]} /><div className="customer-inline-note">Sau khi gửi, bộ phận điều phối sẽ xem xét và phân công xe lạnh phù hợp.</div></Panel>;
}
function CreateForm({ data, config, preview }: { data: CustomerData; config: CustomerConfig; preview: boolean }) {
  const { service, refresh } = useCustomer(); const navigate = useNavigate();
  const [values, setValues] = useState<ShipmentForm>(() => data.draft ?? emptyShipmentForm());
  const [errors, setErrors] = useState<Record<string, string>>({}); const [error, setError] = useState<unknown>(); const [loading, setLoading] = useState(false);
  const change = (key: keyof ShipmentForm, value: string) => { setValues(previous => ({ ...previous, [key]: value, ...(key === 'product' ? productDefaults(value, config) : {}) })); setErrors(previous => ({ ...previous, [key]: '', ...(key === 'product' || key === 'target' ? { target: '', tolerance: '' } : {}) })); setError(undefined); };
  const field = (key: keyof ShipmentForm, label: string, type = 'text') => <AuthField id={`shipment-${key}`} name={key} label={label} type={type} step={type === 'number' ? 'any' : undefined} value={values[key]} required error={errors[key]} onChange={event => change(key, event.target.value)} />;
  const select = (key: keyof ShipmentForm, label: string, options: { value: string; label: string }[]) => <div className="customer-form-select"><label htmlFor={`shipment-${key}`}><span>{label} <span className="auth-required">*</span></span></label><select id={`shipment-${key}`} name={key} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `shipment-${key}-error` : undefined} value={values[key]} onChange={event => change(key, event.target.value)}><option value="">Chọn {label.toLowerCase()}</option>{options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select>{errors[key] && <p className="auth-error" id={`shipment-${key}-error`} role="alert">{errors[key]}</p>}</div>;
  const send = async (event?: FormEvent) => {
    event?.preventDefault(); if (loading) return;
    const next = validateShipmentForm(values, config, data.now); setErrors(next); setError(undefined);
    if (Object.keys(next).length) { document.getElementById(`shipment-${Object.keys(next)[0]}`)?.focus(); return; }
    setLoading(true);
    try { const result = await service.createShipment(values); await refresh(); navigate('/kh/lo-hang', { replace: true, state: { createdId: result.ma } }); }
    catch (failure) { setError(failure); if (failure instanceof CustomerError) setErrors(failure.fields); }
    finally { setLoading(false); }
  };
  const draft = async () => { if (loading) return; setLoading(true); setError(undefined); try { await service.saveDraft(values); await refresh(); navigate('/kh/tao-lo-hang/xem-lai'); } catch (failure) { setError(failure); } finally { setLoading(false); } };
  const target = Number(values.target), tolerance = Number(values.tolerance);
  const selectedProduct = config.products.find(item => item.id === values.product);
  const recMin = selectedProduct ? (selectedProduct.min ?? selectedProduct.target - selectedProduct.tolerance) : null;
  const recMax = selectedProduct ? (selectedProduct.max ?? selectedProduct.target + selectedProduct.tolerance) : null;
  const isCustomDiff = !!selectedProduct && (values.target !== String(selectedProduct.target) || values.tolerance !== String(selectedProduct.tolerance));
  const applyRecommended = () => {
    if (!selectedProduct) return;
    setValues(previous => ({ ...previous, target: String(selectedProduct.target), tolerance: String(selectedProduct.tolerance) }));
    setErrors(previous => ({ ...previous, target: '', tolerance: '' }));
  };
  const productGroups = PRODUCT_CATEGORIES.map(cat => ({
    ...cat,
    items: config.products.filter(item => item.category === cat.id),
  })).filter(group => group.items.length > 0);
  const uncategorizedProducts = config.products.filter(item => !item.category);
  const productSelect = (
    <div className="customer-form-select">
      <label htmlFor="shipment-product"><span>Loại hàng hóa <span className="auth-required">*</span></span></label>
      <select id="shipment-product" name="product" aria-invalid={!!errors.product} aria-describedby={errors.product ? 'shipment-product-error' : undefined} value={values.product} onChange={event => change('product', event.target.value)}>
        <option value="">Chọn loại hàng hóa</option>
        {productGroups.map(group => (
          <optgroup key={group.id} label={group.label}>
            {group.items.map(item => (
              <option key={item.id} value={item.id}>
                {item.label} ({rangeVi(item.min ?? item.target - item.tolerance, item.max ?? item.target + item.tolerance)})
              </option>
            ))}
          </optgroup>
        ))}
        {uncategorizedProducts.map(item => (
          <option key={item.id} value={item.id}>
            {item.label} ({rangeVi(item.min ?? item.target - item.tolerance, item.max ?? item.target + item.tolerance)})
          </option>
        ))}
      </select>
      {errors.product && <p className="auth-error" id="shipment-product-error" role="alert">{errors.product}</p>}
    </div>
  );
  return <><PageHeading title="Tạo lô hàng mới" subtitle="Nhập thông tin vận chuyển chuỗi lạnh. Yêu cầu sẽ được chuyển đến Điều phối để duyệt và phân công phương tiện." /><div className="customer-form-error"><ErrorNotice error={error} /></div><form aria-label="Tạo lô hàng" id="customer-create-form" className="admin-form" noValidate onSubmit={send}><fieldset disabled={loading} className="customer-create"><div className="customer-create-main"><Panel title="1. Hành trình vận chuyển" actions={<span className="customer-section-required">BẮT BUỘC</span>}><div className="admin-form-grid">{select('pickup', 'Điểm lấy hàng', config.locations.map(item => ({ value: item.id, label: item.label })))}{select('delivery', 'Điểm giao hàng', config.locations.map(item => ({ value: item.id, label: item.label })))}</div><p className="customer-date-note">Điểm giao phải khác điểm lấy hàng.</p></Panel><Panel title="2. Hàng hóa & quy chuẩn" actions={<span className="customer-section-required">BẮT BUỘC</span>}><div className="admin-form-grid">{productSelect}{field('weight', 'Khối lượng (kg)', 'number')}<div className="customer-form-grid-wide">{select('packaging', 'Quy cách đóng gói', config.packaging.map(item => ({ value: item, label: item })))}</div></div></Panel><Panel title="3. Dải nhiệt độ & thời gian" actions={<span className="customer-section-required">BẮT BUỘC</span>}>{selectedProduct && recMin !== null && recMax !== null && (<div className="customer-recommend-card" role="region" aria-label="Nhiệt độ khuyến nghị"><div className="customer-recommend-head"><strong>Nhiệt độ khuyến nghị: {rangeVi(recMin, recMax)}</strong><span className={`customer-recommend-badge ${selectedProduct.sourceType === 'report' ? 'report' : 'web'}`}>{selectedProduct.sourceType === 'report' ? 'Chuẩn báo cáo (Mục 1.3)' : 'Nhiệt độ khuyến nghị (Tham khảo chuẩn quốc tế / TCVN)'}</span></div><p className="customer-recommend-meta">Mục tiêu {temperatureVi(selectedProduct.target)} · Dung sai ± {temperatureVi(selectedProduct.tolerance)}{selectedProduct.standard ? ` · ${selectedProduct.standard}` : ''}</p>{selectedProduct.note && <p className="customer-recommend-note">{selectedProduct.note}</p>}{isCustomDiff && (<div className="customer-recommend-diff"><span>Bạn đang tùy chỉnh khác mức khuyến nghị cho {selectedProduct.label}.</span><button type="button" className="admin-secondary" onClick={applyRecommended}>Áp dụng nhiệt độ khuyến nghị</button></div>)}</div>)}<div className="admin-form-grid">{field('target', 'Nhiệt độ mục tiêu (°C)', 'number')}{field('tolerance', 'Dung sai (± °C)', 'number')}<p className="customer-target-preview customer-form-grid-wide">Dải nhiệt yêu cầu: {values.target.trim() && values.tolerance.trim() && Number.isFinite(target) && Number.isFinite(tolerance) && tolerance > 0 ? rangeVi(target - tolerance, target + tolerance) : 'Chọn loại hàng hoặc nhập mục tiêu và dung sai.'}<br />Giới hạn chấp nhận: {rangeVi(config.temperature.min, config.temperature.max)}.</p>{field('date', 'Ngày khởi hành dự kiến', 'date')}{field('time', 'Giờ khởi hành dự kiến', 'time')}</div><p className="customer-date-note">Mốc hiện tại của dữ liệu: {dateVi(data.now)}. Thời gian khởi hành phải từ mốc này trở đi.</p></Panel><Panel title="4. Ghi chú vận chuyển"><label htmlFor="shipment-notes" className="sr-only">Ghi chú vận chuyển</label><textarea id="shipment-notes" name="notes" aria-invalid={!!errors.notes} aria-describedby={errors.notes ? 'shipment-notes-error' : undefined} value={values.notes} onChange={event => change('notes', event.target.value)} maxLength={config.maxNotesLength} rows={4} placeholder="Nhập yêu cầu bảo quản hoặc hướng dẫn giao nhận…" /><p className="customer-form-count">{numberVi(values.notes.length)}/{numberVi(config.maxNotesLength)}</p>{errors.notes && <p className="auth-error" id="shipment-notes-error" role="alert">{errors.notes}</p>}</Panel><div className="admin-form-footer"><Link className="admin-secondary" to="/kh/lo-hang" aria-disabled={loading} onClick={event => { if (loading) event.preventDefault(); }}>Hủy</Link><button className="admin-secondary" type="button" onClick={() => void draft()} disabled={loading}>Lưu nháp</button><ActionButton type="submit" loading={loading}>Gửi yêu cầu tạo lô hàng</ActionButton></div></div><aside className="customer-create-summary"><ShipmentSummary values={values} config={config} /></aside></fieldset></form>{preview && <Drawer isOpen title="Tóm tắt bản nháp" onClose={() => navigate('/kh/tao-lo-hang')} footer={<><Link className="admin-secondary" to="/kh/tao-lo-hang">Tiếp tục chỉnh sửa</Link><ActionButton type="button" loading={loading} onClick={() => { if (Object.keys(validateShipmentForm(values, config, data.now)).length) { setErrors(validateShipmentForm(values, config, data.now)); navigate('/kh/tao-lo-hang'); } else void send(); }}>Gửi yêu cầu</ActionButton></>}>{data.draft ? <><Message success>Đã lưu bản nháp. Bạn có thể tiếp tục chỉnh sửa trước khi gửi.</Message><ShipmentSummary values={values} config={config} />{values.notes && <p className="admin-muted">{values.notes}</p>}<ErrorNotice error={error} /></> : <StatePanel type="empty" message="Chưa có bản nháp được lưu." />}</Drawer>}</>;
}
export function CreateShipmentPage({ preview = false }: { preview?: boolean }) { return <CustomerGate>{data => data.config ? <CreateForm data={data} config={data.config} preview={preview} /> : <StatePanel type="empty" message="Chưa có cấu hình loại hàng và nhiệt độ để tạo lô hàng." />}</CustomerGate>; }

