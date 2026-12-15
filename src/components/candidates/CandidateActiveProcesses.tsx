import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Calendar,
  ExternalLink,
  Video,
  Clock,
  FileText,
  Shield,
  Unlock,
  CheckCircle2,
} from 'lucide-react';
import { formatSimpleAnonymousCompany } from '@/lib/anonymousCompanyFormat';
import { format, formatDistanceToNow, isToday, isTomorrow, isPast } from 'date-fns';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { dateFnsLocale } from '@/lib/candidateDateLocale';
import { intlLocale } from '@/i18n/languages';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ScrollMoreHint } from './ScrollMoreHint';
import { useRef, useState, useEffect } from 'react';
import { SubmissionDetailDialog } from '@/components/influence/SubmissionDetailDialog';
import { OfferAnswerDialog } from '@/components/offers/OfferAnswerDialog';
import { RecommendationDialog } from '@/components/offers/RecommendationDialog';
import { KundenFrageWindow } from '@/components/recruiter/tasks/KundenFrageWindow';
import { fetchRecruiterPlacements } from '@/lib/placementViews';

// Angebot läuft: bei der Kandidatin, Zusage gemeldet oder Gegenwunsch beim Kunden (G + H, 26.10.2026)
const RUNNING_OFFER = ['with_recruiter', 'considering', 'accept_reported', 'countered'];
const offerHint = (o: { status: string; response_due: string | null }) =>
  o.status === 'accept_reported' ? i18n.t('candidateDetail:process.offerAccepted')
    : o.status === 'countered' ? i18n.t('candidateDetail:process.offerCountered')
      : o.response_due ? i18n.t('candidateDetail:process.offerUntil', { date: new Date(o.response_due).toLocaleDateString(intlLocale(i18n.language), { day: 'numeric', month: 'numeric' }) }) : '';

interface CandidateActiveProcessesProps {
  candidateId: string;
}

// Full stage pipeline for visual display
const STAGE_ORDER = [
  'new',
  'submitted',
  'screening',
  'shortlisted',
  'interview_requested',
  'candidate_opted_in',
  'interview',
  'offer',
  'hired',
] as const;

const STAGE_CONFIG: Record<string, { label: string; shortLabel: string; className: string; dotColor: string }> = {
  new:                  { label: 'Neu',                shortLabel: 'Neu',       className: 'bg-muted text-muted-foreground',                      dotColor: 'bg-muted-foreground' },
  submitted:            { label: 'Eingereicht',        shortLabel: 'Einger.',   className: 'bg-blue-500/10 text-blue-600 border-blue-500/20',     dotColor: 'bg-blue-500' },
  screening:            { label: 'Screening',          shortLabel: 'Screen.',   className: 'bg-violet-500/10 text-violet-600 border-violet-500/20', dotColor: 'bg-violet-500' },
  shortlisted:          { label: 'Shortlisted',        shortLabel: 'Short.',    className: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20', dotColor: 'bg-indigo-500' },
  interview_requested:  { label: 'Interview angefragt', shortLabel: 'Angefr.',  className: 'bg-amber-500/10 text-amber-600 border-amber-500/20',  dotColor: 'bg-amber-500' },
  candidate_opted_in:   { label: 'Opt-In erteilt',     shortLabel: 'Opt-In',    className: 'bg-cyan-500/10 text-cyan-600 border-cyan-500/20',     dotColor: 'bg-cyan-500' },
  interview:            { label: 'Interview',          shortLabel: 'Interv.',   className: 'bg-amber-500/10 text-amber-600 border-amber-500/20',  dotColor: 'bg-amber-500' },
  interview_scheduled:  { label: 'Interview geplant',  shortLabel: 'Geplant',   className: 'bg-green-500/10 text-green-600 border-green-500/20',  dotColor: 'bg-green-500' },
  interview_counter_proposed: { label: 'Gegenvorschlag', shortLabel: 'Gegen.', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20', dotColor: 'bg-orange-500' },
  interview_declined:   { label: 'Abgelehnt',          shortLabel: 'Abgel.',    className: 'bg-red-500/10 text-red-600 border-red-500/20',        dotColor: 'bg-red-500' },
  client_review:        { label: 'Client Review',      shortLabel: 'Review',    className: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20', dotColor: 'bg-indigo-500' },
  offer:                { label: 'Angebot',            shortLabel: 'Angebot',   className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20', dotColor: 'bg-emerald-500' },
  hired:                { label: 'Eingestellt',        shortLabel: 'Eingest.',  className: 'bg-green-500/10 text-green-700 border-green-500/30',  dotColor: 'bg-green-600' },
};

// Besetzt (04.12.2026, Luca): Seit 2026-07 heißt die letzte Stufe „placed“; die Karte kannte nur „hired“
// und zeigte „Neu“ mit grauen Balken. Beide gelten als eingestellt.
const normStage = (stage: string | null) => (stage === 'placed' ? 'hired' : stage);
const isPlacedStage = (stage: string | null) => normStage(stage) === 'hired';

function getStageInfo(stage: string | null) {
  return STAGE_CONFIG[stage || 'new'] || STAGE_CONFIG.new;
}

/** Schlüssel für die Beschriftung: candidateDetail:stage.<stufe> und stageShort.<stufe>. */
const stageKey = (raw: string | null) => { const stage = normStage(raw); return STAGE_CONFIG[stage || 'new'] ? stage || 'new' : 'new'; };

function getStageIndex(stage: string | null): number {
  const idx = STAGE_ORDER.indexOf((stage || 'new') as any);
  return idx >= 0 ? idx : 0;
}

function formatInterviewCountdown(scheduledAt: string): { text: string; urgent: boolean } {
  const date = new Date(scheduledAt);
  if (isPast(date)) {
    return { text: i18n.t('candidateDetail:process.past'), urgent: true };
  }
  if (isToday(date)) {
    return { text: i18n.t('candidateDetail:process.today', { time: format(date, 'HH:mm') }), urgent: true };
  }
  if (isTomorrow(date)) {
    return { text: i18n.t('candidateDetail:process.tomorrow', { time: format(date, 'HH:mm') }), urgent: false };
  }
  return {
    text: `${format(date, 'EEE d. MMM', { locale: dateFnsLocale(i18n.language) })}`,
    urgent: false,
  };
}

function MiniStagePipeline({ currentStage: raw }: { currentStage: string | null }) {
  const { t } = useTranslation('candidateDetail');
  const currentStage = normStage(raw);
  const currentIndex = getStageIndex(currentStage);
  // Eingestellt: der ganze Weg grün
  const fertig = currentStage === 'hired';
  const keyStages = ['submitted', 'screening', 'interview', 'offer', 'hired'];

  return (
    <div className="flex items-center gap-0.5">
      {keyStages.map((stage) => {
        const stageConfig = getStageInfo(stage);
        const stageIdx = getStageIndex(stage);
        const isActive = stage === currentStage || (
          (currentStage?.startsWith('interview') || currentStage === 'candidate_opted_in') && stage === 'interview'
        );
        const isPassed = stageIdx < currentIndex;

        return (
          <Tooltip key={stage}>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  isActive ? 'w-5' : 'w-2.5',
                  // Fortschritt blau, nur „Eingestellt“ grün (Apple-Stil, 24.11.2026)
                  fertig ? 'bg-green-600' :
                  isActive ? 'bg-klick' :
                  isPassed ? 'bg-klick' :
                  'bg-muted-foreground/20'
                )}
              />
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {t(`stage.${stageKey(stage)}`)}
              {isActive && t('process.currentSuffix')}
              {isPassed && ' \u2713'}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

function TripleBlindBadge({ companyRevealed, identityUnlocked }: { companyRevealed: boolean; identityUnlocked?: boolean }) {
  const { t } = useTranslation('candidateDetail');
  if (companyRevealed || identityUnlocked) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Unlock className="h-3 w-3 text-muted-foreground shrink-0" />
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs">{t('process.identitiesUnlocked')}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Shield className="h-3 w-3 text-muted-foreground shrink-0" />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs">{t('process.tripleBlind')}</TooltipContent>
    </Tooltip>
  );
}

export function CandidateActiveProcesses({ candidateId }: CandidateActiveProcessesProps) {
  const { t, i18n: lang } = useTranslation('candidateDetail');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Angebots-Fenster je Einreichung: der Weg zurück ins Angebot, solange es läuft
  const [offerFor, setOfferFor] = useState<string | null>(null);
  const [recFor, setRecFor] = useState<string | null>(null);
  const [frageFor, setFrageFor] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  };

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll, { passive: true });
      const ro = new ResizeObserver(checkScroll);
      ro.observe(el);
      return () => { el.removeEventListener('scroll', checkScroll); ro.disconnect(); };
    }
  }, []);

  const { data: processes, isLoading } = useQuery({
    queryKey: ['candidate-active-processes', candidateId],
    queryFn: async () => {
      const { data: submissions, error: subError } = await supabase
        .from('submissions')
        .select('id, status, stage, company_revealed, identity_unlocked, job_id, submitted_at')
        .eq('candidate_id', candidateId)
        .not('status', 'in', '("rejected","withdrawn","hired","client_rejected","expired")');

      if (subError) throw subError;
      if (!submissions || submissions.length === 0) return [];

      const jobIds = [...new Set(submissions.map(s => s.job_id))];
      const { data: jobs } = await supabase
        .from('recruiter_jobs_view')
        .select('id, title, company_name, industry')
        .in('id', jobIds);

      const submissionIds = submissions.map(s => s.id);
      const { data: interviews } = await supabase
        .from('interviews')
        .select('id, submission_id, scheduled_at, status, meeting_link, meeting_type, teams_join_url, google_meet_link, meeting_format, duration_minutes')
        .in('submission_id', submissionIds)
        .in('status', ['scheduled', 'pending_response'])
        .order('scheduled_at', { ascending: true });

      const { data: offers } = await supabase
        .from('offers')
        .select('id, submission_id, status, response_due, created_at')
        .in('submission_id', submissionIds)
        .in('status', RUNNING_OFFER)
        .order('created_at', { ascending: false });
      const offerMap = new Map<string, { status: string; response_due: string | null }>();
      (offers || []).forEach(o => {
        if (!offerMap.has(o.submission_id)) offerMap.set(o.submission_id, { status: o.status ?? '', response_due: o.response_due });
      });

      const jobMap = new Map((jobs || []).map(j => [j.id, j]));
      const interviewMap = new Map<string, (typeof interviews extends (infer T)[] | null ? T : never)[]>();
      (interviews || []).forEach(iv => {
        if (!interviewMap.has(iv.submission_id)) {
          interviewMap.set(iv.submission_id, []);
        }
        interviewMap.get(iv.submission_id)!.push(iv);
      });

      // Besetzt: Antrittstag aus der eigenen Besetzung (recruiter_placements_view)
      const placedIds = submissions.filter(s => isPlacedStage(s.stage)).map(s => s.id);
      const placements = placedIds.length ? await fetchRecruiterPlacements(placedIds) : [];
      const startMap = new Map(placements.map(p => [p.submission_id, p.first_working_day ?? p.start_date ?? null]));

      return submissions.map(sub => ({
        ...sub,
        startDate: startMap.get(sub.id) ?? null,
        job: jobMap.get(sub.job_id) || null,
        nextInterview: interviewMap.get(sub.id)?.[0] || null,
        interviewCount: interviewMap.get(sub.id)?.length || 0,
        runningOffer: offerMap.get(sub.id) ?? null,
      }));
    },
  });

  // Submission detail dialog
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const openSubmissionDialog = (submissionId: string) => {
    setSelectedSubmissionId(submissionId);
    setDialogOpen(true);
  };

  // Knöpfe aus den Mails und Hinweise aus der Glocke: ?angebot=, ?empfehlung=, ?frage=, ?vorgang=
  // öffnen das passende Fenster. „=1“ (Glocke, 15.11.2026): Der Hinweis kennt nur den Kandidaten,
  // der Vorgang kommt aus der Liste – beim Angebot der mit laufendem Angebot, sonst der neueste.
  useEffect(() => {
    const links = [['angebot', setOfferFor], ['empfehlung', setRecFor], ['frage', setFrageFor], ['vorgang', openSubmissionDialog]] as const;
    const hit = links.find(([key]) => searchParams.get(key));
    if (!hit) return;
    let wert: string | null = searchParams.get(hit[0]);
    if (wert === '1') {
      if (!processes) return;
      const neueste = [...processes].sort((a, b) => String(b.submitted_at ?? '').localeCompare(String(a.submitted_at ?? '')));
      wert = (hit[0] === 'angebot' ? neueste.find((x) => x.runningOffer) : null)?.id ?? neueste[0]?.id ?? null;
    }
    if (wert) hit[1](wert);
    const next = new URLSearchParams(searchParams);
    next.delete(hit[0]);
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams, processes]);

  // Re-check scroll after data loads
  useEffect(() => {
    if (processes) {
      setTimeout(checkScroll, 50);
    }
  }, [processes]);

  // Fenster stehen auch ohne aktive Prozesse bereit (abgesagter Vorgang aus der Glocke, 15.11.2026).
  const fenster = (
    <>
      <SubmissionDetailDialog open={dialogOpen} onOpenChange={setDialogOpen} submissionId={selectedSubmissionId} />
      <OfferAnswerDialog
        submissionId={offerFor}
        onClose={() => setOfferFor(null)}
        onDone={() => queryClient.invalidateQueries({ queryKey: ['candidate-active-processes', candidateId] })}
      />
      <RecommendationDialog submissionId={recFor} onClose={() => setRecFor(null)} />
      <KundenFrageWindow submissionId={frageFor} onClose={() => setFrageFor(null)} />
    </>
  );

  if (isLoading) {
    return (
      <div className="space-y-2">
        <div className="flex h-6 items-center">
          <span className="text-sm font-medium">{t('process.title')}</span>
        </div>
        <div className="flex gap-2">
          <div className="h-[110px] w-[200px] bg-muted/30 rounded-lg animate-pulse shrink-0" />
          <div className="h-[110px] w-[200px] bg-muted/30 rounded-lg animate-pulse shrink-0" />
        </div>
        {fenster}
      </div>
    );
  }

  if (!processes || processes.length === 0) {
    return (
      <div className="space-y-2">
        <div className="flex h-6 items-center">
          <span className="text-sm font-medium">{t('process.title')}</span>
        </div>
        <p className="text-xs text-muted-foreground">{t('process.none')}</p>
        {fenster}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Header */}
      {/* Apple-Stil (24.11.2026): normale Schreibweise, ohne Symbol */}
      <div className="flex h-6 items-center">
        <span className="text-sm font-medium">{t('process.title')} ({processes.length})</span>
      </div>

      {/* Horizontal scroll container */}
      <div className="relative">
        {/* Left fade */}
        {canScrollLeft && (
          <div className="absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-card to-transparent z-10 pointer-events-none rounded-l-lg" />
        )}
        {/* Right fade */}
        {canScrollRight && (
          <div className="absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-card to-transparent z-10 pointer-events-none rounded-r-lg" />
        )}

        <ScrollMoreHint scrollRef={scrollRef} />
        <div
          ref={scrollRef}
          className="flex snap-x snap-mandatory scroll-pl-10 gap-2 overflow-x-auto scrollbar-none pb-1 -mb-1"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {processes.map((process) => {
            const companyRevealed = !!(process as any).company_revealed;
            const identityUnlocked = !!(process as any).identity_unlocked;

            const companyName = process.job
              ? companyRevealed
                ? process.job.company_name
                : formatSimpleAnonymousCompany(process.job.industry)
              : t('common.unknown');

            const meetingLink = process.nextInterview?.teams_join_url
              || process.nextInterview?.google_meet_link
              || process.nextInterview?.meeting_link;

            const interviewInfo = process.nextInterview?.scheduled_at
              ? formatInterviewCountdown(process.nextInterview.scheduled_at)
              : null;

            const isAwaitingOptIn = process.stage === 'interview_requested';
            const placed = isPlacedStage(process.stage);
            const start = placed && process.startDate ? new Date(`${String(process.startDate).slice(0, 10)}T12:00:00`) : null;
            const startText = start
              ? t(isPast(start) && !isToday(start) ? 'process.startedOn' : 'process.startsOn', { date: start.toLocaleDateString(intlLocale(lang.language), { day: 'numeric', month: 'short', year: 'numeric' }) })
              : t('process.placedNoDate');
            const timeSinceSubmission = process.submitted_at
              ? formatDistanceToNow(new Date(process.submitted_at), { locale: dateFnsLocale(lang.language), addSuffix: true })
              : null;

            return (
              <div
                key={process.id}
                onClick={() => openSubmissionDialog(process.id)}
                className={cn(
                  'shrink-0 snap-start h-[110px] w-[200px] rounded-xl border bg-background p-2.5 shadow-sm transition-all hover:shadow-md group cursor-pointer',
                  placed ? 'border-green-600/30 bg-green-500/[0.04] dark:bg-green-500/[0.06]'
                    : interviewInfo?.urgent ? 'border-foreground/30' : 'hover:border-muted-foreground/30'
                )}
              >
                {/* Row 1: Company + icons */}
                <div className="flex items-center gap-1.5 min-w-0">
                  <TripleBlindBadge
                    companyRevealed={companyRevealed}
                    identityUnlocked={identityUnlocked}
                  />
                  <span className="text-xs font-medium truncate flex-1">{companyName}</span>
                  <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    {meetingLink && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5"
                        onClick={(e) => { e.stopPropagation(); window.open(meetingLink, '_blank'); }}
                      >
                        <Video className="h-3 w-3 text-primary" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5"
                      onClick={(e) => { e.stopPropagation(); navigate(`/recruiter/jobs/${process.job_id}`); }}
                    >
                      <ExternalLink className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                {/* Row 2: Job title */}
                <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                  {process.job?.title || t('process.unknownRole')}
                </p>

                {/* Row 3: Stage pipeline */}
                <div className="flex items-center justify-between gap-2 mt-2">
                  <MiniStagePipeline currentStage={process.stage} />
                  <Badge
                    variant="outline"
                    className={cn('shrink-0 rounded-full border-transparent px-2 py-0 text-[9px] leading-4', placed ? 'bg-green-500/15 font-medium text-green-700 dark:text-green-500' : 'bg-secondary font-normal text-muted-foreground')}
                  >
                    {t(`stageShort.${stageKey(process.stage)}`)}
                  </Badge>
                </div>

                {/* Row 4: Contextual info; läuft ein Angebot, der Weg zurück ins Angebots-Fenster */}
                <div className="mt-1.5 text-[10px] text-muted-foreground truncate">
                  {placed && (
                    <span className="inline-flex items-center gap-1 font-medium text-green-700 dark:text-green-500">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      {startText}
                    </span>
                  )}

                  {!placed && process.runningOffer && (
                    <span className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setOfferFor(process.id); }}
                        className="inline-flex items-center gap-1 font-medium text-klick hover:underline"
                      >
                        <FileText className="h-2.5 w-2.5" />
                        {t('process.openOffer')}
                      </button>
                      {offerHint(process.runningOffer)}
                    </span>
                  )}

                  {!placed && !process.runningOffer && interviewInfo && (
                    <span className={cn(
                      'inline-flex items-center gap-1 font-medium',
                      'text-foreground'
                    )}>
                      <Calendar className="h-2.5 w-2.5" />
                      {interviewInfo.text}
                    </span>
                  )}

                  {!placed && !process.runningOffer && isAwaitingOptIn && !interviewInfo && (
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Clock className="h-2.5 w-2.5" />
                      {t('process.awaitingOptIn')}
                    </span>
                  )}

                  {!placed && !process.runningOffer && !interviewInfo && !isAwaitingOptIn && timeSinceSubmission && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {timeSinceSubmission}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {fenster}
    </div>
  );
}
