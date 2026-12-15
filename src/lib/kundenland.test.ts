import { describe, expect, it } from 'vitest';
import { COUNTRY_NAMES, countryFromVatId, isReverseCharge, taxCaseFor, taxCaseText } from '../../supabase/functions/_shared/billing-config';
import {
  countryName, countryOptions, dateIn, docLangFor, moneyIn, normCountry, postalSpec, regionOf, suggestCountry, taxIdSpec, taxNoteFor, taxRuleFor,
} from '../../supabase/functions/_shared/laender';

// Länderregel (04.12.2026): Schweden, Norwegen und jedes andere Land
describe('Steuerfall je Land', () => {
  it('Deutschland 19 %, Schweden mit Momsreg.nr. Reverse Charge mit ZM, Norwegen nicht steuerbar ohne ZM', () => {
    expect(taxRuleFor('DE', null)).toMatchObject({ taxCase: 'domestic', vatRate: 19, zm: false, account: '8400' });
    expect(taxRuleFor('SE', 'SE556677889901')).toMatchObject({ taxCase: 'reverse_charge', vatRate: 0, zm: true, account: '8336', legalRef: '§ 13b UStG' });
    expect(taxRuleFor('NO', '923456783MVA')).toMatchObject({ taxCase: 'not_taxable', region: 'EEA', zm: false, account: '8338', legalRef: '§ 3a Abs. 2 UStG' });
    expect(taxRuleFor('CH', null)).toMatchObject({ taxCase: 'not_taxable', region: 'THIRD' });
    expect(taxRuleFor('RS', null).taxCase).toBe('not_taxable');
  });
  it('EU ohne gültige USt-IdNr. ist gesperrt', () => {
    expect(taxRuleFor('SE', null).missing).toBe('USt-IdNr. des Kunden (EU-Ausland)');
    expect(taxRuleFor('SE', 'SE5566778899').missing).not.toBeNull(); // ohne „01“ am Ende
    expect(taxRuleFor('HR', 'HR1234').missing).not.toBeNull();
    expect(taxRuleFor('HR', 'HR 12345678901').missing).toBeNull();
    expect(isReverseCharge('DE123456789')).toBe(false);
  });
  it('ohne Land nur vorläufig: Präfix der Steuernummer, sonst Deutschland', () => {
    expect(taxCaseFor(null, 'SE556677889901').taxCase).toBe('reverse_charge');
    expect(taxCaseFor(null, null).taxCase).toBe('domestic');
    expect(taxCaseText('RS', null)).toBe('nicht in Deutschland steuerbar, ohne USt');
  });
});

describe('Steuernummer, PLZ und Vorschlag', () => {
  it('Formate je Land', () => {
    expect(taxIdSpec('SE').check('SE556677889901')).toBe(true);
    expect(taxIdSpec('SE').required).toBe(true);
    expect(taxIdSpec('NO').check('923 456 783 MVA')).toBe(true);
    expect(taxIdSpec('NO').check('923456789MVA')).toBe(false); // Prüfziffer
    expect(taxIdSpec('NO').required).toBe(false);
    expect(taxIdSpec('CH').check('CHE-123.456.789 MWST')).toBe(true);
    expect(taxIdSpec('BR').check('irgendwas')).toBeNull();
    expect(postalSpec('SE').check('111 22')).toBe(true);
    expect(postalSpec('NO').check('11122')).toBe(false);
  });
  it('Vorschlag aus Steuernummer, sonst Kontosprache, nie aus der PLZ', () => {
    expect(suggestCountry({ taxId: 'HR12345678901' })).toEqual({ code: 'HR', from: 'taxId' });
    expect(suggestCountry({ taxId: '923456783MVA' })).toEqual({ code: 'NO', from: 'taxId' });
    expect(suggestCountry({ taxId: 'CHE-123.456.789' })).toEqual({ code: 'CH', from: 'taxId' });
    expect(suggestCountry({ accountLang: 'sv' })).toEqual({ code: 'SE', from: 'language' });
    expect(suggestCountry({ accountLang: 'nb' })).toEqual({ code: 'NO', from: 'language' });
    expect(suggestCountry({ accountLang: 'en' })).toBeNull();
    expect(countryFromVatId('123456789')).toBeNull();
  });
});

describe('Länder, Sprache, Formate', () => {
  it('alle Länder wählbar, Deutschland, Schweden, Norwegen oben', () => {
    const o = countryOptions('de');
    expect(o.length).toBeGreaterThan(240);
    expect(o.slice(0, 3).map((x) => x.code)).toEqual(['DE', 'SE', 'NO']);
    expect(COUNTRY_NAMES.SE).toBe('Schweden');
    expect(COUNTRY_NAMES.BR).toBe('Brasilien');
    expect(countryName('SE', 'sv')).toBe('Sverige');
    expect(countryName('NO', 'nb')).toBe('Norge');
    expect(normCountry('el')).toBe('GR');
    expect(regionOf('NO')).toBe('EEA');
  });
  it('Sprache der Rechnung: Konto, sonst Land', () => {
    expect(docLangFor('SE')).toBe('sv');
    expect(docLangFor('NO')).toBe('nb');
    expect(docLangFor('AT')).toBe('de');
    expect(docLangFor('HR')).toBe('en');
    expect(docLangFor('SE', 'de-CH')).toBe('de');
  });
  it('Beträge, Daten und Vermerk je Sprache', () => {
    expect(moneyIn(1259020, 'de')).toBe('12.590,20 €');
    expect(moneyIn(1259020, 'en')).toBe('€12,590.20');
    expect(moneyIn(1259020, 'sv')).toBe('12 590,20 €');
    expect(moneyIn(-50000, 'en')).toBe('-€500.00');
    expect(dateIn('2026-12-18', 'de')).toBe('18.12.2026');
    expect(dateIn('2026-12-18', 'sv')).toBe('2026-12-18');
    expect(dateIn('2026-12-18', 'en')).toBe('18 Dec 2026');
    expect(dateIn('2026-12-18', 'nb')).toBe('18.12.2026');
    expect(taxNoteFor('reverse_charge', 'sv')).toContain('Omvänd skattskyldighet');
    expect(taxNoteFor('not_taxable', 'nb')).toContain('§ 3a nr. 2 UStG');
    expect(taxNoteFor('domestic', 'de')).toBeNull();
  });
});
