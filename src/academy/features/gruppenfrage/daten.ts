// W16 Frage an die Gruppe: Daten (Migration 20261210170200_academy_gruppenfrage.sql).
// Fremde Antworten kommen erst nach der eigenen und nie mit Namen oder user_id aus der Datenbank.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';

export interface FrageFuerMich {
  id: string;
  frage: string;
  created_at: string;
  /** wie viele andere dieselbe Frage bekommen */
  mit: number;
  meine: string | null;
  /** erst nach der eigenen Antwort, ohne Namen */
  antworten: string[] | null;
  einordnung: string | null;
}
export interface GestellteFrage { id: string; frage: string; created_at: string; einordnung: string | null; ausgewaehlt: number; antworten: string[] }
export type ThemaDaten =
  | { rolle: 'teilnehmer'; trainerin: string | null; gruppe: null; fragen: FrageFuerMich[] }
  | { rolle: 'trainerin'; trainerin: string | null; gruppe: { id: string; name: string; teilnehmende: number }; fragen: GestellteFrage[] };
export interface OffeneFrage { id: string; lesson_id: string; frage: string; modul: number; thema: number; titel: string }

export const GF_KEY = ['academy', 'gruppenfrage'] as const;

export function useThemaFragen(lessonId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...GF_KEY, 'thema', lessonId, user?.id],
    enabled: !!user,
    staleTime: 30_000,
    retry: false,
    queryFn: async () => unwrap<ThemaDaten | null>(await db.rpc('academy_gruppenfrage_thema', { p_lesson: lessonId })),
  });
}

export function useOffeneFragen() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...GF_KEY, 'offen', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
    queryFn: async () => unwrap<OffeneFrage[]>(await db.rpc('academy_gruppenfrage_offen')),
  });
}

/** Heute schon eine Frage an die Gruppe beantwortet? (für die abgehakte Zeile in „Heute“; nur eigene Antworten) */
export function useHeuteBeantwortet() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...GF_KEY, 'heute', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      const ab = new Date();
      ab.setHours(0, 0, 0, 0);
      const { count, error } = await db.from('academy_prompt_answers')
        .select('prompt_id', { count: 'exact', head: true }).eq('user_id', user!.id).gte('created_at', ab.toISOString());
      if (error) throw new Error(error.message);
      return ((count as number | null) ?? 0) > 0;
    },
  });
}

// ◆ Später stellt eine geplante Funktion die Frage automatisch, wenn die Gruppe das Thema erreicht.
export const frageStellen = async (gruppe: string, lesson: string, frage: string) =>
  unwrap<{ id: string; ausgewaehlt: number; teilnehmende: number }>(
    await db.rpc('academy_gruppenfrage_stellen', { p_group: gruppe, p_lesson: lesson, p_frage: frage }),
  );
export const antworten = async (prompt: string, text: string) =>
  unwrap<FrageFuerMich>(await db.rpc('academy_gruppenfrage_antworten', { p_prompt: prompt, p_text: text }));
export const einordnen = async (prompt: string, text: string) =>
  unwrap<null>(await db.rpc('academy_gruppenfrage_einordnen', { p_prompt: prompt, p_text: text }));

/** Etwa ein Drittel, mindestens drei (wie in der Datenbank) */
export const auswahlGroesse = (n: number) => Math.min(n, Math.max(3, Math.round(n / 3)));

const ZAHLWORT = ['', 'Eine Person', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Elf', 'Zwölf'];
/** „Vier aus deiner Gruppe bekommen dieselbe Frage.“ */
export function mitSatz(n: number) {
  if (n <= 0) return 'Nur du bekommst diese Frage.';
  if (n === 1) return 'Eine Person aus deiner Gruppe bekommt dieselbe Frage.';
  return `${ZAHLWORT[n] ?? n} aus deiner Gruppe bekommen dieselbe Frage.`;
}
