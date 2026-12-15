import { useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Einwilligung für Website und Aufnahme (01.12.2026, Design aus dem Website-Labor vom 24.11.).
 *
 * Eine Wahl gilt für ganz matchunt.ai: Cookie `mu_einwilligung` (notwendig, um die Wahl zu merken).
 * Website fragt beim ersten Besuch; die Aufnahme fragt nicht (Variante C) und zeigt nur über
 * „Cookie-Einstellungen“ im Fuß die Einstellungen zum Ändern oder Widerrufen.
 *
 * Jede Wahl wird zusätzlich ohne Namen und ohne IP gespeichert (usage_consents): zufällige
 * Einwilligungs-ID, Fassung, Zwecke, Ort, Sprache, Zeit. Das ist der Nachweis nach Art. 7 Abs. 1 DSGVO
 * und die Grundlage für „Website & Besucher › Einwilligungen“.
 *
 * Fremde Dienste (PostHog) starten nur über `lib/posthog.ts`, und nur mit gespeicherter Zustimmung.
 */

export const ZWECKE = ['statistik', 'verbessern', 'marketing'] as const;
export type Zweck = (typeof ZWECKE)[number];
export type Auswahl = Record<Zweck, boolean>;
export type Ort = 'website' | 'aufnahme' | 'plattform';
export type Aktion = 'alle' | 'keine' | 'auswahl';

/**
 * Fassung 2 (01.12.2026): dritter Zweck „Marketing“. Eine Wahl aus Fassung 1 bleibt für Statistik und
 * „Seite verbessern“ gültig; nach Marketing wird einmal nachgefragt, und nur, wenn ein Marketing-Werkzeug an ist.
 */
export const FASSUNG = 2;
export const COOKIE = 'mu_einwilligung';
const EREIGNIS = 'mu-einwilligung';
const EREIGNIS_ZENTRALE = 'mu-zentrale-oeffnen';
const LAUFZEIT = 60 * 60 * 24 * 365;

export interface Einwilligung { id: string; fassung: number; zeit: string; zwecke: Auswahl }

export const nichts = (): Auswahl => ({ statistik: false, verbessern: false, marketing: false });
/** „Alle akzeptieren“: Marketing nur, wenn es überhaupt ein Marketing-Werkzeug gibt. */
export const alles = (w: Werkzeuge = {}): Auswahl => ({ statistik: true, verbessern: true, marketing: marketingAktiv(w) });

function rohCookie(): string {
  if (typeof document === 'undefined') return '';
  const teil = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE}=`));
  return teil ? teil.slice(COOKIE.length + 1) : '';
}

/** Gespeicherte Einwilligung der aktuellen Fassung, sonst null (dann wird gefragt). */
export function deuten(roh: string): Einwilligung | null {
  if (!roh) return null;
  try {
    const e = JSON.parse(decodeURIComponent(roh)) as Einwilligung;
    if ((e?.fassung !== FASSUNG && e?.fassung !== 1) || typeof e.id !== 'string' || !e.zwecke) return null;
    return { ...e, zwecke: { statistik: Boolean(e.zwecke.statistik), verbessern: Boolean(e.zwecke.verbessern), marketing: Boolean(e.zwecke.marketing) } };
  } catch {
    return null;
  }
}

/** Aktuell gespeicherte Einwilligung (nur im Browser). */
export const aktuelle = () => deuten(rohCookie());

function abonnieren(neu: () => void) {
  window.addEventListener(EREIGNIS, neu);
  return () => window.removeEventListener(EREIGNIS, neu);
}

/** Roh-Wert des Cookies als stabile Zeichenkette; mit `deuten` wird daraus die Einwilligung. */
export function useEinwilligungRoh(): string {
  return useSyncExternalStore(abonnieren, rohCookie, () => '');
}

/** Kurze, gut vorlesbare ID wie „4F2A-91C3“. */
export function neueId(): string {
  const zufall = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(16).slice(2) + Date.now().toString(16);
  return zufall.replace(/-/g, '').slice(0, 8).toUpperCase().replace(/^(.{4})/, '$1-');
}

/** Wahl speichern: Cookie setzen, Nachweis schreiben, alle Bausteine benachrichtigen. */
export function speichern(zwecke: Auswahl, ort: Ort, sprache: string, aktion: Aktion): Einwilligung {
  const alt = aktuelle();
  const e: Einwilligung = { id: alt?.id ?? neueId(), fassung: FASSUNG, zeit: new Date().toISOString(), zwecke };
  const sicher = window.location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(e))}; path=/; max-age=${LAUFZEIT}; samesite=lax${sicher}`;
  // Die Abfrage ist ein „thenable“, kein Promise: erst einpacken, dann Fehler schlucken.
  // Der Nachweis darf die Seite nie aufhalten.
  try {
    void Promise.resolve((supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => PromiseLike<unknown>)('nutzung_einwilligung_speichern', {
      p_id: e.id, p_fassung: FASSUNG, p_statistik: zwecke.statistik, p_verbessern: zwecke.verbessern,
      p_aktion: aktion, p_ort: ort, p_sprache: sprache.slice(0, 8), p_marketing: zwecke.marketing,
    })).catch(() => undefined);
  } catch { /* ebenso */ }
  window.dispatchEvent(new Event(EREIGNIS));
  return e;
}

/** Öffnet die Einstellungen (Fuß-Link „Cookie-Einstellungen“). */
export const zentraleOeffnen = () => window.dispatchEvent(new Event(EREIGNIS_ZENTRALE));

export function beimOeffnen(auf: () => void) {
  window.addEventListener(EREIGNIS_ZENTRALE, auf);
  return () => window.removeEventListener(EREIGNIS_ZENTRALE, auf);
}

/** Sprache der Seite (Website setzt <html lang>, die App ebenso), auf unsere vier Textsprachen gekürzt. */
export function seitenSprache(): 'de' | 'en' | 'sv' | 'nb' {
  const lang = (typeof document !== 'undefined' ? document.documentElement.lang : '').toLowerCase();
  if (lang.startsWith('en')) return 'en';
  if (lang.startsWith('sv')) return 'sv';
  if (lang.startsWith('nb') || lang.startsWith('no') || lang.startsWith('nn')) return 'nb';
  return 'de';
}

/**
 * Eingeschaltete Werkzeuge (Nutzung & Verhalten › Steuern) mit ihren öffentlichen Kennungen.
 * Einmal je Seitenaufruf vom Server; ohne Antwort gilt: nichts Zusätzliches.
 */
export interface Werkzeuge {
  clarity?: { kennung?: string | null };
  ga4?: { kennung?: string | null };
  linkedin?: { kennung?: string | null };
  werbung?: { google_ads?: string | null; meta_pixel?: string | null };
  umfragen?: Record<string, never>;
  chat?: Record<string, never>;
  plattform?: Record<string, never>;
  mails?: Record<string, never>;
  ohne_einwilligung?: Record<string, never>;
  texte_sichtbar?: Record<string, never>;
  konsole?: Record<string, never>;
  faden?: Record<string, never>;
}

let werkzeugeLaden: Promise<Werkzeuge> | null = null;
export function ladeWerkzeuge(): Promise<Werkzeuge> {
  werkzeugeLaden ??= Promise.resolve((supabase.rpc as unknown as (f: string) => PromiseLike<{ data: unknown }>)('nutzung_werkzeuge_oeffentlich'))
    .then((r) => (r?.data ?? {}) as Werkzeuge)
    .catch(() => ({}));
  return werkzeugeLaden;
}

export const marketingAktiv = (w: Werkzeuge) => Boolean(w.linkedin?.kennung || w.werbung?.google_ads || w.werbung?.meta_pixel);

/** App-Einwilligung (Plattform) über „Datenschutz-Einstellungen“ im Profilmenü öffnen. */
export const APP_EINWILLIGUNG_EREIGNIS = 'mu-app-einwilligung';
export const appEinwilligungOeffnen = () => window.dispatchEvent(new Event(APP_EINWILLIGUNG_EREIGNIS));
