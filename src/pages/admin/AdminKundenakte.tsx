import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { GegenzeichnenDialog } from '@/components/admin/GegenzeichnenDialog';
import { tageSeit, type VertragStand } from '@/lib/zentrale/kunden';
import {
  alsZeile, etappen, jetztDran, ladeAkte, loescheNotiz, nachrichtEntwurf, paketName, pausiereStellen, schreibeNotiz, setzeStellenFort,
  type AkteStand, type AkteStelle, type AkteVertrag, type SchrittArt, type StelleZustand,
} from '@/lib/zentrale/kundenakte';

/** Admin › Kunden › Akte (10.12.2026): eine Firma, alles auf einer Seite. */

const REITER = ['ueberblick', 'aufnahmen', 'stellen', 'vertraege', 'rechnungen', 'personen', 'notizen'] as const;
type Reiter = (typeof REITER)[number];
const REITER_NAME: Record<Reiter, string> = { ueberblick: 'Überblick', aufnahmen: 'Aufnahmen', stellen: 'Stellen', vertraege: 'Verträge', rechnungen: 'Rechnungen', personen: 'Personen', notizen: 'Notizen' };

const GRAU = 'bg-muted text-muted-foreground';
// 12.12.2026: ruhig wie die übrigen Seiten. „Gelb“ = umrandet (jemand von uns ist am Zug), „Grün“ = neutral.
const GELB = 'border border-foreground text-foreground';
const GRUEN = 'bg-muted text-foreground';
const ROT = 'bg-destructive/15 text-destructive';

const VERTRAG: Record<VertragStand, { text: string; farbe: string }> = {
  aktiv: { text: 'Vertrag aktiv', farbe: GRUEN }, wartet_auf_uns: { text: 'Vertrag wartet auf uns', farbe: GELB },
  verschickt: { text: 'Vertrag verschickt', farbe: GRAU }, keiner: { text: 'kein Vertrag', farbe: GRAU },
};
const STELLE: Record<StelleZustand, { text: string; farbe: string }> = {
  live: { text: 'live', farbe: GRUEN }, pausiert: { text: 'pausiert', farbe: GRAU }, ruht: { text: 'ruht (Zusammenarbeit)', farbe: ROT },
  wartet: { text: 'wartet auf Freigabe', farbe: GELB }, entwurf: { text: 'Entwurf', farbe: GRAU }, besetzt: { text: 'besetzt', farbe: GRUEN }, geschlossen: { text: 'geschlossen', farbe: GRAU },
};
const AUFNAHME: Record<string, { text: string; farbe: string }> = {
  not_submitted: { text: 'nicht abgeschickt', farbe: GRAU }, pending_admin: { text: 'wartet auf Prüfung', farbe: GELB }, accepted: { text: 'angenommen', farbe: GRUEN },
  changes_requested: { text: 'Rückfrage offen', farbe: GRAU }, rejected: { text: 'abgelehnt', farbe: GRAU },
};
const AUFNAHME_SCHRITT: Record<string, string> = { start: 'Start', code: 'E-Mail-Code', stelle: 'Stelle', kontakt: 'Kontakt', paket: 'Paket', anfragen: 'Absenden', vertrag: 'Vertrag', pruefung: 'Prüfung' };
const VERTRAG_STATUS: Record<string, { text: string; farbe: string }> = {
  draft: { text: 'Entwurf', farbe: GRAU }, pending_release: { text: 'wartet auf Versand', farbe: GELB }, sent: { text: 'verschickt', farbe: GRAU },
  customer_signed: { text: 'wartet auf Gegenzeichnung', farbe: GELB }, active: { text: 'aktiv', farbe: GRUEN }, declined: { text: 'abgelehnt', farbe: GRAU },
  expired: { text: 'abgelaufen', farbe: GRAU }, voided: { text: 'zurückgezogen', farbe: GRAU }, superseded: { text: 'ersetzt', farbe: GRAU }, terminated: { text: 'beendet', farbe: GRAU },
};
const RECHNUNG: Record<string, { text: string; farbe: string }> = {
  draft: { text: 'Entwurf', farbe: GRAU }, open: { text: 'offen', farbe: GRAU }, issued: { text: 'offen', farbe: GRAU }, sent: { text: 'offen', farbe: GRAU },
  partially_paid: { text: 'teilweise bezahlt', farbe: GRAU }, paid: { text: 'bezahlt', farbe: GRUEN }, cancelled: { text: 'storniert', farbe: GRAU }, overdue: { text: 'überfällig', farbe: ROT },
};

const TAG = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
const TAG_KURZ = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const tag = (iso: string | null | undefined) => (iso ? TAG.format(new Date(iso)).replace(/\.(?= )/g, '.') : '–');
const tagKurz = (iso: string | null | undefined) => (iso ? TAG_KURZ.format(new Date(iso)) : '');
const euro = (cents: number | null | undefined) => (cents == null ? '–' : EURO.format(cents / 100));
const seit = (n: number | null) => (n == null ? 'noch nie' : n === 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`);
const dauer = (std: number | null | undefined) => (std == null ? '–' : std < 48 ? `${Math.round(std)} Stunden` : `${Math.round(std / 24)} Tage`);
const heute = () => new Date().toISOString().slice(0, 10);

/** Aufnahme-Link für diese Firma, vorbefüllt mit Firma und Ansprechperson (12.12.2026). */
function linkFuer(stand: AkteStand) {
  const p = stand.akte.personen.find((x) => x.inhaber) ?? stand.akte.personen[0];
  const q = new URLSearchParams({ neu: '1', firma: alsZeile(stand).name });
  if (p?.name) q.set('kontakt', p.name);
  if (p?.email) q.set('email', p.email);
  return `/admin/intake-links?${q.toString()}`;
}

function Etikett({ farbe, children }: { farbe: string; children: ReactNode }) {
  return <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', farbe)}>{children}</span>;
}
function Leer({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{children}</p>;
}
function Abschnitt({ titel, rechts, children }: { titel: string; rechts?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{titel}</h2>{rechts}</div>
      {children}
    </section>
  );
}
const zeile = 'flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm';
const liste = 'divide-y rounded-xl border bg-card';

export default function AdminKundenakte() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const reiter: Reiter = (REITER as readonly string[]).includes(params.get('reiter') ?? '') ? (params.get('reiter') as Reiter) : 'ueberblick';
  const geheZu = (r: Reiter) => { const n = new URLSearchParams(params); if (r === 'ueberblick') n.delete('reiter'); else n.set('reiter', r); setParams(n, { replace: true }); };

  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-kundenakte', id], queryFn: () => ladeAkte(id), enabled: !!id, staleTime: 30_000, retry: false });
  const neuLaden = () => { qc.invalidateQueries({ queryKey: ['admin-kundenakte', id] }); qc.invalidateQueries({ queryKey: ['admin-kunden'] }); };

  const [nachricht, setNachricht] = useState<SchrittArt | null>(null);
  const [frage, setFrage] = useState<'pausieren' | 'fortsetzen' | null>(null);
  const [gegen, setGegen] = useState<AkteVertrag | null>(null);

  const stand = q.data;
  const fehlt = !!stand && !stand.akte.name && stand.akte.personen.every((p) => !p.email);
  // Ohne Migration „Kundenakte“ (live noch nicht da): ruhiger Hinweis statt Fehler (12.12.2026)
  const nichtEingerichtet = q.isError && /admin_kunde_akte|does not exist|Could not find|schema cache/i.test(q.error instanceof Error ? q.error.message : '');

  // ?gegenzeichnen=1 bzw. ?nachricht=1 aus der Kundenliste: passenden Dialog direkt öffnen
  useEffect(() => {
    if (!stand) return;
    const g = params.get('gegenzeichnen') === '1', m = params.get('nachricht') === '1';
    if (!g && !m) return;
    if (g) { const v = stand.akte.vertraege.find((x) => x.status === 'customer_signed'); if (v) setGegen(v); }
    if (m) { const d = jetztDran(stand); if (!['gegenzeichnen', 'vertrag_anbieten', 'stellen', 'laeuft'].includes(d.art)) setNachricht(d.art); }
    const n = new URLSearchParams(params); n.delete('gegenzeichnen'); n.delete('nachricht'); setParams(n, { replace: true });
  }, [params, setParams, stand]);

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <Link to="/admin/kunden/liste" className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground md:min-h-0"><ChevronLeft className="h-4 w-4" aria-hidden />Alle Kunden</Link>

        {q.isLoading ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-8 w-64 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <div className="h-16 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
            <div className="h-48 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
          </div>
        ) : nichtEingerichtet ? (
          <div className="space-y-4">
            <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Noch nicht verfügbar: Die Kundenakte ist in dieser Datenbank noch nicht eingerichtet. Lokal läuft sie schon, hier erscheint sie nach dem Lovable-Auftrag „Kundenakte“.</p>
            <OffeneVertraege id={id} oeffne={setGegen} />
          </div>
        ) : q.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm">
            <p className="text-destructive">Die Akte konnte nicht geladen werden.</p>
            <Button size="sm" variant="outline" onClick={() => q.refetch()}>Erneut versuchen</Button>
          </div>
        ) : !stand || fehlt ? (
          <div className="space-y-3 rounded-xl border bg-card p-4 text-sm">
            <p>Diese Firma gibt es nicht (mehr).</p>
            <Button asChild size="sm" variant="outline"><Link to="/admin/kunden/liste">Zur Kundenliste</Link></Button>
          </div>
        ) : (
          <Inhalt stand={stand} reiter={reiter} geheZu={geheZu} oeffneNachricht={setNachricht} oeffneFrage={setFrage} oeffneGegenzeichnen={setGegen} neuLaden={neuLaden} />
        )}
      </div>

      {stand && nachricht && <NachrichtDialog art={nachricht} stand={stand} zu={() => setNachricht(null)} />}
      {stand && frage && <GrundDialog art={frage} stand={stand} zu={() => setFrage(null)} fertig={neuLaden} />}
      {gegen && (
        <GegenzeichnenDialog vertrag={gegen} firma={stand ? alsZeile(stand).name : 'Diese Firma'} aufnahmeId={stand?.akte.aufnahmen.find((a) => a.zustand === 'accepted')?.id ?? null}
          zu={() => setGegen(null)} fertig={() => { neuLaden(); qc.invalidateQueries({ queryKey: ['admin-akte-vertraege', id] }); }} />
      )}
    </DashboardLayout>
  );
}

function Inhalt({ stand, reiter, geheZu, oeffneNachricht, oeffneFrage, oeffneGegenzeichnen, neuLaden }: {
  stand: AkteStand; reiter: Reiter; geheZu: (r: Reiter) => void; oeffneNachricht: (a: SchrittArt) => void; oeffneFrage: (a: 'pausieren' | 'fortsetzen') => void;
  oeffneGegenzeichnen: (v: AkteVertrag) => void; neuLaden: () => void;
}) {
  const { akte, verlauf } = stand;
  const k = verlauf.kopf ?? {};
  const z = useMemo(() => alsZeile(stand), [stand]);
  const dran = useMemo(() => jetztDran(stand), [stand]);
  const stufen = useMemo(() => etappen(stand), [stand]);
  const paket = paketName(akte.paket);
  const pausierbar = akte.stellen.filter((s) => s.zustand === 'live').length;
  const fortsetzbar = akte.stellen.filter((s) => s.zustand === 'pausiert' && s.status === 'published').length;
  const inhaber = akte.personen.find((p) => p.inhaber) ?? akte.personen[0];
  const zahl: Record<Reiter, number | null> = {
    ueberblick: null, aufnahmen: akte.aufnahmen.length, stellen: akte.stellen.filter((s) => ['live', 'pausiert', 'ruht', 'wartet'].includes(s.zustand)).length,
    vertraege: akte.vertraege.length, rechnungen: akte.rechnungen.length, personen: akte.personen.length, notizen: akte.notizen.length,
  };

  const hauptaktion = () => {
    if (dran.art === 'gegenzeichnen') {
      const v = akte.vertraege.find((x) => x.status === 'customer_signed');
      return v ? <Button onClick={() => oeffneGegenzeichnen(v)}>{dran.knopf}</Button> : <Button onClick={() => geheZu('vertraege')}>{dran.knopf}</Button>;
    }
    if (dran.art === 'vertrag_anbieten') return <Button asChild><Link to={linkFuer(stand)}>{dran.knopf}</Link></Button>;
    if (dran.art === 'stellen') return <Button onClick={() => geheZu('stellen')}>{dran.knopf}</Button>;
    if (dran.art === 'laeuft') return null;
    return <Button onClick={() => oeffneNachricht(dran.art)}>{dran.knopf}</Button>;
  };

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{z.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Etikett farbe={VERTRAG[z.vertrag].farbe}>{VERTRAG[z.vertrag].text}</Etikett>
            {paket && <span>{paket}</span>}
            {akte.ist_test && <Etikett farbe={GRAU}>Test-Konto</Etikett>}
            <span>Kunde seit {tag(akte.angelegt)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hauptaktion()}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-11 w-11 rounded-full md:h-10 md:w-10" aria-label="Weitere Aktionen"><MoreHorizontal className="h-4 w-4" aria-hidden /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem onSelect={() => geheZu('notizen')}>Notiz schreiben</DropdownMenuItem>
              <DropdownMenuItem asChild><Link to={linkFuer(stand)}>Aufnahme-Link anlegen</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to={inhaber ? `/admin/clients?konto=${inhaber.user_id}` : '/admin/clients'}>Konto öffnen</Link></DropdownMenuItem>
              {k.konto_id && <DropdownMenuItem asChild><Link to={`/admin/zusammenarbeit/${k.konto_id}`}>Zusammenarbeit öffnen</Link></DropdownMenuItem>}
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={pausierbar === 0} onSelect={() => oeffneFrage('pausieren')}>Alle Stellen pausieren{pausierbar > 0 ? ` (${pausierbar})` : ''}</DropdownMenuItem>
              <DropdownMenuItem disabled={fortsetzbar === 0} onSelect={() => oeffneFrage('fortsetzen')}>Pausierte Stellen fortsetzen{fortsetzbar > 0 ? ` (${fortsetzbar})` : ''}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="rounded-xl border bg-card p-3 text-sm">
        <span className="font-semibold">Jetzt dran: </span>
        <span className={cn(dran.art === 'laeuft' && 'text-muted-foreground')}>{dran.art === 'laeuft' ? 'Nichts. Bei dieser Firma läuft alles.' : dran.text}</span>
      </div>

      {/* Sechs Schritte vom ersten Kontakt bis zur Besetzung */}
      <ol className="handy-wischen relative -mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-6 md:px-0 [&::-webkit-scrollbar]:hidden" aria-label="Stand der Firma">
        {stufen.map((s, i) => (
          <li key={s.name} className="min-w-[7.5rem] shrink-0 space-y-1.5 md:min-w-0">
            <div className={cn('h-1 rounded-full', s.erreicht ? 'bg-foreground' : 'bg-muted')} />
            <p className={cn('flex items-center gap-1 text-sm', s.erreicht ? 'font-medium' : 'text-muted-foreground')}>
              {s.erreicht && <Check className="h-3.5 w-3.5" aria-hidden />}
              <span>{i + 1}. {s.name}</span>
              <span className="sr-only">{s.erreicht ? ', erreicht' : ', offen'}</span>
            </p>
            <p className="text-xs tabular-nums text-muted-foreground">{s.erreicht ? (s.am ? tag(s.am) : 'erreicht') : 'offen'}</p>
          </li>
        ))}
      </ol>

      <nav aria-label="Bereiche der Akte" className="handy-wischen relative -mx-4 flex gap-5 overflow-x-auto border-b px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        {REITER.map((r) => (
          <button key={r} type="button" onClick={() => geheZu(r)} aria-current={r === reiter ? 'page' : undefined}
            className={cn('-mb-px inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              r === reiter ? 'border-foreground font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {REITER_NAME[r]}
            {zahl[r] != null && <span className="tabular-nums text-xs text-muted-foreground">{zahl[r]}</span>}
          </button>
        ))}
      </nav>

      {reiter === 'ueberblick' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Abschnitt titel="Offene Stellen" rechts={<button type="button" className="text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => geheZu('stellen')}>Alle Stellen</button>}>
              <Stellenliste stellen={akte.stellen.filter((s) => ['live', 'pausiert', 'ruht', 'wartet'].includes(s.zustand))} leer="Keine offene Stelle." />
            </Abschnitt>
            <Abschnitt titel="Verlauf">
              {verlauf.ereignisse.length === 0 ? <Leer>Noch nichts passiert.</Leer> : <Verlauf ereignisse={verlauf.ereignisse} />}
            </Abschnitt>
          </div>
          <div className="space-y-6">
            <Abschnitt titel="Auf einen Blick">
              <dl className={cn(liste, 'text-sm')}>
                {([
                  ['Zuletzt aktiv', seit(tageSeit(k.zuletzt_tag ?? null))],
                  ['Aktive Tage (30 Tage)', String(k.aktive_tage_30 ?? 0)],
                  ['Reaktionszeit', dauer(k.reaktion_median_std)],
                  ['Ungesehene Vorstellungen', String(k.ungesehen ?? 0)],
                  ['Paket', paket ?? 'noch keines'],
                  ['Gekommen über', k.quelle ?? 'unbekannt'],
                ] as [string, string][]).map(([name, wert]) => (
                  <div key={name} className="flex items-center justify-between gap-3 p-3"><dt className="text-muted-foreground">{name}</dt><dd className="text-right tabular-nums">{wert}</dd></div>
                ))}
              </dl>
              <p className="text-xs text-muted-foreground">Reaktionszeit: so lange dauert es im Mittel, bis der Kunde eine Vorstellung öffnet (letzte 90 Tage).</p>
            </Abschnitt>
            <Abschnitt titel="Ansprechperson">
              {inhaber ? (
                <div className="space-y-0.5 rounded-xl border bg-card p-3 text-sm">
                  <p className="font-medium">{inhaber.name ?? 'Ohne Namen'}</p>
                  {inhaber.funktion && <p className="text-muted-foreground">{inhaber.funktion}</p>}
                  {inhaber.email && <p><a className="break-all underline-offset-4 hover:underline" href={`mailto:${inhaber.email}`}>{inhaber.email}</a></p>}
                  {inhaber.telefon && <p><a className="underline-offset-4 hover:underline" href={`tel:${inhaber.telefon}`}>{inhaber.telefon}</a></p>}
                </div>
              ) : <Leer>Noch keine Person hinterlegt.</Leer>}
            </Abschnitt>
            <Abschnitt titel="Letzte Notiz" rechts={<button type="button" className="text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => geheZu('notizen')}>{akte.notizen.length ? 'Alle Notizen' : 'Notiz schreiben'}</button>}>
              {akte.notizen[0] ? (
                <div className="space-y-1 rounded-xl border bg-card p-3 text-sm">
                  <p className="whitespace-pre-wrap">{akte.notizen[0].text}</p>
                  <p className="text-xs text-muted-foreground">{tag(akte.notizen[0].am)}{akte.notizen[0].von ? ` · ${akte.notizen[0].von}` : ''}</p>
                </div>
              ) : <Leer>Noch keine Notiz.</Leer>}
            </Abschnitt>
          </div>
        </div>
      )}

      {reiter === 'aufnahmen' && (
        <Abschnitt titel="Jobaufnahmen" rechts={<Button asChild size="sm" variant="outline"><Link to={linkFuer(stand)}>Aufnahme-Link anlegen</Link></Button>}>
          {akte.aufnahmen.length === 0 ? <Leer>Keine Aufnahme. Diese Firma kam nicht über einen Aufnahme-Link, oder die Aufnahme ist älter als die Aufbewahrungsfrist.</Leer> : (
            <div className={liste}>
              {akte.aufnahmen.map((a) => {
                const e = AUFNAHME[a.zustand] ?? { text: a.zustand, farbe: GRAU };
                return (
                  <div key={a.id} className={zeile}>
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="truncate font-medium">{a.titel ?? 'Ohne Titel'}</p>
                      <p className="text-xs text-muted-foreground">
                        Begonnen {tag(a.begonnen)}{a.abgeschickt ? ` · abgeschickt ${tag(a.abgeschickt)}` : a.zustand === 'not_submitted' ? ` · steht bei „${AUFNAHME_SCHRITT[a.schritt] ?? a.schritt}“` : ''}
                        {a.paket ? ` · ${paketName(a.paket)}` : ''}{a.kontakt ? ` · ${a.kontakt}` : ''}
                      </p>
                      {a.ablehngrund && <p className="text-xs text-muted-foreground">Grund: {a.ablehngrund}</p>}
                    </div>
                    <Etikett farbe={e.farbe}>{e.text}</Etikett>
                    <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><Link to={`/admin/intakes/${a.id}`}>{a.zustand === 'pending_admin' ? 'Prüfen' : 'Öffnen'}</Link></Button>
                  </div>
                );
              })}
            </div>
          )}
        </Abschnitt>
      )}

      {reiter === 'stellen' && <StellenReiter stellen={akte.stellen} />}

      {reiter === 'vertraege' && (
        <Abschnitt titel="Rahmenverträge">
          {akte.vertraege.length === 0 ? <Leer>Noch kein Rahmenvertrag. Er entsteht, sobald die Firma eine Aufnahme abschickt.</Leer> : (
            <div className={liste}>
              {akte.vertraege.map((v) => {
                const e = VERTRAG_STATUS[v.status] ?? { text: v.status, farbe: GRAU };
                return (
                  <div key={v.id} className={zeile}>
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="font-medium">{v.nummer ?? 'Ohne Nummer'}{v.version && v.version > 1 ? ` · Fassung ${v.version}` : ''}{v.paket ? ` · ${paketName(v.paket)}` : ''}</p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          v.verschickt && `verschickt ${tag(v.verschickt)}`,
                          v.unterschrieben && `unterschrieben ${tag(v.unterschrieben)}${v.unterzeichner ? ` von ${v.unterzeichner}` : ''}`,
                          v.gegengezeichnet && `gegengezeichnet ${tag(v.gegengezeichnet)}`,
                          v.abgelehnt && `abgelehnt ${tag(v.abgelehnt)}`,
                          v.beendet && `beendet ${tag(v.beendet)}`,
                        ].filter(Boolean).join(' · ') || `angelegt ${tag(v.angelegt)}`}
                      </p>
                    </div>
                    <Etikett farbe={e.farbe}>{e.text}</Etikett>
                    {v.status === 'customer_signed' && <Button size="sm" className="min-h-11 md:min-h-0" onClick={() => oeffneGegenzeichnen(v)}>Gegenzeichnen</Button>}
                  </div>
                );
              })}
            </div>
          )}
        </Abschnitt>
      )}

      {reiter === 'rechnungen' && <RechnungenReiter stand={stand} />}

      {reiter === 'personen' && (
        <Abschnitt titel="Personen">
          {akte.personen.length === 0 ? <Leer>Noch keine Person.</Leer> : (
            <div className={liste}>
              {akte.personen.map((p) => (
                <div key={p.user_id} className={zeile}>
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate font-medium">{p.name ?? 'Ohne Namen'}{p.funktion ? <span className="font-normal text-muted-foreground"> · {p.funktion}</span> : null}</p>
                    <p className="break-all text-xs text-muted-foreground">{p.email ?? 'keine E-Mail'}{p.telefon ? ` · ${p.telefon}` : ''}</p>
                    {p.notiz && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">Notiz am Konto: {p.notiz}</p>}
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">Angemeldet: {seit(tageSeit(p.zuletzt))}</span>
                  <Etikett farbe={p.gesperrt ? ROT : GRAU}>{p.gesperrt ? 'gesperrt' : p.inhaber ? 'Inhaber' : p.rolle === 'admin' ? 'Verwalter' : 'Mitglied'}</Etikett>
                  <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><Link to={`/admin/clients?konto=${p.user_id}`}>Konto öffnen</Link></Button>
                </div>
              ))}
            </div>
          )}
        </Abschnitt>
      )}

      {reiter === 'notizen' && <NotizenReiter stand={stand} neuLaden={neuLaden} />}
    </>
  );
}

function Verlauf({ ereignisse }: { ereignisse: { zeit: string; text: string }[] }) {
  const [alle, setAlle] = useState(false);
  const sicht = alle ? ereignisse : ereignisse.slice(0, 8);
  return (
    <div className="space-y-2">
      <ol className={liste}>
        {sicht.map((e, i) => (
          <li key={`${e.zeit}-${i}`} className="flex gap-3 p-3 text-sm">
            <span className="w-16 shrink-0 tabular-nums text-muted-foreground">{tagKurz(e.zeit)}</span>
            <span className="min-w-0">{e.text.replace('Einreichung zu', 'Vorstellung zu').replace('Bewerbung', 'Vorstellung')}</span>
          </li>
        ))}
      </ol>
      {ereignisse.length > 8 && <Button size="sm" variant="ghost" className="min-h-11 md:min-h-0" onClick={() => setAlle((a) => !a)}>{alle ? 'Weniger zeigen' : `Alle ${ereignisse.length} Einträge zeigen`}</Button>}
    </div>
  );
}

function Stellenliste({ stellen, leer }: { stellen: AkteStelle[]; leer: string }) {
  if (stellen.length === 0) return <Leer>{leer}</Leer>;
  return (
    <div className={liste}>
      {stellen.map((s) => (
        <div key={s.id} className={zeile}>
          <div className="min-w-0 flex-1 basis-56">
            <p className="truncate font-medium">{s.titel}</p>
            <p className="text-xs tabular-nums text-muted-foreground">
              {s.zustand === 'live' && s.live_seit ? `live seit ${tag(s.live_seit)}` : s.zustand === 'pausiert' || s.zustand === 'ruht' ? `pausiert seit ${tag(s.pausiert_seit)}${s.pausiert_bis ? ` bis ${tag(s.pausiert_bis)}` : ''}` : s.zustand === 'geschlossen' ? `geschlossen ${tag(s.geschlossen_am)}` : `angelegt ${tag(s.angelegt)}`}
              {s.ort ? ` · ${s.ort}` : ''}
            </p>
            {s.pause_grund && (s.zustand === 'pausiert' || s.zustand === 'ruht') && <p className="text-xs text-muted-foreground">Grund: {s.pause_grund}</p>}
          </div>
          <p className="text-xs tabular-nums text-muted-foreground">
            {s.headhunter} Headhunter · {s.vorstellungen} {s.vorstellungen === 1 ? 'Vorstellung' : 'Vorstellungen'} · {s.interviews} {s.interviews === 1 ? 'Interview' : 'Interviews'}
          </p>
          {s.ungesehen > 0 && <Etikett farbe={GELB}>{s.ungesehen} ungesehen</Etikett>}
          <Etikett farbe={STELLE[s.zustand].farbe}>{STELLE[s.zustand].text}</Etikett>
          <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><Link to={`/admin/jobs?job=${s.id}`}>Öffnen</Link></Button>
        </div>
      ))}
    </div>
  );
}

function StellenReiter({ stellen }: { stellen: AkteStelle[] }) {
  const [alle, setAlle] = useState(false);
  const offen = stellen.filter((s) => ['live', 'pausiert', 'ruht', 'wartet'].includes(s.zustand));
  const rest = stellen.filter((s) => !offen.includes(s));
  return (
    <div className="space-y-6">
      <Abschnitt titel="Offene Stellen" rechts={<Button asChild size="sm" variant="outline"><Link to="/admin/jobs">Stellen verwalten</Link></Button>}>
        <Stellenliste stellen={offen} leer="Keine offene Stelle." />
      </Abschnitt>
      {rest.length > 0 && (
        <Abschnitt titel="Besetzt, geschlossen und Entwürfe" rechts={<button type="button" className="min-h-11 text-sm text-muted-foreground underline-offset-4 hover:underline md:min-h-0" onClick={() => setAlle((a) => !a)}>{alle ? 'Ausblenden' : `${rest.length} zeigen`}</button>}>
          {alle ? <Stellenliste stellen={rest} leer="" /> : null}
        </Abschnitt>
      )}
    </div>
  );
}

function RechnungenReiter({ stand }: { stand: AkteStand }) {
  const r = stand.akte.rechnungen.filter((x) => x.status !== 'draft');
  const gueltig = r.filter((x) => x.status !== 'cancelled' && !x.storniert);
  const gesamt = gueltig.reduce((n, x) => n + (x.betrag_cents ?? 0), 0);
  const bezahlt = gueltig.reduce((n, x) => n + (x.status === 'paid' ? x.betrag_cents ?? 0 : x.bezahlt_cents), 0);
  const ueberfaellig = (x: (typeof r)[number]) => x.status !== 'paid' && x.status !== 'cancelled' && !!x.faellig && x.faellig < heute();
  return (
    <Abschnitt titel="Rechnungen" rechts={<Button asChild size="sm" variant="outline"><Link to="/admin/besetzungen">In Besetzungen öffnen</Link></Button>}>
      {r.length === 0 ? <Leer>Noch keine Rechnung. Sie entsteht mit der ersten Besetzung.</Leer> : (
        <>
          <p className="text-sm tabular-nums text-muted-foreground">Gestellt {euro(gesamt)}, davon bezahlt {euro(bezahlt)}, offen {euro(gesamt - bezahlt)}.</p>
          <div className={liste}>
            {r.map((x) => {
              const spaet = ueberfaellig(x);
              const e = spaet ? RECHNUNG.overdue : RECHNUNG[x.status] ?? { text: x.status, farbe: GRAU };
              return (
                <div key={x.id} className={zeile}>
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate font-medium">{x.nummer ?? 'Ohne Nummer'}</p>
                    <p className="truncate text-xs text-muted-foreground">{x.stelle ?? 'Ohne Stelle'} · gestellt {tag(x.ausgestellt)}{x.status === 'paid' ? ` · bezahlt ${tag(x.bezahlt_am)}` : x.faellig ? ` · fällig ${tag(x.faellig)}` : ''}{x.mahnstufe > 0 ? ` · Mahnstufe ${x.mahnstufe}` : ''}</p>
                  </div>
                  <span className="tabular-nums">{euro(x.betrag_cents)}</span>
                  <Etikett farbe={e.farbe}>{e.text}</Etikett>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Beträge mit Umsatzsteuer. Freigeben, Mahnen und Zahlungen buchen bleiben unter „Besetzungen“.</p>
        </>
      )}
    </Abschnitt>
  );
}

function NotizenReiter({ stand, neuLaden }: { stand: AkteStand; neuLaden: () => void }) {
  const [text, setText] = useState('');
  const [weg, setWeg] = useState<string | null>(null);
  const speichern = useMutation({
    mutationFn: () => schreibeNotiz(stand.akte.id, text),
    onSuccess: () => { setText(''); neuLaden(); toast.success('Notiz gespeichert'); },
    onError: () => toast.error('Die Notiz konnte nicht gespeichert werden.'),
  });
  const loeschen = useMutation({
    mutationFn: (id: string) => loescheNotiz(id),
    onSuccess: () => { setWeg(null); neuLaden(); },
    onError: () => toast.error('Die Notiz konnte nicht gelöscht werden.'),
  });
  const konten = stand.akte.personen.filter((p) => p.notiz);
  return (
    <div className="space-y-6">
      <Abschnitt titel="Neue Notiz">
        <div className="space-y-2">
          <Label htmlFor="akte-notiz" className="sr-only">Notiz</Label>
          <Textarea id="akte-notiz" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000} placeholder="Was wurde besprochen, was ist als Nächstes vereinbart?" className="text-base md:text-sm" />
          <Button variant="outline" className="min-h-11 md:min-h-0" disabled={!text.trim() || speichern.isPending} onClick={() => speichern.mutate()}>{speichern.isPending ? 'Speichert …' : 'Notiz speichern'}</Button>
        </div>
      </Abschnitt>
      <Abschnitt titel="Notizen zur Firma">
        {stand.akte.notizen.length === 0 ? <Leer>Noch keine Notiz zu dieser Firma.</Leer> : (
          <div className={liste}>
            {stand.akte.notizen.map((n) => (
              <div key={n.id} className="flex items-start gap-3 p-3 text-sm">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="whitespace-pre-wrap">{n.text}</p>
                  <p className="text-xs text-muted-foreground">{tag(n.am)}{n.von ? ` · ${n.von}` : ''}</p>
                </div>
                <Button size="sm" variant="ghost" className="min-h-11 text-muted-foreground md:min-h-0" onClick={() => setWeg(n.id)}>Löschen</Button>
              </div>
            ))}
          </div>
        )}
      </Abschnitt>
      {konten.length > 0 && (
        <Abschnitt titel="Ältere Notizen an einzelnen Konten">
          <div className={liste}>
            {konten.map((p) => (
              <div key={p.user_id} className="space-y-1 p-3 text-sm"><p className="whitespace-pre-wrap">{p.notiz}</p><p className="text-xs text-muted-foreground">Konto {p.name ?? p.email}</p></div>
            ))}
          </div>
        </Abschnitt>
      )}
      <AlertDialog open={!!weg} onOpenChange={(o) => !o && setWeg(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Notiz löschen?</AlertDialogTitle><AlertDialogDescription>Die Notiz wird endgültig gelöscht. Das lässt sich nicht rückgängig machen.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); if (weg) loeschen.mutate(weg); }} disabled={loeschen.isPending}>Löschen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Rückfrage mit Pflicht-Grund für Aktionen, die alle Stellen der Firma betreffen. */
function GrundDialog({ art, stand, zu, fertig }: { art: 'pausieren' | 'fortsetzen'; stand: AkteStand; zu: () => void; fertig: () => void }) {
  const [grund, setGrund] = useState('');
  const name = stand.akte.name ?? 'dieser Firma';
  const n = art === 'pausieren' ? stand.akte.stellen.filter((s) => s.zustand === 'live').length : stand.akte.stellen.filter((s) => s.zustand === 'pausiert' && s.status === 'published').length;
  const ruht = stand.akte.stellen.filter((s) => s.zustand === 'ruht').length;
  const lauf = useMutation({
    mutationFn: () => (art === 'pausieren' ? pausiereStellen(stand.akte.id, grund) : setzeStellenFort(stand.akte.id, grund)),
    onSuccess: (anzahl) => { toast.success(`${anzahl} ${anzahl === 1 ? 'Stelle' : 'Stellen'} ${art === 'pausieren' ? 'pausiert' : 'wieder live'}`); fertig(); zu(); },
    onError: (e: Error) => toast.error(e.message || 'Das hat nicht geklappt.'),
  });
  return (
    <AlertDialog open onOpenChange={(o) => !o && zu()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{art === 'pausieren' ? `${n} ${n === 1 ? 'Stelle' : 'Stellen'} von ${name} pausieren?` : `${n} pausierte ${n === 1 ? 'Stelle' : 'Stellen'} von ${name} fortsetzen?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {art === 'pausieren'
              ? 'Headhunter sehen die Stellen als pausiert und können niemanden mehr vorstellen. Laufende Vorstellungen bleiben bestehen.'
              : `Die Stellen sind sofort wieder für Headhunter offen.${ruht > 0 ? ` ${ruht} ${ruht === 1 ? 'Stelle ruht' : 'Stellen ruhen'} über „Zusammenarbeit“ und ${ruht === 1 ? 'bleibt' : 'bleiben'} pausiert.` : ''}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="akte-grund">Grund (steht im Protokoll)</Label>
          <Textarea id="akte-grund" value={grund} onChange={(e) => setGrund(e.target.value)} rows={2} maxLength={300} className="text-base md:text-sm" />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction disabled={grund.trim().length < 3 || lauf.isPending} onClick={(e) => { e.preventDefault(); lauf.mutate(); }}>{art === 'pausieren' ? 'Pausieren' : 'Fortsetzen'}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Vorschau der Nachricht an den Kunden. Die Plattform verschickt hier nichts. */
function NachrichtDialog({ art, stand, zu }: { art: SchrittArt; stand: AkteStand; zu: () => void }) {
  const e = useMemo(() => nachrichtEntwurf(art, stand), [art, stand]);
  const [text, setText] = useState(e.text);
  const kopieren = async () => {
    try { await navigator.clipboard.writeText(text); toast.success('Text kopiert'); } catch { toast.error('Kopieren hat nicht geklappt.'); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && zu()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Nachricht an den Kunden</DialogTitle>
          <DialogDescription>Entwurf zum Anpassen. Matchunt verschickt hier nichts: Der Text öffnet sich in deinem E-Mail-Programm.</DialogDescription>
        </DialogHeader>
        <dl className="space-y-1 text-sm">
          <div className="flex gap-2"><dt className="w-16 shrink-0 text-muted-foreground">An</dt><dd className="break-all">{e.an ?? 'Keine E-Mail-Adresse hinterlegt'}</dd></div>
          <div className="flex gap-2"><dt className="w-16 shrink-0 text-muted-foreground">Betreff</dt><dd>{e.betreff}</dd></div>
        </dl>
        <div className="space-y-1.5">
          <Label htmlFor="akte-nachricht" className="sr-only">Text</Label>
          <Textarea id="akte-nachricht" value={text} onChange={(ev) => setText(ev.target.value)} rows={9} className="text-base md:text-sm" />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={kopieren}>Text kopieren</Button>
          {e.an
            ? <Button asChild><a href={`mailto:${e.an}?subject=${encodeURIComponent(e.betreff)}&body=${encodeURIComponent(text)}`} onClick={zu}>Im E-Mail-Programm öffnen</a></Button>
            : <Button disabled>Im E-Mail-Programm öffnen</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Solange die Kundenakte in einer Datenbank fehlt (live vor dem Lovable-Auftrag), lässt sich
 * ein wartender Rahmenvertrag trotzdem gegenzeichnen: direkt aus client_framework_agreements (12.12.2026).
 */
function OffeneVertraege({ id, oeffne }: { id: string; oeffne: (v: AkteVertrag) => void }) {
  const q = useQuery({
    queryKey: ['admin-akte-vertraege', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('client_framework_agreements')
        .select('id, agreement_number, status, version, package_key, created_at, customer_signed_at, customer_signer_name')
        .or(`client_user_id.eq.${id},organization_id.eq.${id}`)
        .eq('status', 'customer_signed')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: /^[0-9a-f-]{36}$/i.test(id),
    retry: false,
  });
  if (!q.data?.length) return null;
  return (
    <Abschnitt titel="Wartet auf deine Gegenzeichnung">
      <div className={liste}>
        {q.data.map((v) => (
          <div key={v.id} className={zeile}>
            <div className="min-w-0 flex-1 basis-56">
              <p className="font-medium">{v.agreement_number ?? 'Ohne Nummer'}{v.package_key ? ` · ${paketName(v.package_key)}` : ''}</p>
              <p className="text-xs text-muted-foreground">unterschrieben {tag(v.customer_signed_at)}{v.customer_signer_name ? ` von ${v.customer_signer_name}` : ''}</p>
            </div>
            <Button size="sm" className="min-h-11 md:min-h-0" onClick={() => oeffne({
              id: v.id, nummer: v.agreement_number, status: v.status, version: v.version, paket: v.package_key, angelegt: v.created_at,
              verschickt: null, unterschrieben: v.customer_signed_at, unterzeichner: v.customer_signer_name, gegengezeichnet: null,
              gegenzeichner: null, abgelehnt: null, laeuft_ab: null, beendet: null, hat_dokument: false,
            })}>Gegenzeichnen</Button>
          </div>
        ))}
      </div>
    </Abschnitt>
  );
}
