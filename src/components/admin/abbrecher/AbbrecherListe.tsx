import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { de } from 'date-fns/locale';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, Werkzeuge, tabelleKlasse, tdKlasse, thKlasse,
} from '@/components/admin/seite/Seite';
import {
  bearbeitetText, ladeAbbrecher, QUELLE_KURZ, SCHRITT_NAME, type Abbrecher,
} from '@/lib/abbrecher';

type Filter = 'alle' | 'offen' | 'kontakt' | 'ohne';
const FILTER: { wert: Filter; name: string }[] = [
  { wert: 'alle', name: 'Alle' },
  { wert: 'offen', name: 'Nicht bearbeitet' },
  { wert: 'kontakt', name: 'Mit Kontakt' },
  { wert: 'ohne', name: 'Ohne Kontakt' },
];

const hatKontakt = (a: Abbrecher) => Boolean(a.email || a.telefon);
const wann = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true, locale: de });
const kontaktText = (a: Abbrecher) =>
  hatKontakt(a) ? [a.name, a.telefon ?? 'keine Nummer', a.email].filter(Boolean).join(' · ') : 'ohne Kontakt · nur für die Auswertung';

/**
 * Jobaufnahmen › Abbrecher: alle, die gestartet und nicht abgeschickt haben.
 * 12.12.2026 im Stil der Admin-Seiten: Tabelle ab md, am Handy Karten; „neu“ als umrandetes Etikett.
 */
export function AbbrecherListe({ suche, vorne }: { suche: string; vorne?: ReactNode }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('alle');
  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: ['abbrecher', 'liste'], queryFn: () => ladeAbbrecher(90), staleTime: 30_000 });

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

  return (
    <div className="space-y-3">
      <Werkzeuge>
        {vorne}
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            {FILTER.map((f) => <TabsTrigger key={f.wert} value={f.wert}>{f.name}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      </Werkzeuge>

      {error ? (
        <FehlerZeile text="Die Abbrecher konnten nicht geladen werden." nochmal={() => void refetch()} />
      ) : isLoading ? (
        <LadeZeilen />
      ) : zeilen.length === 0 ? (
        <LeerZeile>Keine Abbrecher in dieser Auswahl.</LeerZeile>
      ) : (
        <>
          <div className={tabelleKlasse}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className={thKlasse}>Wer</th>
                  <th className={thKlasse}>Aufgehört bei</th>
                  <th className={thKlasse}>Über</th>
                  <th className={thKlasse}>Bearbeitet</th>
                  <th className={cn(thKlasse, 'text-right')}>Wann</th>
                </tr>
              </thead>
              <tbody>
                {zeilen.map((a) => {
                  const neu = !a.bearbeitet && hatKontakt(a) && !a.ist_test;
                  return (
                    <tr key={a.id} onClick={() => navigate(`/admin/intakes/${a.id}`)}
                      className={cn('cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40', a.ist_test && 'text-muted-foreground')}>
                      <td className={cn(tdKlasse, 'max-w-[24rem]')}>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                          <Link to={`/admin/intakes/${a.id}`} onClick={(e) => e.stopPropagation()}
                            className="font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            {a.firma ?? 'Unbekannt'}
                          </Link>
                          {a.titel && <span className="text-muted-foreground">· {a.titel}</span>}
                          {a.aus_link && <span className="text-muted-foreground">(aus persönlichem Link)</span>}
                          {neu && <Etikett ton="dran">neu</Etikett>}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">{kontaktText(a)}</div>
                      </td>
                      <td className={tdKlasse}>
                        <div>{SCHRITT_NAME[a.schritt] ?? a.schritt}</div>
                        {a.schritt !== 'rueckfrage' && <div className="text-xs tabular-nums text-muted-foreground">{a.fortschritt} %</div>}
                      </td>
                      <td className={tdKlasse}>{QUELLE_KURZ[a.quelle] ?? a.quelle}</td>
                      <td className={cn(tdKlasse, !a.bearbeitet && 'text-muted-foreground')}>{bearbeitetText(a)}</td>
                      <td className={cn(tdKlasse, 'whitespace-nowrap text-right text-xs text-muted-foreground')}>{wann(a.zuletzt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 md:hidden">
            {zeilen.map((a) => {
              const neu = !a.bearbeitet && hatKontakt(a) && !a.ist_test;
              return (
                <div key={a.id} className={cn('space-y-1.5 rounded-xl border bg-card p-3 text-sm', a.ist_test && 'text-muted-foreground')}>
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/admin/intakes/${a.id}`} className="flex min-h-11 min-w-0 items-center gap-2 font-medium underline-offset-4 hover:underline">
                      <span className="truncate">{a.firma ?? 'Unbekannt'}</span>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2 pt-2.5">
                      {neu && <Etikett ton="dran">neu</Etikett>}
                      <span className="text-xs text-muted-foreground">{wann(a.zuletzt)}</span>
                    </div>
                  </div>
                  {(a.titel || a.aus_link) && (
                    <p className="break-words text-muted-foreground">{a.titel}{a.aus_link && `${a.titel ? ' ' : ''}(aus persönlichem Link)`}</p>
                  )}
                  <p className="break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">{kontaktText(a)}</p>
                  <p className="text-xs text-muted-foreground">
                    Aufgehört bei {SCHRITT_NAME[a.schritt] ?? a.schritt}{a.schritt !== 'rueckfrage' ? ` (${a.fortschritt} %)` : ''}
                    {' · '}über {QUELLE_KURZ[a.quelle] ?? a.quelle}{' · '}bearbeitet: {bearbeitetText(a)}
                  </p>
                </div>
              );
            })}
          </div>
        </>
      )}
      <Fussnote>Abbrecher: gestartet, nicht abgeschickt und seit 15 Minuten ohne Aktivität. „Neu“ heißt: mit Kontakt und noch nicht bearbeitet.</Fussnote>
    </div>
  );
}
