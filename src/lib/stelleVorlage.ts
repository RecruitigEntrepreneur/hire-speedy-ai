// Stelle aus dem Archiv wieder aktivieren (04.12.2026, Luca): Die neue Stelle ist ein Entwurf, der die ganze
// Aufnahme der alten Stelle mitbringt. Der Kunde geht die normale Aufnahme von Schritt 1 an durch; jede Antwort
// ist vorausgewählt und trägt die Herkunft „vorlage“ (leicht blau markiert, „wie bei Ihrer letzten Stelle“).
// Ändert er etwas, wird daraus wie immer eine eigene Antwort (from: 'answer') und die Markierung verschwindet.
//
// Die Aufnahme liest ihren Zustand aus jobs.intake_payload.draft_state (useClientIntake). Stellen ohne diesen
// Zustand (über den Aufnahme-Link entstanden: der liegt in intake_drafts, für den Kunden nicht lesbar) bekommen
// Eckdaten UND die Antworten des Fragenkatalogs aus den Spalten der veröffentlichten Stelle (katalogAusSpalten,
// Umkehrung von catalogToJobRow). Steht beides da, gilt der gespeicherte Zustand; die Spalten füllen Lücken.
import { EMPTY_BUILT } from '@/lib/intakeMapping';
import { ALL_SLOTS, EMPTY_CATALOG_STATE, chipWert, type BriefSlot } from '@/lib/briefCatalog';

export interface StellenVorlage {
  jobId: string;
  title: string;
  /** geschlossen/besetzt am (ISO), für den Hinweis */
  closedAt: string | null;
  /** Eckdaten der alten Stelle, um „unverändert“ zu erkennen */
  eck: { title: string; location: string; remote_type: string; experience_level: string; industry: string };
}

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Known = Record<string, { value: unknown; from: string } | undefined>;

/** Schlüssel, die nur zur alten Aufnahme gehören: Ort im Ablauf und Zitate aus einer Anzeige. */
const nurAlt = (k: string) => k.startsWith('__') || k.endsWith('__wortlaut');
/** Merker wie „Arbeitsmodell gewählt“ bleiben, wie sie sind. */
const merker = (k: string) => k.includes('__');

/** Antworten der alten Aufnahme als Vorlage: Herkunft „vorlage“, ohne Ablauf-Stand und Anzeigen-Zitate. */
export function alsVorlage(known: Known | null | undefined): Known {
  const out: Known = {};
  for (const [k, v] of Object.entries(known ?? {})) {
    if (!v || nurAlt(k)) continue;
    out[k] = merker(k) ? { ...v } : { value: v.value, from: 'vorlage' };
  }
  return out;
}

const leer = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0);
/** Spalte hiring_urgency → Chip „Bis wann besetzt“. „standard“ war 3–6 Monate ODER flexibel: dann lieber fragen. */
const DRINGLICHKEIT: Record<string, string> = { hot: 'So schnell wie möglich', urgent: 'In 1–3 Monaten' };

/** Wert einer Spalte in der Form, die die Frage selbst ablegt; undefined, wenn er zu keiner Antwort passt. */
function alsAntwort(slot: BriefSlot, roh: unknown, type: 'full-time' | 'freelance'): unknown {
  const chips = (type === 'freelance' && slot.chipsFreelance) || slot.chips;
  if (slot.form === 'chips' && chips?.length) {
    // Nur einen Chip vorauswählen, den es gibt: nichts erfinden
    const treffer = chips.map((c) => chipWert(slot, c)).find((w) => w === roh || String(w) === String(roh).trim());
    return treffer;
  }
  if (slot.store === 'array') {
    const a = (Array.isArray(roh) ? roh : [roh]).map((x) => String(x ?? '').trim()).filter(Boolean);
    return a.length ? a : undefined;
  }
  if (slot.store === 'number') { const n = Number(roh); return Number.isFinite(n) ? n : undefined; }
  if (slot.store === 'bool') return typeof roh === 'boolean' ? roh : undefined;
  if (slot.store === 'json') return typeof roh === 'object' ? roh : undefined;
  const t = String(roh).trim();
  return t || undefined;
}

/** Antworten des Fragenkatalogs aus den Spalten der veröffentlichten Stelle. */
export function katalogAusSpalten(row: Row, type: 'full-time' | 'freelance'): Known {
  const out: Known = {};
  for (const slot of ALL_SLOTS as (BriefSlot & { only?: string })[]) {
    if (!slot.column || (slot.only && slot.only !== type)) continue;
    let roh: unknown = row?.[slot.column];
    if (slot.key === 'remote_days') {
      // Die Spalte zählt Tage vor Ort, die Frage Homeoffice-Tage; „frei wählbar“ steht in einer eigenen Spalte
      if (row?.remote_days_flexible === true) { out[slot.key] = { value: 'frei wählbar', from: 'answer' }; continue; }
      const n = roh === null || roh === undefined ? NaN : Number(roh);
      roh = Number.isFinite(n) ? Math.max(0, 5 - Math.min(5, n)) : undefined;
    }
    if (slot.key === 'hiring_deadline') roh = DRINGLICHKEIT[String(roh ?? '')];
    if (leer(roh)) continue;
    const wert = alsAntwort(slot, roh, type);
    if (!leer(wert)) out[slot.key] = { value: wert, from: 'answer' };
  }
  // Arbeitsmodell und Erfahrung standen in der veröffentlichten Stelle fest: als gewählt zeigen
  if (row?.remote_type) out.remote_type__gewaehlt = { value: true, from: 'answer' };
  if (row?.experience_level) out.experience_level__gewaehlt = { value: true, from: 'answer' };
  return out;
}

/** Entwurfs-Zustand für die Aufnahme und der Hinweis „woher“. */
export function vorlageAusStelle(row: Row): { draftState: Row; vorlage: StellenVorlage } {
  const ds = row?.intake_payload?.draft_state as Row | undefined;
  const type = (ds?.type ?? row?.employment_type) === 'freelance' ? 'freelance' : 'full-time';
  const built: Row = ds?.built
    ? { ...EMPTY_BUILT, ...ds.built }
    : {
      ...EMPTY_BUILT,
      title: row?.title ?? '', company_name: row?.company_name ?? '', location: row?.location ?? '',
      remote_type: row?.remote_type || EMPTY_BUILT.remote_type, experience_level: row?.experience_level || EMPTY_BUILT.experience_level,
      salary_min: row?.salary_min ?? null, salary_max: row?.salary_max ?? null, skills: row?.skills ?? [],
      must_haves: row?.must_haves ?? [], nice_to_haves: row?.nice_to_haves ?? [], industry: row?.industry ?? '',
      description: row?.description ?? '', requirements: row?.requirements ?? '', vacancyReason: row?.vacancy_reason ?? null,
      reportsTo: row?.reports_to ?? null, hiringUrgency: row?.hiring_urgency ?? null,
      benefits: Array.isArray(row?.benefits) ? row.benefits : [],
    };
  const vorlage: StellenVorlage = {
    jobId: String(row?.id ?? ''),
    title: String(built.title || row?.title || ''),
    closedAt: row?.closed_at ?? null,
    eck: {
      title: String(built.title ?? ''), location: String(built.location ?? ''), remote_type: String(built.remote_type ?? ''),
      experience_level: String(built.experience_level ?? ''), industry: String(built.industry ?? ''),
    },
  };
  const dyn: Row = { ...(ds?.dyn ?? {}) };
  // Vollständiger Katalog (Notfall 04.12.2026, Luca): Stellen ohne gespeicherte Aufnahme (z. B. über den Link
  // entstanden) brachten nur { known } mit, die Aufnahme las katalog.conflicts.map und stürzte ab.
  const catalog: Row = { ...EMPTY_CATALOG_STATE, ...(dyn.catalog ?? {}), conflicts: [] };
  // Gespeicherter Zustand vor den Spalten; die Spalten füllen, was dort fehlt (Link-Aufnahme: alles)
  catalog.known = alsVorlage({ ...katalogAusSpalten(row, type), ...(catalog.known ?? {}) });
  const draftState: Row = {
    ...(ds ?? {}),
    type,
    built,
    answers: ds?.answers ?? row?.intake_payload?.briefing_answers ?? {},
    dyn: {
      ...dyn,
      catalog,
      // Keine Spuren einer früheren Anzeige: sonst stünde überall „aus der Anzeige“
      anzeigeText: null,
      anzeigeWerte: {},
      tensionFlags: [],
      vorlage,
    },
  };
  return { draftState, vorlage };
}

/** Steht der Wert noch so da wie in der alten Stelle? (für die Markierung der Eckdaten) */
export const wieVorlage = (vorlage: StellenVorlage | null | undefined, feld: keyof StellenVorlage['eck'], wert: unknown) =>
  !!vorlage && String(wert ?? '').trim() !== '' && String(wert ?? '').trim() === String(vorlage.eck[feld] ?? '').trim();
