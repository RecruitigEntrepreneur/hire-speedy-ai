import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { JobApprovalDialog } from '@/components/admin/JobApprovalDialog';
import { AnzeigeNeuDialog } from '@/components/admin/AnzeigeNeuDialog';
import { useRueckfrage } from '@/components/admin/Rueckfrage';
import {
  Abschnitt, Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, SeitenKopf, Suche, Werkzeuge, ZahlKachel,
  tabelleKlasse, tdKlasse, thKlasse, type Ton,
} from '@/components/admin/seite/Seite';

/**
 * Admin › Kunden › Stellen (Umbau 12.12.2026): alle Stellen nach Zustand, mit Prüfung, Status und Anzeige.
 *
 * Laden: nur die Spalten der Liste. Vorstellungen und suchende Headhunter werden nur für die
 * geladenen Stellen gezählt (in Stücken), die volle Stelle erst beim Öffnen von Prüfung oder Anzeige.
 *
 * BEFUND (09.09.2026): Die Aufnahmeseite nannte "Stelle freigeben" als nächsten Schritt und verlinkte
 * auf diese Liste, ungefiltert. Mit `?job=<id>` steht der Prüfdialog offen, sobald die Liste geladen ist;
 * eine laufende Stelle bekommt keinen Prüfdialog, sondern ihre markierte Zeile (12.12.2026).
 */

const SPALTEN = 'id, title, company_name, location, status, paused_at, pause_reason, pause_until, cooperation_paused_at, organization_id, client_id, created_at, updated_at, approved_at, submitted_at, confidential_search';
type StelleRoh = Pick<Tables<'jobs'>, 'id' | 'title' | 'company_name' | 'location' | 'status' | 'paused_at' | 'pause_reason' | 'pause_until' | 'cooperation_paused_at' | 'organization_id' | 'client_id' | 'created_at' | 'updated_at' | 'approved_at' | 'submitted_at' | 'confidential_search'>;
interface Stelle extends StelleRoh { zustand: Zustand; vorgestellt: number; suchen: number }
type VolleStelle = Tables<'jobs'>;
type PruefStelle = ComponentProps<typeof JobApprovalDialog>['job'];

const REITER = ['pruefung', 'live', 'pausiert', 'ruht', 'entwurf', 'besetzt', 'geschlossen'] as const;
type Zustand = (typeof REITER)[number];
const REITER_NAME: Record<Zustand, string> = {
  pruefung: 'Zur Prüfung', live: 'Live', pausiert: 'Pausiert', ruht: 'Ruht', entwurf: 'Entwurf', besetzt: 'Besetzt', geschlossen: 'Geschlossen',
};
const LEER: Record<Zustand, string> = {
  pruefung: 'Keine Stelle wartet auf Prüfung.',
  live: 'Gerade ist keine Stelle live.',
  pausiert: 'Keine Stelle ist pausiert.',
  ruht: 'Keine Stelle ruht. Ruhen lässt Matchunt eine Stelle im Bereich Zusammenarbeit.',
  entwurf: 'Keine Entwürfe.',
  besetzt: 'Noch keine Stelle besetzt.',
  geschlossen: 'Keine geschlossene Stelle.',
};

const SEITE = 50;
const STUECK = 100;
const INAKTIV_TAGE = 14;
const TAG_MS = 86_400_000;

/** Ein Zustand wie in der Kundenakte (Migration Kundenakte): Pause schlägt „live“, egal woher sie kommt. */
function zustandVon(j: StelleRoh): Zustand {
  const s = j.status ?? 'draft';
  if (s === 'pending_approval' || s === 'pending_client_terms') return 'pruefung';
  if (s === 'filled') return 'besetzt';
  if (s === 'closed') return 'geschlossen';
  if (j.cooperation_paused_at) return 'ruht';
  if (s === 'paused' || (s === 'published' && j.paused_at)) return 'pausiert';
  if (s === 'published') return 'live';
  return 'entwurf';
}
/** Wer pausiert hat: Matchunt schreibt „Matchunt: …“ als Grund (Kundenakte), der Kunde pausiert über sein Cockpit. */
function pauseVon(j: StelleRoh): string | null {
  if (j.pause_reason?.startsWith('Matchunt:')) return 'von Matchunt';
  if (j.status === 'published' && j.paused_at) return 'vom Kunden';
  return null;
}
function etikettVon(j: Stelle): { text: string; ton: Ton } {
  switch (j.zustand) {
    case 'pruefung': return j.status === 'pending_client_terms' ? { text: 'Vertrag offen', ton: 'neutral' } : { text: 'wartet auf Prüfung', ton: 'dran' };
    case 'live': return { text: 'live', ton: 'neutral' };
    case 'pausiert': { const von = pauseVon(j); return { text: von ? `pausiert ${von}` : 'pausiert', ton: 'neutral' }; }
    case 'ruht': return { text: 'ruht · Zusammenarbeit', ton: 'neutral' };
    case 'entwurf': return { text: j.status === 'pending_client_approval' ? 'Freigabe beim Kunden' : 'Entwurf', ton: 'still' };
    case 'besetzt': return { text: 'besetzt', ton: 'still' };
    default: return { text: 'geschlossen', ton: 'still' };
  }
}

/** Kundenakte nimmt Firmen-ID oder Konto-ID (12.12.2026). */
const kundeVon = (j: StelleRoh) => j.organization_id ?? j.client_id ?? null;
const zuletzt = (j: StelleRoh) => j.updated_at || j.created_at;
const tageSeit = (iso: string | null | undefined) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / TAG_MS)) : null);
/** Dieselbe Regel wie die Warnung im Control Center: letzte Änderung 14 Tage oder länger her. */
const inaktiv = (j: Stelle) => j.zustand === 'live' && new Date(zuletzt(j)).getTime() <= Date.now() - INAKTIV_TAGE * TAG_MS;
const seit = (n: number | null) => (n == null ? '–' : n === 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`);
const TAG = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
const TAG_KURZ = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
const tag = (iso: string | null | undefined) => (iso ? TAG.format(new Date(iso)) : '–');
const tagKurz = (iso: string | null | undefined) => (iso ? TAG_KURZ.format(new Date(iso)) : '');

/** Datum der Spalte je Reiter: eingereicht, angelegt oder live seit. */
function datumVon(j: Stelle, reiter: Zustand): { wert: string; leise?: boolean; iso: string } {
  if (reiter === 'pruefung') { const iso = j.submitted_at ?? j.created_at; return { wert: tag(iso), iso }; }
  if (reiter === 'entwurf' || !j.approved_at) return { wert: reiter === 'entwurf' ? tag(j.created_at) : `angelegt ${tag(j.created_at)}`, leise: reiter !== 'entwurf', iso: j.created_at };
  return { wert: tag(j.approved_at), iso: j.approved_at };
}
const DATUM_KOPF: Record<Zustand, string> = {
  pruefung: 'Eingereicht am', entwurf: 'Angelegt', live: 'Live seit', pausiert: 'Live seit', ruht: 'Live seit', besetzt: 'Veröffentlicht am', geschlossen: 'Veröffentlicht am',
};
/** Dasselbe Datum als kurzer Text für die Karte am Handy. */
function datumText(j: Stelle, reiter: Zustand): string {
  if (reiter === 'pruefung') return `eingereicht ${tag(j.submitted_at ?? j.created_at)}`;
  if (reiter === 'entwurf' || !j.approved_at) return `angelegt ${tag(j.created_at)}`;
  return `${reiter === 'besetzt' || reiter === 'geschlossen' ? 'veröffentlicht' : 'live seit'} ${tag(j.approved_at)}`;
}

function stuecke<T>(liste: T[], n = STUECK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < liste.length; i += n) out.push(liste.slice(i, i + n));
  return out;
}
/** Holt alle Zeilen einer Abfrage, 1000 je Abruf (Grenze der Datenbank-Schnittstelle). */
async function alleZeilen<T>(abruf: (von: number, bis: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const alle: T[] = [];
  for (let von = 0; ; von += 1000) {
    const { data, error } = await abruf(von, von + 999);
    if (error) throw error;
    alle.push(...(data ?? []));
    if (!data || data.length < 1000) return alle;
  }
}

async function ladeStellen(): Promise<{ stellen: Stelle[]; suchenLesbar: boolean }> {
  const roh = await alleZeilen<StelleRoh>((von, bis) => supabase.from('jobs').select(SPALTEN).order('created_at', { ascending: false }).range(von, bis));
  const ids = roh.map((j) => j.id);

  // Vorstellungen nur für diese Stellen zählen, in Stücken
  const vorgestellt = new Map<string, number>();
  const subs = await Promise.all(stuecke(ids).map((teil) => alleZeilen<{ job_id: string }>((von, bis) => supabase.from('submissions').select('job_id').in('job_id', teil).range(von, bis))));
  for (const s of subs.flat()) vorgestellt.set(s.job_id, (vorgestellt.get(s.job_id) ?? 0) + 1);

  // Suchende Headhunter („Ich suche“, aktiv oder pausiert). Ob Matchunt die Suchen lesen darf, hängt an einer
  // Datenbank-Regel, die nicht überall eingerichtet ist: ohne lesbare Zeilen bleibt die Spalte aus, statt überall 0 zu zeigen.
  const suchen = new Map<string, Set<string>>();
  let suchenLesbar = false;
  try {
    const akt = await Promise.all(stuecke(ids).map((teil) => alleZeilen<{ job_id: string; recruiter_id: string }>((von, bis) =>
      supabase.from('recruiter_job_activations').select('job_id, recruiter_id').in('job_id', teil).in('status', ['active', 'paused']).range(von, bis))));
    for (const a of akt.flat()) { const set = suchen.get(a.job_id) ?? new Set<string>(); set.add(a.recruiter_id); suchen.set(a.job_id, set); }
    suchenLesbar = suchen.size > 0;
  } catch { suchenLesbar = false; }

  return {
    stellen: roh.map((j) => ({ ...j, zustand: zustandVon(j), vorgestellt: vorgestellt.get(j.id) ?? 0, suchen: suchen.get(j.id)?.size ?? 0 })),
    suchenLesbar,
  };
}

type Sortierung = 'standard' | 'stelle' | 'kunde' | 'datum' | 'suchen' | 'vorgestellt' | 'zuletzt';

export default function AdminJobs() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-stellen'], queryFn: ladeStellen, staleTime: 30_000 });
  const neuLaden = () => { q.refetch(); qc.invalidateQueries({ queryKey: ['zentrale-offen'] }); };

  const [reiter, setReiter] = useState<Zustand | null>(null);
  const [suche, setSuche] = useState('');
  const [kunde, setKunde] = useState('alle');
  const [ohneAktivitaet, setOhneAktivitaet] = useState(false);
  const [ohneHeadhunter, setOhneHeadhunter] = useState(false);
  const [sortierung, setSortierung] = useState<Sortierung>('standard');
  const [absteigend, setAbsteigend] = useState(false);
  const [anzahl, setAnzahl] = useState(SEITE);
  const [processing, setProcessing] = useState<string | null>(null);
  const [pruefJob, setPruefJob] = useState<VolleStelle | null>(null);
  const [pruefOffen, setPruefOffen] = useState(false);
  /** Live-Stelle, deren Anzeige & Ansprache neu erzeugt wird. */
  const [anzeigeJob, setAnzeigeJob] = useState<VolleStelle | null>(null);
  /** Stelle, zu der ein Link aus Akte oder Aufnahme gesprungen ist. */
  const [markiert, setMarkiert] = useState<string | null>(null);
  const frage = useRueckfrage();

  const stellen = useMemo(() => q.data?.stellen ?? [], [q.data]);
  const suchenLesbar = !!q.data?.suchenLesbar;
  const zahl = useMemo(() => {
    const z = Object.fromEntries(REITER.map((r) => [r, 0])) as Record<Zustand, number>;
    for (const j of stellen) z[j.zustand]++;
    return z;
  }, [stellen]);
  const anzahlInaktiv = useMemo(() => stellen.filter(inaktiv).length, [stellen]);
  // Ohne Wahl: die Prüfung, wenn etwas wartet, sonst Live
  const aktiv: Zustand = reiter ?? (zahl.pruefung > 0 ? 'pruefung' : 'live');

  const kunden = useMemo(() => {
    const m = new Map<string, string>();
    for (const j of stellen) { const id = kundeVon(j); if (id && !m.has(id)) m.set(id, j.company_name?.trim() || 'Ohne Firmenname'); }
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'de'));
  }, [stellen]);

  // Suche und Kunde gelten für alle Reiter (die Zahlen an den Reitern zeigen, wo Treffer liegen)
  const vorgefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return stellen.filter((j) => (!s || j.title.toLowerCase().includes(s) || (j.company_name ?? '').toLowerCase().includes(s)) && (kunde === 'alle' || kundeVon(j) === kunde));
  }, [stellen, suche, kunde]);
  const trefferJeReiter = useMemo(() => {
    const z = Object.fromEntries(REITER.map((r) => [r, 0])) as Record<Zustand, number>;
    for (const j of vorgefiltert) z[j.zustand]++;
    return z;
  }, [vorgefiltert]);
  const gefiltert = useMemo(() => {
    const liste = vorgefiltert.filter((j) => j.zustand === aktiv
      && (aktiv !== 'live' || !ohneAktivitaet || inaktiv(j))
      && (aktiv !== 'live' || !ohneHeadhunter || !suchenLesbar || j.suchen === 0));
    const wert = (j: Stelle): number | string => {
      switch (sortierung) {
        case 'stelle': return j.title.toLowerCase();
        case 'kunde': return (j.company_name ?? '').toLowerCase();
        case 'datum': return new Date(datumVon(j, aktiv).iso).getTime();
        case 'suchen': return j.suchen;
        case 'vorgestellt': return j.vorgestellt;
        case 'zuletzt': return new Date(zuletzt(j)).getTime();
        // Prüfung: wer am längsten wartet, steht oben; sonst die neueste zuerst
        default: return aktiv === 'pruefung' ? new Date(j.submitted_at ?? j.created_at).getTime() : -new Date(j.created_at).getTime();
      }
    };
    return [...liste].sort((a, b) => {
      const x = wert(a), y = wert(b);
      const v = typeof x === 'string' ? x.localeCompare(String(y), 'de') : x - (y as number);
      return absteigend ? -v : v;
    });
  }, [vorgefiltert, aktiv, ohneAktivitaet, ohneHeadhunter, suchenLesbar, sortierung, absteigend]);

  // Eine markierte Stelle bleibt sichtbar, auch wenn sie hinter „Mehr laden“ läge
  const markiertIndex = markiert ? gefiltert.findIndex((j) => j.id === markiert) : -1;
  const sichtbar = gefiltert.slice(0, Math.max(anzahl, markiertIndex + 1));
  const rest = gefiltert.length - sichtbar.length;

  const waehle = (r: Zustand) => { setReiter(r); setAnzahl(SEITE); setOhneAktivitaet(false); setOhneHeadhunter(false); setSortierung('standard'); setAbsteigend(false); };
  const neuFiltern = <T,>(setze: (v: T) => void) => (v: T) => { setze(v); setAnzahl(SEITE); };
  const sortiere = (s: Sortierung) => {
    if (s === sortierung) setAbsteigend((a) => !a);
    else { setSortierung(s); setAbsteigend(s === 'suchen' || s === 'vorgestellt' || s === 'datum'); }
  };

  const ladeVoll = async (id: string): Promise<VolleStelle | null> => {
    setProcessing(id);
    const { data, error } = await supabase.from('jobs').select('*').eq('id', id).maybeSingle();
    setProcessing(null);
    if (error || !data) { toast.error('Die Stelle konnte nicht geladen werden.'); return null; }
    return data;
  };
  const oeffnePruefung = async (id: string) => {
    const voll = await ladeVoll(id);
    if (voll) { setPruefJob(voll); setPruefOffen(true); }
  };
  const oeffneAnzeige = async (id: string) => {
    const voll = await ladeVoll(id);
    if (voll) setAnzeigeJob(voll);
  };

  // ?job=<id> aus Aufnahme oder Akte: wartende Stelle → Prüfdialog, jede andere → ihre Zeile markiert
  const [suchParams, setSuchParams] = useSearchParams();
  const gesuchteJobId = suchParams.get('job');
  useEffect(() => {
    if (!gesuchteJobId || !q.data) return;
    const treffer = q.data.stellen.find((j) => j.id === gesuchteJobId);
    if (treffer?.zustand === 'pruefung') {
      setReiter('pruefung');
      oeffnePruefung(treffer.id);
    } else if (treffer) {
      setReiter(treffer.zustand);
      setSuche(''); setKunde('alle'); setOhneAktivitaet(false); setOhneHeadhunter(false); setAnzahl(SEITE);
      setMarkiert(treffer.id);
    } else {
      toast.error('Diese Stelle steht nicht in der Liste.');
    }
    // Den Parameter wieder entfernen: sonst springt der Dialog nach dem Schließen bei jedem Neuladen erneut auf.
    const n = new URLSearchParams(suchParams);
    n.delete('job');
    setSuchParams(n, { replace: true });
  }, [gesuchteJobId, q.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Markierte Zeile in den Blick holen (Tabelle oder Karte, je nachdem, was sichtbar ist)
  useEffect(() => {
    if (!markiert) return;
    const t = window.setTimeout(() => {
      const el = [...document.querySelectorAll<HTMLElement>(`[data-stelle="${markiert}"]`)].find((e) => e.offsetParent !== null);
      el?.scrollIntoView({ block: 'center' });
    }, 50);
    return () => window.clearTimeout(t);
  }, [markiert, aktiv]);

  const STATUS_FRAGE: Record<string, { titel: string; text: string; knopf: string }> = {
    draft: { titel: 'Zurück in den Entwurf?', text: 'ist dann für Headhunter nicht mehr sichtbar.', knopf: 'In den Entwurf' },
    paused: { titel: 'Stelle pausieren?', text: 'wird pausiert. Headhunter sehen sie nicht mehr als offene Stelle.', knopf: 'Pausieren' },
    closed: { titel: 'Stelle schließen?', text: 'wird geschlossen. Danach kann niemand mehr Kandidaten einreichen.', knopf: 'Schließen' },
  };
  const aendereStatus = async (id: string, neu: string) => {
    setProcessing(id);
    const { error } = await supabase.from('jobs').update({ status: neu }).eq('id', id);
    setProcessing(null);
    if (error) toast.error('Fehler beim Aktualisieren');
    else { toast.success('Status aktualisiert'); neuLaden(); }
  };
  const frageStatus = (j: Stelle, neu: string) => {
    const f = STATUS_FRAGE[neu];
    if (!f) { aendereStatus(j.id, neu); return; }
    frage.stelle({ titel: f.titel, text: `„${j.title}“ bei ${j.company_name} ${f.text}`, knopf: f.knopf, los: () => aendereStatus(j.id, neu) });
  };
  const schalteVertraulich = async (j: Stelle) => {
    setProcessing(j.id);
    const { error } = await supabase.from('jobs').update({ confidential_search: !j.confidential_search }).eq('id', j.id);
    setProcessing(null);
    if (error) toast.error('Fehler beim Aktualisieren');
    else {
      toast.success(j.confidential_search ? 'Vertrauliche Suche aufgehoben' : 'Vertrauliche Suche: nur Gold Partner sehen die Stelle');
      neuLaden();
    }
  };

  const satz = q.data
    ? [
      `${zahl.live} live`,
      zahl.pruefung === 0 ? 'keine wartet auf Prüfung' : `${zahl.pruefung} ${zahl.pruefung === 1 ? 'wartet' : 'warten'} auf Prüfung`,
      anzahlInaktiv > 0 ? `${anzahlInaktiv} ohne Aktivität seit ${INAKTIV_TAGE} Tagen` : null,
    ].filter(Boolean).join(', ') + '.'
    : 'Freigaben und alle Stellen der Kunden.';

  const aktionen: AktionenProps['aktionen'] = { processing, pruefen: oeffnePruefung, frageStatus, anzeige: oeffneAnzeige, vertraulich: schalteVertraulich };
  const zeigeZahlen = aktiv !== 'pruefung' && aktiv !== 'entwurf';
  const filterAktiv = !!suche.trim() || kunde !== 'alle' || ohneAktivitaet || ohneHeadhunter;

  const kopf = (s: Sortierung, text: string, rechts = false) => (
    <th className={cn(thKlasse, rechts && 'text-right')} aria-sort={sortierung === s ? (absteigend ? 'descending' : 'ascending') : 'none'}>
      <button type="button" onClick={() => sortiere(s)} className={cn('inline-flex items-center gap-1 hover:text-foreground', rechts && 'flex-row-reverse', sortierung === s && 'text-foreground')}>
        {text}{sortierung === s && (absteigend ? <ArrowDown className="h-3 w-3" aria-hidden /> : <ArrowUp className="h-3 w-3" aria-hidden />)}
      </button>
    </th>
  );

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <SeitenKopf titel="Stellen" satz={satz} />

        {/* Reiter nach Zustand; die Zahl zeigt die Treffer zu Suche und Kunde */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-7" role="group" aria-label="Zustand der Stellen">
          {REITER.map((r) => (
            <ZahlKachel key={r} wert={q.data ? trefferJeReiter[r] : '–'} text={REITER_NAME[r]} aktiv={aktiv === r} dran={r === 'pruefung' && zahl.pruefung > 0} onClick={() => waehle(r)} />
          ))}
        </div>

        <Abschnitt titel={REITER_NAME[aktiv]} zahl={q.data ? gefiltert.length : undefined}>
          <Werkzeuge>
            <Suche wert={suche} setze={neuFiltern(setSuche)} platzhalter="Stelle oder Firma suchen" />
            <Select value={kunde} onValueChange={neuFiltern(setKunde)}>
              <SelectTrigger className="h-10 w-full text-base sm:w-56 md:text-sm" aria-label="Kunde"><SelectValue placeholder="Alle Kunden" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="alle">Alle Kunden</SelectItem>
                {kunden.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            {aktiv === 'live' && (
              <div className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
                <Switch id="stellen-inaktiv" checked={ohneAktivitaet} onCheckedChange={neuFiltern(setOhneAktivitaet)} />
                <Label htmlFor="stellen-inaktiv">Ohne Aktivität seit {INAKTIV_TAGE} Tagen <span className="tabular-nums text-muted-foreground">{anzahlInaktiv}</span></Label>
              </div>
            )}
            {aktiv === 'live' && suchenLesbar && (
              <div className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
                <Switch id="stellen-ohne-hh" checked={ohneHeadhunter} onCheckedChange={neuFiltern(setOhneHeadhunter)} />
                <Label htmlFor="stellen-ohne-hh">Ohne Headhunter</Label>
              </div>
            )}
          </Werkzeuge>

          {q.isError ? (
            <FehlerZeile text="Die Stellen konnten nicht geladen werden." nochmal={() => q.refetch()} />
          ) : q.isLoading ? (
            <LadeZeilen />
          ) : gefiltert.length === 0 ? (
            <LeerZeile>{filterAktiv ? 'Keine Stelle passt zu Suche und Filter.' : LEER[aktiv]}</LeerZeile>
          ) : (
            <>
              <div className={tabelleKlasse}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      {kopf('stelle', 'Stelle')}
                      {kopf('kunde', 'Kunde')}
                      {kopf('datum', DATUM_KOPF[aktiv])}
                      {zeigeZahlen && suchenLesbar && kopf('suchen', 'Suchen', true)}
                      {zeigeZahlen && kopf('vorgestellt', 'Vorgestellt', true)}
                      {aktiv !== 'pruefung' && kopf('zuletzt', 'Letzte Aktivität')}
                      <th className={thKlasse}>Status</th>
                      <th className={cn(thKlasse, 'text-right')}><span className="sr-only">Aktionen</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sichtbar.map((j) => {
                      const d = datumVon(j, aktiv);
                      const e = etikettVon(j);
                      return (
                        <tr key={j.id} data-stelle={j.id} className={cn('border-b last:border-0', markiert === j.id && 'bg-muted/60')}>
                          <td className={cn(tdKlasse, 'max-w-[18rem]')}><StelleKopf j={j} /></td>
                          <td className={cn(tdKlasse, 'max-w-[12rem]')}><KundeLink j={j} className="block truncate" /></td>
                          <td className={cn(tdKlasse, 'whitespace-nowrap tabular-nums', d.leise && 'text-muted-foreground')}>{d.wert}</td>
                          {zeigeZahlen && suchenLesbar && <td className={cn(tdKlasse, 'text-right tabular-nums')}>{j.suchen || <span className="text-muted-foreground">0</span>}</td>}
                          {zeigeZahlen && <td className={cn(tdKlasse, 'text-right tabular-nums')}>{j.vorgestellt || <span className="text-muted-foreground">0</span>}</td>}
                          {aktiv !== 'pruefung' && <td className={cn(tdKlasse, 'whitespace-nowrap tabular-nums')}><Zuletzt j={j} /></td>}
                          <td className={tdKlasse}><Etikett ton={e.ton}>{e.text}</Etikett></td>
                          <td className={cn(tdKlasse, 'text-right')}><Aktionen j={j} aktionen={aktionen} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2 md:hidden">
                {sichtbar.map((j) => {
                  const e = etikettVon(j);
                  const zahlen = [
                    datumText(j, aktiv),
                    zeigeZahlen && suchenLesbar ? `${j.suchen} ${j.suchen === 1 ? 'sucht' : 'suchen'}` : null,
                    zeigeZahlen ? `${j.vorgestellt} vorgestellt` : null,
                    aktiv !== 'pruefung' ? `zuletzt ${seit(tageSeit(zuletzt(j)))}` : null,
                  ].filter(Boolean).join(' · ');
                  return (
                    <div key={j.id} data-stelle={j.id} className={cn('space-y-1.5 rounded-xl border bg-card p-3 text-sm', markiert === j.id && 'border-foreground ring-1 ring-foreground')}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0"><StelleKopf j={j} umbrechen /></div>
                        <Etikett ton={e.ton}>{e.text}</Etikett>
                      </div>
                      <p className="text-xs tabular-nums text-muted-foreground">{zahlen}</p>
                      <div className="flex items-center justify-between gap-2">
                        <KundeLink j={j} className="flex min-h-11 min-w-0 items-center truncate" />
                        <Aktionen j={j} aktionen={aktionen} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {rest > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="outline" className="min-h-11 w-full sm:w-auto md:min-h-0" onClick={() => setAnzahl((a) => a + SEITE)}>Mehr laden</Button>
                  <span className="text-xs tabular-nums text-muted-foreground">{sichtbar.length} von {gefiltert.length}</span>
                </div>
              )}
            </>
          )}
          <Fussnote>
            Live heißt veröffentlicht und weder vom Kunden noch von Matchunt pausiert. „Ruht“ setzt Matchunt im Bereich Zusammenarbeit.
            Letzte Aktivität ist die letzte Änderung an der Stelle; ab {INAKTIV_TAGE} Tagen ist sie umrandet, wie die Warnung im Control Center.
            {suchenLesbar ? ' „Suchen“ zählt Headhunter, die „Ich suche“ gedrückt haben (aktiv oder pausiert).' : ''}
            {' '}Veröffentlicht wird nur über „Prüfen“, damit Honorar, Anzeige und die Nachricht an den Kunden stimmen.
          </Fussnote>
        </Abschnitt>
      </div>

      <AnzeigeNeuDialog job={anzeigeJob} onClose={() => setAnzeigeJob(null)} onUebernommen={neuLaden} />
      {frage.dialog}
      <JobApprovalDialog job={pruefJob as PruefStelle} open={pruefOffen} onOpenChange={setPruefOffen} onApproved={neuLaden} />
    </DashboardLayout>
  );
}

function StelleKopf({ j, umbrechen }: { j: Stelle; umbrechen?: boolean }) {
  const pauseGrund = j.zustand === 'pausiert' || j.zustand === 'ruht' ? j.pause_reason?.replace(/^Matchunt:\s*/, '') : null;
  const unter = [
    j.location,
    j.zustand === 'pausiert' && j.pause_until ? `bis ${tagKurz(j.pause_until)}` : null,
    j.zustand === 'ruht' && j.cooperation_paused_at ? `ruht seit ${tagKurz(j.cooperation_paused_at)}` : null,
    pauseGrund ? `Grund: ${pauseGrund}` : null,
  ].filter(Boolean).join(' · ');
  return (
    <>
      <div className="flex min-w-0 items-center gap-2">
        <span className={cn('font-medium', umbrechen ? 'break-words' : 'truncate')}>{j.title}</span>
        {j.confidential_search && <Etikett ton="still">vertraulich</Etikett>}
      </div>
      {unter && <p className={cn('text-xs text-muted-foreground', !umbrechen && 'truncate')}>{unter}</p>}
    </>
  );
}

function KundeLink({ j, className }: { j: Stelle; className?: string }) {
  const id = kundeVon(j);
  const name = j.company_name?.trim() || 'Ohne Firmenname';
  return id
    ? <Link to={`/admin/kunden/${id}`} className={cn('underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}>{name}</Link>
    : <span className={className}>{name}</span>;
}

function Zuletzt({ j }: { j: Stelle }) {
  const text = seit(tageSeit(zuletzt(j)));
  return inaktiv(j) ? <Etikett ton="dran">{text}</Etikett> : <span className="text-muted-foreground">{text}</span>;
}

interface AktionenProps {
  j: Stelle;
  aktionen: {
    processing: string | null;
    pruefen: (id: string) => void;
    frageStatus: (j: Stelle, neu: string) => void;
    anzeige: (id: string) => void;
    vertraulich: (j: Stelle) => void;
  };
}
function Aktionen({ j, aktionen: a }: AktionenProps) {
  const beschaeftigt = a.processing === j.id;
  if (j.zustand === 'pruefung') {
    return <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" disabled={beschaeftigt} onClick={() => a.pruefen(j.id)}>Prüfen</Button>;
  }
  const live = j.status === 'published';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 md:h-8 md:w-8" disabled={beschaeftigt} aria-label={`Aktionen für ${j.title}`}>
          <MoreHorizontal className="h-4 w-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Status ändern</DropdownMenuLabel>
        {/* „Veröffentlichen“ steht hier bewusst nicht: der Weg umging die Prüfung und ließ Honorar, approved_by,
            formatted_content und die Nachricht an den Kunden leer. Veröffentlicht wird über „Prüfen“. */}
        {j.status !== 'draft' && <DropdownMenuItem onSelect={() => a.frageStatus(j, 'draft')}>In den Entwurf</DropdownMenuItem>}
        {j.status !== 'paused' && <DropdownMenuItem onSelect={() => a.frageStatus(j, 'paused')}>Pausieren</DropdownMenuItem>}
        {j.status !== 'closed' && <DropdownMenuItem onSelect={() => a.frageStatus(j, 'closed')}>Schließen</DropdownMenuItem>}
        {live && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => a.anzeige(j.id)}>Anzeige neu erzeugen</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => a.vertraulich(j)}>
              {j.confidential_search ? 'Vertraulich aufheben' : 'Vertraulich: nur Gold Partner'}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
