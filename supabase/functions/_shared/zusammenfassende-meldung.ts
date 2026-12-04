// Zusammenfassende Meldung (ZM) für Rechnungen mit Reverse Charge an Kunden in der EU (Länderregel Schritt 3, 04.12.2026).
//
// Reine Funktionen (Import nur laender.ts und buchhaltung-rechnen.ts), getestet in src/lib/zusammenfassendeMeldung.test.ts.
//
// Welche Belege: Ausgangsrechnungen und Stornos mit Steuerfall reverse_charge (sonstige Leistung, Art „S“).
// Welches Quartal (§ 18a Abs. 8 UStG: Quartal, in dem die Leistung ausgeführt wurde):
//   Rechnung                       Quartal des Leistungsdatums (Unterschrift), sonst des Rechnungsdatums
//   Storno mit neuer Rechnung      wie die Rechnung (nur Papier berichtigt, Leistungsdatum bleibt)
//   Storno ohne neue Rechnung      Quartal des Stornos (Minderung, § 18a Abs. 7 i. V. m. § 17 UStG)
// Pro USt-IdNr. eine Zeile, Summe der Nettobeträge in vollen Euro (gerundet).
//
// Datei fürs BZSt-Portal nach der ELSTER-Hilfe „Import von Meldelisten zur Zusammenfassenden Meldung“
// (Stand 04.12.2026: CSV-Version 3.0, Excel-Version 3.2.1, UTF-8, USt-IdNr. mit Länderpräfix, höchstens 1500 Zeilen).
import { cleanTaxId, euVatCountry } from './laender.ts';
import { centsDe, csvFile } from './buchhaltung-rechnen.ts';

export const ZM_CSV_VERSION = '3.0';
export const ZM_EXCEL_VERSION = '3.2.1';
export const ZM_MAX_ROWS = 1500;
export const ZM_HEADER = 'Umsatzsteuer-Identifikationsnummer (USt-IdNr.),Summe (Euro),Art der Leistung';

export interface ZmBeleg {
  id: string;
  number: string;
  type: 'invoice' | 'cancellation';
  /** Rechnungsdatum (ISO) */
  issuedOn: string;
  /** Leistungsdatum (ISO), bei Stornos das der ursprünglichen Rechnung */
  serviceOn: string | null;
  /** Netto in Cent, Storno negativ */
  netCents: number;
  vatId: string | null;
  taxCase: string | null;
  customer: string;
  /** Storno und neue Rechnung: die berichtigte Rechnung */
  correctsId: string | null;
}

export interface ZmPosten { number: string; netCents: number; issuedOn: string; serviceOn: string | null; note: string | null }
export interface ZmZeile {
  /** USt-IdNr. wie gemeldet, mit Länderpräfix (Griechenland EL) */
  vatId: string;
  /** Präfix der USt-IdNr. (Länderkennzeichen der ZM) */
  prefix: string;
  customer: string;
  netCents: number;
  /** Summe in vollen Euro, wie gemeldet */
  euro: number;
  art: 'S';
  posten: ZmPosten[];
}
export interface ZmProblem { number: string; customer: string; why: string }
/** Belege aus diesem Quartal, die die Summe eines früheren Quartals ändern (dort berichtigen) */
export interface ZmNachtrag { quarter: string; netCents: number; numbers: string[] }

export interface Quartal { key: string; label: string; from: string; to: string; deadline: string }

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Quartal eines Datums oder Monats: Schlüssel „2026-Q4“. */
export const quarterKeyOf = (iso: string) => `${iso.slice(0, 4)}-Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1}`;

/** Quartal mit Zeitraum und Abgabefrist (25. Tag nach Quartalsende, Wochenende → Montag, § 108 Abs. 3 AO). */
export function quartalOf(isoOrPeriod: string): Quartal {
  const key = quarterKeyOf(isoOrPeriod);
  const y = Number(key.slice(0, 4));
  const q = Number(key.slice(6));
  const m1 = (q - 1) * 3 + 1;
  const m3 = m1 + 2;
  const from = `${y}-${pad(m1)}-01`;
  const to = `${y}-${pad(m3)}-${pad(lastDay(y, m3))}`;
  const dy = q === 4 ? y + 1 : y;
  const dm = q === 4 ? 1 : m3 + 1;
  const d = new Date(Date.UTC(dy, dm - 1, 25));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return { key, label: `Q${q} ${y}`, from, to, deadline: d.toISOString().slice(0, 10) };
}

export const quarterLabel = (key: string) => `${key.slice(5)} ${key.slice(0, 4)}`;

/** Quartal, in das der Beleg gehört, und warum (für den Hinweis). */
export function zmQuarterOf(b: ZmBeleg, all: ZmBeleg[]): { key: string; note: string | null } {
  const service = (b.serviceOn ?? b.issuedOn).slice(0, 10);
  if (b.type === 'cancellation') {
    const replaced = !!b.correctsId && all.some((x) => x.type === 'invoice' && x.correctsId === b.correctsId);
    if (!replaced) return { key: quarterKeyOf(b.issuedOn), note: 'Storno ohne neue Rechnung: mindert das Quartal des Stornos' };
    return { key: quarterKeyOf(service), note: 'Storno mit neuer Rechnung: zählt im Quartal der Leistung' };
  }
  const key = quarterKeyOf(service);
  return { key, note: key !== quarterKeyOf(b.issuedOn) ? `Leistung im ${quarterLabel(key)}, Rechnung erst im ${quarterLabel(quarterKeyOf(b.issuedOn))}` : null };
}

/** Gemeldete Form der USt-IdNr.: nur Großbuchstaben und Ziffern, mit Präfix; null, wenn keine gültige EU-USt-IdNr. */
export function zmVatId(vatId: string | null | undefined): { vatId: string; prefix: string; country: string } | null {
  const v = cleanTaxId(vatId).replace(/[^A-Z0-9+*]/g, '');
  const country = euVatCountry(v);
  if (!country || country === 'DE') return null;
  if (v.length < 7 || v.length > 14) return null;
  return { vatId: v, prefix: v.slice(0, 2), country };
}

/** Meldung für ein Quartal aus allen Reverse-Charge-Belegen ab Quartalsbeginn. */
export function zmMeldung(belege: ZmBeleg[], quarterKey: string): { rows: ZmZeile[]; problems: ZmProblem[]; nachtraege: ZmNachtrag[]; netCents: number; euro: number; zeroed: ZmZeile[] } {
  const rc = belege.filter((b) => b.taxCase === 'reverse_charge');
  const q = quartalOf(`${quarterKey.slice(0, 4)}-${pad((Number(quarterKey.slice(6)) - 1) * 3 + 1)}`);
  const byVat = new Map<string, ZmZeile>();
  const problems: ZmProblem[] = [];
  const frueher = new Map<string, ZmNachtrag>();
  for (const b of rc) {
    const { key, note } = zmQuarterOf(b, rc);
    const issuedHere = b.issuedOn.slice(0, 10) >= q.from && b.issuedOn.slice(0, 10) <= q.to;
    if (key !== quarterKey) {
      if (issuedHere && key < quarterKey) {
        const n = frueher.get(key) ?? { quarter: quarterLabel(key), netCents: 0, numbers: [] };
        n.netCents += b.netCents;
        n.numbers.push(b.number);
        frueher.set(key, n);
      }
      continue;
    }
    const v = zmVatId(b.vatId);
    if (!v) {
      problems.push({ number: b.number, customer: b.customer, why: b.vatId ? `USt-IdNr. ${b.vatId} ist keine gültige EU-USt-IdNr.` : 'USt-IdNr. fehlt' });
      continue;
    }
    const row = byVat.get(v.vatId) ?? { vatId: v.vatId, prefix: v.prefix, customer: b.customer, netCents: 0, euro: 0, art: 'S' as const, posten: [] };
    row.netCents += b.netCents;
    row.posten.push({ number: b.number, netCents: b.netCents, issuedOn: b.issuedOn.slice(0, 10), serviceOn: b.serviceOn?.slice(0, 10) ?? null, note });
    byVat.set(v.vatId, row);
  }
  const all = [...byVat.values()].map((r) => ({ ...r, euro: Math.round(r.netCents / 100) })).sort((a, b) => a.vatId.localeCompare(b.vatId));
  // Ergibt eine USt-IdNr. 0 € (Rechnung und Storno im selben Quartal), gibt es nichts zu melden
  const zeroed = all.filter((r) => r.euro === 0);
  const rows = all.filter((r) => r.euro !== 0);
  // Storno und neue Rechnung mit gleichem Betrag heben sich auf: dann ändert sich am früheren Quartal nichts
  const nachtraege = [...frueher.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, n]) => n).filter((n) => Math.round(n.netCents / 100) !== 0);
  return { rows, problems, nachtraege, netCents: rows.reduce((s, r) => s + r.netCents, 0), euro: rows.reduce((s, r) => s + r.euro, 0), zeroed };
}

/** Datei für den Import im BZSt-Portal (CSV-Version 3.0). Nur ASCII, Komma, eine Zeile je USt-IdNr. */
export function zmImportCsv(rows: ZmZeile[]): string {
  if (rows.length > ZM_MAX_ROWS) throw new Error(`Mehr als ${ZM_MAX_ROWS} Zeilen: bitte auf zwei Dateien aufteilen.`);
  const lines = [`#v${ZM_CSV_VERSION}`, `#ve${ZM_EXCEL_VERSION}`, ZM_HEADER, ...rows.map((r) => `${r.vatId},${r.euro},${r.art}`)];
  return `${lines.join('\r\n')}\r\n`;
}

export type ZmErgebnis = ReturnType<typeof zmMeldung>;

const noteOf = (r: ZmZeile) => [...new Set(r.posten.map((p) => p.note).filter(Boolean))].join(' · ');
const postenOf = (r: ZmZeile) => r.posten.map((p) => `${p.number} (${centsDe(p.netCents)})`).join(', ');

/** Liste für den Steuerberater (Excel, Semikolon): gemeldete Zeilen mit Belegen, dazu was nicht in der Meldung steht. */
export function zmListeCsv(label: string, m: ZmErgebnis): string {
  const rows: (string | number)[][] = [];
  for (const r of m.rows) rows.push([label, r.prefix, r.vatId, r.customer, centsDe(r.netCents), r.euro, r.art, postenOf(r), noteOf(r)]);
  for (const r of m.zeroed) rows.push([label, r.prefix, r.vatId, r.customer, centsDe(r.netCents), 0, '', postenOf(r), 'ergibt 0 €, nicht gemeldet']);
  for (const p of m.problems) rows.push([label, '', '', p.customer, '', '', '', p.number, `nicht gemeldet: ${p.why}`]);
  for (const n of m.nachtraege) rows.push([n.quarter, '', '', '', centsDe(n.netCents), '', '', n.numbers.join(', '), `ausgestellt im ${label}, ändert ${n.quarter}: dort berichtigen`]);
  return csvFile(['Quartal', 'Länderkennzeichen', 'USt-IdNr.', 'Kunde', 'Summe netto (EUR)', 'Gemeldet (volle EUR)', 'Art der Leistung', 'Belege', 'Hinweis'], rows);
}
