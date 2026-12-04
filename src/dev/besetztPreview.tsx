import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { Euro } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AuthProvider } from '@/lib/auth';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Card, CardContent } from '@/components/ui/card';
import { GeldZeilen } from '@/components/recruiter/verdienste/ErhaltenKachel';
import { CandidateActiveProcesses } from '@/components/candidates/CandidateActiveProcesses';
import i18n from '@/i18n';
import '@/index.css';

// Vite-Entwicklungsseite (04.12.2026, nach Lucas Test): Headhunter, ein Kandidat ist besetzt (Arbeitsvertrag steht,
// Antritt in der Zukunft). Zeigt „Dein Geld“ von der Startseite und „Aktive Prozesse“ aus dem Kandidatenprofil.
// Ruft keinen Server auf; alle Daten sind nachgestellt.
//   /__preview/besetzt.html            besetzt, Antritt in der Zukunft, Kunde hat noch nicht bezahlt
//   /__preview/besetzt.html?antritt=da Antritt war schon
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');

document.documentElement.classList.add('light');
const params = new URLSearchParams(location.search);
const angetreten = params.get('antritt') === 'da';
const USER_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const user = { id: USER_ID, email: 'headhunter@beispiel.de', aud: 'authenticated', created_at: '2026-10-01T09:00:00Z', app_metadata: {}, user_metadata: { full_name: 'Headhunter Beispiel' } } as User;
const session = { access_token: 'preview', refresh_token: 'preview', expires_in: 3600, token_type: 'bearer', user } as Session;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const tag = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const JOB_A = '1a2b3c4d-0000-4000-8000-00000000000a';
const JOB_B = '1a2b3c4d-0000-4000-8000-00000000000b';
const SUB_A = '2b3c4d5e-0000-4000-8000-00000000000a';
const DATEN: Record<string, unknown[]> = {
  user_roles: [{ role: 'recruiter' }],
  submissions: [
    { id: SUB_A, status: 'placed', stage: 'placed', company_revealed: true, identity_unlocked: true, job_id: JOB_A, submitted_at: tag(-30) },
    { id: '2b3c4d5e-0000-4000-8000-00000000000b', status: 'interview', stage: 'interview_scheduled', company_revealed: false, identity_unlocked: true, job_id: JOB_B, submitted_at: tag(-9) },
  ],
  recruiter_jobs_view: [
    { id: JOB_A, title: 'Senior Controller (m/w/d)', company_name: 'Beispiel GmbH', industry: 'Industrie' },
    { id: JOB_B, title: 'Head of Finance (m/w/d)', company_name: 'Muster AG', industry: 'Handel' },
  ],
  recruiter_placements_view: [
    { id: 'p1', submission_id: SUB_A, job_id: JOB_A, candidate_id: 'c1', start_date: angetreten ? tag(-3) : tag(58), first_working_day: angetreten ? tag(-3) : tag(58), created_at: tag(-1) },
  ],
  interviews: [], offers: [],
};

function query(table: string) {
  const state = { single: false };
  const result = () => {
    const rows = DATEN[table] ?? [];
    return state.single ? { data: rows[0] ?? null, error: null } : { data: rows, error: null, count: rows.length };
  };
  const chain: Record<string, unknown> = new Proxy({}, {
    get(_, prop) {
      if (prop === 'then') return (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => Promise.resolve(result()).then(resolve, reject);
      if (prop === 'single' || prop === 'maybeSingle') return () => { state.single = true; return chain; };
      return () => chain;
    },
  });
  return chain;
}
const channel = { on: () => channel, subscribe: () => channel, unsubscribe: () => undefined };
Object.assign(supabase, { from: (table: string) => query(table), rpc: () => Promise.resolve({ data: null, error: null }), channel: () => channel, removeChannel: () => Promise.resolve('ok') });
Object.defineProperty(supabase, 'functions', { configurable: true, value: {
  invoke: async (name: string, opts?: { body?: Record<string, unknown> }) => {
    await wait(300);
    if (name === 'abrechnung' && opts?.body?.action === 'overview') {
      // Beispiel: Anteil 8.400 € beim Antritt, 3.600 € nach der Garantie
      const totals = angetreten
        ? { receivedYearCents: 0, waitingStartCents: 0, waitingPaymentCents: 0, waitingGuaranteeCents: 360000 }
        : { receivedYearCents: 0, waitingStartCents: 840000, waitingPaymentCents: 840000, waitingGuaranteeCents: 360000 };
      const next = angetreten ? { slot: { runMonth: '2027-01', label: 'mit dem Lauf am 15. Januar' }, netCents: 840000, vatCents: 159600, lines: [] } : null;
      return { data: { today: tag(0), year: tag(0).slice(0, 4), taxMode: 'standard', rows: [], totals, next, upcoming: next ? [next] : [], creditNoteCount: 0, payoutGaps: [] }, error: null };
    }
    const message = `Vorschau: ${name} ist nicht nachgestellt.`;
    return { data: null, error: { message, context: new Response(JSON.stringify({ message }), { status: 400 }) } };
  },
} });
Object.assign(supabase.auth, {
  getSession: async () => ({ data: { session }, error: null }),
  getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
});

await i18n.loadNamespaces(['recruiterEarnings', 'recruiterDashboard', 'candidateDetail', 'recruiterJobs', 'jobBriefing']);

const FAELLE = [['', 'Besetzt, Antritt kommt noch'], ['?antritt=da', 'Antritt war schon']] as const;
function FallWahl() {
  const jetzt = angetreten ? '?antritt=da' : '';
  return <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-background/95 p-1 text-xs shadow-lg">
    <span className="px-2 text-muted-foreground">Vorschau, nachgestellte Daten:</span>
    {FAELLE.map(([href, name]) => (
      <a key={name} href={href || '?'} className={href === jetzt ? 'rounded-full bg-primary px-3 py-1 font-medium text-primary-foreground' : 'rounded-full px-3 py-1 text-foreground hover:bg-muted'}>{name}</a>
    ))}
  </div>;
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider>
      <TooltipProvider>
        <MemoryRouter initialEntries={['/recruiter']}>
          <div className="mx-auto grid max-w-5xl gap-6 p-6 md:grid-cols-[320px_1fr]">
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Startseite · Karte „Dein Geld“ (oberer Teil)</p>
              <Card>
                <CardContent className="p-4 sm:p-5">
                  <div className="mb-3 flex items-center gap-2"><Euro className="h-4 w-4 text-klick" /><h2 className="text-[15px] font-semibold tracking-tight">Dein Geld</h2></div>
                  <div className="divide-y text-sm"><GeldZeilen /></div>
                </CardContent>
              </Card>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Kandidatenprofil · Aktive Prozesse</p>
              <Card><CardContent className="p-4"><CandidateActiveProcesses candidateId="c1" /></CardContent></Card>
            </div>
          </div>
        </MemoryRouter>
        <FallWahl />
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>,
);
