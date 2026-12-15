import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthProvider } from '@/lib/auth';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import CandidateDetail from '@/pages/dashboard/CandidateDetail';
import i18n from '@/i18n';
import '@/index.css';

// Vite-Entwicklungsseite (04.12.2026, nach Lucas Hinweis): Kunden-Ansicht eines freigegebenen Kandidaten mit dem
// Knopf „Original-Lebenslauf laden“. Ruft keinen Server auf; Daten und client-candidate-cv sind nachgestellt.
//   /__preview/kandidat-cv.html            Lebenslauf liegt vor (Link führt zu example.com)
//   /__preview/kandidat-cv.html?cv=fehlt   kein Lebenslauf hinterlegt: Hinweis, danach grauer Knopf
//   /__preview/kandidat-cv.html?cv=fehler  Serverfehler: Fehlermeldung, Knopf bleibt aktiv
//   /__preview/kandidat-cv.html?stand=neu  frisch eingereicht: anonym, Lebenslauf erst nach der Interview-Zusage
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');

document.documentElement.classList.add('light');
const params = new URLSearchParams(location.search);
const neu = params.get('stand') === 'neu';
const cv = neu ? 'neu' : params.get('cv') ?? 'da';
const SUB = '7b1e4c2a-5d6f-4a8b-9c0d-1e2f3a4b5c6d';
const USER_ID = '5d2c8f1e-3a4b-4c6d-9e8f-0a1b2c3d4e5f';
const user = { id: USER_ID, email: 'kunde@beispiel.de', aud: 'authenticated', created_at: '2026-12-01T09:00:00Z', app_metadata: {}, user_metadata: { full_name: 'Kunde Beispiel' } } as User;
const session = { access_token: 'preview', refresh_token: 'preview', expires_in: 3600, token_type: 'bearer', user } as Session;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const KANDIDAT = {
  submission_id: SUB, candidate_id: '2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f', job_id: '3d4e5f6a-7b8c-4d9e-8f0a-1b2c3d4e5f6a',
  identity_unlocked: true, status: 'interview', stage: 'interview', job_title: 'Senior Controller (m/w/d)',
  full_name: 'Alex Beispiel', email: 'alex@beispiel.de', phone: '+49 30 1234567', cv_url: null, linkedin_url: null,
  candidate_role: 'Controller', experience_years: 8, seniority: 'senior', city: 'Berlin', region_broad: 'Berlin',
  salary_band: '70–80 Tsd.', experience_band: '5-10', notice_period: '3 Monate', remote_preference: 'hybrid',
  skills: ['SAP FI/CO', 'Konzernreporting', 'Power BI'],
};
// Frisch eingereicht: Die Ansicht liefert Name, Kontakt, Lebenslauf, Ort und genaue Jahre erst nach der Freigabe
if (neu) Object.assign(KANDIDAT, {
  identity_unlocked: false, status: 'submitted', stage: 'submitted',
  full_name: null, email: null, phone: null, city: null, experience_years: null,
});

function query(table: string) {
  const state = { single: false };
  const result = () => {
    if (table === 'user_roles') return { data: state.single ? { role: 'client' } : [{ role: 'client' }], error: null };
    if (table === 'client_candidate_view') return { data: state.single ? KANDIDAT : [KANDIDAT], error: null };
    return { data: state.single ? null : [], error: null, count: 0 };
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
const fehler = (status: number, reason: string, message: string) =>
  ({ data: null, error: { message, context: new Response(JSON.stringify({ error: reason, reason, message }), { status }) } });
Object.defineProperty(supabase, 'functions', { configurable: true, value: {
  invoke: async (name: string, opts?: { body?: Record<string, unknown> }) => {
    await wait(400);
    if (name === 'client-candidate-cv') {
      console.info('[vorschau] client-candidate-cv', opts?.body);
      if (cv === 'fehlt') return fehler(404, 'not_found', 'Zu diesem Kandidaten liegt kein Lebenslauf vor.');
      if (cv === 'fehler') return fehler(502, 'upstream_error', 'Der Link zum Lebenslauf konnte nicht erstellt werden.');
      return { data: { url: 'https://example.com/?lebenslauf=vorschau', fileName: 'Lebenslauf.pdf', stand: new Date().toISOString(), expiresIn: 3600 }, error: null };
    }
    return fehler(400, 'invalid_request', `Vorschau: ${name} ist nicht nachgestellt.`);
  },
} });
Object.assign(supabase.auth, {
  getSession: async () => ({ data: { session }, error: null }),
  getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
});

// Umschalter unten in der Mitte: welcher Fall nachgestellt ist (nur Vorschau)
const FAELLE = [['neu', 'Frisch eingereicht'], ['da', 'Freigegeben: Lebenslauf liegt vor'], ['fehlt', 'Kein Lebenslauf hinterlegt'], ['fehler', 'Serverfehler']] as const;
function FallWahl() {
  return <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-background/95 p-1 text-xs shadow-lg">
    <span className="px-2 text-muted-foreground">Vorschau, nachgestellte Daten:</span>
    {FAELLE.map(([wert, name]) => (
      <a key={wert} href={wert === 'da' ? '?' : wert === 'neu' ? '?stand=neu' : `?cv=${wert}`}
        className={wert === cv ? 'rounded-full bg-primary px-3 py-1 font-medium text-primary-foreground' : 'rounded-full px-3 py-1 text-foreground hover:bg-muted'}>
        {name}
      </a>
    ))}
  </div>;
}

// Texte vorab laden: Die Kandidaten-Daten werden sonst mit noch fehlenden Übersetzungen aufbereitet
await i18n.loadNamespaces(['clientCandidates', 'candidateTerms', 'translation']);

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider>
      <TooltipProvider>
        <MemoryRouter initialEntries={[`/dashboard/candidates/${SUB}`]}>
          <Routes><Route path="/dashboard/candidates/:id" element={<CandidateDetail />} /></Routes>
        </MemoryRouter>
        <Toaster />
        <Sonner />
        <FallWahl />
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>,
);
