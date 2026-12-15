import { describe, expect, it } from 'vitest';
import {
  BANK, NUMBERING, applyBillingSettings, counterYear, formatNumber, loadBillingSettings, releaseBlockers,
} from '../../supabase/functions/_shared/billing-config';

const IBAN = 'DE87123456781234567890'; // künstlich, Prüfziffer stimmt

describe('Rechnungsdaten aus dem Admin (billing_settings)', () => {
  it('ohne Eintrag: Freigabe gesperrt (Nummernkreis und Bank fehlen)', () => {
    applyBillingSettings(null);
    expect(releaseBlockers('invoice')).toEqual(['Nummernkreis für Rechnungen', 'Bankverbindung']);
  });

  it('mit Eintrag: frei, Bank normalisiert, Start übernommen', () => {
    applyBillingSettings({ bank_holder: 'Beispiel GmbH', bank_iban: 'de87 1234 5678 1234 5678 90', bank_bic: 'abcddeffxxx', number_invoice: 'MH-{YYYY}-{NNNN}', number_invoice_start: 5 });
    expect(releaseBlockers('invoice')).toEqual([]);
    expect(BANK).toMatchObject({ holder: 'Beispiel GmbH', iban: IBAN, bic: 'ABCDDEFFXXX' });
    expect(NUMBERING.invoice).toEqual({ template: 'MH-{YYYY}-{NNNN}', startNext: 5 });
    expect(releaseBlockers('credit_note')).toEqual(['Nummernkreis für Gutschriften']);
  });

  it('leere Felder fallen auf die Secrets zurück (hier: leer)', () => {
    applyBillingSettings({ bank_holder: '  ', bank_iban: null, number_invoice: '' });
    expect(BANK.iban).toBe('');
    expect(NUMBERING.invoice.template).toBe('');
  });

  it('Tabelle fehlt oder Fehler: kein Abbruch, Secrets gelten', async () => {
    applyBillingSettings({ bank_iban: IBAN, bank_holder: 'X GmbH' });
    const kaputt = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { message: 'relation does not exist' } }) }) }) }) };
    await loadBillingSettings(kaputt);
    expect(BANK.iban).toBe('');
    const wirft = { from: () => { throw new Error('offline'); } };
    await expect(loadBillingSettings(wirft)).resolves.toBeUndefined();
  });

  it('lädt die Zeile aus der Datenbank', async () => {
    const db = { from: (t: string) => ({ select: () => ({ eq: (_c: string, key: string) => ({ maybeSingle: async () => ({ data: t === 'billing_settings' && key === 'rechnungsdaten' ? { value: { number_invoice: 'RE{NNNN}', number_invoice_start: 13 } } : null, error: null }) }) }) }) };
    await loadBillingSettings(db);
    expect(NUMBERING.invoice).toEqual({ template: 'RE{NNNN}', startNext: 13 });
  });

  it('Zähler: mit Jahr je Jahr, ohne Jahr fortlaufend (Anschluss an Lexware)', () => {
    expect(counterYear('MH-{YYYY}-{NNNN}', 2026)).toBe(2026);
    expect(counterYear('MH-{YY}/{NNN}', 2027)).toBe(2027);
    expect(counterYear('RE{NNNN}', 2027)).toBe(0);
    expect(formatNumber('RE{NNNN}', 2027, 13)).toBe('RE0013');
    expect(formatNumber('MH-{YYYY}-{NNNN}', 2026, 1)).toBe('MH-2026-0001');
  });
});
