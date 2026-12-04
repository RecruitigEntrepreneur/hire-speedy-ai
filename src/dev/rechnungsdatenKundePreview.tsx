import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { BillingSettingsForm } from '@/components/rechnungen/BillingSettingsForm';
import type { BillingSettings } from '@/lib/billingApi';
import i18n from '@/i18n';
import '@/index.css';

// Vite-Entwicklungsseite (Länderregel 04.12.2026): Kunde › Rechnungen › Rechnungsdaten. Speichern ist nicht angeschlossen.
//   ?lang=sv|nb|en|de   Sprache der Oberfläche (ohne gespeichertes Land kommt daraus der Vorschlag)
//   ?land=NO            schon gespeichertes Land
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
document.documentElement.classList.add('light');
const params = new URLSearchParams(location.search);
await i18n.changeLanguage(params.get('lang') ?? 'sv');
await i18n.loadNamespaces(['clientInvoices', 'common']);
const settings = {
  name: 'Beispiel Nordic AB', street: 'Exempelgatan 1', postalCode: '', city: 'Stockholm', country: params.get('land'), taxId: null,
  billingEmail: 'faktura@beispiel.example', ccEmails: [], purchaseOrderRequired: false, defaultCostCenter: null, paymentTermsDays: 14, format: 'PDF',
} as unknown as BillingSettings;

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <div className="mx-auto max-w-4xl p-6"><BillingSettingsForm settings={settings} canManage /></div>
    <Sonner />
  </QueryClientProvider>,
);
