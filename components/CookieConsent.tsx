import * as React from 'react';
import { useRouter } from 'next/router';
import { DataProvider, usePlasmicCanvasContext } from '@plasmicapp/host';
import { CONSENT_DAYS, readConsent, consentCookie, type Consent } from '../lib/consent-storage';

type View = 'banner' | 'settings' | 'closed';
type Action = 'accept' | 'reject' | 'settings' | 'save' | 'back' | 'close' | 'toggle-analytics';
type Model = {
  view: View; analytics: boolean; consent: Consent | null; ready: boolean; locale: 'en' | 'lv';
  action: (action: Action) => void; setAnalytics: (value: boolean) => void;
  register: () => () => void;
};
const Context = React.createContext<Model | null>(null);
const EVENT = 'tp:cookie-settings';
export function openCookieSettings() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}
function removeAnalyticsCookies() {
  const host = location.hostname.split('.');
  const domains = ['', ...host.map((_, i) => host.slice(i).join('.')).filter(d => d.includes('.'))];
  for (const item of document.cookie.split(';')) {
    const name = item.split('=')[0].trim();
    if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name)) continue;
    for (const domain of domains) {
      for (const prefix of domain ? ['', '.'] : ['']) {
        document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax; Secure${domain ? '; Domain=' + prefix + domain : ''}`;
      }
    }
  }
}
let analyticsAllowed = false;
let analyticsConfigRequest: Promise<void> | null = null;
function loadAnalytics() {
  if (!analyticsAllowed) {
    if (!analyticsConfigRequest) {
      analyticsConfigRequest = fetch('/api/runtime-config/', { cache: 'no-store' })
        .then(response => { if (!response.ok) throw new Error('Runtime config unavailable'); return response.json(); })
        .then(config => {
          analyticsAllowed = config.environment === 'production' && config.analyticsEnabled === true;
          if (analyticsAllowed && readConsent(document.cookie)?.analytics && !location.pathname.startsWith('/plasmic-host')) loadAnalytics();
        })
        .catch(() => { analyticsConfigRequest = null; });
    }
    return;
  }
  // Recheck consent after the asynchronous configuration request.
  if (!readConsent(document.cookie)?.analytics || location.pathname.startsWith('/plasmic-host')) return;
  if (document.getElementById('tp-google-tag-manager')) return;
  const w = window as any;
  w.dataLayer = w.dataLayer || [];
  // GA4 enhanced measurement already tracks history changes in this container.
  // Do not also emit page_view on routeChangeComplete (that would duplicate views).
  // Consent is queued before the container is loaded; no Google request before grant.
  function gtag(..._args: unknown[]) { w.dataLayer.push(arguments); }
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const script = document.createElement('script');
  script.id = 'tp-google-tag-manager'; script.async = true;
  script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-TJTRVDJM';
  document.head.appendChild(script);
}
const copy = {
  en: { title: 'Your cookie preferences', text: 'We use necessary cookies to remember your choices and dismissed popups. With your permission, Google Analytics helps us understand how our website is used.', necessary: 'Necessary cookies', required: 'Always enabled', necessaryText: 'Remember your cookie preferences and the popups you have closed.', analytics: 'Google Analytics', analyticsText: 'Helps us understand visits and improve the website. Disabled until you agree.', accept: 'Accept all', reject: 'Necessary only', settings: 'Settings', save: 'Save preferences', back: 'Back', close: 'Cancel', reopen: 'Cookie settings', policy: 'Privacy policy' },
  lv: { title: 'Sīkdatņu iestatījumi', text: 'Mēs izmantojam nepieciešamās sīkdatnes, lai atcerētos jūsu izvēles un aizvērtos uznirstošos logus. Ar jūsu piekrišanu Google Analytics palīdz mums saprast, kā tiek izmantota mūsu vietne.', necessary: 'Nepieciešamās sīkdatnes', required: 'Vienmēr ieslēgtas', necessaryText: 'Saglabā jūsu sīkdatņu izvēles un informāciju par aizvērtajiem uznirstošajiem logiem.', analytics: 'Google Analytics', analyticsText: 'Palīdz analizēt apmeklējumus un uzlabot vietni. Izslēgts līdz jūsu piekrišanai.', accept: 'Pieņemt visas', reject: 'Tikai nepieciešamās', settings: 'Iestatījumi', save: 'Saglabāt izvēli', back: 'Atpakaļ', close: 'Atcelt', reopen: 'Sīkdatņu iestatījumi', policy: 'Privātuma politika' }
};
export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const host = router.pathname === '/plasmic-host';
  const [ready, setReady] = React.useState(false);
  const [consent, setConsent] = React.useState<Consent | null>(null);
  const [analytics, setAnalytics] = React.useState(false);
  const [view, setView] = React.useState<View>('closed');
  const [instances, setInstances] = React.useState(0);
  const consentRef = React.useRef<Consent | null>(null);
  const returnFocus = React.useRef<HTMLElement | null>(null);
  const locale = router.asPath.split('/')[1] === 'lv' ? 'lv' : 'en';
  const close = React.useCallback(() => { setView('closed'); returnFocus.current?.focus(); }, []);
  const register = React.useCallback(() => { setInstances(n => n + 1); return () => setInstances(n => n - 1); }, []);
  const save = React.useCallback((value: boolean) => {
    if (host) { setAnalytics(value); close(); return; }
    const wasLoaded = !!document.getElementById('tp-google-tag-manager');
    document.cookie = consentCookie(value);
    const saved = readConsent(document.cookie);
    if (!saved || saved.analytics !== value) return; // Do not enable tracking if preferences cannot be saved.
    consentRef.current = saved; setConsent(saved); setAnalytics(value); close();
    if (value) loadAnalytics();
    else { removeAnalyticsCookies(); if (wasLoaded) window.location.reload(); }
  }, [host, close]);
  const action = React.useCallback((type: Action) => {
    if (type === 'accept') save(true);
    else if (type === 'reject') save(false);
    else if (type === 'save') save(analytics);
    else if (type === 'toggle-analytics') setAnalytics(v => !v);
    else if (type === 'settings') {
      returnFocus.current = document.activeElement as HTMLElement;
      setAnalytics(consentRef.current?.analytics ?? false); setView('settings');
    } else if (type === 'back') { setAnalytics(consentRef.current?.analytics ?? false); setView('banner'); }
    else if (type === 'close') { setAnalytics(consentRef.current?.analytics ?? false); if (consentRef.current) close(); else setView('banner'); }
  }, [save, analytics, close]);
  React.useEffect(() => {
    const current = host ? null : readConsent(document.cookie);
    consentRef.current = current; setConsent(current); setAnalytics(current?.analytics ?? false);
    setView(current ? 'closed' : 'banner'); setReady(true);
    if (!host && current?.analytics) loadAnalytics();
    if (!host && !current?.analytics) removeAnalyticsCookies();
  }, [host]);
  React.useEffect(() => {
    const open = () => action('settings');
    const click = (event: MouseEvent) => {
      const target = (event.target as Element)?.closest?.('[data-cookie-action]');
      if (!target) return;
      const type = target.getAttribute('data-cookie-action') as Action;
      if (!['accept', 'reject', 'settings', 'save', 'back', 'close', 'toggle-analytics'].includes(type)) return;
      event.preventDefault(); action(type);
    };
    window.addEventListener(EVENT, open); document.addEventListener('click', click);
    return () => { window.removeEventListener(EVENT, open); document.removeEventListener('click', click); };
  }, [action, host]);
  React.useEffect(() => {
    const check = () => {
      if (host) return;
      const current = readConsent(document.cookie);
      if (JSON.stringify(current) !== JSON.stringify(consentRef.current)) {
        if (document.getElementById('tp-google-tag-manager') && !current?.analytics) { removeAnalyticsCookies(); location.reload(); return; }
        consentRef.current = current; setConsent(current); setAnalytics(current?.analytics ?? false); setView(current ? 'closed' : 'banner');
        if (current?.analytics) loadAnalytics();
      }
    };
    window.addEventListener('focus', check); const timer = window.setInterval(check, 15000);
    return () => { window.removeEventListener('focus', check); clearInterval(timer); };
  }, [host]);
  const model: Model = { view, analytics, consent, ready, locale, action, setAnalytics, register };
  return <Context.Provider value={model}>{children}{!host && ready && <>
    {!instances && <ConsentPanel fallback />}
  </>}</Context.Provider>;
}
export function ConsentPanel({ children, settings, className, fallback = false, previewScreen = 'banner' }: {
  children?: React.ReactNode; settings?: React.ReactNode; className?: string; fallback?: boolean; previewScreen?: 'banner' | 'settings';
}) {
  const model = React.useContext(Context);
  const canvas = usePlasmicCanvasContext();
  const [editorAnalytics, setEditorAnalytics] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const actionRef = React.useRef(model?.action);
  actionRef.current = model?.action;
  React.useEffect(() => !fallback && model ? model.register() : undefined, [fallback, model?.register]);
  const view = canvas ? previewScreen : model?.view || 'closed';
  const analytics = canvas ? editorAnalytics : model?.analytics ?? false;
  const locale = model?.locale || 'en'; const t = copy[locale];
  React.useEffect(() => {
    if (canvas || view !== 'settings') return;
    const element = root.current; element?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); actionRef.current?.('close'); }
      if (e.key !== 'Tab' || !element) return;
      const nodes = Array.from(element.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(x => !x.hasAttribute('disabled') && x.getClientRects().length);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (!first) { e.preventDefault(); element.focus(); }
      else if (e.shiftKey && (document.activeElement === first || document.activeElement === element)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === element)) { e.preventDefault(); first.focus(); }
    };
    element?.addEventListener('keydown', key); return () => element?.removeEventListener('keydown', key);
  }, [view, canvas]);
  if ((!canvas && !model?.ready) || view === 'closed') return null;
  const button = (type: Action, text: string) => <button type="button" onClick={() => { if (!canvas) model?.action(type); }}>{text}</button>;
  const custom = view === 'settings' ? settings : children;
  return <DataProvider name="cookieConsent" data={{ screen: view, analyticsEnabled: analytics, hasConsent: !!model?.consent, consentDays: CONSENT_DAYS }}>
    {view === 'settings' && !canvas && <div className="tp-cookie-backdrop" aria-hidden="true" />}
    <div ref={root} tabIndex={-1} role={view === 'settings' ? 'dialog' : 'region'} aria-modal={view === 'settings' ? true : undefined} aria-label={t.title} className={[!custom ? 'tp-cookie-panel' : '', className].filter(Boolean).join(' ')} data-cookie-consent-panel="" data-cookie-screen={view}>
      {custom || <><h2>{t.title}</h2><p>{t.text}</p>{view === 'settings' && <>
        <div className="tp-cookie-category"><strong>{t.necessary} — {t.required}</strong><p>{t.necessaryText}</p></div>
        <div className="tp-cookie-category"><label><input type="checkbox" checked={analytics} onChange={e => canvas ? setEditorAnalytics(e.target.checked) : model?.setAnalytics(e.target.checked)} /> {t.analytics}</label><p>{t.analyticsText}</p></div>
      </>}<a href={`/${locale}/policy/`}>{t.policy}</a><div className="tp-cookie-actions">
        {button('accept', t.accept)}{button('reject', t.reject)}{view === 'banner' ? button('settings', t.settings) : <>{button('save', t.save)}{button('close', t.close)}</>}
      </div></>}
    </div>
  </DataProvider>;
}
export function CookieAnalyticsToggle({ className, label = 'Google Analytics' }: { className?: string; label?: string }) {
  const model = React.useContext(Context); const canvas = usePlasmicCanvasContext(); const [value, setValue] = React.useState(false);
  return <label className={className}><input type="checkbox" checked={canvas ? value : model?.analytics ?? false} onChange={e => canvas ? setValue(e.target.checked) : model?.setAnalytics(e.target.checked)} /> {label}</label>;
}
