import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthProvider } from '@/lib/auth';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import JobsList from '@/pages/dashboard/JobsList';
import ClientIntake from '@/pages/dashboard/ClientIntake';
import i18n from '@/i18n';
import '@/index.css';

// Vite-Entwicklungsseite (Notfall 04.12.2026, Luca): „Meine Stellen“ › Archiv mit Beispieldaten und der Weg
// „Wieder aktivieren“ bis in die vorbefüllte Aufnahme. Echte Seiten (JobsList, ClientIntake), Datenbank nachgestellt.
//   /__preview/stellen-archiv.html            Archiv; Klick legt den Entwurf an (wie live: ohne .select(), ID aus dem Browser)
//   /__preview/stellen-archiv.html?alt=1      so scheiterte es vorher: Anlegen mit .select() → 42501
//   /__preview/stellen-archiv.html?entwurf=1  öffnet einen Entwurf, wie ihn „Wieder aktivieren“ bis zum Fix anlegte
//                                             (Katalog nur mit known; stürzte live mit „Da ist etwas schiefgelaufen“ ab)
// Hat man vorher /__preview/aufnahme.html?vorschau=ohne durchgeklickt, bringt die archivierte Stelle diese Aufnahme mit.
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
document.documentElement.classList.add('light');
const ALT = new URLSearchParams(location.search).get('alt') === '1';
const ENTWURF = new URLSearchParams(location.search).get('entwurf') === '1';
const user = { id: 'kunde-1', email: 'luca@beispiel.de', aud: 'authenticated', created_at: '2026-07-02T12:27:28Z', app_metadata: {}, user_metadata: { full_name: 'Luca Beispiel' } } as User;
const session = { access_token: 'preview', refresh_token: 'preview', expires_in: 3600, token_type: 'bearer', user } as Session;

let gemerkt: unknown = null;
try { gemerkt = JSON.parse(localStorage.getItem('vorschau-aufnahme-draft-state') ?? 'null'); } catch { gemerkt = null; }

const base = { client_id: 'kunde-1', organization_id: null, company_name: 'Beispiel Apotheken GmbH', employment_type: 'full-time' };
const JOBS: Record<string, unknown>[] = [
  {
    ...base, id: 'job-pta', title: 'PTA (m/w/d) Medizinalcannabis', status: 'filled', location: 'München', remote_type: 'onsite',
    experience_level: 'mid', salary_min: 42000, salary_max: 48000, skills: ['Rezeptur', 'BtM-Dokumentation', 'Warenwirtschaft'],
    must_haves: ['Abgeschlossene Ausbildung als PTA'], nice_to_haves: ['Erfahrung mit Betäubungsmitteln'], industry: 'Pharma / Apotheke',
    description: 'Rezepturherstellung und Prüfung von Cannabisblüten und -extrakten, Prüfung von BtM-Rezepten, Warenwirtschaft.',
    requirements: 'Abgeschlossene Ausbildung als PTA, sorgfältige Arbeitsweise.', vacancy_reason: 'growth', reports_to: 'Leitung der Apotheke', hiring_urgency: 'high',
    created_at: '2026-11-20T09:00:00Z', approved_at: '2026-11-25T09:00:00Z', closed_at: '2026-12-04T10:00:00Z', updated_at: '2026-12-04T10:00:00Z',
    intake_payload: gemerkt ? { draft_state: gemerkt } : {},
  },
  {
    ...base, id: 'job-lager', title: 'Lagerleitung Pharmagroßhandel (m/w/d)', status: 'closed', location: 'Augsburg', remote_type: 'onsite',
    experience_level: 'senior', salary_min: 55000, salary_max: 62000, industry: 'Pharma / Apotheke',
    created_at: '2026-09-01T09:00:00Z', approved_at: '2026-09-03T09:00:00Z', closed_at: '2026-10-15T10:00:00Z', updated_at: '2026-10-15T10:00:00Z',
    // Über den Aufnahme-Link entstanden: kein gespeicherter Zustand, die Antworten stehen nur in den Spalten
    intake_payload: { source: 'guest_intake' },
    vacancy_reason: 'Nachbesetzung', hiring_urgency: 'urgent', negative_impact_if_unfilled: 'Lieferungen an Apotheken verzögern sich',
    onsite_days_required: 5, remote_days_flexible: false, works_council: false, salary_months: 13, team_size: 6,
    daily_routine: 'Wareneingang, Kommissionierung und BtM-Dokumentation steuern', interview_process: 'Ein Gespräch mit der Geschäftsführung, danach Probetag',
    must_have_criteria: ['Erfahrung in der Lagerleitung', 'GDP-Kenntnisse'], benefits: ['Jobrad', 'Betriebliche Altersvorsorge'],
  },
  {
    // So legte „Wieder aktivieren“ bis zum Fix einen Entwurf aus einer Stelle ohne gespeicherte Aufnahme an
    ...base, id: 'job-kaputt', title: 'Lagerleitung Pharmagroßhandel (m/w/d)', status: 'draft', location: 'Augsburg', remote_type: 'onsite',
    created_at: '2026-12-04T21:00:00Z', updated_at: '2026-12-04T21:00:00Z',
    intake_payload: { source: 'dashboard_intake', draft_state: {
      type: 'full-time', built: { title: 'Lagerleitung Pharmagroßhandel (m/w/d)', company_name: 'Beispiel Apotheken GmbH', location: 'Augsburg', remote_type: 'onsite', experience_level: 'senior', industry: 'Pharma / Apotheke', skills: [], must_haves: [], nice_to_haves: [] },
      answers: {}, dyn: { catalog: { known: {} }, anzeigeText: null, anzeigeWerte: {}, tensionFlags: [] },
    } },
  },
  {
    ...base, id: 'job-apo', title: 'Apotheker (m/w/d)', status: 'published', location: 'München', remote_type: 'onsite',
    created_at: '2026-11-28T09:00:00Z', approved_at: '2026-11-29T09:00:00Z', updated_at: '2026-11-29T09:00:00Z', intake_payload: {},
  },
];
const KANDIDATEN = [
  { submission_id: 's1', candidate_id: 'c1', job_id: 'job-pta', job_title: 'PTA (m/w/d) Medizinalcannabis', status: 'placed', stage: 'placed', submitted_at: '2026-11-26T09:00:00Z', identity_unlocked: true, full_name: 'Lukas Beispiel', match_score: 88 },
  { submission_id: 's2', candidate_id: 'c2', job_id: 'job-pta', job_title: 'PTA (m/w/d) Medizinalcannabis', status: 'rejected', stage: 'rejected', submitted_at: '2026-11-27T09:00:00Z', identity_unlocked: false, full_name: null, match_score: 71 },
  { submission_id: 's3', candidate_id: 'c3', job_id: 'job-pta', job_title: 'PTA (m/w/d) Medizinalcannabis', status: 'rejected', stage: 'rejected', submitted_at: '2026-11-28T09:00:00Z', identity_unlocked: false, full_name: null, match_score: 64 },
];

// Kleine nachgestellte Datenbank: Lesen mit eq/in, Anlegen und Speichern von Stellen
function chain(table: string) {
  const st: { single: boolean; eq: [string, unknown][]; select: boolean; insert: Record<string, unknown> | null; update: Record<string, unknown> | null } = { single: false, eq: [], select: false, insert: null, update: null };
  const rows = (): Record<string, unknown>[] => {
    if (table === 'jobs') return JOBS;
    if (table === 'client_candidate_view') return KANDIDATEN;
    if (table === 'user_roles') return [{ role: 'client' }];
    if (table === 'company_profiles') return [{ company_name: 'Beispiel Apotheken', legal_name: 'Beispiel Apotheken GmbH', industry: 'Pharma / Apotheke', city: 'München' }];
    return [];
  };
  const result = () => {
    if (st.insert && table === 'jobs') {
      // Live prüft RETURNING die Lese-Regel, die die neue Zeile noch nicht sieht (so scheiterte „Wieder aktivieren“)
      if (st.select) return { data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "jobs"' } };
      JOBS.unshift({ ...st.insert, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      return { data: null, error: null };
    }
    if (st.update && table === 'jobs') {
      const id = st.eq.find(([k]) => k === 'id')?.[1];
      const j = JOBS.find((x) => x.id === id);
      if (j) Object.assign(j, st.update);
      return { data: null, error: null, count: j ? 1 : 0 };
    }
    const list = rows().filter((r) => st.eq.every(([k, v]) => r[k] === undefined || r[k] === v));
    return st.single ? { data: list[0] ?? null, error: null } : { data: list, error: null, count: list.length };
  };
  const c: Record<string, unknown> = new Proxy({}, {
    get(_, p) {
      if (p === 'then') return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result()).then(res, rej);
      if (p === 'single' || p === 'maybeSingle') return () => { st.single = true; return c; };
      if (p === 'eq') return (k: string, v: unknown) => { st.eq.push([k, v]); return c; };
      if (p === 'select') return () => { if (st.insert) st.select = true; return c; };
      if (p === 'insert') return (row: Record<string, unknown>) => { st.insert = row; return c; };
      if (p === 'update') return (row: Record<string, unknown>) => { st.update = row; return c; };
      return () => c;
    },
  });
  return c;
}
const ch = { on: () => ch, subscribe: () => ch, unsubscribe: () => undefined };
Object.assign(supabase, { from: (t: string) => chain(t), rpc: () => Promise.resolve({ data: null, error: null }), channel: () => ch, removeChannel: () => Promise.resolve('ok') });
Object.assign(supabase.storage, { from: () => ({ upload: async () => ({ data: null, error: null }), createSignedUrl: async () => ({ data: null, error: null }) }) });
Object.defineProperty(supabase, 'functions', { configurable: true, value: {
  invoke: async (name: string, o?: { body?: Record<string, unknown> }) => {
    if (name === 'client-tasks' && o?.body?.action === 'list') return { data: { tasks: [], waiting: [], done: [], counts: { urgent: 0, total: 0 }, news: [], reminder: null, billing: { canManage: true, financeOnly: false } }, error: null };
    return { data: null, error: { message: `Vorschau: ${name} nicht nachgestellt`, context: new Response('{}', { status: 400 }) } };
  },
} });
Object.assign(supabase.auth, {
  getSession: async () => ({ data: { session }, error: null }), getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
});

// Vorher (?alt=1): genau der Aufruf, der live scheiterte – Anlegen mit .select()
if (ALT) {
  const orig = supabase.from.bind(supabase);
  Object.assign(supabase, { from: (t: string) => { const q = orig(t) as unknown as Record<string, (...a: unknown[]) => unknown>; if (t !== 'jobs') return q; return new Proxy(q, { get(target, p) { if (p === 'insert') return (row: unknown) => (target.insert(row) as Record<string, () => unknown>).select(); return target[p as string]; } }); } });
}
await i18n.loadNamespaces(['clientJobs', 'intake', 'intakeCatalog', 'common', 'translation', 'clientTasks', 'clientNav']);

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider><TooltipProvider>
      <MemoryRouter initialEntries={[ENTWURF ? '/dashboard/aufnahme/job-kaputt' : '/dashboard/jobs?tab=archive']}>
        <Routes>
          <Route path="/dashboard/jobs" element={<JobsList />} />
          <Route path="/dashboard/aufnahme/:jobId" element={<ClientIntake />} />
          <Route path="*" element={<p className="p-6 text-sm">Vorschau: diese Seite ist hier nicht nachgestellt. Zurück mit dem Browser.</p>} />
        </Routes>
      </MemoryRouter>
      <Toaster /><Sonner />
    </TooltipProvider></AuthProvider>
  </QueryClientProvider>,
);
