import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast as sonnerToast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';

import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import {
  ArrowLeft,
  Loader2,
  Mail,
  Phone,
  Calendar,
  FileText,
  Linkedin,
  X,
  Clock,
  MessageSquare,
  Send,
  Lock,
  User,
  Scale,
  Briefcase,
  MapPin,
  Banknote,
  GraduationCap,
  Building2,
  Globe,
  Users,
} from 'lucide-react';
import { fmtDate, fmtDayMonth, fmtTime } from '@/lib/localeFormat';
import { term } from '@/lib/candidateTerms';

import { EducationCard, FitTextCard, InterviewInsightsCard, MussKriterienCard } from '@/components/candidates/client/ClientCandidateCards';
import { AskColleaguesDialog } from '@/components/candidates/client/AskColleaguesDialog';
import { FrageSheet, initialsOf } from '@/components/candidates/client/FrageSheet';
import { QuestionThreadList } from '@/components/candidates/client/QuestionThreadList';
import { useClientQuestions } from '@/components/candidates/client/useClientQuestions';
import { submitterName, useSubmitter } from '@/components/candidates/client/useSubmitter';
import { REJECTION_CATEGORIES } from '@/components/rejection/RejectionReasonSelector';
import { useCandidateInsights, verfuegbarAus, fuehrung } from '@/components/candidates/client/useCandidateInsights';
import { buildClientCandidatePdf, downloadPdf } from '@/lib/clientCandidatePdf';
import type { TeamMember } from '@/hooks/useTeamData';
import { CandidateExperienceTimeline } from '@/components/candidates/CandidateExperienceTimeline';
import { RejectionDialog } from '@/components/rejection/RejectionDialog';
import { InterviewRequestDialog } from '@/components/interview/request/InterviewRequestDialog';
import { FeedbackDialog } from '@/components/interview/window/FeedbackDialog';
import { feedbackWayOf } from '@/lib/interviewScheduling';
import { OfferDialog } from '@/components/offers/OfferDialog';
import { RecommendationCard } from '@/components/offers/RecommendationCard';
import type { ContractOpen } from '@/components/contracts/ContractBox';
import { ContractTaskWindow } from '@/components/contracts/ContractTaskWindow';
import { ContractTimeline } from '@/components/contracts/ContractTimeline';
import { OfferTaskWindow } from '@/components/offers/OfferTaskWindow';
import { OfferStand } from '@/components/offers/OfferStand';
import { offerApi } from '@/lib/offerApi';
import { PendingRequestStatus } from '@/components/interview/PendingRequestStatus';
import { StatePill } from '@/components/candidates/BewerberStatusPill';
import { primaryActionFor } from '@/components/candidates/BewerberPreviewPanel';
import { useSubmissionState } from '@/hooks/useSubmissionState';
import { useCandidateFitAssessment } from '@/hooks/useCandidateFitAssessment';
import { useClientCandidateView } from '@/hooks/useClientCandidateView';
import { useMyOrganization } from '@/hooks/useOrganization';
import { useTeamData } from '@/hooks/useTeamData';
import { cn } from '@/lib/utils';
import { candidateAnonCode } from '@/lib/anonymization';
import { clientTasksApi, taskMainLabel, useClientTasksFor, type ClientTask } from '@/lib/clientTasksApi';
import { ClientTaskWindow, type TaskHandlers } from '@/components/client/tasks/ClientTaskWindow';
import { ProfileTaskCards, ProfileTaskCardsLoading, TASK_ICON } from '@/components/client/tasks/ClientTaskParts';
import { kundenGeld } from '@/lib/contractingKunde';
import { loadClientCv } from '@/lib/clientCandidateCv';

// ============================================================================
// Helpers
// ============================================================================

// Platzhalter (blass, nicht ins PDF) kommen als Schalter aus useClientCandidateView, nicht als Textvergleich.

type TFn = (key: string, options?: Record<string, unknown>) => string;

function buildWorkModelLabel(workModel: string, remoteDays: number | null, relocation: boolean | null, t: TFn): string {
  const parts = [workModel];
  if (remoteDays && remoteDays > 0) parts.push(t('detail.remoteDays', { n: remoteDays }));
  if (relocation === true) parts.push(t('detail.relocation'));
  return parts.join(', ');
}


// ============================================================================
// Key Fact Chip
// ============================================================================

/** Am Handy (17.11.2026): Bezeichnung klein über dem Wert, Platzhalter kurz („offen“); ab 640 px wie bisher. */
function KeyFactChip({ icon: Icon, label, value, faded, kurz }: {
  icon: React.ElementType; label: string; value: string; faded?: boolean; kurz?: string;
}) {
  const wert = value || '–';
  return (
    <span className="flex items-center gap-1 max-sm:items-start max-sm:gap-1.5">
      <Icon className={cn("h-3.5 w-3.5 shrink-0 max-sm:mt-0.5", faded ? "text-muted-foreground/50" : "text-muted-foreground")} />
      <span className="contents max-sm:flex max-sm:min-w-0 max-sm:flex-col">
        <span className="text-muted-foreground text-sm max-sm:text-[11px] max-sm:leading-tight">{label}<span className="max-sm:hidden">:</span></span>
        <span className={cn("text-sm font-medium", faded ? "text-muted-foreground/50" : "text-foreground")}>
          {faded && kurz ? <><span className="max-sm:hidden">{wert}</span><span className="sm:hidden">{kurz}</span></> : wert}
        </span>
      </span>
    </span>
  );
}


// ============================================================================
// Main Component
// ============================================================================

export default function CandidateDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const { t: tc } = useTranslation(['clientCandidates', 'candidateTerms']);
  const navigate = useNavigate();
  const location = useLocation();

  const { data: candidateView, loading, error, refetch } = useClientCandidateView(id);
  // Aufgaben dieser Bewerbung (23.10.2026): Karten im Kopf wie im Headhunter-Profil
  const clientTasks = useClientTasksFor(id);
  // Immer oben anfangen: Aus der Bewerberliste blieb sonst deren Scrollstand stehen
  useEffect(() => { window.scrollTo(0, 0); }, [id]);
  const queryClient = useQueryClient();
  // Offene Aufgabe im Fenster; als Objekt gehalten, damit „Erledigt“ stehen bleibt, wenn sie aus der Liste fällt
  const [activeTask, setActiveTask] = useState<ClientTask | null>(null);
  // Aufgabe an ein anderes Fenster übergeben: erledigt, sobald sie aus der Liste verschwindet
  const [delegatedTask, setDelegatedTask] = useState<ClientTask | null>(null);
  const [requestReplaces, setRequestReplaces] = useState<string | null>(null);

  // Ein Zustand für die ganze Seite — gleiche Pillen-/Zuständigkeits-Logik wie die Inbox
  const { data: subState, isLoading: subStateLoading } = useSubmissionState(
    id,
    candidateView?.stage ?? null,
    candidateView?.status ?? null,
    null
  );

  // Einschätzung zur Stelle (Text, ohne Zahl) und Angaben aus dem Gespräch mit dem Headhunter.
  // Keine Prozentzahl beim Kunden (EU AI Act, Entscheidung 09.10.2026).
  const fit = useCandidateFitAssessment(id);
  const { data: insights } = useCandidateInsights(id);
  // Wer den Kandidaten eingereicht hat, und die Fragen des Kunden an ihn.
  const { data: submitter, isLoading: submitterLoading } = useSubmitter(id, candidateView?.jobId);
  const hhName = submitterName(submitter);
  const questions = useClientQuestions(candidateView?.jobId, candidateView?.candidateId);
  const [showFrage, setShowFrage] = useState(false);
  // Großer Kopf scrollt mit; ist er weg, bleibt oben eine schmale Leiste mit Status und Knöpfen.
  const headRef = useRef<HTMLDivElement | null>(null);
  const [headVisible, setHeadVisible] = useState(true);
  useEffect(() => {
    const el = headRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setHeadVisible(e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  });
  const [showAsk, setShowAsk] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  // Original-Lebenslauf: lädt gerade / die Function meldete „keiner da“ (dann grauer Knopf)
  const [cvBusy, setCvBusy] = useState(false);
  const [cvFehlt, setCvFehlt] = useState(false);

  // Team-Kontext: Viewer sind read-only; Mitgliederliste für @-Mentions
  const { organization: myOrg, myRole: myOrgRole } = useMyOrganization();
  const isViewer = myOrgRole === 'viewer';
  const teamQuery = useTeamData(myOrg?.id);
  const teamMembers = (teamQuery.data?.members ?? []).filter((m) => m.status === 'active');
  const memberName = (uid: string) => teamMembers.find((m) => m.user_id === uid)?.full_name ?? null;
  // Wer: Sie selbst, ein Teammitglied mit Namen oder „Ihr Team“ (ältere Anfragen ohne Person: null)
  const vonWem = (uid: string | null): { kind: 'me' | 'member' | 'team'; name: string } | null =>
    !uid ? null : uid === user?.id ? { kind: 'me', name: '' } : memberName(uid) ? { kind: 'member', name: memberName(uid)! } : { kind: 'team', name: '' };

  // DSGVO: Zugriff auf das Kandidatenprofil serverseitig protokollieren
  // (einmal pro Submission und Seitenaufruf, nicht pro Re-Render)
  const loggedAccessRef = useRef<string | null>(null);
  useEffect(() => {
    if (!id || !user || loggedAccessRef.current === id) return;
    loggedAccessRef.current = id;
    supabase
      .rpc('log_candidate_access', { _submission_id: id })
      .then(({ error: rpcError }) => {
        if (rpcError) console.warn('Zugriffs-Log nicht möglich:', rpcError.message);
      });
  }, [id, user]);

  // Comments
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);

  // @-Mention-Vorschläge: greift auf das letzte "@..."-Fragment im Text
  const mentionMatch = newComment.match(/@([\wäöüÄÖÜß-]*)$/);
  const mentionSuggestions = mentionMatch
    ? teamMembers
        .filter(
          (m) =>
            m.user_id !== user?.id &&
            m.full_name &&
            m.full_name.toLowerCase().startsWith(mentionMatch[1].toLowerCase())
        )
        .slice(0, 5)
    : [];

  const applyMention = (fullName: string) => {
    setNewComment((prev) => prev.replace(/@([\wäöüÄÖÜß-]*)$/, `@${fullName} `));
  };

  // Erwähnte Namen im Kommentar farblich hervorheben
  const renderCommentContent = (text: string) => {
    const names = teamMembers.map((m) => m.full_name).filter(Boolean) as string[];
    if (!names.length) return text;
    const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const parts = text.split(new RegExp(`(@(?:${escaped.join('|')}))`, 'g'));
    return parts.map((part, i) =>
      part.startsWith('@') ? (
        <span key={i} className="font-medium text-primary">{part}</span>
      ) : (
        part
      )
    );
  };

  // Dialogs
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showInterviewDialog, setShowInterviewDialog] = useState(false);
  // Feedback nach dem Gespräch: Fenster in der Mitte, für das letzte Gespräch ohne Feedback
  const [feedbackFor, setFeedbackFor] = useState<string | null>(null);
  // Angebot machen (Paket 2): Fenster in der Mitte
  const [showOffer, setShowOffer] = useState(false);
  // Arbeitsvertrag (Paket 3): Fenster öffnet die Vertrags-Box selbst
  // Ein Fenster für alles rund um den Vertrag (24.10.2026): Absicht, Rücksprung von DocuSign, Aufgabe
  const [contractWin, setContractWin] = useState<null | { intent: ContractOpen; returnEvent: string | null; task: ClientTask | null }>(null);
  const setContractOpen = (intent: ContractOpen) => setContractWin({ intent, returnEvent: null, task: null });
  // Angebot: ebenfalls ein Fenster (Gegenwunsch, Frist, Stand)
  const [offerWin, setOfferWin] = useState(false);
  // Gleicher Schlüssel wie Empfehlungskarte und Angebots-Box: ein Abruf für alle
  const { data: offerCtx } = useQuery({
    queryKey: ['offer-context', id],
    queryFn: () => offerApi.context(id!),
    enabled: !!id,
    retry: false,
    staleTime: 15_000,
  });
  const hasRecommendation = !!offerCtx?.recommendation;

  // Job Requirements Query
  const { data: jobReqs } = useQuery({
    queryKey: ['job-requirements-fit', candidateView?.jobId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jobs')
        .select('skills, must_haves, nice_to_haves, salary_min, salary_max, experience_level, location, remote_policy, onsite_required, employment_type')
        .eq('id', candidateView!.jobId)
        .single();
      if (error) throw error;
      return data as {
        skills: string[] | null;
        must_haves: string[] | null;
        nice_to_haves: string[] | null;
        salary_min: number | null;
        salary_max: number | null;
        employment_type: string | null;
        experience_level: string | null;
        location: string | null;
        remote_policy: string | null;
        onsite_required: boolean | null;
      };
    },
    enabled: !!candidateView?.jobId,
  });

  // AI Summary for recommendation
  const { data: aiSummary } = useQuery({
    queryKey: ['client-summary-recommendation', id],
    queryFn: async () => {
      const { data } = await supabase
        .from('candidate_client_summary')
        .select('recommendation, key_selling_points, change_motivation_status')
        .eq('submission_id', id!)
        .maybeSingle();
      return data as {
        recommendation: string;
        key_selling_points: string[];
        change_motivation_status: string;
      } | null;
    },
    enabled: !!id,
  });

  useEffect(() => {
    if (id && user) fetchComments();
  }, [id, user]);

  const fetchComments = async () => {
    try {
      const { data, error } = await supabase
        .from('candidate_comments')
        .select('*')
        .eq('submission_id', id)
        .order('created_at', { ascending: false });
      if (!error && data) setComments(data);
    } catch (error) {
      console.error('Error fetching comments:', error);
    }
  };

  // Notiz speichern; erwähnte Team-Mitglieder erhalten eine Benachrichtigung.
  const addComment = async (content: string, mentionedIds: string[], title = 'Sie wurden in einem Kommentar erwähnt') => {
    if (!user) return;
    let { error } = await supabase
      .from('candidate_comments')
      .insert({ submission_id: id, user_id: user.id, content, mentioned_user_ids: mentionedIds });
    if (error && /mentioned_user_ids/.test(error.message)) {
      // Fallback für noch nicht migrierte DB
      ({ error } = await supabase
        .from('candidate_comments')
        .insert({ submission_id: id, user_id: user.id, content }));
    }
    if (error) throw error;
    if (mentionedIds.length) {
      // Geprüft in der Datenbank (Migration 20261009140000): direkt anlegen durften Kunden Benachrichtigungen nie.
      const { error: notifyError } = await (supabase.rpc as unknown as (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>)(
        'notify_candidate_mention', { p_submission_id: id, p_user_ids: mentionedIds, p_title: title },
      );
      if (notifyError) console.warn('Erwähnung nicht benachrichtigt:', notifyError.message);
    }
  };

  // „Kollegen fragen“: Zugriff auf die Stelle geben, wo er fehlt, dann Notiz mit Erwähnung.
  const askColleagues = async ({ content, mentionedIds, grant }: { content: string; mentionedIds: string[]; grant: TeamMember[] }) => {
    if (!user || !candidateView) return false;
    try {
      if (grant.length) {
        const { error } = await supabase.from('job_collaborators').insert(
          grant.map((m) => ({ job_id: candidateView.jobId, user_id: m.user_id, role: m.role === 'viewer' ? 'viewer' : 'hiring_manager', added_by: user.id })) as never,
        );
        if (error) throw error;
      }
      await addComment(content, mentionedIds, 'Ihre Meinung zu einem Kandidaten ist gefragt');
      fetchComments();
      toast({ title: tc('detail.askSent'), description: tc('detail.askSentHint') });
      return true;
    } catch {
      toast({ title: tc('detail.askError'), variant: 'destructive' });
      return false;
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !user) return;
    setCommentLoading(true);
    try {
      // @-Mentions auflösen: erwähnte Team-Mitglieder erhalten eine Benachrichtigung
      const mentionedIds = teamMembers
        .filter((m) => m.user_id !== user.id && m.full_name && newComment.includes(`@${m.full_name}`))
        .map((m) => m.user_id);
      await addComment(newComment, mentionedIds);
      setNewComment('');
      fetchComments();
      toast({ title: tc('detail.noteSaved') });
    } catch {
      toast({ title: tc('detail.noteError'), variant: 'destructive' });
    } finally {
      setCommentLoading(false);
    }
  };

  // ---------------------------------------------------------------- Kunden-Aufgaben (23.10.2026)
  const taskCardsShown = !isViewer && !!clientTasks.data && (clientTasks.data.tasks.length > 0 || clientTasks.data.waiting.length > 0);
  // Aufgaben oder Stand laden noch: Kopf und Box gleich in der fertigen Form zeigen, statt kurz die
  // alte Entscheidungsbox und danach umzuspringen (29.10.2026). Scheitert der Abruf, bleibt die Box.
  const tasksLoading = !isViewer && clientTasks.isLoading;
  const calmBox = taskCardsShown || tasksLoading || subStateLoading;
  const openTask = (task: ClientTask) => {
    // Feedback hat sein eigenes Fenster mit den vier Wegen
    if (task.kind === 'feedback' && task.ref.interviewId) { setDelegatedTask(task); setFeedbackFor(task.ref.interviewId); return; }
    // Vertrag: eine Aufgabe, ein Fenster (kein Zwischenfenster)
    if (['send_contract', 'docusign_sign', 'contract_signed_check'].includes(task.kind)) { setDelegatedTask(task); setContractWin({ intent: null, returnEvent: null, task }); return; }
    if (['counter', 'offer_overdue'].includes(task.kind)) { setDelegatedTask(task); setOfferWin(true); return; }
    // Angebot machen: gleich das Angebotsfenster, „Erst Frage“ und „Doch absagen“ stehen in seinem Fuß
    if (task.kind === 'make_offer') { setDelegatedTask(task); setShowOffer(true); return; }
    setActiveTask(task);
  };
  // „Läuft bei anderen“: Karten rund um den Vertrag öffnen dasselbe Fenster im Modus „läuft“
  const openWaiting = (key: string) => {
    if (/^(sign-company|docusign-cand|contract-self|contract-undo):/.test(key)) setContractWin({ intent: null, returnEvent: null, task: null });
  };
  const handoff = (fn: () => void) => () => { if (activeTask) setDelegatedTask(activeTask); setActiveTask(null); fn(); };
  const taskHandlers: TaskHandlers = {
    requestInterview: (replaces) => handoff(() => { setRequestReplaces(replaces ?? null); setShowInterviewDialog(true); })(),
    reject: handoff(() => setShowRejectDialog(true)),
    askRecruiter: handoff(() => setShowFrage(true)),
    offer: handoff(() => setShowOffer(true)),
    contract: (open) => handoff(() => setContractWin({ intent: open, returnEvent: null, task: activeTask }))(),
  };
  // ?aufgabe=… aus Kachel, Liste oder Aufgaben-Seite: Fenster direkt öffnen
  const aufgabeParam = new URLSearchParams(location.search).get('aufgabe');
  useEffect(() => {
    if (!aufgabeParam || !clientTasks.data) return;
    const task = clientTasks.data.tasks.find((x) => x.key === aufgabeParam);
    if (task) openTask(task);
    navigate(location.pathname, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aufgabeParam, clientTasks.data]);
  // Stand geändert (Fenster gespeichert) → Aufgaben neu laden
  useEffect(() => { void clientTasks.refetch(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [subState]);
  useEffect(() => {
    if (!delegatedTask || !clientTasks.data) return;
    if (clientTasks.data.tasks.some((x) => x.key === delegatedTask.key)) return;
    const done = delegatedTask;
    setDelegatedTask(null);
    void clientTasksApi.logDone(done, `${done.title} erledigt`).catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: ['client-tasks'] });
    sonnerToast.success(tc('detail.taskDone', { title: done.title }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientTasks.data, delegatedTask]);

  // Loading
  // Gespräch für das Feedback: das jüngste vergangene ohne Feedback
  const feedbackInterviewId = (subState?.interviews ?? []).find((x) =>
    !x.feedback && x.scheduledAt && Date.parse(x.scheduledAt) <= Date.now() && ['scheduled', 'completed', 'no_show'].includes(x.status ?? ''))?.id ?? null;

  // „Noch unsicher“: im Fenster dieses Gesprächs jederzeit entscheiden (02.11.2026)
  const decideInterviewId = (subState?.interviews ?? []).find((x) => feedbackWayOf(x.feedback) === 'unsure')?.id ?? null;

  // Aus Liste, Agenda oder Feedback: Fenster direkt im Profil öffnen (state.open)
  const openRequest = (location.state as { open?: string } | null)?.open ?? null;
  useEffect(() => {
    if (!openRequest || !subState) return;
    if (openRequest === 'feedback') setFeedbackFor(feedbackInterviewId);
    if (openRequest === 'interview') setShowInterviewDialog(true);
    if (openRequest === 'offer') setShowOffer(true);
    if (openRequest === 'reject') setShowRejectDialog(true);
    if (openRequest === 'frage') setShowFrage(true);
    if (openRequest === 'entscheiden') setFeedbackFor(decideInterviewId);
    if (openRequest === 'contract') setContractOpen('contract');
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest, subState]);
  // Erinnerungs-Mail an Tag 7: ?vertrag=melden | verschickt | abgesprungen; Rücksprung von DocuSign: ?vertrag=zurueck
  const vertragParam = new URLSearchParams(location.search).get('vertrag');
  useEffect(() => {
    if (!vertragParam || !subState) return;
    if (['melden', 'verschickt', 'abgesprungen'].includes(vertragParam)) setContractOpen(vertragParam as ContractOpen);
    if (vertragParam === 'offen') setContractOpen(null);
    if (vertragParam === 'zurueck') setContractWin({ intent: null, returnEvent: new URLSearchParams(location.search).get('event') ?? 'signing_complete', task: null });
    navigate(location.pathname, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vertragParam, subState]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="space-y-4 max-w-5xl mx-auto">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-40 w-full" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Error
  if (error || !candidateView) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold">{tc('view.notFound')}</h2>
          <p className="text-muted-foreground mt-2">{error}</p>
          <Button asChild className="mt-4">
            <Link to="/dashboard/candidates">{tc('detail.backToList')}</Link>
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const {
    displayName, identityUnlocked, currentRole, experience, seniority,
    salaryRange, availability, region, workModel, topSkills,
    status, stage, jobTitle, jobId,
    email, phone, cvUrl, linkedinUrl,
    candidateId, submissionId, matchScore, fitLabel, dealProbability, motivationStatus,
    certifications, languageSkills, industryExperience, targetRoles,
    careerGoals, relocationWilling, remoteDaysPreferred,
    keySellingPoints, placeholders: ph,
  } = candidateView;

  const enrichedWorkModel = buildWorkModelLabel(workModel, remoteDaysPreferred, relocationWilling, tc);
  const anonCode = candidateAnonCode(candidateId);
  const fmtSeniority = (s: string) => (s && /^[a-z]/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s);

  const state = subState?.state ?? { key: 'wait_today', tone: 'neutral' as const, turn: 'me' as const };
  // Eingestellt, abgelehnt, zurückgezogen oder abgeschlossen: keine Primäraktion
  // („Interview anfragen“) mehr — Status UND Stage zählen, dazu der Archiv-Zustand.
  const TERMINAL_STATES = ['hired', 'placed', 'rejected', 'client_rejected', 'withdrawn'];
  const isTerminal =
    TERMINAL_STATES.includes(status) || TERMINAL_STATES.includes(stage) || state.key === 'archiv';
  // Stelle besetzt oder geschlossen: keine Entscheidung mehr, Fragen an den Headhunter bleiben möglich
  const jobClosed = subState?.archiveKind === 'stelle_besetzt' || subState?.archiveKind === 'stelle_geschlossen';
  const canAsk = !isViewer && (!isTerminal || jobClosed);
  const primary = primaryActionFor(state.key);
  const PrimaryIcon = primary.icon;
  // Nur „wartet auf Kandidat" nutzt den Pending-Baustein; beim Gegenvorschlag
  // ist der Kunde am Zug und bekommt die Primäraktion „Vorschlag prüfen".
  const isPendingCandidate = state.key === 'wartet_kandidat';
  const iv = insights?.interview ?? null;
  // Contracting: nie Gehalt oder Satz des Kandidaten, sondern der Hinweis (lib/contractingKunde).
  const geld = kundenGeld(jobReqs?.employment_type, iv?.salary_wish ?? salaryRange);
  const gehalt = geld.value;
  const gehaltPlaceholder = jobReqs?.employment_type !== 'freelance' && !iv?.salary_wish && ph.salary;
  const tsd = (n: number) => Math.round(n / 1000);
  const budget = jobReqs?.salary_min || jobReqs?.salary_max
    ? jobReqs.salary_min && jobReqs.salary_max ? tc('detail.budgetRange', { from: tsd(jobReqs.salary_min), to: tsd(jobReqs.salary_max) }) : tc('detail.budget', { value: tsd((jobReqs.salary_min || jobReqs.salary_max)!) })
    : null;
  const verfuegbarGespraech = verfuegbarAus(iv);
  const verfuegbar = verfuegbarGespraech ?? availability;
  const verfuegbarPlaceholder = !verfuegbarGespraech && ph.availability;

  // Lebenslauf (PDF) aus genau den Daten, die der Kunde hier sieht.
  const downloadCv = async () => {
    setPdfBusy(true);
    try {
      // Über die reveal-gated Ansicht wie die Seite selbst (Firmen und Freitext anonym bis zur Freigabe).
      const { data: exps } = await supabase.from('client_candidate_experiences_view').select('job_title, company_name, start_date, end_date, is_current, description').eq('submission_id', submissionId).order('sort_order');
      const jahr = (d: string | null) => (d ? new Date(d).getFullYear() : '?');
      const bytes = await buildClientCandidatePdf({
        code: identityUnlocked ? displayName : anonCode,
        role: currentRole,
        jobTitle,
        anonym: !identityUnlocked,
        facts: [
          { label: tc('detail.facts.seniority'), value: fmtSeniority(seniority), placeholder: ph.seniority },
          { label: tc('detail.facts.experience'), value: experience, placeholder: ph.experience },
          { label: geld.label, value: gehalt, placeholder: gehaltPlaceholder },
          { label: tc('cards.available'), value: verfuegbar, placeholder: verfuegbarPlaceholder },
          { label: tc('detail.facts.region'), value: region, placeholder: ph.region },
          { label: tc('detail.facts.workModel'), value: enrichedWorkModel, placeholder: ph.workModel },
        ].filter((r) => r.value && !r.placeholder).map(({ label, value }) => ({ label, value })),
        gespraech: iv ? [
          iv.change_motivation && { label: tc('cards.whyChange'), value: iv.change_motivation },
          iv.why_now && { label: tc('cards.whyNow'), value: iv.why_now },
          (iv.offer_requirements ?? []).length > 0 && { label: tc('cards.important'), value: (iv.offer_requirements ?? []).map((w) => term(w)).join(', ') },
          fuehrung(iv) && { label: tc('cards.leadership'), value: fuehrung(iv)! },
        ].filter(Boolean) as { label: string; value: string }[] : [],
        werdegang: (exps ?? []).map((e) => ({
          title: e.job_title ?? tc('view.jobFallback'),
          company: identityUnlocked ? e.company_name ?? tc('labels.company') : tc('labels.company'),
          period: `${jahr(e.start_date)} – ${e.is_current ? tc('detail.today') : jahr(e.end_date)}`,
          description: e.description,
        })),
        ausbildung: (insights?.education ?? []).map((e) => [e.degree, e.field_of_study, e.institution, e.graduation_year].filter(Boolean).join(' · ')),
        skills: topSkills,
        sprachen: (languageSkills ?? []).map((l: unknown) => (typeof l === 'string' ? l : [(l as { language?: string }).language, (l as { level?: string }).level].filter(Boolean).join(' '))).filter(Boolean),
      });
      downloadPdf(bytes, tc('detail.pdfFile', { name: identityUnlocked ? displayName : anonCode }));
    } catch (e) {
      console.error('PDF fehlgeschlagen', e);
      toast({ title: tc('detail.pdfError'), variant: 'destructive' });
    } finally {
      setPdfBusy(false);
    }
  };

  // Original-Lebenslauf (04.12.2026): Link von client-candidate-cv, gilt eine Stunde und lädt die Datei herunter.
  // cv_url ist bei neuen Uploads leer und der Speicher für Kunden gesperrt -- darum nicht mehr cvUrl direkt.
  const openOriginalCv = async () => {
    setCvBusy(true);
    const res = await loadClientCv(submissionId);
    setCvBusy(false);
    if ('url' in res) { window.location.assign(res.url); return; }
    // ältere Kandidaten mit externem Link statt Datei
    if (res.reason === 'none' && cvUrl && !cvUrl.includes('/cv-documents/')) { window.open(cvUrl, '_blank', 'noopener'); return; }
    if (res.reason === 'none') { setCvFehlt(true); sonnerToast(tc('detail.cvNone', { name: hhName })); return; }
    sonnerToast.error(tc('detail.cvFailed'));
  };
  const showAgendaLink = ['geplant', 'feedback', 'feedback_nodate', 'interview_phase', 'opted_in'].includes(state.key);
  const nextRoundNo = Number((state.params as { round?: number } | undefined)?.round ?? 2);
  // Angebot über den Headhunter: Schritte stehen in der Angebots-Box, nicht im Hauptknopf
  const offerFlow = ['with_recruiter', 'considering', 'accept_reported', 'countered', 'accepted', 'declined', 'withdrawn'].includes(subState?.offers?.[0]?.status ?? '');
  // Nach der Unterschrift gibt es keine Absage mehr (Paket 3)
  const signedContract = state.key === 'vertrag_unterschrieben';

  const tagMonat = (iso: string) => fmtDayMonth(iso);
  const tageSeit = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
  const lastRejection = subState?.rejections?.[0] ?? null;
  const grundLabel = (c: string | null) => REJECTION_CATEGORIES.find((r) => r.value === c)?.label ?? null;

  const ctxFor = (): string => {
    const k = state.key;
    const hh = hhName;
    // Angefragt: wann und von wem, und wer jetzt dran ist
    const lastIv = subState?.latestInterview;
    if (k === 'wartet_kandidat' && lastIv) {
      const von = vonWem(lastIv.requestedBy);
      const tage = tageSeit(lastIv.createdAt);
      const since = tage === 0 ? tc('detail.since.today') : tage === 1 ? tc('detail.since.yesterday') : tc('detail.since.days', { count: tage });
      return tc(`detail.ctx.requested_${von?.kind ?? 'team'}`, { name: von?.name ?? '', date: tagMonat(lastIv.createdAt), since, hh });
    }
    // Abgelehnt: wann, von wem, welcher Grund
    if (k === 'archiv' && subState?.archiveKind === 'abgelehnt' && lastRejection) {
      const von = vonWem(lastRejection.rejectedBy);
      const grund = grundLabel(lastRejection.reasonCategory);
      return tc(`detail.ctx.rejected_${von?.kind ?? 'team'}${grund ? '_reason' : ''}`, { name: von?.name ?? '', date: tagMonat(lastRejection.createdAt), reason: grund ?? '', hh });
    }
    // Angebot über den Headhunter (Einzelheiten in der Angebots-Box)
    if (k === 'offer_with_hh') return tc('detail.ctx.offer_with_hh', { hh, first: hh.split(' ')[0] });
    if (['offer_accept_reported', 'offer_considering', 'offer_overdue', 'offer_negotiating', 'offer_accepted',
      'vertrag_unterwegs', 'vertrag_bestaetigen', 'vertrag_unterschrieben', 'vertrag_abgelehnt', 'offer_withdrawn'].includes(k)) {
      return tc(`detail.ctx.${k}`, { hh });
    }
    if (k === 'offer_rejected') return tc('detail.ctx.offer_rejected', { name: identityUnlocked ? displayName.split(' ')[0] : tc('detail.theCandidate'), hh });
    // Nach dem Feedback: der gewählte Weg, mit dem Namen des Headhunters
    if (k === 'naechste_runde') return tc('detail.ctx.naechste_runde', { round: nextRoundNo, hh });
    if (k === 'angebot_vorbereiten') return tc(hasRecommendation ? 'detail.ctx.angebot_vorbereiten_rec' : 'detail.ctx.angebot_vorbereiten', { hh });
    if (k === 'unsicher') return tc(questions.data?.messages.length && !questions.data.waiting ? 'detail.ctx.unsicher_answered' : 'detail.ctx.unsicher', { hh });
    if (k === 'wait_today' || k === 'wait_yesterday' || k === 'wait_days') return t('bewerber.detail.ctx.wait_new');
    if (k === 'wait_warn' || k === 'wait_crit') return t('bewerber.detail.ctx.wait_old', { days: (state.params as any)?.days ?? '' });
    if (k === 'archiv' && jobClosed) {
      const kind = subState?.archiveKind === 'stelle_besetzt' ? 'filled' : 'closed';
      return subState?.jobClosedAt
        ? tc(`detail.ctx.job_${kind}_since`, { date: tagMonat(subState.jobClosedAt), hh })
        : tc(`detail.ctx.job_${kind}`, { hh });
    }
    if (k === 'archiv') return t('bewerber.detail.ctx.archiv');
    return t(`bewerber.detail.ctx.${k}`, state.params);
  };

  const runPrimary = () => {
    if (isViewer) return;
    if (primary.run === 'wizard') {
      setShowInterviewDialog(true);
      return;
    }
    if (primary.run === 'feedback') { setFeedbackFor(feedbackInterviewId); return; }
    if (primary.run === 'offer') { setShowOffer(true); return; }
    if (primary.run === 'contract') { setContractOpen('contract'); return; }
    if (primary.run === 'frage') { setShowFrage(true); return; }
    if (primary.run === 'entscheiden') { setFeedbackFor(decideInterviewId); return; }
    navigate(primary.run);
  };

  // Hauptknopf (29.10.2026): Gibt es eine Aufgabe, ist er ihr nächster Schritt, damit Karte und Box
  // dasselbe sagen. Der direkte Klick zählt danach als erledigt (delegatedTask).
  const leadTask = clientTasks.data?.tasks[0] ?? null;
  const runLeadTask = (task: ClientTask) => {
    if (task.kind === 'review' || task.kind === 'expired_request') {
      setDelegatedTask(task);
      setRequestReplaces(task.kind === 'expired_request' ? task.ref.interviewId ?? null : null);
      setShowInterviewDialog(true);
      return;
    }
    if (task.kind === 'make_offer') { setDelegatedTask(task); setShowOffer(true); return; }
    openTask(task);
  };
  // Julia schreibt die Empfehlung: Das Angebot bleibt möglich, ist aber noch nicht der Hauptknopf (02.11.2026)
  const waitingForRec = !leadTask && state.key === 'angebot_vorbereiten' && !hasRecommendation;
  const mainAction = leadTask
    ? { label: taskMainLabel(leadTask.kind), Icon: leadTask.kind === 'review' || leadTask.kind === 'expired_request' ? Calendar : TASK_ICON[leadTask.kind], run: () => runLeadTask(leadTask) }
    : !isTerminal && !isPendingCandidate && !offerFlow
      ? { label: waitingForRec ? tc('detail.offerAnyway') : t(primary.labelKey, state.params), Icon: PrimaryIcon, run: runPrimary }
      // Abgesagt oder zurückgezogen: Es kann ein neues Angebot geben (E8, 02.11.2026)
      : !isTerminal && ['declined', 'withdrawn'].includes(subState?.offers?.[0]?.status ?? '')
        ? { label: tc('detail.newOffer'), Icon: PrimaryIcon, run: () => setShowOffer(true) }
        : null;
  // Bis Aufgaben und Stand da sind: Platzhalter statt eines Knopfs, der gleich wechselt
  const mainLoading = !leadTask && (tasksLoading || subStateLoading);
  // Handy-Leiste (17.11.2026): im Angebot ohne offene Aufgabe das Angebot bzw. den Vertrag öffnen.
  const barAction = mainAction ?? (!isTerminal && offerFlow
    ? subState?.offers?.[0]?.status === 'accepted'
      ? { label: tc('detail.bar.contract'), Icon: FileText, run: () => setContractOpen(null) }
      : { label: tc('detail.bar.offer'), Icon: FileText, run: () => setOfferWin(true) }
    : null);
  // Allgemeine Knopftexte („Öffnen“, „Bestätigen“) brauchen am Handy eine Zeile, worum es geht.
  const barContext = leadTask && leadTask.kind !== 'review' && leadTask.title.trim().toLowerCase() !== (mainAction?.label ?? '').trim().toLowerCase()
    ? leadTask.title
    : null;

  // Verlauf: Einreichung, Interviews und Angebote chronologisch — das Gedächtnis der Bewerbung
  const verlauf: { when: string; label: string }[] = [];
  if (subState?.submittedAt) verlauf.push({ when: subState.submittedAt, label: submitter?.name ? tc('detail.verlauf.submittedBy', { name: submitter.name }) : t('bewerber.detail.verlauf_submitted') });
  for (const iv of subState?.interviews ?? []) {
    const von = vonWem(iv.requestedBy);
    verlauf.push({ when: iv.createdAt, label: von ? tc(`detail.verlauf.requested_${von.kind}`, { name: von.name }) : t('bewerber.detail.verlauf_iv_requested') });
    if (iv.scheduledAt) {
      const past = new Date(iv.scheduledAt).getTime() < Date.now();
      verlauf.push({
        when: iv.scheduledAt,
        label:
          past && (iv.status === 'scheduled' || iv.status === 'completed')
            ? t('bewerber.detail.verlauf_iv_completed')
            : t('bewerber.detail.verlauf_iv_scheduled', {
                time: fmtTime(iv.scheduledAt),
              }),
      });
    }
    if (iv.cancelledAt) verlauf.push({ when: iv.cancelledAt, label: t('bewerber.detail.verlauf_iv_cancelled') });
    if (iv.status === 'declined') verlauf.push({ when: iv.createdAt, label: t('bewerber.detail.verlauf_iv_declined') });
  }
  for (const o of subState?.offers ?? []) {
    if (o.createdAt) verlauf.push({ when: o.createdAt, label: t('bewerber.detail.verlauf_offer_created') });
    if (o.sentAt) verlauf.push({ when: o.sentAt, label: t('bewerber.detail.verlauf_offer_sent') });
  }
  for (const r of subState?.rejections ?? []) {
    const von = vonWem(r.rejectedBy);
    const grund = REJECTION_CATEGORIES.find((c) => c.value === r.reasonCategory)?.label;
    verlauf.push({ when: r.createdAt, label: `${tc(`detail.verlauf.rejected${von ? `_${von.kind}` : ''}`, { name: von?.name ?? '' })}${grund ? ` · ${grund}` : ''}` });
  }
  for (const m of questions.data?.messages ?? []) {
    verlauf.push({ when: m.createdAt, label: m.mine ? tc('detail.verlauf.asked') : tc('detail.verlauf.answered', { name: hhName }) });
  }
  if (subState?.latestInterview?.status === 'pending_response') {
    verlauf.push({ when: new Date().toISOString(), label: t('bewerber.detail.verlauf_iv_pending') });
  }
  verlauf.sort((a, b) => new Date(a.when).getTime() - new Date(b.when).getTime());

  return (
    <DashboardLayout>
      {/* Back navigation */}
      <Link
        to="/dashboard/candidates"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        {t('bewerber.detail.back')}
      </Link>

      {/* Handy (17.11.2026): Entscheidung fest unten über dem Menü, von Anfang an sichtbar.
          Zeigt den Schritt, der gerade dran ist, dazu „Ablehnen“; die Knöpfe in der Seite fallen dort weg. */}
      {!isViewer && (barAction || mainLoading || (!isTerminal && !signedContract)) && (
        <div className="fixed inset-x-0 bottom-[var(--handy-leiste,0px)] z-30 border-t bg-card/95 px-4 py-2.5 backdrop-blur md:hidden">
          {barContext && <p className="mb-1.5 truncate text-xs text-muted-foreground">{barContext}</p>}
          <div className="flex gap-2">
            {mainLoading ? (
              <Skeleton className="h-10 flex-[1.4] rounded-md" />
            ) : barAction && (
              <Button variant={waitingForRec ? 'outline' : 'default'} onClick={barAction.run} className="h-10 min-w-0 flex-[1.4] gap-1.5"
                data-tour={barAction === mainAction ? 'candidate.main' : undefined}>
                <barAction.Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{barAction.label}</span>
              </Button>
            )}
            {!isTerminal && !signedContract && !subStateLoading && (
              <Button variant="outline" className="h-10 min-w-0 flex-1 gap-1.5" onClick={() => setShowRejectDialog(true)}>
                <X className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('bewerber.actions.reject')}</span>
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="space-y-4 max-w-5xl max-md:pb-16">
        {/* ================================================================ */}
        {/* ZONE 1 — WER & WIE GUT (bleibt beim Scrollen sichtbar)           */}
        {/* ================================================================ */}
        {/* Schmale Leiste beim Scrollen: nimmt keinen Platz ein, solange der Kopf sichtbar ist */}
        <div
          className={cn(
            // Am Handy übernimmt die feste Leiste unten (17.11.2026)
            'sticky top-16 z-30 -mb-[52px] h-[52px] transition-opacity max-md:hidden',
            headVisible ? 'pointer-events-none opacity-0' : 'opacity-100',
          )}
          aria-hidden={headVisible}
        >
          <div className="flex h-full items-center gap-3 rounded-xl border bg-card/95 px-4 shadow-md backdrop-blur">
            {/* Am Handy nur Name und Hauptknopf, sonst ragt die Leiste über den Rand (16.11.2026) */}
            <span className="min-w-0 truncate font-semibold sm:shrink-0">{identityUnlocked ? displayName : currentRole || anonCode}</span>
            {subStateLoading ? <Skeleton className="h-5 w-32 rounded-full shrink-0 max-sm:hidden" /> : <StatePill state={state} archiveKind={subState?.archiveKind} className="shrink-0 max-sm:hidden" />}
            <span className="hidden lg:inline min-w-0 text-sm text-muted-foreground truncate">{tc('card.for', { job: jobTitle })}</span>
            <div className="ml-auto flex items-center gap-1.5 shrink-0">
              {!isViewer && !mainLoading && mainAction && (
                <Button size="sm" onClick={mainAction.run} className="gap-1.5 h-8">
                  <mainAction.Icon className="h-3.5 w-3.5" />
                  {mainAction.label}
                </Button>
              )}
              {!isViewer && !isTerminal && !signedContract && !subStateLoading && (
                <Button variant="outline" size="sm" className="h-8 text-muted-foreground max-sm:hidden" onClick={() => setShowRejectDialog(true)}>
                  {t('bewerber.actions.reject')}
                </Button>
              )}
              {canAsk && (
                <Button variant="ghost" size="sm" className="h-8 text-muted-foreground max-sm:hidden" onClick={() => setShowFrage(true)}>
                  {tc('preview.askHh', { name: hhName })}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* data-tour: Ziele des Kunden-Rundgangs (lib/clientGuide.ts) */}
        <div ref={headRef}>
          <div className="rounded-xl border bg-card shadow-md p-4 sm:p-5" data-tour="candidate.head">
            {/* Raster (16.11.2026): am Handy stehen die Kontakt-Knöpfe unter Bild und Name, ab sm rechts daneben */}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              <div className="relative shrink-0" data-tour="candidate.avatar">
                <Avatar className="h-14 w-14 ring-2 ring-primary/20">
                  <AvatarFallback className={cn(
                    'text-lg font-semibold',
                    identityUnlocked
                      ? 'bg-gradient-to-br from-primary to-primary/80 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  )}>
                    {identityUnlocked
                      ? displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
                      : <User className="h-6 w-6" />}
                  </AvatarFallback>
                </Avatar>
                {!identityUnlocked && (
                  <div className="absolute -bottom-0.5 -right-0.5 h-5 w-5 bg-muted rounded-full border-2 border-background flex items-center justify-center">
                    <Lock className="h-3 w-3 text-muted-foreground" />
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl md:text-2xl font-bold truncate" data-tour="candidate.name">
                    {/* Apple-Stil (22.11.2026): ohne Namen ist die Rolle die Überschrift, die Kennung steht leise darunter. */}
                    {identityUnlocked ? displayName : currentRole || anonCode}
                  </h1>
                  {!identityUnlocked && <Lock className="h-4 w-4 text-muted-foreground shrink-0" />}
                  {subStateLoading ? <Skeleton className="h-5 w-32 rounded-full" /> : <StatePill state={state} archiveKind={subState?.archiveKind} />}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-muted-foreground">
                  <span className={identityUnlocked ? 'font-medium text-foreground' : undefined}>{identityUnlocked || !currentRole ? currentRole : anonCode}</span>
                  <span className="text-border">·</span>
                  <span>{tc('card.for', { job: jobTitle })}</span>
                </div>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  {identityUnlocked
                    ? t('bewerber.detail.unlocked_hint', { code: anonCode })
                    : t('bewerber.detail.locked_hint', { code: anonCode })}
                </p>
              </div>

              {/* Kontaktleiste — nur nach Freigabe; vorher erklärt die Hinweiszeile den Zustand */}
              {identityUnlocked && (
                <div className="col-span-2 flex items-center gap-1.5 sm:col-span-1">
                  {phone && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => window.location.href = `tel:${phone}`}>
                          <Phone className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{phone}</TooltipContent>
                    </Tooltip>
                  )}
                  {email && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => window.location.href = `mailto:${email}`}>
                          <Mail className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{email}</TooltipContent>
                    </Tooltip>
                  )}
                  {linkedinUrl && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => window.open(linkedinUrl, '_blank')}>
                          <Linkedin className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>LinkedIn</TooltipContent>
                    </Tooltip>
                  )}
                  {!cvFehlt ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="outline" size="icon" className="h-8 w-8" aria-label={tc('detail.cvOriginal')} onClick={() => void openOriginalCv()} disabled={cvBusy}>
                          {cvBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{tc('detail.cvOriginal')}</TooltipContent>
                    </Tooltip>
                  ) : (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        {/* span: ein deaktivierter Knopf zeigt sonst keinen Tooltip */}
                        <span tabIndex={0}>
                          <Button variant="outline" size="icon" className="h-8 w-8 opacity-40 cursor-not-allowed" disabled>
                            <FileText className="h-3.5 w-3.5" />
                          </Button>
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>{tc('detail.cvNone', { name: hhName })}</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              )}
            </div>

            {/* Fakten */}
            <div className="mt-4 pt-3 border-t flex flex-wrap items-center gap-x-4 gap-y-1.5 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-2.5" data-tour="candidate.facts">
              <KeyFactChip icon={GraduationCap} label={tc('detail.facts.seniority')} value={fmtSeniority(seniority)} faded={ph.seniority} kurz={tc('detail.factShort.open')} />
              <KeyFactChip icon={Briefcase} label={tc('detail.facts.experience')} value={experience} faded={ph.experience} kurz={tc('detail.factShort.open')} />
              <KeyFactChip icon={Banknote} label={geld.label} value={gehalt ?? ''} faded={gehaltPlaceholder} kurz={tc('detail.factShort.interview')} />
              {budget && <KeyFactChip icon={Banknote} label={tc('detail.facts.yourJob')} value={budget} />}
              <KeyFactChip icon={Clock} label={tc('cards.available')} value={verfuegbar} faded={verfuegbarPlaceholder} kurz={tc('detail.factShort.open')} />
              <KeyFactChip icon={MapPin} label={tc('detail.facts.region')} value={region} faded={ph.region} kurz={tc('detail.factShort.open')} />
              <KeyFactChip icon={Globe} label={tc('detail.facts.workModel')} value={enrichedWorkModel} faded={ph.workModel} kurz={tc('detail.factShort.open')} />
            </div>

            {/* Skills */}
            <div className="flex flex-wrap items-center gap-1 mt-3">
              {topSkills.slice(0, 8).map((skill: string, idx: number) => (
                <Badge key={idx} variant="secondary" className="text-[10px] px-1.5 py-0 h-5 font-normal">
                  {skill}
                </Badge>
              ))}
              {topSkills.length > 8 && (
                <span className="text-[10px] text-muted-foreground ml-0.5">{tc('detail.moreSkills', { count: topSkills.length - 8 })}</span>
              )}
            </div>

            {/* Wer den Kandidaten eingereicht hat; beim Laden ein Platzhalter in Zeilenhöhe, damit nichts nachrutscht */}
            {submitterLoading && (
              <div className="mt-3 pt-3 border-t flex items-center gap-2.5" aria-busy="true">
                <Skeleton className="h-7 w-7 rounded-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            )}
            {submitter && (
              <div className="mt-3 pt-3 border-t flex items-center gap-2.5" data-tour="candidate.submitter">
                <Avatar className="h-7 w-7">
                  {submitter.photo && <AvatarImage src={submitter.photo} alt="" />}
                  <AvatarFallback className="bg-primary/10 text-[11px] text-primary">{initialsOf(hhName)}</AvatarFallback>
                </Avatar>
                <p className="text-sm text-muted-foreground flex-1 min-w-0">
                  {tc('preview.submittedBy')} {submitter.partnerNumber ? (
                    <a href={`/partner/${submitter.partnerNumber}`} target="_blank" rel="noreferrer" title={tc('preview.partnerPage')} className="font-medium text-foreground hover:underline">{hhName}</a>
                  ) : <span className="font-medium text-foreground">{hhName}</span>}
                  {submitter.company ? ` · ${submitter.company}` : ' · Headhunter'}
                  {submitter.tierLabel ? ` · ${submitter.tierLabel}` : ''}
                  {subState?.submittedAt ? ` · ${tc('detail.onDate', { date: fmtDate(subState.submittedAt) })}` : ''}
                </p>
                {canAsk && (
                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setShowFrage(true)}>
                    {tc('detail.askQuestion')}
                  </Button>
                )}
              </div>
            )}

            {/* Ihre Aufgaben · läuft bei anderen (wie „AUFGABEN“ im Headhunter-Profil) */}
            {/* Steht auch ohne Aufgabe („Gerade nichts für Sie zu tun“), damit der Kopf nach dem Laden nicht schrumpft */}
            {!isViewer && (tasksLoading || clientTasks.data) && (
              <div className="mt-3 border-t pt-3" data-tour="candidate.tasks">
                {clientTasks.data
                  ? <ProfileTaskCards tasks={clientTasks.data.tasks} waiting={clientTasks.data.waiting} onOpen={openTask} onOpenWaiting={(w) => openWaiting(w.key)} />
                  : <ProfileTaskCardsLoading />}
              </div>
            )}
          </div>
        </div>

        {/* ================================================================ */}
        {/* ZONE 2 — WAS JETZT                                               */}
        {/* ================================================================ */}
        {/* Mit Aufgaben-Karten im Kopf (23.10.2026) wird die Box zur schlichten Werkzeugzeile: der Satz steht
            dann in der Karte. Ab 29.10.2026 alle Knöpfe in einer Zeile: links entscheiden (Hauptknopf =
            nächster Schritt der Karte, Ablehnen), rechts Werkzeuge. Fragen gehen über „Frage stellen“ im Kopf. */}
        <div className={cn(
          'rounded-xl border p-4',
          calmBox ? 'bg-transparent' :
          state.tone === 'warn' ? 'bg-warning/10 border-warning/20' :
          state.tone === 'crit' ? 'bg-destructive/10 border-destructive/20' :
          'bg-muted/30'
        )}>
          {!calmBox && <p className="text-sm mb-3">{ctxFor()}</p>}
          <div className={cn('flex flex-wrap items-center gap-2', calmBox && !waitingForRec && 'lg:flex-nowrap')}>
            {isViewer && (
              <Badge variant="outline" className="gap-1 text-xs text-muted-foreground">
                <Lock className="h-3 w-3" /> {t('bewerber.detail.readonly')}
              </Badge>
            )}
            {!isViewer && (mainLoading ? (
              <Skeleton className="h-9 w-40 rounded-md" />
            ) : mainAction ? (
              <Button size="sm" variant={waitingForRec ? 'outline' : 'default'} onClick={mainAction.run} className="gap-1.5 max-md:hidden" data-tour="candidate.main">
                <mainAction.Icon className="h-3.5 w-3.5" />
                {mainAction.label}
              </Button>
            ) : !isTerminal && isPendingCandidate && (
              <PendingRequestStatus submissionId={submissionId} jobTitle={jobTitle} compact={taskCardsShown} />
            ))}
            {!isViewer && !isTerminal && !calmBox && state.key === 'naechste_runde' && (
              <Button variant="outline" size="sm" onClick={() => setShowOffer(true)}>{tc('detail.offerDirect')}</Button>
            )}
            {!isViewer && !isTerminal && (!calmBox || waitingForRec) && state.key === 'angebot_vorbereiten' && (
              <Button variant="outline" size="sm" onClick={() => setShowInterviewDialog(true)}>{t('bewerber.actions.plan_next_round', { round: nextRoundNo })}</Button>
            )}
            {!isViewer && !isTerminal && subState?.offers?.[0]?.status === 'declined' && (
              <Button asChild variant="outline" size="sm"><Link to="/dashboard/candidates">{tc('detail.otherCandidates')}</Link></Button>
            )}
            {!isViewer && !isTerminal && !signedContract && (subStateLoading ? (
              <Skeleton className="h-9 w-24 rounded-md" />
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-muted-foreground max-md:hidden"
                onClick={() => setShowRejectDialog(true)}
              >
                <X className="h-3.5 w-3.5" />
                {t('bewerber.actions.reject')}
              </Button>
            ))}
            {!isViewer && !isTerminal && !calmBox && showAgendaLink && (
              <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                <Link to="/dashboard/interviews">{t('bewerber.detail.agenda')}</Link>
              </Button>
            )}
            <div className="flex items-center gap-2 lg:ml-auto">
              <Button variant="ghost" size="sm" className="text-muted-foreground gap-1.5" onClick={() => void downloadCv()} disabled={pdfBusy}>
                {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                {tc('detail.cvPdf')}
              </Button>
              {!isViewer && user && (
                <Button variant="ghost" size="sm" className="text-muted-foreground gap-1.5" onClick={() => setShowAsk(true)} data-tour="candidate.ask">
                  <Users className="h-3.5 w-3.5" />
                  {tc('detail.askColleagues')}
                </Button>
              )}
            </div>
          </div>
          {offerFlow && !isViewer && (subState?.offers?.[0]?.status === 'accepted'
            ? <ContractTimeline submissionId={submissionId} onOpen={() => setContractOpen(null)} />
            : <OfferStand submissionId={submissionId} onOpen={() => setOfferWin(true)}
                standShownElsewhere={(clientTasks.data?.waiting ?? []).some((w) => /^offer-(wait|confirm):/.test(w.key))} />
          )}
        </div>

        {!isViewer && !isTerminal && <RecommendationCard submissionId={submissionId} />}

        {/* ================================================================ */}
        {/* ZONE 3+4 — PASSUNG (links) · WERDEGANG & PROFIL (rechts)         */}
        {/* Nebeneinander, damit der Werdegang ohne Scrollen sichtbar ist    */}
        {/* ================================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Links: Gespräch mit dem Headhunter, darunter die Einschätzung (Text, immer offen) */}
          <div className="space-y-4" data-tour="candidate.talk">
            {candidateView.recruiterNotes?.trim() && (
              <Card>
                <CardContent className="p-5">
                  <h3 className="mb-3 text-[15px] font-semibold tracking-tight">{tc('preview.recommendation', { name: hhName })}</h3>
                  <p className="text-sm leading-6">{tc('preview.quote', { text: candidateView.recruiterNotes.trim() })}</p>
                </CardContent>
              </Card>
            )}
            <InterviewInsightsCard interview={iv} recruiterNotes={null} recruiterName={submitter?.name ?? null} contracting={jobReqs?.employment_type === 'freelance'} />
            <FitTextCard fit={fit} />
            <MussKriterienCard assessment={fit.assessment} />
          </div>

          <div className="space-y-4">
          <Card data-tour="candidate.career">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                {t('bewerber.detail.career')}
                {!identityUnlocked && (
                  <span className="text-[10px] font-normal text-muted-foreground flex items-center gap-1 ml-auto">
                    <Lock className="h-3 w-3" />
                    {t('bewerber.detail.companies_after_optin')}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CandidateExperienceTimeline
                candidateId={candidateId}
                submissionId={submissionId}
                anonymized={!identityUnlocked}
                empty={{
                  title: tc('detail.careerEmptyTitle'),
                  text: tc('detail.careerEmptyText'),
                  action: (
                    <Button variant="outline" size="sm" className="gap-1.5 max-sm:h-auto max-sm:w-full max-sm:whitespace-normal max-sm:py-2" onClick={() => setShowFrage(true)}>
                      <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                      {/* Handy: nur der Vorname, damit der Knopf in eine Zeile passt */}
                      <span className="max-sm:hidden">{tc('detail.careerAsk', { name: hhName })}</span>
                      <span className="sm:hidden">{tc('detail.careerAsk', { name: submitter?.name?.trim() ? hhName.split(' ')[0] : hhName })}</span>
                    </Button>
                  ),
                }}
              />
            </CardContent>
          </Card>

          <EducationCard education={insights?.education ?? []} />

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">{t('bewerber.detail.profile')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {industryExperience.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">{t('bewerber.detail.branchen')}</p>
                  <div className="flex flex-wrap gap-1">
                    {industryExperience.map((ie, idx) => (
                      <Badge key={idx} variant="outline" className="border-transparent bg-secondary text-[10px] font-normal text-muted-foreground">{term(ie)}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {targetRoles.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">{t('bewerber.detail.zielrollen')}</p>
                  <div className="flex flex-wrap gap-1">
                    {targetRoles.map((tr, idx) => (
                      <Badge key={idx} variant="outline" className="border-transparent bg-secondary text-[10px] font-normal text-muted-foreground">{term(tr)}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {languageSkills.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">{t('bewerber.detail.sprachen')}</p>
                  <div className="flex flex-wrap gap-1">
                    {languageSkills.map((ls, idx) => (
                      <Badge key={idx} variant="outline" className="border-transparent bg-secondary text-[10px] font-normal text-muted-foreground">
                        {ls.level ? `${term(ls.language)} (${term(ls.level)})` : term(ls.language)}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {certifications.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">{t('bewerber.detail.zertifikate')}</p>
                  <div className="flex flex-wrap gap-1">
                    {certifications.map((cert, idx) => (
                      <Badge key={idx} variant="outline" className="text-[10px] font-normal text-amber-600 border-amber-400/50">{cert}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {careerGoals && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">{t('bewerber.detail.karriereziele')}</p>
                  <p className="text-xs text-muted-foreground">{careerGoals}</p>
                </div>
              )}
              {identityUnlocked ? (
                !cvFehlt ? (
                  <Button variant="outline" size="sm" className="w-full" onClick={() => void openOriginalCv()} disabled={cvBusy}>
                    {cvBusy ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 mr-1.5" />}
                    {tc('detail.cvOriginal')}
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <FileText className="mt-px h-3.5 w-3.5 shrink-0" />
                    {tc('detail.cvNone', { name: hhName })}
                  </p>
                )
              ) : (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  {t('bewerber.detail.cv_locked')}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Fragen an den Headhunter */}
          {submitter && (
            <Card>
              <CardContent className="p-5">
                <h3 className="mb-3 text-[15px] font-semibold tracking-tight">{tc('detail.questionsTo', { name: hhName })}</h3>
                {(questions.data?.messages.length ?? 0) > 0 ? (
                  <QuestionThreadList messages={questions.data!.messages} name={hhName} />
                ) : (
                  <p className="text-sm text-muted-foreground">{tc('detail.noQuestions', { name: hhName })}</p>
                )}
                {!isViewer && !isTerminal && (
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowFrage(true)}>
                    {tc('detail.askQuestion')}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
          </div>
        </div>

        {/* ================================================================ */}
        {/* ZONE 5 — VERLAUF                                                 */}
        {/* ================================================================ */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              {t('bewerber.detail.verlauf')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {verlauf.length === 0 ? (
              <p className="text-xs text-muted-foreground">–</p>
            ) : (
              <div className="space-y-2.5">
                {verlauf.map((e, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-muted-foreground/40 shrink-0" />
                    <div>
                      <span className="text-[11px] text-muted-foreground/70">
                        {fmtDate(e.when)}
                      </span>
                      <p className="text-sm leading-tight">{e.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ================================================================ */}
        {/* NOTIZEN                                                          */}
        {/* ================================================================ */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
              {t('bewerber.notes.title')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Textarea
                placeholder={teamMembers.length > 1 ? tc('detail.notePlaceholderMention') : tc('detail.notePlaceholder')}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="min-h-[60px] text-sm"
              />
              {mentionSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-lg border bg-popover shadow-md">
                  {mentionSuggestions.map((m) => (
                    <button
                      key={m.user_id}
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                      onClick={() => applyMention(m.full_name!)}
                    >
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="flex-1 truncate">{m.full_name}</span>
                      <span className="text-xs text-muted-foreground">{['owner', 'admin', 'hr', 'hiring_manager', 'viewer', 'finance'].includes(m.role) ? tc(`ask.roles.${m.role}`) : m.role}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Button
              onClick={handleAddComment}
              disabled={!newComment.trim() || commentLoading}
              size="sm"
              variant="outline"
              className="ml-auto flex"
            >
              {commentLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              {t('bewerber.notes.save')}
            </Button>
            <p className="text-[10px] text-muted-foreground/60">{t('bewerber.notes.visibility')}</p>

            {comments.length > 0 && (
              <ScrollArea className="max-h-48">
                <div className="space-y-2 pt-2">
                  {comments.map((comment) => (
                    <div key={comment.id} className="p-2.5 bg-muted/50 rounded-lg">
                      <p className="text-sm">{renderCommentContent(comment.content)}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {memberName(comment.user_id) ? `${memberName(comment.user_id)} · ` : ''}
                        {`${fmtDate(comment.created_at)} ${fmtTime(comment.created_at)}`}
                      </p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Footer-Hinweis nur solange die Identität gesperrt ist; EU-AI-Act-Hinweis steht in der Fit-Analyse */}
        {!identityUnlocked && (
          <p className="text-xs text-muted-foreground/60 text-center py-3">
            {tc('detail.anonFooter')}
          </p>
        )}
      </div>

      {/* Dialogs */}
      {user && (
        <AskColleaguesDialog
          open={showAsk}
          onOpenChange={setShowAsk}
          members={teamMembers as TeamMember[]}
          currentUserId={user.id}
          organizationId={myOrg?.id ?? null}
          jobId={jobId}
          jobTitle={jobTitle}
          onSend={askColleagues}
        />
      )}
      <FrageSheet
        open={showFrage}
        onOpenChange={setShowFrage}
        submitter={submitter}
        submissionId={submissionId}
        jobId={jobId}
        candidateId={candidateId}
        jobTitle={jobTitle}
        code={anonCode}
        role={currentRole}
        identityUnlocked={identityUnlocked}
        noticeFallback={candidateView.noticePeriod ?? availability}
      />
      <RejectionDialog
        open={showRejectDialog}
        onOpenChange={setShowRejectDialog}
        notice={offerFlow && ['with_recruiter', 'considering', 'accept_reported', 'countered'].includes(subState?.offers?.[0]?.status ?? '') ? tc('detail.rejectWithdrawsOffer') : undefined}
        submission={{
          id: submissionId,
          // Vor der Freigabe das Kürzel wie im Profil, nicht „Kandidat #…“ (17.11.2026)
          candidate: { id: candidateId, full_name: identityUnlocked ? displayName : anonCode, email: email || '' },
          job: { id: jobId, title: jobTitle, company_name: '' }
        }}
        onSuccess={() => { setShowRejectDialog(false); refetch(); }}
      />

      <InterviewRequestDialog
        open={showInterviewDialog}
        onOpenChange={setShowInterviewDialog}
        submissionId={submissionId}
        replacesInterviewId={requestReplaces}
        onSent={() => { setShowInterviewDialog(false); setRequestReplaces(null); refetch(); }}
      />

      {/* Angebot: ein Fenster (24.10.2026) */}
      <OfferTaskWindow submissionId={submissionId} open={offerWin} onOpenChange={setOfferWin}
        onAdjust={() => setShowOffer(true)} onReject={() => setShowRejectDialog(true)} onContract={() => setContractOpen(null)} />

      {/* Arbeitsvertrag: ein Fenster für alles (24.10.2026) */}
      <ContractTaskWindow submissionId={submissionId} open={!!contractWin} onOpenChange={(o) => { if (!o) setContractWin(null); }}
        intent={contractWin?.intent ?? null} returnEvent={contractWin?.returnEvent ?? null} task={contractWin?.task ?? null} />

      {/* Aufgaben-Fenster (23.10.2026) */}
      <ClientTaskWindow task={activeTask} open={!!activeTask} onOpenChange={(o) => { if (!o) setActiveTask(null); }} handlers={taskHandlers} recruiterName={hhName} />

      <OfferDialog submissionId={submissionId} open={showOffer} onOpenChange={setShowOffer} onSent={() => refetch()}
        onAsk={() => setShowFrage(true)} onReject={() => setShowRejectDialog(true)} />

      <FeedbackDialog
        interviewId={feedbackFor}
        open={!!feedbackFor}
        onOpenChange={(o) => !o && setFeedbackFor(null)}
        candidateName={identityUnlocked ? displayName : anonCode}
        onSaved={() => refetch()}
        context={clientTasks.data?.tasks.find((x) => x.kind === 'feedback' && x.ref.interviewId === feedbackFor)?.context ?? null}
        onNext={(way) => {
          if (way === 'next_round') setShowInterviewDialog(true);
          if (way === 'offer') setShowOffer(true);
          if (way === 'reject') setShowRejectDialog(true);
        }}
      />
    </DashboardLayout>
  );
}
