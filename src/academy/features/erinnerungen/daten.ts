// W23 · Erinnerungen: Einstellungen (academy_notification_prefs) und was heute anstünde
// (academy_erinnerungen_heute), Migration 20261210150500_academy_erinnerungen.sql.
//
// VERSAND IST NICHT GEBAUT. Geplant: Edge Function „academy-erinnerungen“, stündlich per Cron.
// Sie liest die Einstellungen, rechnet je Person wie academy_erinnerungen_heute(), bündelt alles
// Fällige zu höchstens zwei Mails am Tag und verschickt über den Mail-Dienst der Plattform
// (supabase/functions/send-email, Resend) mit Abmeldelink und List-Unsubscribe-Kopf in jeder Mail.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';

export interface Einstellungen {
  live_runde: boolean;
  abgabe_vortag: boolean;
  wiederholen: boolean;
  wochenrueckblick: boolean;
}
export const STANDARD: Einstellungen = { live_runde: true, abgabe_vortag: true, wiederholen: true, wochenrueckblick: false };

export interface Heute {
  heute: string;
  wochentag: number; // 1 = Montag … 7 = Sonntag
  wiederholen: { faellig: number };
  live: { gruppe: string; beginn: string; heute: boolean; join_url: string | null } | null;
  abgaben: { titel: string; frist: string }[];
  woche: { themen_bestanden: number; wiederholt: number };
}

export const einstellungenSchluessel = (userId?: string) => ['academy', 'erinnerungen', 'einstellungen', userId];

export function useEinstellungen() {
  const { user } = useAuth();
  return useQuery({
    queryKey: einstellungenSchluessel(user?.id),
    enabled: !!user,
    queryFn: async (): Promise<Einstellungen> => {
      const { data, error } = await db.from('academy_notification_prefs')
        .select('live_runde,abgabe_vortag,wiederholen,wochenrueckblick').maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? STANDARD;
    },
  });
}

export async function einstellungenSpeichern(userId: string, e: Einstellungen) {
  const { error } = await db.from('academy_notification_prefs').upsert({ user_id: userId, ...e }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

export function useHeute() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'erinnerungen', 'heute', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => unwrap<Heute>(await db.rpc('academy_erinnerungen_heute')),
  });
}
