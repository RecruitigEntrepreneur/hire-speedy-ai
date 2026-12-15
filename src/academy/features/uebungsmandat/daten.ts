// Daten des Übungsmandats (Migration 20261210160100_academy_uebungsmandat.sql).
// Lesen in einem Aufruf, Schreiben nur über Funktionen: Status und Zeitpunkte setzt der Server.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';
import type { Inhalt } from './inhalt';

export type Status = 'entwurf' | 'eingereicht' | 'zurueck' | 'angenommen';
export type Sichtbarkeit = 'gruppe' | 'trainerin';

export interface StueckZeile {
  id: string;
  stueck: number;
  inhalt: Inhalt;
  status: Status;
  sichtbarkeit: Sichtbarkeit;
  version: number;
  eingereicht_at: string | null;
  updated_at: string;
}
export interface Kommentar { id: string; stueck: number; rolle: 'trainerin' | 'lernpartner'; text: string; created_at: string; autor: string }
export interface Mandat { stuecke: StueckZeile[]; kommentare: Kommentar[] }

export const mandatKey = (uid?: string) => ['academy', 'uebungsmandat', uid] as const;

export function useMandat() {
  const { user } = useAuth();
  return useQuery({
    queryKey: mandatKey(user?.id),
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => unwrap<Mandat>(await db.rpc('academy_uebungsmandat')),
  });
}

type Antwort = Pick<StueckZeile, 'status' | 'version' | 'updated_at'> & Partial<Pick<StueckZeile, 'sichtbarkeit' | 'eingereicht_at'>>;

export async function speichern(stueck: number, inhalt: Inhalt, sichtbarkeit: Sichtbarkeit) {
  return unwrap<Antwort>(await db.rpc('academy_uebungsmandat_speichern', { p_stueck: stueck, p_inhalt: inhalt, p_sichtbarkeit: sichtbarkeit }));
}
export async function einreichen(stueck: number, sichtbarkeit: Sichtbarkeit) {
  return unwrap<Antwort>(await db.rpc('academy_uebungsmandat_einreichen', { p_stueck: stueck, p_sichtbarkeit: sichtbarkeit }));
}
export async function weiterBearbeiten(stueck: number) {
  return unwrap<Antwort>(await db.rpc('academy_uebungsmandat_bearbeiten', { p_stueck: stueck }));
}

/** Ein Beispiel aus der Bibliothek (W19), zum Vergleich neben dem eigenen Stück */
export interface BeispielKurz { id: string; art: string; titel: string; herkunft: string; inhalt: Inhalt }
export function useBeispiel(id: string | null) {
  return useQuery({
    queryKey: ['academy', 'beispiel', id],
    enabled: !!id,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<BeispielKurz | null> => {
      const { data, error } = await db.from('academy_examples').select('id,art,titel,herkunft,inhalt').eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return (data ?? null) as BeispielKurz | null;
    },
  });
}

export type Anzeige = 'offen' | 'entwurf' | 'eingereicht' | 'rueckmeldung';

/** Status für die Liste links: offen · Entwurf · eingereicht · Rückmeldung da */
export function anzeige(z: StueckZeile | undefined, kommentare: Kommentar[]): Anzeige {
  if (!z) return 'offen';
  if (z.status === 'zurueck' || z.status === 'angenommen') return 'rueckmeldung';
  if (z.status === 'eingereicht') {
    const seit = z.eingereicht_at ? new Date(z.eingereicht_at).getTime() : 0;
    return kommentare.some((k) => k.stueck === z.stueck && new Date(k.created_at).getTime() >= seit) ? 'rueckmeldung' : 'eingereicht';
  }
  return 'entwurf';
}
export const ANZEIGE_TEXT: Record<Anzeige, string> = { offen: 'offen', entwurf: 'Entwurf', eingereicht: 'eingereicht', rueckmeldung: 'Rückmeldung da' };

/** Zusage: Rückmeldung innerhalb von drei Werktagen (◆ erst nach Entscheidung, siehe Bericht). */
export const RUECKMELDUNG_WERKTAGE = 3;
export function werktageSpaeter(iso: string | Date, tage = RUECKMELDUNG_WERKTAGE) {
  const d = new Date(iso);
  let n = 0;
  while (n < tage) {
    d.setDate(d.getDate() + 1);
    const w = d.getDay();
    if (w !== 0 && w !== 6) n++;
  }
  return d;
}
export const tagMonat = (d: Date | string) => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
export const uhrzeit = (d: Date | string) => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
