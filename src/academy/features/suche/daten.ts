// W18 · Suche über alles (Migration 20261210150400_academy_suche.sql, nutzt die Absatz-Tabelle aus W17).
// Treffer im Ausschnitt kommen mit chr(2) … chr(3) markiert; teile() macht daraus Stücke für <mark>.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';

export interface LektionTreffer { lesson_id: string; nummer: string; titel: string; ausschnitt: string; stellen: number; gesperrt: boolean }
export interface VorlageTreffer { lesson_id: string; nummer: string; titel: string; ausschnitt: string; gesperrt: boolean }
export interface NotizTreffer { id: string; lesson_id: string; nummer: string; lektion: string; ausschnitt: string }
export interface Ergebnis { lektionen: LektionTreffer[]; vorlagen: VorlageTreffer[]; notizen: NotizTreffer[] }

export const OFT_GESUCHT = ['Kündigungsfrist', 'Briefing', 'Marktkarte', 'Erstanruf', 'Gegenangebot'];

export function useSuche(q: string) {
  const { user } = useAuth();
  const begriff = q.trim();
  return useQuery({
    queryKey: ['academy', 'suche', user?.id, begriff],
    enabled: !!user && begriff.length >= 2,
    staleTime: 60_000,
    placeholderData: (vorher) => vorher,
    queryFn: async () => unwrap<Ergebnis>(await db.rpc('academy_suche', { p_q: begriff })),
  });
}

const AN = String.fromCharCode(2);
const AUS = String.fromCharCode(3);

/** Ausschnitt mit Marken → Stücke, die Treffer sind oder nicht (für <mark>). */
export function teile(text: string): { text: string; treffer: boolean }[] {
  const out: { text: string; treffer: boolean }[] = [];
  let treffer = false;
  let puffer = '';
  for (const z of text) {
    if (z === AN || z === AUS) {
      if (puffer) out.push({ text: puffer, treffer });
      puffer = '';
      treffer = z === AN;
    } else puffer += z;
  }
  if (puffer) out.push({ text: puffer, treffer });
  return out;
}

export const ohneMarken = (text: string) => text.split(AN).join('').split(AUS).join('');
