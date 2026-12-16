import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { tageSeit } from '@/lib/zentrale/kunden';

/**
 * Gerüst für die Übersicht eines Admin-Bereichs (10.12.2026), Kachel-Ansicht wie „Heute“ (Variante A):
 * oben „Jetzt dran“ und „Auf einen Blick“, darunter je bisheriger Seite eine Kachel. Ein Klick öffnet die Seite.
 */
export interface DranZeile { text: string; seit?: string | null; hinweis?: string; warn?: boolean; knopf: string; href: string }
export interface KachelZeile { name: string; wert: ReactNode; warn?: boolean }
export interface BereichKachel { titel: string; href: string; gross: ReactNode; unter: string; zeilen?: KachelZeile[] }
export interface Blickwert { wert: ReactNode; text: string }

const seitText = (iso: string | null | undefined) => { const t = tageSeit(iso ?? null); return t == null ? '' : t === 0 ? 'seit heute' : t === 1 ? 'seit gestern' : `seit ${t} Tagen`; };
const SICHTBAR = 5;

export function Kachel({ titel, href, gross, unter, zeilen = [], laedt }: BereichKachel & { laedt: boolean }) {
  return (
    <Link
      to={href}
      className="group flex min-w-0 flex-col rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{titel}</h3>
        <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
      </div>
      {laedt ? (
        <div className="mt-2 space-y-2" aria-busy="true">
          <div className="h-7 w-20 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          <div className="h-3 w-full animate-pulse rounded bg-muted motion-reduce:animate-none" />
        </div>
      ) : (
        <>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{gross}</p>
          <p className="text-xs text-muted-foreground">{unter}</p>
          {zeilen.length > 0 && (
            <dl className="mt-3 divide-y border-t text-sm">
              {zeilen.map((z) => (
                <div key={z.name} className="flex items-center justify-between gap-3 py-1.5">
                  <dt className="min-w-0 truncate text-muted-foreground">{z.name}</dt>
                  <dd className={cn('shrink-0 tabular-nums', z.warn && 'text-destructive')}>{z.wert}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </Link>
  );
}

function JetztDran({ dran, laedt }: { dran: DranZeile[]; laedt: boolean }) {
  return (
    <section className="flex min-w-0 flex-col space-y-2 md:col-span-2">
      <div className="flex items-baseline justify-between"><h2 className="text-sm font-semibold">Jetzt dran</h2>{dran.length > 0 && <span className="text-xs tabular-nums text-muted-foreground">{dran.length}</span>}</div>
      {laedt ? (
        <div className="h-28 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
      ) : dran.length === 0 ? (
        <p className="flex-1 rounded-xl border bg-card p-4 text-sm text-muted-foreground">Nichts wartet auf dich.</p>
      ) : (
        <div className="flex-1 divide-y rounded-xl border bg-card">
          {dran.slice(0, SICHTBAR).map((x) => (
            <div key={x.text} className="flex items-center gap-3 p-3 text-sm">
              <p className="min-w-0 flex-1 font-medium">{x.text}</p>
              {(x.hinweis || x.seit) && <span className={cn('hidden sm:inline', x.warn ? 'text-destructive' : 'text-muted-foreground')}>{x.hinweis ?? seitText(x.seit)}</span>}
              <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0">
                {x.href.startsWith('#') ? <a href={x.href}>{x.knopf}</a> : <Link to={x.href}>{x.knopf}</Link>}
              </Button>
            </div>
          ))}
          {dran.length > SICHTBAR && <p className="p-3 text-sm text-muted-foreground">+ {dran.length - SICHTBAR} weitere in den Kacheln unten</p>}
        </div>
      )}
    </section>
  );
}

function AufEinenBlick({ werte, laedt }: { werte: Blickwert[]; laedt: boolean }) {
  return (
    <section className="flex min-w-0 flex-col space-y-2">
      <h2 className="text-sm font-semibold">Auf einen Blick</h2>
      <div className="grid flex-1 grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border">
        {(laedt ? Array.from({ length: 4 }, () => null) : werte).map((w, i) => (
          <div key={i} className="bg-card p-3">
            {w ? (
              <>
                <p className="text-xl font-semibold tabular-nums tracking-tight">{w.wert}</p>
                <p className="text-xs text-muted-foreground">{w.text}</p>
              </>
            ) : <div className="h-10 animate-pulse rounded bg-muted motion-reduce:animate-none" />}
          </div>
        ))}
      </div>
    </section>
  );
}

export function BereichUebersicht({ titel, satz, aktion, vorne, dran, blick, kacheln, gruppen, laedt, fehler, nochmal, fuss, children }: {
  titel: string; satz: string; aktion?: ReactNode; dran: DranZeile[]; blick: Blickwert[]; kacheln: BereichKachel[];
  /** 12.12.2026: Block über „Jetzt dran“ (z. B. Kunden-Weg) und Kacheln in benannten Gruppen */
  vorne?: ReactNode; gruppen?: { titel: string; kacheln: BereichKachel[] }[];
  laedt: boolean; fehler: boolean; nochmal: () => void; fuss?: string; children?: ReactNode;
}) {
  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{titel}</h1>
            <p className="text-sm text-muted-foreground">{satz}</p>
          </div>
          {aktion}
        </div>

        {vorne}

        <div className="grid gap-4 md:grid-cols-3">
          <JetztDran dran={dran} laedt={laedt} />
          <AufEinenBlick werte={blick} laedt={laedt} />
        </div>

        <section className="space-y-2" aria-label={`Alles im Bereich ${titel}`}>
          <h2 className="text-sm font-semibold">Alles im Bereich</h2>
          {fehler ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm">
              <p className="text-destructive">Die Zahlen konnten nicht geladen werden.</p>
              <Button size="sm" variant="outline" onClick={nochmal}>Erneut versuchen</Button>
            </div>
          ) : gruppen && !laedt ? (
            <div className="space-y-4">
              {gruppen.map((g) => (
                <div key={g.titel} className="space-y-2">
                  <h3 className="text-xs font-medium text-muted-foreground">{g.titel}</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {g.kacheln.map((k) => <Kachel key={k.titel} {...k} laedt={false} />)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(laedt ? Array.from({ length: 3 }, (): BereichKachel => ({ titel: '', href: '#', gross: '', unter: '' })) : kacheln).map((k, i) => (
                <Kachel key={k.titel || i} {...k} laedt={laedt} />
              ))}
            </div>
          )}
          {fuss && <p className="text-xs text-muted-foreground">{fuss}</p>}
        </section>
        {children}
      </div>
    </DashboardLayout>
  );
}

export const zahlText = (z: number | null | undefined) => (z == null ? '–' : z.toLocaleString('de-DE'));
export const mehrzahl = (z: number, eins: string, viele: string) => `${z} ${z === 1 ? eins : viele}`;
