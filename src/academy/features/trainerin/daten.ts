// W10 Ansicht der Trainerin: Daten (Migration 20261210190100_academy_trainerin.sql).
// Lesen über Funktionen, die die Trainerin je Gruppe prüfen. Rückmeldung und Status der Stücke laufen über
// die Funktionen des Übungsmandats (W5), Bestätigungen über die der Fähigkeiten (W22), Entscheidungen über
// die der Eignung (W12). Andere Funktionen werden nicht importiert: fehlt eine, bleibt ihr Bereich leer.
import { useQueries, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { datum, db, unwrap } from '../../lib/gruppe';

// ---------- Gruppen und Übersicht ----------
export interface TrGruppe {
  id: string; name: string; starts_on: string | null; ends_on: string | null;
  status: 'geplant' | 'laeuft' | 'beendet'; woche: number | null; teilnehmende: number;
}
export interface TrGruppen { name: string | null; gruppen: TrGruppe[] }

export interface Person {
  user_id: string;
  name: string;
  module_bestanden: number | null;
  abgaben_eingereicht: number | null;
  trainings_versuche: number | null;
  trainings_bestaetigt: number | null;
  faehigkeiten_bestaetigt: number | null;
  faehigkeiten_offen: number | null;
  zuletzt_aktiv: string | null;
  tage_inaktiv: number | null;
  nicht_aktiv: boolean;
}
export interface Uebersicht {
  gruppe: { id: string; name: string; starts_on: string | null; status: TrGruppe['status']; woche: number | null };
  quellen: { etappen: boolean; abgaben: boolean; trainings: boolean; faehigkeiten: boolean };
  module_gesamt: number | null;
  stuecke_gesamt: number;
  schwelle_tage: number;
  leute: Person[];
  kacheln: {
    abgaben_warten: number | null; aelteste_tage: number | null;
    faehigkeiten_offen: number | null;
    nicht_aktiv: number; nicht_aktiv_tage: number | null;
  };
}

export const TR = ['academy', 'tr'] as const;

export function useTrainerinGruppen() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...TR, 'gruppen', user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => unwrap<TrGruppen>(await db.rpc('academy_trainerin_gruppen')),
  });
}

/** Gewählte Gruppe aus ?gruppe=… (sonst die erste, laufende zuerst). */
export function useGewaehlteGruppe() {
  const q = useTrainerinGruppen();
  const [sp, setSp] = useSearchParams();
  const liste = q.data?.gruppen ?? [];
  const gruppe = liste.find((g) => g.id === sp.get('gruppe')) ?? liste[0] ?? null;
  const waehlen = (id: string) => setSp((alt) => { const n = new URLSearchParams(alt); n.set('gruppe', id); return n; }, { replace: true });
  /** Pfad mit der gewählten Gruppe, damit sie beim Wechseln der Bereiche bleibt */
  const mit = (pfad: string) => (gruppe && liste.length > 1 ? `${pfad}?gruppe=${gruppe.id}` : pfad);
  return { ...q, name: q.data?.name ?? null, liste, gruppe, waehlen, mit };
}

export function useUebersicht(gruppeId: string | undefined) {
  return useQuery({
    queryKey: [...TR, 'uebersicht', gruppeId],
    enabled: !!gruppeId,
    staleTime: 30_000,
    queryFn: async () => unwrap<Uebersicht>(await db.rpc('academy_trainerin_uebersicht', { p_group: gruppeId })),
  });
}

// ---------- Abgaben (W5) ----------
export interface AbgabeZeile {
  id: string; user_id: string; name: string; stueck: number; version: number;
  status: 'eingereicht' | 'zurueck' | 'angenommen'; sichtbarkeit: 'gruppe' | 'trainerin';
  eingereicht_at: string | null; updated_at: string; rueckmeldung_at: string | null;
}
export interface Kommentar { id: string; rolle: 'trainerin' | 'lernpartner'; text: string; created_at: string; autor: string }
export interface AbgabeVoll extends Omit<AbgabeZeile, 'updated_at' | 'rueckmeldung_at'> { inhalt: Record<string, unknown>; kommentare: Kommentar[] }

export function useAbgaben(gruppeId: string | undefined, an = true) {
  return useQuery({
    queryKey: [...TR, 'abgaben', gruppeId],
    enabled: !!gruppeId && an,
    staleTime: 30_000,
    queryFn: async () => unwrap<AbgabeZeile[]>(await db.rpc('academy_trainerin_abgaben', { p_group: gruppeId })),
  });
}
export function useAbgabe(id: string | null) {
  return useQuery({
    queryKey: [...TR, 'abgabe', id],
    enabled: !!id,
    staleTime: 30_000,
    queryFn: async () => unwrap<AbgabeVoll>(await db.rpc('academy_trainerin_abgabe', { p_submission: id })),
  });
}
export const kommentieren = async (id: string, text: string) =>
  unwrap<string>(await db.rpc('academy_uebungsmandat_kommentieren', { p_submission: id, p_text: text }));
export const statusSetzen = async (id: string, status: 'zurueck' | 'angenommen') =>
  unwrap<null>(await db.rpc('academy_uebungsmandat_status_setzen', { p_submission: id, p_status: status }));

/** Wartet auf die Trainerin: eingereicht und seitdem ohne ihre Rückmeldung */
export const wartet = (a: AbgabeZeile) =>
  a.status === 'eingereicht' && (!a.rueckmeldung_at || Date.parse(a.rueckmeldung_at) < Date.parse(a.eingereicht_at ?? a.updated_at));

/** ◆ Zusage: Rückmeldung in drei Werktagen (wie im Übungsmandat, erst nach Entscheidung verbindlich) */
export const ZUSAGE_WERKTAGE = 3;
export function werktageSpaeter(iso: string, tage = ZUSAGE_WERKTAGE) {
  const d = new Date(iso);
  let n = 0;
  while (n < tage) {
    d.setDate(d.getDate() + 1);
    const w = d.getDay();
    if (w !== 0 && w !== 6) n++;
  }
  return d;
}

export const STUECK_TITEL: Record<number, string> = {
  1: 'Suchstrategie', 2: 'Marktkarte', 3: 'Suchaufträge', 4: 'Ansprache', 5: 'Gespräch', 6: 'Vorstellung', 7: 'Übergabeplan',
};
export const TRAINING_TITEL: Record<string, string> = { erstanruf: 'Erstanruf', gehaltsfrage: 'Gehaltsfrage', gegenangebot: 'Gegenangebot' };

// ---------- Fähigkeiten (W22) ----------
export type Stufe = 'offen' | 'geuebt' | 'angewandt' | 'bestaetigt';
export type QuellArt = 'abfrage' | 'modultest' | 'abgabe' | 'training';
export interface Quelle {
  stufe: 'geuebt' | 'angewandt'; art: QuellArt; schluessel: string; erfuellt: boolean;
  beleg_id: string | null; ziel_id: string | null; anzahl: number; status: string | null;
}
export interface Bestaetigung { beleg_art: 'abgabe' | 'training' | 'abfrage'; beleg_id: string; von: string | null; at: string; notiz: string | null }
export interface FaehigkeitStand { nr: number; stufe: Stufe; bestaetigung: Bestaetigung | null; quellen: Quelle[] }
export interface FaehigkeitenVon { trainerin: string | null; bestaetigt: number; faehigkeiten: FaehigkeitStand[] }

const fkKey = (user: string) => [...TR, 'fk', user];
const fkQuery = (user: string) => ({
  queryKey: fkKey(user),
  staleTime: 30_000,
  queryFn: async () => unwrap<FaehigkeitenVon>(await db.rpc('academy_faehigkeiten_von', { p_user: user })),
});
export function useFaehigkeitenVon(user: string | undefined, an = true) {
  return useQuery({ ...fkQuery(user ?? ''), enabled: !!user && an });
}
export function useFaehigkeitenAller(users: string[]) {
  return useQueries({ queries: users.map((u) => fkQuery(u)) });
}
export const bestaetigen = async (user: string, nr: number, art: Bestaetigung['beleg_art'], beleg: string, notiz: string) =>
  unwrap<FaehigkeitenVon>(await db.rpc('academy_faehigkeit_bestaetigen', {
    p_user: user, p_nr: nr, p_beleg_art: art, p_beleg_id: beleg, p_notiz: notiz.trim() || null,
  }));
export const zuruecknehmen = async (user: string, nr: number) =>
  unwrap<FaehigkeitenVon>(await db.rpc('academy_faehigkeit_zuruecknehmen', { p_user: user, p_nr: nr }));

/** Art der Quelle → Art des Belegs in der Bestätigung (ein bestandener Modul-Test heißt dort „abfrage“) */
export const belegArt = (art: QuellArt): Bestaetigung['beleg_art'] | null =>
  art === 'abgabe' ? 'abgabe' : art === 'training' ? 'training' : art === 'modultest' ? 'abfrage' : null;

export function quelleName(q: Pick<Quelle, 'art' | 'schluessel'>) {
  switch (q.art) {
    case 'abgabe': return `Stück ${q.schluessel} ${STUECK_TITEL[Number(q.schluessel)] ?? ''}`.trim();
    case 'training': return `Training ${TRAINING_TITEL[q.schluessel] ?? q.schluessel}`;
    case 'modultest': return `Modul-Test ${q.schluessel}`;
    default: return `Abfrage ${q.schluessel}`;
  }
}

// ---------- Geteilte Trainings (W4); RLS zeigt der Trainerin nur geteilte Versuche ----------
export interface VerlaufZeile { wer: 'brandt' | 'du'; text: string; t: number }
export interface TrainingVersuch {
  id: string; training_key: string; stufe: number; created_at: string;
  verlauf: VerlaufZeile[]; pflichtpunkte: Record<string, unknown>;
}
export function useGeteiltesTraining(id: string | null) {
  return useQuery({
    queryKey: [...TR, 'training', id],
    enabled: !!id,
    staleTime: 60_000,
    queryFn: async (): Promise<TrainingVersuch | null> => {
      const { data, error } = await db.from('academy_training_sessions')
        .select('id,training_key,stufe,created_at,verlauf,pflichtpunkte').eq('id', id).eq('geteilt', true).maybeSingle();
      if (error) throw new Error(error.message);
      return (data ?? null) as TrainingVersuch | null;
    },
  });
}

// ---------- Direktnachrichten ----------
export interface Gesendet { id: string; an: string; text: string; created_at: string; gelesen_at: string | null }
export function useGesendet(gruppeId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...TR, 'gesendet', gruppeId],
    enabled: !!gruppeId && !!user,
    staleTime: 30_000,
    queryFn: async (): Promise<Gesendet[]> => {
      const { data, error } = await db.from('academy_direktnachrichten')
        .select('id,an,text,created_at,gelesen_at').eq('group_id', gruppeId).eq('von', user!.id)
        .order('created_at', { ascending: false }).limit(30);
      if (error) throw new Error(error.message);
      return (data ?? []) as Gesendet[];
    },
  });
}
export const nachrichtSenden = async (gruppe: string, an: string, text: string) =>
  unwrap<string>(await db.rpc('academy_direktnachricht_senden', { p_group: gruppe, p_an: an, p_text: text }));

export interface MeineNachricht { id: string; text: string; created_at: string; von: string }
export const NACHRICHTEN_KEY = ['academy', 'direktnachrichten'] as const;
export function useMeineNachrichten() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...NACHRICHTEN_KEY, user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => unwrap<MeineNachricht[]>(await db.rpc('academy_meine_direktnachrichten')),
  });
}
export const gelesen = async (id: string) => unwrap<null>(await db.rpc('academy_direktnachricht_gelesen', { p_id: id }));

/** Schon gelesene Nachrichten an mich (die Regel der Tabelle lässt nur eigene zu), neueste zuerst. Ohne Namen. */
export interface GeleseneNachricht { id: string; von: string; text: string; created_at: string; gelesen_at: string }
export function useGeleseneNachrichten() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...NACHRICHTEN_KEY, 'gelesen', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<GeleseneNachricht[]> => {
      const { data, error } = await db.from('academy_direktnachrichten')
        .select('id,von,text,created_at,gelesen_at').eq('an', user!.id).not('gelesen_at', 'is', null)
        .order('created_at', { ascending: false }).limit(20);
      if (error) throw new Error(error.message);
      return (data ?? []) as GeleseneNachricht[];
    },
  });
}

// ---------- Bewerbungen (W12) ----------
export type BewerbungStatus = 'eingereicht' | 'gespraech_gebucht' | 'zugesagt' | 'noch_nicht';
export interface Bewerbung {
  id: string; user_id: string; name: string; status: BewerbungStatus;
  angaben: Record<string, unknown>; aufgaben: Record<string, unknown>;
  termin: { id: string; starts_at: string; dauer_min: number } | null;
  gruppe: { id: string; name: string } | null;
  begruendung: string | null; entschieden_at: string | null; entschieden_von: string | null;
  angenommen_at: string | null; updated_at: string; eigene: boolean;
}
export interface Termin { id: string; starts_at: string; dauer_min: number; gebucht: boolean; name: string | null }
export interface ZielGruppe { id: string; name: string; starts_on: string | null; max_size: number; teilnehmende: number; meine: boolean }
export interface Bewerbungen { bewerbungen: Bewerbung[]; termine: Termin[]; gruppen: ZielGruppe[] }

export function useBewerbungen(an = true) {
  return useQuery({
    queryKey: [...TR, 'bewerbungen'],
    enabled: an,
    staleTime: 30_000,
    queryFn: async () => unwrap<Bewerbungen>(await db.rpc('academy_trainerin_bewerbungen')),
  });
}
export const terminBestaetigen = async (id: string) =>
  unwrap<{ status: string }>(await db.rpc('academy_bewerbung_termin_bestaetigen', { p_id: id }));
export const entscheiden = async (id: string, status: 'zugesagt' | 'noch_nicht', begruendung: string, gruppe: string | null) =>
  unwrap<{ status: string }>(await db.rpc('academy_bewerbung_entscheiden', {
    p_id: id, p_status: status, p_begruendung: begruendung, p_group: status === 'zugesagt' ? gruppe : null,
  }));
export const terminAnlegen = async (tag: string, zeit: string, dauer: number) =>
  unwrap<string>(await db.rpc('academy_gespraech_termin_anlegen', { p_tag: tag, p_zeit: zeit, p_dauer: dauer }));
export const terminLoeschen = async (id: string) => unwrap<null>(await db.rpc('academy_gespraech_termin_loeschen', { p_id: id }));

// ---------- Prüfende (W8): nur für den Hinweis-Link, sonst kein Bezug zur Prüfung ----------
export function useIstPruefer(an: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...TR, 'pruefer', user?.id],
    enabled: an && !!user,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async () => {
      const r = await db.rpc('academy_ist_pruefer');
      return !r.error && r.data === true;
    },
  });
}

// ---------- Texte ----------
export const vorname = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] || '';

/** „Woche 3 von 6“, „Start am 9. Januar 2027“ … */
export function wocheText(g: Pick<TrGruppe, 'status' | 'woche' | 'starts_on'>) {
  if (g.status === 'beendet') return 'beendet';
  if (g.woche === null) return g.status === 'laeuft' ? 'läuft' : 'Startdatum folgt';
  if (g.woche === 0) return `Start am ${datum(g.starts_on)}`;
  if (g.woche > 6) return 'alle 6 Wochen vorbei';
  return `Woche ${g.woche} von 6`;
}

/** „heute“ · „gestern“ · „vor 9 Tagen“ */
export function tageText(tage: number | null) {
  if (tage === null) return '';
  if (tage <= 0) return 'heute';
  if (tage === 1) return 'gestern';
  return `vor ${tage} Tagen`;
}
/** „seit heute“ · „seit 1 Tag“ · „seit 9 Tagen“ */
export function seitText(tage: number | null) {
  if (tage === null || tage <= 0) return 'seit heute';
  return tage === 1 ? 'seit 1 Tag' : `seit ${tage} Tagen`;
}
export const tagMonat = (d: Date | string) => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
export const kurzDatum = (d: Date | string) => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: 'numeric' });

const TZ = 'Europe/Berlin';
/** „Mi, 16. Dezember, 9:30 Uhr“ (deutsche Zeit, wie das Gespräch) */
export function terminLang(iso: string) {
  const d = new Date(iso);
  const tag = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: TZ }).format(d).replace(/\.$/, '');
  const dm = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TZ }).format(d);
  const uhr = new Intl.DateTimeFormat('de-DE', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(d);
  return `${tag}, ${dm}, ${uhr}\u00a0Uhr`;
}
/** Heutiges Datum in Berlin als JJJJ-MM-TT (für das Datumsfeld) */
export const heuteIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
