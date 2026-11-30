import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Loader2, Video } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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
  email: string; phone: string | null; job_title: string | null; join_url: string | null;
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
      const q = tabelle('demo_bookings').select('id, starts_at, ends_at, status, name, company, email, phone, job_title, join_url').eq('status', 'booked');
      const { data, error } = vergangene
        ? await q.lt('starts_at', jetzt).order('starts_at', { ascending: false }).limit(50)
        : await q.gte('starts_at', jetzt).order('starts_at', { ascending: true }).limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as Buchung[];
    },
    retry: false,
  });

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
              <h2 className="text-base font-semibold">{vergangene ? 'Vergangene Demos' : 'Nächste Demos'}</h2>
              <Button size="sm" variant="ghost" onClick={() => setVergangene((v) => !v)}>{vergangene ? 'Nächste anzeigen' : 'Vergangene anzeigen'}</Button>
            </div>
            {buchungen.isLoading
              ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Lädt …</p>
              : !buchungen.data?.length
                ? <p className="text-sm text-muted-foreground">{vergangene ? 'Noch keine vergangenen Demos.' : 'Noch keine Demo gebucht.'}</p>
                : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-muted-foreground">
                        <tr><th className="py-2 pr-3 font-medium">Termin</th><th className="py-2 pr-3 font-medium">Name</th><th className="py-2 pr-3 font-medium">Firma</th><th className="py-2 pr-3 font-medium">Kontakt</th><th className="py-2 pr-3 font-medium">Stelle</th><th className="py-2 font-medium"><span className="sr-only">Link</span></th></tr>
                      </thead>
                      <tbody>
                        {buchungen.data.map((b) => (
                          <tr key={b.id} className="border-t border-border/60 align-top">
                            <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{termin(b.starts_at)}</td>
                            <td className="py-2 pr-3">{b.name}</td>
                            <td className="py-2 pr-3">{b.company}</td>
                            <td className="py-2 pr-3"><a className="text-primary hover:underline" href={`mailto:${b.email}`}>{b.email}</a>{b.phone && <div className="text-xs text-muted-foreground">{b.phone}</div>}</td>
                            <td className="py-2 pr-3 text-muted-foreground">{b.job_title ?? '–'}</td>
                            <td className="py-2">{b.join_url && <a href={b.join_url} target="_blank" rel="noreferrer" aria-label="Zum Gespräch" className="text-primary"><Video className="h-4 w-4" /></a>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
          </CardContent>
        </Card>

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
