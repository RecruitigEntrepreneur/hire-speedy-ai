import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sekundenText, type Filter, type Herkunft, type StadtZeile } from '@/lib/nutzungPosthog';
import { Kasten, Leer } from '@/components/admin/nutzung/teile';
import { lage, landName, regionName, stadtName } from './ortsdaten';

/**
 * Website & Besucher › Besucher › Orte (16.12.2026, Marko: Variante A + B).
 * Links die Karte (Punktgröße = Besuche), rechts alle Städte. Klick auf Punkt oder Zeile filtert die ganze Seite.
 */

const SICHTBAR = 10;

function Karte({ staedte, gewaehlt, onWahl }: { staedte: StadtZeile[]; gewaehlt?: string; onWahl: (z: StadtZeile) => void }) {
  const [umrisse, setUmrisse] = useState<number[][] | null>(null);
  useEffect(() => {
    let aktiv = true;
    import('./europaUmrisse').then((m) => { if (aktiv) setUmrisse(m.UMRISSE); }).catch(() => { /* Karte ohne Umrisse */ });
    return () => { aktiv = false; };
  }, []);

  const punkte = useMemo(() => staedte
    .map((z) => ({ z, l: lage(z) }))
    .filter((p): p is { z: StadtZeile; l: NonNullable<ReturnType<typeof lage>> } =>
      !!p.l && p.l.laenge > -25 && p.l.laenge < 45 && p.l.breite > 34 && p.l.breite < 72), [staedte]);
  const ausserhalb = staedte.filter((z) => !punkte.some((p) => p.z === z));

  // Mercator, auf die Punkte zugeschnitten (mindestens etwa Deutschland groß), Seitenverhältnis 4 : 3.
  const B = 400, H = 300;
  const y = (breite: number) => Math.log(Math.tan(Math.PI / 4 + (breite * Math.PI) / 360)) * (180 / Math.PI);
  const rahmen = useMemo(() => {
    const ls = punkte.map((p) => p.l.laenge), ys = punkte.map((p) => y(p.l.breite));
    let x0 = ls.length ? Math.min(...ls) : 5, x1 = ls.length ? Math.max(...ls) : 15;
    let y0 = ys.length ? Math.min(...ys) : y(47), y1 = ys.length ? Math.max(...ys) : y(55);
    const mitteX = (x0 + x1) / 2, mitteY = (y0 + y1) / 2;
    let breiteX = Math.max(12, (x1 - x0) * 1.3), hoeheY = Math.max(9, (y1 - y0) * 1.3);
    if (breiteX / hoeheY > B / H) hoeheY = breiteX * (H / B); else breiteX = hoeheY * (B / H);
    x0 = mitteX - breiteX / 2; x1 = mitteX + breiteX / 2; y0 = mitteY - hoeheY / 2; y1 = mitteY + hoeheY / 2;
    return { x0, y1, k: B / (x1 - x0) };
  }, [punkte]);
  const px = (laenge: number) => (laenge - rahmen.x0) * rahmen.k;
  const py = (breite: number) => (rahmen.y1 - y(breite)) * rahmen.k;

  const wege = useMemo(() => (umrisse ?? []).map((ring) => {
    let d = '';
    for (let i = 0; i < ring.length; i += 2) d += `${i ? 'L' : 'M'}${px(ring[i]).toFixed(1)} ${py(ring[i + 1]).toFixed(1)}`;
    return `${d}Z`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }).join(''), [umrisse, rahmen]);

  const max = Math.max(1, ...punkte.map((p) => p.z.besuche));
  const groesste = [...punkte].sort((a, b) => b.z.besuche - a.z.besuche).slice(0, 3);

  return (
    <div>
      <svg viewBox={`0 0 ${B} ${H}`} className="block h-auto w-full overflow-hidden rounded-lg border bg-background" role="img"
        aria-label={`Karte: ${punkte.map((p) => `${stadtName(p.z.stadt)} ${p.z.besuche}`).join(', ')}`}>
        {wege && <path d={wege} className="fill-muted stroke-foreground/25" strokeWidth={0.6} strokeLinejoin="round" />}
        {[...punkte].sort((a, b) => b.z.besuche - a.z.besuche).map(({ z, l }) => {
          const r = 3.5 + 13 * Math.sqrt(z.besuche / max);
          const aktiv = gewaehlt === z.stadt;
          return (
            <g key={`${z.land}|${z.stadt}`} className="cursor-pointer text-foreground" onClick={() => onWahl(z)}>
              <title>{`${stadtName(z.stadt)}${z.region ? `, ${regionName(z.region)}` : ''}: ${z.besuche} ${z.besuche === 1 ? 'Besuch' : 'Besuche'}${l.genau ? '' : ' (Lage ungefähr)'}`}</title>
              <circle cx={px(l.laenge)} cy={py(l.breite)} r={r} fill="currentColor" fillOpacity={aktiv ? 0.95 : 0.7}
                stroke="hsl(var(--background))" strokeWidth={1.5} strokeDasharray={l.genau ? undefined : '3 2'} />
            </g>
          );
        })}
        {groesste.map(({ z, l }) => {
          const r = 3.5 + 13 * Math.sqrt(z.besuche / max);
          return (
            <text key={`t${z.land}|${z.stadt}`} x={px(l.laenge) + r + 3} y={py(l.breite) + 4} className="pointer-events-none fill-foreground text-[12px]"
              stroke="hsl(var(--background))" strokeWidth={3} paintOrder="stroke">
              {stadtName(z.stadt)} {z.besuche}
            </text>
          );
        })}
      </svg>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        Punktgröße = Besuche. Gestrichelt: Lage ungefähr (Mitte der Region).
        {ausserhalb.length > 0 && ` Außerhalb der Karte: ${ausserhalb.map((z) => `${stadtName(z.stadt)} (${landName(z.land)}) ${z.besuche}`).join(' · ')}.`}
      </p>
    </div>
  );
}

function Liste({ staedte, gewaehlt, onWahl }: { staedte: StadtZeile[]; gewaehlt?: string; onWahl: (z: StadtZeile) => void }) {
  const [alle, setAlle] = useState(false);
  const mitDetails = staedte.some((z) => z.besucher != null);
  const zeilen = alle ? staedte : staedte.slice(0, SICHTBAR);
  return (
    <div className="min-w-0">
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-1.5 pr-2 font-normal">Stadt</th>
              <th className="hidden py-1.5 pr-2 font-normal md:table-cell">Region</th>
              <th className="hidden py-1.5 pr-2 font-normal md:table-cell">Land</th>
              <th className="py-1.5 pr-2 text-right font-normal">Besuche</th>
              {mitDetails && <>
                <th className="hidden py-1.5 pr-2 text-right font-normal sm:table-cell">Besucher</th>
                <th className="py-1.5 pr-2 text-right font-normal">Ø Dauer</th>
                <th className="py-1.5 text-right font-normal">Anfrage-Klick</th>
              </>}
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => {
              const aktiv = gewaehlt === z.stadt;
              return (
                <tr key={`${z.land}|${z.stadt}`} onClick={() => onWahl(z)}
                  className={cn('cursor-pointer border-b last:border-0 hover:bg-muted/60', aktiv && 'bg-muted')}>
                  <td className="py-1.5 pr-2">
                    <button type="button" className="text-left font-medium" onClick={(e) => { e.stopPropagation(); onWahl(z); }}>
                      {stadtName(z.stadt)}
                    </button>
                    <span className="block text-[11px] text-muted-foreground md:hidden">{[regionName(z.region), z.land].filter(Boolean).join(' · ')}</span>
                  </td>
                  <td className="hidden py-1.5 pr-2 text-muted-foreground md:table-cell">{regionName(z.region) || '–'}</td>
                  <td className="hidden py-1.5 pr-2 text-muted-foreground md:table-cell">{z.land}</td>
                  <td className="py-1.5 pr-2 text-right tabular-nums">{z.besuche}</td>
                  {mitDetails && <>
                    <td className="hidden py-1.5 pr-2 text-right tabular-nums text-muted-foreground sm:table-cell">{z.besucher ?? '–'}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums text-muted-foreground">{sekundenText(z.dauer_sekunden)}</td>
                    <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                      {z.anfragen || '–'}{z.demo ? <span className="block text-[11px]">{z.demo} Demo</span> : null}
                    </td>
                  </>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {staedte.length > SICHTBAR && (
        <button type="button" onClick={() => setAlle(!alle)} className="mt-2 text-xs text-muted-foreground underline-offset-2 hover:underline">
          {alle ? 'Weniger zeigen' : `Alle ${staedte.length} Städte zeigen`}
        </button>
      )}
    </div>
  );
}

export function Orte({ d, filter, setFilter }: { d: Partial<Herkunft>; filter: Filter; setFilter: (f: Filter) => void }) {
  const staedte = d.staedte ?? [];
  // Nur die Stadt filtern; ein gewähltes Land bleibt, wie es war (Filter entfernen stellt den Stand davor wieder her).
  const wahl = (z: StadtZeile) => setFilter({ ...filter, stadt: filter.stadt === z.stadt ? undefined : z.stadt });
  // Regionen je Land zusammengefasst; die Hauptstadt-Region (z. B. „Grad Zagreb“) zählt wie jede andere.
  const regionen = (d.regionen ?? []).filter((r) => r.region).slice(0, 12);
  return (
    <Kasten titel="Orte" rechts={filter.stadt ? (
      <button type="button" onClick={() => setFilter({ ...filter, stadt: undefined })}
        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs hover:bg-muted">
        Stadt: {stadtName(filter.stadt)} <X className="h-3 w-3" aria-hidden /><span className="sr-only">Filter entfernen</span>
      </button>
    ) : <span className="text-xs text-muted-foreground">Klick auf Punkt oder Stadt filtert die Seite</span>}>
      {staedte.length === 0 ? <Leer>Noch keine Orte.</Leer> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <Karte staedte={staedte} gewaehlt={filter.stadt} onWahl={wahl} />
          <Liste staedte={staedte} gewaehlt={filter.stadt} onWahl={wahl} />
        </div>
      )}
      {regionen.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          <span className="text-foreground">Regionen:</span>{' '}
          {regionen.map((r) => `${regionName(r.region)} ${r.besuche}`).join(' · ')}
        </p>
      )}
    </Kasten>
  );
}
