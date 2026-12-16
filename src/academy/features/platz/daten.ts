// W13 Zusage und Platz: Datenzugriff (Migration 20261210140300_academy_platz.sql).
// Alles über Funktionen: die eigene Bewerbung, die zugesagte Gruppe und die echte Zahl der Zusagen.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';

export type Status = 'entwurf' | 'eingereicht' | 'gespraech_gebucht' | 'zugesagt' | 'noch_nicht';

export interface MeinPlatz {
  bewerbung: {
    id: string;
    status: Status;
    begruendung: string | null;
    entschieden_at: string | null;
    angenommen_at: string | null;
  };
  termin: { starts_at: string; dauer_min: number } | null;
  gruppe: {
    id: string;
    name: string;
    starts_on: string | null;
    live_weekday: number | null;
    live_time: string | null;
    min_size: number;
    max_size: number;
    status: 'geplant' | 'laeuft' | 'beendet';
  } | null;
  zusagen: number | null;
  mitglied: boolean;
}

export const PLATZ_KEY = ['academy', 'platz'] as const;

export function useMeinPlatz() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...PLATZ_KEY, user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => unwrap<MeinPlatz | null>(await db.rpc('academy_mein_platz')),
  });
}

export const annehmen = async () => unwrap<MeinPlatz>(await db.rpc('academy_platz_annehmen'));
export const zurueckgeben = async () => unwrap<MeinPlatz>(await db.rpc('academy_platz_zurueckgeben'));

const TZ = 'Europe/Berlin';
const kurzTag = (d: Date) => new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: TZ }).format(d).replace(/\.$/, '');
const uhr = (d: Date) => new Intl.DateTimeFormat('de-DE', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(d);

/** „9:30“ */
export const uhrzeit = (iso: string) => uhr(new Date(iso));
/** „Mi, 9:30“ */
export const terminKurz = (iso: string) => { const d = new Date(iso); return `${kurzTag(d)}, ${uhr(d)}`; };
/** „Mi, 16. Dezember, 9:30 Uhr“ */
export const terminLang = (iso: string) => {
  const d = new Date(iso);
  return `${kurzTag(d)}, ${new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TZ }).format(d)}, ${uhr(d)}\u00a0Uhr`;
};
/** „14. Januar“ */
export const tagMonat = (iso: string) => new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(iso));
/** „14. April 2027“ */
export const tagMonatJahr = (d: Date) => new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(d);
/** Datum ohne Uhrzeit (DATE aus der Datenbank) als „9. Januar 2027“, sonst der sichtbare Platzhalter. */
export const startDatum = (d: string | null) => {
  if (!d) return '[Datum]';
  const [j, m, t] = d.split('-').map(Number);
  return new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(j, m - 1, t));
};
/** „18 Uhr“ oder „18:30 Uhr“ aus „18:00:00“ */
export const uhrText = (t: string | null) => {
  if (!t) return '[Uhrzeit]';
  const [h, m] = t.split(':');
  return m && m !== '00' ? `${Number(h)}:${m}\u00a0Uhr` : `${Number(h)}\u00a0Uhr`;
};
/** Neu bewerben: drei Monate nach dem Bescheid. */
export const neuAb = (iso: string) => { const d = new Date(iso); d.setMonth(d.getMonth() + 3); return d; };
