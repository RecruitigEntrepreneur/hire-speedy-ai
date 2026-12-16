import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { buchhaltungApi, dateDe, dateShort, todayIso, type CoopAction, type CoopClient, type CoopDetail, type CoopSignal } from '@/lib/buchhaltungApi';
import { errText, useRefresh } from '@/components/admin/buchhaltung/ui';
import {
  Abschnitt, Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, Liste, SeitenKopf, Suche, Werkzeuge, ZahlKachel, ZahlLeiste,
  zeileKlasse, type Ton,
} from '@/components/admin/seite/Seite';

/**
 * Admin › Zusammenarbeit (F1, Umbau 11.11.2026, neu auf dem Seiten-Grundgerüst 13.12.2026): faire Zusammenarbeit je Kunde.
 * /admin/zusammenarbeit           Kunden mit Signal (Einstieg), Filter nach Stufe, Schalter „Alle Kunden zeigen“
 * /admin/zusammenarbeit/:ownerId  Stufenleiste, „Als Nächstes“, Signale, Verlauf, alle Aktionen
 *
 * Ruhig: Rot nur als Etikett an einem Signal, das gerade über der Grenze aus dem Rahmenvertrag liegt.
 */
export default function AdminZusammenarbeit() {
  const { ownerId } = useParams<{ ownerId?: string }>();
  return <DashboardLayout>{ownerId ? <Detail ownerId={ownerId} /> : <Uebersicht />}</DashboardLayout>;
}

// ---------------------------------------------------------------------------
// Signale und Stufen
// ---------------------------------------------------------------------------

/**
 * Grenzen wie in supabase/functions/_shared/buchhaltung-zusammenarbeit.ts (FEEDBACK_WORKDAYS, POSITION_DAYS).
 * Die API liefert je Signal nur Text und Stufe („warn“ = über der Grenze); die Rückmeldefrist steht als
 * „(Vertrag: 5)“ im Text, die Frist der Nachbesetzung nicht.
 */
const RUECKMELDUNG_WERKTAGE = 5;
const POSITION_TAGE = 7;

interface Signal { s: CoopSignal; text: string; ueber: boolean; grenze: string | null }
function lies(s: CoopSignal): Signal {
  const vertrag = s.text.match(/\s*\(Vertrag: (\d+)\)/);
  const text = vertrag ? s.text.replace(vertrag[0], '') : s.text;
  const grenze = s.key === 'feedback' ? `${vertrag?.[1] ?? RUECKMELDUNG_WERKTAGE} Werktage`
    : s.key === 'position' ? `${POSITION_TAGE} Tage`
      : s.key === 'payments' ? 'Zahlungsziel'
        : null;
  return { s, text, ueber: s.level === 'warn', grenze };
}
/** Etikett in der Liste: nur bei Signalen über der Grenze. */
function listenGrenze(g: Signal): string | null {
  if (!g.ueber) return null;
  if (g.s.key === 'payments') return 'Zahlungsziel überschritten';
  return g.grenze ? `Vertrag erlaubt ${g.grenze}` : 'über der Grenze';
}
/** Etikett in der Akte: „Grenze X“ rot, wenn drüber; „unter Grenze“ neutral, wenn es eine Grenze gibt. */
function aktenGrenze(g: Signal): { text: string; ton: Ton } | null {
  if (g.ueber) return { text: g.grenze ? `Grenze ${g.grenze}` : 'über der Grenze', ton: 'rot' };
  return g.grenze ? { text: 'unter Grenze', ton: 'neutral' } : null;
}

const STUFEN: { name: string; zusatz?: string }[] = [
  { name: 'Erinnerung', zusatz: 'automatisch' },
  { name: 'Gespräch' },
  { name: 'Hinweis mit Frist' },
  { name: 'Stelle ruht' },
  { name: 'Beenden' },
];
const STUFE_KURZ = ['Erinnerung', 'Gespräch', 'Hinweis mit Frist', 'ruht', 'beendet'];
/** Keine Stufe neutral, Stufe 1 läuft von selbst (neutral), 2–4 sind wir dran, 5 ist abgeschlossen. */
function stufenEtikett(stage: number): { text: string; ton: Ton } {
  if (!stage) return { text: 'keine Stufe', ton: 'neutral' };
  return { text: `Stufe ${stage} · ${STUFE_KURZ[stage - 1] ?? ''}`, ton: stage >= 5 ? 'still' : stage >= 2 ? 'dran' : 'neutral' };
}
const stellen = (n: number) => `${n} ${n === 1 ? 'Stelle' : 'Stellen'}`;
const linkKlasse = 'underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

// ---------------------------------------------------------------------------
// Liste (Einstieg)
// ---------------------------------------------------------------------------

type Filter = 'alle' | 'signal' | 's1' | 's23' | 's4' | 's5';
/** „Mit Signal“ wie der Einstieg im Backend: ein Wert über der Grenze oder eine offene Meldung eines Headhunters. */
const hatSignal = (c: CoopClient) => c.warn > 0 || c.openReports > 0;
const FILTER: { id: Exclude<Filter, 'alle'>; text: string; passt: (c: CoopClient) => boolean }[] = [
  { id: 'signal', text: 'Mit Signal', passt: hatSignal },
  { id: 's1', text: 'Stufe 1 · Erinnerung', passt: (c) => c.stage === 1 },
  { id: 's23', text: 'Stufe 2–3 · Gespräch/Hinweis', passt: (c) => c.stage === 2 || c.stage === 3 },
  { id: 's4', text: 'Stufe 4 · ruht', passt: (c) => c.stage === 4 },
  { id: 's5', text: 'Stufe 5 · beendet', passt: (c) => c.stage === 5 },
];

function Uebersicht() {
  const [all, setAll] = useState(false);
  const [filter, setFilter] = useState<Filter>('alle');
  const [suche, setSuche] = useState('');
  const q = useQuery({ queryKey: ['admin-buchhaltung', 'zusammenarbeit', all], queryFn: () => buchhaltungApi.cooperationList(all) });

  const kunden = useMemo(() => q.data?.clients ?? [], [q.data]);
  const gesucht = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return s ? kunden.filter((c) => c.company.toLowerCase().includes(s)) : kunden;
  }, [kunden, suche]);
  const aktiverFilter = FILTER.find((f) => f.id === filter);
  const sichtbar = useMemo(() => (aktiverFilter ? gesucht.filter(aktiverFilter.passt) : gesucht), [gesucht, aktiverFilter]);
  // Blau nur für die erste Zeile mit einem Signal über der Grenze
  const ersterUeber = sichtbar.find((c) => c.warn > 0)?.ownerId ?? null;

  const mitSignal = kunden.filter(hatSignal).length;
  const inStufe = kunden.filter((c) => c.stage >= 1).length;
  const satz = q.data
    ? `${mitSignal === 0 ? 'Kein Kunde mit Signal' : `${mitSignal} ${mitSignal === 1 ? 'Kunde mit Signal' : 'Kunden mit Signalen'}`}, ${inStufe} in einer Stufe. Stufe 1 läuft automatisch, ab Stufe 2 entscheidest du.`
    : 'Stufe 1 läuft automatisch, ab Stufe 2 entscheidest du.';
  const waehle = (f: Filter) => setFilter((alt) => (alt === f ? 'alle' : f));
  const filterAktiv = !!suche.trim() || filter !== 'alle';

  return (
    <div className="w-full space-y-6">
      <SeitenKopf titel="Zusammenarbeit" satz={satz} />

      <ZahlLeiste>
        {FILTER.map((f) => {
          const n = gesucht.filter(f.passt).length;
          return <ZahlKachel key={f.id} wert={q.data ? n : '–'} text={f.text} aktiv={filter === f.id} dran={f.id === 'signal' && n > 0} onClick={() => waehle(f.id)} />;
        })}
      </ZahlLeiste>

      <Abschnitt titel={aktiverFilter?.text ?? (all ? 'Alle Kunden' : 'Kunden mit Signal')} zahl={q.data ? sichtbar.length : undefined}>
        <Werkzeuge>
          <Suche wert={suche} setze={setSuche} platzhalter="Firma suchen" />
          <div className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
            <Switch id="zusammenarbeit-alle" checked={all} onCheckedChange={setAll} />
            <Label htmlFor="zusammenarbeit-alle">Alle Kunden zeigen</Label>
          </div>
        </Werkzeuge>

        {q.isError ? (
          <FehlerZeile text={errText(q.error, 'Die Kunden konnten nicht geladen werden.')} nochmal={() => q.refetch()} />
        ) : q.isLoading ? (
          <LadeZeilen />
        ) : sichtbar.length === 0 ? (
          <LeerZeile>
            {kunden.length > 0 && filterAktiv ? 'Kein Kunde passt zu Suche und Filter.'
              : all ? 'Noch keine Kunden mit Stellen.'
                : 'Kein Kunde mit Signal. Die Zusammenarbeit läuft überall normal.'}
          </LeerZeile>
        ) : (
          <>
            <Liste className="hidden md:block">
              {sichtbar.map((c) => <KundeZeile key={c.ownerId} c={c} haupt={c.ownerId === ersterUeber} />)}
            </Liste>
            <div className="space-y-2 md:hidden">
              {sichtbar.map((c) => <KundeKarte key={c.ownerId} c={c} haupt={c.ownerId === ersterUeber} />)}
            </div>
          </>
        )}
        <Fussnote>
          Signal heißt: Ein Wert liegt über der Grenze aus dem Rahmenvertrag (Rückmeldung auf Vorstellungen {RUECKMELDUNG_WERKTAGE} Werktage,
          Position einer Nachbesetzung {POSITION_TAGE} Tage, Zahlungsziel) oder ein Headhunter hat eine offene Meldung.
          Kunden in Stufe 1 oder 5 ohne neues Signal stehen nur unter „Alle Kunden zeigen“.
        </Fussnote>
      </Abschnitt>
    </div>
  );
}

function SignalZeilen({ c }: { c: CoopClient }) {
  // Über der Grenze zuerst, damit nichts Wichtiges hinter „weitere“ verschwindet
  const liste = [...c.signals].sort((a, b) => Number(b.level === 'warn') - Number(a.level === 'warn')).map(lies);
  if (!liste.length) return <p className="text-muted-foreground">Keine Signale.</p>;
  return (
    <ul className="space-y-1">
      {liste.slice(0, 3).map((g) => {
        const grenze = listenGrenze(g);
        return (
          <li key={g.s.key + g.s.text} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={g.ueber ? 'text-foreground' : 'text-muted-foreground'}>{g.text}</span>
            {grenze && <Etikett ton="rot">{grenze}</Etikett>}
          </li>
        );
      })}
      {liste.length > 3 && <li className="text-xs text-muted-foreground">und {liste.length - 3} weitere</li>}
    </ul>
  );
}

function OeffnenKnopf({ c, haupt, className }: { c: CoopClient; haupt: boolean; className?: string }) {
  return (
    <Button asChild size="sm" variant={haupt ? 'default' : 'outline'} className={cn('min-h-11 md:min-h-0', className)}>
      <Link to={`/admin/zusammenarbeit/${c.ownerId}`} aria-label={`${c.company} öffnen`}>Öffnen</Link>
    </Button>
  );
}

function KundeZeile({ c, haupt }: { c: CoopClient; haupt: boolean }) {
  const e = stufenEtikett(c.stage);
  return (
    <div className="flex items-start gap-4 p-3 text-sm">
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="min-w-0">
          <Link to={`/admin/zusammenarbeit/${c.ownerId}`} className={cn('font-semibold', linkKlasse)}>{c.company}</Link>
          <span className="text-muted-foreground"> · {stellen(c.jobs)} · </span>
          <Link to={`/admin/kunden/${c.ownerId}`} className={cn('text-muted-foreground hover:text-foreground', linkKlasse)}>Kundenakte ›</Link>
        </p>
        <SignalZeilen c={c} />
      </div>
      <div className="flex w-44 shrink-0 flex-col items-end gap-1 pt-0.5">
        <Etikett ton={e.ton}>{e.text}</Etikett>
        {c.stage > 0 && c.stageSince && <span className="text-xs tabular-nums text-muted-foreground">seit {dateShort(c.stageSince)}</span>}
      </div>
      <OeffnenKnopf c={c} haupt={haupt} />
    </div>
  );
}

function KundeKarte({ c, haupt }: { c: CoopClient; haupt: boolean }) {
  const e = stufenEtikett(c.stage);
  return (
    <div className="space-y-2 rounded-xl border bg-card p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/admin/zusammenarbeit/${c.ownerId}`} className={cn('flex min-h-11 min-w-0 items-center break-words font-semibold', linkKlasse)}>{c.company}</Link>
        <Etikett ton={e.ton}>{e.text}</Etikett>
      </div>
      <p className="flex flex-wrap items-center gap-x-1 tabular-nums text-muted-foreground">
        <span>{stellen(c.jobs)}{c.stage > 0 && c.stageSince ? ` · Stufe seit ${dateShort(c.stageSince)}` : ''} ·</span>
        <Link to={`/admin/kunden/${c.ownerId}`} className={cn('inline-flex min-h-11 items-center hover:text-foreground', linkKlasse)}>Kundenakte ›</Link>
      </p>
      <SignalZeilen c={c} />
      <OeffnenKnopf c={c} haupt={haupt} className="w-full" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Detail je Kunde
// ---------------------------------------------------------------------------

type Open = null | 'call' | 'hint' | 'pause' | 'resume' | 'end' | 'terminate';

const MONAT = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
/** Reihenfolge der Aktionen nach Stufe; „Fortsetzen“ erscheint nur, wenn eine Stelle ruht (wie bisher). */
const AKTIONEN: { a: Exclude<Open, null>; nr: number }[] = [
  { a: 'call', nr: 2 }, { a: 'hint', nr: 3 }, { a: 'pause', nr: 4 }, { a: 'resume', nr: 4 }, { a: 'end', nr: 5 }, { a: 'terminate', nr: 5 },
];
const wirkung = (desc: string) => desc.replace(/^Stufe \d\.\s*/, '');

function Detail({ ownerId }: { ownerId: string }) {
  const q = useQuery({ queryKey: ['admin-buchhaltung', 'zusammenarbeit', 'detail', ownerId], queryFn: () => buchhaltungApi.cooperationDetail(ownerId) });
  const [open, setOpen] = useState<Open>(null);
  const d = q.data;
  return (
    <div className="w-full space-y-6">
      <Link to="/admin/zusammenarbeit" className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground md:min-h-0"><ChevronLeft className="h-4 w-4" aria-hidden />Alle Kunden mit Signal</Link>
      {q.isLoading ? <LadeZeilen n={4} /> : q.isError || !d ? (
        <FehlerZeile text={errText(q.error, 'Die Zusammenarbeit konnte nicht geladen werden.')} nochmal={() => q.refetch()} />
      ) : (
        <>
          <DetailInhalt d={d} oeffne={setOpen} />
          <ActionDialog open={open} detail={d} onClose={() => setOpen(null)} />
        </>
      )}
    </div>
  );
}

function DetailInhalt({ d, oeffne }: { d: CoopDetail; oeffne: (a: Exclude<Open, null>) => void }) {
  const offen = d.jobs.some((j) => j.status === 'published' && !j.cooperationPaused);
  const ruht = d.jobs.some((j) => j.cooperationPaused);
  const verlauf = [...d.history].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const kopfSatz = [d.since ? `Kunde seit ${MONAT.format(new Date(d.since))}` : null, stellen(d.activeJobs), d.ownerName].filter(Boolean).join(' · ');
  return (
    <>
      <SeitenKopf
        titel={d.company}
        satz={<>{kopfSatz}{' · '}<Link to={`/admin/kunden/${d.ownerId}`} className="underline underline-offset-4 hover:text-foreground">Kundenakte</Link></>}
      />

      <Stufenleiste d={d} />
      <AlsNaechstes d={d} offen={offen} ruht={ruht} oeffne={oeffne} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Abschnitt titel="Signale" zahl={d.signals.length || undefined}>
          {d.signals.length === 0 ? <LeerZeile>Keine Signale.</LeerZeile> : (
            <Liste>
              {d.signals.map(lies).map((g) => {
                const grenze = aktenGrenze(g);
                return (
                  <div key={g.s.key + g.s.text} className={zeileKlasse}>
                    <p className="min-w-0 flex-1">{g.text}</p>
                    {grenze && <Etikett ton={grenze.ton}>{grenze.text}</Etikett>}
                    {g.s.link && <Link to={g.s.link} className={cn('inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground md:min-h-0', linkKlasse)}>Ansehen</Link>}
                  </div>
                );
              })}
            </Liste>
          )}
          <Fussnote>Rot nur bei Signalen, die gerade über der Grenze aus dem Rahmenvertrag liegen.</Fussnote>
        </Abschnitt>

        <Abschnitt titel="Verlauf" zahl={verlauf.length || undefined}>
          {verlauf.length === 0 ? <LeerZeile>Noch nichts.</LeerZeile> : (
            <Liste>
              {verlauf.map((h) => (
                <div key={h.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-medium">{h.label}</span>
                      {h.jobTitle && <span className="text-muted-foreground"> · {h.jobTitle}</span>}
                      {h.deadline && <span className="text-muted-foreground"> · Frist {dateShort(h.deadline)}</span>}
                    </p>
                    {h.note && <p className="whitespace-pre-line break-words text-xs text-muted-foreground">{h.kind === 'hint' ? h.note.split('\n')[0] : `„${h.note}“`}</p>}
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{dateShort(h.at)} · {h.by}</span>
                </div>
              ))}
            </Liste>
          )}
        </Abschnitt>
      </div>

      <Abschnitt titel="Alle Aktionen, nach Stufe geordnet">
        <Liste>
          {AKTIONEN.filter((x) => x.a !== 'resume' || ruht).map(({ a, nr }) => {
            const t = TITLES[a];
            const gesperrt = a === 'pause' && !offen;
            return (
              <div key={a} className={zeileKlasse}>
                <span className="w-5 shrink-0 tabular-nums text-muted-foreground">{nr}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.title}</p>
                  <p className="text-xs text-muted-foreground">{wirkung(t.desc)}{gesperrt ? ' Gerade ist keine Stelle offen.' : ''}</p>
                </div>
                <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" disabled={gesperrt} onClick={() => oeffne(a)}>{t.button}</Button>
              </div>
            );
          })}
        </Liste>
        <Fussnote>Jede Stufe ab 2 löst du per Klick aus. „Stelle ruhen lassen“ informiert die suchenden Headhunter. „Bearbeitung beenden“ beendet auch eine laufende Nachbesetzung.</Fussnote>
      </Abschnitt>
    </>
  );
}

function Stufenleiste({ d }: { d: CoopDetail }) {
  // Stufe 1 läuft von selbst; ohne Stufe ist das Gespräch (2) der nächste Schritt
  const naechste = d.stage >= 5 ? null : Math.max(d.stage, 1) + 1;
  return (
    <ol className="grid gap-2 sm:grid-cols-5" aria-label="Stufen der Zusammenarbeit">
      {STUFEN.map((s, i) => {
        const nr = i + 1;
        const aktuell = d.stage === nr;
        const istNaechste = nr === naechste;
        return (
          <li key={nr} aria-current={aktuell ? 'step' : undefined} className={cn('rounded-xl border bg-card p-3 text-sm', aktuell && 'border-foreground ring-1 ring-foreground')}>
            <span className="block text-xs tabular-nums text-muted-foreground">{nr}</span>
            <span className={cn('block font-medium', !aktuell && !istNaechste && 'text-muted-foreground')}>{s.name}</span>
            {s.zusatz && <span className="block text-xs text-muted-foreground">{s.zusatz}</span>}
            {aktuell && <span className="block text-xs font-medium">aktuell{d.stageSince ? ` · seit ${dateShort(d.stageSince)}` : ''}</span>}
            {istNaechste && <span className="block text-xs font-medium">als Nächstes</span>}
          </li>
        );
      })}
    </ol>
  );
}

function AlsNaechstes({ d, offen, ruht, oeffne }: { d: CoopDetail; offen: boolean; ruht: boolean; oeffne: (a: Exclude<Open, null>) => void }) {
  let satz: ReactNode;
  let knoepfe: ReactNode = null;
  if (d.stage >= 5) {
    satz = 'Bearbeitung beendet.';
  } else if (d.stage === 4) {
    satz = 'Fortsetzen oder Bearbeitung beenden.';
    knoepfe = (
      <>
        {ruht && <Button className="min-h-11 md:min-h-0" onClick={() => oeffne('resume')}>Fortsetzen</Button>}
        <Button variant={ruht ? 'outline' : 'default'} className="min-h-11 md:min-h-0" onClick={() => oeffne('end')}>Bearbeitung beenden</Button>
      </>
    );
  } else if (d.stage === 3) {
    // Frist des letzten Hinweises (Verlauf kommt neueste zuerst)
    const frist = d.history.find((h) => h.kind === 'hint' && h.deadline)?.deadline ?? null;
    satz = <>Stelle ruhen lassen, wenn die Frist ohne Antwort verstreicht.{frist && (frist < todayIso() ? ` Die Frist ist am ${dateShort(frist)} verstrichen.` : ` Frist: ${dateShort(frist)}.`)}{!offen && ' Gerade ist keine Stelle offen.'}</>;
    knoepfe = <Button className="min-h-11 md:min-h-0" disabled={!offen} onClick={() => oeffne('pause')}>Stelle ruhen lassen</Button>;
  } else if (d.stage === 2) {
    satz = 'Hinweis mit Frist senden. Er geht als Mail an den Kunden und bleibt als Nachweis im Verlauf.';
    knoepfe = <Button className="min-h-11 md:min-h-0" onClick={() => oeffne('hint')}>Hinweis schreiben</Button>;
  } else if (d.stage === 0 && !d.signals.some((s) => s.level === 'warn' || (s.key === 'reports' && /\(\d+ offen\)/.test(s.text)))) {
    // Nur über „Alle Kunden zeigen“ erreichbar: kein Signal über der Grenze, keine offene Meldung, keine Stufe
    satz = 'Keine Stufe, alles läuft normal. Ein Gespräch kannst du trotzdem notieren.';
    knoepfe = <Button variant="outline" className="min-h-11 md:min-h-0" onClick={() => oeffne('call')}>Gespräch notieren</Button>;
  } else {
    satz = `Mit ${d.ownerName ?? 'dem Kunden'} sprechen und notieren, was zugesagt wurde.`;
    knoepfe = <Button className="min-h-11 md:min-h-0" onClick={() => oeffne('call')}>Gespräch notieren</Button>;
  }
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4" aria-labelledby="als-naechstes">
      <div className="min-w-0 flex-1 space-y-1">
        <h2 id="als-naechstes" className="text-sm font-semibold">Als Nächstes</h2>
        <p className="text-sm">{satz}</p>
      </div>
      {knoepfe && <div className="flex flex-wrap gap-2">{knoepfe}</div>}
    </section>
  );
}

const TITLES: Record<Exclude<Open, null>, { title: string; desc: string; button: string }> = {
  call: { title: 'Gespräch notieren', desc: 'Stufe 2. Was wurde besprochen, was wurde zugesagt?', button: 'Notieren' },
  hint: { title: 'Hinweis mit Frist senden', desc: 'Stufe 3. Geht als Mail an den Kunden und bleibt als Nachweis im Verlauf. Sachlich und freundlich.', button: 'Hinweis senden' },
  pause: { title: 'Stelle ruhen lassen', desc: 'Stufe 4. Die Suche hält an, die suchenden Headhunter und der Kunde bekommen eine Mitteilung.', button: 'Ruhen lassen' },
  resume: { title: 'Stelle fortsetzen', desc: 'Die Suche läuft wieder, Headhunter und Kunde werden informiert.', button: 'Fortsetzen' },
  end: { title: 'Bearbeitung beenden', desc: 'Stufe 5. Die Stelle schließt; eine laufende Nachbesetzung endet mit. Kosten entstehen dem Kunden nicht (§ 4 Abs. 6).', button: 'Beenden' },
  terminate: { title: 'Vertrag kündigen', desc: 'Nur ein Vermerk mit Grund. Die App kündigt nicht selbst; die Kündigung geht in Textform an den Kunden.', button: 'Vermerken' },
};

function ActionDialog({ open, detail, onClose }: { open: Open; detail: CoopDetail; onClose: () => void }) {
  const refresh = useRefresh();
  const [note, setNote] = useState('');
  const [mail, setMail] = useState('');
  const [deadline, setDeadline] = useState('');
  const [email, setEmail] = useState('');
  const [jobs, setJobs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setNote('');
    setMail(detail.hint.text);
    setDeadline(detail.hint.deadline);
    setEmail(detail.ownerEmail ?? '');
    setJobs([]);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // Frist im Text mitziehen
  const changeDeadline = (v: string) => {
    if (deadline && v) setMail((m) => m.split(dateDe(deadline)).join(dateDe(v)));
    setDeadline(v);
  };
  if (!open) return null;
  const t = TITLES[open];
  const selectable = detail.jobs.filter((j) => (open === 'pause' ? j.status === 'published' && !j.cooperationPaused : open === 'resume' ? j.cooperationPaused : open === 'end'));
  const needsJobs = open === 'pause' || open === 'resume' || open === 'end';
  const needsNote = open === 'call' || open === 'end' || open === 'terminate';
  const action: CoopAction = open;
  const save = async () => {
    setBusy(true);
    try {
      const r = await buchhaltungApi.cooperationAction(detail.ownerId, action, { note: note.trim() || undefined, jobIds: needsJobs ? jobs : undefined, mailText: open === 'hint' ? mail : undefined, deadline: open === 'hint' ? deadline : undefined, email: open === 'hint' ? email.trim() : undefined });
      toast.success(r.hint ?? (open === 'hint' ? `Hinweis an ${r.sentTo} geschickt.` : 'Gespeichert.'));
      refresh();
      onClose();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const valid = (!needsJobs || jobs.length > 0) && (!needsNote || note.trim().length > 0) && (open !== 'hint' || (mail.trim().length >= 20 && deadline > todayIso() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())));
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="text-left">
          <DialogTitle>{t.title} · {detail.company}</DialogTitle>
          <DialogDescription>{t.desc}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          {needsJobs && (
            selectable.length === 0 ? <p className="text-muted-foreground">Keine passende Stelle.</p> : (
              <div className="space-y-1.5 rounded-lg border p-3">
                {selectable.map((j) => (
                  <label key={j.id} className="flex items-center gap-2">
                    <Checkbox checked={jobs.includes(j.id)} onCheckedChange={(v) => setJobs(v === true ? [...jobs, j.id] : jobs.filter((x) => x !== j.id))} />
                    <span>{j.title}{j.research ? ' · Nachbesetzung' : ''}{j.cooperationPaused ? ` · ruht seit ${dateShort(j.pausedAt)}` : ''}</span>
                  </label>
                ))}
              </div>
            )
          )}
          {open === 'hint' && (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block"><span className="text-muted-foreground">An</span><Input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-9" /></label>
                <label className="block"><span className="text-muted-foreground">Frist</span><Input type="date" min={todayIso()} value={deadline} onChange={(e) => changeDeadline(e.target.value)} className="mt-1 h-9" /></label>
              </div>
              <label className="block"><span className="text-muted-foreground">Text</span><Textarea value={mail} onChange={(e) => setMail(e.target.value)} rows={12} className="mt-1" /></label>
            </>
          )}
          {open !== 'hint' && (
            <label className="block">
              <span className="text-muted-foreground">{open === 'call' ? 'Was wurde besprochen?' : needsNote ? 'Grund (Pflicht)' : 'Notiz (optional)'}</span>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="mt-1" />
            </label>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
          <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button variant={open === 'end' ? 'destructive' : 'default'} disabled={busy || !valid} onClick={save}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}{t.button}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
