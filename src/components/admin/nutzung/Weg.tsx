import { Fragment, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { useNutzungWeg } from '@/hooks/useNutzung';
import {
  WEG_HEADHUNTER_PLATTFORM_AB, groessterVerlust, quelleName, wegSpalten, wegZeilen,
} from '@/lib/nutzung';
import { cn } from '@/lib/utils';
import { Fehler, Kasten, Laden } from './teile';
import type { Springe } from './typen';

/** Reiter „Weg“: Schritte von der Aufnahme bzw. dem Onboarding bis zur Einstellung, je Quelle. */
export function WegReiter({ rolle, setRolle, tage, mitTest, springe }: {
  rolle: 'kunden' | 'headhunter';
  setRolle: (r: 'kunden' | 'headhunter') => void;
  tage: number;
  mitTest: boolean;
  springe: Springe;
}) {
  const { data, isLoading, error } = useNutzungWeg(rolle, tage, mitTest);
  const spalten = useMemo(() => (data ? wegSpalten(data) : []), [data]);
  const zeilen = useMemo(() => (data ? wegZeilen(data, spalten) : []), [data, spalten]);
  const verlust = useMemo(() => groessterVerlust(zeilen), [zeilen]);
  const raster = { gridTemplateColumns: `minmax(0,1.8fr) repeat(${spalten.length + 2}, minmax(0,0.6fr))` };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label="Weg von">
          {(['kunden', 'headhunter'] as const).map((r) => (
            <Button key={r} size="sm" variant={rolle === r ? 'secondary' : 'ghost'} className="h-7 px-3" onClick={() => setRolle(r)}>
              {r === 'kunden' ? 'Kunden' : 'Headhunter'}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {rolle === 'kunden' ? 'Aufnahmen' : 'Onboardings'}, begonnen in den letzten {tage} Tagen
        </p>
      </div>

      {isLoading ? <Laden /> : error || !data ? <Fehler fehler={error} /> : (
        <>
          <Kasten>
            <div className="overflow-x-auto">
              <div className="grid min-w-[560px] gap-x-3 gap-y-2 text-sm" style={raster}>
                <span className="text-xs text-muted-foreground">Schritt</span>
                {spalten.map((q) => <span key={q} className="text-xs text-muted-foreground">{quelleName(q)}</span>)}
                <span className="text-xs text-muted-foreground">Gesamt</span>
                <span className="text-xs text-muted-foreground">Weiter</span>

                <span className="text-muted-foreground">
                  {rolle === 'kunden' ? 'Website besucht' : '/headhunter gelesen'}
                  <span className="ml-1.5 rounded border px-1 text-[10px]">Einwilligung, später</span>
                </span>
                {spalten.map((q) => <span key={q} className="text-muted-foreground">–</span>)}
                <span className="text-muted-foreground">–</span><span />

                {rolle === 'kunden' && data.link_geoeffnet != null && (
                  <>
                    <span>Aufnahme-Link geöffnet</span>
                    {spalten.map((q) => <span key={q} className="text-muted-foreground">·</span>)}
                    <span className="tabular-nums">{data.link_geoeffnet}</span><span />
                  </>
                )}

                {zeilen.map((z, i) => (
                  <Fragment key={z.key}>
                    {rolle === 'headhunter' && z.key === WEG_HEADHUNTER_PLATTFORM_AB && (
                      <span className="pt-2 text-xs text-muted-foreground" style={{ gridColumn: '1 / -1' }}>auf der Plattform</span>
                    )}
                    <span className={cn(i === zeilen.length - 1 && 'font-semibold')}>{z.name}</span>
                    {spalten.map((q) => <span key={q} className="tabular-nums">{z.werte[q]}</span>)}
                    <span className="tabular-nums font-medium">{z.gesamt}</span>
                    <span className="tabular-nums text-muted-foreground">{z.weiter == null ? '' : `${z.weiter} %`}</span>
                  </Fragment>
                ))}
              </div>
            </div>
            {rolle === 'kunden' && (
              <p className="mt-3 text-[11px] text-muted-foreground">
                Quelle: Antwort „Wie sind Sie auf uns gekommen?“, sonst <code>?quelle=</code> aus dem Website-Link, sonst die Art des Aufnahme-Links.
              </p>
            )}
          </Kasten>

          <div className="grid gap-4 md:grid-cols-2">
            <Kasten titel="Größter Verlust">
              {verlust ? (
                <p className="text-sm">
                  {verlust.von.name} → {verlust.nach.name}: {verlust.von.gesamt} → {verlust.nach.gesamt}
                  <button type="button" className="ml-2 underline underline-offset-2"
                    onClick={() => springe(rolle === 'kunden' ? 'kunden' : 'headhunter')}>
                    {rolle === 'kunden' ? 'Abgebrochene Aufnahmen' : 'Wer dort hängt'}
                  </button>
                </p>
              ) : <p className="text-sm text-muted-foreground">Noch zu wenige Fälle.</p>}
            </Kasten>
            <Kasten titel="Website-Zahlen">
              <p className="text-sm text-muted-foreground">
                Besuche und Klicks auf der Website kommen mit Etappe 3, nur von Besuchern mit Einwilligung.
                Ein Website-Besuch wird nie einer Person zugeordnet, mit wandert nur die Quelle.
              </p>
            </Kasten>
          </div>
        </>
      )}
    </div>
  );
}
