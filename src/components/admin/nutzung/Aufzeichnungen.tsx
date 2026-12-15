import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ladeAufzeichnungen, seitenName, sekundenText, type Filter } from '@/lib/nutzungPosthog';
import { FilterLeiste } from './FilterLeiste';
import { Abspieler } from './Abspieler';
import { NichtVerbunden } from './Seiten';
import { Kasten, Laden, Leer } from './teile';

/** Reiter „Aufzeichnungen“: alle Aufzeichnungen von Website und Aufnahme, neueste zuerst. */
export function AufzeichnungenReiter({ tage }: { tage: number }) {
  const [offen, setOffen] = useState<{ id: string; titel: string } | null>(null);
  const [filter, setFilter] = useState<Filter>({});
  const liste = useQuery({ queryKey: ['nutzung', 'aufz', null, false, tage, filter], queryFn: () => ladeAufzeichnungen(Math.min(tage, 90), undefined, false, filter), staleTime: 5 * 60_000 });

  if (offen) return <Abspieler id={offen.id} titel={offen.titel} onZurueck={() => setOffen(null)} />;
  if (liste.isLoading) return <Laden />;
  if (!liste.data?.verbunden) return <NichtVerbunden grund={liste.data?.fehler} />;
  if (liste.data.fehler) return <Leer>{liste.data.fehler}</Leer>;
  const zeilen = liste.data.zeilen ?? [];

  return (
    <div className="space-y-4">
      <FilterLeiste filter={filter} setFilter={setFilter} />
      <Kasten titel="Aufzeichnungen" rechts={<span className="text-xs text-muted-foreground">nur mit Einwilligung · nach 30 Tagen gelöscht</span>}>
        {zeilen.length === 0 ? <Leer>Noch keine Aufzeichnungen.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 font-normal">Wann</th>
                  <th className="py-1.5 pr-3 font-normal">Beginn auf</th>
                  <th className="py-1.5 pr-3 font-normal">Dauer</th>
                  <th className="py-1.5 pr-3 font-normal">Klicks</th>
                  <th className="py-1.5 pr-3 font-normal">Fehler</th>
                  <th className="py-1.5 font-normal" />
                </tr>
              </thead>
              <tbody>
                {zeilen.map((a) => {
                  let pfad = a.start_url ?? '';
                  try { pfad = new URL(pfad).pathname; } catch { /* bleibt */ }
                  const titel = `Besucher · ${seitenName(pfad)}`;
                  return (
                    <tr key={a.id} className="border-t">
                      <td className="py-2 pr-3 tabular-nums">{new Date(a.start).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td className="py-2 pr-3">{seitenName(pfad)}</td>
                      <td className="py-2 pr-3 tabular-nums">{sekundenText(a.aktiv ?? a.dauer)}</td>
                      <td className="py-2 pr-3 tabular-nums">{a.klicks ?? '–'}</td>
                      <td className="py-2 pr-3 tabular-nums">{a.fehler || '–'}</td>
                      <td className="py-2 text-right">
                        <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => setOffen({ id: a.id, titel })}>▶ Abspielen</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Kasten>
      <p className="text-xs text-muted-foreground">Besucher bleiben anonym: keine Namen, keine Verbindung von Website-Besuch und Aufnahme. Kandidaten-, Vertrags- und Rechnungsbereiche werden nie aufgezeichnet.</p>
    </div>
  );
}
