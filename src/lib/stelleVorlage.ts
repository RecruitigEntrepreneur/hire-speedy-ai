// Stelle aus dem Archiv wieder aktivieren (04.12.2026, Luca): Die neue Stelle ist ein Entwurf, der die ganze
// Aufnahme der alten Stelle mitbringt. Der Kunde geht die normale Aufnahme von Schritt 1 an durch; jede Antwort
// ist vorausgewählt und trägt die Herkunft „vorlage“ (leicht blau markiert, „wie bei Ihrer letzten Stelle“).
// Ändert er etwas, wird daraus wie immer eine eigene Antwort (from: 'answer') und die Markierung verschwindet.
//
// Die Aufnahme liest ihren Zustand aus jobs.intake_payload.draft_state (useClientIntake). Ältere Stellen ohne
// diesen Zustand bekommen die Eckdaten aus den Spalten der Stelle.
import { EMPTY_BUILT } from '@/lib/intakeMapping';
import { EMPTY_CATALOG_STATE } from '@/lib/briefCatalog';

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
  catalog.known = alsVorlage(catalog.known);
  const draftState: Row = {
    ...(ds ?? {}),
    type,
    built,
    answers: ds?.answers ?? {},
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
