import type { Auswahl, Werkzeuge } from './einwilligung';

/**
 * Zusätzliche Werkzeuge NUR auf der Website (01.12.2026), jeweils nur mit passender Einwilligung und nur,
 * wenn unter Nutzung & Verhalten › Steuern eingeschaltet:
 *   Statistik → Google Analytics 4 · Seite verbessern → Microsoft Clarity · Marketing → LinkedIn Insight Tag,
 *   Google Ads, Meta Pixel.
 * Nie in der Aufnahme oder Plattform: Dort stehen Zugangsschlüssel in Adressen, die fremde Skripte mitlesen würden.
 * Ein Widerruf lädt die Seite neu, damit nichts weiterläuft.
 */

const geladen = new Set<string>();
const KENNUNG = /^[A-Za-z0-9-]{3,40}$/;

function skript(src: string, id: string) {
  if (geladen.has(id) || typeof document === 'undefined') return;
  geladen.add(id);
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  s.dataset.mu = id;
  document.head.appendChild(s);
}

type Fenster = Window & {
  dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; clarity?: ((...a: unknown[]) => void) & { q?: unknown[] };
  _linkedin_partner_id?: string; _linkedin_data_partner_ids?: string[]; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown; callMethod?: (...a: unknown[]) => void };
  _fbq?: unknown;
};

function gtagBereit(w: Fenster) {
  w.dataLayer = w.dataLayer ?? [];
  // eslint-disable-next-line prefer-rest-params
  w.gtag = w.gtag ?? function gtag() { w.dataLayer!.push(arguments); };
}

/** Lädt, was Wahl und Schalter erlauben. Gibt zurück, ob etwas Fremdes läuft (für den Widerruf). */
export function zusatzStarten(zwecke: Auswahl, w: Werkzeuge): boolean {
  if (typeof window === 'undefined') return false;
  const f = window as Fenster;

  const ga4 = w.ga4?.kennung;
  const ads = w.werbung?.google_ads;
  if ((zwecke.statistik && ga4 && KENNUNG.test(ga4)) || (zwecke.marketing && ads && KENNUNG.test(ads))) {
    gtagBereit(f);
    f.gtag!('consent', 'default', {
      analytics_storage: zwecke.statistik ? 'granted' : 'denied',
      ad_storage: zwecke.marketing ? 'granted' : 'denied',
      ad_user_data: zwecke.marketing ? 'granted' : 'denied',
      ad_personalization: 'denied',
    });
    f.gtag!('js', new Date());
    if (zwecke.statistik && ga4 && KENNUNG.test(ga4)) f.gtag!('config', ga4, { allow_google_signals: false });
    if (zwecke.marketing && ads && KENNUNG.test(ads)) f.gtag!('config', ads);
    skript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent((zwecke.statistik && ga4) || ads || '')}`, 'gtag');
  }

  const clarity = w.clarity?.kennung;
  if (zwecke.verbessern && clarity && KENNUNG.test(clarity)) {
    f.clarity = f.clarity ?? Object.assign((...a: unknown[]) => { (f.clarity!.q = f.clarity!.q ?? []).push(a); }, {});
    f.clarity('consent');
    skript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`, 'clarity');
  }

  const linkedin = w.linkedin?.kennung;
  if (zwecke.marketing && linkedin && /^\d{3,12}$/.test(linkedin)) {
    f._linkedin_partner_id = linkedin;
    f._linkedin_data_partner_ids = [...(f._linkedin_data_partner_ids ?? []), linkedin];
    skript('https://snap.licdn.com/li.lms-analytics/insight.min.js', 'linkedin');
  }

  const meta = w.werbung?.meta_pixel;
  if (zwecke.marketing && meta && /^\d{6,20}$/.test(meta)) {
    if (!f.fbq) {
      const fbq = Object.assign((...a: unknown[]) => {
        if (fbq.callMethod) fbq.callMethod(...a); else fbq.queue!.push(a);
      }, { queue: [] as unknown[], loaded: true, version: '2.0', push: undefined as unknown, callMethod: undefined as undefined | ((...a: unknown[]) => void) });
      fbq.push = fbq;
      f.fbq = fbq;
      f._fbq = fbq;
    }
    f.fbq('consent', 'grant');
    f.fbq('init', meta);
    f.fbq('track', 'PageView');
    skript('https://connect.facebook.net/en_US/fbevents.js', 'meta');
  }

  return geladen.size > 0;
}

/** Läuft schon etwas Fremdes? Dann muss ein Widerruf die Seite neu laden. */
export const zusatzLaeuft = () => geladen.size > 0;
