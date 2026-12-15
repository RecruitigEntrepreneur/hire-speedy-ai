import { describe, expect, it } from 'vitest';
import { PDF_T, pctIn, translateLine } from '../../supabase/functions/_shared/invoice-texte';

// Rechnung, Storno und Mahnung in vier Sprachen (Länderregel 04.12.2026)
describe('Texte je Sprache', () => {
  it('jede Sprache hat alle Texte', () => {
    const keys = Object.keys(PDF_T.de).sort();
    for (const l of ['en', 'sv', 'nb'] as const) expect(Object.keys(PDF_T[l]).sort()).toEqual(keys);
  });
  it('Deutsch bleibt beim bisherigen Wortlaut', () => {
    expect(PDF_T.de.invoiceNo).toBe('Rechnungsnummer');
    expect(PDF_T.de.payBy('18.12.2026')).toBe('Bitte überweisen Sie den Gesamtbetrag ohne Abzug bis 18.12.2026.');
    expect(PDF_T.de.level(2)).toBe('2. Mahnung');
  });
  it('Steuernummer mit Possessiv klein, Abkürzungen bleiben', () => {
    expect(PDF_T.sv.yourTaxId('Momsreg.nr')).toBe('Ert momsreg.nr');
    expect(PDF_T.nb.yourTaxId('Org.nr. (MVA)')).toBe('Deres org.nr. (MVA)');
    expect(PDF_T.nb.yourTaxId('MVA-nr.')).toBe('Deres MVA-nr.');
  });
  it('Prozent im Format der Sprache', () => {
    expect(pctIn(22.5, 'de')).toBe('22,5');
    expect(pctIn('22,5', 'en')).toBe('22.5');
  });
});

describe('Gespeicherte deutsche Positionen übersetzen', () => {
  const detail = 'Bemessungsgrundlage: Bruttojahreszielgehalt 80.000,00 € × 23 % (Matchunt Continuity 90)';
  it('Deutsch unverändert', () => {
    expect(translateLine('Personalvermittlung: PTA (m/w/d)', 'de')).toBe('Personalvermittlung: PTA (m/w/d)');
    expect(translateLine(detail, 'de')).toBe(detail);
  });
  it('Titel und Angaben mit Beträgen und Daten im Format der Sprache', () => {
    expect(translateLine('Personalvermittlung: Sales Lead (m/w/d)', 'en')).toBe('Recruitment services: Sales Lead (m/w/d)');
    expect(translateLine('Kandidat/in: Alex Beispiel · Beginn 01.02.2027', 'sv')).toBe('Kandidat: Alex Beispiel · Tillträde 2027-02-01');
    expect(translateLine('Arbeitsvertrag geschlossen am 25.11.2026', 'en')).toBe('Employment contract signed on 25 Nov 2026');
    expect(translateLine(detail, 'en')).toBe('Basis: annual gross target salary €80,000.00 × 23% (Matchunt Continuity 90)');
    expect(translateLine(detail, 'nb')).toBe('Grunnlag: årlig brutto mållønn 80 000,00 € × 23 % (Matchunt Continuity 90)');
  });
  it('Nachbesetzung, Unterschied, Storno und Korrektur', () => {
    expect(translateLine('Nachbesetzung: PTA, Unterschied zum höheren Gehalt', 'en')).toBe('Replacement: PTA, difference for the higher salary');
    expect(translateLine('Bruttojahreszielgehalt 50.000,00 € statt 46.000,00 € · Unterschied 4.000,00 € × 23 %', 'sv'))
      .toBe('Årlig bruttomållön 50 000,00 € i stället för 46 000,00 € · skillnad 4 000,00 € × 23 %');
    expect(translateLine('Storno: Personalvermittlung: PTA', 'nb')).toBe('Kreditering: Rekrutteringstjeneste: PTA');
    expect(translateLine('zu Rechnung MH-2026-0001 vom 04.12.2026', 'sv')).toBe('avser faktura MH-2026-0001 av 2026-12-04');
    expect(translateLine('Korrektur der Rechnung MH-2026-0001: falsches Gehalt', 'en')).toBe('Correction of invoice MH-2026-0001: falsches Gehalt');
    expect(translateLine('Angebot angenommen am 04.12.2026', 'nb')).toBe('Tilbudet akseptert 04.12.2026');
  });
  it('Unbekanntes bleibt stehen', () => {
    expect(translateLine('Sondervereinbarung laut Mail', 'en')).toBe('Sondervereinbarung laut Mail');
  });
});
