// Zulassung, Arbeitsprobe und Live-Prüfung (Migration 20261210180200_academy_zulassung.sql).
// Alles Wichtige entscheidet der Server: Eintrittskarte, Start, Frist, Abgabe, Quittung, Buchung, Bescheid.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';

export interface TrainingStand { key: string; titel: string; faehigkeit: number; volle: number; bestaetigt: boolean; erfuellt: boolean }
export interface Quittung { pruefnummer: string; eingegangen_at: string; ergebnis_bis: string }
export interface Buchung { starts_at: string; dauer_min: number; raum_url: string | null }
export interface BescheidKurz { ergebnis: 'bestanden' | 'noch_nicht'; entschieden_at: string; neue_probe_ab: string | null }

export interface Eintrittskarte {
  trainerin: string | null;
  modul_tests: { bestanden: number; gesamt: number };
  trainings: { erfuellt: number; gesamt: number; liste: TrainingStand[] };
  faehigkeiten: { bestaetigt: number; gesamt: number };
  vollstaendig: boolean;
  jetzt: string;
  ist_pruefer: boolean;
  start_moeglich: boolean;
  start_hinweis: string | null;
  arbeitsprobe: {
    id: string; fall: string; started_at: string; due_at: string; abgegeben_at: string | null;
    pruefnummer: string | null; teile_fertig: number; abgelaufen: boolean;
  } | null;
  quittung: Quittung | null;
  buchung: Buchung | null;
  bescheid: BescheidKurz | null;
}

export interface Fall {
  titel: string;
  kunde: string;
  briefing: { titel: string; text: string }[];
  profile: { kennung: string; text: string }[];
}
export type TeilStatus = 'offen' | 'entwurf' | 'fertig';
export interface ProfilUrteil { urteil?: string; beleg?: string }
export interface TeilInhalt { text?: string; profile?: Record<string, ProfilUrteil> }
export interface Teil { inhalt: TeilInhalt; status: TeilStatus; gespeichert_at: string }
export interface Arbeitsprobe {
  id: string;
  fall: Fall;
  started_at: string;
  due_at: string;
  teile: Record<string, Teil>;
  ki_nutzung: string;
  abgegeben_at: string | null;
  pruefnummer: string | null;
  quittung: Quittung | null;
  jetzt: string;
}

export interface Termine { darf_buchen: boolean; gebucht: Buchung | null; frei: { id: string; starts_at: string; dauer_min: number }[] }

export const ZL = ['academy', 'zulassung'] as const;

/** `an = false` lädt nichts (z. B. auf der Übersicht, solange noch nicht alle Module bestanden sind) */
export function useEintrittskarte(an = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ZL, 'karte', user?.id],
    enabled: !!user && an,
    staleTime: 30_000,
    queryFn: async () => unwrap<Eintrittskarte>(await db.rpc('academy_eintrittskarte')),
  });
}

export function useArbeitsprobe() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ZL, 'probe', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => unwrap<Arbeitsprobe | null>(await db.rpc('academy_arbeitsprobe')),
  });
}

/**
 * Für die Übersicht: welcher Teil der laufenden Arbeitsprobe dran ist (der erste, der nicht fertig ist).
 * Eigener Schlüssel, damit der Zwischenspeicher der Seite /arbeitsprobe unberührt bleibt; lädt bei jedem Öffnen neu.
 */
export function useProbeStand(an: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ZL, 'probe-stand', user?.id],
    enabled: !!user && an,
    queryFn: async () => {
      const p = unwrap<Arbeitsprobe | null>(await db.rpc('academy_arbeitsprobe'));
      if (!p) return null;
      const teil = [1, 2, 3, 4, 5, 6].find((n) => teilStatus(p, n) !== 'fertig') ?? null;
      return { teil, status: teil ? teilStatus(p, teil) : ('fertig' as TeilStatus) };
    },
  });
}

export function useTermine(an: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ZL, 'termine', user?.id],
    enabled: !!user && an,
    staleTime: 30_000,
    queryFn: async () => unwrap<Termine>(await db.rpc('academy_pruefungstermine')),
  });
}

export const starten = async () => unwrap<Arbeitsprobe>(await db.rpc('academy_arbeitsprobe_starten'));
export const teilSpeichern = async (teil: number, inhalt: TeilInhalt, fertig: boolean) =>
  unwrap<{ teil: number; status: TeilStatus; gespeichert_at: string }>(await db.rpc('academy_arbeitsprobe_speichern', { p_teil: teil, p_inhalt: inhalt, p_fertig: fertig }));
export const kiSpeichern = async (text: string) => unwrap<{ gespeichert_at: string }>(await db.rpc('academy_arbeitsprobe_ki', { p_text: text }));
export const abgeben = async () => unwrap<Arbeitsprobe>(await db.rpc('academy_arbeitsprobe_abgeben'));
export const buchen = async (slot: string) => unwrap<Buchung>(await db.rpc('academy_pruefung_buchen', { p_slot: slot }));

/** Status eines Teils, auch wenn er noch nie gespeichert wurde */
export const teilStatus = (p: Pick<Arbeitsprobe, 'teile'> | null | undefined, nr: number): TeilStatus => p?.teile?.[String(nr)]?.status ?? 'offen';

// ---------------------------------------------------------------------------
// Prüfende
// ---------------------------------------------------------------------------
export type Urteil = 'ueber' | 'unter';
export interface StationEintrag { urteil: Urteil | null; begruendung: string }
export type Stationen = Record<string, StationEintrag>;

export interface PruefZeile {
  attempt_id: string; pruefnummer: string; name: string; fall: string; abgegeben_at: string;
  termin: string | null; mein_bogen: 'offen' | 'entwurf' | 'abgegeben'; boegen_abgegeben: number; entschieden: boolean;
}
export interface PruefFall {
  attempt_id: string; pruefnummer: string; name: string; fall: Fall; teile: Record<string, Teil>; ki_nutzung: string;
  started_at: string; abgegeben_at: string; termin: string | null;
  mein_bogen: { stationen: Stationen; abgegeben_at: string | null; updated_at: string } | null;
  andere_boegen: number;
  bescheid: { ergebnis: 'bestanden' | 'noch_nicht'; entschieden_at: string } | null;
  jetzt: string;
}

export function useIstPruefer() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ZL, 'pruefer', user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => unwrap<boolean>(await db.rpc('academy_ist_pruefer')),
  });
}

export function usePruefenListe(an: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ZL, 'pruefen', user?.id],
    enabled: !!user && an,
    retry: false,
    queryFn: async () => unwrap<PruefZeile[]>(await db.rpc('academy_pruefen_liste')),
  });
}

export function usePruefenFall(id: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ZL, 'pruefen', user?.id, id],
    enabled: !!user && !!id,
    refetchOnWindowFocus: false,
    retry: false, // „nicht berechtigt“ soll sofort sichtbar sein
    queryFn: async () => unwrap<PruefFall>(await db.rpc('academy_pruefen_fall', { p_attempt: id })),
  });
}

export const bogenSpeichern = async (attempt: string, stationen: Stationen) =>
  unwrap<{ stationen: Stationen; gespeichert_at: string }>(await db.rpc('academy_bogen_speichern', { p_attempt: attempt, p_stationen: stationen }));
export const bogenAbgeben = async (attempt: string) =>
  unwrap<{ abgegeben_at: string; bescheid_erstellt: boolean }>(await db.rpc('academy_bogen_abgeben', { p_attempt: attempt }));
