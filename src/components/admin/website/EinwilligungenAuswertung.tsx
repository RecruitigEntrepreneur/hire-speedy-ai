import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { FASSUNG } from '@/lib/einwilligung';

/**
 * Website & Besucher › Einwilligungen (01.12.2026): wie viele bei der Frage zugestimmt haben, je Zweck,
 * Ort (Website/Aufnahme) und Sprache. Je Einwilligungs-ID zählt die letzte Wahl im Zeitraum.
 * Gespeichert ist nur: zufällige ID, Fassung, Zwecke, Ort, Sprache, Zeit – kein Name, keine IP.
 */

interface Auswertung {
  gefragt: number; alle: number; keine: number; auswahl: number; statistik: number; verbessern: number;
  je_ort: { ort: string; n: number; statistik: number; verbessern: number }[];
  je_sprache: { sprache: string; n: number; verbessern: number; fassung: number }[];
}

const SPRACHE: Record<string, string> = { de: 'Deutsch', en: 'English', sv: 'Svenska', nb: 'Norsk', '?': 'unbekannt' };
const anteil = (n: number, von: number) => (von > 0 ? `${Math.round((n / von) * 100)} %` : '–');

export function EinwilligungenAuswertung({ tage }: { tage: number }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['website', 'einwilligungen', tage],
    queryFn: async () => {
      const { data: d, error: e } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: Auswertung | null; error: { message: string } | null }>)('admin_nutzung_einwilligungen', { p_tage: tage });
      if (e) throw new Error(e.message);
      return d;
    },
    staleTime: 60_000,
  });

  if (isLoading) return <p className="py-8 text-sm text-muted-foreground">Lädt …</p>;
  if (error || !data) {
    return <p className="py-8 text-sm text-muted-foreground">Die Auswertung ist in dieser Datenbank noch nicht angelegt (Migration 20261201090000).</p>;
  }
  const g = data.gefragt;
  const ort = (o: string) => data.je_ort.find((x) => x.ort === o);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Gefragt', String(g)], ['Alle akzeptiert', anteil(data.alle, g)], ['Alle abgelehnt', anteil(data.keine, g)], ['Eigene Auswahl', anteil(data.auswahl, g)]].map(([n, w]) => (
          <div key={n} className="rounded-lg bg-muted/60 px-3 py-2.5">
            <p className="text-xs text-muted-foreground">{n}</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">{w}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Zustimmung je Zweck</CardTitle>
            <CardDescription>Letzte Wahl je Einwilligungs-ID, letzte {tage} Tage.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,0.7fr))] gap-x-3 gap-y-2 text-sm">
              <span className="text-xs text-muted-foreground">Zweck</span><span className="text-xs text-muted-foreground">Website</span>
              <span className="text-xs text-muted-foreground">Aufnahme</span><span className="text-xs text-muted-foreground">Gesamt</span>
              <span>Statistik</span>
              <span className="tabular-nums">{anteil(ort('website')?.statistik ?? 0, ort('website')?.n ?? 0)}</span>
              <span className="tabular-nums">{anteil(ort('aufnahme')?.statistik ?? 0, ort('aufnahme')?.n ?? 0)}</span>
              <span className="tabular-nums">{anteil(data.statistik, g)}</span>
              <span>Seite verbessern</span>
              <span className="tabular-nums">{anteil(ort('website')?.verbessern ?? 0, ort('website')?.n ?? 0)}</span>
              <span className="tabular-nums">{anteil(ort('aufnahme')?.verbessern ?? 0, ort('aufnahme')?.n ?? 0)}</span>
              <span className="tabular-nums">{anteil(data.verbessern, g)}</span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">In der Aufnahme wird nicht gefragt; dort zählen nur Änderungen über „Cookie-Einstellungen“.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Nach Sprache</CardTitle>
            <CardDescription>Aktuelle Fassung des Textes: {FASSUNG}.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.je_sprache.length === 0 ? <p className="text-sm text-muted-foreground">Noch keine Wahl gespeichert.</p> : (
              <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,0.7fr))] gap-x-3 gap-y-2 text-sm">
                <span className="text-xs text-muted-foreground">Sprache</span><span className="text-xs text-muted-foreground">gefragt</span>
                <span className="text-xs text-muted-foreground">Seite verbessern</span><span className="text-xs text-muted-foreground">Fassung</span>
                {data.je_sprache.map((s) => (
                  <div key={s.sprache} className="contents">
                    <span>{SPRACHE[s.sprache] ?? s.sprache}</span>
                    <span className="tabular-nums">{s.n}</span>
                    <span className="tabular-nums">{anteil(s.verbessern, s.n)}</span>
                    <span className="tabular-nums">{s.fassung}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">Gespeichert wird je Wahl nur: zufällige Einwilligungs-ID, Fassung, Zwecke, Ort, Sprache, Zeit – kein Name, keine IP. Das ist zugleich der Nachweis der Einwilligung.</p>
    </div>
  );
}
