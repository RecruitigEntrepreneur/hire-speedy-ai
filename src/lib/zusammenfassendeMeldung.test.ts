import { describe, expect, it } from 'vitest';
import {
  quartalOf, zmImportCsv, zmListeCsv, zmMeldung, zmQuarterOf, zmVatId, type ZmBeleg,
} from '../../supabase/functions/_shared/zusammenfassende-meldung';

// Länderregel Schritt 3 (04.12.2026): Zusammenfassende Meldung je Quartal
const b = (o: Partial<ZmBeleg> & Pick<ZmBeleg, 'id' | 'number' | 'issuedOn' | 'netCents'>): ZmBeleg => ({
  type: 'invoice', serviceOn: null, vatId: 'HR12345678901', taxCase: 'reverse_charge', customer: 'Beispiel d.o.o.', correctsId: null, ...o,
});

describe('Quartal und Frist', () => {
  it('Q4 2026: Oktober bis Dezember, Abgabe 25.01.2027 (Montag)', () => {
    expect(quartalOf('2026-12')).toEqual({ key: '2026-Q4', label: 'Q4 2026', from: '2026-10-01', to: '2026-12-31', deadline: '2027-01-25' });
  });
  it('fällt der 25. aufs Wochenende, gilt der Montag', () => {
    expect(quartalOf('2026-05-14').deadline).toBe('2026-07-27'); // 25.07.2026 ist ein Samstag
    expect(quartalOf('2027-02').deadline).toBe('2027-04-26'); // 25.04.2027 ist ein Sonntag
    expect(quartalOf('2028-02').to).toBe('2028-03-31');
  });
});

describe('USt-IdNr. für die Meldung', () => {
  it('mit Länderpräfix, ohne Leerzeichen; Griechenland EL', () => {
    expect(zmVatId('hr 1234 5678 901')).toEqual({ vatId: 'HR12345678901', prefix: 'HR', country: 'HR' });
    expect(zmVatId('EL123456789')?.prefix).toBe('EL');
    expect(zmVatId('ATU12345678')?.vatId).toBe('ATU12345678');
  });
  it('deutsche, norwegische oder kaputte Nummern zählen nicht', () => {
    expect(zmVatId('DE123456789')).toBeNull();
    expect(zmVatId('923456783MVA')).toBeNull();
    expect(zmVatId('HR123')).toBeNull();
    expect(zmVatId(null)).toBeNull();
  });
});

describe('Welches Quartal', () => {
  it('Rechnung zählt im Quartal der Leistung, auch wenn sie erst danach gestellt wird', () => {
    const r = b({ id: 'a', number: 'MH-2026-0010', issuedOn: '2026-10-05', serviceOn: '2026-09-29', netCents: 1000000 });
    expect(zmQuarterOf(r, [r])).toEqual({ key: '2026-Q3', note: 'Leistung im Q3 2026, Rechnung erst im Q4 2026' });
  });
  it('Storno ohne neue Rechnung mindert das Quartal des Stornos, Storno mit neuer Rechnung das der Leistung', () => {
    const orig = b({ id: 'o', number: 'MH-2026-0001', issuedOn: '2026-09-10', serviceOn: '2026-09-01', netCents: 1840000 });
    const storno = b({ id: 's', number: 'MH-S-2026-0001', type: 'cancellation', issuedOn: '2026-10-20', serviceOn: '2026-09-01', netCents: -1840000, correctsId: 'o' });
    expect(zmQuarterOf(storno, [orig, storno]).key).toBe('2026-Q4');
    const neu = b({ id: 'n', number: 'MH-2026-0011', issuedOn: '2026-10-20', serviceOn: '2026-09-01', netCents: 1840000, correctsId: 'o' });
    expect(zmQuarterOf(storno, [orig, storno, neu]).key).toBe('2026-Q3');
  });
});

describe('Meldung', () => {
  it('eine Zeile je USt-IdNr., Summe in vollen Euro; nur Reverse Charge', () => {
    const m = zmMeldung([
      b({ id: '1', number: 'MH-2026-0007', issuedOn: '2026-11-02', serviceOn: '2026-10-28', netCents: 2132000 }),
      b({ id: '2', number: 'MH-2026-0008', issuedOn: '2026-12-01', serviceOn: '2026-11-25', netCents: 1234550 }),
      b({ id: '3', number: 'MH-2026-0009', issuedOn: '2026-12-02', netCents: 900000, vatId: 'EL123456789', customer: 'Paradeigma A.E.' }),
      b({ id: '4', number: 'MH-2026-0006', issuedOn: '2026-10-15', netCents: 1058000, vatId: null, taxCase: 'domestic', customer: 'Beispiel GmbH' }),
    ], '2026-Q4');
    expect(m.rows.map((r) => [r.vatId, r.euro, r.posten.length])).toEqual([['EL123456789', 9000, 1], ['HR12345678901', 33666, 2]]);
    expect(m.euro).toBe(42666);
    expect(m.problems).toEqual([]);
  });
  it('fehlende USt-IdNr. bei Reverse Charge: nicht gemeldet, als Problem gelistet', () => {
    const m = zmMeldung([b({ id: '1', number: 'MH-2026-0012', issuedOn: '2026-11-02', netCents: 500000, vatId: null })], '2026-Q4');
    expect(m.rows).toEqual([]);
    expect(m.problems).toEqual([{ number: 'MH-2026-0012', customer: 'Beispiel d.o.o.', why: 'USt-IdNr. fehlt' }]);
  });
  it('Rechnung und Storno im selben Quartal: nichts zu melden', () => {
    const m = zmMeldung([
      b({ id: 'o', number: 'MH-2026-0013', issuedOn: '2026-10-05', netCents: 700000 }),
      b({ id: 's', number: 'MH-S-2026-0002', type: 'cancellation', issuedOn: '2026-10-09', netCents: -700000, correctsId: 'o' }),
    ], '2026-Q4');
    expect(m.rows).toEqual([]);
    expect(m.zeroed.map((r) => r.vatId)).toEqual(['HR12345678901']);
  });
  it('Storno ohne neue Rechnung: negative Zeile im Quartal des Stornos', () => {
    const all = [
      b({ id: 'o', number: 'MH-2026-0001', issuedOn: '2026-09-10', serviceOn: '2026-09-01', netCents: 1840000 }),
      b({ id: 's', number: 'MH-S-2026-0001', type: 'cancellation', issuedOn: '2026-10-20', serviceOn: '2026-09-01', netCents: -1840000, correctsId: 'o' }),
    ];
    expect(zmMeldung(all, '2026-Q4').rows.map((r) => r.euro)).toEqual([-18400]);
    expect(zmMeldung(all, '2026-Q3').rows.map((r) => r.euro)).toEqual([18400]);
  });
  it('Belege aus diesem Quartal, die ein früheres ändern, stehen als Nachtrag da; Korrektur mit gleichem Betrag nicht', () => {
    const spaet = b({ id: 'a', number: 'MH-2026-0010', issuedOn: '2026-10-05', serviceOn: '2026-09-29', netCents: 1000000 });
    expect(zmMeldung([spaet], '2026-Q4').nachtraege).toEqual([{ quarter: 'Q3 2026', netCents: 1000000, numbers: ['MH-2026-0010'] }]);
    expect(zmMeldung([spaet], '2026-Q3').rows.map((r) => r.posten[0].note)).toEqual(['Leistung im Q3 2026, Rechnung erst im Q4 2026']);
    const korrektur = [
      b({ id: 'o', number: 'MH-2026-0001', issuedOn: '2026-09-10', serviceOn: '2026-09-01', netCents: 1840000 }),
      b({ id: 's', number: 'MH-S-2026-0001', type: 'cancellation', issuedOn: '2026-10-20', serviceOn: '2026-09-01', netCents: -1840000, correctsId: 'o' }),
      b({ id: 'n', number: 'MH-2026-0011', issuedOn: '2026-10-20', serviceOn: '2026-09-01', netCents: 1840000, correctsId: 'o' }),
    ];
    expect(zmMeldung(korrektur, '2026-Q4')).toMatchObject({ rows: [], nachtraege: [] });
    expect(zmMeldung(korrektur, '2026-Q3').rows.map((r) => r.euro)).toEqual([18400]);
  });
});

describe('Dateien', () => {
  const m = zmMeldung([
    b({ id: '1', number: 'MH-2026-0007', issuedOn: '2026-11-02', netCents: 2132000 }),
    b({ id: '2', number: 'MH-S-2026-0003', type: 'cancellation', issuedOn: '2026-11-20', netCents: -300000, vatId: 'ATU12345678', customer: 'Beispiel Wien GmbH' }),
    b({ id: '3', number: 'MH-2026-0012', issuedOn: '2026-11-02', netCents: 500000, vatId: null }),
  ], '2026-Q4');
  it('BZSt-Portal: Version 3.0, Kopfzeile, eine Zeile je USt-IdNr., nur ASCII, ohne BOM', () => {
    const csv = zmImportCsv(m.rows);
    expect(csv).toBe('#v3.0\r\n#ve3.2.1\r\nUmsatzsteuer-Identifikationsnummer (USt-IdNr.),Summe (Euro),Art der Leistung\r\nATU12345678,-3000,S\r\nHR12345678901,21320,S\r\n');
    expect(/^[\x20-\x7e\r\n]*$/.test(csv)).toBe(true);
  });
  it('Liste für den Steuerberater: Excel-CSV mit Belegen und dem, was fehlt', () => {
    const csv = zmListeCsv('Q4 2026', m);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Q4 2026;HR;HR12345678901;Beispiel d.o.o.;21320,00;21320;S;MH-2026-0007 (21320,00);');
    expect(csv).toContain('MH-2026-0012;nicht gemeldet: USt-IdNr. fehlt');
  });
});
