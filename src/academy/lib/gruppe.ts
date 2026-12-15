// Gruppe, Mitglieder, Lernpartner und Rolle „Trainerin“ (Migration 20261210130000_academy_gruppen.sql).
// Gemeinsame Grundlage für Gruppe (W7), Trainerin (W10), Platz (W13), Gruppenfrage (W16), Lernpartner (W21).
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';

export const db = supabase as unknown as {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: any; error: { message: string } | null }>; // eslint-disable-line @typescript-eslint/no-explicit-any
};

export function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export interface Gruppe {
  id: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  min_size: number;
  max_size: number;
  live_weekday: number | null;
  live_time: string | null;
  join_url: string | null;
  status: 'geplant' | 'laeuft' | 'beendet';
}
export interface Mitglied { user_id: string; name: string; rolle: 'teilnehmer' | 'trainerin' | 'mentor' }
export interface MeineGruppe {
  gruppe: Gruppe;
  ich_rolle: Mitglied['rolle'];
  partner: { user_id: string; name: string } | null;
  mitglieder: Mitglied[];
  zusagen: number;
}

export function useMeineGruppe() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'gruppe', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => unwrap<MeineGruppe | null>(await db.rpc('academy_meine_gruppe')),
  });
}

export function useIstTrainerin() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'trainerin', user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => unwrap<boolean>(await db.rpc('academy_ist_trainerin')),
  });
}

const WOCHENTAGE = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export function wochentag(n: number | null) { return n ? WOCHENTAGE[n] : ''; }
export function datum(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '[Datum]';
}
