import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Kleine, ruhige Bausteine für „Nutzung & Verhalten“: neutrale Flächen, keine Ampelfarben. */

export function Kennzahl({ name, wert, hinweis }: { name: string; wert: ReactNode; hinweis?: string }) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{name}</p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums tracking-tight">{wert}</p>
      {hinweis && <p className="mt-0.5 text-[11px] text-muted-foreground">{hinweis}</p>}
    </div>
  );
}

export function Kasten({ titel, rechts, children, className }: { titel?: string; rechts?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border bg-card p-4', className)}>
      {(titel || rechts) && (
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          {titel && <h3 className="text-sm font-semibold">{titel}</h3>}
          {rechts}
        </div>
      )}
      {children}
    </section>
  );
}

export function Zeile({ links, rechts, onClick }: { links: ReactNode; rechts?: ReactNode; onClick?: () => void }) {
  const inhalt = (
    <>
      <span className="min-w-0 truncate">{links}</span>
      {rechts != null && <span className="shrink-0 tabular-nums text-muted-foreground">{rechts}</span>}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-md px-1 py-1 text-left text-sm hover:bg-muted/60">
      {inhalt}
    </button>
  ) : (
    <div className="flex items-center justify-between gap-3 px-1 py-1 text-sm">{inhalt}</div>
  );
}

export function Leer({ children }: { children: ReactNode }) {
  return <p className="px-1 py-1 text-sm text-muted-foreground">{children}</p>;
}

export function Laden() {
  return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
}

export function Fehler({ fehler }: { fehler: unknown }) {
  const text = fehler instanceof Error ? fehler.message : '';
  const fehlt = /function .* does not exist|Could not find the function/i.test(text);
  return (
    <p className="py-10 text-sm text-destructive">
      {fehlt
        ? 'Die Auswertung ist in dieser Datenbank noch nicht angelegt (Migration 20261130180000).'
        : 'Die Daten konnten nicht geladen werden.'}
    </p>
  );
}

export function Spaeter({ titel, text }: { titel: string; text: string }) {
  return (
    <Kasten titel={titel}>
      <p className="text-sm text-muted-foreground">{text}</p>
    </Kasten>
  );
}
