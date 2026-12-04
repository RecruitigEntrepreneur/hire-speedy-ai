import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { PruefDialog } from '@/components/admin/buchhaltung/RechnungDialoge';
import { ibanValid } from '@/lib/billingSettingsApi';
import '@/index.css';

// Vite-Entwicklungsseite (04.12.2026): Admin › Rechnung prüfen, Nummernkreis und Bankverbindung fehlen.
// Ergänzen im Fenster; Speichern und Prüfen sind nachgestellt (kein Server, keine echten Daten).
//   ?stand=leer    nichts eingetragen (Start)
//   ?stand=belegt  Rechnungs-Kreis schon in Benutzung
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
document.documentElement.classList.add('light');
const params = new URLSearchParams(location.search);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

let settings: Record<string, unknown> | null = null;
const inUse = params.get('stand') === 'belegt' ? ['invoice'] : [];

function checks() {
  const s = settings ?? {};
  const out = [
    { key: 'address', state: 'ok', label: 'Anschrift vollständig · Land fehlt, laut PLZ Deutschland → 19 % USt' },
    { key: 'date', state: 'ok', label: 'Leistungsdatum: Unterschrift 04.12.2026' },
    { key: 'amount', state: 'ok', label: 'Betrag 10.580,00 € netto aus Continuity 90 23 % × 46.000,00 €' },
    { key: 'terms', state: 'ok', label: 'Zahlungsziel 14 Tage aus dem Auftrag' },
    { key: 'po', state: 'info', label: 'Bestellnummer bei Beispiel GmbH keine Pflicht' },
    { key: 'deadline', state: 'info', label: 'Frist: freigeben bis 18.12.2026, noch 10 Werktage' },
  ];
  if (!s.number_invoice && !inUse.length) out.push({ key: 'config', state: 'fail', label: 'Nummernkreis für Rechnungen fehlt' });
  if (!s.bank_iban || !s.bank_holder) out.push({ key: 'config', state: 'fail', label: 'Bankverbindung fehlt' });
  return out;
}

Object.assign(supabase, {
  from: (table: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === 'billing_settings' && settings ? { value: settings } : null, error: null }) }) }) }),
  rpc: async (fn: string, args?: { p?: Record<string, unknown> }) => {
    await wait(300);
    if (fn === 'admin_billing_numbers_in_use') return { data: inUse, error: null };
    if (fn === 'admin_billing_settings_save') {
      const p = args?.p ?? {};
      if (typeof p.bank_iban === 'string' && !ibanValid(p.bank_iban)) return { data: null, error: { message: 'Die IBAN stimmt nicht (Prüfziffer). Bitte noch einmal vergleichen.' } };
      settings = { ...(settings ?? {}), ...p };
      return { data: settings, error: null };
    }
    return { data: null, error: null };
  },
});
Object.defineProperty(supabase, 'functions', { configurable: true, value: {
  invoke: async (_name: string, opts?: { body?: Record<string, unknown> }) => {
    await wait(300);
    if (opts?.body?.action === 'invoice_check') {
      const c = checks();
      return { data: {
        invoice: { id: 'inv1', company: 'Beispiel GmbH', totalCents: 1259020, netCents: 1058000, candidateName: 'Alex Beispiel', jobTitle: 'PTA (m/w/d)', type: 'placement' },
        pdfBase64: '', checks: c, canRelease: !c.some((x) => x.state === 'fail'), poFollowsPossible: false, email: 'rechnung@beispiel.de', cc: [],
      }, error: null };
    }
    const message = 'Vorschau: nicht nachgestellt.';
    return { data: null, error: { message, context: new Response(JSON.stringify({ message }), { status: 400 }) } };
  },
} });

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PruefDialog invoiceId="inv1" onClose={() => undefined} />
    <Sonner />
  </QueryClientProvider>,
);
