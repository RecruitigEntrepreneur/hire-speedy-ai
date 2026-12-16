import { PLAN, PLAN_START } from './planDaten';

/**
 * Zentrale (Admin › Heute, 09.12.2026): Kennzahlen, Planwerte aus dem Forecast und der Vergleich Ist gegen Plan.
 * Ziel = Best Case, Plan = Real Case, Alarmgrenze = Worst Case (höchstens der Plan).
 */

export type Szenario = 'best' | 'real' | 'worst';
export type KennzahlKey =
  | 'fContacts' | 'fMeetings' | 'fHHContacts' | 'fHHTalks' | 'mailSent' | 'hhMailSent'
  | 'newClients' | 'hhSigned' | 'hhNewTotal' | 'newJobs' | 'subs' | 'interviews' | 'hires' | 'revenue' | 'cash';
export type Quelle = 'plattform' | 'crm' | 'hand';
export type Status = 'erreicht' | 'unter' | 'alarm' | 'offen';

export interface Kennzahl {
  key: KennzahlKey;
  name: string;
  gruppe: 'du' | 'kanal' | 'ergebnis';
  quellen: Quelle[];
  /** summe = wird über die Tage addiert, stand = letzter eingetragener Wert (Kasse) */
  art: 'summe' | 'stand';
  euro?: boolean;
  /** Vorschlag für eine Aufgabe, wenn die Kennzahl auf Alarm steht */
  vorschlag?: string;
}

export const KENNZAHLEN: Kennzahl[] = [
  { key: 'fContacts', name: 'Kunden persönlich ansprechen', gruppe: 'du', quellen: ['hand'], art: 'summe', vorschlag: 'Block für Kunden-Ansprachen in den Kalender legen' },
  { key: 'fMeetings', name: 'Erstgespräche mit Kunden', gruppe: 'du', quellen: ['plattform', 'hand'], art: 'summe', vorschlag: 'Offene Antworten nachfassen und Termine anbieten' },
  { key: 'fHHContacts', name: 'Headhunter ansprechen', gruppe: 'du', quellen: ['hand'], art: 'summe', vorschlag: 'Block für Headhunter-Ansprachen in den Kalender legen' },
  { key: 'fHHTalks', name: 'Gespräche mit Headhuntern', gruppe: 'du', quellen: ['hand'], art: 'summe' },
  { key: 'mailSent', name: 'Firmen per E-Mail angeschrieben', gruppe: 'kanal', quellen: ['crm'], art: 'summe', vorschlag: 'Kampagne im Akquise-CRM prüfen: Menge und Freigaben' },
  { key: 'hhMailSent', name: 'Headhunter per E-Mail angeschrieben', gruppe: 'kanal', quellen: ['crm'], art: 'summe' },
  { key: 'newClients', name: 'Neue Rahmenverträge', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe', vorschlag: 'Geführte Erstgespräche ohne Vertrag nachfassen' },
  { key: 'hhSigned', name: 'Neue Headhunter-Verträge', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe', vorschlag: 'Headhunter in Prüfung freigeben und Verträge gegenzeichnen' },
  { key: 'hhNewTotal', name: 'Neue aktive Headhunter', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe', vorschlag: 'Headhunter mit Vertrag ohne Vorstellung anrufen' },
  { key: 'newJobs', name: 'Neue Stellen', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe', vorschlag: 'Kunden mit Vertrag ohne Stelle ansprechen' },
  { key: 'subs', name: 'Vorstellungen', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe', vorschlag: 'Stellen ohne Vorstellung an passende Headhunter schicken' },
  { key: 'interviews', name: 'Interviews', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe' },
  { key: 'hires', name: 'Besetzungen', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe' },
  { key: 'revenue', name: 'Nettoumsatz', gruppe: 'ergebnis', quellen: ['plattform'], art: 'summe', euro: true },
  { key: 'cash', name: 'Kasse', gruppe: 'ergebnis', quellen: ['hand'], art: 'stand', euro: true },
];
export const kennzahl = (key: KennzahlKey) => KENNZAHLEN.find((k) => k.key === key)!;
export const QUELLE_TEXT: Record<Quelle, string> = { plattform: 'Plattform', crm: 'Akquise-CRM', hand: 'von Hand' };

// --- Datum (immer Ortszeit, als JJJJ-MM-TT) -------------------------------------
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const ausIso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const plusTage = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const wochenStart = (d: Date) => plusTage(d, -((d.getDay() + 6) % 7));
export const monatsStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const monatsEnde = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const werktag = (d: Date) => d.getDay() >= 1 && d.getDay() <= 5;
function werktageImMonat(d: Date) { let n = 0; for (let x = monatsStart(d); x <= monatsEnde(d); x = plusTage(x, 1)) if (werktag(x)) n++; return n; }
export function kalenderwoche(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
}

// --- Plan -----------------------------------------------------------------------
/** Monat 1 = Januar 2027. Vor dem Planstart gelten die Werte des ersten Monats. */
export function planMonatIndex(d: Date) {
  const i = (d.getFullYear() - PLAN_START.jahr) * 12 + (d.getMonth() + 1 - PLAN_START.monat) + 1;
  return Math.min(60, Math.max(1, i));
}
export const vorPlanStart = (d: Date) => d < new Date(PLAN_START.jahr, PLAN_START.monat - 1, 1);
export const planMonat = (key: KennzahlKey, d: Date, s: Szenario): number => (PLAN[s][key] as readonly number[])[planMonatIndex(d) - 1] ?? 0;

/** Planwert für einen Tag: der Monatswert, gleichmäßig auf die Werktage verteilt. */
export function planTag(key: KennzahlKey, d: Date, s: Szenario) {
  if (kennzahl(key).art === 'stand') return planMonat(key, d, s);
  return werktag(d) ? planMonat(key, d, s) / werktageImMonat(d) : 0;
}
/** Planwert für einen Zeitraum (beide Tage eingeschlossen). */
export function planZeitraum(key: KennzahlKey, von: Date, bis: Date, s: Szenario) {
  if (kennzahl(key).art === 'stand') return planMonat(key, bis, s);
  let summe = 0;
  for (let x = von; x <= bis; x = plusTage(x, 1)) summe += planTag(key, x, s);
  return summe;
}

// --- Ist --------------------------------------------------------------------------
/** tag → kennzahl → quelle → wert */
export type Zahlen = Record<string, Partial<Record<KennzahlKey, Partial<Record<Quelle, number>>>>>;

export function istTag(z: Zahlen, key: KennzahlKey, tag: string) {
  const q = z[tag]?.[key];
  return q ? (q.plattform ?? 0) + (q.crm ?? 0) + (q.hand ?? 0) : 0;
}
export function istZeitraum(z: Zahlen, key: KennzahlKey, von: Date, bis: Date) {
  if (kennzahl(key).art === 'stand') {
    // letzter eingetragener Stand bis zum Ende des Zeitraums
    const tage = Object.keys(z).filter((t) => t <= iso(bis) && z[t]?.[key]?.hand != null).sort();
    return tage.length ? z[tage[tage.length - 1]]![key]!.hand! : null;
  }
  let summe = 0;
  for (let x = von; x <= bis; x = plusTage(x, 1)) summe += istTag(z, key, iso(x));
  return summe;
}

export function status(ist: number | null, plan: number, alarm: number): Status {
  if (ist == null) return 'offen';
  if (ist >= plan - 1e-9) return 'erreicht';
  if (ist >= Math.min(plan, alarm) - 1e-9) return 'unter';
  return 'alarm';
}
export const STATUS_TEXT: Record<Status, string> = { erreicht: 'Plan erreicht', unter: 'unter Plan', alarm: 'Alarm', offen: 'kein Wert' };

/** Auf welchem Szenario liegt ihr: Mittel über die Ergebnis-Kennzahlen mit Planwert. */
export function lage(z: Zahlen, von: Date, bis: Date): string | null {
  const keys: KennzahlKey[] = ['newClients', 'hhNewTotal', 'newJobs', 'subs', 'hires'];
  let punkte = 0, n = 0;
  for (const k of keys) {
    const real = planZeitraum(k, von, bis, 'real');
    if (real < 0.5) continue;
    const ist = istZeitraum(z, k, von, bis) ?? 0;
    punkte += ist >= planZeitraum(k, von, bis, 'best') ? 3 : ist >= real ? 2 : ist >= planZeitraum(k, von, bis, 'worst') ? 1 : 0;
    n++;
  }
  if (!n) return null;
  const m = punkte / n;
  return m >= 2.75 ? 'auf Best-Case-Kurs' : m >= 2 ? 'zwischen Real und Best Case' : m >= 1 ? 'zwischen Worst und Real Case' : 'unter dem Worst Case';
}

// --- Anzeige ------------------------------------------------------------------------
const zahl0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const zahl1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export function zeige(key: KennzahlKey, wert: number | null) {
  if (wert == null) return '–';
  if (kennzahl(key).euro) return `${zahl0.format(Math.round(wert))} €`;
  return Number.isInteger(wert) || Math.abs(wert) >= 100 ? zahl0.format(Math.round(wert)) : zahl1.format(wert);
}
export const datumDe = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

// --- Meilensteine aus dem Forecast --------------------------------------------------
export interface Meilenstein { schluessel: string; titel: string; monat: number | null }
export function meilensteine(s: Szenario): Meilenstein[] {
  const m = PLAN[s].meilensteine;
  const euro = (v: number) => `${zahl0.format(v)} €`;
  const liste: Meilenstein[] = [
    { schluessel: 'gmbh', titel: 'GmbH, Marke und Verträge stehen', monat: m.gmbh },
    { schluessel: 'mail_recht', titel: 'Anwalt: Massenversand per E-Mail geklärt', monat: Math.max(1, m.mail - 1) },
    { schluessel: 'mail', titel: 'E-Mail-Kanal startet (Postfächer aufgewärmt)', monat: m.mail },
    { schluessel: 'preseed', titel: `Pre-Seed ${euro(m.preseedBetrag)} auf dem Konto`, monat: m.preseed },
    { schluessel: 'erste_stelle', titel: 'Erste Einstellung im Team (Vertrieb)', monat: m.ersteStelle },
    { schluessel: 'sicherheit', titel: 'Sicherheitsprüfung abgeschlossen', monat: m.sicherheit },
    { schluessel: 'contracting', titel: 'Erster Contracting-Einsatz', monat: m.contracting },
    { schluessel: 'akademie', titel: 'Erste bezahlte Akademie-Gruppe', monat: m.akademie },
    { schluessel: 'schwelle1', titel: 'Schwelle 1: 10 Besetzungen und 40 aktive Headhunter', monat: m.schwelle1 },
    { schluessel: 'pro', titel: 'Matchunt Pro startet', monat: m.pro },
    { schluessel: 'seed', titel: m.seedBetrag ? `Seed-Runde ${euro(m.seedBetrag)}` : 'Seed-Runde', monat: m.seed || null },
    { schluessel: 'schwelle2', titel: 'Schwelle 2: 50 Besetzungen in 12 Monaten', monat: m.schwelle2 },
    { schluessel: 'gewinnzone', titel: 'EBITDA dauerhaft positiv', monat: m.gewinnzone },
  ];
  return liste.filter((x) => x.monat != null && x.monat >= 1).sort((a, b) => a.monat! - b.monat!);
}
export const planMonatText = (monat: number) => `${MONATE[(monat - 1 + PLAN_START.monat - 1) % 12].slice(0, 3)} ${PLAN_START.jahr + Math.floor((monat - 1 + PLAN_START.monat - 1) / 12)}`;
