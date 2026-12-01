import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { seitenName } from '@/lib/nutzungPosthog';
import { Kasten, Leer } from './teile';
import { Abspieler } from './Abspieler';

/**
 * Nutzung & Verhalten › Personen: Plattform-Nutzung einer Person (Etappe G, 01.12.2026).
 * Nur mit App-Einwilligung und Schalter „Plattform-Messung“. Nicht für Liga, Partnerstatus oder Honorar.
 */
type Besuch = { zeit: string; kanal: string; seiten: number; pfade: string[]; bereich: string };

export function PlattformNutzung({ userId }: { userId: string | null | undefined }) {
  const [spiel, setSpiel] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['nutzung', 'plattform-person', userId],
    enabled: Boolean(userId),
    queryFn: async () => (await supabase.functions.invoke('nutzung-posthog', { body: { action: 'person_besuche', kennung: userId } })).data as { verbunden?: boolean; besuche?: (Besuch & { sitzung?: string })[] } | null,
    staleTime: 5 * 60_000,
  });
  if (!userId) return null;
  if (spiel) return <Abspieler id={spiel} titel="Plattform" onZurueck={() => setSpiel(null)} />;
  const besuche = (q.data?.besuche ?? []).filter((b) => b.bereich === 'plattform');
  const zaehler = new Map<string, number>();
  besuche.forEach((b) => b.pfade.forEach((p) => zaehler.set(p, (zaehler.get(p) ?? 0) + 1)));
  const meist = [...zaehler.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <Kasten titel="Plattform-Nutzung" rechts={<span className="text-xs text-muted-foreground">nur mit App-Einwilligung · nicht für Liga oder Honorar</span>}>
      {besuche.length === 0 ? <Leer>Keine Plattform-Besuche erfasst (keine Einwilligung oder Schalter „Plattform-Messung“ aus).</Leer> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Meistgenutzt</p>
            <ul className="space-y-1 text-sm">{meist.map(([p, n]) => <li key={p} className="flex justify-between gap-2"><span className="truncate">{seitenName(p)}</span><span className="tabular-nums text-muted-foreground">{n}×</span></li>)}</ul>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Letzte Besuche</p>
            <ol className="space-y-1 text-sm">
              {besuche.slice(-8).reverse().map((b, i) => (
                <li key={i} className="flex gap-2">
                  <span className="w-20 shrink-0 tabular-nums text-muted-foreground">{format(new Date(b.zeit), 'dd.MM. HH:mm', { locale: de })}</span>
                  <span className="min-w-0 flex-1 truncate">{b.pfade.map(seitenName).join(' → ')}</span>
                  {b.sitzung && <button type="button" className="text-xs hover:underline" onClick={() => setSpiel(b.sitzung!)}>▶</button>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Kasten>
  );
}
