import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { PruefDialog } from '@/components/admin/buchhaltung/RechnungDialoge';
import { ibanValid } from '@/lib/billingSettingsApi';
import { REGION_LABEL, countryName, docLangFor, moneyIn, suggestCountry, taxIdSpec, taxRuleFor, taxRuleText } from '@/lib/laender';

const eurOrMoney = (c: number) => moneyIn(c, 'de');
import '@/index.css';

// Vite-Entwicklungsseite (04.12.2026): Admin › Rechnung prüfen mit Länderregel. Prüfliste wie auf dem Server
// (buchhaltung-service checksFor), gerechnet mit derselben Länderregel. Kein Server, keine echten Daten.
//   ?stand=leer       deutscher Kunde; Nummernkreis und Bankverbindung fehlen
//   ?stand=belegt     wie leer, Rechnungs-Kreis schon in Benutzung
//   ?stand=land       Kunde ohne Land, Steuernummer HR… (Vorschlag Kroatien)
//   ?stand=schweden   Kunde ohne Land, Konto auf Schwedisch (Vorschlag Schweden), Momsreg.nr fehlt
//   ?stand=norwegen   Kunde in Norwegen mit Org.nr.; alles da
//   &bic=0            BIC fehlt (Pflicht bei Kunden im Ausland)
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
document.documentElement.classList.add('light');
const params = new URLSearchParams(location.search);
const stand = params.get('stand') ?? 'leer';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Kunde = { company: string; address: string; country: string | null; taxId: string | null; accountLang: string | null; job: string; netCents: number };
const KUNDEN: Record<string, Kunde> = {
  leer: { company: 'Beispiel GmbH', address: 'Beispielstraße 1, 80331 München', country: 'DE', taxId: null, accountLang: 'de', job: 'PTA (m/w/d)', netCents: 1058000 },
  land: { company: 'Beispiel d.o.o.', address: 'Primjer ulica 1, 10000 Zagreb', country: null, taxId: 'HR12345678901', accountLang: null, job: 'Sales Manager (m/w/d)', netCents: 2132000 },
  schweden: { company: 'Beispiel Nordic AB', address: 'Exempelgatan 1, 111 22 Stockholm', country: null, taxId: null, accountLang: 'sv', job: 'Sales Lead Nordics (m/w/d)', netCents: 1840000 },
  norwegen: { company: 'Eksempel Norge AS', address: 'Eksempelveien 1, 0150 Oslo', country: 'NO', taxId: '923456783MVA', accountLang: 'nb', job: 'Key Account Manager (m/w/d)', netCents: 1650000 },
};
const kunde: Kunde = { ...(KUNDEN[stand] ?? KUNDEN.leer) };
const ausland = stand === 'land' || stand === 'schweden' || stand === 'norwegen';
const bicFehlt = params.get('bic') === '0';
let settings: Record<string, unknown> | null = ausland ? { number_invoice: 'MH-{YYYY}-{NNNN}', bank_holder: 'Beispiel', ...(bicFehlt ? {} : { bank_bic: 'ABCDDEFFXXX' }) } : null;
const bankDa = ausland;
const inUse = stand === 'belegt' ? ['invoice'] : [];

function checks() {
  const s = settings ?? {};
  const out: { key: string; state: 'ok' | 'fail' | 'info'; label: string; fix?: 'tax' }[] = [];
  const rule = taxRuleFor(kunde.country, kunde.taxId);
  const spec = taxIdSpec(kunde.country);
  if (!kunde.country) out.push({ key: 'country', state: 'fail', label: 'Land fehlt (Rechnungsdaten des Kunden)', fix: 'tax' });
  else {
    out.push({ key: 'country', state: 'ok', label: `Land: ${countryName(kunde.country)} · ${REGION_LABEL[rule.region]}` });
    if (rule.missing) out.push({ key: 'taxId', state: 'fail', fix: 'tax', label: kunde.taxId ? `${spec.label.de} ${kunde.taxId} passt nicht (Beispiel ${spec.placeholder})` : `${spec.label.de} fehlt (Pflicht für Reverse Charge)` });
    else {
      if (kunde.taxId) out.push({ key: 'taxId', state: 'ok', label: `${spec.label.de} ${kunde.taxId}${spec.check(kunde.taxId) ? ' · Format stimmt' : ''}` });
      else if (rule.region !== 'DE' && spec.placeholder) out.push({ key: 'taxId', state: 'info', fix: 'tax', label: `${spec.label.de} fehlt (empfohlen)` });
      out.push({ key: 'tax', state: 'ok', label: `Steuer: ${taxRuleText(rule)}${rule.legalRef ? ` (${rule.legalRef})` : ''}` });
      if (rule.zm) out.push({ key: 'zm', state: 'info', label: 'Kommt in die Zusammenfassende Meldung (Q4 2026, Quartal der Leistung)' });
    }
    if (rule.region !== 'DE' && !s.bank_bic) out.push({ key: 'config', state: 'fail', label: 'Bankverbindung: BIC fehlt (Pflicht bei Kunden im Ausland)' });
  }
  out.push(
    { key: 'service', state: 'ok', label: 'Leistungsdatum: Unterschrift 25.11.2026' },
    { key: 'amount', state: 'ok', label: `Betrag ${eurOrMoney(kunde.netCents)} netto aus Continuity 90 23 % × ${eurOrMoney(Math.round(kunde.netCents / 0.23))}` },
    { key: 'terms', state: 'ok', label: 'Zahlungsziel 14 Tage aus dem Auftrag' },
    { key: 'po', state: 'info', label: `Bestellnummer bei ${kunde.company} keine Pflicht` },
    { key: 'deadline', state: 'info', label: 'Frist: freigeben bis 18.12.2026, noch 10 Werktage' },
  );
  if (!s.number_invoice && !inUse.length) out.push({ key: 'config', state: 'fail', label: 'Nummernkreis für Rechnungen fehlt' });
  if (!bankDa && (!s.bank_iban || !s.bank_holder)) out.push({ key: 'config', state: 'fail', label: 'Bankverbindung fehlt' });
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
    const b = opts?.body ?? {};
    if (b.action === 'invoice_customer_tax') {
      kunde.country = String(b.country);
      if (b.taxId !== undefined) kunde.taxId = String(b.taxId) || null;
      return { data: { ok: true, country: kunde.country, countryName: countryName(kunde.country) }, error: null };
    }
    if (b.action === 'invoice_check') {
      const c = checks();
      const suggest = kunde.country ? null : suggestCountry({ taxId: kunde.taxId, accountLang: kunde.accountLang });
      const suggested = docLangFor(kunde.country ?? suggest?.code, kunde.accountLang);
      const rule = taxRuleFor(kunde.country, kunde.taxId);
      const vat = rule.taxCase === 'domestic' ? Math.round(kunde.netCents * 0.19) : 0;
      return { data: {
        invoice: { id: 'inv1', company: kunde.company, totalCents: kunde.netCents + vat, netCents: kunde.netCents, candidateName: 'Alex Beispiel', jobTitle: kunde.job, type: 'placement' },
        pdfBase64: '', checks: c, canRelease: !c.some((x) => x.state === 'fail'), poFollowsPossible: false, email: 'rechnung@beispiel.example', cc: [],
        taxData: { country: kunde.country, suggest, taxId: kunde.taxId, address: kunde.address, company: kunde.company },
        language: { value: (b.language as string) ?? suggested, suggested },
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
