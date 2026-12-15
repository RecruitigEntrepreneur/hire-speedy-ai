// Texte für Rechnung, Storno und Mahnung in vier Sprachen (Länderregel, 04.12.2026). Deutsch ist der bisherige
// Wortlaut. Die Rechtsgrundlagen bleiben deutsch zitiert (§ 13b UStG, § 288 BGB), weil deutsches Recht gilt.
//
// Positionen werden beim Anlegen des Entwurfs auf Deutsch gespeichert („Personalvermittlung: …“). translateLine
// übersetzt die bekannten Muster beim Erzeugen des PDFs und stellt Beträge und Daten ins Format der Sprache um;
// Unbekanntes (z. B. ein frei geschriebener Grund) bleibt, wie es ist.
//
// Reine Logik ohne Importe außer der Länderregel, damit Tests sie prüfen.
import { dateIn, moneyIn, type DocLang } from './laender.ts';

type Fn<A extends unknown[]> = (...a: A) => string;

export interface PdfTexts {
  invoice: string; cancellation: string;
  invoiceNo: string; cancellationNo: string; invoiceDate: string; cancellationDate: string;
  draftNo: string; draftMark: string; serviceDate: string; dueDate: string; yourTaxId: Fn<[string]>;
  order: string; po: string; poFollows: string; costCenter: string; cancels: string; replaces: string;
  reasonCancel: string; reasonCorrect: string; colService: string; colAmount: string;
  net: string; vat: string; vatRate: Fn<[string]>; total: string; totalCredit: string;
  poNote: string; payBy: Fn<[string]>; reference: Fn<[string]>; holder: string;
  stornoNote: Fn<[string]>; offsetNote: string;
  brand: string; md: string; vatIdIssuer: string; tel: string; page: Fn<[number, number]>;
  // Mahnung
  level: Fn<[number]>; date: string; invoiceRef: string; dueSince: string; hello: string;
  dunning1: Fn<[string, string | null, string, string]>; dunning2: Fn<[string, string, string]>;
  rowTotal: string; rowPaid: string; rowOpen: string; rowInterest: Fn<[string, string, number]>; rowFee: string; rowSum: string;
  paidMeanwhile: string; regards: string; team: string;
}

const subj = (s: string) => (s ? ` (${s})` : '');
const low = (l: string) => (/^[A-ZÅÄÖÆØ][a-zåäöæø]/.test(l) ? l[0].toLowerCase() + l.slice(1) : l);

export const PDF_T: Record<DocLang, PdfTexts> = {
  de: {
    invoice: 'Rechnung', cancellation: 'Stornorechnung',
    invoiceNo: 'Rechnungsnummer', cancellationNo: 'Stornorechnungsnummer', invoiceDate: 'Rechnungsdatum', cancellationDate: 'Stornodatum',
    draftNo: 'wird bei Freigabe vergeben', draftMark: 'ENTWURF', serviceDate: 'Leistungsdatum', dueDate: 'Zahlbar bis', yourTaxId: (l) => `Ihre ${l}`,
    order: 'Auftrag', po: 'Ihre Bestellnummer', poFollows: 'folgt', costCenter: 'Kostenstelle', cancels: 'Storniert Rechnung', replaces: 'Ersetzt Rechnung',
    reasonCancel: 'Grund der Stornierung', reasonCorrect: 'Grund der Korrektur', colService: 'Leistung', colAmount: 'Betrag',
    net: 'Nettobetrag', vat: 'Umsatzsteuer', vatRate: (r) => `Umsatzsteuer ${r} %`, total: 'Gesamtbetrag', totalCredit: 'Gesamtbetrag',
    poNote: 'Ihre Bestellnummer lag bei Rechnungsstellung noch nicht vor und folgt.',
    payBy: (d) => `Bitte überweisen Sie den Gesamtbetrag ohne Abzug bis ${d}.`, reference: (n) => `Verwendungszweck: ${n}`, holder: 'Kontoinhaber',
    stornoNote: (n) => `Diese Stornorechnung hebt die Rechnung ${n} vollständig auf.`, offsetNote: 'Ein bereits gezahlter Betrag wird mit der neuen Rechnung verrechnet.',
    brand: 'Matchunt – eine Marke der Bluewater & Bridge GmbH', md: 'Geschäftsführer', vatIdIssuer: 'USt-IdNr.', tel: 'Tel.', page: (i, n) => `Seite ${i} von ${n}`,
    level: (n) => `${n}. Mahnung`, date: 'Datum', invoiceRef: 'Rechnung', dueSince: 'Fällig seit', hello: 'Guten Tag,',
    dunning1: (nr, on, s, until) => `trotz unserer Erinnerung${on ? ` vom ${on}` : ''} ist die Rechnung ${nr}${subj(s)} noch nicht vollständig bezahlt. Bitte überweisen Sie den offenen Betrag bis ${until}.`,
    dunning2: (nr, s, until) => `die Rechnung ${nr}${subj(s)} ist trotz unserer 1. Mahnung noch offen. Seit dem Tag nach der Fälligkeit befinden Sie sich in Verzug. Wir berechnen deshalb Verzugszinsen (§ 288 Abs. 2 BGB) und die Pauschale nach § 288 Abs. 5 BGB. Bitte überweisen Sie den Gesamtbetrag bis ${until}.`,
    rowTotal: 'Rechnungsbetrag', rowPaid: 'bereits gezahlt', rowOpen: 'offen',
    rowInterest: (rate, base, days) => `Verzugszinsen ${rate} % p. a. (Basiszinssatz ${base} % + 9 Prozentpunkte), ${days} Tage`,
    rowFee: 'Pauschale nach § 288 Abs. 5 BGB', rowSum: 'Gesamt',
    paidMeanwhile: 'Haben Sie inzwischen bezahlt, betrachten Sie dieses Schreiben bitte als gegenstandslos.', regards: 'Mit freundlichen Grüßen', team: 'Ihr Matchunt-Team',
  },
  en: {
    invoice: 'Invoice', cancellation: 'Cancellation invoice',
    invoiceNo: 'Invoice no.', cancellationNo: 'Cancellation no.', invoiceDate: 'Invoice date', cancellationDate: 'Date',
    draftNo: 'assigned on release', draftMark: 'DRAFT', serviceDate: 'Date of service', dueDate: 'Due date', yourTaxId: (l) => `Your ${l}`,
    order: 'Order', po: 'Your PO number', poFollows: 'to follow', costCenter: 'Cost centre', cancels: 'Cancels invoice', replaces: 'Replaces invoice',
    reasonCancel: 'Reason for cancellation', reasonCorrect: 'Reason for correction', colService: 'Service', colAmount: 'Amount',
    net: 'Net amount', vat: 'VAT', vatRate: (r) => `VAT ${r}%`, total: 'Total', totalCredit: 'Total',
    poNote: 'Your purchase order number was not yet available when this invoice was issued and will follow.',
    payBy: (d) => `Please transfer the total amount without deduction by ${d}.`, reference: (n) => `Payment reference: ${n}`, holder: 'Account holder',
    stornoNote: (n) => `This cancellation invoice fully cancels invoice ${n}.`, offsetNote: 'Any amount already paid will be offset against the new invoice.',
    brand: 'Matchunt – a brand of Bluewater & Bridge GmbH', md: 'Managing Director', vatIdIssuer: 'VAT ID', tel: 'Phone', page: (i, n) => `Page ${i} of ${n}`,
    level: (n) => (n === 1 ? 'First reminder' : 'Second reminder'), date: 'Date', invoiceRef: 'Invoice', dueSince: 'Due since', hello: 'Dear Sir or Madam,',
    dunning1: (nr, on, s, until) => `Despite our reminder${on ? ` of ${on}` : ''}, invoice ${nr}${subj(s)} has not yet been paid in full. Please transfer the outstanding amount by ${until}.`,
    dunning2: (nr, s, until) => `Invoice ${nr}${subj(s)} is still outstanding despite our first reminder. You have been in default since the day after the due date. We are therefore charging default interest (§ 288 (2) German Civil Code, BGB) and the flat-rate fee under § 288 (5) BGB. Please transfer the total amount by ${until}.`,
    rowTotal: 'Invoice amount', rowPaid: 'already paid', rowOpen: 'outstanding',
    rowInterest: (rate, base, days) => `Default interest ${rate}% p.a. (base rate ${base}% + 9 percentage points), ${days} days`,
    rowFee: 'Flat-rate fee under § 288 (5) BGB', rowSum: 'Total',
    paidMeanwhile: 'If you have paid in the meantime, please disregard this letter.', regards: 'Kind regards', team: 'Your Matchunt team',
  },
  sv: {
    invoice: 'Faktura', cancellation: 'Kreditfaktura',
    invoiceNo: 'Fakturanummer', cancellationNo: 'Kreditfakturanummer', invoiceDate: 'Fakturadatum', cancellationDate: 'Datum',
    draftNo: 'tilldelas vid utfärdande', draftMark: 'UTKAST', serviceDate: 'Leveransdatum', dueDate: 'Förfallodatum', yourTaxId: (l) => `Ert ${low(l)}`,
    order: 'Uppdrag', po: 'Ert ordernummer', poFollows: 'följer', costCenter: 'Kostnadsställe', cancels: 'Krediterar faktura', replaces: 'Ersätter faktura',
    reasonCancel: 'Orsak till kreditering', reasonCorrect: 'Orsak till rättelse', colService: 'Tjänst', colAmount: 'Belopp',
    net: 'Nettobelopp', vat: 'Moms', vatRate: (r) => `Moms ${r} %`, total: 'Att betala', totalCredit: 'Totalt',
    poNote: 'Ert ordernummer fanns inte när fakturan utfärdades och följer senare.',
    payBy: (d) => `Vänligen betala hela beloppet utan avdrag senast ${d}.`, reference: (n) => `Betalningsreferens: ${n}`, holder: 'Kontohavare',
    stornoNote: (n) => `Denna kreditfaktura krediterar faktura ${n} i sin helhet.`, offsetNote: 'Redan betalt belopp kvittas mot den nya fakturan.',
    brand: 'Matchunt – ett varumärke från Bluewater & Bridge GmbH', md: 'Verkställande direktör', vatIdIssuer: 'Momsreg.nr', tel: 'Tel.', page: (i, n) => `Sida ${i} av ${n}`,
    level: (n) => `Betalningspåminnelse ${n}`, date: 'Datum', invoiceRef: 'Faktura', dueSince: 'Förföll', hello: 'Hej,',
    dunning1: (nr, on, s, until) => `Trots vår påminnelse${on ? ` den ${on}` : ''} är faktura ${nr}${subj(s)} ännu inte helt betald. Vänligen betala det utestående beloppet senast ${until}.`,
    dunning2: (nr, s, until) => `Faktura ${nr}${subj(s)} är fortfarande obetald trots vår första betalningspåminnelse. Ni är i dröjsmål sedan dagen efter förfallodagen. Vi debiterar därför dröjsmålsränta (§ 288 st. 2 i tyska civillagen, BGB) och schablonersättningen enligt § 288 st. 5 BGB. Vänligen betala hela beloppet senast ${until}.`,
    rowTotal: 'Fakturabelopp', rowPaid: 'redan betalt', rowOpen: 'utestående',
    rowInterest: (rate, base, days) => `Dröjsmålsränta ${rate} % per år (basränta ${base} % + 9 procentenheter), ${days} dagar`,
    rowFee: 'Schablonersättning enligt § 288 st. 5 BGB', rowSum: 'Totalt',
    paidMeanwhile: 'Om ni redan har betalat kan ni bortse från detta brev.', regards: 'Med vänliga hälsningar', team: 'Matchunt-teamet',
  },
  nb: {
    invoice: 'Faktura', cancellation: 'Kreditnota',
    invoiceNo: 'Fakturanummer', cancellationNo: 'Kreditnotanummer', invoiceDate: 'Fakturadato', cancellationDate: 'Dato',
    draftNo: 'tildeles ved utstedelse', draftMark: 'UTKAST', serviceDate: 'Leveringsdato', dueDate: 'Forfallsdato', yourTaxId: (l) => `Deres ${low(l)}`,
    order: 'Oppdrag', po: 'Deres bestillingsnummer', poFollows: 'følger', costCenter: 'Kostnadssted', cancels: 'Krediterer faktura', replaces: 'Erstatter faktura',
    reasonCancel: 'Årsak til kreditering', reasonCorrect: 'Årsak til korrigering', colService: 'Tjeneste', colAmount: 'Beløp',
    net: 'Nettobeløp', vat: 'MVA', vatRate: (r) => `MVA ${r} %`, total: 'Å betale', totalCredit: 'Totalt',
    poNote: 'Deres bestillingsnummer forelå ikke da fakturaen ble utstedt, og følger senere.',
    payBy: (d) => `Vennligst betal hele beløpet uten fradrag innen ${d}.`, reference: (n) => `Betalingsreferanse: ${n}`, holder: 'Kontoinnehaver',
    stornoNote: (n) => `Denne kreditnotaen krediterer faktura ${n} i sin helhet.`, offsetNote: 'Et allerede betalt beløp motregnes mot den nye fakturaen.',
    brand: 'Matchunt – et varemerke fra Bluewater & Bridge GmbH', md: 'Daglig leder', vatIdIssuer: 'MVA-nr.', tel: 'Tlf.', page: (i, n) => `Side ${i} av ${n}`,
    level: (n) => `${n}. purring`, date: 'Dato', invoiceRef: 'Faktura', dueSince: 'Forfalt', hello: 'Hei,',
    dunning1: (nr, on, s, until) => `Til tross for vår påminnelse${on ? ` av ${on}` : ''} er faktura ${nr}${subj(s)} ennå ikke betalt i sin helhet. Vennligst betal det utestående beløpet innen ${until}.`,
    dunning2: (nr, s, until) => `Faktura ${nr}${subj(s)} er fortsatt ubetalt til tross for vår første purring. Dere har vært i mislighold siden dagen etter forfallsdato. Vi beregner derfor forsinkelsesrente (§ 288 (2) i den tyske sivillovboken, BGB) og det faste kompensasjonsbeløpet etter § 288 (5) BGB. Vennligst betal hele beløpet innen ${until}.`,
    rowTotal: 'Fakturabeløp', rowPaid: 'allerede betalt', rowOpen: 'utestående',
    rowInterest: (rate, base, days) => `Forsinkelsesrente ${rate} % p.a. (basisrente ${base} % + 9 prosentpoeng), ${days} dager`,
    rowFee: 'Fast kompensasjon etter § 288 (5) BGB', rowSum: 'Totalt',
    paidMeanwhile: 'Har dere allerede betalt, kan dere se bort fra dette brevet.', regards: 'Med vennlig hilsen', team: 'Matchunt-teamet',
  },
};

/** Prozent im Format der Sprache („22,5“ bzw. „22.5“). */
export const pctIn = (v: number | string, lang: DocLang) => {
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'de-DE', { maximumFractionDigits: 2 }).format(n) : String(v);
};

// ---------------------------------------------------------------------------
// Gespeicherte deutsche Positionstexte übersetzen
// ---------------------------------------------------------------------------

const EUR = '(-?[\\d.]+,\\d{2}) €';
const centsOfDe = (s: string) => Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100);
const isoOfDe = (s: string) => { const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s.trim()); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const dateFrom = (s: string, lang: DocLang) => { const iso = isoOfDe(s); return iso ? dateIn(iso, lang) : s; };
const money = (s: string, lang: DocLang) => moneyIn(centsOfDe(s), lang);
const pick = <T,>(lang: Exclude<DocLang, 'de'>, en: T, sv: T, nb: T) => (lang === 'en' ? en : lang === 'sv' ? sv : nb);

export function translateLine(text: string, lang: DocLang): string {
  const t = String(text ?? '');
  if (lang === 'de' || !t) return t;
  let m: RegExpExecArray | null;
  if ((m = /^Storno: (.+)$/.exec(t))) return `${pick(lang, 'Cancellation', 'Kreditering', 'Kreditering')}: ${translateLine(m[1], lang)}`;
  if ((m = /^Personalvermittlung: (.+)$/.exec(t))) return `${pick(lang, 'Recruitment services', 'Rekryteringstjänst', 'Rekrutteringstjeneste')}: ${m[1]}`;
  if ((m = /^Nachbesetzung: (.+), Unterschied zum höheren Gehalt$/.exec(t))) {
    return `${pick(lang, 'Replacement', 'Ersättningsrekrytering', 'Erstatningsrekruttering')}: ${m[1]}, ${pick(lang, 'difference for the higher salary', 'skillnad för den högre lönen', 'differanse for høyere lønn')}`;
  }
  if ((m = /^Nachbesetzung: (.+)$/.exec(t))) return `${pick(lang, 'Replacement', 'Ersättningsrekrytering', 'Erstatningsrekruttering')}: ${m[1]}`;
  if ((m = /^(Kandidat\/in|Ersatzbesetzung): (.+?) · Beginn ?(.*)$/.exec(t))) {
    const who = m[1] === 'Ersatzbesetzung' ? pick(lang, 'Replacement hire', 'Ersättare', 'Erstatter') : pick(lang, 'Candidate', 'Kandidat', 'Kandidat');
    return `${who}: ${m[2]} · ${pick(lang, 'Start', 'Tillträde', 'Tiltredelse')} ${dateFrom(m[3], lang)}`.trimEnd();
  }
  if ((m = /^Arbeitsvertrag geschlossen am (.+)$/.exec(t))) return `${pick(lang, 'Employment contract signed on', 'Anställningsavtal undertecknat', 'Arbeidsavtale signert')} ${dateFrom(m[1], lang)}`;
  if ((m = new RegExp(`^Bemessungsgrundlage: Bruttojahreszielgehalt ${EUR}(?: × ([\\d,]+) %)?(?: \\((.+)\\))?$`).exec(t))) {
    const base = `${pick(lang, 'Basis: annual gross target salary', 'Underlag: årlig bruttomållön', 'Grunnlag: årlig brutto mållønn')} ${money(m[1], lang)}`;
    const pct = m[2] ? ` × ${pctIn(m[2], lang)}${lang === 'en' ? '%' : ' %'}` : '';
    return `${base}${pct}${m[3] ? ` (${m[3]})` : ''}`;
  }
  if ((m = new RegExp(`^Bruttojahreszielgehalt ${EUR} statt ${EUR} · Unterschied ${EUR} × ([\\d,]+) %$`).exec(t))) {
    const [a, b, d] = [money(m[1], lang), money(m[2], lang), money(m[3], lang)];
    const p = `${pctIn(m[4], lang)}${lang === 'en' ? '%' : ' %'}`;
    return pick(lang,
      `Annual gross target salary ${a} instead of ${b} · difference ${d} × ${p}`,
      `Årlig bruttomållön ${a} i stället för ${b} · skillnad ${d} × ${p}`,
      `Årlig brutto mållønn ${a} i stedet for ${b} · differanse ${d} × ${p}`);
  }
  if (t === 'Erneute Ausschreibung für alle Headhunter, bis die Stelle besetzt ist') {
    return pick(lang, 'Role advertised again to all headhunters until it is filled', 'Tjänsten utannonseras igen för alla headhunters tills den är tillsatt', 'Stillingen lyses ut på nytt for alle headhuntere til den er besatt');
  }
  if ((m = /^Angebot angenommen am (.+)$/.exec(t))) return `${pick(lang, 'Offer accepted on', 'Erbjudandet accepterat', 'Tilbudet akseptert')} ${dateFrom(m[1], lang)}`;
  if ((m = /^Korrektur der Rechnung (\S+): (.*)$/.exec(t))) return `${pick(lang, 'Correction of invoice', 'Rättelse av faktura', 'Korrigering av faktura')} ${m[1]}: ${m[2]}`;
  if ((m = /^zu Rechnung (\S+) vom (.+)$/.exec(t))) return `${pick(lang, 'for invoice', 'avser faktura', 'gjelder faktura')} ${m[1]} ${pick(lang, 'of', 'av', 'av')} ${dateFrom(m[2], lang)}`;
  return t;
}
