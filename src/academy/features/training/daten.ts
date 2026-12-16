// Versuche im Trainingsraum (Migration 20261210160200_academy_training.sql). Privat, bis geteilt wird.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db } from '../../lib/gruppe';

export interface Versuch { id: string; training_key: string; stufe: number; created_at: string; abgeschlossen_at: string | null; geteilt: boolean }

export const versucheKey = (uid?: string) => ['academy', 'training', uid] as const;

export function useVersuche() {
  const { user } = useAuth();
  return useQuery({
    queryKey: versucheKey(user?.id),
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async (): Promise<Versuch[]> => {
      const { data, error } = await db.from('academy_training_sessions')
        .select('id,training_key,stufe,created_at,abgeschlossen_at,geteilt')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return (data ?? []) as Versuch[];
    },
  });
}

/** Die letzten abgeschlossenen Versuche mit den Pflichtpunkten (für die Kachel in der Übersicht) */
export interface Auswertung { training_key: string; stufe: number; created_at: string; pflichtpunkte: Record<string, unknown> }
export function useLetzteAuswertungen() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...versucheKey(user?.id), 'pflichtpunkte'],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async (): Promise<Auswertung[]> => {
      const { data, error } = await db.from('academy_training_sessions')
        .select('training_key,stufe,created_at,pflichtpunkte')
        .eq('user_id', user!.id).not('abgeschlossen_at', 'is', null)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw new Error(error.message);
      return (data ?? []) as Auswertung[];
    },
  });
}

export async function versuchSpeichern(v: { training_key: string; stufe: number; verlauf: unknown[]; pflichtpunkte: Record<string, unknown> }) {
  const { data, error } = await db.from('academy_training_sessions')
    .insert({ ...v, abgeschlossen_at: new Date().toISOString() })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data as { id: string };
}

export async function teilen(id: string) {
  const { error } = await db.from('academy_training_sessions').update({ geteilt: true }).eq('id', id);
  if (error) throw new Error(error.message);
}

/** „Noch nicht geübt“ · „1 Versuch · heute“ · „3 Versuche · zuletzt am 12.12.“ */
export function stand(versuche: Versuch[] | undefined, training: string, stufe: number) {
  const liste = (versuche ?? []).filter((v) => v.training_key === training && v.stufe === stufe && v.abgeschlossen_at);
  if (!liste.length) return { anzahl: 0, text: 'Noch nicht geübt' };
  const zuletzt = new Date(liste[0].created_at);
  const heute = new Date();
  const istHeute = zuletzt.toDateString() === heute.toDateString();
  const wann = istHeute ? 'heute' : `zuletzt am ${zuletzt.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}`;
  return { anzahl: liste.length, text: `${liste.length} ${liste.length === 1 ? 'Versuch' : 'Versuche'} · ${wann}` };
}
