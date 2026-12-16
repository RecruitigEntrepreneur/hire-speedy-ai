import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import { loginPathFor } from "@/lib/recruiterLogin";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";

// Client Dashboard pages
import ClientDashboard from "./pages/dashboard/ClientDashboard";
import ClientInterviews from "./pages/dashboard/ClientInterviews";
import JobsList from "./pages/dashboard/JobsList";
import CreateJob from "./pages/dashboard/CreateJob";
import ClientJobDetail from "./pages/dashboard/ClientJobDetail";
import CandidateDetail from "./pages/dashboard/CandidateDetail";
import ClientBewerberPage from "./pages/dashboard/ClientBewerberPage";
import ClientAufgaben from "./pages/dashboard/ClientAufgaben";
import ClientTour from "./pages/dashboard/ClientTour";
import RecruiterTour from "./pages/recruiter/RecruiterTour";
import ClientBesetzungen from "./pages/dashboard/ClientBesetzungen";
import ClientMessages from "./pages/dashboard/ClientMessages";
import ClientSettings from "./pages/dashboard/ClientSettings";
import ClientIntake from "./pages/dashboard/ClientIntake";
import ClientRechnungen from "./pages/dashboard/ClientRechnungen";
import DataPrivacy from "./pages/dashboard/DataPrivacy";

// Recruiter pages
import RecruiterDashboard from "./pages/recruiter/RecruiterDashboard";
import RecruiterJobs from "./pages/recruiter/RecruiterJobs";
import JobDetail from "./pages/recruiter/JobDetail";
import RecruiterCandidates from "./pages/recruiter/RecruiterCandidates";
import RecruiterSubmissions from "./pages/recruiter/RecruiterSubmissions";
import RecruiterEarnings from "./pages/recruiter/RecruiterEarnings";
import RecruiterAnalytics from "./pages/recruiter/RecruiterAnalytics";
import RecruiterNotifications from "./pages/recruiter/RecruiterNotifications";
import RecruiterMessages from "./pages/recruiter/RecruiterMessages";
import RecruiterProfile from "./pages/recruiter/RecruiterProfile";
import RecruiterLiga from "./pages/recruiter/RecruiterLiga";
import RecruiterSettings from "./pages/recruiter/RecruiterSettings";
import RecruiterHeute from "./pages/recruiter/RecruiterHeute";
import RecruiterInterviews from "./pages/recruiter/RecruiterInterviews";
import RecruiterTalentPool from "./pages/recruiter/RecruiterTalentPool";
import RecruiterIntegrations from "./pages/recruiter/RecruiterIntegrations";
import RecruiterCandidateDetail from "./pages/recruiter/RecruiterCandidateDetail";
import SubmissionDetail from "./pages/recruiter/SubmissionDetail";

// Integration pages
import IntegrationSettings from "./pages/dashboard/IntegrationSettings";

// Organization pages
import TeamManagement from "./pages/organization/TeamManagement";
import AcceptInvite from "./pages/organization/AcceptInvite";

// Reference pages
import ProvideReference from "./pages/reference/ProvideReference";

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminZentrale from "./pages/admin/AdminZentrale";
import AdminKunden from "./pages/admin/AdminKunden";
import AdminKundenakte from "./pages/admin/AdminKundenakte";
import AdminKundenBereich from "./pages/admin/AdminKundenBereich";
import AdminFirmenPruefen from "./pages/admin/AdminFirmenPruefen";
import AdminHeadhunterBereich from "./pages/admin/AdminHeadhunterBereich";
import AdminVermittlungBereich from "./pages/admin/AdminVermittlungBereich";
import AdminGeldBereich from "./pages/admin/AdminGeldBereich";
import AdminAuswertungBereich from "./pages/admin/AdminAuswertungBereich";
import AdminSystemBereich from "./pages/admin/AdminSystemBereich";
import AdminClients from "./pages/admin/AdminClients";
import AdminRecruiters from "./pages/admin/AdminRecruiters";
import AdminRecruiterCase from "./pages/admin/AdminRecruiterCase";
import AdminJobs from "./pages/admin/AdminJobs";
import AdminCandidates from "./pages/admin/AdminCandidates";
import AdminInterviews from "./pages/admin/AdminInterviews";
import AdminVertraege from "./pages/admin/AdminVertraege";
import AdminBesetzungen from "./pages/admin/AdminBesetzungen";
import AdminPaketeKonditionen from "./pages/admin/AdminPaketeKonditionen";
import AdminZusammenarbeit from "./pages/admin/AdminZusammenarbeit";
import AdminActivity from "./pages/admin/AdminActivity";
import AdminFraud from "./pages/admin/AdminFraud";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import AdminWebsite from "./pages/admin/AdminWebsite";
import AdminNutzung from "./pages/admin/AdminNutzung";
import AdminDealHealth from "./pages/admin/AdminDealHealth";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminDemoTermine from "./pages/admin/AdminDemoTermine";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminFeedback from "./pages/admin/AdminFeedback";
import AdminLiga from "./pages/admin/AdminLiga";
import AdminFeedbackTicket from "./pages/admin/AdminFeedbackTicket";
import OutreachSlim from "./pages/admin/OutreachSlim";
import CompanyDetail from "./pages/admin/CompanyDetail";
import AdminMatchingConfig from "./pages/admin/AdminMatchingConfig";
import AdminDomains from "./pages/admin/AdminDomains";
import AdminSkillSynonyms from "./pages/admin/AdminSkillSynonyms";
import AdminAcademy from "./pages/admin/AdminAcademy";
import AdminAcademyCourse from "./pages/admin/AdminAcademyCourse";

// Client Analytics
import ClientAnalytics from "./pages/dashboard/ClientAnalytics";

// Onboarding
import RecruiterAccessGate from "./components/verification/RecruiterAccessGate";
import ClientWaitingGate from "./components/client/ClientWaiting";
import { AppClientGuide, AppRecruiterGuide } from "./components/recruiter/guide/RecruiterGuide";
import { AppFeedback } from "./components/feedback/AppFeedback";

// Public pages
import SelectSlot from "./pages/interview/SelectSlot";
import InterviewResponsePage from "./pages/interview/InterviewResponsePage";
import SignLinkPage from "./pages/contract/SignLinkPage";
import OfferAnswerPage from "./pages/offer/OfferAnswerPage";
import ContractStatusPage from "./pages/contract/ContractStatusPage";
import ClientConfirmAlternative from "./pages/interview/ClientConfirmAlternative";
import ViewOffer from "./pages/offer/ViewOffer";
import OfferAccepted from "./pages/offer/OfferAccepted";

// Rechtstexte im Rahmen der neuen Website (27.11.2026). Lazy wie die Startseite, damit deren Stile
// und Schriften nicht im Bündel der App landen.
const Impressum = lazy(() => import("./pages/public/Impressum"));
const Datenschutz = lazy(() => import("./pages/public/Datenschutz"));
const AGB = lazy(() => import("./pages/public/AGB"));

// GDPR Components
import { CookieConsentBanner } from "@/components/gdpr/CookieConsentBanner";

// Login-freie Jobaufnahme über Aufnahme-Links.
// Bewusst lazy: alle übrigen ~90 Seiten werden eager importiert. Diese Seite
// wird kalt aus einer E-Mail geöffnet, oft mobil — sie darf nicht das gesamte
// Admin- und Recruiter-Bundle mitladen.
const GuestIntake = lazy(() => import("./pages/intake/GuestIntake"));
// Die Website (Startseite C aus dem Labor, 27.11.2026) ersetzt die alte Startseite (pages/Index.tsx).
const Startseite = lazy(() => import("./pages/Startseite"));
// „Für Headhunter“ der Website (Seite H aus dem Labor, 27.11.2026).
const HeadhunterSeite = lazy(() => import("./pages/Headhunter"));
const AkademieSeite = lazy(() => import("./pages/Akademie"));
// Karriere der Website (Labor: neu/kr-karriere, 27.11.2026); /careers führt hierher.
const KarriereSeite = lazy(() => import("./pages/Karriere"));
const ClarifyAnswer = lazy(() => import("./pages/intake/ClarifyAnswer"));
const SignReturn = lazy(() => import("./pages/intake/SignReturn"));
const ClientContractSign = lazy(() => import("./pages/dashboard/ClientContractSign"));
// Zugang einrichten nach der Annahme einer Beauftragungsanfrage. Vorher gab es
// im ganzen Projekt keinen Passwort-Weg — ein serverseitig angelegtes Konto
// hätte keinen Weg hinein gehabt.
const SetPassword = lazy(() => import("./pages/SetPassword"));
const ClientLogin = lazy(() => import("./pages/ClientLogin"));
const RecruiterInvitation = lazy(() => import("./pages/onboarding/RecruiterInvitation"));
const RecruiterLogin = lazy(() => import("./pages/recruiter/RecruiterLogin"));
const PartnerCheck = lazy(() => import("./pages/public/PartnerCheck"));
// Terminseite des Headhunters (21.10.2026): öffentlich, ohne Konto.
const TerminSeite = lazy(() => import("./pages/public/TerminSeite"));
const TerminVerwalten = lazy(() => import("./pages/public/TerminVerwalten"));
const TerminEinladung = lazy(() => import("./pages/public/TerminEinladung"));
const TerminLebenslauf = lazy(() => import("./pages/public/TerminLebenslauf"));
const AdminIntakes = lazy(() => import("./pages/admin/AdminIntakes"));
const AdminIntakeDetail = lazy(() => import("./pages/admin/AdminIntakeDetail"));
const AdminIntakeLinks = lazy(() => import("./pages/admin/AdminIntakeLinks"));

const queryClient = new QueryClient();

// Alt-Route /dashboard/command/:jobId → Bewerber-Inbox mit Job-Filter
function CommandRedirect() {
  const { jobId } = useParams<{ jobId: string }>();
  return <Navigate to={`/dashboard/candidates${jobId ? `?job=${jobId}&tab=alle` : ''}`} replace />;
}

// Alt-Route /recruiter/jobs/:id/anzeige → Mandatsbriefing mit „Zum Teilen“ (19.10.2026)
function AnzeigeWeiterleitung() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/recruiter/jobs/${id}?teilen=1`} replace />;
}

/** Ladeanzeige für die lazy geladenen Seiten. */
function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
    </div>
  );
}

/** Reines Akademie-Konto: erst selbst nachsehen, ob wirklich keine Plattform-Rolle da ist (die Rolle aus useAuth kann
 *  noch laden). Ohne Rolle in die Akademie; ganze Seite neu laden, /akademie/… ist ein eigenes Bündel (src/main.tsx). */
function AkademieKonto({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [bleibt, setBleibt] = useState(false);
  useEffect(() => {
    let weg = false;
    void supabase.from('user_roles').select('role').eq('user_id', userId).maybeSingle().then(({ data, error }) => {
      if (weg) return;
      if (data || error) setBleibt(true); else window.location.replace('/akademie/weiter');
    });
    return () => { weg = true; };
  }, [userId]);
  return bleibt ? <>{children}</> : null;
}

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const { user, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    // Headhunter melden sich per Code an und landen danach auf der gewünschten Seite.
    const recruiterArea = location.pathname === '/recruiter' || location.pathname.startsWith('/recruiter/');
    return <Navigate to={recruiterArea ? loginPathFor(location.pathname + location.search) : "/auth"} replace />;
  }

  // Admins haben Zugriff auf alle Bereiche
  if (role === 'admin') {
    return <>{children}</>;
  }

  // Reines Akademie-Konto (ohne Plattform-Rolle): Seit die Akademie unter /akademie/… auf derselben Adresse läuft
  // (16.12.2026), teilt es die Anmeldung mit der Plattform. Es gehört in die Akademie, nicht ins Kunden-Dashboard.
  if (!role && user.user_metadata?.account_type === 'academy') {
    return <AkademieKonto userId={user.id}>{children}</AkademieKonto>;
  }

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    const dashboardPath = role === 'recruiter' ? '/recruiter' : '/dashboard';
    return <Navigate to={dashboardPath} replace />;
  }

  if (role === 'recruiter') return <RecruiterAccessGate>{children}</RecruiterAccessGate>;
  return role === 'client' ? <ClientWaitingGate>{children}</ClientWaitingGate> : <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Suspense fallback={<RouteFallback />}><Startseite /></Suspense>} />
      <Route path="/w/:sprache" element={<Suspense fallback={<RouteFallback />}><Startseite /></Suspense>} />
      <Route path="/headhunter" element={<Suspense fallback={<RouteFallback />}><HeadhunterSeite /></Suspense>} />
      <Route path="/akademie" element={<Suspense fallback={<RouteFallback />}><AkademieSeite /></Suspense>} />
      <Route path="/karriere" element={<Suspense fallback={<RouteFallback />}><KarriereSeite /></Suspense>} />
      <Route path="/auth" element={<Auth />} />
      
      {/* Client Routes */}
      <Route path="/dashboard" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientDashboard />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/jobs" element={
        <ProtectedRoute allowedRoles={['client']}>
          <JobsList />
        </ProtectedRoute>
      } />
      {/* Alt-Route "Command Center": Bookmarks/alte Mails landen in der Bewerber-Inbox,
          vorgefiltert auf den Job. Die Seite selbst war ein Triple-Blind-Leck. */}
      <Route path="/dashboard/command/:jobId" element={<CommandRedirect />} />
      {/* Die alte Anlege-Seite fuehrt in DIESELBE Aufnahme wie Dashboard und /start. */}
      <Route path="/dashboard/jobs/new" element={<Navigate to="/dashboard/aufnahme" replace />} />
      <Route path="/dashboard/jobs/:id" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientJobDetail />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/jobs/:id/:tab" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientJobDetail />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/interviews" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientInterviews />
        </ProtectedRoute>
      } />
      {/* Redirects for old routes - all point to main dashboard now */}
      <Route path="/dashboard/talent" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard/pipeline" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard/pipeline/:jobId" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard/aufgaben" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientAufgaben />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/candidates" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientBewerberPage />
        </ProtectedRoute>
      } />
      {/* Beispiel-Bühne des Kunden-Rundgangs (lib/clientGuide.ts): nichts wird gespeichert. */}
      <Route path="/dashboard/rundgang" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientTour />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/command-center" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard/candidates/:id" element={
        <ProtectedRoute allowedRoles={['client']}>
          <CandidateDetail />
        </ProtectedRoute>
      } />
      {/* Besetzungen (Etappe 2, 25.10.2026) ersetzt „Placements“ und „Angebote“ */}
      <Route path="/dashboard/besetzungen" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientBesetzungen />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/placements" element={<Navigate to="/dashboard/besetzungen?reiter=haus" replace />} />
      <Route path="/dashboard/messages" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientMessages />
        </ProtectedRoute>
      } />
      {/* „Alle ansehen“ aus der Glocke (15.11.2026): bisher „Seite nicht gefunden“, jetzt dieselbe Liste wie beim Headhunter */}
      <Route path="/dashboard/notifications" element={
        <ProtectedRoute allowedRoles={['client']}>
          <RecruiterNotifications />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/aufnahme" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientIntake />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/aufnahme/:jobId" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientIntake />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/vertrag-unterschreiben" element={
        <ProtectedRoute allowedRoles={['client']}>
          <Suspense fallback={<RouteFallback />}><ClientContractSign /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/dashboard/settings" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientSettings />
        </ProtectedRoute>
      } />
      {/* Rechnungen (Etappe 3, 25.10.2026): eigener Bereich, ersetzt „Abrechnung“ */}
      <Route path="/dashboard/rechnungen" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientRechnungen />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/billing" element={<Navigate to="/dashboard/rechnungen" replace />} />
      <Route path="/dashboard/privacy" element={
        <ProtectedRoute allowedRoles={['client']}>
          <DataPrivacy />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/offers" element={<Navigate to="/dashboard/besetzungen?reiter=angebot" replace />} />
      <Route path="/dashboard/analytics" element={
        <ProtectedRoute allowedRoles={['client']}>
          <ClientAnalytics />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/team" element={
        <ProtectedRoute allowedRoles={['client']}>
          <TeamManagement />
        </ProtectedRoute>
      } />
      <Route path="/dashboard/integrations" element={
        <ProtectedRoute allowedRoles={['client']}>
          <IntegrationSettings />
        </ProtectedRoute>
      } />
      
      {/* Recruiter Routes */}
      <Route path="/recruiter" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterDashboard />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/interviews" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterInterviews />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/jobs" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterJobs />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/jobs/:id" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <JobDetail />
        </ProtectedRoute>
      } />
      {/* Alte Adresse der Anzeige: seit 19.10.2026 im Mandatsbriefing (Reiter
          Stellenbeschreibung mit „Zum Teilen“). Gemerkte Links landen dort. */}
      <Route path="/recruiter/jobs/:id/anzeige" element={<AnzeigeWeiterleitung />} />
      <Route path="/recruiter/candidates" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterCandidates />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/candidates/:id" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterCandidateDetail />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/submissions" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterSubmissions />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/analytics" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterAnalytics />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/earnings" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterEarnings />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/notifications" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterNotifications />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/messages" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterMessages />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/profile" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterProfile />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/profile/:section" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterProfile />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/liga" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterLiga />
        </ProtectedRoute>
      } />
      {/* Auszahlungen laufen über Gutschriften (Umbau 11.11.2026): Verdienste › Gutschriften */}
      <Route path="/recruiter/payouts" element={<Navigate to="/recruiter/earnings?reiter=gutschriften" replace />} />
      {/* Datenschutz (15.11.2026): jetzt in den Einstellungen, alte Adresse führt dorthin */}
      <Route path="/recruiter/privacy" element={<Navigate to="/recruiter/settings?bereich=datenschutz" replace />} />
      {/* Einstellungen für Headhunter (15.11.2026): bisher „Seite nicht gefunden“ */}
      <Route path="/recruiter/settings" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterSettings />
        </ProtectedRoute>
      } />
      {/* Beispiel-Bühne des Headhunter-Rundgangs (lib/recruiterTour.ts): nichts wird gespeichert. */}
      <Route path="/recruiter/rundgang" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterTour />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/influence" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterHeute />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/talent-pool" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterTalentPool />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/integrations" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <RecruiterIntegrations />
        </ProtectedRoute>
      } />
      <Route path="/recruiter/submissions/:submissionId" element={
        <ProtectedRoute allowedRoles={['recruiter']}>
          <SubmissionDetail />
        </ProtectedRoute>
      } />

      {/* Admin Routes */}
      {/* Zentrale (09.12.2026): Ziele, Kennzahlen, Aufgaben und Plan. Die bisherige Übersicht bleibt unter eigener Adresse erreichbar. */}
      <Route path="/admin" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminZentrale />
        </ProtectedRoute>
      } />
      {/* Bereich Kunden (09.12.2026): Übersicht je Firma; die bisherigen Kunden-Seiten sind die Reiter daneben. */}
      <Route path="/admin/kunden" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminKundenBereich />
        </ProtectedRoute>
      } />
      <Route path="/admin/kunden/liste" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminKunden />
        </ProtectedRoute>
      } />
      <Route path="/admin/headhunter" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminHeadhunterBereich />
        </ProtectedRoute>
      } />
      <Route path="/admin/vermittlung" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminVermittlungBereich />
        </ProtectedRoute>
      } />
      <Route path="/admin/geld" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminGeldBereich />
        </ProtectedRoute>
      } />
      <Route path="/admin/auswertung" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminAuswertungBereich />
        </ProtectedRoute>
      } />
      <Route path="/admin/system" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminSystemBereich />
        </ProtectedRoute>
      } />
      <Route path="/admin/firmen-pruefen" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminFirmenPruefen />
        </ProtectedRoute>
      } />
      <Route path="/admin/kunden/:id" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminKundenakte />
        </ProtectedRoute>
      } />
      <Route path="/admin/uebersicht" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminDashboard />
        </ProtectedRoute>
      } />
      <Route path="/admin/clients" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminClients />
        </ProtectedRoute>
      } />
      <Route path="/admin/recruiters" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminRecruiters />
        </ProtectedRoute>
      } />
      <Route path="/admin/recruiters/:caseId" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminRecruiterCase />
        </ProtectedRoute>
      } />
      <Route path="/admin/jobs" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminJobs />
        </ProtectedRoute>
      } />
      <Route path="/admin/candidates" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminCandidates />
        </ProtectedRoute>
      } />
      <Route path="/admin/interviews" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminInterviews />
        </ProtectedRoute>
      } />
      {/* Besetzungen (Paket 4a) ersetzt Placements, Rechnungen und Zahlungen: dort ließen sich Beträge frei überschreiben */}
      <Route path="/admin/placements" element={<Navigate to="/admin/besetzungen" replace />} />
      <Route path="/admin/besetzungen" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminBesetzungen />
        </ProtectedRoute>
      } />
      <Route path="/admin/vertraege" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminVertraege />
        </ProtectedRoute>
      } />
      <Route path="/admin/deal-health" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminDealHealth />
        </ProtectedRoute>
      } />
      <Route path="/admin/payments" element={<Navigate to="/admin/besetzungen" replace />} />
      {/* Buchhaltung (Umbau 11.11.2026): Pakete & Konditionen (A10), faire Zusammenarbeit je Kunde (F1) */}
      <Route path="/admin/pakete" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminPaketeKonditionen />
        </ProtectedRoute>
      } />
      <Route path="/admin/zusammenarbeit" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminZusammenarbeit />
        </ProtectedRoute>
      } />
      <Route path="/admin/zusammenarbeit/:ownerId" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminZusammenarbeit />
        </ProtectedRoute>
      } />
      <Route path="/admin/activity" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminActivity />
        </ProtectedRoute>
      } />
      {/* Stripe-Auszahlungen stillgelegt (Umbau 11.11.2026): Besetzungen › Gutschriften */}
      <Route path="/admin/payouts" element={<Navigate to="/admin/besetzungen?reiter=gutschriften" replace />} />
      <Route path="/admin/fraud" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminFraud />
        </ProtectedRoute>
      } />
      <Route path="/admin/analytics" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminAnalytics />
        </ProtectedRoute>
      } />
      {/* Nutzung & Verhalten: Kennzahlen aus Server-Daten (Etappe 1, 30.11.2026) */}
      <Route path="/admin/nutzung" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminNutzung />
        </ProtectedRoute>
      } />
      {/* Website & Besucher: Herkunft der Anfragen (24.11.2026) */}
      <Route path="/admin/website" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminWebsite />
        </ProtectedRoute>
      } />
      <Route path="/admin/demo-termine" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminDemoTermine />
        </ProtectedRoute>
      } />
      <Route path="/admin/settings" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminSettings />
        </ProtectedRoute>
      } />
      <Route path="/admin/matching-config" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminMatchingConfig />
        </ProtectedRoute>
      } />
      <Route path="/admin/domains" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminDomains />
        </ProtectedRoute>
      } />
      <Route path="/admin/intakes" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Suspense fallback={<RouteFallback />}><AdminIntakes /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/admin/intakes/:id" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Suspense fallback={<RouteFallback />}><AdminIntakeDetail /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/admin/intake-links" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Suspense fallback={<RouteFallback />}><AdminIntakeLinks /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/admin/skill-synonyms" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminSkillSynonyms />
        </ProtectedRoute>
      } />
      <Route path="/admin/academy" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminAcademy />
        </ProtectedRoute>
      } />
      <Route path="/admin/academy/courses/:id" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminAcademyCourse />
        </ProtectedRoute>
      } />
      <Route path="/admin/invoices" element={<Navigate to="/admin/besetzungen" replace />} />
      <Route path="/admin/liga" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminLiga />
        </ProtectedRoute>
      } />
      <Route path="/admin/feedback" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminFeedback />
        </ProtectedRoute>
      } />
      <Route path="/admin/feedback/:ticket" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminFeedbackTicket />
        </ProtectedRoute>
      } />
      <Route path="/admin/users" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminUsers />
        </ProtectedRoute>
      } />
      <Route path="/admin/outreach" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <OutreachSlim />
        </ProtectedRoute>
      } />
      <Route path="/admin/outreach/company/:companyId" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <CompanyDetail />
        </ProtectedRoute>
      } />
      
      {/* Onboarding */}
      <Route path="/recruiter/login" element={<Suspense fallback={<RouteFallback />}><RecruiterLogin /></Suspense>} />
      <Route path="/recruiter/invitation" element={<Suspense fallback={<RouteFallback />}><RecruiterInvitation /></Suspense>} />
      {/* Das alte Kunden-Onboarding (AGB, getippte Unterschrift, KYC) ist
          abgeloest: Vertrag per DocuSign ueber die erste Position, der Stand
          steht im Dashboard unter „Ihr Start bei Matchunt“. */}
      <Route path="/onboarding" element={<Navigate to="/dashboard" replace />} />
      <Route path="/recruiter/onboarding" element={<Suspense fallback={<RouteFallback />}><RecruiterInvitation /></Suspense>} />
      

      {/* Website: Rechtstexte im neuen Rahmen. Die alten Platzhalterseiten (Über uns, Kontakt, Blog …)
          gibt es nicht mehr – ihre Adressen führen auf die neue Startseite (Marko, 27.11.2026). */}
      <Route path="/impressum" element={<Suspense fallback={<RouteFallback />}><Impressum /></Suspense>} />
      <Route path="/datenschutz" element={<Suspense fallback={<RouteFallback />}><Datenschutz /></Suspense>} />
      <Route path="/agb" element={<Suspense fallback={<RouteFallback />}><AGB /></Suspense>} />
      {/* Alte Seiten: Dateien bleiben (Marko entscheidet je Seite), Adressen führen vorerst auf die Startseite. */}
      {["/about", "/contact", "/blog", "/guides", "/docs", "/help", "/press"].map((alt) => (
        <Route key={alt} path={alt} element={<Navigate to="/" replace />} />
      ))}
      <Route path="/careers" element={<Navigate to="/karriere" replace />} />

      {/* Kundenseitiger Einstieg ohne Login.
          /start/:token       — Aufnahme-Link (persönlich, Kampagne, öffentlich)
          /aufnahme/:draftToken — Fortsetzen bzw. weitergeleiteter Zugang
          Der Token steht im Pfad und nie in der Query: dort landet er in
          Referrer-Headern und Server-Logs. */}
      {/* Öffentliche Prüfseite des Partnerstatus: ohne Login, nicht für Suchmaschinen. */}
      <Route path="/partner/:number" element={<Suspense fallback={<RouteFallback />}><PartnerCheck /></Suspense>} />
      <Route path="/t/einladung/:token" element={<Suspense fallback={<RouteFallback />}><TerminEinladung /></Suspense>} />
      <Route path="/t/lebenslauf/:token" element={<Suspense fallback={<RouteFallback />}><TerminLebenslauf /></Suspense>} />
      <Route path="/t/termin/:token" element={<Suspense fallback={<RouteFallback />}><TerminVerwalten /></Suspense>} />
      <Route path="/t/:slug" element={<Suspense fallback={<RouteFallback />}><TerminSeite /></Suspense>} />
      <Route path="/t/:slug/:stelle" element={<Suspense fallback={<RouteFallback />}><TerminSeite /></Suspense>} />
      <Route path="/passwort" element={<Suspense fallback={<RouteFallback />}><SetPassword /></Suspense>} />
      {/* Kunden: „Jetzt loslegen“ aus der Zugangsmail nach der Gegenzeichnung, Code statt Passwort. */}
      <Route path="/anmelden" element={<Suspense fallback={<RouteFallback />}><ClientLogin /></Suspense>} />
      <Route path="/start/:token" element={<Suspense fallback={<RouteFallback />}><GuestIntake /></Suspense>} />
      {/* Vor der allgemeinen Entwurfsroute, sonst faengt :draftToken das Wort
          "rueckfrage" als Token ab. */}
      <Route path="/aufnahme/unterschrift-fertig" element={<Suspense fallback={<RouteFallback />}><SignReturn /></Suspense>} />
      <Route path="/recruiter/unterschrift-fertig" element={<Suspense fallback={<RouteFallback />}><SignReturn du /></Suspense>} />
      <Route path="/aufnahme/rueckfrage/:token" element={<Suspense fallback={<RouteFallback />}><ClarifyAnswer /></Suspense>} />
      <Route path="/aufnahme/:draftToken" element={<Suspense fallback={<RouteFallback />}><GuestIntake /></Suspense>} />
      <Route path="/interview/select/:token" element={<SelectSlot />} />
      <Route path="/interview/respond/:token" element={<InterviewResponsePage />} />
      <Route path="/unterschrift/:token" element={<SignLinkPage />} />
      {/* Angebot an den Kandidaten (G + H, 25.10.2026): Antwortseite ohne Konto */}
      <Route path="/angebot/:token" element={<OfferAnswerPage />} />
      <Route path="/vertrag/:token" element={<ContractStatusPage />} />
      {/* Kunde bestätigt die vom Kandidaten angefragte Zeit direkt aus der Mail, ohne Login. */}
      <Route path="/interview/bestaetigen/:token" element={<ClientConfirmAlternative />} />
      <Route path="/offer/view/:token" element={<ViewOffer />} />
      <Route path="/invite/:token" element={<AcceptInvite />} />
      <Route path="/reference/:token" element={<ProvideReference />} />
      <Route path="/offer/accepted" element={<OfferAccepted />} />
      
      {/* Settings */}
      <Route path="/settings" element={
        <ProtectedRoute>
          <ClientDashboard />
        </ProtectedRoute>
      } />
      
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          {/* Begleiteter Rundgang für Headhunter; muss über den Routen sitzen, damit er Seitenwechsel übersteht. */}
          <AppRecruiterGuide>
            {/* Dasselbe für Kunden: Rundgang beim ersten Öffnen des Dashboards. */}
            <AppClientGuide>
              <ErrorBoundary>
                <AppRoutes />
              </ErrorBoundary>
              <CookieConsentBanner />
              {/* Feedback-Lasche für den Live-Test (Schalter unter Admin › Feedback). */}
              <AppFeedback />
            </AppClientGuide>
          </AppRecruiterGuide>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
