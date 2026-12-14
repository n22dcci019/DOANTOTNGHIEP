import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, X, Play, Snowflake, Info, CheckCircle2, Mail, Phone, MapPin, Navigation, Lock } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { postLoginDestination } from '../../auth/navigation';
import { landingContent as copy } from '../../content/landing';
import { AuthField, AuthButton, AuthMessage } from '../../components/common/Auth';
import { LandingLogo, SectionHeading, FeatureCard, MockDashboard, ArchitectureNode, ComparisonItem, ProcessStep, FoodRow, TestimonialCard, FAQItem, TrackingResult, LandingArrow } from './LandingBlocks';
import { numberVi } from '../../services/adminTypes';
import type { ProductCategory } from '../../services/customerTypes';
import { PRODUCT_CATEGORIES } from '../../rules/productCatalog';
import type { LandingData, LandingService } from '../../services/landingService';
import type { PublicTracking } from '../../mock/landing';
export function LandingHeader() {
  const { isAuthenticated, currentUser } = useAuth();
  const { state } = useLocation();
  // Keep the sidebar destination while visitors follow section links on this page.
  const [entry] = useState(() => state);
  const [open, setOpen] = useState(false);
  const returnTo = entry?.userId === currentUser.id ? entry.returnTo : undefined;

  return (
    <header className={isAuthenticated ? 'landing-header landing-signed-in' : 'landing-header'}>
      <div className="landing-container">
        <LandingLogo />
        <button
          className="landing-mobile-toggle"
          aria-label={open ? copy.ui.closeMenu : copy.ui.openMenu}
          aria-expanded={open}
          aria-controls="landing-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={23} /> : <Menu size={23} />}
        </button>
        <div
          id="landing-navigation"
          className={`landing-navigation ${open ? 'open' : ''}`}
          onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}
        >
          <nav aria-label={copy.ui.mainMenu}>
            {copy.navigation.map(item => (
              <a key={item.label} href={item.href} onClick={() => setOpen(false)}>{item.label}</a>
            ))}
          </nav>
          {!isAuthenticated && (
            <div className="landing-header-actions">
              <Link className="landing-button landing-button-navy" to="/login">{copy.auth.login}</Link>
              <Link className="landing-button landing-button-outline" to="/register">{copy.auth.register}</Link>
            </div>
          )}
        </div>
        {isAuthenticated && (
          <Link
            className="landing-return landing-button-blue"
            to={postLoginDestination(currentUser.vaiTro, returnTo)}
            title={copy.auth.enter}
            aria-label={copy.auth.enter}
          >
            <ArrowRight size={22} aria-hidden="true" />
          </Link>
        )}
      </div>
    </header>
  );
}
export function HeroSection({ data, loading }: { data: LandingData | null; loading: boolean }) { return <section className="landing-hero" id="trang-chu"><div className="landing-hero-grid" /><div className="landing-container"><div className="landing-hero-copy"><span className="landing-live-pill"><i />{copy.hero.badge}</span><h1>{copy.hero.title}</h1><p>{copy.hero.description}</p><div className="landing-button-row"><a className="landing-button landing-button-blue" href="#tra-cuu">{copy.hero.primary}<LandingArrow /></a><a className="landing-button landing-button-outline" href="#quy-trinh"><Play size={16} />{copy.hero.secondary}</a></div></div>{data?.preview ? <MockDashboard record={data.preview} /> : <div className="landing-demo-placeholder" role="status">{loading ? copy.ui.loading : copy.ui.empty}</div>}</div></section>; }
export function MetricsSection() { return <section className="landing-metrics"><div className="landing-container"><div>{copy.metrics.map(item => <article key={item.value}><strong>{item.value}</strong><p>{item.label}</p></article>)}</div><small>{copy.metricsNote}</small></div></section>; }
export function SolutionsSection({ data }: { data: LandingData | null }) { return <section className="landing-section landing-solutions" id="giai-phap"><div className="landing-container"><SectionHeading title={copy.solutions.title} description={copy.solutions.description} /><div className="landing-solutions-card"><div className="landing-feature-strip">{copy.solutions.cards.map(item => <FeatureCard key={item.title} item={item} />)}</div><div className="landing-solutions-detail"><div><span className="landing-eyebrow">{copy.solutions.eyebrow}</span><h3>{copy.solutions.highlight}</h3><p>{copy.solutions.detail}</p><div className="landing-feature-benefits">{copy.solutions.cards.map(item => <div key={item.title}><CheckCircle2 size={18} /><p>{item.description}</p></div>)}</div></div>{data?.preview ? <MockDashboard record={data.preview} dark /> : <Snowflake size={100} className="landing-solution-empty" />}</div></div></div></section>; }
export function ArchitectureSection() { return <section className="landing-section landing-architecture" id="kien-truc"><div className="landing-container"><SectionHeading {...copy.architecture} /><div className="landing-architecture-diagram"><div className="landing-architecture-side">{copy.architecture.items.slice(0, 3).map(item => <ArchitectureNode key={item.title} item={item} />)}</div><div className="landing-core"><span><Snowflake size={39} /></span><h3>{copy.brand.name}</h3><p>{copy.architecture.core}</p></div><div className="landing-architecture-side">{copy.architecture.items.slice(3).map(item => <ArchitectureNode key={item.title} item={item} />)}</div></div></div></section>; }
export function ComparisonSection() { return <section className="landing-section landing-comparison" id="so-sanh"><div className="landing-container"><SectionHeading {...copy.comparison} /><div className="landing-comparison-grid"><article><h3>{copy.comparison.traditional.title}</h3><ul>{copy.comparison.traditional.items.map(item => <ComparisonItem key={item}>{item}</ComparisonItem>)}</ul></article><article className="positive"><h3>{copy.comparison.coldtrack.title}</h3><ul>{copy.comparison.coldtrack.items.map(item => <ComparisonItem key={item} positive>{item}</ComparisonItem>)}</ul></article></div></div></section>; }
export function ProcessSection() { return <section className="landing-section" id="quy-trinh"><div className="landing-container"><SectionHeading {...copy.process} /><div className="landing-process">{copy.process.steps.map(item => <ProcessStep key={item.number} item={item} />)}</div></div></section>; }
export function TrackingSection({ data, service }: { data: LandingData | null; service: LandingService }) {
  const { isAuthenticated } = useAuth();
  const [code, setCode] = useState(''); const [error, setError] = useState(''); const [loading, setLoading] = useState(false); const [result, setResult] = useState<PublicTracking | null>(null);
  const lookup = async () => { if (loading) return; setResult(null); if (!isAuthenticated) { setError(copy.tracking.loginRequired); return; } if (!code.trim()) { setError(copy.tracking.required); return; } setError(''); setLoading(true); try { const record = await service.lookup(code); if (record) setResult(record); else setError(copy.tracking.notFound); } catch { setError(copy.tracking.error); } finally { setLoading(false); } };
  return <section className="landing-section landing-tracking" id="tra-cuu"><div className="landing-container"><SectionHeading title={copy.tracking.title} description={copy.tracking.description} /><div className="landing-tracking-inner">{!isAuthenticated ? <div className="landing-tracking-gate" role="region" aria-label={copy.tracking.title}><span className="landing-tracking-gate-icon"><Lock size={22} aria-hidden="true" /></span><h3>{copy.tracking.loginRequired}</h3><p>{copy.tracking.loginHint}</p><div className="landing-button-row"><Link className="landing-button landing-button-blue" to="/login">{copy.tracking.loginButton}<LandingArrow /></Link><Link className="landing-button landing-button-outline" to="/register">{copy.auth.register}</Link></div></div> : <><form aria-label={copy.tracking.title} className="landing-tracking-form" noValidate onSubmit={event => { event.preventDefault(); void lookup(); }}><AuthField id="public-tracking-code" label={copy.tracking.label} placeholder={copy.tracking.placeholder} value={code} maxLength={data?.codeMaxLength} error={error} disabled={loading} onChange={event => { setCode(event.target.value); setError(''); setResult(null); }} /><AuthButton type="submit" loading={loading}>{copy.tracking.button}</AuthButton></form>{!!data?.sampleCodes.length && <div className="landing-sample-codes"><span>{data.isLiveSamples ? copy.tracking.ownSamples : copy.tracking.samples}:</span>{data.sampleCodes.map(sample => <button key={sample} type="button" onClick={() => { setCode(sample); setError(''); setResult(null); document.getElementById('public-tracking-code')?.focus(); }}>{sample}</button>)}</div>}{result && <TrackingResult record={result} />}</>}</div></div></section>;
}
export function FoodSection({ data }: { data: LandingData | null }) {
  const [disabled, setDisabled] = useState<string[]>([]);
  const [category, setCategory] = useState<'all' | ProductCategory>('all');
  const products = data?.products ?? [];
  const filtered = category === 'all' ? products : products.filter(item => item.category === category);
  const count = products.filter(item => !disabled.includes(item.id)).length;
  return <section className="landing-section landing-foods" id="nhiet-do"><div className="landing-container landing-foods-grid"><div><SectionHeading title={copy.foods.title} description={copy.foods.description} /><ul>{copy.foods.bullets.map(item => <li key={item}><CheckCircle2 size={18} />{item}</li>)}</ul></div><div><div className="landing-food-panel" aria-label={copy.ui.foodLabel}><header role="presentation"><h3>{copy.foods.panelTitle}</h3><span aria-live="polite">{numberVi(count)} {copy.foods.active}</span></header>{products.length > 0 && (<div className="landing-food-tabs" role="tablist" aria-label="Nhóm hàng hóa"><button type="button" role="tab" aria-selected={category === 'all'} onClick={() => setCategory('all')}>Tất cả ({products.length})</button>{PRODUCT_CATEGORIES.map(cat => (<button key={cat.id} type="button" role="tab" aria-selected={category === cat.id} onClick={() => setCategory(cat.id)}>{cat.shortLabel}</button>))}</div>)}<div className="landing-food-list">{filtered.length ? filtered.map(item => <FoodRow key={item.id} item={item} checked={!disabled.includes(item.id)} onChange={() => setDisabled(previous => previous.includes(item.id) ? previous.filter(value => value !== item.id) : [...previous, item.id])} />) : <p className="landing-empty">{copy.ui.empty}</p>}</div></div><div className="landing-food-notice"><Info size={19} /><div><strong>{copy.foods.noticeTitle}</strong><p>{copy.foods.notice}</p></div></div></div></div></section>;
}
export function TestimonialsSection({ data }: { data: LandingData | null }) { return <section className="landing-section landing-testimonials" id="khach-hang"><div className="landing-container"><SectionHeading {...copy.testimonials} /><div className="landing-testimonial-grid">{data?.testimonials.map(item => <TestimonialCard key={item.id} item={item} />)}</div><p className="landing-mock-note">{copy.testimonials.mock}</p></div></section>; }
export function FAQSection() { return <section className="landing-section landing-faq" id="cau-hoi"><div className="landing-container"><SectionHeading title={copy.faq.title} description={copy.faq.description} /><div className="landing-faq-list">{copy.faq.items.map((item, index) => <FAQItem key={item.id} item={item} initialOpen={index === 0} />)}</div></div></section>; }
export function LocationMapSection() {
  const { lat, lng, address, directionsLabel, iframeTitle } = copy.hubMap;
  const embedUrl = `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  return (
    <section className="landing-section landing-hub-map" id="ban-do">
      <div className="landing-container">
        <SectionHeading eyebrow={copy.hubMap.eyebrow} title={copy.hubMap.title} description={copy.hubMap.description} />
        <div className="landing-hub-map-card">
          <div className="landing-hub-map-bar">
            <div className="landing-hub-map-info">
              <MapPin size={18} aria-hidden="true" />
              <div>
                <strong>{address}</strong>
                <small>{lat.toFixed(4)}, {lng.toFixed(4)}</small>
              </div>
            </div>
            <a className="landing-button landing-button-blue" href={directionsUrl} target="_blank" rel="noopener noreferrer">
              <Navigation size={16} aria-hidden="true" />
              {directionsLabel}
            </a>
          </div>
          <div className="landing-hub-map-frame">
            <iframe
              title={iframeTitle}
              src={embedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </section>
  );
}
export function ClosingSection() {
  const { isAuthenticated } = useAuth();
  return (
    <section className="landing-closing">
      <div className="landing-container">
        <div>
          <h2>{copy.cta.title}</h2>
          {!isAuthenticated && <p>{copy.cta.description}</p>}
          <div className="landing-button-row">
            {!isAuthenticated && (
              <Link className="landing-button landing-button-white" to="/register">{copy.cta.primary}<LandingArrow /></Link>
            )}
            <a className="landing-button landing-button-glass" href="#tra-cuu">{copy.cta.secondary}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
export function LandingFooter() { return <footer className="landing-footer" id="lien-he"><div className="landing-container"><div className="landing-footer-grid"><div><LandingLogo /><p>{copy.footer.description}</p></div>{copy.footer.columns.map(column => <div key={column.title}><h3>{column.title}</h3>{column.links.map(link => <a href={link.href} key={link.label}>{link.label}</a>)}</div>)}<div><h3>{copy.footer.contactTitle}</h3><a href={`tel:${copy.footer.phone.replaceAll(' ', '')}`}><Phone size={15} />{copy.footer.phone}</a><a href={`mailto:${copy.footer.email}`}><Mail size={15} />{copy.footer.email}</a><small>{copy.footer.contactNote}</small></div></div><div className="landing-footer-bottom"><span>© {new Date().getFullYear()} {copy.footer.copyright}</span><span>{copy.footer.bottom}</span></div></div></footer>; }
export function LandingLoadMessage({ error, retry }: { error: boolean; retry: () => void }) { return error ? <div className="landing-container landing-load-error"><AuthMessage>{copy.ui.loadError}</AuthMessage><button className="landing-button landing-button-outline" onClick={retry}>{copy.ui.retry}</button></div> : null; }

