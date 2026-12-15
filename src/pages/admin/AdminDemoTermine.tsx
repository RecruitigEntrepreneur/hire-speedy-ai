import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ChevronRight, Loader2, Mail, Phone, Video } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { functionError } from '@/lib/functionError';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CalendarConnectCard, KalenderKachelnBald } from '@/components/interview/calendar/CalendarConnectCard';
import { InterviewHoursEditor } from '@/components/interview/calendar/InterviewHoursEditor';
import { useCalendarStatus } from '@/components/interview/calendar/useCalendarStatus';
import { normalizeRules, type InterviewHoursRules } from '@/lib/interviewScheduling';
import { useAuth } from '@/lib/auth';
import { DEMO_DAUERN, DEMO_STANDARD } from '../../../supabase/functions/_shared/demo-termin';

/**
 * Admin › Demo-Termine (30.11.2026, Marko: Fassung A „eine Seite, drei Karten“).
 * Firmen buchen auf der Website (Sektion „Sehen Sie Matchunt mit Ihrer Stelle.“) eine Demo.
 * Oben der Kalender des Gastgebers, in der Mitte die nächsten Demos, unten die buchbaren Zeiten.
 * Gastgeber ist der Admin, der zuletzt gespeichert hat: In seinem Kalender entstehen die Termine.
 * Liste (01.12.2026, Marko: Variante A „ruhige Liste, Klick öffnet Seitenfenster rechts“): Datums-Kästchen, Firma,
 * darunter Uhrzeit, Name und Stelle; im Seitenfenster alle Angaben, Teams, E-Mail, Anruf und „Demo absagen“.
 * Absagen (30.11.2026, Variante A): „Absagen“ in der Zeile → Fenster mit „Firma per E-Mail informieren“ und
 * optionaler Nachricht. Beim Öffnen gleicht die Seite mit dem Kalender ab: dort gelöschte Demos gelten als abgesagt.
 */
const RUECKSPRUNG = '/admin/demo-termine';
const VORLAUF = [
  { value: 4, label: '4 Std vorher' },
  { value: 12, label: '12 Std vorher' },
  { value: 24, label: '1 Tag vorher' },
  { value: 48, label: '2 Tage vorher' },
];
const TAGE = ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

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
const ohnePunkt = (t: string) => t.replace(/\./g, '');
const uhrzeit = (iso: string) => berlin({ hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** Kästchen mit Wochentag, Tag und Monat links in der Zeile. */
function DatumsKaestchen({ iso }: { iso: string }) {
  const d = new Date(iso);
  return (
    <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-border bg-background py-1 leading-tight">
      <span className="text-[10px] text-muted-foreground">{ohnePunkt(fWoTag.format(d))}</span>
      <span className="text-base font-semibold tabular-nums">{fTag.format(d).replace('.', '')}</span>
      <span className="text-[10px] text-muted-foreground">{ohnePunkt(fMonat.format(d))}</span>
    </div>
  );
}

/** Seitenfenster rechts: alles zu einer Demo, mit Teams, E-Mail, Anruf und „Demo absagen“. */
function DemoFenster({ buchung, zu, absagen }: { buchung: Buchung | null; zu: () => void; absagen: ((b: Buchung) => void) | null }) {
  const b = buchung;
  const zeile = (k: string, v: ReactNode) => (
    <div className="grid grid-cols-[8.5rem_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="min-w-0 break-words">{v}</dd>
    </div>
  );
  return (
    <Sheet open={!!b} onOpenChange={(o) => { if (!o) zu(); }}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        {b && (
          <div className="flex h-full flex-col">
            <SheetHeader className="space-y-1 text-left">
              <p className="text-xs text-muted-foreground">Demo</p>
              <SheetTitle className="text-xl">{b.company}</SheetTitle>
              <SheetDescription>{fLang.format(new Date(b.starts_at))} · {uhrzeit(b.starts_at)}–{uhrzeit(b.ends_at)} Uhr</SheetDescription>
            </SheetHeader>
            <div className="mt-4 flex flex-wrap gap-2">
              {b.join_url && (
                <Button asChild size="sm"><a href={b.join_url} target="_blank" rel="noreferrer"><Video className="h-4 w-4" />Teams beitreten</a></Button>
              )}
              <Button asChild size="sm" variant="outline"><a href={`mailto:${b.email}`}><Mail className="h-4 w-4" />E-Mail</a></Button>
              {b.phone && (
                <Button asChild size="sm" variant="outline"><a href={`tel:${b.phone.replace(/[^\d+]/g, '')}`}><Phone className="h-4 w-4" />Anrufen</a></Button>
              )}
            </div>
            <dl className="mt-5 divide-y divide-border/60">
              {zeile('Ansprechpartner', b.name)}
              {zeile('E-Mail', <a className="text-primary hover:underline" href={`mailto:${b.email}`}>{b.email}</a>)}
              {zeile('Telefon', b.phone ?? '–')}
              {zeile('Stelle', b.job_title ?? '–')}
              {zeile('Sprache', SPRACHE[b.lang ?? ''] ?? 'Deutsch')}
              {zeile('Gebucht', `${fTag.format(new Date(b.created_at))} ${ohnePunkt(fMonat.format(new Date(b.created_at)))}, ${uhrzeit(b.created_at)} Uhr`)}
            </dl>
            {absagen && (
              <div className="mt-auto border-t border-border/60 pt-4">
                <Button variant="ghost" size="sm" className="px-0 text-muted-foreground hover:bg-transparent hover:text-foreground hover:underline" onClick={() => absagen(b)}>
                  Demo absagen
                </Button>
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
    if (!data.kalender) toast.warning(`Demo abgesagt. Bitte den Termin in Ihrem ${kalender} selbst löschen.`);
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
            Der Termin wird aus Ihrem {kalender} entfernt, die Zeit ist auf der Website wieder frei.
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

const datum = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
const uhr = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const termin = (iso: string) => `${datum.format(new Date(iso)).replace(/\./g, '')} · ${uhr.format(new Date(iso))}`;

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
  const [vergangene, setVergangene] = useState(false);
  const buchungen = useQuery({
    queryKey: ['demo-bookings', vergangene],
    queryFn: async () => {
      const jetzt = new Date(Date.now() - 2 * 3600000).toISOString();
      const q = tabelle('demo_bookings').select('id, starts_at, ends_at, status, name, company, email, phone, job_title, join_url, calendar_provider, lang, created_at').eq('status', 'booked');
      const { data, error } = vergangene
        ? await q.lt('starts_at', jetzt).order('starts_at', { ascending: false }).limit(50)
        : await q.gte('starts_at', jetzt).order('starts_at', { ascending: true }).limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as Buchung[];
    },
    retry: false,
  });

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
  useEffect(() => {
    const e = einst.data;
    if (!e) return;
    setRegeln(e.rules && Object.keys(e.rules as object).length ? normalizeRules(e.rules) : (DEMO_STANDARD as InterviewHoursRules));
    setDauer(e.duration_minutes || 20);
    setAn(e.active);
  }, [einst.data]);

  const verbunden = kal.state === 'connected';
  const ichBinGastgeber = !!user && einst.data?.host_user_id === user.id;
  const fehltTabelle = !!einst.error;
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

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl space-y-5">
        <div>
          <h1 className="text-2xl font-semibold">Demo-Termine</h1>
          <p className="mt-1 text-sm text-muted-foreground">Firmen buchen auf der Website eine Demo mit Ihnen. Die Termine entstehen mit Teams-Link in Ihrem Kalender, die Firma bekommt die Einladung.</p>
        </div>

        {fehltTabelle && (
          <Card><CardContent className="p-4 text-sm text-muted-foreground">Die Tabellen für Demo-Termine sind noch nicht angelegt. Das passiert mit dem nächsten Lovable-Auftrag.</CardContent></Card>
        )}

        {/* 1 · Kalender */}
        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold"><CalendarClock className="h-4 w-4" />Kalender</h2>
              {verbunden && !fehltTabelle && (
                ichBinGastgeber
                  ? <span className="text-xs text-muted-foreground">Demos landen in Ihrem Kalender</span>
                  : <Button size="sm" variant="outline" disabled={speichert} onClick={() => speichern()}>Für Demos nutzen</Button>
              )}
            </div>
            {verbunden && !ichBinGastgeber && einst.data?.host_user_id && (
              <p className="text-xs text-muted-foreground">Gerade landen die Demos im Kalender eines anderen Admins.</p>
            )}
            {kal.state === 'not_configured'
              ? <KalenderKachelnBald />
              : <CalendarConnectCard variant="settings" eingebettet ruecksprung={RUECKSPRUNG} zweck="demo" />}
          </CardContent>
        </Card>

        {/* 2 · Buchungen */}
        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                {vergangene ? 'Vergangene Demos' : 'Nächste Demos'}
                {!!buchungen.data?.length && <span className="ml-2 font-normal text-muted-foreground tabular-nums">{buchungen.data.length}</span>}
              </h2>
              <Button size="sm" variant="ghost" onClick={() => setVergangene((v) => !v)}>{vergangene ? 'Nächste anzeigen' : 'Vergangene anzeigen'}</Button>
            </div>
            {buchungen.isLoading
              ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Lädt …</p>
              : !buchungen.data?.length
                ? <p className="text-sm text-muted-foreground">{vergangene ? 'Noch keine vergangenen Demos.' : 'Noch keine Demo gebucht.'}</p>
                : (
                  <ul className="-mx-2">
                    {buchungen.data.map((b) => (
                      <li key={b.id} className="border-t border-border/60 first:border-t-0">
                        <button
                          type="button"
                          onClick={() => setGewaehlt(b)}
                          className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${gewaehlt?.id === b.id ? 'bg-muted' : ''}`}
                        >
                          <DatumsKaestchen iso={b.starts_at} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{b.company}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {uhrzeit(b.starts_at)} · {b.name}{b.job_title ? ` · ${b.job_title}` : ''}
                            </span>
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
          </CardContent>
        </Card>

        <DemoFenster buchung={gewaehlt} zu={() => setGewaehlt(null)} absagen={vergangene ? null : (b) => { setGewaehlt(null); setAbzusagen(b); }} />
        <AbsagenFenster buchung={abzusagen} zu={() => setAbzusagen(null)} fertig={() => { setAbzusagen(null); neuLaden(); }} />

        {/* 3 · Zeiten */}
        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">Zeiten</h2>
                <p className="mt-1 text-sm">{zeitenKurz(regeln)}</p>
                <p className="text-xs text-muted-foreground">{kurz}{regeln.absences.length ? ` · ${regeln.absences.length} Abwesenheit${regeln.absences.length === 1 ? '' : 'en'}` : ''}</p>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={an} onCheckedChange={(v) => { setAn(v); if (!offen) void speichern({ active: v }); }} disabled={fehltTabelle} />
                  Buchung auf der Website
                </label>
                {!offen && <Button size="sm" variant="outline" onClick={() => setOffen(true)}>Bearbeiten</Button>}
              </div>
            </div>
            {offen && (
              <div className="space-y-4 border-t border-border/60 pt-4">
                <InterviewHoursEditor value={regeln} onChange={setRegeln} compact noticeOptions={VORLAUF} />
                <div className="max-w-[12rem] space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Dauer</Label>
                  <Select value={String(dauer)} onValueChange={(v) => setDauer(Number(v))}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>{DEMO_DAUERN.map((d) => <SelectItem key={d} value={String(d)}>{d} Minuten</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" disabled={speichert || fehltTabelle} onClick={() => speichern()}>{speichert && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Speichern</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setOffen(false); void einst.refetch(); }}>Abbrechen</Button>
                </div>
                {fehltTabelle && <p className="text-xs text-muted-foreground">Speichern geht, sobald Lovable die Tabellen für Demo-Termine angelegt hat.</p>}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
