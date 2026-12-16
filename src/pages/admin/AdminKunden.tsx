import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { ladeOffen } from '@/lib/zentrale/api';
import { ladeKunden, ladeKundenZusatz, naechsterSchritt, schrittKnopf, tageSeit, type KundeZeile, type KundeZusatz, type VertragStand } from '@/lib/zentrale/kunden';
import {
  Abschnitt, Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, Liste, SeitenKopf, Suche, TestSchalter, Werkzeuge,
  tabelleKlasse, tdKlasse, thKlasse, zeileKlasse, type Ton,
} from '@/components/admin/seite/Seite';

/**
 * Admin › Kunden › Kundenliste (09.12.2026, neu 12.12.2026): eine Zeile je Firma mit Stand,
 * Herkunft, Besetzungen und Umsatz; jeder nächste Schritt ist ein Knopf dorthin, wo er erledigt wird.
 */

const VERTRAG: Record<VertragStand, { text: string; ton: Ton }> = {
  aktiv: { text: 'aktiv', ton: 'neutral' },
  wartet_auf_uns: { text: 'wartet auf uns', ton: 'dran' },
  verschickt: { text: 'verschickt', ton: 'still' },
  keiner: { text: 'kein Vertrag', ton: 'still' },
};
const OFFEN: Record<string, { einzahl: string; mehrzahl: string; knopf: string; href: string }> = {
  aufnahmen: { einzahl: 'Jobaufnahme wartet auf Prüfung', mehrzahl: 'Jobaufnahmen warten auf Prüfung', knopf: 'Prüfen', href: '/admin/intakes' },
  stellen: { einzahl: 'Stelle wartet auf Freigabe', mehrzahl: 'Stellen warten auf Freigabe', knopf: 'Prüfen', href: '/admin/jobs' },
  kundenvertraege: { einzahl: 'Rahmenvertrag wartet auf Gegenzeichnung', mehrzahl: 'Rahmenverträge warten auf Gegenzeichnung', knopf: 'Öffnen', href: '/admin/kunden/liste?filter=wartet' },
};
type Filter = 'alle' | 'vertrag' | 'ohne_stelle' | 'wartet';
type Sortierung = 'schritt' | 'name' | 'stellen' | 'ungesehen' | 'besetzt' | 'umsatz' | 'zuletzt';
const seit = (n: number | null) => (n == null ? 'noch nie' : n === 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`);
const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const euro = (cents: number) => (cents ? EURO.format(cents / 100) : '–');
const LEER: KundeZusatz = { herkunft: null, besetzungen: 0, umsatzCents: 0 };

interface Zeile { k: KundeZeile; schritt: ReturnType<typeof naechsterSchritt>; z: KundeZusatz }

export default function AdminKunden() {
  const [params, setParams] = useSearchParams();
  const tests = params.get('test') === '1';
  // ?filter=wartet aus „Jetzt dran“, ?filter=vertrag aus dem Kunden-Weg (12.12.2026)
  const [filter, setFilter] = useState<Filter>(() => (['alle', 'vertrag', 'ohne_stelle', 'wartet'] as const).find((f) => f === params.get('filter')) ?? 'alle');
  const [suche, setSuche] = useState('');
  const [sortierung, setSortierung] = useState<Sortierung>('schritt');
  const [absteigend, setAbsteigend] = useState(false);
  const q = useQuery({ queryKey: ['admin-kunden', tests], queryFn: () => ladeKunden(tests), staleTime: 60_000 });
  const zusatzQ = useQuery({ queryKey: ['admin-kunden-zusatz'], queryFn: ladeKundenZusatz, staleTime: 120_000, retry: false });
  const offenQ = useQuery({ queryKey: ['zentrale-offen'], queryFn: ladeOffen, staleTime: 30_000, retry: false });

  const kunden = useMemo(() => q.data?.kunden ?? [], [q.data]);
  const zeilen: Zeile[] = useMemo(() => {
    const s = suche.trim().toLowerCase();
    const liste = kunden
      .filter((k) => !s || k.name.toLowerCase().includes(s))
      .filter((k) => filter === 'alle' || (filter === 'vertrag' && k.vertrag === 'aktiv') || (filter === 'ohne_stelle' && k.vertrag === 'aktiv' && k.stellen === 0) || (filter === 'wartet' && naechsterSchritt(k).rang <= 2))
      .map((k) => ({ k, schritt: naechsterSchritt(k), z: zusatzQ.data?.get(k.id) ?? LEER }));
    const wert = (r: Zeile): number | string => {
      switch (sortierung) {
        case 'name': return r.k.name.toLowerCase();
        case 'stellen': return r.k.stellen;
        case 'ungesehen': return r.k.ungesehen;
        case 'besetzt': return r.z.besetzungen;
        case 'umsatz': return r.z.umsatzCents;
        case 'zuletzt': return -(tageSeit(r.k.zuletzt) ?? 99999);
        default: return r.schritt.rang;
      }
    };
    return liste.sort((a, b) => {
      const x = wert(a), y = wert(b);
      const v = typeof x === 'string' ? x.localeCompare(String(y), 'de') : (x as number) - (y as number);
      return (absteigend ? -v : v) || a.k.name.localeCompare(b.k.name, 'de');
    });
  }, [kunden, filter, suche, sortierung, absteigend, zusatzQ.data]);

  const mitVertrag = kunden.filter((k) => k.vertrag === 'aktiv').length;
  const stellen = kunden.reduce((n, k) => n + k.stellen, 0);
  const offen = (offenQ.data ?? []).filter((o) => OFFEN[o.art]);
  const wartend = offen.reduce((n, o) => n + o.anzahl, 0) + kunden.filter((k) => naechsterSchritt(k).rang === 2).length;
  const satz = q.data
    ? `${kunden.length} ${kunden.length === 1 ? 'Firma' : 'Firmen'}, ${mitVertrag} mit Vertrag, ${stellen} offene ${stellen === 1 ? 'Stelle' : 'Stellen'}. ${wartend === 0 ? 'Nichts wartet auf dich.' : `${wartend} ${wartend === 1 ? 'Vorgang wartet' : 'Vorgänge warten'} auf dich.`}`
    : 'Wo jede Firma steht und was als Nächstes zu tun ist.';

  const sortiere = (s: Sortierung) => { if (s === sortierung) setAbsteigend((a) => !a); else { setSortierung(s); setAbsteigend(s !== 'name' && s !== 'schritt'); } };
  const kopf = (s: Sortierung, text: string, rechts = false) => (
    <th className={cn(thKlasse, rechts && 'text-right')} aria-sort={sortierung === s ? (absteigend ? 'descending' : 'ascending') : 'none'}>
      <button type="button" onClick={() => sortiere(s)} className={cn('inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground', rechts && 'flex-row-reverse', sortierung === s && 'text-foreground')}>
        {text}{sortierung === s && (absteigend ? <ArrowDown className="h-3 w-3" aria-hidden /> : <ArrowUp className="h-3 w-3" aria-hidden />)}
      </button>
    </th>
  );

  const alsCsv = () => {
    const feld = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const reihen = [
      ['Firma', 'Herkunft', 'Vertrag', 'Offene Stellen', 'Ungesehen', 'Besetzungen', 'Umsatz EUR', 'Zuletzt aktiv', 'Nächster Schritt'],
      ...zeilen.map(({ k, schritt, z }) => [k.name, z.herkunft ?? '', VERTRAG[k.vertrag].text, k.stellen, k.ungesehen, z.besetzungen, Math.round(z.umsatzCents / 100), seit(tageSeit(k.zuletzt)), schritt.text]),
    ];
    const blob = new Blob(['﻿' + reihen.map((r) => r.map(feld).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kundenliste-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <SeitenKopf titel="Kundenliste" satz={satz} aktion={<Button asChild><Link to="/admin/intake-links?neu=1">Aufnahme-Link anlegen</Link></Button>} />

        {offen.length > 0 && (
          <Abschnitt titel="Jetzt dran">
            <Liste>
              {offen.map((o) => {
                const t = OFFEN[o.art];
                return (
                  <div key={o.art} className={zeileKlasse}>
                    <p className="min-w-0 flex-1"><span className="font-medium tabular-nums">{o.anzahl} {o.anzahl === 1 ? t.einzahl : t.mehrzahl}</span><span className="text-muted-foreground"> · {seit(tageSeit(o.seit)).replace('vor ', 'seit ')}</span></p>
                    <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><Link to={t.href}>{t.knopf}</Link></Button>
                  </div>
                );
              })}
            </Liste>
          </Abschnitt>
        )}

        <Abschnitt titel="Alle Firmen" zahl={q.data ? zeilen.length : undefined}
          rechts={<div className="flex flex-wrap items-center gap-3"><TestSchalter id="kunden-tests" ausblenden={!tests} setze={(an) => { const n = new URLSearchParams(params); if (an) n.delete('test'); else n.set('test', '1'); setParams(n, { replace: true }); }} /><Button size="sm" variant="outline" disabled={!zeilen.length} onClick={alsCsv}>Als CSV</Button></div>}>
          <Werkzeuge>
            <Suche wert={suche} setze={setSuche} platzhalter="Firma suchen" />
            <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
              <TabsList>
                <TabsTrigger value="alle">Alle</TabsTrigger>
                <TabsTrigger value="vertrag">Mit Vertrag</TabsTrigger>
                <TabsTrigger value="ohne_stelle">Ohne Stelle</TabsTrigger>
                <TabsTrigger value="wartet">Wartet auf uns</TabsTrigger>
              </TabsList>
            </Tabs>
          </Werkzeuge>

          {q.isError ? (
            <FehlerZeile text="Die Kunden konnten nicht geladen werden." nochmal={() => q.refetch()} />
          ) : q.isLoading ? (
            <LadeZeilen />
          ) : zeilen.length === 0 ? (
            <LeerZeile>{kunden.length === 0 ? 'Noch keine Kunden. Sie erscheinen hier, sobald eine Firma ein Konto hat oder über einen Aufnahme-Link eine Stelle aufnimmt.' : 'Keine Firma passt zu Suche und Filter.'}</LeerZeile>
          ) : (
            <>
              <div className={tabelleKlasse}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      {kopf('name', 'Firma')}
                      <th className={thKlasse}>Herkunft</th>
                      <th className={thKlasse}>Vertrag</th>
                      {kopf('stellen', 'Stellen', true)}
                      {kopf('ungesehen', 'Ungesehen', true)}
                      {kopf('besetzt', 'Besetzt', true)}
                      {kopf('umsatz', 'Umsatz', true)}
                      {kopf('zuletzt', 'Zuletzt aktiv')}
                      {kopf('schritt', 'Nächster Schritt')}
                      <th className={thKlasse}><span className="sr-only">Aktion</span></th>
                    </tr>
                  </thead>
                  <tbody>{zeilen.map((r) => <TabellenZeile key={r.k.id} r={r} />)}</tbody>
                </table>
              </div>
              <div className="space-y-2 md:hidden">{zeilen.map((r) => <Karte key={r.k.id} r={r} />)}</div>
            </>
          )}
          <Fussnote>
            Eine Zeile je Firma. „Ungesehen“ sind Vorstellungen, die der Kunde seit mehr als drei Tagen nicht geöffnet hat. Herkunft ist der erste Aufnahme-Link der Firma.
            Besetzungen und Umsatz zählen ohne Storno und ohne Ersatzbesetzung, wie die Kennzahlen. Der nächste Schritt folgt einer festen Regel aus Vertrag, Stellen und Aktivität.
          </Fussnote>
        </Abschnitt>
      </div>
    </DashboardLayout>
  );
}

function SchrittKnopf({ r }: { r: Zeile }) {
  const knopf = schrittKnopf(r.k, r.schritt.rang);
  return knopf ? <Button asChild size="sm" variant={r.schritt.rang === 1 ? 'default' : 'outline'} className="min-h-11 md:min-h-0"><Link to={knopf.href}>{knopf.label}</Link></Button> : null;
}

function TabellenZeile({ r }: { r: Zeile }) {
  const { k, z } = r;
  const still = tageSeit(k.zuletzt);
  return (
    <tr className="border-b last:border-0">
      <td className={cn(tdKlasse, 'max-w-[15rem]')}>
        <Link to={`/admin/kunden/${k.id}`} className="block truncate font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{k.name}</Link>
        <span className="block text-xs text-muted-foreground">{k.personen} {k.personen === 1 ? 'Person' : 'Personen'}</span>
      </td>
      <td className={cn(tdKlasse, 'max-w-[10rem] truncate text-muted-foreground')}>{z.herkunft ?? '–'}</td>
      <td className={tdKlasse}><Etikett ton={VERTRAG[k.vertrag].ton}>{VERTRAG[k.vertrag].text}</Etikett></td>
      <td className={cn(tdKlasse, 'text-right tabular-nums')}>{k.stellen}</td>
      <td className={cn(tdKlasse, 'text-right tabular-nums')}>{k.ungesehen || <span className="text-muted-foreground">0</span>}</td>
      <td className={cn(tdKlasse, 'text-right tabular-nums')}>{z.besetzungen || <span className="text-muted-foreground">0</span>}</td>
      <td className={cn(tdKlasse, 'whitespace-nowrap text-right tabular-nums')}>{euro(z.umsatzCents)}</td>
      <td className={cn(tdKlasse, 'whitespace-nowrap tabular-nums', still != null && still > 30 ? 'text-foreground' : 'text-muted-foreground')}>{seit(still)}</td>
      <td className={cn(tdKlasse, 'max-w-[16rem]')}><span className={cn('line-clamp-2', r.schritt.rang === 9 && 'text-muted-foreground')}>{r.schritt.text}</span></td>
      <td className={cn(tdKlasse, 'text-right')}><SchrittKnopf r={r} /></td>
    </tr>
  );
}

function Karte({ r }: { r: Zeile }) {
  const { k, z } = r;
  const still = tageSeit(k.zuletzt);
  return (
    <div className="space-y-1.5 rounded-xl border bg-card p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/admin/kunden/${k.id}`} className="flex min-h-11 min-w-0 items-center truncate font-medium underline-offset-4 hover:underline">{k.name}</Link>
        <Etikett ton={VERTRAG[k.vertrag].ton}>{VERTRAG[k.vertrag].text}</Etikett>
      </div>
      <p className="tabular-nums text-muted-foreground">
        {k.stellen} {k.stellen === 1 ? 'Stelle' : 'Stellen'} · {k.ungesehen} ungesehen · {z.besetzungen} besetzt{z.umsatzCents ? ` · ${euro(z.umsatzCents)}` : ''} · {seit(still)}
      </p>
      {z.herkunft && <p className="text-xs text-muted-foreground">Gekommen über {z.herkunft}</p>}
      <div className="flex items-center justify-between gap-2"><p className="min-w-0">{r.schritt.text}</p><SchrittKnopf r={r} /></div>
    </div>
  );
}
