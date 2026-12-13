// W14 · Daten für „Dein Start“: Bereich, Netzwerk, Lernblöcke (Tabelle academy_plans,
// Migration 20261210150100_academy_start.sql). Nur die eigene Zeile ist lesbar.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db } from '../../lib/gruppe';

export const BEREICHE = ['Finance', 'IT', 'Sales', 'Engineering', 'HR', 'Operations', 'Legal', 'Healthcare', 'Executive'] as const;
export const TAGE_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const TAGE_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

/** tag: 1 = Montag … 7 = Sonntag, Zeiten „HH:MM“ */
export interface Block { tag: number; von: string; bis: string }
export interface Plan { bereich: string | null; netzwerk: string; bloecke: Block[] }

/** Vorschlag aus dem Wireframe: Di 19–21 · Do 19–21 · Sa 9–12 = 7 Stunden */
export const VORSCHLAG: Block[] = [
  { tag: 2, von: '19:00', bis: '21:00' },
  { tag: 4, von: '19:00', bis: '21:00' },
  { tag: 6, von: '09:00', bis: '12:00' },
];

export const planSchluessel = (userId?: string) => ['academy', 'plan', userId];

export function usePlan() {
  const { user } = useAuth();
  return useQuery({
    queryKey: planSchluessel(user?.id),
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<Plan | null> => {
      const { data, error } = await db.from('academy_plans').select('bereich,netzwerk,bloecke').maybeSingle();
      if (error) throw new Error(error.message);
      return data ? { bereich: data.bereich ?? null, netzwerk: data.netzwerk ?? '', bloecke: sortiert(data.bloecke ?? []) } : null;
    },
  });
}

export async function planSpeichern(userId: string, plan: Plan) {
  const { error } = await db.from('academy_plans').upsert(
    { user_id: userId, bereich: plan.bereich, netzwerk: plan.netzwerk.slice(0, 1000), bloecke: plan.bloecke },
    { onConflict: 'user_id' },
  );
  if (error) throw new Error(error.message);
}

export const minuten = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const dauer = (b: Block) => Math.max(0, minuten(b.bis) - minuten(b.von));
export const summeMinuten = (bloecke: Block[]) => bloecke.reduce((s, b) => s + dauer(b), 0);

export function sortiert(bloecke: Block[]) {
  return [...bloecke].sort((a, b) => a.tag - b.tag || minuten(a.von) - minuten(b.von));
}

/** „19:00“ → „19“, „19:30“ → „19:30“ */
export const kurz = (hhmm: string) => (hhmm.endsWith(':00') ? String(Number(hhmm.slice(0, 2))) : hhmm.replace(/^0/, ''));
export const blockText = (b: Block) => `${TAGE_KURZ[b.tag - 1]} ${kurz(b.von)}–${kurz(b.bis)}`;

/** 420 → „7 Stunden“, 450 → „7,5 Stunden“, 60 → „1 Stunde“ */
export function stundenText(min: number, kurzform = false) {
  const h = Math.round((min / 60) * 10) / 10;
  const zahl = h.toLocaleString('de-DE');
  if (kurzform) return `${zahl} Std.`;
  return `${zahl} ${h === 1 ? 'Stunde' : 'Stunden'}`;
}

/** Überschneiden sich zwei Blöcke am selben Tag? */
export function ueberschneidung(bloecke: Block[], neu: Block) {
  return bloecke.some((b) => b.tag === neu.tag && minuten(neu.von) < minuten(b.bis) && minuten(b.von) < minuten(neu.bis));
}
