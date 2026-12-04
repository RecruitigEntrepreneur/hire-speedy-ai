import { describe, expect, it } from 'vitest';
import { COUNTRY_NAMES, countryFromVatId, taxCaseText } from '../../supabase/functions/_shared/billing-config';

// Land fehlt im Prüfen-Fenster (04.12.2026, GHQI d.o.o.): Vorschlag aus der USt-IdNr. und Steuerfall je Land
describe('Land des Kunden wählen', () => {
  it('USt-IdNr. schlägt das Land vor', () => {
    expect(countryFromVatId('HR 12345678901')).toBe('HR');
    expect(countryFromVatId('SI12345678')).toBe('SI');
    expect(countryFromVatId('EL123456789')).toBe('GR');
    expect(countryFromVatId('123456789')).toBeNull();
    expect(countryFromVatId(null)).toBeNull();
  });
  it('je Land steht, was es für die Rechnung heißt', () => {
    expect(taxCaseText('DE', 'HR12345678901')).toBe('19 % USt');
    expect(taxCaseText('HR', 'HR12345678901')).toBe('Reverse Charge, ohne USt');
    expect(taxCaseText('RS', null)).toBe('nicht im Inland steuerbar, ohne USt');
    expect(taxCaseText('HR', null)).toBe('USt-IdNr. des Kunden (EU-Ausland) fehlt');
  });
  it('alle EU-Länder und die Balkan-Länder sind wählbar', () => {
    for (const c of ['HR', 'SI', 'RS', 'BA', 'ME', 'MK', 'BG', 'RO', 'GR', 'SK']) expect(COUNTRY_NAMES[c]).toBeTruthy();
  });
});
