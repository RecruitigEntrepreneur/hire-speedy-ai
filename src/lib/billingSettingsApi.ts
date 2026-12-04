// Rechnungsdaten im Admin (04.12.2026): Bankverbindung und Nummernkreise aus billing_settings, Schlüssel
// 'rechnungsdaten' (20261204130000_rechnungsdaten_schluessel.sql). Lesen nur Admins; speichern über admin_billing_settings_save,
// das IBAN, BIC und Muster noch einmal prüft und einen benutzten Nummernkreis sperrt.
import { supabase } from '@/integrations/supabase/client';
import { formatNumber } from '../../supabase/functions/_shared/billing-config';

export interface BillingSettings {
  bank_holder: string | null; bank_iban: string | null; bank_bic: string | null; bank_name: string | null;
  number_invoice: string | null; number_invoice_start: number | null;
  number_credit_note: string | null; number_credit_note_start: number | null;
  number_cancellation: string | null; number_cancellation_start: number | null;
}
export type NumberKind = 'invoice' | 'credit_note' | 'cancellation';

type Rpc = (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
// Bei jedem Aufruf über supabase.rpc (die Methode braucht ihren Client als this)
const rpc: Rpc = (fn, args) => (supabase.rpc as unknown as Rpc).call(supabase, fn, args);

export const billingSettingsApi = {
  async load(): Promise<BillingSettings | null> {
    // Schlüssel-Wert-Speicher billing_settings, Schlüssel 'rechnungsdaten' (20261204130000)
    type Q = { select: (c: string) => { eq: (c: string, v: string) => { maybeSingle: () => Promise<{ data: { value?: unknown } | null; error: { message: string } | null }> } } };
    const { data, error } = await (supabase as unknown as { from: (t: string) => Q }).from('billing_settings').select('value').eq('key', 'rechnungsdaten').maybeSingle();
    if (error) throw new Error(error.message);
    return (data?.value as BillingSettings | undefined) ?? null;
  },
  async inUse(): Promise<NumberKind[]> {
    const { data, error } = await rpc('admin_billing_numbers_in_use');
    if (error) throw new Error(error.message);
    return (data as NumberKind[] | null) ?? [];
  },
  async save(p: Partial<BillingSettings>): Promise<BillingSettings> {
    const { data, error } = await rpc('admin_billing_settings_save', { p });
    if (error) throw new Error(error.message);
    return data as BillingSettings;
  },
};

/** IBAN ohne Leerzeichen, groß. */
export const ibanClean = (v: string) => v.replace(/\s+/g, '').toUpperCase();

/** IBAN-Prüfziffer (Modulo 97), wie iban_valid in der Datenbank. */
export function ibanValid(v: string): boolean {
  const s = ibanClean(v);
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let rest = 0;
  for (const ch of r) {
    const d = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const digit of d) rest = (rest * 10 + Number(digit)) % 97;
  }
  return rest === 1;
}

/** IBAN in Vierergruppen zur Anzeige. */
export const ibanPretty = (v: string) => ibanClean(v).replace(/(.{4})(?=.)/g, '$1 ');

export const bicValid = (v: string) => /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v.replace(/\s+/g, '').toUpperCase());

/** Muster wie billing_number_template_valid: genau eine laufende Nummer {N…}, dazu {YYYY}/{YY}, A–Z, 0–9, - / . _ */
export function templateValid(t: string): boolean {
  const v = t.trim();
  if (v.length < 3 || v.length > 40) return false;
  const ns = v.match(/\{N+\}/g) ?? [];
  if (ns.length !== 1) return false;
  return /^[A-Za-z0-9/._-]*$/.test(v.replace(/\{(YYYY|YY|N+)\}/g, ''));
}

/** Beispielnummer für die Anzeige. */
export const exampleNumber = (template: string, start: number, year = new Date().getFullYear()) =>
  templateValid(template) ? formatNumber(template.trim(), year, Math.max(1, start || 1)) : '–';

/** Zählt das Muster je Jahr neu (mit {YYYY}/{YY}) oder fortlaufend? */
export const yearly = (template: string) => /\{YY(YY)?\}/.test(template);

/** Die drei Wege für den Nummernkreis. */
export const NUMBER_PRESETS = {
  matchunt: { invoice: 'MH-{YYYY}-{NNNN}', credit_note: 'MH-GS-{YYYY}-{NNNN}', cancellation: 'MH-ST-{YYYY}-{NNNN}' },
  anschluss: { invoice: 'RE{NNNN}', credit_note: 'GS-{YYYY}-{NNNN}', cancellation: 'ST-{YYYY}-{NNNN}' },
} as const;
