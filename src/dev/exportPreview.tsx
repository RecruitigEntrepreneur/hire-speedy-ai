import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { ExportTab } from '@/components/admin/buchhaltung/ExportTab';
import { quartalOf, zmImportCsv, zmListeCsv, zmMeldung, type ZmBeleg } from '../../supabase/functions/_shared/zusammenfassende-meldung';
import '@/index.css';

// Vite-Entwicklungsseite (04.12.2026, Länderregel Schritt 3): Admin › Buchhaltung › Export mit Erlösen je Konto
// und Zusammenfassender Meldung. Rechnet mit derselben ZM-Logik wie der Server. Kein Server, keine echten Daten.
//   ?stand=eu      Kunden in Kroatien und Österreich, eine Rechnung ohne USt-IdNr., eine späte Rechnung fürs Vorquartal
//   ?stand=inland  nur deutsche Kunden: keine Meldung nötig
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
document.documentElement.classList.add('light');
const stand = new URLSearchParams(location.search).get('stand') ?? 'eu';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const rc = (o: Partial<ZmBeleg> & Pick<ZmBeleg, 'id' | 'number' | 'issuedOn' | 'netCents'>): ZmBeleg => ({
  type: 'invoice', serviceOn: null, vatId: 'HR12345678901', taxCase: 'reverse_charge', customer: 'Beispiel d.o.o.', correctsId: null, ...o,
});
const BELEGE: ZmBeleg[] = stand === 'inland' ? [] : [
  rc({ id: '1', number: 'MH-2026-0007', issuedOn: '2026-10-05', serviceOn: '2026-09-29', netCents: 2132000 }),
  rc({ id: '2', number: 'MH-2026-0009', issuedOn: '2026-11-12', serviceOn: '2026-11-03', netCents: 1840000 }),
  rc({ id: '3', number: 'MH-2026-0011', issuedOn: '2026-11-20', serviceOn: '2026-11-10', netCents: 1650050, vatId: 'ATU12345678', customer: 'Beispiel Wien GmbH' }),
  rc({ id: '4', number: 'MH-2026-0012', issuedOn: '2026-11-25', serviceOn: '2026-11-19', netCents: 980000, vatId: null, customer: 'Primer d.o.o.' }),
];

function overview(period: string) {
  const q = quartalOf(period);
  const m = zmMeldung(BELEGE, q.key);
  const months = ['2026-12', '2026-11', '2026-10', '2026-09'].map((p) => ({ period: p, label: { '2026-12': 'Dezember 2026', '2026-11': 'November 2026', '2026-10': 'Oktober 2026', '2026-09': 'September 2026' }[p]! }));
  const eu = stand !== 'inland';
  return {
    period, label: months.find((x) => x.period === period)?.label ?? period, months, locked: false, lockedAt: null,
    checks: [
      { state: 'ok', label: 'Alle Kontobewegungen zugeordnet' },
      { state: 'ok', label: 'Kein Entwurf älter als 10 Werktage' },
      { state: 'info', label: '2 Belege ohne Land (vor der Länderregel gestellt): Spalte „Land“ bleibt leer' },
    ],
    counts: { bookings: eu ? 9 : 5, invoices: eu ? 5 : 3, cancellations: 0, creditNotes: 2, documents: eu ? 7 : 5 },
    canLock: true, lockWhy: null,
    revenue: [
      { account: '8400', label: 'Erlöse 19 % USt', count: 2, netCents: 2116000 },
      ...(eu ? [{ account: '8336', label: 'Erlöse EU, Reverse Charge', count: 3, netCents: 4470050 }, { account: '8338', label: 'Erlöse außerhalb der EU, nicht steuerbar', count: 1, netCents: 1650000 }] : []),
    ],
    zm: {
      quarter: q.key, label: q.label, deadline: q.deadline, euro: m.euro,
      rows: m.rows.map((r) => ({ vatId: r.vatId, customer: r.customer, euro: r.euro, netCents: r.netCents, documents: r.posten.map((p) => p.number), note: [...new Set(r.posten.map((p) => p.note).filter(Boolean))].join(' · ') || null })),
      problems: m.problems, nachtraege: m.nachtraege, zeroed: m.zeroed.map((r) => r.vatId),
    },
  };
}

Object.defineProperty(supabase, 'functions', { configurable: true, value: {
  invoke: async (_name: string, opts?: { body?: Record<string, unknown> }) => {
    await wait(250);
    const b = opts?.body ?? {};
    const period = (b.period as string) || '2026-11';
    if (b.action === 'export_overview') return { data: overview(period), error: null };
    if (b.action === 'export_zm') {
      const q = quartalOf(period);
      const m = zmMeldung(BELEGE, q.key);
      return { data: { label: q.label, deadline: q.deadline, rows: m.rows.length, problems: m.problems.length, list: { fileName: `zm-${q.key}-liste.csv`, csv: zmListeCsv(q.label, m) }, portal: m.rows.length ? { fileName: `zm-${q.key}-bzst.csv`, csv: zmImportCsv(m.rows) } : null }, error: null };
    }
    const message = 'Vorschau: nicht nachgestellt.';
    return { data: null, error: { message, context: new Response(JSON.stringify({ message }), { status: 400 }) } };
  },
} });

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <div className="mx-auto max-w-3xl p-6"><ExportTab /></div>
    <Sonner />
  </QueryClientProvider>,
);
