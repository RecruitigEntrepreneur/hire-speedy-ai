import type { Auswahl, Ort } from '@/lib/einwilligung';

/**
 * PostHog (EU, Frankfurt) für Website und Aufnahme – nur nach Einwilligung (01.12.2026).
 *
 * - Das Paket wird erst nach der Zustimmung geladen (dynamischer Import). `full/no-external` enthält
 *   Aufzeichnung und Heatmaps selbst und lädt nie fremde Skripte nach.
 * - „Statistik“: Seitenaufrufe, Klicks, Scrolltiefe. „Seite verbessern“: zusätzlich Heatmaps, Klicks ins
 *   Leere und Aufzeichnungen. Texte, Eingaben und Attribute sind immer geschwärzt; Netzwerk wird nie mitgeschnitten.
 * - Zugangs-Tokens verlassen nie den Browser: jede Adresse wird vor dem Senden umgeschrieben
 *   (/start/<token> → /aufnahme/<schritt>), auch in Aufzeichnungen und Heatmap-Daten.
 * - Website und Aufnahme haben getrennte Kennungen (persistence_name): ein Website-Besuch wird nie mit der
 *   späteren Aufnahme verbunden (rote Linie: keine Erkennung einzelner Personen auf der Website).
 * - Kein identify: niemand wird mit Namen oder E-Mail verknüpft.
 * - Ohne Projekt-Schlüssel (VITE_POSTHOG_KEY) passiert gar nichts.
 */

type PostHog = typeof import('posthog-js/full/no-external').default;

const SCHLUESSEL = (import.meta.env.VITE_POSTHOG_KEY as string | undefined) ?? '';
const ERLAUBTE_PARAMETER = /^(quelle|lang|utm_[a-z]+)$/i;

let ph: PostHog | null = null;
let laden: Promise<PostHog | null> | null = null;
let aktuellerOrt: Ort | null = null;
let aufnahmeSchritt = 'start';

/** Schreibt eine Adresse so um, dass kein Zugangs-Token und keine fremden Parameter mitgehen. */
export function adresseOhneToken(roh: string, schritt = aufnahmeSchritt): string {
  if (!roh) return roh;
  let url: URL;
  try {
    url = new URL(roh, typeof window !== 'undefined' ? window.location.origin : 'https://matchunt.ai');
  } catch {
    return roh.replace(/\/(start|aufnahme)\/[^/?#\s]+/g, '/aufnahme/[token]');
  }
  let pfad = url.pathname;
  if (/^\/start\/[^/]+/.test(pfad) || (/^\/aufnahme\/[^/]+/.test(pfad) && !/^\/aufnahme\/(unterschrift-fertig|rueckfrage)\b/.test(pfad))) {
    pfad = `/aufnahme/${schritt}`;
  } else if (/^\/aufnahme\/rueckfrage\//.test(pfad)) {
    pfad = '/aufnahme/rueckfrage';
  } else {
    pfad = pfad.replace(/^\/(t|unterschrift|angebot|vertrag|offer\/view|reference|invite|interview\/[a-z]+)\/[^/]+.*/, '/$1/[token]');
  }
  const behalten = new URLSearchParams();
  url.searchParams.forEach((wert, name) => { if (ERLAUBTE_PARAMETER.test(name)) behalten.set(name, wert.slice(0, 80)); });
  const abfrage = behalten.toString();
  return `${url.origin}${pfad}${abfrage ? `?${abfrage}` : ''}`;
}

const ADRESS_FELD = /(url|pathname|referrer|href)$/i;

/** Alle Adressen in einem Ereignis umschreiben, auch in $set/$set_once und in Heatmap-Daten. */
function saeubern<T extends { event?: string; properties?: Record<string, unknown>; $set?: Record<string, unknown>; $set_once?: Record<string, unknown> } | null>(e: T): T {
  if (!e) return e;
  const felder = (obj?: Record<string, unknown>) => {
    if (!obj) return;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string' && ADRESS_FELD.test(k)) {
        obj[k] = k.endsWith('pathname') ? new URL(adresseOhneToken(v)).pathname : adresseOhneToken(v);
      }
    }
  };
  felder(e.properties);
  felder(e.$set);
  felder(e.$set_once);
  const p = e.properties;
  if (p) {
    for (const k of ['$set', '$set_once'] as const) felder(p[k] as Record<string, unknown> | undefined);
    const heat = p.$heatmap_data as Record<string, unknown[]> | undefined;
    if (heat && typeof heat === 'object') {
      const neu: Record<string, unknown[]> = {};
      for (const [adresse, punkte] of Object.entries(heat)) {
        const ziel = adresseOhneToken(adresse);
        neu[ziel] = [...(neu[ziel] ?? []), ...(Array.isArray(punkte) ? punkte : [])];
      }
      p.$heatmap_data = neu;
    }
    // Fehlermeldungen und Stapel können Adressen mit Zugangsschlüssel enthalten.
    for (const k of ['$exception_list', '$exception_values', '$exception_message'] as const) {
      if (p[k] === undefined) continue;
      const roh = JSON.stringify(p[k]).replace(/\/(start|aufnahme|t|unterschrift|angebot|vertrag)\/[A-Za-z0-9_-]{12,}/g, '/$1/[token]');
      try { p[k] = JSON.parse(roh); } catch { /* bleibt */ }
    }
    if (typeof p.$elements_chain === 'string') {
      p.$elements_chain = p.$elements_chain.replace(/attr__href="[^"]*"/g, (m) => `attr__href="${adresseOhneToken(m.slice(12, -1))}"`);
    }
  }
  return e;
}

async function holen(): Promise<PostHog | null> {
  if (!SCHLUESSEL || typeof window === 'undefined') return null;
  laden ??= import('posthog-js/full/no-external').then((m) => m.default).catch(() => null);
  return laden;
}

/** Nach Zustimmung starten bzw. an die geänderte Wahl anpassen. */
export async function startePostHog(ort: Ort, zwecke: Auswahl, optionen: { umfragen?: boolean; texteSichtbar?: boolean; konsole?: boolean; faden?: boolean } = {}) {
  const posthog = await holen();
  if (!posthog) return;
  const verbessern = zwecke.verbessern;
  // Umfragen (Website: „Wie haben Sie von uns erfahren?“) nur mit „Seite verbessern“ und eingeschaltetem Schalter.
  const umfragen = Boolean(optionen.umfragen && verbessern && ort === 'website');
  // Nur auf der Website (Schalter unter Steuern): Texte in Aufzeichnungen sichtbar, Konsole und Netzwerk mitschneiden.
  // In Aufnahme und Plattform bleibt alles geschwärzt, dort stehen Eingaben und Kandidatendaten.
  const texteSichtbar = Boolean(optionen.texteSichtbar && ort === 'website');
  const konsole = Boolean(optionen.konsole && ort === 'website');
  if (!ph) {
    aktuellerOrt = ort;
    posthog.init(SCHLUESSEL, {
      api_host: 'https://eu.i.posthog.com',
      ui_host: 'https://eu.posthog.com',
      defaults: '2026-06-25',
      persistence: 'localStorage+cookie',
      // Faden (Schalter unter Steuern): Aufnahme nutzt die Kennung der Website, damit Besuch und Anfrage zusammengehören.
      // Ohne Schalter bleiben Website und Aufnahme getrennt.
      persistence_name: optionen.faden && ort === 'aufnahme' ? 'mu_website' : `mu_${ort}`,
      cross_subdomain_cookie: false,
      person_profiles: 'identified_only',
      capture_pageview: 'history_change',
      capture_pageleave: true,
      autocapture: true,
      mask_all_text: true,
      mask_all_element_attributes: true,
      capture_heatmaps: verbessern,
      capture_dead_clicks: verbessern,
      // Ladezeit nach Google-Maß (LCP, INP, CLS, FCP); Netzwerk-Zeiten bleiben aus.
      capture_performance: { web_vitals: true, network_timing: konsole },
      // Fehler-Erfassung (Etappe F): JavaScript-Fehler mit Seite und Browser; Adressen werden wie alles andere bereinigt.
      capture_exceptions: true,
      enable_recording_console_log: konsole,
      disable_session_recording: !verbessern,
      disable_surveys: !umfragen,
      disable_product_tours: true,
      disable_conversations: true,
      advanced_disable_toolbar_metrics: true,
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: texteSichtbar ? '.ph-mask, [data-ph-mask]' : '*',
        recordHeaders: false,
        recordBody: false,
        // Nie null zurückgeben, sonst fehlt der Seitenwechsel in der Aufzeichnung.
        maskCapturedNetworkRequestFn: (anfrage) => ({ ...anfrage, name: adresseOhneToken(anfrage.name) }),
      },
      before_send: (e) => saeubern(e),
      loaded: (instanz) => {
        // Eigene Besuche: Wer auf diesem Gerät als Admin angemeldet war, zählt nicht mit (01.12.2026).
        let intern = false;
        try { intern = localStorage.getItem('mu_intern') === '1'; } catch { /* kein Speicher */ }
        instanz.register(intern ? { bereich: ort, intern: true } : { bereich: ort });
      },
    } as Parameters<PostHog['init']>[1]);
    ph = posthog;
    if (ort === 'website') zieleBeobachten();
    return;
  }
  ph.opt_in_capturing();
  ph.set_config({ capture_heatmaps: verbessern, capture_dead_clicks: verbessern });
  if (verbessern) ph.startSessionRecording(); else ph.stopSessionRecording();
}

/** Widerruf oder keine Zustimmung: nichts mehr senden, Kennung vergessen. */
export function stoppePostHog() {
  if (!ph) return;
  ph.stopSessionRecording();
  ph.opt_out_capturing();
  ph.reset();
}

/**
 * Die Aufnahme hat für alle Schritte dieselbe Adresse. Damit jeder Schritt eine eigene Seite (und Heatmap)
 * bekommt, meldet die Aufnahme ihren Schritt; er ersetzt beim Senden den Token in der Adresse.
 */
const SCHRITT_PFAD: Record<string, string> = { verify: 'start', capture: 'stelle', contact: 'kontakt', packages: 'paket', summary: 'anfragen' };

export function setzeAufnahmeSchritt(schluessel: string) {
  const schritt = SCHRITT_PFAD[schluessel] ?? schluessel;
  if (schritt === aufnahmeSchritt) return;
  aufnahmeSchritt = schritt;
  if (ph && aktuellerOrt === 'aufnahme') ph.capture('$pageview');
}

/**
 * Benannte Klicks (Etappe C, 01.12.2026): Welche Knöpfe ziehen, ohne Texte zu lesen.
 * Erkannt am Ziel des Links (unsere eigene Seitenstruktur) oder an data-ziel; gesendet als „ziel_klick“.
 */
let zieleAn = false;

export function zielAusElement(el: Element | null): string | null {
  const a = el?.closest('[data-ziel],a[href]');
  if (!a) return null;
  const eigenes = a.getAttribute('data-ziel');
  if (eigenes) return /^[a-z_]{2,40}$/.test(eigenes) ? eigenes : null;
  const href = a.getAttribute('href') ?? '';
  if (/^\/(start|aufnahme)(\/|$)/.test(href)) return 'stelle_anfragen';
  if (href.startsWith('/recruiter/onboarding')) return 'headhunter_bewerben';
  if (/^\/headhunter(\/|$|#|\?)/.test(href)) return 'fuer_headhunter';
  if (/^\/(auth|login|anmelden)/.test(href)) return 'anmelden';
  if (href.startsWith('mailto:')) return 'mail';
  if (href.startsWith('tel:')) return 'anrufen';
  return null;
}

function zieleBeobachten() {
  if (zieleAn || typeof document === 'undefined') return;
  zieleAn = true;
  document.addEventListener('click', (e) => {
    const ziel = zielAusElement(e.target instanceof Element ? e.target : null);
    if (ziel && ph) ph.capture('ziel_klick', { ziel });
  }, { capture: true });
}

/** Ziel ohne Klick melden, z. B. nach einer gebuchten Demo. Sendet nur mit Einwilligung. */
export function zielMelden(ziel: string) {
  if (ph && /^[a-z_]{2,40}$/.test(ziel)) ph.capture('ziel_klick', { ziel });
}

/**
 * A/B-Tests (Etappe F): Fassung eines laufenden Tests für diesen Besucher. Ohne Einwilligung oder ohne Test
 * immer „control“ (die bisherige Fassung). Website nutzt: const f = testFassung('startseite-ueberschrift').
 */
export function testFassung(flag: string): string {
  if (!ph) return 'control';
  const v = ph.getFeatureFlag(flag);
  return typeof v === 'string' ? v : v === true ? 'test' : 'control';
}

/** PostHog-Kennung dieses Browsers (nur nach Einwilligung, sonst null). Für den Faden bis zur Besetzung. */
export function phKennung(): string | null {
  try { return ph ? String(ph.get_distinct_id()) : null; } catch { return null; }
}

/**
 * Plattform (Etappe G, 01.12.2026): Messung für angemeldete Kunden und Headhunter – nur mit App-Einwilligung
 * und Schalter „Plattform-Messung“. Person = Nutzer-ID (kein Name, keine E-Mail an PostHog), Rolle als Merkmal.
 * Aufzeichnungen: alles geschwärzt; auf Seiten mit Kandidaten-, Vertrags-, Angebots- oder Rechnungsdaten aus.
 */
const OHNE_AUFZEICHNUNG = /\/(kandidat|kandidaten|candidate|candidates|talent|vertrag|vertraege|contract|angebot|offer|rechnung|rechnungen|invoice|abrechnung|unterschrift|dossier|lebenslauf|cv)(\/|$)/i;
let plattformBeobachtet = false;

export async function startePlattform(userId: string, rolle: string, zwecke: Auswahl) {
  await startePostHog('plattform', zwecke);
  if (!ph) return;
  ph.identify(userId, { rolle });
  ph.register({ rolle });
  const pruefen = () => {
    if (!ph || !zwecke.verbessern) return;
    if (OHNE_AUFZEICHNUNG.test(window.location.pathname)) ph.stopSessionRecording();
    else ph.startSessionRecording();
  };
  pruefen();
  if (!plattformBeobachtet) {
    plattformBeobachtet = true;
    const melden = () => window.setTimeout(pruefen, 0);
    const push = history.pushState.bind(history);
    history.pushState = (...a: Parameters<History['pushState']>) => { push(...a); melden(); };
    const replace = history.replaceState.bind(history);
    history.replaceState = (...a: Parameters<History['replaceState']>) => { replace(...a); melden(); };
    window.addEventListener('popstate', melden);
  }
}
