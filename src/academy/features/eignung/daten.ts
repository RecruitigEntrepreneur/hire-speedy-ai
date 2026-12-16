// W12 Eignungscheck: Datenzugriff (Migration 20261210140200_academy_eignung.sql).
// Angaben und Aufgaben schreibt die Person direkt (RLS: nur die eigene, nur Entwurf/eingereicht,
// nur diese zwei Spalten). Termin buchen und einreichen laufen über Funktionen.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';
import { GESPRAECH } from '../../lib/funnel';

export const FACHBEREICHE = ['Finance', 'IT', 'Sales', 'Engineering', 'HR', 'Operations', 'Legal', 'Healthcare', 'Executive'] as const;

export type Stunden = 'unter_8' | '8_10' | 'mehr_10';
export const STUNDEN: { id: Stunden; text: string }[] = [
  { id: 'unter_8', text: 'unter 8' },
  { id: '8_10', text: '8–10' },
  { id: 'mehr_10', text: 'mehr als 10' },
];

export type Status = 'entwurf' | 'eingereicht' | 'gespraech_gebucht' | 'zugesagt' | 'noch_nicht';

export interface Angaben { fachbereich: string | null; netzwerk: string; stunden: Stunden | null; linkedin: string }
export interface Firma { firma: string; grund: string }
/** Klickbarer Check (16.12.2026): der Weg durchs Gespräch mit Herrn Brandt, ein Tipp, ein wiederholter Zug, ein eigener Satz. */
export interface CheckZug { zug: string; wahl: number }
export interface CheckStand {
  /** Probe-Zug gemacht (zählt nicht) */
  probe: boolean;
  weg: CheckZug[];
  /** Zug, zu dem es den Tipp gab; '' = kein Tipp nötig; null = noch nicht so weit */
  tippZug: string | null;
  /** Wahl beim zweiten Anlauf dieses Zugs */
  wieder: number | null;
  satz: string;
}
export const leererCheck = (): CheckStand => ({ probe: false, weg: [], tippZug: null, wieder: null, satz: '' });
export interface Aufgaben { ansprache: string; firmen: Firma[]; telefonat_erledigt: boolean; check?: CheckStand }

export interface Bewerbung {
  id: string;
  user_id: string;
  status: Status;
  angaben: Angaben;
  aufgaben: Aufgaben;
  slot_id: string | null;
  entschieden_at: string | null;
  angenommen_at: string | null;
  updated_at: string;
}

export interface Slot { id: string; starts_at: string; dauer_min: number; gebucht_von: string | null }

export const ANZAHL_FIRMEN = 5;

/** Die drei Schritte der Bewerbung (auch für die große Kachel der Übersicht, W13) */
// Ohne Gespräch (16.12.2026, Schalter GESPRAECH in lib/funnel.ts) endet der Check mit „Absenden“.
export const SCHRITTE = ['Angaben', 'Drei Aufgaben', GESPRAECH ? 'Gespräch' : 'Absenden'] as const;

/** Wo es weitergeht: der erste Schritt, der noch nicht fertig ist */
export const naechsterSchritt = (a: Angaben, t: Aufgaben): 1 | 2 | 3 => (!angabenFertig(a) ? 1 : !aufgabenFertig(t) ? 2 : 3);

const text = (x: unknown) => (typeof x === 'string' ? x : '');

export function leereAngaben(): Angaben { return { fachbereich: null, netzwerk: '', stunden: null, linkedin: '' }; }
export function leereAufgaben(): Aufgaben {
  return { ansprache: '', firmen: Array.from({ length: ANZAHL_FIRMEN }, () => ({ firma: '', grund: '' })), telefonat_erledigt: false };
}

/** Gespeicherte JSON-Werte auf eine sichere Form bringen (fehlende Felder, alte Stände). */
export function normAngaben(x: unknown): Angaben {
  const a = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const fb = text(a.fachbereich);
  const st = text(a.stunden) as Stunden;
  return {
    fachbereich: (FACHBEREICHE as readonly string[]).includes(fb) ? fb : null,
    netzwerk: text(a.netzwerk),
    stunden: STUNDEN.some((s) => s.id === st) ? st : null,
    linkedin: text(a.linkedin),
  };
}
export function normAufgaben(x: unknown): Aufgaben {
  const a = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const liste = Array.isArray(a.firmen) ? a.firmen : [];
  return {
    ansprache: text(a.ansprache),
    firmen: Array.from({ length: ANZAHL_FIRMEN }, (_, i) => {
      const f = (liste[i] && typeof liste[i] === 'object' ? liste[i] : {}) as Record<string, unknown>;
      return { firma: text(f.firma), grund: text(f.grund) };
    }),
    telefonat_erledigt: a.telefonat_erledigt === true,
    ...(a.check && typeof a.check === 'object' ? { check: normCheck(a.check) } : {}),
  };
}
export function normCheck(x: unknown): CheckStand {
  const c = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const weg = (Array.isArray(c.weg) ? c.weg : [])
    .filter((z): z is { zug: string; wahl: number } => !!z && typeof z === 'object' && typeof (z as CheckZug).zug === 'string' && Number.isInteger((z as CheckZug).wahl))
    .map((z) => ({ zug: z.zug, wahl: z.wahl }));
  return {
    probe: c.probe === true,
    weg,
    tippZug: typeof c.tippZug === 'string' ? c.tippZug : null,
    wieder: Number.isInteger(c.wieder) ? (c.wieder as number) : null,
    satz: text(c.satz),
  };
}

export const angabenFertig = (a: Angaben) => !!a.fachbereich && a.netzwerk.trim().length > 0 && !!a.stunden;
export const firmenFertig = (t: Aufgaben) => t.firmen.filter((f) => f.firma.trim() && f.grund.trim()).length;
export const aufgabenFertig = (t: Aufgaben) => t.ansprache.trim().length > 0 && firmenFertig(t) >= ANZAHL_FIRMEN && t.telefonat_erledigt;

/** Sätze grob zählen: Satzzeichen am Wortende, gängige Abkürzungen ausgenommen. */
const ABKUERZUNGEN = /\b(z\.\s?B|u\.\s?a|d\.\s?h|bzw|ca|Dr|Hr|Fr|Nr|etc|inkl|evtl|ggf|usw|Mio|Tsd|Prof|Dipl|Ing|vgl|bspw)\./gi;
// Datum und Ordnungszahl („14.12.“, „am 3. Mai“) sind kein Satzende.
const DATUM = /\b\d{1,2}\.(?=\s*(?:\d|[a-zäöüß]|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember))/g;
export function saetzeZaehlen(s: string): number {
  const t = s.replace(ABKUERZUNGEN, 'X').replace(DATUM, 'X').trim();
  if (!t) return 0;
  const teile = t.split(/[.!?…]+(?:\s+|$)/).filter((x) => x.trim().length > 0);
  return teile.length;
}

/** `an = false` lädt nichts (Übersicht: nur für einen Entwurf gebraucht) */
export function useBewerbung(an = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'bewerbung', user?.id],
    enabled: !!user && an,
    queryFn: async (): Promise<Bewerbung | null> => {
      const row = unwrap<Record<string, unknown> | null>(
        await db.from('academy_applications')
          .select('id, user_id, status, angaben, aufgaben, slot_id, entschieden_at, angenommen_at, updated_at')
          .eq('user_id', user!.id)
          .maybeSingle(),
      );
      return row ? { ...(row as unknown as Bewerbung), angaben: normAngaben(row.angaben), aufgaben: normAufgaben(row.aufgaben) } : null;
    },
  });
}

export function useSlots() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'gespraech-termine', user?.id],
    enabled: !!user,
    staleTime: 30_000,
    // Freie Termine der nächsten 14 Tage und der eigene (RLS zeigt nie fremde Buchungen).
    queryFn: async () => {
      const bis = new Date(Date.now() + 14 * 24 * 3600_000).toISOString();
      const felder = 'id, starts_at, dauer_min, gebucht_von';
      const [frei, eigen] = await Promise.all([
        db.from('academy_interview_slots').select(felder).is('gebucht_von', null)
          .gt('starts_at', new Date().toISOString()).lt('starts_at', bis).order('starts_at').limit(60),
        db.from('academy_interview_slots').select(felder).eq('gebucht_von', user!.id).limit(1),
      ]);
      return [...unwrap<Slot[]>(eigen), ...unwrap<Slot[]>(frei)].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    },
  });
}

/** Entwurf speichern: beim ersten Mal anlegen, danach nur Angaben und Aufgaben ändern. */
export async function entwurfSpeichern(userId: string, neu: boolean, angaben: Angaben, aufgaben: Aufgaben) {
  if (neu) {
    const res = await db.from('academy_applications').insert({ user_id: userId, angaben, aufgaben }).select('id').single();
    // Schon da (z. B. zweiter Tab): dann ändern statt anlegen.
    if (!res.error) return;
    if (!/duplicate|unique/i.test(res.error.message)) throw new Error(res.error.message);
  }
  unwrap(await db.from('academy_applications').update({ angaben, aufgaben }).eq('user_id', userId).select('id').single());
}

export async function terminBuchen(slotId: string) {
  return unwrap<{ slot_id: string; starts_at: string; dauer_min: number }>(await db.rpc('academy_gespraech_buchen', { p_slot: slotId }));
}

export async function einreichen() {
  return unwrap<{ status: Status }>(await db.rpc(GESPRAECH ? 'academy_bewerbung_einreichen' : 'academy_bewerbung_einreichen_ohne_gespraech'));
}

export async function einreichenCheck() {
  return unwrap<{ status: Status }>(await db.rpc('academy_bewerbung_einreichen_check'));
}

// Termine immer in deutscher Zeit, wie das Gespräch.
const TZ = 'Europe/Berlin';
const kurzTag = (d: Date) => new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: TZ }).format(d).replace(/\.$/, '');
const uhr = (d: Date) => new Intl.DateTimeFormat('de-DE', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(d);
/** „Mi 9:30“ */
export const terminKurz = (iso: string) => { const d = new Date(iso); return `${kurzTag(d)} ${uhr(d)}`; };
/** „Mittwoch, 16. Dezember“ */
export const tagLang = (iso: string) => new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(iso));
/** „Mi, 16. Dezember, 9:30 Uhr“ */
export const terminLang = (iso: string) => {
  const d = new Date(iso);
  const tag = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TZ }).format(d);
  return `${kurzTag(d)}, ${tag}, ${uhr(d)}\u00a0Uhr`;
};
/** „14:02“ */
export const uhrzeit = (d: Date) => new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(d);
