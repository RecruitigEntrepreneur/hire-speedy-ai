import { gunzipSync, strFromU8, strToU8 } from 'fflate';
import { supabase } from '@/integrations/supabase/client';

/**
 * Daten aus PostHog für „Nutzung & Verhalten › Seiten / Aufzeichnungen“ (01.12.2026).
 * Alles läuft über die Function `nutzung-posthog` (nur Admins); der PostHog-Schlüssel bleibt auf dem Server.
 * Erfasst sind nur Website und Aufnahme, nur von Besuchern mit Einwilligung, alle Texte geschwärzt.
 */

export interface SeitenZeile {
  url: string; pfad: string; bereich: 'website' | 'aufnahme' | string;
  besuche: number; besucher: number; wut: number; leer: number;
  scroll_pct: number | null; aktiv_sekunden: number | null; ausgaenge: number | null;
  /** Sitzungen mit dieser Seite (Nenner für „Abbruch“); fehlt bei älteren Antworten. */
  sitzungen?: number | null;
  /** Ladezeit (75. Perzentil): LCP und INP in ms, CLS ohne Einheit. */
  ladezeit?: { lcp: number | null; inp: number | null; cls: number | null; n: number } | null;
}

/** Filter für Seiten, Aufzeichnungen und Herkunft (Etappe C). Leer = alle. `stadt` wie PostHog sie liefert (englisch). */
export interface Filter { land?: string; stadt?: string; kanal?: string; geraet?: string; bereich?: string }

/** Eine Stadt in „Website & Besucher › Besucher“ (16.12.2026); Besucher, Dauer und Ziele fehlen bei älteren Antworten. */
export interface StadtZeile {
  stadt: string; region: string | null; land: string; besuche: number;
  besucher?: number; dauer_sekunden?: number | null; anfragen?: number; demo?: number;
}

export interface Herkunft {
  kennzahlen: { besucher: number; besuche: number; dauer_sekunden: number | null; nur_eine_seite: number | null; wiederkehrer: number | null };
  kanaele: { kanal: string; besuche: number }[];
  laender: { code: string; name: string; besuche: number }[];
  staedte: StadtZeile[];
  regionen?: { land: string; region: string; besuche: number }[];
  geraete: { geraet: string; besuche: number }[];
  sprachen: { sprache: string; besuche: number }[];
  zeiten: { tag: number; stunde: number; besuche: number }[];
  einstieg: { pfad: string; besuche: number }[];
  ziele: { ziel: string; kanal: string; besuche: number }[];
  trichter: { besuche: number; weiter: number; demo: number; anfragen: number };
  wie_erfahren?: { antwort: string; anzahl: number }[];
}

/** Ladezeit-Urteil nach Google-Grenzen (LCP 2,5 s / 4 s, INP 200 / 500 ms, CLS 0,1 / 0,25). */
export function ladezeitUrteil(l: SeitenZeile['ladezeit']): 'gut' | 'mittel' | 'langsam' | null {
  if (!l || !l.n) return null;
  const stufe = (wert: number | null, gut: number, schlecht: number) => (wert == null ? 0 : wert <= gut ? 0 : wert <= schlecht ? 1 : 2);
  const s = Math.max(stufe(l.lcp, 2500, 4000), stufe(l.inp, 200, 500), stufe(l.cls, 0.1, 0.25));
  return s === 0 ? 'gut' : s === 1 ? 'mittel' : 'langsam';
}

export const KANAL_NAME: Record<string, string> = {
  Direct: 'Direkt', 'Organic Search': 'Google & Co.', 'Paid Search': 'Suchanzeigen', 'Organic Social': 'Soziale Netze',
  'Paid Social': 'Social-Anzeigen', Referral: 'Andere Seiten', Email: 'E-Mail', AI: 'KI-Assistent', 'Organic Video': 'Video',
  'Paid Video': 'Video-Anzeigen', 'Cross Network': 'Werbenetz', 'Paid Unknown': 'Anzeigen', 'Paid Shopping': 'Shopping',
  'Organic Shopping': 'Shopping', 'Push': 'Push', 'SMS': 'SMS', 'Audio': 'Audio', 'Unknown': 'Unbekannt', 'Kampagnen-Link': 'Kampagnen-Link',
};

export const ZIEL_NAME: Record<string, string> = {
  stelle_anfragen: 'Stelle anfragen', demo_gebucht: 'Demo gebucht', demo_buchen: 'Demo buchen', headhunter_bewerben: 'Als Headhunter bewerben',
  fuer_headhunter: 'Für Headhunter', anmelden: 'Anmelden', mail: 'Mail', anrufen: 'Anrufen',
};

/** Anteil der Sitzungen, die auf dieser Seite enden, in Prozent (0–100); null ohne gleich gezählten Nenner. */
export function abbruchAnteil(z: Pick<SeitenZeile, 'ausgaenge' | 'sitzungen'>): number | null {
  if (z.ausgaenge == null || !z.sitzungen || z.sitzungen <= 0) return null;
  return Math.min(100, Math.round((z.ausgaenge / z.sitzungen) * 100));
}

export interface HeatPunkt { count: number; pointer_relative_x: number; pointer_y: number; pointer_target_fixed?: boolean }
export interface ScrollStufe { scroll_depth_bucket: number; bucket_count: number; cumulative_count: number }
export interface Heatmap {
  results: (HeatPunkt | ScrollStufe)[];
  fold?: { total_count: number; below_fold_count: number; pct_below_fold: number; median_viewport_height: number };
}

export interface AufzeichnungZeile {
  id: string; start: string; dauer: number; aktiv: number | null; start_url: string | null; klicks: number | null; fehler: number | null;
}

export type HeatTyp = 'click' | 'rageclick' | 'mousemove' | 'scrolldepth';

type Antwort<T> = T & { verbunden: boolean; fehler?: string };

async function aufrufen<T>(body: Record<string, unknown>): Promise<Antwort<T>> {
  const { data, error } = await supabase.functions.invoke('nutzung-posthog', { body });
  if (error) {
    // Function noch nicht ausgerollt oder PostHog-Fehler: wie „nicht verbunden“ behandeln, mit Grund.
    const ctx = (error as { context?: Response }).context;
    const text = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    if (text?.verbunden === true && text?.fehler) return { verbunden: true, fehler: String(text.fehler) } as Antwort<T>;
    return { verbunden: false, fehler: 'Die Function „nutzung-posthog“ antwortet nicht (in dieser Umgebung noch nicht ausgerollt?).' } as Antwort<T>;
  }
  return data as Antwort<T>;
}

export const ladeStatus = () => aufrufen<Record<string, never>>({ action: 'status' });
export const ladeSeiten = (tage: number, filter: Filter = {}) => aufrufen<{ zeilen?: SeitenZeile[] }>({ action: 'seiten', tage, ...filter });
export const ladeHerkunft = (tage: number, filter: Filter = {}) => aufrufen<Partial<Herkunft>>({ action: 'herkunft', tage, ...filter });
export const ladeLive = () => aufrufen<{ gesamt?: number; je?: Record<string, number> }>({ action: 'live' });
export const ladeHeatmap = (url: string, typ: HeatTyp, tage: number, breiteMin: number, breiteMax: number) =>
  aufrufen<Heatmap>({ action: 'heatmap', url, typ, tage, breite_min: breiteMin, breite_max: breiteMax });
export const ladeAufzeichnungen = (tage: number, url?: string, nurAbbrecher = false, filter: Filter = {}) =>
  aufrufen<{ zeilen?: AufzeichnungZeile[] }>({ action: 'aufzeichnungen', tage, url, nur_abbrecher: nurAbbrecher, ...filter });
export const ladeAufzeichnung = (id: string) => aufrufen<{ jsonl?: string }>({ action: 'abspielen', id });
export const loescheAufzeichnung = (id: string) => aufrufen<{ geloescht?: boolean }>({ action: 'loeschen', id });

// ---------------------------------------------------------------------------
// Aufzeichnung entpacken
// ---------------------------------------------------------------------------

// rrweb-Ereignisse haben je Art eine andere Form; hier wird nur gelesen und weitergereicht.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface RrwebEreignis { type: number; timestamp: number; data: any; windowId?: string; cv?: string }

/** posthog-js packt große Teile (cv "2024-10") als gzip in Binär-Zeichenketten. */
function entpacken(wert: unknown): unknown {
  if (typeof wert !== 'string') return wert;
  try {
    return JSON.parse(strFromU8(gunzipSync(strToU8(wert, true))));
  } catch {
    return wert;
  }
}

export function ereignisEntpacken(e: RrwebEreignis): RrwebEreignis {
  if (!e.cv) return e;
  const kopie: RrwebEreignis = { ...e, data: e.data };
  if (e.type === 2) kopie.data = entpacken(e.data);
  else if (e.type === 3 && e.data && e.data.source === 0) {
    kopie.data = { ...e.data };
    for (const k of ['adds', 'removes', 'texts', 'attributes']) kopie.data[k] = entpacken(e.data[k]);
  }
  delete kopie.cv;
  return kopie;
}

/** JSONL der Snapshots → Ereignisse je Fenster, nach Zeit sortiert. Gespielt wird das längste Fenster. */
export function aufzeichnungLesen(jsonl: string): { ereignisse: RrwebEreignis[]; fenster: number } {
  const jeFenster = new Map<string, RrwebEreignis[]>();
  for (const zeile of jsonl.split('\n')) {
    const s = zeile.trim();
    if (!s) continue;
    let roh: unknown;
    try { roh = JSON.parse(s); } catch { continue; }
    let fenster = 'standard';
    let ereignis: unknown = roh;
    if (Array.isArray(roh) && roh.length === 2) { fenster = String(roh[0]); ereignis = roh[1]; }
    else if (roh && typeof roh === 'object' && 'window_id' in (roh as object)) {
      fenster = String((roh as { window_id: string }).window_id);
      ereignis = (roh as { data: unknown }).data;
    }
    const liste = Array.isArray(ereignis) ? ereignis : [ereignis];
    for (const e of liste) {
      if (!e || typeof e !== 'object' || typeof (e as RrwebEreignis).timestamp !== 'number') continue;
      const bisher = jeFenster.get(fenster) ?? [];
      bisher.push(ereignisEntpacken(e as RrwebEreignis));
      jeFenster.set(fenster, bisher);
    }
  }
  const alle = [...jeFenster.values()].sort((a, b) => b.length - a.length);
  const ereignisse = (alle[0] ?? []).sort((a, b) => a.timestamp - b.timestamp);
  return { ereignisse, fenster: jeFenster.size };
}

/** Seitenwechsel in einer Aufzeichnung (Meta-Ereignisse) für die Ereignisliste. */
export function seitenwechsel(ereignisse: RrwebEreignis[]): { sekunde: number; pfad: string }[] {
  const start = ereignisse[0]?.timestamp ?? 0;
  const liste: { sekunde: number; pfad: string }[] = [];
  for (const e of ereignisse) {
    if (e.type !== 4 || !e.data?.href) continue;
    let pfad = String(e.data.href);
    try { pfad = new URL(pfad).pathname; } catch { /* bleibt */ }
    if (liste[liste.length - 1]?.pfad !== pfad) liste.push({ sekunde: Math.round((e.timestamp - start) / 1000), pfad });
  }
  return liste;
}

/** Klicks in schneller Folge (Wutklicks) aus den Maus-Ereignissen: ≥3 Klicks binnen 1 Sekunde. */
export function wutklicks(ereignisse: RrwebEreignis[]): number[] {
  const start = ereignisse[0]?.timestamp ?? 0;
  const klicks = ereignisse.filter((e) => e.type === 3 && e.data?.source === 2 && e.data?.type === 2).map((e) => e.timestamp);
  const treffer: number[] = [];
  for (let i = 2; i < klicks.length; i++) {
    if (klicks[i] - klicks[i - 2] <= 1000 && (treffer.length === 0 || klicks[i] - start - treffer[treffer.length - 1] * 1000 > 3000)) {
      treffer.push(Math.round((klicks[i] - start) / 1000));
    }
  }
  return treffer;
}

/** Lesbarer Name einer Seite: Website-Pfad oder Aufnahme-Schritt. */
const SCHRITTE: Record<string, string> = { start: 'Start (E-Mail)', stelle: 'Stelle', kontakt: 'Kontakt', paket: 'Paket', anfragen: 'Anfragen', rueckfrage: 'Rückfrage' };
const WEBSITE: Record<string, string> = { '/': 'Startseite', '/headhunter': 'Für Headhunter', '/karriere': 'Karriere', '/impressum': 'Impressum', '/datenschutz': 'Datenschutz', '/agb': 'AGB' };

export function seitenName(pfad: string): string {
  const a = /^\/aufnahme\/([a-z-]+)/.exec(pfad);
  if (a) return SCHRITTE[a[1]] ?? a[1];
  const w = /^\/w\/([a-z-]+)$/.exec(pfad);
  if (w) return `Startseite (${w[1]})`;
  return WEBSITE[pfad] ?? pfad;
}

/** Aufnahme-Schritt aus „Wo abgebrochen wird“ → Adresse der Seite in PostHog. */
export function aufnahmeAdresse(schritt: string, herkunft = window.location.origin): string {
  const pfad = schritt === 'code' ? 'start' : schritt;
  return `${herkunft}/aufnahme/${pfad}`;
}

export const sekundenText = (s: number | null | undefined) => {
  if (s == null || !Number.isFinite(s)) return '–';
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
};

// ---------------------------------------------------------------------------
// Abspieler: Konsole, Netzwerk, Zusammenfassung (Etappe F, 01.12.2026)
// ---------------------------------------------------------------------------

export interface KonsolenEintrag { sekunde: number; stufe: string; text: string }
export interface NetzwerkEintrag { sekunde: number; methode: string; pfad: string; status: number | null; dauer: number | null }

/** Konsolen-Meldungen aus der Aufzeichnung (nur Website, nur mit Schalter „Konsole und Netzwerk“). */
export function konsolenEintraege(ereignisse: RrwebEreignis[]): KonsolenEintrag[] {
  const start = ereignisse[0]?.timestamp ?? 0;
  return ereignisse
    .filter((e) => e.type === 6 && e.data?.plugin === 'rrweb/console@1')
    .map((e) => ({
      sekunde: Math.round((e.timestamp - start) / 1000),
      stufe: String(e.data?.payload?.level ?? 'log'),
      text: (Array.isArray(e.data?.payload?.payload) ? e.data.payload.payload : []).map((x: unknown) => String(x)).join(' ').slice(0, 300),
    }));
}

/** Netzwerk-Anfragen aus der Aufzeichnung: nur Adresse (ohne Token), Methode, Status, Dauer – nie Inhalte. */
export function netzwerkEintraege(ereignisse: RrwebEreignis[]): NetzwerkEintrag[] {
  const start = ereignisse[0]?.timestamp ?? 0;
  const liste: NetzwerkEintrag[] = [];
  for (const e of ereignisse) {
    if (e.type !== 6 || e.data?.plugin !== 'rrweb/network@1') continue;
    for (const r of (e.data?.payload?.requests ?? []) as Record<string, unknown>[]) {
      let pfad = String(r.name ?? '');
      try { const u = new URL(pfad); pfad = `${u.host}${u.pathname}`; } catch { /* bleibt */ }
      liste.push({
        sekunde: Math.round(((Number(r.timestamp) || e.timestamp) - start) / 1000),
        methode: String(r.method ?? 'GET'), pfad: pfad.slice(0, 120),
        status: Number(r.responseStatus ?? r.status) || null, dauer: Number(r.duration) ? Math.round(Number(r.duration)) : null,
      });
    }
  }
  return liste;
}

/** Zusammenfassung ohne KI: Wege, Zeit je Seite, Klicks, Wutklicks, Fehler, wo der Besuch endete. */
export function zusammenfassung(ereignisse: RrwebEreignis[]): string[] {
  if (ereignisse.length < 2) return [];
  const gesamt = (ereignisse[ereignisse.length - 1].timestamp - ereignisse[0].timestamp) / 1000;
  const wechsel = seitenwechsel(ereignisse);
  const klicks = ereignisse.filter((e) => e.type === 3 && e.data?.source === 2 && e.data?.type === 2).length;
  const wut = wutklicks(ereignisse).length;
  const fehler = konsolenEintraege(ereignisse).filter((k) => k.stufe === 'error').length;
  const netzFehler = netzwerkEintraege(ereignisse).filter((n) => (n.status ?? 0) >= 400).length;
  const saetze: string[] = [];
  if (wechsel.length > 0) {
    const teile = wechsel.map((w, i) => {
      const bis = i + 1 < wechsel.length ? wechsel[i + 1].sekunde : gesamt;
      return `${seitenName(w.pfad)} (${sekundenText(Math.max(0, bis - w.sekunde))})`;
    });
    saetze.push(`Weg: ${teile.join(' → ')}.`);
    saetze.push(`Endete auf „${seitenName(wechsel[wechsel.length - 1].pfad)}“ nach ${sekundenText(gesamt)}.`);
  } else {
    saetze.push(`Ein Besuch von ${sekundenText(gesamt)} auf einer Seite.`);
  }
  saetze.push(`${klicks} Klick${klicks === 1 ? '' : 's'}${wut ? `, davon ${wut}× Wutklicks` : ''}.`);
  if (fehler || netzFehler) saetze.push(`Technik: ${fehler ? `${fehler} Fehlermeldung${fehler === 1 ? '' : 'en'}` : ''}${fehler && netzFehler ? ', ' : ''}${netzFehler ? `${netzFehler} fehlgeschlagene Anfrage${netzFehler === 1 ? '' : 'n'}` : ''}.`);
  return saetze;
}
