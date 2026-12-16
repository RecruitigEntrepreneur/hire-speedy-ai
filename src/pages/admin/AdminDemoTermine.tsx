import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Loader2, Mail, MoreHorizontal, Phone, Video, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { functionError } from '@/lib/functionError';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CalendarConnectCard, KalenderKachelnBald } from '@/components/interview/calendar/CalendarConnectCard';
import { InterviewHoursEditor } from '@/components/interview/calendar/InterviewHoursEditor';
import { useCalendarStatus } from '@/components/interview/calendar/useCalendarStatus';
import { normalizeRules, type InterviewHoursRules } from '@/lib/interviewScheduling';
import { useAuth } from '@/lib/auth';
import {
  Abschnitt, Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, Liste, SeitenKopf, ZahlKachel, ZahlLeiste, zeileKlasse,
} from '@/components/admin/seite/Seite';
import { DEMO_DAUERN, DEMO_STANDARD } from '../../../supabase/functions/_shared/demo-termin';

/**
 * Admin › Demo-Termine (30.11.2026, Marko: Fassung A „eine Seite, drei Karten“; neu gebaut 13.12.2026, Fassung „Neu“).
 * Firmen buchen auf der Website (Sektion „Sehen Sie Matchunt mit Ihrer Stelle.“, /w/de#demo) eine Demo.
 * Oben ein Satz zur nächsten Demo und die Zahlenleiste (Kommend, Diese Woche, Vergangen 30 Tage, Abgesagt).
 * Links die Termine mit Reitern Kommend / Vergangen / Abgesagt, rechts Kalender und buchbare Zeiten (am Handy darunter).
 * Gastgeber ist der Admin, der zuletzt gespeichert hat: In seinem Kalender entstehen die Termine.
 * Zeile: Datums-Kästchen, Firma, Uhrzeit, Name und Stelle; Beitreten, „Aufnahme-Link schicken“ (öffnet
 * /admin/intake-links mit Vorbelegung) und Menü mit E-Mail, Anrufen und „Demo absagen“. Klick öffnet das Seitenfenster.
 * Absagen (30.11.2026, Variante A): Fenster mit „Firma per E-Mail informieren“ und optionaler Nachricht.
 * Beim Öffnen gleicht die Seite mit dem Kalender ab: dort gelöschte Demos gelten als abgesagt.
 */
const RUECKSPRUNG = '/admin/demo-termine';
/** Demo-Sektion der Website (dieselbe Adresse nennt die Absage-Mail, siehe Startseite.tsx und demo-termin). */
const BUCHUNGSSEITE = '/w/de#demo';
/** Demos von Headhuntern (Seite /headhunter) tragen diesen Firmennamen; für sie gibt es keinen Aufnahme-Link. */
const HH_FIRMA = 'Headhunter';
const VORLAUF = [
  { value: 4, label: '4 Std vorher' },
  { value: 12, label: '12 Std vorher' },
  { value: 24, label: '1 Tag vorher' },
  { value: 48, label: '2 Tage vorher' },
];
const TAGE = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

type Reiter = 'kommend' | 'vergangen' | 'abgesagt';
const REITER: { wert: Reiter; name: string }[] = [
  { wert: 'kommend', name: 'Kommend' },
  { wert: 'vergangen', name: 'Vergangen' },
  { wert: 'abgesagt', name: 'Abgesagt' },
];
const LEER_REITER: Record<Reiter, string> = {
  kommend: 'Keine Demo geplant.',
  vergangen: 'Noch keine vergangene Demo.',
  abgesagt: 'Keine abgesagte Demo.',
};

interface Einstellung { host_user_id: string | null; active: boolean; rules: unknown; duration_minutes: number }
interface Buchung {
  id: string; starts_at: string; ends_at: string; status: string; name: string; company: string;
  email: string; phone: string | null; job_title: string | null; join_url: string | null; calendar_provider: string | null;
  lang: string | null; created_at: string;
}

const SPRACHE: Record<string, string> = { de: 'Deutsch', en: 'Englisch', sv: 'Schwedisch', nb: 'Norwegisch' };
const berlin = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', ...o });
const fWoTag = berlin({ weekday: 'short' });
const fTag = berlin({ day: 'numeric' });
const fMonat = berlin({ month: 'short' });
const fLang = berlin({ weekday: 'long', day: 'numeric', month: 'long' });
const fGebucht = berlin({ day: 'numeric', month: 'long', year: 'numeric' });
const fUhr = berlin({ hour: '2-digit', minute: '2-digit' });
/** Kalendertag in Berlin als „2026-12-13“, zum Vergleichen. */
const fIsoTag = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
const fIsoWoTag = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', weekday: 'short' });
const ohnePunkt = (t: string) => t.replace(/\./g, '');
const uhrzeit = (iso: string) => fUhr.format(new Date(iso));
const spanne = (b: Buchung) => `${uhrzeit(b.starts_at)}–${uhrzeit(b.ends_at)}`;
const termin = (iso: string) => `${ohnePunkt(fWoTag.format(new Date(iso)))} ${fTag.format(new Date(iso))} ${ohnePunkt(fMonat.format(new Date(iso)))} · ${uhrzeit(iso)}`;

/** Letzter Tag dieser Woche (Sonntag) in Berlin als „2026-12-13“. */
function sonntag(jetzt: number): string {
  const heute = fIsoTag.format(new Date(jetzt));
  const wochentag = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(fIsoWoTag.format(new Date(jetzt))) + 1;
  const d = new Date(`${heute}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (7 - wochentag));
  return d.toISOString().slice(0, 10);
}

/** Nur „Teams“ sagen, wenn der Link wirklich zu Teams führt; bei Google ist es Meet. */
const istTeams = (b: Buchung) => {
  try { return /(^|\.)teams\.(microsoft|live)\.com$/i.test(new URL(b.join_url ?? '').hostname); } catch { return false; }
};
const beitreten = (b: Buchung) => (istTeams(b) ? 'Teams beitreten' : 'Termin beitreten');
const telefon = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;

/** Aufnahme-Link mit Vorbelegung (Firma, Ansprechpartner, E-Mail, Stelle), siehe AdminIntakeLinks. */
function aufnahmeLink(b: Buchung): string | null {
  if (b.company === HH_FIRMA) return null;
  const p = new URLSearchParams({ neu: '1', firma: b.company, kontakt: b.name, email: b.email });
  if (b.job_title) p.set('position', b.job_title);
  return `/admin/intake-links?${p.toString()}`;
}

/** Kästchen mit Wochentag, Tag und Monat links in der Zeile. */
function DatumsKaestchen({ iso }: { iso: string }) {
  const d = new Date(iso);
  return (
    <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border bg-background py-1 leading-tight">
      <span className="text-[10px] text-muted-foreground">{ohnePunkt(fWoTag.format(d))}</span>
      <span className="text-base font-semibold tabular-nums">{fTag.format(d).replace('.', '')}</span>
      <span className="text-[10px] text-muted-foreground">{ohnePunkt(fMonat.format(d))}</span>
    </div>
  );
}

/** Seitenfenster rechts: alles zu einer Demo, mit Beitreten, E-Mail, Anruf, Aufnahme-Link und „Demo absagen“. */
function DemoFenster({ buchung, jetzt, zu, absagen }: { buchung: Buchung | null; jetzt: number; zu: () => void; absagen: ((b: Buchung) => void) | null }) {
  const b = buchung;
  const zeile = (k: string, v: ReactNode) => (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="min-w-0 break-words">{v}</dd>
    </div>
  );
  const abgesagt = b?.status === 'cancelled';
  const kommt = !!b && !abgesagt && Date.parse(b.ends_at) > jetzt;
  const link = b ? aufnahmeLink(b) : null;
  return (
    <Sheet open={!!b} onOpenChange={(o) => { if (!o) zu(); }}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        {b && (
          <div className="flex min-h-full flex-col">
            <SheetHeader className="space-y-1 text-left">
              <p className="text-xs text-muted-foreground">Demo</p>
              <SheetTitle className="text-xl">{b.company}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                <span>{fLang.format(new Date(b.starts_at))} · {spanne(b)} Uhr</span>
                {abgesagt && <Etikett ton="still">abgesagt</Etikett>}
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4 flex flex-wrap gap-2">
              {kommt && b.join_url && (
                <Button asChild size="sm" className="min-h-11 md:min-h-0"><a href={b.join_url} target="_blank" rel="noreferrer"><Video className="h-4 w-4" />{beitreten(b)}</a></Button>
              )}
              <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><a href={`mailto:${b.email}`}><Mail className="h-4 w-4" />E-Mail</a></Button>
              {b.phone && (
                <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><a href={telefon(b.phone)}><Phone className="h-4 w-4" />Anrufen</a></Button>
              )}
            </div>
            <dl className="mt-5 divide-y rounded-xl border bg-card px-3">
              {zeile('Kontakt', b.name)}
              {zeile(b.company === HH_FIRMA ? 'Fachgebiet' : 'Stelle', b.job_title ?? '–')}
              {zeile('E-Mail', <a className="text-primary hover:underline" href={`mailto:${b.email}`}>{b.email}</a>)}
              {zeile('Telefon', b.phone ? <a className="hover:underline" href={telefon(b.phone)}>{b.phone}</a> : '–')}
              {zeile('Sprache', SPRACHE[b.lang ?? ''] ?? 'Deutsch')}
              {zeile('Gebucht am', `${fGebucht.format(new Date(b.created_at))}, ${uhrzeit(b.created_at)} Uhr`)}
            </dl>
            {link && !abgesagt && (
              <div className="mt-5 space-y-2 rounded-xl border bg-card p-3">
                <p className="text-sm font-medium">Nach der Demo</p>
                <p className="text-xs text-muted-foreground">Firma, Kontakt und E-Mail stehen im neuen Aufnahme-Link schon drin.</p>
                <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><Link to={link}>Aufnahme-Link schicken</Link></Button>
              </div>
            )}
            {absagen && kommt && (
              <div className="mt-auto pt-6">
                <div className="border-t pt-4">
                  <Button variant="ghost" size="sm" className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground hover:underline" onClick={() => absagen(b)}>
                    Demo absagen …
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

const KALENDER: Record<string, string> = { microsoft: 'Outlook', google: 'Google Kalender' };

/** Fenster „Demo absagen?“: Termin raus aus dem Kalender, auf Wunsch Absage-Mail an die Firma. */
function AbsagenFenster({ buchung, zu, fertig }: { buchung: Buchung | null; zu: () => void; fertig: () => void }) {
  const [informieren, setInformieren] = useState(true);
  const [nachricht, setNachricht] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  useEffect(() => { if (buchung) { setInformieren(true); setNachricht(''); } }, [buchung]);
  // „Outlook“ bzw. „Google Kalender“, sonst allgemein „Kalender“
  const kalender = KALENDER[buchung?.calendar_provider ?? ''] ?? 'Kalender';

  const absagen = async () => {
    if (!buchung) return;
    setLaeuft(true);
    const { data, error } = await supabase.functions.invoke('demo-termin', {
      body: { action: 'absagen', id: buchung.id, benachrichtigen: informieren, nachricht: informieren ? nachricht : '' },
    });
    setLaeuft(false);
    const fehler = data?.ok ? null : await functionError(error, data, 'demo-termin');
    if (fehler) { toast.error(fehler); return; }
    if (!data.kalender) toast.warning(`Demo abgesagt. Bitte den Termin in deinem ${kalender} selbst löschen.`);
    else if (informieren && !data.mail) toast.warning('Demo abgesagt, aber die Mail an die Firma ging nicht raus.');
    else toast.success(informieren ? 'Demo abgesagt, Firma informiert' : 'Demo abgesagt');
    fertig();
  };

  return (
    <Dialog open={!!buchung} onOpenChange={(o) => { if (!o && !laeuft) zu(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Demo absagen?</DialogTitle>
          <DialogDescription>{buchung ? `${buchung.company} · ${buchung.name} · ${termin(buchung.starts_at)}` : ''}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={informieren} onCheckedChange={(v) => setInformieren(v === true)} />
            Firma per E-Mail informieren
          </label>
          {informieren && (
            <Textarea value={nachricht} onChange={(e) => setNachricht(e.target.value)} maxLength={1000} rows={3}
              placeholder="Nachricht an die Firma (optional)" aria-label="Nachricht an die Firma (optional)" />
          )}
          <p className="text-xs text-muted-foreground">
            Der Termin wird aus deinem {kalender} entfernt, die Zeit ist auf der Website wieder frei.
          </p>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" disabled={laeuft} onClick={zu}>Zurück</Button>
          <Button disabled={laeuft} onClick={absagen}>{laeuft && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Absagen</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Neue Tabellen (Migration 20261130200000) stehen noch nicht in den erzeugten Typen.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tabelle = (name: string): any => supabase.from(name as never);

/** Fehler, der bedeutet: Die Tabelle gibt es in dieser Datenbank (noch) nicht. */
const tabelleFehlt = (e: unknown) => {
  const f = (e ?? {}) as { code?: string; message?: string };
  return f.code === '42P01' || f.code === 'PGRST205' || /does not exist|could not find the table/i.test(f.message ?? '');
};

const stunde = (hhmm: string) => (hhmm.endsWith(':00') ? String(Number(hhmm.slice(0, 2))) : hhmm.replace(/^0/, ''));

/** „Mo–Fr 9–12 und 14–17 Uhr“; abweichende Tage einzeln. */
function zeitenKurz(r: InterviewHoursRules): string {
  const teile: string[] = [];
  let i = 1;
  while (i <= 7) {
    const fenster = (r.weekly[String(i) as keyof typeof r.weekly] ?? []).map(([a, b]) => `${stunde(a)}–${stunde(b)}`).join(' und ');
    let j = i;
    while (j < 7 && fenster && (r.weekly[String(j + 1) as keyof typeof r.weekly] ?? []).map(([a, b]) => `${stunde(a)}–${stunde(b)}`).join(' und ') === fenster) j++;
    if (fenster) teile.push(`${j > i ? `${TAGE[i]}–${TAGE[j]}` : TAGE[i]} ${fenster} Uhr`);
    i = j + 1;
  }
  return teile.join(' · ') || 'Keine Zeiten eingestellt';
}

export default function AdminDemoTermine() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const kal = useCalendarStatus();

  const einst = useQuery({
    queryKey: ['demo-settings'],
    queryFn: async () => {
      const { data, error } = await tabelle('demo_settings').select('host_user_id, active, rules, duration_minutes').eq('id', 1).maybeSingle();
      if (error) throw error;
      return (data as unknown as Einstellung | null) ?? null;
    },
    retry: false,
  });
  // Alle Buchungen auf einmal (wenige je Monat): Zahlenleiste und Reiter rechnen daraus.
  const buchungen = useQuery({
    queryKey: ['demo-bookings'],
    queryFn: async () => {
      const { data, error } = await tabelle('demo_bookings')
        .select('id, starts_at, ends_at, status, name, company, email, phone, job_title, join_url, calendar_provider, lang, created_at')
        .order('starts_at', { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Buchung[];
    },
    retry: false,
  });

  // „Jetzt“ = Zeitpunkt des letzten Ladens; beim Zurückkehren auf die Seite lädt die Liste neu.
  const jetzt = buchungen.dataUpdatedAt;
  const gruppen = useMemo(() => {
    const alle = buchungen.data ?? [];
    const gebucht = alle.filter((b) => b.status === 'booked');
    // Kommend, solange die Demo nicht vorbei ist: Eine laufende Demo lässt sich noch beitreten.
    const kommend = gebucht.filter((b) => Date.parse(b.ends_at) > jetzt).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const vergangen = gebucht.filter((b) => Date.parse(b.ends_at) <= jetzt);
    const abgesagt = alle.filter((b) => b.status === 'cancelled');
    const bisSonntag = sonntag(jetzt);
    const vor30 = jetzt - 30 * 86400000;
    return {
      kommend, vergangen, abgesagt, gesamt: alle.length,
      woche: kommend.filter((b) => fIsoTag.format(new Date(b.starts_at)) <= bisSonntag).length,
      vergangen30: vergangen.filter((b) => Date.parse(b.starts_at) >= vor30).length,
    };
  }, [buchungen.data, jetzt]);

  const [reiter, setReiter] = useState<Reiter>('kommend');
  const [abzusagen, setAbzusagen] = useState<Buchung | null>(null);
  const [gewaehlt, setGewaehlt] = useState<Buchung | null>(null);
  const neuLaden = () => void qc.invalidateQueries({ queryKey: ['demo-bookings'] });
  // Abgleich mit dem Kalender: Demos, die der Gastgeber dort gelöscht hat, verschwinden auch hier.
  const gastgeber = einst.data?.host_user_id ?? null;
  useEffect(() => {
    if (!gastgeber) return;
    let aktiv = true;
    void supabase.functions.invoke('demo-termin', { body: { action: 'abgleich' } }).then(({ data }) => {
      if (aktiv && data?.entfernt) neuLaden();
    });
    return () => { aktiv = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gastgeber]);

  const [regeln, setRegeln] = useState<InterviewHoursRules>(DEMO_STANDARD as InterviewHoursRules);
  const [dauer, setDauer] = useState(20);
  const [an, setAn] = useState(true);
  const [offen, setOffen] = useState(false);
  const [speichert, setSpeichert] = useState(false);
  // Gespeicherte Werte übernehmen: nach dem Laden und bei „Abbrechen“ (ein erneutes Laden mit gleichen Daten löst keinen Effekt aus).
  const uebernehmen = useCallback((e: Einstellung | null | undefined) => {
    if (!e) return;
    setRegeln(e.rules && Object.keys(e.rules as object).length ? normalizeRules(e.rules) : (DEMO_STANDARD as InterviewHoursRules));
    setDauer(e.duration_minutes || 20);
    setAn(e.active);
  }, []);
  useEffect(() => { uebernehmen(einst.data); }, [einst.data, uebernehmen]);

  const verbunden = kal.state === 'connected';
  const ichBinGastgeber = !!user && einst.data?.host_user_id === user.id;
  // Nur eine fehlende Tabelle heißt „noch nicht eingerichtet“; andere Fehler zeigen wir als Ladefehler.
  const fehltTabelle = !!einst.error && tabelleFehlt(einst.error);
  const einstFehler = !!einst.error && !fehltTabelle;
  // Ohne geladene Einstellungen nichts speichern: sonst überschreiben die Standardwerte die echten Zeiten.
  const gesperrt = !!einst.error || einst.isLoading;
  const kurz = useMemo(() => {
    const vorlauf = VORLAUF.find((v) => v.value === regeln.minNoticeHours)?.label ?? `${regeln.minNoticeHours} Std vorher`;
    return [`${dauer} Min`, regeln.bufferMinutes ? `${regeln.bufferMinutes} Min Puffer` : null, `ab ${vorlauf}`, `${regeln.horizonDays % 7 === 0 ? `${regeln.horizonDays / 7} ${regeln.horizonDays === 7 ? 'Woche' : 'Wochen'}` : `${regeln.horizonDays} Tage`} im Voraus`].filter(Boolean).join(' · ');
  }, [regeln, dauer]);

  const speichern = async (felder?: Partial<Einstellung>) => {
    if (!user) return;
    setSpeichert(true);
    const { error } = await tabelle('demo_settings').upsert({
      id: 1, host_user_id: user.id, active: an, rules: regeln, duration_minutes: dauer, updated_at: new Date().toISOString(), ...felder,
    } as never);
    setSpeichert(false);
    if (error) { toast.error('Speichern hat nicht geklappt.'); return; }
    toast.success('Gespeichert');
    setOffen(false);
    void qc.invalidateQueries({ queryKey: ['demo-settings'] });
  };

  const kannAbsagen = (b: Buchung) => b.status === 'booked' && Date.parse(b.ends_at) > jetzt;
  const absagenAus = (b: Buchung) => { setGewaehlt(null); setAbzusagen(b); };

  const naechste = gruppen.kommend[0];
  const stand = !buchungen.data ? null
    : naechste ? `Nächste Demo: ${fLang.format(new Date(naechste.starts_at))}, ${uhrzeit(naechste.starts_at)} Uhr mit ${naechste.company}.`
    : 'Keine Demo geplant.';
  const zahl = (n: number) => (buchungen.data ? n : '–');
  const sichtbar = gruppen[reiter];

  /** Menü ⋯ einer Zeile: E-Mail, Anrufen, Demo absagen (nur kommende). */
  const menue = (b: Buchung) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-11 w-11 md:h-8 md:w-8" aria-label={`Weitere Aktionen für ${b.company}`}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><a href={`mailto:${b.email}`}><Mail className="mr-2 h-4 w-4" />E-Mail</a></DropdownMenuItem>
        {b.phone && <DropdownMenuItem asChild><a href={telefon(b.phone)}><Phone className="mr-2 h-4 w-4" />Anrufen</a></DropdownMenuItem>}
        {kannAbsagen(b) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => absagenAus(b)}><X className="mr-2 h-4 w-4" />Demo absagen</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const zeileFuer = (b: Buchung) => {
    const link = b.status === 'booked' ? aufnahmeLink(b) : null;
    return (
      <div key={b.id} onClick={() => setGewaehlt(b)}
        className={cn(zeileKlasse, 'cursor-pointer transition-colors hover:bg-muted/40', gewaehlt?.id === b.id && 'bg-muted/50')}>
        <DatumsKaestchen iso={b.starts_at} />
        <button type="button" onClick={(e) => { e.stopPropagation(); setGewaehlt(b); }}
          className="min-w-0 flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="block truncate font-semibold">{b.company}</span>
          <span className="block truncate text-xs text-muted-foreground">{spanne(b)} · {b.name}{b.job_title ? ` · ${b.job_title}` : ''}</span>
        </button>
        <div className="flex w-full flex-wrap items-center gap-2 pl-14 sm:w-auto sm:pl-0" onClick={(e) => e.stopPropagation()}>
          {b.status === 'cancelled' && <Etikett ton="still">abgesagt</Etikett>}
          {kannAbsagen(b) && b.join_url && (
            <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><a href={b.join_url} target="_blank" rel="noreferrer">{beitreten(b)}</a></Button>
          )}
          {link && <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0"><Link to={link}>Aufnahme-Link schicken</Link></Button>}
          {menue(b)}
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <SeitenKopf
          titel="Demo-Termine"
          satz={<>{stand && <>{stand} </>}Firmen buchen auf der Website, der Termin landet mit Video-Link in deinem Kalender.</>}
          aktion={(
            <Button asChild variant="outline" className="min-h-11 gap-2 md:min-h-0">
              <a href={BUCHUNGSSEITE} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Buchungsseite ansehen</a>
            </Button>
          )}
        />

        {fehltTabelle && <LeerZeile>Diese Funktion ist in dieser Datenbank noch nicht eingerichtet.</LeerZeile>}
        {einstFehler && <FehlerZeile text="Die Einstellungen für Demo-Termine konnten nicht geladen werden." nochmal={() => void einst.refetch()} />}

        <ZahlLeiste>
          <ZahlKachel wert={zahl(gruppen.kommend.length)} text="Kommend" aktiv={reiter === 'kommend'} onClick={() => setReiter('kommend')} />
          <ZahlKachel wert={zahl(gruppen.woche)} text="Diese Woche" onClick={() => setReiter('kommend')} />
          <ZahlKachel wert={zahl(gruppen.vergangen30)} text="Vergangen (30 Tage)" aktiv={reiter === 'vergangen'} onClick={() => setReiter('vergangen')} />
          <ZahlKachel wert={zahl(gruppen.abgesagt.length)} text="Abgesagt" aktiv={reiter === 'abgesagt'} onClick={() => setReiter('abgesagt')} />
        </ZahlLeiste>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Links · Termine */}
          <Abschnitt titel="Termine" className="min-w-0 space-y-3 lg:col-span-2">
            <Tabs value={reiter} onValueChange={(v) => setReiter(v as Reiter)}>
              <TabsList>
                {REITER.map((r) => (
                  <TabsTrigger key={r.wert} value={r.wert} className="gap-1.5">
                    {r.name}
                    {buchungen.data && <span className="tabular-nums text-xs text-muted-foreground">{gruppen[r.wert].length}</span>}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {buchungen.isLoading ? (
              <LadeZeilen n={4} />
            ) : buchungen.isError ? (
              tabelleFehlt(buchungen.error)
                ? <LeerZeile>Diese Funktion ist in dieser Datenbank noch nicht eingerichtet.</LeerZeile>
                : <FehlerZeile text="Die Demos konnten nicht geladen werden." nochmal={() => void buchungen.refetch()} />
            ) : gruppen.gesamt === 0 ? (
              <LeerZeile>Noch keine Demo gebucht. Firmen buchen über die Website, sobald „Buchung auf der Website“ an ist.</LeerZeile>
            ) : sichtbar.length === 0 ? (
              <LeerZeile>{LEER_REITER[reiter]}</LeerZeile>
            ) : (
              <Liste>{sichtbar.map(zeileFuer)}</Liste>
            )}
            <Fussnote>
              Kommend zählt Demos, die noch nicht vorbei sind, Diese Woche die kommenden bis Sonntag. Alle Zeiten deutscher Zeit.
              Beim Öffnen gleicht die Seite mit dem Kalender ab: Dort gelöschte Demos gelten als abgesagt.
            </Fussnote>
          </Abschnitt>

          {/* Rechts · Kalender und Zeiten (am Handy unter der Liste) */}
          <div className="min-w-0 space-y-6">
            <Abschnitt titel="Kalender"
              rechts={verbunden && !gesperrt && (
                ichBinGastgeber
                  ? <span className="text-xs text-muted-foreground">Demos landen in deinem Kalender</span>
                  : <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" disabled={speichert} onClick={() => speichern()}>Für Demos nutzen</Button>
              )}>
              <div className="space-y-3 rounded-xl border bg-card p-4">
                {verbunden && !ichBinGastgeber && einst.data?.host_user_id && (
                  <p className="text-xs text-muted-foreground">Gerade landen die Demos im Kalender eines anderen Admins.</p>
                )}
                {kal.state === 'not_configured'
                  ? <KalenderKachelnBald />
                  : <CalendarConnectCard variant="settings" eingebettet ruecksprung={RUECKSPRUNG} zweck="demo" />}
              </div>
            </Abschnitt>

            <Abschnitt titel="Zeiten"
              rechts={!offen && <Button size="sm" variant="outline" className="min-h-11 md:min-h-0" onClick={() => setOffen(true)}>Bearbeiten</Button>}>
              <div className="space-y-3 rounded-xl border bg-card p-4">
                {einst.isLoading ? (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Lädt …</p>
                ) : (
                  <div>
                    <p className="text-sm">{zeitenKurz(regeln)}</p>
                    <p className="text-xs text-muted-foreground">{kurz}{regeln.absences.length ? ` · ${regeln.absences.length} Abwesenheit${regeln.absences.length === 1 ? '' : 'en'}` : ''}</p>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm">
                  <Switch id="demo-buchung-website" checked={an} disabled={gesperrt}
                    onCheckedChange={(v) => { setAn(v); if (!offen) void speichern({ active: v }); }} />
                  <Label htmlFor="demo-buchung-website" className="font-normal">Buchung auf der Website</Label>
                </div>
                {offen && (
                  <div className="space-y-4 border-t pt-4">
                    <InterviewHoursEditor value={regeln} onChange={setRegeln} compact noticeOptions={VORLAUF} />
                    <div className="max-w-[12rem] space-y-1.5">
                      <Label className="text-xs text-muted-foreground">Dauer</Label>
                      <Select value={String(dauer)} onValueChange={(v) => setDauer(Number(v))}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>{DEMO_DAUERN.map((d) => <SelectItem key={d} value={String(d)}>{d} Minuten</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={speichert || gesperrt} onClick={() => speichern()}>{speichert && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Speichern</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setOffen(false); uebernehmen(einst.data); }}>Abbrechen</Button>
                    </div>
                    {fehltTabelle && <p className="text-xs text-muted-foreground">Speichern geht, sobald diese Funktion in der Datenbank eingerichtet ist.</p>}
                  </div>
                )}
              </div>
            </Abschnitt>
          </div>
        </div>

        <DemoFenster buchung={gewaehlt} jetzt={jetzt} zu={() => setGewaehlt(null)} absagen={absagenAus} />
        <AbsagenFenster buchung={abzusagen} zu={() => setAbzusagen(null)} fertig={() => { setAbzusagen(null); neuLaden(); }} />
      </div>
    </DashboardLayout>
  );
}
