import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Bell, Check, CheckCircle2, ChevronDown, Globe, MapPin, Network, Satellite, ShieldCheck, Snowflake, Star, Thermometer, Truck, Wifi, FileText, Radio, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { landingContent as copy } from '../../content/landing';
import type { ProductPreset } from '../../services/customerTypes';
import type { PublicTracking, Testimonial } from '../../mock/landing';
import { rangeVi, temperatureVi, numberVi, dateVi } from '../../services/adminTypes';
import { Badge } from '../../components/common/Badge';
import { trangThaiNhietDo } from '../../rules/nhietDo';
const icons: Record<string, LucideIcon> = { activity: Activity, bell: Bell, check: CheckCircle2, file: FileText, globe: Globe, network: Network, pin: MapPin, satellite: Satellite, sensor: Radio, thermometer: Thermometer, truck: Truck };
export function LandingIcon({ name, size = 22 }: { name: string; size?: number }) { const Icon = icons[name] ?? Snowflake; return <Icon size={size} aria-hidden="true" />; }
export function LandingLogo() { return <Link to="/" className="landing-logo" aria-label={copy.brand.name}><span><Snowflake size={22} /></span><strong>{copy.brand.first}<b>{copy.brand.last}</b></strong></Link>; }
export function SectionHeading({ title, description, eyebrow }: { title: string; description?: string; eyebrow?: string }) { return <div className="landing-section-heading">{eyebrow && <span className="landing-eyebrow">{eyebrow}</span>}<h2>{title}</h2>{description && <p>{description}</p>}</div>; }
export function FeatureCard({ item }: { item: { icon: string; title: string; description: string } }) { return <article className="landing-feature-card"><span className="landing-icon-box"><LandingIcon name={item.icon} /></span><div><h3>{item.title}</h3><p>{item.description}</p></div></article>; }
export function ProcessStep({ item }: { item: { number: string; icon: string; title: string; description: string } }) { return <article className="landing-process-step"><div><span>{item.number}</span><LandingIcon name={item.icon} size={26} /></div><h3>{item.title}</h3><p>{item.description}</p></article>; }
export function TestimonialCard({ item }: { item: Testimonial }) { return <figure className="landing-testimonial"><div className="landing-stars" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <Star size={15} key={index} fill="currentColor" />)}</div><h3>{item.title}</h3><blockquote>“{item.quote}”</blockquote><figcaption><span>{item.initials}</span><div><strong>{item.name}</strong><small>{item.role}</small></div></figcaption></figure>; }
export function FAQItem({ item, initialOpen = false }: { item: { id: string; question: string; answer: string | null }; initialOpen?: boolean }) { const [open, setOpen] = useState(initialOpen); return <article className="landing-faq-item"><h3><button id={`faq-trigger-${item.id}`} aria-expanded={open} aria-controls={`faq-panel-${item.id}`} onClick={() => setOpen(!open)}>{item.question}<ChevronDown size={20} style={{ transform: open ? 'rotate(180deg)' : undefined }} /></button></h3><div id={`faq-panel-${item.id}`} role="region" aria-labelledby={`faq-trigger-${item.id}`} hidden={!open}>{item.answer ?? copy.faq.pending}</div></article>; }
export function FoodRow({ item, checked, onChange }: { item: ProductPreset; checked: boolean; onChange: () => void }) {
  const min = item.min ?? item.target - item.tolerance;
  const max = item.max ?? item.target + item.tolerance;
  return (
    <div className="landing-food-row">
      <span className="landing-food-icon"><Snowflake size={19} /></span>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <strong>{item.label}</strong>
          {item.sourceType && (
            <span className={`landing-food-badge ${item.sourceType === 'report' ? 'report' : 'web'}`}>
              {item.sourceType === 'report' ? 'Chuẩn báo cáo' : 'Khuyến nghị'}
            </span>
          )}
        </div>
        <small>{copy.foods.range}: {rangeVi(min, max)}</small>
        {item.standard && <small className="landing-food-standard">{item.standard}</small>}
      </div>
      <label className="landing-switch">
        <input type="checkbox" role="switch" checked={checked} onChange={onChange} aria-label={`${copy.foods.switchLabel} ${item.label}`} />
        <span aria-hidden="true" />
      </label>
    </div>
  );
}
export function MockDashboard({ record, dark = false }: { record: PublicTracking; dark?: boolean }) {
  return <div className={`landing-dashboard ${dark ? 'dark' : ''}`} aria-label={copy.hero.mockLabel}><header role="presentation"><div className="landing-window-dots" aria-hidden="true"><i /><i /><i /></div><span>{dark ? copy.solutions.telemetryTitle : copy.hero.mockUrl}</span><small><Wifi size={12} />{copy.solutions.connected}</small></header><div className="landing-dashboard-body"><div className="landing-dashboard-data"><span className="landing-eyebrow">{copy.hero.code}</span><div className="landing-dashboard-code"><strong>{record.code}</strong><Badge label={record.status} /></div><p>{copy.hero.product}: {record.product}</p><div className="landing-dashboard-temp"><small>{copy.hero.temperature}</small><strong>{temperatureVi(record.temperature)}</strong><Badge label={record.temperature != null ? trangThaiNhietDo(record.temperature, record.min, record.max) : record.status} /><p>{copy.hero.range}: {rangeVi(record.min, record.max)}</p></div><div className="landing-dashboard-meta"><div><small>{copy.hero.eta}</small><strong>{dateVi(record.eta)}</strong></div><div><small>{copy.hero.journey}</small><strong>{record.origin} → {record.destination}</strong></div></div><div className="landing-progress" aria-label={copy.hero.progress}>{record.milestones.map((milestone, index) => <div key={milestone.title} className={milestone.done ? 'done' : ''}><span>{milestone.done ? <Check size={13} /> : numberVi(index + 1)}</span><small>{milestone.title}</small></div>)}</div></div><div className="landing-map"><div className="landing-map-grid" /><svg viewBox="0 0 500 350" role="img" aria-label={copy.hero.map}><path d="M90 75 C230 70 210 130 260 170 S330 230 410 280" fill="none" stroke="#93c5fd" strokeWidth="4" strokeDasharray="8 7" /><circle cx="90" cy="75" r="7" fill="#2563eb" /><circle cx="410" cy="280" r="7" fill="#2563eb" /></svg><span className="landing-map-origin">{record.origin}</span><span className="landing-map-destination">{record.destination}</span><div className="landing-map-truck"><Truck size={23} /><span>{temperatureVi(record.temperature)}</span></div><div className="landing-map-caption"><MapPin size={15} />{record.location}<small>{copy.hero.mapNote}</small></div></div></div></div>;
}
export function TrackingResult({ record }: { record: PublicTracking }) { return <article className="landing-tracking-result" aria-label={copy.tracking.result}><header role="presentation"><div><small>{record.isLive ? copy.tracking.live : copy.tracking.mock}</small><h3>{record.code}</h3><p>{record.product}</p></div><div><strong>{temperatureVi(record.temperature)}</strong><Badge label={record.temperature != null ? trangThaiNhietDo(record.temperature, record.min, record.max) : record.status} /></div></header><ol aria-label={copy.tracking.timeline}>{record.milestones.map(item => <li key={item.title} className={item.done ? 'done' : ''}><span>{item.done ? <Check size={14} /> : <Truck size={14} />}</span><div><h4>{item.title}</h4><p>{dateVi(item.time)} · {item.location}{item.temperature != null && <> · {temperatureVi(item.temperature)}</>}</p></div></li>)}</ol><footer><ShieldCheck size={16} />{copy.tracking.range}: {rangeVi(record.min, record.max)}</footer></article>; }
export function ComparisonItem({ positive, children }: { positive?: boolean; children: string }) { return <li><span>{positive ? <Check size={17} /> : <X size={17} />}</span><p>{children}</p></li>; }
export function ArchitectureNode({ item }: { item: { icon: string; title: string; description: string } }) { return <article className="landing-architecture-node"><span className="landing-icon-box"><LandingIcon name={item.icon} /></span><div><h3>{item.title}</h3><p>{item.description}</p></div></article>; }
export function LandingArrow() { return <ArrowRight size={17} aria-hidden="true" />; }

