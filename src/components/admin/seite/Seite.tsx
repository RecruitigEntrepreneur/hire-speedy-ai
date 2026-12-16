import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

/**
 * Gemeinsames Grundgerüst der Admin-Seiten (12.12.2026).
 * Ein Stil für alle: ruhige Flächen, neutrale Etiketten, Rot nur dort, wo jetzt etwas fällig ist.
 * Vorbild sind Kundenliste und Kundenakte. Neue und überarbeitete Seiten bauen hieraus.
 */

/** Kopf: Titel, ein Satz zum Stand, höchstens eine Hauptaktion (blau). */
export function SeitenKopf({ titel, satz, aktion, zurueck }: { titel: ReactNode; satz?: ReactNode; aktion?: ReactNode; zurueck?: ReactNode }) {
  return (
    <div className="space-y-2">
      {zurueck}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{titel}</h1>
          {satz && <p className="text-sm text-muted-foreground">{satz}</p>}
        </div>
        {aktion && <div className="flex flex-wrap items-center gap-2">{aktion}</div>}
      </div>
    </div>
  );
}

/** Zahlenleiste: kleine Kacheln, die als Filter dienen können. Keine Symbole, keine Farben. */
export function ZahlLeiste({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{children}</div>;
}
export function ZahlKachel({ wert, text, aktiv, dran, onClick }: { wert: ReactNode; text: string; aktiv?: boolean; dran?: boolean; onClick?: () => void }) {
  const inhalt = (
    <>
      <span className={cn('block text-xl font-semibold tabular-nums', dran && 'underline decoration-2 underline-offset-4')}>{wert}</span>
      <span className="block text-xs text-muted-foreground">{text}</span>
    </>
  );
  const klasse = cn('min-h-11 rounded-xl border bg-card p-3 text-left', aktiv && 'border-foreground ring-1 ring-foreground');
  return onClick
    ? <button type="button" onClick={onClick} aria-pressed={aktiv} className={cn(klasse, 'transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}>{inhalt}</button>
    : <div className={klasse}>{inhalt}</div>;
}

/** Abschnitt mit kleiner Überschrift und optionalem Zusatz rechts. */
export function Abschnitt({ titel, zahl, rechts, children, className }: { titel: ReactNode; zahl?: ReactNode; rechts?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{titel}{zahl != null && <span className="ml-1.5 font-normal tabular-nums text-muted-foreground">{zahl}</span>}</h2>
        {rechts}
      </div>
      {children}
    </section>
  );
}

/** Werkzeugzeile über einer Liste: Suche, Filter, Schalter. */
export function Werkzeuge({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}
export function Suche({ wert, setze, platzhalter }: { wert: string; setze: (v: string) => void; platzhalter: string }) {
  return <Input value={wert} onChange={(e) => setze(e.target.value)} placeholder={platzhalter} aria-label={platzhalter} className="h-10 w-full text-base sm:w-64 md:text-sm" />;
}
export function TestSchalter({ ausblenden, setze, id = 'test-konten' }: { ausblenden: boolean; setze: (an: boolean) => void; id?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <Switch id={id} checked={ausblenden} onCheckedChange={setze} />
      <Label htmlFor={id}>Test-Konten ausblenden</Label>
    </div>
  );
}

/**
 * Etikett: neutral als Standard. „dran“ = umrandet (hier ist jemand von uns am Zug),
 * „rot“ nur für Überfälliges, „still“ für Abgeschlossenes. Kein Gelb, kein Grün.
 */
export type Ton = 'neutral' | 'dran' | 'rot' | 'still';
export function Etikett({ ton = 'neutral', children, className }: { ton?: Ton; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
      ton === 'neutral' && 'bg-muted text-foreground',
      ton === 'dran' && 'border border-foreground text-foreground',
      ton === 'rot' && 'bg-destructive/15 text-destructive',
      ton === 'still' && 'bg-muted text-muted-foreground', className)}>{children}</span>
  );
}

/** Liste: Karte mit Trennlinien. Zeilen sind flex, brechen am Handy um. */
export const listeKlasse = 'divide-y rounded-xl border bg-card';
export const zeileKlasse = 'flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm';
export function Liste({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(listeKlasse, className)}>{children}</div>;
}

/** Tabelle ab md; am Handy dieselben Daten als Karten (eigene Darstellung je Seite). */
export const tabelleKlasse = 'relative hidden overflow-x-auto rounded-xl border bg-card md:block';
export const thKlasse = 'px-3 py-2 text-left text-xs font-medium text-muted-foreground';
export const tdKlasse = 'px-3 py-2.5 align-middle';

export function LadeZeilen({ n = 5 }: { n?: number }) {
  return (
    <div className={listeKlasse} aria-busy="true">
      {Array.from({ length: n }, (_, i) => <div key={i} className="p-3"><div className="h-4 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" /></div>)}
    </div>
  );
}
export function FehlerZeile({ text, nochmal }: { text: string; nochmal?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm">
      <p className="text-destructive">{text}</p>
      {nochmal && <Button size="sm" variant="outline" onClick={nochmal}>Erneut versuchen</Button>}
    </div>
  );
}
export function LeerZeile({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{children}</p>;
}
export function Fussnote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}
