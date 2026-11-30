import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Circle, Clock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { clientTourSeen } from '@/lib/clientGuide';
import { ladeFirmendaten } from '@/lib/firmendaten';
import { useCalendarStatus } from '@/components/interview/calendar/useCalendarStatus';
import { useClientWaiting } from '@/hooks/useClientWaiting';
import { PASSWORD_SET_KEY } from '@/lib/recruiterLogin';
import {
  CLIENT_START_HIDDEN_KEY, clientStartDone, clientStartSteps, currentFramework,
  type ClientStepId, type StartFramework, type StartJob,
} from '@/lib/clientStart';

const browserStorage = () => { try { return window.localStorage; } catch { return null; } };

/** Was für die Rechnung an Firmendaten fehlt -- dieselbe Regel wie firmendatenVollstaendig. */
const PFLICHT: (keyof Awaited<ReturnType<typeof ladeFirmendaten>>['firma'])[] = ['legal_name', 'street', 'postal_code', 'city'];

/**
 * „Ihr Start bei Matchunt“ (lib/clientStart.ts): Vertrag, erste Position,
 * Firmendaten, Kalender, Rundgang -- aus echten Daten, mit direktem Weg zum
 * nächsten Schritt. Wenn alles erledigt ist, eine schmale Zeile zum Ausblenden.
 */
export function ClientStartChecklist({ onTour }: { onTour: () => void }) {
  const { t } = useTranslation('clientDashboard');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [hidden, setHidden] = useState(false);
  const calendar = useCalendarStatus();
  const contract = useClientWaiting();

  const { data } = useQuery({
    queryKey: ['client-start', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const [rv, jobs, firma] = await Promise.all([
        supabase.from('client_framework_agreements').select('agreement_number,status,countersigned_at'),
        supabase.from('jobs').select('title,status').eq('client_id', user!.id),
        ladeFirmendaten(user!.id),
      ]);
      if (rv.error) console.warn('[start] Rahmenvertrag nicht geladen', rv.error.message);
      if (jobs.error) console.warn('[start] Stellen nicht geladen', jobs.error.message);
      return {
        framework: currentFramework((rv.data ?? []) as StartFramework[]),
        jobs: (jobs.data ?? []) as StartJob[],
        missingKeys: PFLICHT.filter((key) => !firma.firma[key]),
      };
    },
  });

  // Auf den Kalender-Stand warten, sonst springt die Zählung kurz nach dem Laden.
  if (!user || !data || calendar.isLoading) return null;
  const steps = clientStartSteps({
    framework: data.framework, jobs: data.jobs,
    missingCompany: data.missingKeys.map((key) => t(`start.field.${key}`)),
    calendar: calendar.state, tourDone: clientTourSeen(user, browserStorage()),
    waiting: contract.info, passwordSet: !!user.user_metadata?.[PASSWORD_SET_KEY],
  });
  const done = clientStartDone(steps);

  const act = (id: ClientStepId) => {
    if (id === 'tour') onTour();
    else if (id === 'contract') navigate('/dashboard/vertrag-unterschreiben');
    else if (id === 'password') navigate('/dashboard/settings?bereich=konto');
    else if (id === 'position') navigate('/dashboard/aufnahme');
    else if (id === 'company') navigate('/dashboard/settings#firmendaten');
    else if (id === 'calendar') navigate('/dashboard/settings#kalender');
  };

  if (done === steps.length) {
    if (hidden || user.user_metadata?.[CLIENT_START_HIDDEN_KEY]) return null;
    const hide = () => {
      setHidden(true);
      void supabase.auth.updateUser({ data: { [CLIENT_START_HIDDEN_KEY]: new Date().toISOString() } }).then(({ error }) => {
        if (error) console.warn('[start] Ausblenden nicht gespeichert', error.message);
      });
    };
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/30 px-4 py-2.5 text-sm">
        <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-success" />{t('start.allSet')}</span>
        <button type="button" onClick={hide} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">{t('start.hide')}</button>
      </div>
    );
  }

  // Kompakt wie beim Headhunter (30.11.2026): Fortschritt in einer Zeile, darunter nur die
  // offenen Schritte, jeder mit Stand und anklickbar. Der Kalender steht nicht doppelt:
  // solange die eigene Kalender-Karte darunter sichtbar ist, fehlt er hier.
  const sichtbar = contract.waiting ? steps : steps.filter((s) => s.id !== 'calendar');
  const erledigt = sichtbar.filter((s) => s.state === 'done').length;
  const offen = sichtbar.filter((s) => s.state !== 'done');
  const ziel = (s: (typeof steps)[number]) =>
    s.action ? () => act(s.id)
    // Ohne „Jetzt unterschreiben“ gibt es nichts zu unterschreiben: zur Vertragsseite, nicht ins Unterschriftsfenster.
    : s.id === 'contract' ? () => navigate('/dashboard/settings?bereich=vertrag')
    : s.id === 'position' ? () => navigate('/dashboard/jobs')
    : undefined;
  return (
    <Card className="border-border/30 shadow-sm">
      <CardContent className="space-y-2.5 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[15px] font-semibold tracking-tight">{t('start.title')}</h2>
          <span className="text-sm text-muted-foreground">{t('start.countDone', { done: erledigt, total: sichtbar.length })}</span>
        </div>
        <Progress value={Math.round((erledigt / sichtbar.length) * 100)} className="h-1.5 [&>div]:bg-klick" aria-label={t('start.countDone', { done: erledigt, total: sichtbar.length })} />
        {offen.length > 0 && (
          <ul className="space-y-1">
            {offen.map((s) => {
              const klick = ziel(s);
              const inhalt = (
                <>
                  {s.state === 'waiting'
                    ? <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-klick" aria-hidden="true" />}
                  <span className="min-w-0 flex-1">
                    <span className="font-medium text-foreground">{s.label}</span>
                    <span className="text-muted-foreground"> · {s.detail}</span>
                  </span>
                  {klick && <span className="shrink-0 text-klick">{s.action ?? t('start.show')} ›</span>}
                </>
              );
              return (
                <li key={s.id}>
                  {klick
                    ? <button type="button" onClick={klick} className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-secondary">{inhalt}</button>
                    : <div className="flex items-start gap-2 py-1 text-sm">{inhalt}</div>}
                </li>
              );
            })}
          </ul>
        )}
        {contract.waiting && (
          <p className="text-xs text-muted-foreground">
            {t('waiting.checklistNote')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
