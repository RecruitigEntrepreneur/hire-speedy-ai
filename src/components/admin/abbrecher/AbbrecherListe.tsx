import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { de } from 'date-fns/locale';
import { Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import {
  bearbeitetText, ladeAbbrecher, QUELLE_KURZ, SCHRITT_NAME, type Abbrecher,
} from '@/lib/abbrecher';

type Filter = 'alle' | 'offen' | 'kontakt' | 'ohne';
const FILTER: { wert: Filter; name: string }[] = [
  { wert: 'alle', name: 'alle' },
  { wert: 'offen', name: 'nicht bearbeitet' },
  { wert: 'kontakt', name: 'mit Kontakt' },
  { wert: 'ohne', name: 'ohne Kontakt' },
];

const hatKontakt = (a: Abbrecher) => Boolean(a.email || a.telefon);

/** Jobaufnahmen › Abbrecher: alle, die gestartet und nicht abgeschickt haben. */
export function AbbrecherListe({ suche }: { suche: string }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('alle');
  const { data = [], isLoading, error } = useQuery({ queryKey: ['abbrecher', 'liste'], queryFn: () => ladeAbbrecher(90), staleTime: 30_000 });

  const zeilen = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return data.filter((a) => {
      if (filter === 'offen' && a.bearbeitet) return false;
      if (filter === 'kontakt' && !hatKontakt(a)) return false;
      if (filter === 'ohne' && hatKontakt(a)) return false;
      if (!s) return true;
      return [a.firma, a.titel, a.name, a.email].some((x) => x?.toLowerCase().includes(s));
    });
  }, [data, filter, suche]);

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  if (error) return <p className="py-8 text-sm text-destructive">Die Abbrecher konnten nicht geladen werden.</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1 text-xs">
        {FILTER.map((f) => (
          <button key={f.wert} type="button" onClick={() => setFilter(f.wert)}
            className={cn('rounded-md px-2 py-1', filter === f.wert ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {f.name}
          </button>
        ))}
        <span className="ml-auto text-muted-foreground">gestartet, nicht abgeschickt · seit 15 Min. ohne Aktivität</span>
      </div>
      {zeilen.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Keine Abbrecher in dieser Auswahl.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-4" />
              <TableHead>Wer</TableHead>
              <TableHead>Aufgehört bei</TableHead>
              <TableHead>Über</TableHead>
              <TableHead>Bearbeitet</TableHead>
              <TableHead className="text-right">Wann</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {zeilen.map((a) => {
              const neu = !a.bearbeitet && hatKontakt(a) && !a.ist_test;
              return (
                <TableRow key={a.id} className={cn('cursor-pointer', a.ist_test && 'text-muted-foreground')} onClick={() => navigate(`/admin/intakes/${a.id}`)}>
                  <TableCell className="pr-0">{neu && <span className="inline-block h-2 w-2 rounded-full bg-foreground" aria-label="neu" />}</TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {a.firma ?? 'Unbekannt'}
                      {a.titel && <span className="font-normal text-muted-foreground"> · {a.titel}</span>}
                      {a.aus_link && <span className="font-normal text-muted-foreground"> (aus persönlichem Link)</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {hatKontakt(a)
                        ? [a.name, a.telefon ?? 'keine Nummer', a.email].filter(Boolean).join(' · ')
                        : 'ohne Kontakt · nur für die Auswertung'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>{SCHRITT_NAME[a.schritt] ?? a.schritt}</div>
                    {a.schritt !== 'rueckfrage' && <div className="text-xs text-muted-foreground">{a.fortschritt} %</div>}
                  </TableCell>
                  <TableCell>{QUELLE_KURZ[a.quelle] ?? a.quelle}</TableCell>
                  <TableCell className={cn(!a.bearbeitet && 'text-muted-foreground')}>{bearbeitetText(a)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right text-muted-foreground">
                    {formatDistanceToNow(new Date(a.zuletzt), { addSuffix: true, locale: de })}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
