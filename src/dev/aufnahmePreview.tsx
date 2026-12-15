import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthProvider } from '@/lib/auth';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster as Sonner } from '@/components/ui/sonner';
import ClientIntake from '@/pages/dashboard/ClientIntake';
import i18n from '@/i18n';
import { vorlageAusStelle } from '@/lib/stelleVorlage';
import '@/index.css';

// Vite-Entwicklungsseite (04.12.2026): die echte Kunden-Aufnahme, vorbefüllt aus einer eingefügten Anzeige
// (PTA-Stelle wie bei Luca). Zeigt, wie übernommene Angaben heute markiert werden („aus der Anzeige · stimmt“).
// Ruft keinen Server auf; Lesen der Anzeige und Speichern sind nachgestellt.
//   /__preview/aufnahme.html?vorschau=ohne           neue Stelle aus einer Anzeige; merkt sich die Antworten (localStorage)
//   /__preview/aufnahme.html?vorschau=ohne&archiv=1  dieselbe Stelle als archivierte Vorlage („Wieder aktivieren“)
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
document.documentElement.classList.add('light');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const user = { id: 'kunde-1', email: 'luca.bartosch@kanna-medics.de', aud: 'authenticated', created_at: '2026-07-02T12:27:28Z', app_metadata: {}, user_metadata: { full_name: 'Luca Bartosch' } } as User;
const session = { access_token: 'preview', refresh_token: 'preview', expires_in: 3600, token_type: 'bearer', user } as Session;

const ANZEIGE = `PTA (m/w/d) Medizinalcannabis – Kanna Medics GmbH, München
Wir sind ein wachsender Versandhändler für medizinisches Cannabis und suchen zur Verstärkung unseres Apothekenteams eine PTA in Vollzeit.
Ihre Aufgaben: Rezepturherstellung und Prüfung von Cannabisblüten und -extrakten, Prüfung von BtM-Rezepten, Warenwirtschaft und Dokumentation, Beratung von Patienten am Telefon.
Ihr Profil: Abgeschlossene Ausbildung als PTA, sorgfältige Arbeitsweise, Erfahrung mit Betäubungsmitteln von Vorteil.
Wir bieten: 42.000–48.000 € im Jahr, unbefristeter Vertrag, Arbeitsplatz in der Münchner Innenstadt, kleines Team mit kurzen Wegen.`;

const PARSED = {
  title: 'PTA (m/w/d) Medizinalcannabis', company_name: 'Kanna Medics GmbH', location: 'München', remote_type: 'onsite',
  experience_level: 'mid', salary_min: 42000, salary_max: 48000, skills: ['Rezeptur', 'BtM-Dokumentation', 'Warenwirtschaft'],
  must_haves: ['Abgeschlossene Ausbildung als PTA'], nice_to_haves: ['Erfahrung mit Betäubungsmitteln'], industry: 'Pharma / Apotheke',
  description: 'Rezepturherstellung und Prüfung von Cannabisblüten und -extrakten, Prüfung von BtM-Rezepten, Warenwirtschaft, Patientenberatung am Telefon.',
  requirements: 'Abgeschlossene Ausbildung als PTA, sorgfältige Arbeitsweise.', vacancy_reason: 'growth', reports_to: 'Leitung der Apotheke',
  hiring_urgency: 'high', remote_days: 0, unique_selling_points: ['Wachsendes Team', 'Kurze Wege'],
  employment_type: 'full-time', contract_type: 'permanent',
};

const ARCHIV = new URLSearchParams(location.search).get('archiv') === '1';
const MERKER = 'vorschau-aufnahme-draft-state';
// „Wieder aktivieren“: die gemerkte Aufnahme als archivierte Stelle, durch denselben Code wie live (vorlageAusStelle)
const archivZeile = (() => {
  if (!ARCHIV) return null;
  let ds: unknown = null;
  try { ds = JSON.parse(localStorage.getItem(MERKER) ?? 'null'); } catch { ds = null; }
  const alt = { id: 'job-archiv', title: PARSED.title, closed_at: '2026-12-04T10:00:00Z', location: PARSED.location, remote_type: PARSED.remote_type, experience_level: PARSED.experience_level, industry: PARSED.industry, intake_payload: ds ? { draft_state: ds } : {} };
  const { draftState, vorlage } = vorlageAusStelle(alt);
  return { id: 'job-neu', status: 'draft', title: PARSED.title, intake_payload: { draft_state: draftState, vorlage } };
})();

function chain(table: string) {
  const st = { single: false };
  const result = () => {
    if (table === 'user_roles') return { data: st.single ? { role: 'client' } : [{ role: 'client' }], error: null };
    if (table === 'jobs') return { data: st.single ? (archivZeile ?? { id: 'job-vorschau', status: 'draft' }) : [], error: null };
    if (table === 'company_profiles') return { data: st.single ? { company_name: 'Kanna Medics', legal_name: 'Kanna Medics GmbH', industry: 'Pharma / Apotheke', city: 'München' } : [], error: null };
    return { data: st.single ? null : [], error: null, count: 0 };
  };
  const c: Record<string, unknown> = new Proxy({}, {
    get(_, p) {
      if (p === 'then') return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result()).then(res, rej);
      if (p === 'single' || p === 'maybeSingle') return () => { st.single = true; return c; };
      // Autosave der Aufnahme: den Zustand merken (nur beim Durchgang mit Anzeige)
      if ((p === 'update' || p === 'insert') && table === 'jobs' && !ARCHIV) {
        return (row: { intake_payload?: { draft_state?: unknown } }) => {
          if (row?.intake_payload?.draft_state) localStorage.setItem(MERKER, JSON.stringify(row.intake_payload.draft_state));
          return c;
        };
      }
      return () => c;
    },
  });
  return c;
}
const ch = { on: () => ch, subscribe: () => ch, unsubscribe: () => undefined };
Object.assign(supabase, { from: (t: string) => chain(t), rpc: () => Promise.resolve({ data: null, error: null }), channel: () => ch, removeChannel: () => Promise.resolve('ok') });
Object.assign(supabase.storage, { from: () => ({ upload: async () => ({ data: null, error: null }) }) });
Object.defineProperty(supabase, 'functions', { configurable: true, value: {
  invoke: async (name: string) => {
    await wait(500);
    if (name === 'parse-job-url') return { data: { success: true, data: PARSED, ...PARSED }, error: null };
    return { data: null, error: { message: `Vorschau: ${name} nicht nachgestellt`, context: new Response('{}', { status: 400 }) } };
  },
} });
Object.assign(supabase.auth, {
  getSession: async () => ({ data: { session }, error: null }), getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
});
await i18n.loadNamespaces(['intake', 'intakeCatalog', 'clientJobs', 'common', 'translation']);

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider><TooltipProvider>
      <MemoryRouter initialEntries={[ARCHIV ? { pathname: '/dashboard/aufnahme/job-neu', state: { from: '/dashboard/jobs' } } : { pathname: '/dashboard/aufnahme', state: { seedText: ANZEIGE, from: '/dashboard/jobs' } }]}>
        <Routes><Route path="/dashboard/aufnahme" element={<ClientIntake />} /><Route path="/dashboard/aufnahme/:jobId" element={<ClientIntake />} /><Route path="*" element={<p className="p-6">Seite verlassen</p>} /></Routes>
      </MemoryRouter>
      <Sonner />
    </TooltipProvider></AuthProvider>
  </QueryClientProvider>,
);
