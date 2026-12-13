// W21 Feedback für den Lernpartner: Daten (Migration 20261210170300_academy_lernpartner.sql).
// Referenz der Musterbeispiele erst nach der eigenen Eichung; fremdes Feedback erst nach dem eigenen.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';
import type { Wert } from './rubrik';

export interface Beispiel { id: string; nr: number; stueck: number; titel: string; hinweis: string; inhalt: Record<string, unknown>; punkte: { key: string; text: string }[] }
export interface Abweichung { key: string; text: string; deine: Wert; referenz: Wert; begruendung: string }
export interface Ergebnis { treffer: number; gesamt: number; abweichungen: Abweichung[]; antworten: Record<string, Wert>; created_at: string }
export interface Eichung { trainerin: string | null; beispiele: Beispiel[]; ergebnis: Ergebnis | null }

export interface Bewertung { punkt: string; wert: Wert }
export interface Review { id?: string; version?: number; rubrik: Bewertung[]; staerke: string; aenderung: string; created_at: string }
export interface PartnerStueck {
  id: string;
  stueck: number;
  version: number;
  status: string;
  eingereicht_at: string | null;
  inhalt: Record<string, unknown>;
  /** zur aktuellen Fassung noch kein Feedback von mir */
  offen: boolean;
  mein: Review | null;
  /** erst nach dem eigenen Feedback, ohne Namen */
  andere: Review[] | null;
}
export interface PartnerDaten { geeicht: boolean; partner: { user_id: string; name: string } | null; stuecke: PartnerStueck[] }

export const LP_KEY = ['academy', 'lernpartner'] as const;

export function useEichung() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...LP_KEY, 'eichung', user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => unwrap<Eichung>(await db.rpc('academy_eichung')),
  });
}

export function usePartnerStuecke() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...LP_KEY, 'stuecke', user?.id],
    enabled: !!user,
    staleTime: 30_000,
    retry: false,
    queryFn: async () => unwrap<PartnerDaten>(await db.rpc('academy_lernpartner_stuecke')),
  });
}

export const eichungAbgeben = async (antworten: Record<string, Wert>) =>
  unwrap<Ergebnis>(await db.rpc('academy_eichung_abgeben', { p_antworten: antworten }));

/** Speichert das Feedback und legt den Freitext als Rückmeldung beim Stück im Übungsmandat ab. */
export const feedbackSenden = async (submission: string, rubrik: Bewertung[], staerke: string, aenderung: string) =>
  unwrap<string>(await db.rpc('academy_lernpartner_feedback', { p_submission: submission, p_rubrik: rubrik, p_staerke: staerke, p_aenderung: aenderung }));

export const vorname = (name: string) => name.trim().split(/\s+/)[0] || name;
/** „Murats“, „Jonas’“ */
export const genitiv = (name: string) => { const v = vorname(name); return /(s|ß|x|z)$/i.test(v) ? `${v}’` : `${v}s`; };
export const tagMonat = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });
