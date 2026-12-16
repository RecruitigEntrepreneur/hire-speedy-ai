import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { ladeAuswertungBereich, ladeHeuteThemen, ladePlattformWarnungen, ladeVermittlungBereich } from '@/lib/zentrale/bereichZahlen';
import { PLAN_START } from '@/lib/zentrale/planDaten';
import { buchhaltungApi, dateShort } from '@/lib/buchhaltungApi';
import { loadQueue as ladeFirmenQueue } from '@/components/admin/companies/FirmenPruefen';
import { ladeKundenOhneReaktion } from '@/components/admin/KundenOhneReaktion';
import {
  KENNZAHLEN, MONATE, QUELLE_TEXT, STATUS_TEXT, ausIso, datumDe, iso, istTag, istZeitraum, kalenderwoche, lage, meilensteine, monatsEnde, monatsStart,
  planMonatText, planTag, planZeitraum, plusTage, status, vorPlanStart, wochenStart, zeige,
  type Kennzahl, type KennzahlKey, type Status, type Szenario, type Zahlen,
} from '@/lib/zentrale/kennzahlen';
import {
  aendereAufgabe, ladeAufgaben, ladeMeilensteine, ladeOffen, ladeZahlen, legeAufgabeAn, loescheAufgabe, setzeMeilenstein, zaehle,
  type Aufgabe, type MeilensteinZustand, type Offen,
} from '@/lib/zentrale/api';

/**
 * Admin › Heute: die Zentrale (09.12.2026).
 * Ziele aus dem Forecast, Ist-Zahlen aus Plattform, Akquise-CRM und von Hand, eigene Aufgaben und Meilensteine.
 */

const REITER = ['heute', 'kennzahlen', 'aufgaben', 'plan'] as const;
const REITER_TITEL = { heute: 'Heute', kennzahlen: 'Kennzahlen', aufgaben: 'Aufgaben', plan: 'Plan' } as const;
type Reiter = (typeof REITER)[number];
const FORECAST_URL = 'https://claude.ai/artifact/19AsxyAbGxtUDPfX3zTSPs';

const OFFEN: Record<string, { einzahl: string; mehrzahl: string; knopf: string; href: string }> = {
  stellen: { einzahl: 'Stelle wartet auf Freigabe', mehrzahl: 'Stellen warten auf Freigabe', knopf: 'Prüfen', href: '/admin/jobs' },
  aufnahmen: { einzahl: 'Jobaufnahme wartet auf Prüfung', mehrzahl: 'Jobaufnahmen warten auf Prüfung', knopf: 'Prüfen', href: '/admin/intakes' },
  kundenvertraege: { einzahl: 'Rahmenvertrag wartet auf Gegenzeichnung', mehrzahl: 'Rahmenverträge warten auf Gegenzeichnung', knopf: 'Öffnen', href: '/admin/kunden/liste?filter=wartet' },
  headhunter_pruefen: { einzahl: 'Headhunter wartet auf Prüfung', mehrzahl: 'Headhunter warten auf Prüfung', knopf: 'Prüfen', href: '/admin/recruiters' },
  headhunter_zeichnen: { einzahl: 'Headhunter-Vertrag wartet auf Gegenzeichnung', mehrzahl: 'Headhunter-Verträge warten auf Gegenzeichnung', knopf: 'Zeichnen', href: '/admin/recruiters' },
  rechnungen: { einzahl: 'Rechnung wartet auf Freigabe', mehrzahl: 'Rechnungen warten auf Freigabe', knopf: 'Freigeben', href: '/admin/besetzungen' },
  // 10.12.2026: bisher nur im Control Center sichtbar
  firmen_pruefen: { einzahl: 'Firma wartet auf Prüfung', mehrzahl: 'Firmen warten auf Prüfung', knopf: 'Prüfen', href: '/admin/firmen-pruefen' },
  interviews_ohne_ergebnis: { einzahl: 'Interview ohne Ergebnis', mehrzahl: 'Interviews ohne Ergebnis', knopf: 'Ansehen', href: '/admin/interviews' },
  feedback_dringend: { einzahl: 'Rückmeldung mit P0/P1 offen', mehrzahl: 'Rückmeldungen mit P0/P1 offen', knopf: 'Öffnen', href: '/admin/feedback' },
  kunden_ohne_reaktion: { einzahl: 'Kunde reagiert nicht auf 2 Erinnerungen', mehrzahl: 'Kunden reagieren nicht auf 2 Erinnerungen', knopf: 'Ansehen', href: '/admin/kunden#ohne-reaktion' },
};

const seitTagen = (isoZeit: string | null) => (isoZeit ? Math.max(0, Math.floor((Date.now() - Date.parse(isoZeit)) / 86_400_000)) : null);
const seitText = (n: number | null) => (n == null ? '' : n === 0 ? 'seit heute' : n === 1 ? 'seit gestern' : `seit ${n} Tagen`);

function Etikett({ s, text }: { s: Status | 'ueberfaellig' | 'ruhig'; text?: string }) {
  const farbe = s === 'erreicht' ? 'bg-success/15 text-success' : s === 'unter' ? 'bg-warning/15 text-warning' : s === 'alarm' || s === 'ueberfaellig' ? 'bg-destructive/15 text-destructive' : 'bg-muted text-muted-foreground';
  return <span className={cn('inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium', farbe)}>{text ?? (s === 'ueberfaellig' ? 'überfällig' : s === 'ruhig' ? '' : STATUS_TEXT[s])}</span>;
}
function Abschnitt({ titel, rechts, children }: { titel: string; rechts?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{titel}</h2>
        {rechts}
      </div>
      {children}
    </section>
  );
}
const Liste = ({ children }: { children: ReactNode }) => <div className="divide-y rounded-xl border bg-card">{children}</div>;
const Hinweis = ({ children }: { children: ReactNode }) => <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{children}</p>;
function Platzhalter({ zeilen = 4 }: { zeilen?: number }) {
  return <div className="divide-y rounded-xl border bg-card">{Array.from({ length: zeilen }, (_, i) => <div key={i} className="p-3"><div className="h-4 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" /></div>)}</div>;
}
const zentraleFehlt = (fehler: unknown) => /does not exist|Could not find|schema cache/i.test(fehler instanceof Error ? fehler.message : '');
function FehlerZeile({ fehler, nochmal, fehltText }: { fehler: unknown; nochmal: () => void; fehltText?: ReactNode }) {
  // Fehlende Migration ist kein Fehler, den man mit „Erneut versuchen“ behebt: überall nur ein ruhiger Hinweis (10.12.2026)
  if (zentraleFehlt(fehler)) return fehltText ? <>{fehltText}</> : <Hinweis>Noch nicht verfügbar: Die Zentrale ist in dieser Datenbank noch nicht angelegt.</Hinweis>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm">
      <p className="text-destructive">Die Daten konnten nicht geladen werden.</p>
      <Button size="sm" variant="outline" onClick={nochmal}>Erneut versuchen</Button>
    </div>
  );
}
function NochNichtLive({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-5 text-sm">
      <p className="font-medium">{titel}</p>
      <p className="mt-1 max-w-2xl text-muted-foreground">{children}</p>
      <p className="mt-3 max-w-2xl text-muted-foreground">Lokal läuft die Seite schon. Hier erscheint sie, sobald die Zentrale in dieser Datenbank angelegt ist (Lovable-Auftrag mit der Migration „Zentrale“).</p>
    </div>
  );
}

export default function AdminZentrale() {
  const [params, setParams] = useSearchParams();
  // Glocken-Nachrichten verlinken Firmenprüfungen noch auf /admin?firma=<id> (12.12.2026): dorthin weiterleiten
  const firmaAusGlocke = params.get('firma');
  const roh = params.get('reiter');
  const reiter: Reiter = (REITER as readonly string[]).includes(roh ?? '') ? (roh as Reiter) : 'heute';
  const tests = params.get('test') === '1';
  const setze = (k: string, v: string | null) => { const n = new URLSearchParams(params); if (v == null) n.delete(k); else n.set(k, v); setParams(n, { replace: true }); };

  const heute = useMemo(() => new Date(), []);
  const von = iso(new Date(heute.getFullYear(), 0, 1));
  const bis = iso(heute);
  const zahlenQ = useQuery({ queryKey: ['zentrale-zahlen', von, bis, tests], queryFn: () => ladeZahlen(von, bis, tests), refetchInterval: 120_000, staleTime: 30_000, retry: 1 });
  const offenQ = useQuery({ queryKey: ['zentrale-offen'], queryFn: ladeOffen, refetchInterval: 120_000, staleTime: 30_000, retry: 1 });
  const aufgabenQ = useQuery({ queryKey: ['zentrale-aufgaben'], queryFn: ladeAufgaben, retry: 1 });
  const [dranZahl, setDranZahl] = useState<number | null>(null);
  const [neu, setNeu] = useState<{ titel?: string; quelle?: string } | null>(null);
  // Ohne Migration „Zentrale“ lassen sich keine Aufgaben speichern: dann kein Knopf, der ins Leere führt
  const zentraleDa = !(aufgabenQ.isError && zentraleFehlt(aufgabenQ.error));

  const z = zahlenQ.data?.zahlen ?? {};
  const themenQ = useQuery({ queryKey: ['zentrale-heute-themen'], queryFn: ladeHeuteThemen, staleTime: 60_000, refetchInterval: 300_000 });
  const neuSumme = themenQ.data ? Object.values(themenQ.data.neu).reduce<number>((x, y) => x + (y ?? 0), 0) : null;
  const termZahl = themenQ.data?.termine?.length ?? 0;
  const tagesSatz = [
    dranZahl != null ? (dranZahl === 0 ? 'Nichts wartet auf dich' : `${dranZahl} ${dranZahl === 1 ? 'Sache wartet' : 'Sachen warten'} auf dich`) : null,
    themenQ.data ? `${termZahl} ${termZahl === 1 ? 'Termin' : 'Termine'}` : null,
    themenQ.data ? `${neuSumme} ${neuSumme === 1 ? 'Neuigkeit' : 'Neuigkeiten'} seit gestern` : null,
  ].filter(Boolean).join(', ');
  const wStart = wochenStart(heute);
  const satz = useMemo(() => {
    if (!zahlenQ.data) return 'Ziele aus dem Forecast, Ist-Zahlen aus Plattform und Akquise-CRM.';
    const a = istZeitraum(z, 'fContacts', wStart, heute) ?? 0, ap = planZeitraum('fContacts', wStart, plusTage(wStart, 6), 'real');
    const g = istZeitraum(z, 'fMeetings', wStart, heute) ?? 0, gp = planZeitraum('fMeetings', wStart, plusTage(wStart, 6), 'real');
    const bisHeute = planZeitraum('fContacts', wStart, heute, 'real');
    const stand = vorPlanStart(heute) ? 'Der Plan zählt ab Januar 2027.' : a >= bisHeute ? 'Du liegst im Plan.' : 'Du liegst unter Plan.';
    return `Woche ${kalenderwoche(heute)}: ${zeige('fContacts', a)} von ${zeige('fContacts', Math.round(ap))} Ansprachen, ${zeige('fMeetings', g)} von ${zeige('fMeetings', Math.round(gp * 10) / 10)} Erstgesprächen. ${stand}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zahlenQ.data]);

  if (firmaAusGlocke) return <Navigate to={`/admin/firmen-pruefen?firma=${encodeURIComponent(firmaAusGlocke)}`} replace />;

  return (
    <DashboardLayout>
      <div className="w-full space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{reiter === 'heute' ? `Heute, ${heute.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}` : REITER_TITEL[reiter]}</h1>
            <p className="text-sm text-muted-foreground">{reiter === 'heute' ? (tagesSatz ? `${tagesSatz}.` : 'Was heute zählt.') : reiter === 'aufgaben' ? 'Was du erledigen musst und worauf du wartest.' : reiter === 'plan' ? 'Meilensteine und der Plan bis 2029.' : satz}</p>
          </div>
          {zentraleDa && <Button onClick={() => setNeu({})}>Aufgabe anlegen</Button>}
        </div>

        <Tabs value={reiter} onValueChange={(v) => setze('reiter', v === 'heute' ? null : v)}>
          {/* 10.12.2026: Die Reiter stehen jetzt oben in der Reiterleiste des Bereichs „Heute“ (BereichReiter). */}

          <TabsContent value="heute" className="mt-4 space-y-6">
            {/* 10.12.2026, Hauptfassung: oben der Tag, darunter je Reiter (Aufgaben, Kennzahlen, Plan, Control Center) eine Kachel */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="min-w-0 md:col-span-2 md:row-span-2"><JetztDran offenQ={offenQ} aufgabenQ={aufgabenQ} heute={heute} onZahl={setDranZahl} /></div>
              <div className="min-w-0"><TermineHeute /></div>
              <div className="min-w-0"><FristenWoche aufgaben={aufgabenQ.data ?? []} heute={heute} /></div>
              <div className="min-w-0"><DeineAufgaben q={aufgabenQ} heute={heute} /></div>
              <div className="min-w-0">{zahlenQ.isError ? <Abschnitt titel="Ziele heute" rechts={<ReiterLink href="/admin?reiter=kennzahlen">Kennzahlen</ReiterLink>}><FehlerZeile fehler={zahlenQ.error} nochmal={() => zahlenQ.refetch()} /></Abschnitt> : zahlenQ.isLoading ? <Platzhalter /> : <Ziele z={z} heute={heute} kompakt />}</div>
              <div className="min-w-0"><NeuSeitGestern /></div>
              <div className="min-w-0"><WocheKachel z={zahlenQ.isError ? null : z} heute={heute} laedt={zahlenQ.isLoading} /></div>
              <div className="min-w-0"><MeilensteinKachel heute={heute} alsAufgabe={zentraleDa ? (titel) => setNeu({ titel, quelle: 'meilenstein' }) : undefined} /></div>
              <div className="min-w-0"><PlattformKachel /></div>
            </div>
            <p className="text-xs text-muted-foreground">Die Bereiche selbst erreichst du über das Menü links. Hier steht nur, was heute zählt.</p>
          </TabsContent>

          <TabsContent value="kennzahlen" className="mt-4 space-y-4">
            {zahlenQ.isError ? <FehlerZeile fehler={zahlenQ.error} nochmal={() => zahlenQ.refetch()} fehltText={<NochNichtLive titel="Kennzahlen sind hier noch nicht da">Die Kennzahlen brauchen die Zentrale in der Datenbank: die Ziele aus dem Forecast, deine Zählerstände von Hand und die Ist-Zahlen je Woche und Monat.</NochNichtLive>} /> : zahlenQ.isLoading ? <Platzhalter zeilen={8} /> : (
              <Kennzahlen z={z} heute={heute} stand={zahlenQ.data!.stand} crmStand={zahlenQ.data!.crmStand} tests={tests} setTests={(an) => setze('test', an ? '1' : null)} />
            )}
          </TabsContent>

          <TabsContent value="aufgaben" className="mt-4 space-y-6">
            <Aufgaben q={aufgabenQ} z={zahlenQ.data ? z : null} heute={heute} uebernehmen={(titel) => setNeu({ titel, quelle: 'vorschlag' })} />
          </TabsContent>

          <TabsContent value="plan" className="mt-4 space-y-6">
            <Plan z={z} heute={heute} ohneIst={zahlenQ.isError} />
          </TabsContent>
        </Tabs>
      </div>
      <AufgabeDialog start={neu} onClose={() => setNeu(null)} />
    </DashboardLayout>
  );
}

// --- Heute: Ziele --------------------------------------------------------------------
function Ziele({ z, heute, kompakt }: { z: Zahlen; heute: Date; kompakt?: boolean }) {
  const qc = useQueryClient();
  const [alle, setAlle] = useState(false);
  const tag = iso(heute), wStart = wochenStart(heute), wEnde = plusTage(wStart, 6);
  const zaehlen = useMutation({
    mutationFn: (v: { key: KennzahlKey; delta: number }) => zaehle(tag, v.key, v.delta),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['zentrale-zahlen'] }),
    onError: () => toast.error('Das wurde nicht gespeichert. Versuch es noch einmal.'),
  });
  const ziele = KENNZAHLEN.filter((k) => k.gruppe === 'du');
  return (
    <Abschnitt titel={kompakt ? 'Ziele heute' : 'Deine Ziele heute'} rechts={kompakt ? <ReiterLink href="/admin?reiter=kennzahlen">Kennzahlen</ReiterLink> : <span className="text-xs text-muted-foreground">Plan aus dem Forecast, Real Case</span>}>
      <Liste>
        {ziele.map((k, i) => {
          const ist = istTag(z, k.key, tag);
          const ziel = planTag(k.key, heute, 'real');
          const woche = istZeitraum(z, k.key, wStart, heute) ?? 0, wochePlan = planZeitraum(k.key, wStart, wEnde, 'real');
          const anteil = ziel > 0 ? Math.min(1, ist / ziel) : ist > 0 ? 1 : 0;
          const hand = k.quellen.includes('hand');
          if (kompakt) {
            // Eine Zeile je Ziel: Name, Stand, +1; darunter der Balken (Heute, 10.12.2026)
            return (
              <div key={k.key} className="space-y-1.5 px-3 py-2">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-sm">{k.name}</p>
                  <p className="shrink-0 text-sm tabular-nums">{zeige(k.key, ist)} <span className="text-muted-foreground">/ {zeige(k.key, ziel >= 5 ? Math.ceil(ziel) : Math.round(ziel * 10) / 10)}</span></p>
                  {hand && <Button size="sm" variant="outline" className="h-8 min-h-11 px-2.5 md:min-h-0" disabled={zaehlen.isPending} onClick={() => zaehlen.mutate({ key: k.key, delta: 1 })} aria-label={`${k.name}: eins dazu`}>+1</Button>}
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(anteil * 100)} aria-label={`${k.name}: Tagesziel`}>
                  <div className="h-full rounded-full bg-foreground" style={{ width: `${anteil * 100}%` }} />
                </div>
              </div>
            );
          }
          return (
            <div key={k.key} className={cn('space-y-1.5 p-3', i >= 2 && !alle && 'max-md:hidden')}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate text-sm font-medium">{k.name}</p>
                <p className="shrink-0 text-sm tabular-nums">
                  {zeige(k.key, ist)} <span className="text-muted-foreground">/ {zeige(k.key, ziel >= 5 ? Math.ceil(ziel) : Math.round(ziel * 10) / 10)}</span>
                  {ziel > 0 && ist >= ziel && <span className="ml-2"><Etikett s="erreicht" text="erreicht" /></span>}
                </p>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(anteil * 100)} aria-label={`${k.name}: Tagesziel`}>
                <div className="h-full rounded-full bg-foreground" style={{ width: `${anteil * 100}%` }} />
              </div>
              <div className={cn('flex flex-wrap items-center gap-2', kompakt ? 'justify-end' : 'justify-between')}>
                {!kompakt && <p className="text-xs text-muted-foreground">
                  Woche {zeige(k.key, woche)} / {zeige(k.key, Math.round(wochePlan * 10) / 10)} · {k.quellen.map((q) => QUELLE_TEXT[q]).join(' und ')}
                </p>}
                {hand && (
                  <div className="flex gap-1.5">
                    {ist > 0 && <Button size="sm" variant="ghost" className="min-h-11 md:min-h-0" disabled={zaehlen.isPending} onClick={() => zaehlen.mutate({ key: k.key, delta: -1 })} aria-label={`${k.name}: eins abziehen`}>−1</Button>}
                    <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" disabled={zaehlen.isPending} onClick={() => zaehlen.mutate({ key: k.key, delta: 1 })} aria-label={`${k.name}: eins dazu`}>+1</Button>
                    {(k.key === 'fContacts' || k.key === 'fHHContacts') && <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" disabled={zaehlen.isPending} onClick={() => zaehlen.mutate({ key: k.key, delta: 5 })} aria-label={`${k.name}: fünf dazu`}>+5</Button>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </Liste>
      {!alle && !kompakt && <Button variant="ghost" size="sm" className="md:hidden" onClick={() => setAlle(true)}>Alle Ziele</Button>}
    </Abschnitt>
  );
}

// --- Heute: Jetzt dran -----------------------------------------------------------------
function JetztDran({ offenQ, aufgabenQ, heute, onZahl }: { offenQ: ReturnType<typeof useQuery<Offen[]>>; aufgabenQ: ReturnType<typeof useQuery<Aufgabe[]>>; heute: Date; onZahl?: (n: number) => void }) {
  const qc = useQueryClient();
  const tag = iso(heute);
  const faellig = (aufgabenQ.data ?? []).filter((a) => a.zustand === 'offen' && a.faellig_am != null && a.faellig_am <= tag);
  // Firmenprüfung und Kunden ohne Reaktion kommen aus denselben Abfragen wie im Control Center (10.12.2026).
  const firmenQ = useQuery({ queryKey: ['admin-company-queue'], queryFn: ladeFirmenQueue, retry: false, staleTime: 30_000 });
  const ohneQ = useQuery({ queryKey: ['admin-kunden-ohne-reaktion'], queryFn: ladeKundenOhneReaktion, retry: false, staleTime: 60_000 });
  const vermQ = useQuery({ queryKey: ['admin-vermittlung-bereich'], queryFn: ladeVermittlungBereich, staleTime: 60_000 });
  const auswQ = useQuery({ queryKey: ['admin-auswertung-bereich'], queryFn: ladeAuswertungBereich, staleTime: 60_000 });
  const zusatz: Offen[] = [
    ...(vermQ.data?.interviewsOhneErgebnis ? [{ art: 'interviews_ohne_ergebnis', anzahl: vermQ.data.interviewsOhneErgebnis, seit: null }] : []),
    ...(auswQ.data?.feedbackDringend ? [{ art: 'feedback_dringend', anzahl: auswQ.data.feedbackDringend, seit: null }] : []),
    ...(firmenQ.data?.length ? [{ art: 'firmen_pruefen', anzahl: firmenQ.data.length, seit: firmenQ.data.map((r) => r.requested_at ?? null).filter(Boolean).sort()[0] ?? null }] : []),
    ...(ohneQ.data?.length ? [{ art: 'kunden_ohne_reaktion', anzahl: ohneQ.data.length, seit: ohneQ.data[0].since }] : []),
  ];
  const offen = [...(offenQ.data ?? []), ...zusatz].sort((a, b) => (a.seit ?? '').localeCompare(b.seit ?? ''));
  const erledige = useMutation({
    mutationFn: (id: string) => aendereAufgabe(id, { zustand: 'erledigt' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['zentrale-aufgaben'] }); toast.success('Erledigt'); },
    onError: () => toast.error('Das wurde nicht gespeichert. Versuch es noch einmal.'),
  });
  const laedt = offenQ.isLoading || (aufgabenQ.isLoading && !aufgabenQ.isError);
  const [alle, setAlle] = useState(false);
  const gesamt = faellig.length + offen.filter((o) => OFFEN[o.art]).length;
  const SICHTBAR = 6;
  useEffect(() => { if (!laedt) onZahl?.(gesamt); }, [gesamt, laedt, onZahl]);
  const faelligSicht = alle ? faellig : faellig.slice(0, SICHTBAR);
  const offenSicht = alle ? offen : offen.filter((o) => OFFEN[o.art]).slice(0, Math.max(0, SICHTBAR - faelligSicht.length));
  return (
    <Abschnitt titel="Jetzt dran" rechts={gesamt > 0 ? <span className="text-xs tabular-nums text-muted-foreground">{gesamt}</span> : undefined}>
      {/* Fehlt die Zentrale (Migration noch nicht live), zeigen wir trotzdem alles aus den anderen Quellen. */}
      {offenQ.isError && <p className="text-xs text-muted-foreground">Einige Vorgänge fehlen: Die Zentrale ist in dieser Datenbank noch nicht angelegt.</p>}
      {laedt && !offenQ.isError ? <Platzhalter zeilen={3} /> : faellig.length + offen.length === 0 ? (
        <Hinweis>Nichts offen. Hier stehen Vorgänge aus der Plattform und deine fälligen Aufgaben.</Hinweis>
      ) : (
        <Liste>
          {faelligSicht.map((a) => (
            <div key={a.id} className="flex items-center gap-3 p-3 text-sm">
              <p className="min-w-0 flex-1"><span className="font-medium">{a.titel}</span><span className="text-muted-foreground"> · Aufgabe</span>{a.faellig_am! < tag && <span className="ml-2"><Etikett s="ueberfaellig" /></span>}</p>
              <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" disabled={erledige.isPending} onClick={() => erledige.mutate(a.id)}>Erledigt</Button>
            </div>
          ))}
          {offenSicht.map((o) => {
            const t = OFFEN[o.art]; if (!t) return null;
            const n = seitTagen(o.seit);
            return (
              <div key={o.art} className="flex items-center gap-3 p-3 text-sm">
                <p className="min-w-0 flex-1">
                  <span className="font-medium tabular-nums">{o.anzahl} {o.anzahl === 1 ? t.einzahl : t.mehrzahl}</span>
                  {n != null && <span className="text-muted-foreground"> · {seitText(n)}</span>}
                  {o.art === 'rechnungen' && n != null && n >= 7 && <span className="ml-2"><Etikett s="ueberfaellig" text="Frist vorbei" /></span>}
                </p>
                <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><Link to={t.href}>{t.knopf}</Link></Button>
              </div>
            );
          })}
          {gesamt > SICHTBAR && (
            <button type="button" onClick={() => setAlle((a) => !a)} className="flex min-h-11 w-full items-center p-3 text-left text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {alle ? 'Weniger zeigen' : `+ ${gesamt - SICHTBAR} weitere`}
            </button>
          )}
        </Liste>
      )}
    </Abschnitt>
  );
}

// --- Kennzahlen ----------------------------------------------------------------------------
type Zeitraum = 'woche' | 'monat' | 'jahr';
function Kennzahlen({ z, heute, stand, crmStand, tests, setTests }: { z: Zahlen; heute: Date; stand: string; crmStand: string | null; tests: boolean; setTests: (an: boolean) => void }) {
  const qc = useQueryClient();
  const [zr, setZr] = useState<Zeitraum>('monat');
  const [linie, setLinie] = useState<KennzahlKey>('newClients');
  const [kasse, setKasse] = useState('');
  const von = zr === 'woche' ? wochenStart(heute) : zr === 'monat' ? monatsStart(heute) : new Date(heute.getFullYear(), 0, 1);
  const ende = zr === 'woche' ? plusTage(von, 6) : zr === 'monat' ? monatsEnde(heute) : new Date(heute.getFullYear(), 11, 31);
  const titel = zr === 'woche' ? `Woche ${kalenderwoche(heute)}` : zr === 'monat' ? `${MONATE[heute.getMonth()]} ${heute.getFullYear()}` : `Jahr ${heute.getFullYear()}`;
  const wo = lage(z, von, heute);
  const speichern = useMutation({
    mutationFn: (wert: number) => zaehle(iso(heute), 'cash', wert, true),
    onSuccess: () => { setKasse(''); qc.invalidateQueries({ queryKey: ['zentrale-zahlen'] }); toast.success('Kassenstand gespeichert'); },
    onError: () => toast.error('Das wurde nicht gespeichert. Versuch es noch einmal.'),
  });
  const gruppen: { titel: string; g: Kennzahl['gruppe'] }[] = [{ titel: 'Deine Aktivität', g: 'du' }, { titel: 'E-Mail-Kanal', g: 'kanal' }, { titel: 'Ergebnis', g: 'ergebnis' }];
  const kasseWert = Number(kasse.replace(/\./g, '').replace(',', '.'));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">{titel}</h2>
          <p className="text-sm text-muted-foreground">{vorPlanStart(heute) ? 'Der Plan zählt ab Januar 2027. Bis dahin stehen hier die Januar-Werte zum Vergleich.' : `${wo ? `Ihr liegt ${wo}.` : 'Für diesen Zeitraum gibt es noch keinen Planwert.'} Der Plan zählt bis heute.`}</p>
        </div>
        <Tabs value={zr} onValueChange={(v) => setZr(v as Zeitraum)}>
          <TabsList><TabsTrigger value="woche">Woche</TabsTrigger><TabsTrigger value="monat">Monat</TabsTrigger><TabsTrigger value="jahr">Jahr</TabsTrigger></TabsList>
        </Tabs>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Kennzahl</th>
              <th className="px-3 py-2 text-right font-medium">Ist</th>
              <th className="px-3 py-2 text-right font-medium">Plan bis heute</th>
              <th className="px-3 py-2 text-right font-medium">Ziel {zr === 'woche' ? 'Woche' : zr === 'monat' ? 'Monat' : 'Jahr'}</th>
              <th className="px-3 py-2 text-right font-medium">Stand</th>
            </tr>
          </thead>
          <tbody>
            {gruppen.map((gr) => (
              <GruppenZeilen key={gr.g} titel={gr.titel}>
                {KENNZAHLEN.filter((k) => k.gruppe === gr.g).map((k) => {
                  const ist = istZeitraum(z, k.key, von, heute);
                  const plan = planZeitraum(k.key, von, heute, 'real'), alarm = planZeitraum(k.key, von, heute, 'worst');
                  const s = vorPlanStart(heute) || (plan < 0.05 && k.art === 'summe') ? 'offen' : status(ist, plan, alarm);
                  return (
                    <tr key={k.key} className="border-b last:border-0">
                      <td className="px-3 py-2.5"><span className="font-medium">{k.name}</span><span className="block text-xs text-muted-foreground">{k.quellen.map((q) => QUELLE_TEXT[q]).join(' und ')}</span></td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{zeige(k.key, ist)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{zeige(k.key, Math.round(plan * 10) / 10)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{zeige(k.key, Math.round(planZeitraum(k.key, von, ende, 'real') * 10) / 10)}</td>
                      <td className="px-3 py-2.5 text-right">{s === 'offen' ? <span className="text-xs text-muted-foreground">{vorPlanStart(heute) ? 'Plan ab Januar' : ist == null ? 'kein Wert' : 'kein Planwert'}</span> : <Etikett s={s} />}</td>
                    </tr>
                  );
                })}
              </GruppenZeilen>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (kasse.trim() && Number.isFinite(kasseWert) && kasseWert >= 0) speichern.mutate(kasseWert); }}>
          <div>
            <Label htmlFor="zentrale-kasse" className="text-xs text-muted-foreground">Kassenstand heute in Euro</Label>
            <Input id="zentrale-kasse" inputMode="decimal" value={kasse} onChange={(e) => setKasse(e.target.value)} placeholder="8900" className="h-10 w-40 text-base md:text-sm" />
          </div>
          <Button type="submit" variant="outline" disabled={speichern.isPending || !kasse.trim() || !Number.isFinite(kasseWert) || kasseWert < 0}>Speichern</Button>
        </form>
        <div className="flex items-center gap-2 text-sm">
          <Switch id="zentrale-tests" checked={tests} onCheckedChange={setTests} />
          <Label htmlFor="zentrale-tests">Test-Konten mitzählen</Label>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Stand: Plattform {new Date(stand).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr · Akquise-CRM {crmStand ? `${datumDe(new Date(crmStand))}, ${new Date(crmStand).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : 'noch nicht verbunden'}.
        Erstgespräche aus der Plattform sind gebuchte Demo-Termine, die stattgefunden haben.
      </p>

      <Abschnitt titel="Verlauf im Jahr" rechts={
        <Select value={linie} onValueChange={(v) => setLinie(v as KennzahlKey)}>
          <SelectTrigger className="h-9 w-56" aria-label="Kennzahl für den Verlauf"><SelectValue /></SelectTrigger>
          <SelectContent>{KENNZAHLEN.filter((k) => k.art === 'summe').map((k) => <SelectItem key={k.key} value={k.key}>{k.name}</SelectItem>)}</SelectContent>
        </Select>
      }>
        <Verlauf z={z} heute={heute} k={linie} />
      </Abschnitt>
    </>
  );
}
function GruppenZeilen({ titel, children }: { titel: string; children: ReactNode }) {
  return (<><tr className="border-b bg-muted/40"><td colSpan={5} className="px-3 py-1.5 text-xs font-medium text-muted-foreground">{titel}</td></tr>{children}</>);
}

/** Aufgelaufener Ist-Wert je Monat gegen Worst, Real und Best. Das Planjahr ist das laufende Jahr, vor 2027 das erste Planjahr. */
function Verlauf({ z, heute, k }: { z: Zahlen; heute: Date; k: KennzahlKey }) {
  const jahr = vorPlanStart(heute) ? 2027 : heute.getFullYear();
  const monate = Array.from({ length: 12 }, (_, m) => new Date(jahr, m, 1));
  const reihe = (s: Szenario) => { let a = 0; return monate.map((m) => (a += planZeitraum(k, m, monatsEnde(m), s))); };
  const best = reihe('best'), real = reihe('real'), worst = reihe('worst');
  const ist: number[] = []; let a = 0;
  if (jahr === heute.getFullYear()) for (const m of monate) { if (m > heute) break; a += istZeitraum(z, k, m, m.getMonth() === heute.getMonth() ? heute : monatsEnde(m)) ?? 0; ist.push(a); }
  const max = Math.max(1, ...best, ...ist);
  const B = 640, H = 200, l = 44, r = 64, o = 10, u = 24;
  const x = (i: number) => l + (i * (B - l - r)) / 11, y = (v: number) => o + (H - o - u) * (1 - v / max);
  const pfad = (w: number[]) => w.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const linien: { name: string; w: number[]; klasse: string; strich?: string }[] = [
    { name: 'Best', w: best, klasse: 'stroke-muted-foreground/50', strich: '2 4' },
    { name: 'Real', w: real, klasse: 'stroke-muted-foreground' },
    { name: 'Worst', w: worst, klasse: 'stroke-muted-foreground/50', strich: '6 4' },
  ];
  return (
    <div className="rounded-xl border bg-card p-3">
      <svg viewBox={`0 0 ${B} ${H}`} className="w-full" role="img" aria-label={`Verlauf ${jahr}: aufgelaufener Ist-Wert gegen Worst, Real und Best`}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={l} x2={B - r} y1={y(max * t)} y2={y(max * t)} className="stroke-border" strokeWidth={1} />
            <text x={l - 6} y={y(max * t) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">{zeige(k, Math.round(max * t))}</text>
          </g>
        ))}
        {monate.map((m, i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{MONATE[i].slice(0, 3)}</text>)}
        {linien.map((li) => (
          <g key={li.name}>
            <path d={pfad(li.w)} fill="none" className={li.klasse} strokeWidth={1.5} strokeDasharray={li.strich} />
            <text x={B - r + 6} y={y(li.w[11]) + 4} className="fill-muted-foreground text-[11px]">{li.name}</text>
          </g>
        ))}
        {ist.length > 0 && (
          <>
            <path d={pfad(ist)} fill="none" className="stroke-foreground" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(ist.length - 1)} cy={y(ist[ist.length - 1])} r={4} className="fill-foreground" />
          </>
        )}
      </svg>
      <p className="px-1 text-xs text-muted-foreground">
        {ist.length ? `Dicke Linie: Ist bis heute, ${zeige(k, ist[ist.length - 1])}. Plan Real bis Jahresende: ${zeige(k, Math.round(real[11]))}.` : `Planjahr ${jahr}. Die Ist-Linie beginnt im Januar ${jahr}. Plan Real bis Jahresende: ${zeige(k, Math.round(real[11]))}.`}
      </p>
    </div>
  );
}

// --- Aufgaben --------------------------------------------------------------------------------
function Aufgaben({ q, z, heute, uebernehmen }: { q: ReturnType<typeof useQuery<Aufgabe[]>>; z: Zahlen | null; heute: Date; uebernehmen: (titel: string) => void }) {
  const qc = useQueryClient();
  const [sicht, setSicht] = useState<'offen' | 'wartet' | 'erledigt'>('offen');
  const [loeschen, setLoeschen] = useState<Aufgabe | null>(null);
  const tag = iso(heute);
  const neuLaden = () => qc.invalidateQueries({ queryKey: ['zentrale-aufgaben'] });
  const aendern = useMutation({
    mutationFn: (v: { id: string; zustand: Aufgabe['zustand'] }) => aendereAufgabe(v.id, { zustand: v.zustand }),
    onSuccess: neuLaden, onError: () => toast.error('Das wurde nicht gespeichert. Versuch es noch einmal.'),
  });
  const weg = useMutation({
    mutationFn: (id: string) => loescheAufgabe(id),
    onSuccess: () => { neuLaden(); setLoeschen(null); toast.success('Aufgabe gelöscht'); }, onError: () => toast.error('Das wurde nicht gelöscht. Versuch es noch einmal.'),
  });
  const alle = q.data ?? [];
  const liste = alle.filter((a) => a.zustand === sicht).sort((a, b) => sicht === 'erledigt' ? (b.erledigt_am ?? '').localeCompare(a.erledigt_am ?? '') : 0).slice(0, sicht === 'erledigt' ? 50 : 500);
  const zahl = (s: Aufgabe['zustand']) => alle.filter((a) => a.zustand === s).length;

  // Vorschläge: Kennzahlen, die im laufenden Monat auf Alarm stehen und für die es noch keine offene Aufgabe gibt.
  const vorschlaege = useMemo(() => {
    if (!z || vorPlanStart(heute)) return [];
    const von = monatsStart(heute), titelOffen = new Set(alle.filter((a) => a.zustand !== 'erledigt').map((a) => a.titel));
    return KENNZAHLEN.filter((k) => k.vorschlag && !titelOffen.has(k.vorschlag)).filter((k) => {
      const plan = planZeitraum(k.key, von, heute, 'real');
      return plan >= 1 && status(istZeitraum(z, k.key, von, heute), plan, planZeitraum(k.key, von, heute, 'worst')) === 'alarm';
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [z, q.data]);

  if (q.isError) return <FehlerZeile fehler={q.error} nochmal={() => q.refetch()} fehltText={<NochNichtLive titel="Aufgaben sind hier noch nicht da">Deine Aufgaben werden in der Zentrale gespeichert. Solange sie in dieser Datenbank fehlt, lässt sich hier keine Aufgabe anlegen oder abhaken.</NochNichtLive>} />;
  return (
    <>
      <Tabs value={sicht} onValueChange={(v) => setSicht(v as typeof sicht)}>
        <TabsList>
          <TabsTrigger value="offen">Du bist am Zug <span className="ml-1.5 tabular-nums text-muted-foreground">{zahl('offen')}</span></TabsTrigger>
          <TabsTrigger value="wartet">Wartet auf andere <span className="ml-1.5 tabular-nums text-muted-foreground">{zahl('wartet')}</span></TabsTrigger>
          <TabsTrigger value="erledigt">Erledigt</TabsTrigger>
        </TabsList>
      </Tabs>
      {q.isLoading ? <Platzhalter /> : liste.length === 0 ? (
        <Hinweis>{sicht === 'offen' ? 'Keine offenen Aufgaben. Leg die erste über „Aufgabe anlegen“ an.' : sicht === 'wartet' ? 'Nichts wartet auf andere. Hier stehen Aufgaben, bei denen jemand anderes am Zug ist.' : 'Noch nichts erledigt.'}</Hinweis>
      ) : (
        <Liste>
          {liste.map((a) => (
            <div key={a.id} className="flex items-start gap-3 p-3 text-sm">
              <Checkbox className="mt-0.5" checked={a.zustand === 'erledigt'} disabled={aendern.isPending} aria-label={a.zustand === 'erledigt' ? `${a.titel}: wieder öffnen` : `${a.titel}: erledigt`}
                onCheckedChange={(an) => aendern.mutate({ id: a.id, zustand: an ? 'erledigt' : 'offen' })} />
              <div className="min-w-0 flex-1">
                <p className={cn('font-medium', a.zustand === 'erledigt' && 'text-muted-foreground line-through')}>{a.titel}</p>
                <p className="text-xs text-muted-foreground">
                  {[a.zustand === 'wartet' && a.wartet_auf ? `wartet auf ${a.wartet_auf}` : null, a.faellig_am ? `fällig ${datumDe(ausIso(a.faellig_am))}` : null, a.quelle === 'vorschlag' ? 'aus den Kennzahlen' : null, a.erledigt_am ? `erledigt ${datumDe(new Date(a.erledigt_am))}` : null].filter(Boolean).join(' · ')}
                </p>
                {a.notiz && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{a.notiz}</p>}
              </div>
              {a.zustand === 'offen' && a.faellig_am && a.faellig_am < tag && <Etikett s="ueberfaellig" />}
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" aria-label={`${a.titel}: weitere Aktionen`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {a.zustand === 'offen' && <DropdownMenuItem onClick={() => aendern.mutate({ id: a.id, zustand: 'wartet' })}>Wartet auf andere</DropdownMenuItem>}
                  {a.zustand === 'wartet' && <DropdownMenuItem onClick={() => aendern.mutate({ id: a.id, zustand: 'offen' })}>Ich bin wieder am Zug</DropdownMenuItem>}
                  <DropdownMenuItem className="text-destructive" onClick={() => setLoeschen(a)}>Löschen</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </Liste>
      )}
      {sicht === 'offen' && vorschlaege.length > 0 && (
        <Abschnitt titel="Vorschläge aus den Kennzahlen">
          <Liste>
            {vorschlaege.map((k) => (
              <div key={k.key} className="flex items-center gap-3 p-3 text-sm">
                <p className="min-w-0 flex-1"><span className="font-medium">{k.vorschlag}</span><span className="block text-xs text-muted-foreground">{k.name} steht diesen Monat auf Alarm.</span></p>
                <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" onClick={() => uebernehmen(k.vorschlag!)}>Übernehmen</Button>
              </div>
            ))}
          </Liste>
        </Abschnitt>
      )}
      <AlertDialog open={!!loeschen} onOpenChange={(o) => { if (!o) setLoeschen(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Aufgabe löschen?</AlertDialogTitle>
            <AlertDialogDescription>„{loeschen?.titel}“ wird endgültig gelöscht und lässt sich nicht wiederherstellen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={(e) => { e.preventDefault(); if (loeschen) weg.mutate(loeschen.id); }}>Löschen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function AufgabeDialog({ start, onClose }: { start: { titel?: string; quelle?: string } | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [titel, setTitel] = useState(''), [faellig, setFaellig] = useState(''), [notiz, setNotiz] = useState(''), [wartet, setWartet] = useState('');
  const [offenFuer, setOffenFuer] = useState<typeof start>(null);
  if (start !== offenFuer) { setOffenFuer(start); if (start) { setTitel(start.titel ?? ''); setFaellig(''); setNotiz(''); setWartet(''); } }
  const anlegen = useMutation({
    mutationFn: () => legeAufgabeAn({ titel, faellig_am: faellig || null, notiz: notiz.trim() || null, wartet_auf: wartet.trim() || null, zustand: wartet.trim() ? 'wartet' : 'offen', quelle: start?.quelle ?? 'hand' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['zentrale-aufgaben'] }); toast.success('Aufgabe angelegt'); onClose(); },
    onError: () => toast.error('Die Aufgabe wurde nicht angelegt. Versuch es noch einmal.'),
  });
  return (
    <Dialog open={!!start} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>Aufgabe anlegen</DialogTitle>
          <DialogDescription>Mit Fälligkeit steht sie am Tag selbst unter „Jetzt dran“.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (titel.trim()) anlegen.mutate(); }}>
          <div className="space-y-1"><Label htmlFor="za-titel">Was ist zu tun?</Label><Input id="za-titel" value={titel} maxLength={200} onChange={(e) => setTitel(e.target.value)} placeholder="Postfach-Anbieter entscheiden" className="text-base md:text-sm" autoFocus /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="za-faellig">Fällig am</Label><Input id="za-faellig" type="date" value={faellig} onChange={(e) => setFaellig(e.target.value)} className="text-base md:text-sm" /></div>
            <div className="space-y-1"><Label htmlFor="za-wartet">Wartet auf</Label><Input id="za-wartet" value={wartet} onChange={(e) => setWartet(e.target.value)} placeholder="Anwalt" className="text-base md:text-sm" /></div>
          </div>
          <div className="space-y-1"><Label htmlFor="za-notiz">Notiz</Label><Textarea id="za-notiz" value={notiz} onChange={(e) => setNotiz(e.target.value)} rows={3} className="text-base md:text-sm" /></div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Abbrechen</Button>
            <Button type="submit" disabled={!titel.trim() || anlegen.isPending}>Anlegen</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// --- Plan ---------------------------------------------------------------------------------------
const M_TEXT: Record<MeilensteinZustand, string> = { offen: 'offen', laeuft: 'läuft', gesperrt: 'gesperrt', erledigt: 'erledigt' };
function Plan({ z, heute, ohneIst }: { z: Zahlen; heute: Date; ohneIst?: boolean }) {
  const qc = useQueryClient();
  const [sz, setSz] = useState<Szenario>('real');
  const q = useQuery({ queryKey: ['zentrale-meilensteine'], queryFn: ladeMeilensteine, retry: 1 });
  const setzen = useMutation({
    mutationFn: (v: { schluessel: string; zustand: MeilensteinZustand }) => setzeMeilenstein(v.schluessel, v.zustand),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['zentrale-meilensteine'] }), onError: () => toast.error('Das wurde nicht gespeichert. Versuch es noch einmal.'),
  });
  const von = monatsStart(heute);
  const kette = (keys: KennzahlKey[]) => keys.map((k) => (ohneIst ? '–' : zeige(k, istZeitraum(z, k, von, heute)))).join(' → ');
  const planKette = (keys: KennzahlKey[]) => keys.map((k) => zeige(k, Math.round(planZeitraum(k, von, monatsEnde(heute), sz) * 10) / 10)).join(' → ');
  const aktuellerMonat = (heute.getFullYear() - 2027) * 12 + heute.getMonth() + 1;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Planwerte aus dem Forecast, Stand 09.12.2026.</p>
        <Tabs value={sz} onValueChange={(v) => setSz(v as Szenario)}>
          <TabsList><TabsTrigger value="best">Best</TabsTrigger><TabsTrigger value="real">Real</TabsTrigger><TabsTrigger value="worst">Worst</TabsTrigger></TabsList>
        </Tabs>
      </div>
      <Abschnitt titel="Meilensteine">
        {q.isError && !zentraleFehlt(q.error) ? <FehlerZeile fehler={q.error} nochmal={() => q.refetch()} /> : q.isLoading ? <Platzhalter zeilen={6} /> : (
          <>
          {q.isError && <p className="text-xs text-muted-foreground">Der Stand der Meilensteine lässt sich erst speichern, wenn die Zentrale in dieser Datenbank angelegt ist.</p>}
          <Liste>
            {meilensteine(sz).map((m) => {
              const zustand = q.data?.[m.schluessel]?.zustand ?? 'offen';
              const spaet = zustand !== 'erledigt' && m.monat! < aktuellerMonat;
              return (
                <div key={m.schluessel} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 p-3 text-sm">
                  <span className="w-16 shrink-0 tabular-nums text-muted-foreground">{planMonatText(m.monat!)}</span>
                  <p className={cn('min-w-0 flex-1 font-medium', zustand === 'erledigt' && 'text-muted-foreground')}>{m.titel}</p>
                  {spaet ? <Etikett s="ueberfaellig" /> : zustand === 'erledigt' ? <Etikett s="erreicht" text="erledigt" /> : zustand === 'gesperrt' ? <Etikett s="alarm" text="gesperrt" /> : zustand === 'laeuft' ? <Etikett s="unter" text="läuft" /> : null}
                  <Select value={zustand} disabled={q.isError} onValueChange={(v) => setzen.mutate({ schluessel: m.schluessel, zustand: v as MeilensteinZustand })}>
                    <SelectTrigger className="h-9 w-32" aria-label={`${m.titel}: Stand`}><SelectValue /></SelectTrigger>
                    <SelectContent>{(Object.keys(M_TEXT) as MeilensteinZustand[]).map((s) => <SelectItem key={s} value={s}>{M_TEXT[s]}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              );
            })}
          </Liste>
          </>
        )}
      </Abschnitt>
      <Abschnitt titel={`Trichter im ${MONATE[heute.getMonth()]}`} rechts={<span className="text-xs text-muted-foreground">{ohneIst ? 'Ist fehlt noch · Plan für den ganzen Monat' : 'Ist bis heute · Plan für den ganzen Monat'}</span>}>
        <Liste>
          <div className="p-3 text-sm"><p className="font-medium">Ansprachen → Erstgespräche → Rahmenverträge</p><p className="tabular-nums text-muted-foreground">Ist {kette(['fContacts', 'fMeetings', 'newClients'])} · Plan {planKette(['fContacts', 'fMeetings', 'newClients'])}</p></div>
          <div className="p-3 text-sm"><p className="font-medium">Headhunter: Ansprachen → Gespräche → Verträge → aktiv</p><p className="tabular-nums text-muted-foreground">Ist {kette(['fHHContacts', 'fHHTalks', 'hhSigned', 'hhNewTotal'])} · Plan {planKette(['fHHContacts', 'fHHTalks', 'hhSigned', 'hhNewTotal'])}</p></div>
          <div className="p-3 text-sm"><p className="font-medium">Stellen → Vorstellungen → Interviews → Besetzungen</p><p className="tabular-nums text-muted-foreground">Ist {kette(['newJobs', 'subs', 'interviews', 'hires'])} · Plan {planKette(['newJobs', 'subs', 'interviews', 'hires'])}</p></div>
        </Liste>
      </Abschnitt>
      <p className="text-sm text-muted-foreground">
        Alle Annahmen und die drei Szenarien stehen im <a href={FORECAST_URL} target="_blank" rel="noreferrer" className="text-klick underline-offset-4 hover:underline">Forecast 2027–2031</a>.
      </p>
    </>
  );
}

// --- Heute: Termine, Neues, Fristen (10.12.2026, Variante A „Mein Tag“) ------------------
const uhr = (isoZeit: string) => new Date(isoZeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

function TermineHeute() {
  const q = useQuery({ queryKey: ['zentrale-heute-themen'], queryFn: ladeHeuteThemen, staleTime: 60_000, refetchInterval: 300_000 });
  const t = q.data?.termine;
  return (
    <Abschnitt titel="Termine heute" rechts={t?.length ? <span className="text-xs tabular-nums text-muted-foreground">{t.length}</span> : undefined}>
      {q.isLoading ? <Platzhalter zeilen={2} /> : t == null ? <Hinweis>Termine konnten nicht geladen werden.</Hinweis> : t.length === 0 ? (
        <Hinweis>Heute keine Interviews und keine Demo-Termine.</Hinweis>
      ) : (
        <Liste>
          {t.slice(0, 6).map((x, i) => (
            <Link key={`${x.zeit}-${i}`} to={x.href} className="flex items-center gap-3 p-3 text-sm hover:bg-muted/40">
              <span className="w-12 shrink-0 tabular-nums text-muted-foreground">{uhr(x.zeit)}</span>
              <span className="min-w-0 flex-1 truncate">{x.text}</span>
            </Link>
          ))}
        </Liste>
      )}
    </Abschnitt>
  );
}

function NeuSeitGestern() {
  const q = useQuery({ queryKey: ['zentrale-heute-themen'], queryFn: ladeHeuteThemen, staleTime: 60_000, refetchInterval: 300_000 });
  const d = q.data?.neu;
  const zeilen = d ? [
    { n: d.aufnahmen, eins: 'Jobaufnahme abgeschickt', viele: 'Jobaufnahmen abgeschickt', href: '/admin/intakes' },
    { n: d.vorstellungen, eins: 'Vorstellung eingereicht', viele: 'Vorstellungen eingereicht', href: '/admin/candidates' },
    { n: d.kundenKonten, eins: 'neues Kunden-Konto', viele: 'neue Kunden-Konten', href: '/admin/clients' },
    { n: d.headhunterKonten, eins: 'neuer Headhunter', viele: 'neue Headhunter', href: '/admin/recruiters' },
    { n: d.feedback, eins: 'neue Rückmeldung', viele: 'neue Rückmeldungen', href: '/admin/feedback' },
  ].filter((x) => (x.n ?? 0) > 0) : [];
  const summe = zeilen.reduce((a, x) => a + (x.n ?? 0), 0);
  return (
    <Abschnitt titel="Neu seit gestern" rechts={summe ? <span className="text-xs tabular-nums text-muted-foreground">{summe}</span> : undefined}>
      {q.isLoading ? <Platzhalter zeilen={3} /> : zeilen.length === 0 ? <Hinweis>Nichts Neues seit gestern.</Hinweis> : (
        <Liste>
          {zeilen.map((x) => (
            <Link key={x.href} to={x.href} className="flex items-center gap-3 p-3 text-sm hover:bg-muted/40">
              <span className="min-w-0 flex-1"><span className="font-medium tabular-nums">{x.n}</span> {x.n === 1 ? x.eins : x.viele}</span>
              <span className="text-muted-foreground" aria-hidden>›</span>
            </Link>
          ))}
        </Liste>
      )}
    </Abschnitt>
  );
}

function FristenWoche({ aufgaben, heute }: { aufgaben: Aufgabe[]; heute: Date }) {
  const themen = useQuery({ queryKey: ['zentrale-heute-themen'], queryFn: ladeHeuteThemen, staleTime: 60_000, refetchInterval: 300_000 });
  const geld = useQuery({ queryKey: ['admin-buchhaltung', 'overview'], queryFn: () => buchhaltungApi.overview(), staleTime: 60_000, retry: false });
  const tag = iso(heute); const bis = iso(plusTage(heute, 7));
  const wochentag = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const k = geld.data?.kpis;
  const liste: { text: string; wann: string; datum: string; href: string; warn?: boolean }[] = [
    ...(k?.drafts && k.draftsUntil ? [{ text: `${k.drafts} ${k.drafts === 1 ? 'Rechnung' : 'Rechnungen'} freigeben`, wann: k.draftsUntil < tag ? 'Frist vorbei' : wochentag(k.draftsUntil), datum: k.draftsUntil, href: '/admin/besetzungen?reiter=rechnungen', warn: k.draftsUntil < tag }] : []),
    ...(k && k.run.deadline >= tag && k.run.deadline <= bis ? [{ text: k.run.runName, wann: wochentag(k.run.deadline), datum: k.run.deadline, href: '/admin/besetzungen?reiter=gutschriften' }] : []),
    ...aufgaben.filter((a) => a.zustand !== 'erledigt' && a.faellig_am && a.faellig_am > tag && a.faellig_am <= bis)
      .map((a) => ({ text: a.titel, wann: wochentag(a.faellig_am!), datum: a.faellig_am!, href: '/admin?reiter=aufgaben' })),
    ...(themen.data?.saisonEnde && themen.data.saisonEnde.endet <= iso(plusTage(heute, 30)) ? [{ text: `Saisonende ${themen.data.saisonEnde.label}`, wann: `in ${Math.max(0, Math.round((Date.parse(`${themen.data.saisonEnde.endet}T12:00:00`) - heute.getTime()) / 86_400_000))} Tagen`, datum: themen.data.saisonEnde.endet, href: '/admin/liga' }] : []),
  ].sort((a, b) => a.datum.localeCompare(b.datum));
  return (
    <Abschnitt titel="Fristen diese Woche">
      {geld.isLoading && themen.isLoading ? <Platzhalter zeilen={3} /> : liste.length === 0 ? <Hinweis>Keine Fristen in den nächsten 7 Tagen.</Hinweis> : (
        <Liste>
          {liste.slice(0, 6).map((x) => (
            <Link key={`${x.text}-${x.datum}`} to={x.href} className="flex items-center gap-3 p-3 text-sm hover:bg-muted/40">
              <span className="min-w-0 flex-1 truncate">{x.text}</span>
              <span className={cn('shrink-0 tabular-nums', x.warn ? 'text-destructive' : 'text-muted-foreground')}>{x.wann}</span>
            </Link>
          ))}
        </Liste>
      )}
    </Abschnitt>
  );
}

// --- Heute: Kacheln aus den anderen Reitern (10.12.2026, Hauptfassung) ------------------
function ReiterLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link to={href} className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{children} ›</Link>;
}
const kurzTag = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });

function DeineAufgaben({ q, heute }: { q: ReturnType<typeof useQuery<Aufgabe[]>>; heute: Date }) {
  const tag = iso(heute);
  // Fällige Aufgaben stehen schon in „Jetzt dran“; hier die nächsten.
  const liste = (q.data ?? [])
    .filter((a) => a.zustand !== 'erledigt' && !(a.zustand === 'offen' && a.faellig_am != null && a.faellig_am <= tag))
    .sort((a, b) => (a.zustand === b.zustand ? (a.faellig_am ?? '9999').localeCompare(b.faellig_am ?? '9999') : a.zustand === 'offen' ? -1 : 1));
  return (
    <Abschnitt titel="Deine Aufgaben" rechts={<ReiterLink href="/admin?reiter=aufgaben">Aufgaben</ReiterLink>}>
      {q.isError ? <FehlerZeile fehler={q.error} nochmal={() => q.refetch()} /> : q.isLoading ? <Platzhalter zeilen={3} /> : liste.length === 0 ? (
        <Hinweis>Keine weiteren Aufgaben. Neue legst du über „Aufgabe anlegen“ an.</Hinweis>
      ) : (
        <Liste>
          {liste.slice(0, 3).map((a) => (
            <Link key={a.id} to="/admin?reiter=aufgaben" className="flex items-center gap-3 p-3 text-sm hover:bg-muted/40">
              <span className="min-w-0 flex-1 truncate">{a.titel}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {a.zustand === 'wartet' ? `wartet · ${seitTagen(a.created_at) ?? 0} T.` : a.faellig_am ? kurzTag(a.faellig_am) : 'ohne Datum'}
              </span>
            </Link>
          ))}
          {liste.length > 3 && <Link to="/admin?reiter=aufgaben" className="block p-3 text-sm text-muted-foreground hover:text-foreground">+ {liste.length - 3} weitere</Link>}
        </Liste>
      )}
    </Abschnitt>
  );
}

function WocheKachel({ z, heute, laedt }: { z: Zahlen | null; heute: Date; laedt: boolean }) {
  const wStart = wochenStart(heute), wEnde = plusTage(wStart, 6);
  const wert = (k: KennzahlKey) => (z ? istZeitraum(z, k, wStart, heute) ?? 0 : null);
  const plan = (k: KennzahlKey) => planZeitraum(k, wStart, wEnde, 'real');
  const rund = (k: KennzahlKey, v: number) => zeige(k, v >= 5 ? Math.round(v) : Math.round(v * 10) / 10);
  const a = wert('fContacts');
  const stand = vorPlanStart(heute) ? 'Plan zählt ab Januar 2027' : z == null ? 'Ist fehlt noch' : (a ?? 0) >= planZeitraum('fContacts', wStart, heute, 'real') ? 'im Plan' : 'hinter dem Plan';
  return (
    <Abschnitt titel={`Woche ${kalenderwoche(heute)}`} rechts={<ReiterLink href="/admin?reiter=kennzahlen">Kennzahlen</ReiterLink>}>
      {laedt ? <Platzhalter zeilen={3} /> : (
        <div className="rounded-xl border bg-card p-3">
          <p className="text-2xl font-semibold tabular-nums tracking-tight">{a == null ? '–' : zeige('fContacts', a)} <span className="text-base font-normal text-muted-foreground">/ {rund('fContacts', plan('fContacts'))}</span></p>
          <p className="text-xs text-muted-foreground">Ansprachen · {stand}</p>
          <dl className="mt-2 divide-y border-t text-sm">
            {(['fMeetings', 'newClients'] as KennzahlKey[]).map((k) => (
              <div key={k} className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-muted-foreground">{kennzahlName(k)}</dt>
                <dd className="tabular-nums">{wert(k) == null ? '–' : zeige(k, wert(k))} / {rund(k, plan(k))}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Abschnitt>
  );
}
const kennzahlName = (k: KennzahlKey) => KENNZAHLEN.find((x) => x.key === k)?.name ?? k;

function MeilensteinKachel({ heute, alsAufgabe }: { heute: Date; alsAufgabe?: (titel: string) => void }) {
  const q = useQuery({ queryKey: ['zentrale-meilensteine'], queryFn: ladeMeilensteine, retry: 1 });
  const liste = [...meilensteine('real')].sort((a, b) => a.monat! - b.monat!);
  const naechster = liste.find((m) => (q.data?.[m.schluessel]?.zustand ?? 'offen') !== 'erledigt');
  const erledigt = liste.filter((m) => q.data?.[m.schluessel]?.zustand === 'erledigt').length;
  let wann = '';
  if (naechster) {
    const start = new Date(PLAN_START.jahr, PLAN_START.monat - 1 + naechster.monat! - 1, 1);
    const wochen = Math.round((start.getTime() - heute.getTime()) / (7 * 86_400_000));
    wann = wochen > 1 ? `in ${wochen} Wochen` : wochen >= 0 ? 'jetzt dran' : 'überfällig';
  }
  return (
    <Abschnitt titel="Nächster Meilenstein" rechts={<ReiterLink href="/admin?reiter=plan">Plan</ReiterLink>}>
      {q.isLoading ? <Platzhalter zeilen={2} /> : !naechster ? <Hinweis>Alle Meilensteine erledigt.</Hinweis> : (
        <div className="rounded-xl border bg-card p-3">
          <p className="font-medium">{naechster.titel}</p>
          <p className={cn('text-xs', wann === 'überfällig' ? 'text-destructive' : 'text-muted-foreground')}>{planMonatText(naechster.monat!)} · {wann}{q.data ? ` · ${erledigt} von ${liste.length} erledigt` : ''}</p>
          {alsAufgabe && <Button size="sm" variant="outline" className="mt-3 min-h-11 md:min-h-0" onClick={() => alsAufgabe(naechster.titel)}>Als Aufgabe</Button>}
        </div>
      )}
    </Abschnitt>
  );
}

function PlattformKachel() {
  const q = useQuery({ queryKey: ['zentrale-plattform-warnungen'], queryFn: ladePlattformWarnungen, staleTime: 120_000 });
  const d = q.data;
  const zeilen = d ? [
    { name: 'Doppelte Kandidaten', n: d.doppelte, href: '/admin/candidates' },
    { name: 'Stellen ohne Aktivität', n: d.stellenOhneAktivitaet, href: '/admin/jobs' },
    { name: 'Headhunter nicht verifiziert', n: d.headhunterUnverifiziert, href: '/admin/users' },
  ].filter((x) => (x.n ?? 0) > 0) : [];
  return (
    <Abschnitt titel="Plattform" rechts={<ReiterLink href="/admin/uebersicht">Control Center</ReiterLink>}>
      {q.isLoading ? <Platzhalter zeilen={3} /> : q.isError ? <Hinweis>Warnungen konnten nicht geladen werden.</Hinweis> : (
        <div className="rounded-xl border bg-card p-3">
          <p className="text-2xl font-semibold tabular-nums tracking-tight">{zeilen.length} {zeilen.length === 1 ? 'Warnung' : 'Warnungen'}</p>
          <p className="text-xs text-muted-foreground">{d?.kritisch ?? 0} kritische Vorgänge</p>
          {zeilen.length > 0 && (
            <div className="mt-2 divide-y border-t text-sm">
              {zeilen.map((x) => (
                <Link key={x.name} to={x.href} className="flex items-center justify-between gap-3 py-1.5 hover:text-foreground">
                  <span className="text-muted-foreground">{x.name}</span><span className="tabular-nums">{x.n}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </Abschnitt>
  );
}
