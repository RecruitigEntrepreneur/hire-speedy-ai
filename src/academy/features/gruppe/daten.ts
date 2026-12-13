// W7 Gruppe und Live-Runde: Daten (Migration 20261210170100_academy_gruppe_raum.sql).
// Lesen in einem Aufruf (academy_gruppe_raum), Schreiben nur über Funktionen mit Prüfung in der Datenbank.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';
import type { Mitglied } from '../../lib/gruppe';

export interface Runde {
  id: string;
  nr: number;
  titel: string;
  starts_at: string;
  ends_at: string;
  ablauf: string | null;
  join_url: string | null;
  /** ◆ Später aus Supabase Storage, spätestens 72 Stunden nach der Runde. Heute ein Link. */
  recording_url: string | null;
  recording_min: number | null;
  folien_url: string | null;
  nacharbeit: string | null;
  nacharbeit_bis: string | null;
}
export interface Post { id: string; kanal: 'ankuendigung' | 'frage'; parent_id: string | null; autor_id: string; text: string; created_at: string }
export interface ReflexionsAntwort { id: string; user_id: string; text: string; created_at: string; hilfreich: number; ich_hilfreich: boolean }
export interface Reflexion {
  id: string | null;
  woche: 1 | 3 | 6;
  /** die wievielte von drei */
  nr: 1 | 2 | 3;
  frage: string;
  faellig: boolean;
  meine: { id: string; text: string; updated_at: string } | null;
  /** erst nach der eigenen Antwort (Regel in der Datenbank), sonst null */
  antworten: ReflexionsAntwort[] | null;
}
export interface Absprache { text: string; updated_at: string; updated_by: string | null }
export interface Raum {
  gruppe_id: string;
  /** null ohne Startdatum, 0 vor dem Start */
  woche: number | null;
  trainerin: boolean;
  runden: Runde[];
  posts: Post[];
  reflexionen: Reflexion[];
  absprache: Absprache | null;
}

export const WOCHEN = 6;
export const RAUM_KEY = ['academy', 'gruppe-raum'] as const;

export function useRaum() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...RAUM_KEY, user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => unwrap<Raum | null>(await db.rpc('academy_gruppe_raum')),
  });
}

// ---------- Schreiben ----------
export const posten = async (kanal: Post['kanal'], text: string, parent?: string) =>
  unwrap<string>(await db.rpc('academy_gruppe_posten', { p_kanal: kanal, p_text: text, p_parent: parent ?? null }));
export const postLoeschen = async (id: string) => unwrap<null>(await db.rpc('academy_gruppe_post_loeschen', { p_post: id }));
export const reflexionAntworten = async (woche: number, text: string) =>
  unwrap<string>(await db.rpc('academy_reflexion_antworten', { p_woche: woche, p_text: text }));
export const hilfreich = async (answerId: string) => unwrap<boolean>(await db.rpc('academy_reflexion_hilfreich', { p_answer: answerId }));
export const abspracheSpeichern = async (text: string) => unwrap<Absprache>(await db.rpc('academy_absprache_speichern', { p_text: text }));

export interface RundeEingabe {
  id: string | null;
  nr: number;
  titel: string;
  tag: string; // YYYY-MM-DD, Berlin
  von: string; // HH:MM
  bis: string;
  ablauf: string;
  join_url: string;
  recording_url: string;
  recording_min: number | null;
  folien_url: string;
  nacharbeit: string;
  nacharbeit_bis: string;
}
// ◆ Später: Termin per Microsoft-Graph-Schnittstelle als Teams-Besprechung anlegen (Microsoft 365 ist in der
//   Plattform schon angebunden) und join_url von dort übernehmen. Heute trägt die Trainerin den Link ein.
export const rundeSpeichern = async (gruppe: string, r: RundeEingabe) =>
  unwrap<string>(await db.rpc('academy_runde_speichern', {
    p_group: gruppe, p_id: r.id, p_nr: r.nr, p_titel: r.titel, p_tag: r.tag, p_von: r.von, p_bis: r.bis,
    p_ablauf: r.ablauf || null, p_join_url: r.join_url || null, p_recording_url: r.recording_url || null,
    p_recording_min: r.recording_min, p_folien_url: r.folien_url || null, p_nacharbeit: r.nacharbeit || null,
    p_nacharbeit_bis: r.nacharbeit_bis || null,
  }));
export const rundeLoeschen = async (id: string) => unwrap<null>(await db.rpc('academy_runde_loeschen', { p_id: id }));
export const partnerZuordnen = async (gruppe: string, user: string, partner: string | null) =>
  unwrap<null>(await db.rpc('academy_lernpartner_zuordnen', { p_group: gruppe, p_user: user, p_partner: partner }));
export const reflexionFrageSetzen = async (gruppe: string, woche: number, frage: string) =>
  unwrap<null>(await db.rpc('academy_reflexion_frage_setzen', { p_group: gruppe, p_woche: woche, p_frage: frage }));

// ---------- Abgaben der Gruppe (Tabelle des Übungsmandats, W5; nur lesen) ----------
export interface Abgabe { id: string; user_id: string; stueck: number; version: number; eingereicht_at: string | null; status: string }

export function useAbgaben(gruppeId: string | undefined, ids: string[]) {
  return useQuery({
    queryKey: ['academy', 'gruppe-abgaben', gruppeId, ids.join(',')],
    enabled: !!gruppeId && ids.length > 0,
    staleTime: 60_000,
    retry: false,
    queryFn: async (): Promise<Abgabe[]> => {
      const { data, error } = await db.from('academy_submissions')
        .select('id,user_id,stueck,version,eingereicht_at,status')
        .eq('sichtbarkeit', 'gruppe').neq('status', 'entwurf').in('user_id', ids)
        .order('eingereicht_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as Abgabe[];
    },
  });
}

export function useAbgabeInhalt(id: string | null) {
  return useQuery({
    queryKey: ['academy', 'gruppe-abgabe', id],
    enabled: !!id,
    staleTime: 60_000,
    queryFn: async (): Promise<Record<string, unknown> | null> => {
      const { data, error } = await db.from('academy_submissions').select('inhalt').eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return (data?.inhalt ?? null) as Record<string, unknown> | null;
    },
  });
}

/** Titel der sieben Stücke des Übungsmandats (wie in uebungsmandat/fall.ts) */
export const STUECK_TITEL: Record<number, string> = {
  1: 'Suchstrategie', 2: 'Marktkarte', 3: 'Suchaufträge', 4: 'Ansprache', 5: 'Gespräch', 6: 'Vorstellung', 7: 'Übergabeplan',
};

// ---------- Namen ----------
export const vorname = (name: string) => name.trim().split(/\s+/)[0] || name;
/** „Murat K.“ */
export const kurzName = (name: string) => {
  const teile = name.trim().split(/\s+/);
  return teile.length > 1 ? `${teile[0]} ${teile[teile.length - 1][0]}.` : name.trim();
};
/** „1 Person“, „4 Leute“ */
export const leuteText = (n: number) => (n === 1 ? '1 Person' : `${n} Leute`);
export function namen(mitglieder: Mitglied[]) {
  const m = new Map(mitglieder.map((x) => [x.user_id, x.name]));
  return (id: string | null | undefined) => (id && m.get(id)) || 'Jemand aus der Gruppe';
}
export const trainerinVon = (mitglieder: Mitglied[]) => mitglieder.find((m) => m.rolle === 'trainerin') ?? null;

/** „20 Min Lea zeigt · 40 Min gemeinsam · 30 Min allein, Lea hilft“ (Ablauf „I do, We do, You do“) */
export function ablaufText(r: Pick<Runde, 'ablauf'>, trainerin: string | null) {
  if (r.ablauf) return r.ablauf;
  const t = trainerin ? vorname(trainerin) : 'die Trainerin';
  return `20 Min ${t} zeigt · 40 Min gemeinsam · 30 Min allein, ${t} hilft`;
}

// ---------- Zeit (immer Berlin) ----------
const TZ = 'Europe/Berlin';
const fmt = (o: Intl.DateTimeFormatOptions, locale = 'de-DE') => new Intl.DateTimeFormat(locale, { timeZone: TZ, ...o });
/** „Di“ */
export const kurzTag = (d: Date | string) => fmt({ weekday: 'short' }).format(new Date(d)).replace(/\.$/, '');
/** „24. März“ */
export const tagMonat = (d: Date | string) => fmt({ day: 'numeric', month: 'long' }).format(new Date(d));
/** „18:00“ */
export const uhr = (d: Date | string) => fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
/** „2026-12-15“ in Berlin */
export const isoTag = (d: Date | string) => fmt({ year: 'numeric', month: '2-digit', day: '2-digit' }, 'en-CA').format(new Date(d));
/** „Di, 24. März, 18:00 bis 19:30“ */
export const terminText = (r: Pick<Runde, 'starts_at' | 'ends_at'>) =>
  `${kurzTag(r.starts_at)}, ${tagMonat(r.starts_at)}, ${uhr(r.starts_at)} bis ${uhr(r.ends_at)}`;
/** „So, 13. Dezember“ aus einem Datum ohne Uhrzeit */
export const fristText = (tag: string) => {
  const d = new Date(`${tag}T12:00:00Z`);
  return `${kurzTag(d)}, ${tagMonat(d)}`;
};
/** „9. Dez., 18:43“ */
export const zeitpunkt = (iso: string) => `${fmt({ day: 'numeric', month: 'short' }).format(new Date(iso))}, ${uhr(iso)}`;
/** „1 Std. 28 Min.“ */
export const laenge = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`;
};

/** Beitreten geht ab zehn Minuten vor Beginn bis zum Ende. Kein Countdown, nur die Uhrzeit. */
export const BEITRETEN_VORHER_MIN = 10;
export function beitreten(r: Runde, jetzt: Date) {
  const ab = new Date(new Date(r.starts_at).getTime() - BEITRETEN_VORHER_MIN * 60_000);
  const offen = jetzt >= ab && jetzt < new Date(r.ends_at);
  const heute = isoTag(ab) === isoTag(jetzt);
  return { offen, abText: heute ? uhr(ab) : `${kurzTag(ab)}, ${uhr(ab)}` };
}

export const naechsteRunde = (runden: Runde[], jetzt: Date) => runden.find((r) => new Date(r.ends_at) > jetzt) ?? null;
export const vergangeneRunden = (runden: Runde[], jetzt: Date) => runden.filter((r) => new Date(r.ends_at) <= jetzt).reverse();

/** Woche einer Runde aus dem Start der Gruppe (sonst die Nummer der Runde) */
export function wocheVon(r: Runde, startsOn: string | null) {
  if (!startsOn) return r.nr;
  const tage = Math.round((Date.parse(`${isoTag(r.starts_at)}T00:00:00Z`) - Date.parse(`${startsOn}T00:00:00Z`)) / 86_400_000);
  return tage < 0 ? r.nr : Math.floor(tage / 7) + 1;
}

/** Nur sichere Links (die Datenbank lässt ohnehin nur https:// zu) */
export const sicher = (url: string | null | undefined) => (url && /^https:\/\//.test(url) ? url : null);

// ---------- „neu“ im Kanal Fragen: nur im eigenen Browser gemerkt ----------
const gesehenKey = (gruppe: string) => `ak-gruppe-fragen-gesehen-${gruppe}`;
export function fragenGesehen(gruppe: string): number {
  try { return Number(localStorage.getItem(gesehenKey(gruppe))) || 0; } catch { return 0; }
}
export function fragenJetztGesehen(gruppe: string) {
  try { localStorage.setItem(gesehenKey(gruppe), String(Date.now())); } catch { /* ohne Speicher: kein „neu“ */ }
}
