// Länderregel (04.12.2026, Marko): Eine Stelle für alles, was bei Rechnungen vom Land des Kunden abhängt.
// Prüfen-Fenster im Admin, Rechnungsdaten des Kunden, PDF (Sprache, Vermerk), Mail und Export lesen hier.
// Ein neues Land braucht höchstens eine Zeile in den Tabellen unten; alle Länder der Welt sind wählbar.
//
//   Deutschland                 19 % USt                                   Konto 8400 (SKR03)
//   EU mit USt-IdNr.            Reverse Charge, § 13b UStG, ZM             Konto 8336
//   EU ohne gültige USt-IdNr.   gesperrt: USt-IdNr. fehlt
//   EWR (Norwegen …), Drittland nicht im Inland steuerbar, § 3a Abs. 2 UStG Konto 8338
//
// Kein Raten über die PLZ: Schwedische Postleitzahlen haben auch fünf Ziffern. Das Land kommt als Vorschlag
// (USt-IdNr., Sprache des Kontos) und wird bestätigt.
//
// Reine Logik ohne Datenbank und ohne Importe, damit Frontend (src/lib/laender.ts) und Tests sie nutzen.

export type DocLang = 'de' | 'en' | 'sv' | 'nb';
export type Region = 'DE' | 'EU' | 'EEA' | 'THIRD';
export type TaxCase = 'domestic' | 'reverse_charge' | 'not_taxable';

export const DOC_LANGS: readonly DocLang[] = ['de', 'en', 'sv', 'nb'];
export const DOC_LANG_NAMES: Record<DocLang, string> = { de: 'Deutsch', en: 'English', sv: 'Svenska', nb: 'Norsk' };

/** ISO 3166-1 alpha-2, dazu Kosovo (XK). */
export const ISO_COUNTRIES: readonly string[] = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT ' +
  'MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG ' +
  'UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');
const ISO = new Set(ISO_COUNTRIES);

export const EU_COUNTRIES: readonly string[] = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'];
const EU = new Set(EU_COUNTRIES);
const EEA = new Set(['NO', 'IS', 'LI']);

/** Namen, falls die Laufzeit keine Ländernamen kennt (Intl.DisplayNames). Deutsch reicht als Notnagel. */
const FALLBACK_DE: Record<string, string> = {
  DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', LI: 'Liechtenstein', SE: 'Schweden', NO: 'Norwegen', DK: 'Dänemark',
  FI: 'Finnland', IS: 'Island', NL: 'Niederlande', BE: 'Belgien', LU: 'Luxemburg', FR: 'Frankreich', IT: 'Italien', ES: 'Spanien',
  PT: 'Portugal', IE: 'Irland', PL: 'Polen', CZ: 'Tschechien', SK: 'Slowakei', HU: 'Ungarn', SI: 'Slowenien', HR: 'Kroatien',
  RO: 'Rumänien', BG: 'Bulgarien', GR: 'Griechenland', CY: 'Zypern', MT: 'Malta', EE: 'Estland', LV: 'Lettland', LT: 'Litauen',
  GB: 'Vereinigtes Königreich', US: 'Vereinigte Staaten', CA: 'Kanada', RS: 'Serbien', BA: 'Bosnien und Herzegowina',
  ME: 'Montenegro', MK: 'Nordmazedonien', AL: 'Albanien', XK: 'Kosovo', TR: 'Türkei', UA: 'Ukraine', AE: 'Vereinigte Arabische Emirate',
};

const LOCALE: Record<DocLang, string> = { de: 'de-DE', en: 'en-GB', sv: 'sv-SE', nb: 'nb-NO' };
const displayNames = new Map<string, Intl.DisplayNames | null>();
function namesIn(lang: DocLang): Intl.DisplayNames | null {
  if (!displayNames.has(lang)) {
    try { displayNames.set(lang, new Intl.DisplayNames([LOCALE[lang]], { type: 'region', fallback: 'none' })); } catch { displayNames.set(lang, null); }
  }
  return displayNames.get(lang) ?? null;
}

/** Ländercode aus Eingaben wie „se“, „EL“ (Griechenland in der USt-IdNr.), „UK“. Unbekannt: null. */
export function normCountry(input: unknown): string | null {
  const c = String(input ?? '').trim().toUpperCase();
  const v = c === 'EL' ? 'GR' : c === 'UK' ? 'GB' : c;
  return ISO.has(v) ? v : null;
}

export function countryName(code: string | null | undefined, lang: DocLang = 'de'): string {
  const c = normCountry(code);
  if (!c) return String(code ?? '');
  if (c === 'XK') return { de: 'Kosovo', en: 'Kosovo', sv: 'Kosovo', nb: 'Kosovo' }[lang];
  let n: string | undefined;
  try { n = namesIn(lang)?.of(c) ?? undefined; } catch { n = undefined; }
  return n && n !== c ? n : FALLBACK_DE[c] ?? c;
}

/** Alle Länder zum Auswählen, nach Namen sortiert; Deutschland, Schweden, Norwegen, Österreich, Schweiz zuerst. */
export const TOP_COUNTRIES = ['DE', 'SE', 'NO', 'AT', 'CH'];
export function countryOptions(lang: DocLang = 'de'): { code: string; name: string; region: Region }[] {
  const all = ISO_COUNTRIES.map((code) => ({ code, name: countryName(code, lang), region: regionOf(code) }));
  const top = TOP_COUNTRIES.map((c) => all.find((o) => o.code === c)!);
  const rest = all.filter((o) => !TOP_COUNTRIES.includes(o.code)).sort((a, b) => a.name.localeCompare(b.name, LOCALE[lang]));
  return [...top, ...rest];
}

export function regionOf(code: string | null | undefined): Region {
  const c = normCountry(code);
  if (c === 'DE') return 'DE';
  if (c && EU.has(c)) return 'EU';
  if (c && EEA.has(c)) return 'EEA';
  return 'THIRD';
}

export const REGION_LABEL: Record<Region, string> = { DE: 'Inland', EU: 'EU', EEA: 'EWR, nicht EU', THIRD: 'außerhalb der EU' };

// ---------------------------------------------------------------------------
// Steuernummer des Kunden
// ---------------------------------------------------------------------------

/** USt-IdNr.-Formate der EU (wie VIES). Schlüssel ist das Land, Präfix steht im Muster. */
const EU_VAT: Record<string, RegExp> = {
  AT: /^ATU\d{8}$/, BE: /^BE[01]\d{9}$/, BG: /^BG\d{9,10}$/, CY: /^CY\d{8}[A-Z]$/, CZ: /^CZ\d{8,10}$/, DE: /^DE\d{9}$/,
  DK: /^DK\d{8}$/, EE: /^EE\d{9}$/, GR: /^EL\d{9}$/, ES: /^ES[A-Z0-9]\d{7}[A-Z0-9]$/, FI: /^FI\d{8}$/,
  FR: /^FR[A-HJ-NP-Z0-9]{2}\d{9}$/, HR: /^HR\d{11}$/, HU: /^HU\d{8}$/, IE: /^IE(\d{7}[A-W][A-I]?|\d[A-Z+*]\d{5}[A-W])$/,
  IT: /^IT\d{11}$/, LT: /^LT(\d{9}|\d{12})$/, LU: /^LU\d{8}$/, LV: /^LV\d{11}$/, MT: /^MT\d{8}$/, NL: /^NL\d{9}B\d{2}$/,
  PL: /^PL\d{10}$/, PT: /^PT\d{9}$/, RO: /^RO\d{2,10}$/, SE: /^SE\d{10}01$/, SI: /^SI\d{8}$/, SK: /^SK\d{10}$/,
};
const EU_VAT_EXAMPLE: Record<string, string> = {
  AT: 'ATU12345678', BE: 'BE0123456789', DE: 'DE123456789', DK: 'DK12345678', FI: 'FI12345678', FR: 'FR12345678901',
  HR: 'HR12345678901', IT: 'IT12345678901', NL: 'NL123456789B01', PL: 'PL1234567890', SE: 'SE556677889901', SI: 'SI12345678',
};

/** Norwegisches Organisationsnummer: 9 Ziffern, Prüfziffer Modulo 11. */
function orgNrNo(v: string): boolean {
  const m = /^(?:NO)?(\d{9})(?:MVA)?$/.exec(v);
  if (!m) return false;
  const d = m[1].split('').map(Number);
  const w = [3, 2, 7, 6, 5, 4, 3, 2];
  const r = 11 - (w.reduce((s, x, i) => s + x * d[i], 0) % 11);
  const check = r === 11 ? 0 : r;
  return check !== 10 && check === d[8];
}

export interface TaxIdSpec {
  /** Bezeichnung in der Sprache des Dokuments */
  label: Record<DocLang, string>;
  placeholder: string;
  /** Pflicht, damit die Rechnung so gestellt werden darf (EU: Reverse Charge) */
  required: boolean;
  /** true/false = Format geprüft, null = kein Format bekannt */
  check: (v: string) => boolean | null;
}

const VAT_LABEL: Record<DocLang, string> = { de: 'USt-IdNr.', en: 'VAT ID', sv: 'Momsreg.nr', nb: 'MVA-nr.' };

export function taxIdSpec(country: string | null | undefined): TaxIdSpec {
  const c = normCountry(country);
  if (c === 'SE') return { label: { de: 'Momsreg.nr. (USt-IdNr.)', en: 'VAT reg. no.', sv: 'Momsreg.nr', nb: 'MVA-reg.nr.' }, placeholder: 'SE556677889901', required: true, check: (v) => EU_VAT.SE.test(cleanTaxId(v)) };
  if (c === 'NO') return { label: { de: 'Org.nr. (MVA)', en: 'Org. no. (MVA)', sv: 'Org.nr (MVA)', nb: 'Org.nr. (MVA)' }, placeholder: '923456783MVA', required: false, check: (v) => orgNrNo(cleanTaxId(v)) };
  if (c === 'CH' || c === 'LI') return { label: { de: 'UID / MWST-Nr.', en: 'UID / VAT no.', sv: 'UID / momsnr', nb: 'UID / MVA-nr.' }, placeholder: 'CHE-123.456.789 MWST', required: false, check: (v) => /^CHE-?\d{3}\.?\d{3}\.?\d{3}(MWST|TVA|IVA)?$/.test(cleanTaxId(v)) };
  if (c === 'GB') return { label: { de: 'VAT-Nr.', en: 'VAT reg. no.', sv: 'VAT-nr', nb: 'VAT-nr.' }, placeholder: 'GB123456789', required: false, check: (v) => /^GB(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/.test(cleanTaxId(v)) };
  if (c && EU.has(c)) return { label: VAT_LABEL, placeholder: EU_VAT_EXAMPLE[c] ?? `${c === 'GR' ? 'EL' : c}…`, required: c !== 'DE', check: (v) => EU_VAT[c].test(cleanTaxId(v)) };
  return { label: { de: 'Steuernummer (falls vorhanden)', en: 'Tax / VAT no. (if any)', sv: 'Skattenummer (om sådant finns)', nb: 'Skattenummer (hvis det finnes)' }, placeholder: '', required: false, check: () => null };
}

export const cleanTaxId = (v: unknown) => String(v ?? '').replace(/[\s]/g, '').toUpperCase();

/** EU-Land einer gültigen USt-IdNr. (Format), sonst null. */
export function euVatCountry(vatId: string | null | undefined): string | null {
  const v = cleanTaxId(vatId);
  for (const [c, re] of Object.entries(EU_VAT)) if (re.test(v)) return c;
  return null;
}

/** Land, das die Steuernummer nahelegt (Präfix wie SE, HR, EL, CHE; norwegische Org.nr. mit MVA). */
export function countryFromTaxId(taxId: string | null | undefined): string | null {
  const v = cleanTaxId(taxId);
  if (!v) return null;
  if (/^CHE/.test(v)) return 'CH';
  if (/^(NO)?\d{9}MVA$/.test(v) || /^NO\d{9}/.test(v)) return 'NO';
  return /^[A-Z]{2}/.test(v) ? normCountry(v.slice(0, 2)) : null;
}

// ---------------------------------------------------------------------------
// Steuerfall
// ---------------------------------------------------------------------------

export interface TaxRule {
  country: string;
  region: Region;
  taxCase: TaxCase;
  vatRate: number;
  /** Was für die Freigabe fehlt (dann gesperrt) */
  missing: string | null;
  /** Rechtsgrundlage für den Vermerk */
  legalRef: string | null;
  /** In die Zusammenfassende Meldung (EU, Reverse Charge) */
  zm: boolean;
  /** Erlöskonto (SKR03) */
  account: string;
}

export const VAT_RATE_DE = 19;
export const ACCOUNTS = { domestic: '8400', reverse_charge: '8336', not_taxable: '8338' } as const;

/**
 * Steuerfall aus Land und Steuernummer. Ohne Land nur vorläufig (für Entwürfe): Präfix der USt-IdNr., sonst
 * Deutschland. Freigeben lässt sich so eine Rechnung nicht, das Prüfen-Fenster verlangt das Land.
 */
export function taxRuleFor(country: string | null | undefined, taxId: string | null | undefined): TaxRule {
  const land = normCountry(country) ?? countryFromTaxId(taxId) ?? 'DE';
  const region = regionOf(land);
  if (region === 'DE') return { country: land, region, taxCase: 'domestic', vatRate: VAT_RATE_DE, missing: null, legalRef: null, zm: false, account: ACCOUNTS.domestic };
  if (region === 'EU') {
    const vatCountry = euVatCountry(taxId);
    if (vatCountry && vatCountry !== 'DE') return { country: land, region, taxCase: 'reverse_charge', vatRate: 0, missing: null, legalRef: '§ 13b UStG', zm: true, account: ACCOUNTS.reverse_charge };
    return { country: land, region, taxCase: 'domestic', vatRate: VAT_RATE_DE, missing: 'USt-IdNr. des Kunden (EU-Ausland)', legalRef: null, zm: false, account: ACCOUNTS.domestic };
  }
  return { country: land, region, taxCase: 'not_taxable', vatRate: 0, missing: null, legalRef: '§ 3a Abs. 2 UStG', zm: false, account: ACCOUNTS.not_taxable };
}

/** Steuerfall in Worten fürs Admin: „19 % USt“, „Reverse Charge, ohne USt“ … oder was fehlt. */
export function taxRuleText(r: TaxRule): string {
  if (r.missing) return `${r.missing} fehlt`;
  return r.taxCase === 'domestic' ? `${r.vatRate} % USt` : r.taxCase === 'reverse_charge' ? 'Reverse Charge, ohne USt' : 'nicht in Deutschland steuerbar, ohne USt';
}

/** Vermerk auf Rechnung und Storno in der Sprache des Dokuments, immer mit deutscher Rechtsgrundlage. */
export function taxNoteFor(taxCase: TaxCase | string | null | undefined, lang: DocLang): string | null {
  if (taxCase === 'reverse_charge') {
    return {
      de: 'Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge, § 13b UStG).',
      en: 'Reverse charge: VAT to be accounted for by the recipient (Art. 196 Directive 2006/112/EC; § 13b UStG).',
      sv: 'Omvänd skattskyldighet: köparen redovisar mervärdesskatten (artikel 196 direktiv 2006/112/EG; § 13b UStG).',
      nb: 'Omvendt avgiftsplikt: mottakeren beregner merverdiavgiften (artikkel 196 direktiv 2006/112/EF; § 13b UStG).',
    }[lang];
  }
  if (taxCase === 'not_taxable') {
    return {
      de: 'Nicht im Inland steuerbare Leistung (§ 3a Abs. 2 UStG). Steuerschuldnerschaft des Leistungsempfängers.',
      en: 'Not taxable in Germany (§ 3a (2) UStG). VAT, if any, to be accounted for by the recipient (reverse charge).',
      sv: 'Ej skattepliktig i Tyskland (§ 3a punkt 2 UStG). Eventuell mervärdesskatt redovisas av köparen (omvänd skattskyldighet).',
      nb: 'Ikke avgiftspliktig i Tyskland (§ 3a nr. 2 UStG). Eventuell merverdiavgift beregnes av mottakeren (omvendt avgiftsplikt).',
    }[lang];
  }
  return null;
}

// ---------------------------------------------------------------------------
// Sprache und Vorschlag
// ---------------------------------------------------------------------------

/** Sprachangabe (Konto, Body) → Dokumentsprache oder null. de-AT/de-CH lesen Deutsch. */
export function normDocLang(value: unknown): DocLang | null {
  const t = String(value ?? '').trim().toLowerCase().replace('_', '-').split('-')[0];
  if (t === 'de' || t === 'en' || t === 'sv') return t;
  if (t === 'nb' || t === 'no' || t === 'nn') return 'nb';
  return null;
}

/** Sprache der Rechnung: Sprache des Kontos, sonst nach Land (DACH Deutsch, SE Schwedisch, NO Norwegisch, sonst Englisch). */
export function docLangFor(country: string | null | undefined, accountLang?: unknown): DocLang {
  const a = normDocLang(accountLang);
  if (a) return a;
  const c = normCountry(country);
  if (c === 'DE' || c === 'AT' || c === 'CH' || c === 'LI') return 'de';
  if (c === 'SE') return 'sv';
  if (c === 'NO') return 'nb';
  return 'en';
}

/** Vorschlag fürs Land: Steuernummer, sonst Sprache des Kontos. Nie über die PLZ. */
export function suggestCountry(o: { taxId?: string | null; accountLang?: unknown }): { code: string; from: 'taxId' | 'language' } | null {
  const fromTax = countryFromTaxId(o.taxId);
  if (fromTax) return { code: fromTax, from: 'taxId' };
  const raw = String(o.accountLang ?? '').trim().toLowerCase().replace('_', '-');
  const byLang: Record<string, string> = { sv: 'SE', nb: 'NO', no: 'NO', nn: 'NO', 'de-at': 'AT', 'de-ch': 'CH', 'de-li': 'LI', de: 'DE' };
  const code = byLang[raw] ?? byLang[raw.split('-')[0]];
  return code ? { code, from: 'language' } : null;
}

// ---------------------------------------------------------------------------
// Postleitzahl (nur Hinweis, sperrt nichts)
// ---------------------------------------------------------------------------

const POSTAL: Record<string, [string, RegExp]> = {
  DE: ['80337', /^\d{5}$/], AT: ['1010', /^\d{4}$/], CH: ['8001', /^\d{4}$/], LI: ['9490', /^\d{4}$/], SE: ['111 22', /^\d{3} ?\d{2}$/],
  NO: ['0150', /^\d{4}$/], DK: ['1050', /^\d{4}$/], FI: ['00100', /^\d{5}$/], IS: ['101', /^\d{3}$/], NL: ['1011 AB', /^\d{4} ?[A-Z]{2}$/i],
  BE: ['1000', /^\d{4}$/], LU: ['L-1111', /^(L-)?\d{4}$/i], FR: ['75001', /^\d{5}$/], IT: ['00100', /^\d{5}$/], ES: ['28001', /^\d{5}$/],
  PT: ['1000-001', /^\d{4}-\d{3}$/], PL: ['00-001', /^\d{2}-\d{3}$/], CZ: ['110 00', /^\d{3} ?\d{2}$/], SK: ['811 01', /^\d{3} ?\d{2}$/],
  HU: ['1011', /^\d{4}$/], SI: ['1000', /^\d{4}$/], HR: ['10000', /^\d{5}$/], RS: ['11000', /^\d{5}$/], BA: ['71000', /^\d{5}$/],
  GB: ['SW1A 1AA', /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i], IE: ['D02 X285', /^[A-Z\d]{3} ?[A-Z\d]{4}$/i], US: ['10001', /^\d{5}(-\d{4})?$/],
};

export function postalSpec(country: string | null | undefined): { placeholder: string; check: (v: string) => boolean | null } {
  const p = POSTAL[normCountry(country) ?? ''];
  return p ? { placeholder: p[0], check: (v) => p[1].test(String(v ?? '').trim()) } : { placeholder: '', check: () => null };
}

// ---------------------------------------------------------------------------
// Formate im Dokument
// ---------------------------------------------------------------------------

/** Betrag in Euro im Format der Sprache (12.590,20 € · €12,590.20 · 12 590,20 €). */
export function moneyIn(cents: number, lang: DocLang): string {
  const n = new Intl.NumberFormat(LOCALE[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)
    .replace(/[  ]/g, ' ').replace(/−/g, '-');
  return lang === 'en' ? (n.startsWith('-') ? `-€${n.slice(1)}` : `€${n}`) : `${n} €`;
}

/** Datum (ISO) im Format der Sprache (18.12.2026 · 18 Dec 2026 · 2026-12-18 · 18.12.2026). */
export function dateIn(iso: string | null | undefined, lang: DocLang): string {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  if (lang === 'sv') return String(iso).slice(0, 10);
  if (lang === 'en') return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
  return d.toLocaleDateString(lang === 'nb' ? 'nb-NO' : 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
}

/** Quartal fürs Melden (ZM), z. B. „Q4 2026“. */
export const quarterOf = (iso: string) => `Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1} ${iso.slice(0, 4)}`;
