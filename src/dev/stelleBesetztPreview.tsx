import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthProvider } from '@/lib/auth';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ClientTaskWindow } from '@/components/client/tasks/ClientTaskWindow';
import { StelleDanachWahl, type JobDecision } from '@/components/contracts/StelleDanachWahl';
import type { ClientTask } from '@/lib/clientTasksApi';
import i18n from '@/i18n';
import '@/index.css';

// Vite-Entwicklungsseite (04.12.2026, Luca): Kunde nach der Besetzung – „Ist die Stelle damit besetzt?“ und die
// Pflicht-Wahl im Vertragsfenster. Die Aufgabe kommt aus derselben Ableitung wie live (deriveClientTasks).
// Ruft keinen Server auf; die Antwort ist nachgestellt.
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
document.documentElement.classList.add('light');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const user = { id: 'u1', email: 'luca@beispiel.de', aud: 'authenticated', created_at: '2026-12-01T09:00:00Z', app_metadata: {}, user_metadata: { full_name: 'Luca Beispiel' } } as User;
const session = { access_token: 'preview', refresh_token: 'preview', expires_in: 3600, token_type: 'bearer', user } as Session;

// So liefert der Server die Aufgabe (deriveClientTasks, geprüft in src/lib/stelleNachBesetzung.test.ts)
const task = {
  key: 'after-hire:p1', kind: 'after_hire', submissionId: null, jobId: 'j1', jobTitle: 'PTA (m/w/d) Medizinalcannabis', who: 'PTA (m/w/d) Medizinalcannabis',
  title: 'Ist die Stelle damit besetzt?', detail: 'Lukas Bartas fängt am 01.02.2027 an', since: new Date().toISOString(), urgent: false, waitingWho: null,
  ref: { placementId: 'p1' }, note: null,
  context: {
    ask: 'Ist die Stelle damit besetzt?',
    facts: [
      { key: 'hired', label: 'Eingestellt', value: 'Lukas Bartas fängt am 01.02.2027 an', chip: null },
      { key: 'open_candidates', label: 'Weitere Kandidaten offen', value: '2', chip: null },
      { key: 'searching', label: 'Headhunter suchen gerade', value: '3', chip: null },
    ],
    line: ['Lukas Bartas fängt am 01.02.2027 an', '2 weitere Kandidaten offen'], chip: null, quote: null, compare: null, timeline: null,
    why: 'Ist die Stelle besetzt, schließen wir sie: Die Headhunter erfahren es und hören auf zu suchen. Suchen Sie noch jemanden, bleibt sie offen.', foot: null,
  },
} as unknown as ClientTask;

const chain: Record<string, unknown> = new Proxy({}, { get(_, p) { return p === 'then' ? (r: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(r) : () => chain; } });
Object.assign(supabase, { from: () => chain, rpc: () => Promise.resolve({ data: null, error: null }), channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }), removeChannel: () => Promise.resolve('ok') });
Object.defineProperty(supabase, 'functions', { configurable: true, value: {
  invoke: async (_n: string, o?: { body?: Record<string, unknown> }) => {
    await wait(300);
    if (o?.body?.action === 'list') return { data: { tasks: [task], waiting: [], done: [], counts: { urgent: 0, total: 1 }, news: [], reminder: null, billing: { canManage: true, financeOnly: false } }, error: null };
    if (o?.body?.action === 'after_hire') { console.info('[vorschau] after_hire', o.body); return { data: { ok: true, closed: o.body.choice === 'close' }, error: null }; }
    return { data: null, error: { message: 'nicht nachgestellt', context: new Response('{}', { status: 400 }) } };
  },
} });
Object.assign(supabase.auth, {
  getSession: async () => ({ data: { session }, error: null }), getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
});
await i18n.loadNamespaces(['clientTasks', 'contracts', 'common']);

function Seite() {
  const [open, setOpen] = useState(true);
  const [wahl, setWahl] = useState<JobDecision | null>(null);
  return <div className="mx-auto max-w-xl space-y-4 p-6">
    <button className="rounded-full bg-klick px-4 py-2 text-sm text-white" onClick={() => setOpen(true)}>Aufgabe „Ist die Stelle damit besetzt?“ öffnen</button>
    <div className="rounded-xl border bg-card p-4">
      <p className="mb-3 text-xs text-muted-foreground">Ausschnitt aus „Unterschrift melden“ bzw. „Vertrag hochladen“ (Kunde)</p>
      <StelleDanachWahl value={wahl} onChange={setWahl} />
    </div>
    <ClientTaskWindow task={task} open={open} onOpenChange={setOpen} handlers={null} recruiterName="Luca Bartosch" />
  </div>;
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AuthProvider><TooltipProvider><MemoryRouter><Seite /></MemoryRouter><Sonner /></TooltipProvider></AuthProvider>
  </QueryClientProvider>,
);
