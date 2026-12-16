// Nach dem Abschluss: Wartung und Netzwerk (Migration 20261210180400_academy_abschluss.sql).
// Wartung mit derselben Prüf-Technik wie die Modul-Tests: Lösungen erst nach dem Abschließen.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';
import type { Answer, PublicQuestion, ReviewItem } from '../../lib/ausbildung';

export type NachweisStatus = 'aktiv' | 'wartung_faellig' | 'abgelaufen' | 'widerrufen';
export interface MeinAbschluss {
  nachweis: null | {
    nummer: string; name: string; ausgestellt_at: string; valid_until: string; wartung_faellig_ab: string;
    wartung_bestanden_at: string | null; oeffentlich: boolean; status: NachweisStatus; jahr: number;
  };
  aktiv?: boolean;
  wartung?: {
    zyklus: number;
    bestanden_at: string | null;
    offen: string | null;
    letzter: { score: number; total: number; passed: boolean; finished_at: string } | null;
  };
  gruppen?: { id: string; name: string; mitglieder: number; ich: boolean }[];
  faelle?: {
    id: string; titel: string; text: string; created_at: string; meins: boolean;
    antworten: { id: string; text: string; created_at: string; meins: boolean }[];
  }[];
}

export interface WartungVersuch { attempt_id: string; total: number; answers: Record<string, Answer>; questions: PublicQuestion[] }
export interface WartungErgebnis { attempt_id: string; score: number; total: number; pass_pct: number; passed: boolean; review: ReviewItem[] }

export const AB = ['academy', 'abschluss'] as const;

/** `an = false` lädt nichts (Übersicht mitten im Kurs) */
export function useMeinAbschluss(an = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...AB, user?.id],
    enabled: !!user && an,
    staleTime: 30_000,
    queryFn: async () => unwrap<MeinAbschluss>(await db.rpc('academy_mein_abschluss')),
  });
}

export const wartungStarten = async () => unwrap<WartungVersuch>(await db.rpc('academy_wartung_starten'));
export const wartungAntworten = async (attempt: string, frage: string, antwort: Answer) =>
  unwrap<{ saved: boolean; answered: number; total: number }>(await db.rpc('academy_wartung_antworten', { p_attempt: attempt, p_question: frage, p_answer: antwort }));
export const wartungAbschliessen = async (attempt: string) => unwrap<WartungErgebnis>(await db.rpc('academy_wartung_abschliessen', { p_attempt: attempt }));

export const beitreten = async (gruppe: string) => unwrap<MeinAbschluss>(await db.rpc('academy_alumni_beitreten', { p_gruppe: gruppe }));
export const verlassen = async (gruppe: string) => unwrap<MeinAbschluss>(await db.rpc('academy_alumni_verlassen', { p_gruppe: gruppe }));
export const fallPosten = async (titel: string, text: string) => unwrap<MeinAbschluss>(await db.rpc('academy_alumni_fall_posten', { p_titel: titel, p_text: text }));
export const antworten = async (fall: string, text: string) => unwrap<MeinAbschluss>(await db.rpc('academy_alumni_antworten', { p_fall: fall, p_text: text }));
