import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthProvider } from '@/lib/auth';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { CalendarConnectCard } from '@/components/interview/calendar/CalendarConnectCard';
import type { CalendarStatus } from '@/lib/interviewScheduling';
import '@/index.css';

// Vite-Entwicklungsseite (03.12.2026, nach Lucas Versuch): Kunden-Dashboard, Kunde wartet auf die Gegenzeichnung und
// kommt von Microsoft mit „IT muss zustimmen“ zurück. Ruft keinen Server auf; Kalender und Anmeldung sind nachgestellt.
//   /__preview/kalender-it.html?kalender=it        Rücksprung von Microsoft: Erklärung und Anfrage an die IT
//   /__preview/kalender-it.html?stand=wartet       Anfrage läuft schon: kleine Zeile mit „Erinnerung senden“
//   &fuer=headhunter                               dieselbe Karte für Headhunter (du)
// Laufender Kunde (gegengezeichnet, 05.12.2026): „Bevor die ersten Kandidaten kommen: Kalender verbinden“
//   ?laufend=1                                     noch keine Kandidaten: Zeile sichtbar
//   ?laufend=1&kandidaten=1                        Lucas Stand (Kandidaten da, eingestellt): Zeile weg
//   ?laufend=1&kandidaten=1&stand=abgelaufen       Kalender abgelaufen: Zeile bleibt trotz Kandidaten
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');

// Hell wie die App nach „immer alle hell starten“ (03.12.2026); ?dunkel=1 zeigt die dunkle Fassung
if (new URLSearchParams(location.search).get('dunkel') !== '1') document.documentElement.classList.add('light');
const params = new URLSearchParams(location.search);
const fuer = params.get('fuer') === 'headhunter' ? 'headhunter' : 'kunde';
const USER_ID = '5d2c8f1e-3a4b-4c6d-9e8f-0a1b2c3d4e5f';
const user = { id: USER_ID, email: 'luca@beispiel.de', aud: 'authenticated', created_at: '2026-12-01T09:00:00Z', app_metadata: {}, user_metadata: { full_name: 'Luca Beispiel' } } as User;
const session = { access_token: 'preview', refresh_token: 'preview', expires_in: 3600, token_type: 'bearer', user } as Session;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const laufend = params.get('laufend') === '1';
const kandidatenDa = params.get('kandidaten') === '1';

let status: CalendarStatus = params.get('stand') === 'wartet'
  ? { state: 'it_pending', provider: null, accountEmail: null, itRequest: { itEmail: 'it@beispiel-firma.de', sentAt: new Date().toISOString() } }
  : params.get('stand') === 'abgelaufen'
  ? { state: 'expired', provider: 'microsoft', accountEmail: 'luca@beispiel.de', itRequest: null }
  : { state: 'not_connected', provider: null, accountEmail: null, itRequest: null };

// Abfragen (Rolle usw.) ohne Server: leere Antworten, Rolle „client“
function query(table: string) {
  const state = { single: false };
  const result = () => table === 'user_roles'
    ? { data: state.single ? { role: 'client' } : [{ role: 'client' }], error: null }
    : { data: state.single ? null : [], error: null, count: 0 };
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
  invoke: async (_name: string, opts?: { body?: Record<string, unknown> }) => {
    const body = opts?.body ?? {};
    await wait(250);
    if (body.action === 'status') return { data: status, error: null };
    if (body.action === 'it_request') {
      status = { ...status, state: 'it_pending', itRequest: { itEmail: String(body.itEmail), sentAt: new Date().toISOString() } };
      return { data: { sent: true, link: 'https://login.microsoftonline.com/organizations/v2.0/adminconsent?client_id=beispiel&state=vorschau' }, error: null };
    }
    const message = `Vorschau: Aktion ${String(body.action)} ist nicht nachgestellt.`;
    return { data: null, error: { message, context: new Response(JSON.stringify({ message }), { status: 400 }) } };
  },
} });
Object.assign(supabase.auth, {
  getSession: async () => ({ data: { session }, error: null }),
  getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
  updateUser: async () => ({ data: { user }, error: null }),
});

export function Preview() {
  return <QueryClientProvider client={new QueryClient()}>
    <AuthProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <div className="mx-auto max-w-4xl space-y-6 p-6">
          <p className="text-xs text-muted-foreground">
            Vorschau mit nachgestellten Daten · {laufend ? `laufender Kunde · ${kandidatenDa ? 'Kandidaten da' : 'noch keine Kandidaten'}` : 'Kunde wartet auf die Gegenzeichnung'} · nichts wird gesendet
          </p>
          {/* wie im Kunden-Dashboard: im Wartezustand nur der IT-Weg */}
          <CalendarConnectCard variant="dashboard" nurIt={!laufend} kandidatenDa={kandidatenDa} fuer={fuer} />
          <h1 className="text-2xl font-bold">Guten Tag, Luca</h1>
          <div className="h-24 rounded-lg border border-dashed border-border" />
        </div>
      </MemoryRouter>
      <Sonner />
    </AuthProvider>
  </QueryClientProvider>;
}

createRoot(document.getElementById('root')!).render(<Preview />);
