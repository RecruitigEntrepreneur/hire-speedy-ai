// Rechnungsabsender, Bankverbindung und Nummernkreis (Paket 4a, 22.10.2026).
// Absender laut Impressum. Bankverbindung und Nummernkreis trägt der Admin ein; solange sie fehlen,
// bleibt „Freigeben“ gesperrt und Rechnungen entstehen nur als Entwurf.
// Seit 04.12.2026 direkt im Admin (Rechnung prüfen › Ergänzen; billing_settings, Schlüssel 'rechnungsdaten'); die Secrets
// unten bleiben Rückfall. Jede Function, die rechnet, ruft zu Beginn loadBillingSettings(db) auf.

export const ISSUER = {
  name: 'Bluewater & Bridge GmbH',
  brand: 'Matchunt – eine Marke der Bluewater & Bridge GmbH',
  street: 'Adlzreiterstraße 2',
  city: '80337 München',
  country: 'Deutschland',
  managingDirector: 'Marko Benko',
  register: 'Amtsgericht München, HRB 288632',
  vatId: 'DE365690081',
  email: 'info@bluewater-bridge.de',
  phone: '089 380 30 73 0',
};

// Werte können ohne Code-Änderung als Secret gesetzt werden (Lovable › Secrets):
// BILLING_BANK_HOLDER, BILLING_BANK_IBAN, BILLING_BANK_BIC, BILLING_BANK_NAME,
// BILLING_NUMBER_INVOICE, BILLING_NUMBER_CANCELLATION, BILLING_NUMBER_CREDIT_NOTE
// (Vorlage z. B. „RE-{YYYY}-{NNNN}“), BILLING_NUMBER_*_START (erste Nummer).
const env = (key: string): string => {
  try {
    // deno-lint-ignore no-explicit-any
    const d = (globalThis as any).Deno;
    return (d?.env?.get?.(key) ?? '').trim();
  } catch (_e) {
    return '';
  }
};

const ENV_BANK = {
  holder: env('BILLING_BANK_HOLDER'),
  iban: env('BILLING_BANK_IBAN').replace(/\s+/g, '').toUpperCase(),
  bic: env('BILLING_BANK_BIC').replace(/\s+/g, '').toUpperCase(),
  bank: env('BILLING_BANK_NAME'),
};

/** Bankverbindung für das Zahlungsziel auf der Rechnung (Admin-Eintrag, sonst Secrets). */
export const BANK = { ...ENV_BANK };

/**
 * Nummernkreise. template: {YYYY} = Jahr, {NNNN} = laufende Nummer (Stellen = Anzahl N).
 * startNext: erste Nummer, die das System im laufenden Jahr vergibt (Anschluss an
 * bestehende Rechnungen). Leeres template = noch nicht eingerichtet.
 */
const startOf = (key: string) => {
  const n = Number(env(key));
  return Number.isInteger(n) && n > 0 ? n : 1;
};
export type NumberKind = 'invoice' | 'cancellation' | 'credit_note';
const ENV_NUMBERING: Record<NumberKind, { template: string; startNext: number }> = {
  invoice: { template: env('BILLING_NUMBER_INVOICE'), startNext: startOf('BILLING_NUMBER_INVOICE_START') },
  cancellation: { template: env('BILLING_NUMBER_CANCELLATION'), startNext: startOf('BILLING_NUMBER_CANCELLATION_START') },
  credit_note: { template: env('BILLING_NUMBER_CREDIT_NOTE'), startNext: startOf('BILLING_NUMBER_CREDIT_NOTE_START') },
};
export const NUMBERING: Record<NumberKind, { template: string; startNext: number }> = {
  invoice: { ...ENV_NUMBERING.invoice },
  cancellation: { ...ENV_NUMBERING.cancellation },
  credit_note: { ...ENV_NUMBERING.credit_note },
};

/** Inhalt von billing_settings 'rechnungsdaten' (Admin-Eintrag, 04.12.2026). Leere Felder: Secrets gelten. */
export interface BillingSettingsRow {
  bank_holder?: string | null; bank_iban?: string | null; bank_bic?: string | null; bank_name?: string | null;
  number_invoice?: string | null; number_invoice_start?: number | null;
  number_credit_note?: string | null; number_credit_note_start?: number | null;
  number_cancellation?: string | null; number_cancellation_start?: number | null;
}

const filled = (v: string | null | undefined) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const startFrom = (v: number | null | undefined, fallback: number) => (Number.isInteger(v) && Number(v) > 0 ? Number(v) : fallback);

/** Admin-Eintrag über die Secrets legen (ohne Zeile: nur Secrets). Ändert BANK und NUMBERING an Ort und Stelle. */
export function applyBillingSettings(row: BillingSettingsRow | null | undefined): void {
  const r = row ?? {};
  BANK.holder = filled(r.bank_holder) ?? ENV_BANK.holder;
  BANK.iban = filled(r.bank_iban)?.replace(/\s+/g, '').toUpperCase() ?? ENV_BANK.iban;
  BANK.bic = filled(r.bank_bic)?.replace(/\s+/g, '').toUpperCase() ?? ENV_BANK.bic;
  BANK.bank = filled(r.bank_name) ?? ENV_BANK.bank;
  const kinds: [NumberKind, string | null | undefined, number | null | undefined][] = [
    ['invoice', r.number_invoice, r.number_invoice_start],
    ['credit_note', r.number_credit_note, r.number_credit_note_start],
    ['cancellation', r.number_cancellation, r.number_cancellation_start],
  ];
  for (const [kind, template, start] of kinds) {
    const t = filled(template);
    NUMBERING[kind].template = t ?? ENV_NUMBERING[kind].template;
    NUMBERING[kind].startNext = t ? startFrom(start, 1) : ENV_NUMBERING[kind].startNext;
  }
}

/** Schlüssel im Speicher billing_settings (Schlüssel-Wert, siehe 20261204130000). */
export const BILLING_SETTINGS_KEY = 'rechnungsdaten';

// Locker getippt: Edge Functions reichen ihren SupabaseClient durch, Tests ein schlichtes Objekt.
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

/** Zu Beginn jeder Anfrage: Admin-Eintrag laden. Fehlt die Tabelle (Migration noch nicht da), gelten die Secrets. */
export async function loadBillingSettings(db: Db): Promise<void> {
  try {
    const { data, error } = await db.from('billing_settings').select('value').eq('key', BILLING_SETTINGS_KEY).maybeSingle();
    applyBillingSettings(error ? null : ((data as { value?: BillingSettingsRow } | null)?.value ?? null));
  } catch (_e) {
    applyBillingSettings(null);
  }
}

/**
 * Jahr für den Zähler (next_document_number): Ein Muster mit {YYYY}/{YY} zählt je Jahr neu,
 * eines ohne Jahr (z. B. „RE{NNNN}“, Anschluss an Lexware) fortlaufend über alle Jahre (Zähler-Jahr 0).
 */
export function counterYear(template: string, year: number): number {
  return /\{YY(YY)?\}/.test(template) ? year : 0;
}

/** Basiszinssatz in Prozent für Verzugszinsen (§ 288 BGB); leer = beim Mahnen eintragen. */
export const BASE_RATE_PCT: number | null = env('BILLING_BASE_RATE_PCT') ? Number(env('BILLING_BASE_RATE_PCT').replace(',', '.')) : null;

export const VAT_RATE = 19;
export const PAYMENT_TERMS_DAYS = 14;

/** Was für die Freigabe noch fehlt (leer = bereit). */
export function releaseBlockers(kind: 'invoice' | 'cancellation' | 'credit_note' = 'invoice'): string[] {
  const out: string[] = [];
  if (!NUMBERING[kind].template) {
    out.push(kind === 'credit_note' ? 'Nummernkreis für Gutschriften' : kind === 'cancellation' ? 'Nummernkreis für Stornorechnungen' : 'Nummernkreis für Rechnungen');
  }
  if (kind !== 'cancellation' && (!BANK.iban || !BANK.holder)) out.push('Bankverbindung');
  return out;
}

export function formatNumber(template: string, year: number, n: number): string {
  return template
    .replace('{YYYY}', String(year))
    .replace('{YY}', String(year).slice(2))
    .replace(/\{(N+)\}/, (_m, ns: string) => String(n).padStart(ns.length, '0'));
}

/** EU-Ausland mit USt-IdNr.: Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG). */
export function isReverseCharge(vatId: string | null | undefined): boolean {
  const v = (vatId ?? '').replace(/\s/g, '').toUpperCase();
  return /^(AT|BE|BG|CY|CZ|DK|EE|EL|ES|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK)[0-9A-Z]{2,12}$/.test(v);
}

const EU = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DK', 'EE', 'GR', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'];

export type TaxCase = 'domestic' | 'reverse_charge' | 'not_taxable';

/**
 * Steuerfall einer Rechnung aus Land und USt-IdNr. (K12, A3):
 *   Deutschland (oder Land fehlt, aber deutsche/keine USt-IdNr.)  → 19 % USt
 *   EU-Ausland mit USt-IdNr.                                       → Reverse Charge, § 13b UStG
 *   Drittland (z. B. Schweiz)                                      → nicht im Inland steuerbar, § 3a Abs. 2 UStG
 *   EU-Ausland ohne USt-IdNr.                                      → missing: USt-IdNr. fehlt
 */
export function taxCaseFor(country: string | null | undefined, vatId: string | null | undefined): { taxCase: TaxCase; vatRate: number; note: string | null; missing: string | null } {
  const c = String(country ?? '').trim().toUpperCase();
  const v = String(vatId ?? '').replace(/\s/g, '').toUpperCase();
  const vatCountry = v.slice(0, 2);
  const land = c || (vatCountry && /^[A-Z]{2}$/.test(vatCountry) ? (vatCountry === 'EL' ? 'GR' : vatCountry) : 'DE');
  if (land === 'DE') return { taxCase: 'domestic', vatRate: VAT_RATE, note: null, missing: null };
  if (EU.includes(land)) {
    if (isReverseCharge(v)) return { taxCase: 'reverse_charge', vatRate: 0, note: 'Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge, § 13b UStG).', missing: null };
    return { taxCase: 'domestic', vatRate: VAT_RATE, note: null, missing: 'USt-IdNr. des Kunden (EU-Ausland)' };
  }
  return { taxCase: 'not_taxable', vatRate: 0, note: 'Nicht im Inland steuerbare Leistung (§ 3a Abs. 2 UStG).', missing: null };
}

/** Land für die Anzeige. */
export const COUNTRY_NAMES: Record<string, string> = {
  DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', NL: 'Niederlande', BE: 'Belgien', FR: 'Frankreich', IT: 'Italien', ES: 'Spanien',
  PL: 'Polen', CZ: 'Tschechien', DK: 'Dänemark', SE: 'Schweden', FI: 'Finnland', LU: 'Luxemburg', IE: 'Irland', PT: 'Portugal',
  GB: 'Vereinigtes Königreich', US: 'USA', LI: 'Liechtenstein', NO: 'Norwegen', SI: 'Slowenien', HR: 'Kroatien', HU: 'Ungarn',
  // 04.12.2026: übrige EU-Länder und Nachbarn, damit jeder Kunde ein Land wählen kann (z. B. „d.o.o.“ aus dem Balkan)
  BG: 'Bulgarien', CY: 'Zypern', EE: 'Estland', GR: 'Griechenland', LT: 'Litauen', LV: 'Lettland', MT: 'Malta', RO: 'Rumänien',
  SK: 'Slowakei', RS: 'Serbien', BA: 'Bosnien und Herzegowina', ME: 'Montenegro', MK: 'Nordmazedonien', AL: 'Albanien',
  XK: 'Kosovo', TR: 'Türkei', UA: 'Ukraine', IS: 'Island', AE: 'Vereinigte Arabische Emirate', CA: 'Kanada',
};

/** Land, das die USt-IdNr. nahelegt (Präfix wie HR, SI; EL = Griechenland). Ohne Präfix: null. */
export function countryFromVatId(vatId: string | null | undefined): string | null {
  const p = String(vatId ?? '').replace(/\s/g, '').toUpperCase().slice(0, 2);
  const c = p === 'EL' ? 'GR' : p;
  return /^[A-Z]{2}$/.test(c) && COUNTRY_NAMES[c] ? c : null;
}

/** Steuerfall in Worten für die Prüfliste: „19 % USt“, „Reverse Charge, ohne USt“ … oder was dafür fehlt. */
export function taxCaseText(country: string | null | undefined, vatId: string | null | undefined): string {
  const t = taxCaseFor(country, vatId);
  if (t.missing) return `${t.missing} fehlt`;
  return t.taxCase === 'domestic' ? `${t.vatRate} % USt` : t.taxCase === 'reverse_charge' ? 'Reverse Charge, ohne USt' : 'nicht im Inland steuerbar, ohne USt';
}
