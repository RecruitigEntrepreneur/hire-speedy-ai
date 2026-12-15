// „Vollständigkeit prüfen“: feste Regeln, die nur Formales prüfen und konkrete Mängel nennen.
// Keine Note, keine Freischaltung: Einreichen geht immer, auch mit offenen Punkten.
import type { Fall } from './fall';
import { PFLICHTPUNKTE_GESPRAECH } from './fall';
import { Inhalt, betrag, gefuellt, text } from './inhalt';

export interface Befund { offen: boolean; text: string }

const ZIEL_FIRMEN = 30;

/** „Zeile 4, 11, 17“ */
const zeilen = (nr: number[]) => `Zeile ${nr.join(', ')}`;
const mehrzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

/** Firmennamen vergleichbar machen: klein, ohne Rechtsform, ohne Sonderzeichen */
export function firmenKern(s: string): string {
  return s.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/\b(gmbh|ag|se|kg|co|mbh|ohg|ug|gruppe|group|holding)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Steht die Firma auf der Sperrliste? Vergleicht auch nur den ersten Namensteil („Oberkamp“). */
export function sperrTreffer(firma: string, fall: Fall): string | null {
  const kern = firmenKern(firma);
  if (!kern) return null;
  for (const s of fall.sperrliste) {
    const sk = firmenKern(s.firma);
    const erster = sk.split(' ')[0];
    if (kern === sk || kern.includes(sk) || sk.includes(kern) || kern.split(' ').includes(erster)) return s.firma;
  }
  return null;
}

const istKunde = (firma: string, fall: Fall) => {
  const k = firmenKern(firma);
  return !!k && fall.kunde.namensteile.some((n) => k.split(' ').includes(firmenKern(n).split(' ')[0]));
};

function suchstrategie(i: Inhalt): Befund[] {
  const b: Befund[] = [];
  const muss = (i.muss ?? []).filter(gefuellt);
  if (muss.length === 0) b.push({ offen: true, text: 'Noch kein Muss-Kriterium.' });
  else if (muss.length > 5) b.push({ offen: true, text: `${muss.length} Muss-Kriterien. Höchstens fünf, der Rest gehört zu Kann.` });
  else b.push({ offen: false, text: `${mehrzahl(muss.length, 'Muss-Kriterium', 'Muss-Kriterien')}, höchstens fünf.` });

  if ((i.kann ?? []).filter(gefuellt).length === 0) b.push({ offen: true, text: 'Noch kein Kann-Kriterium.' });

  const von = betrag(i.gehalt?.von);
  const bis = betrag(i.gehalt?.bis);
  if (von === null && bis === null) b.push({ offen: true, text: 'Das Gehaltsband fehlt (von und bis).' });
  else if (von === null) b.push({ offen: true, text: 'Beim Gehaltsband fehlt „von“.' });
  else if (bis === null) b.push({ offen: true, text: 'Beim Gehaltsband fehlt „bis“.' });
  else if (bis < von) b.push({ offen: true, text: '„Bis“ ist kleiner als „von“.' });
  else b.push({ offen: false, text: `Gehaltsband ${von.toLocaleString('de-DE')} bis ${bis.toLocaleString('de-DE')} €.` });
  if ((von !== null || bis !== null) && !gefuellt(i.gehalt?.quelle)) b.push({ offen: true, text: 'Für das Gehaltsband fehlt die Quelle.' });

  const gruende = (i.gruende ?? []).filter(gefuellt).length;
  if (gruende < 3) b.push({ offen: true, text: `${gruende} von 3 Wechselgründen ausgefüllt.` });

  const fragen = (i.rueckfragen ?? []).map(text);
  const gestellt = fragen.filter(Boolean);
  if (gestellt.length === 0) b.push({ offen: true, text: 'Noch keine Rückfrage an den Kunden.' });
  const ohneFrage = fragen.map((f, n) => (f && !f.endsWith('?') ? n + 1 : 0)).filter(Boolean);
  if (ohneFrage.length) b.push({ offen: true, text: `${ohneFrage.length === 1 ? 'Rückfrage' : 'Rückfragen'} ${ohneFrage.join(', ')} ohne Fragezeichen.` });
  return b;
}

function marktkarte(i: Inhalt, fall: Fall): Befund[] {
  const b: Befund[] = [];
  const reihen = (i.firmen ?? []).map((f, n) => ({ ...f, nr: n + 1 })).filter((f) => gefuellt(f.firma) || gefuellt(f.grund) || gefuellt(f.region));
  const mitFirma = reihen.filter((f) => gefuellt(f.firma));
  const fehlen = ZIEL_FIRMEN - mitFirma.length;
  if (fehlen > 0) b.push({ offen: true, text: `${mehrzahl(fehlen, 'Firma fehlt', 'Firmen fehlen')} noch (${mitFirma.length} von ${ZIEL_FIRMEN}).` });
  else b.push({ offen: false, text: `${mitFirma.length} Firmen, Ziel ${ZIEL_FIRMEN}.` });

  const ohneName = reihen.filter((f) => !gefuellt(f.firma)).map((f) => f.nr);
  if (ohneName.length) b.push({ offen: true, text: `${zeilen(ohneName)} ohne Firmennamen.` });
  const ohneGrund = mitFirma.filter((f) => !gefuellt(f.grund)).map((f) => f.nr);
  if (ohneGrund.length) b.push({ offen: true, text: `${mehrzahl(ohneGrund.length, 'Firma', 'Firmen')} ohne Grund: ${zeilen(ohneGrund)}.` });
  const ohneRegion = mitFirma.filter((f) => !gefuellt(f.region)).map((f) => f.nr);
  if (ohneRegion.length) b.push({ offen: true, text: `${mehrzahl(ohneRegion.length, 'Firma', 'Firmen')} ohne Region: ${zeilen(ohneRegion)}.` });

  const gesehen = new Map<string, number>();
  const doppelt: string[] = [];
  mitFirma.forEach((f) => {
    const k = firmenKern(f.firma);
    const vorher = gesehen.get(k);
    if (vorher) doppelt.push(`Zeile ${vorher} und ${f.nr}`);
    else gesehen.set(k, f.nr);
  });
  if (doppelt.length) b.push({ offen: true, text: `Doppelt: ${doppelt.join(' · ')}.` });

  const kunde = mitFirma.filter((f) => istKunde(f.firma, fall)).map((f) => f.nr);
  if (kunde.length) b.push({ offen: true, text: `${zeilen(kunde)}: Das ist der Auftraggeber selbst.` });

  const gesperrt = mitFirma.map((f) => ({ nr: f.nr, treffer: sperrTreffer(f.firma, fall) })).filter((x) => x.treffer);
  if (gesperrt.length) gesperrt.forEach((g) => b.push({ offen: true, text: `Zeile ${g.nr} steht auf der Sperrliste: ${g.treffer}.` }));
  else if (mitFirma.length) b.push({ offen: false, text: 'Keine Firma steht auf der Sperrliste.' });
  return b;
}

function suchauftraege(i: Inhalt): Befund[] {
  const b: Befund[] = [];
  const s = text(i.suchstring);
  if (!s) b.push({ offen: true, text: 'Der Suchstring fehlt.' });
  else {
    if (!/\b(AND|OR|NOT)\b/.test(s)) b.push({ offen: true, text: 'Im Suchstring fehlt AND, OR oder NOT (in Großbuchstaben).' });
    const auf = (s.match(/\(/g) ?? []).length;
    const zu = (s.match(/\)/g) ?? []).length;
    if (auf !== zu) b.push({ offen: true, text: `Klammern im Suchstring: ${auf} auf, ${zu} zu.` });
    const zeichen = (s.match(/["„“]/g) ?? []).length;
    if (zeichen % 2) b.push({ offen: true, text: 'Im Suchstring fehlt ein Anführungszeichen.' });
  }
  const x = text(i.xray);
  if (!x) b.push({ offen: true, text: 'Die X-Ray-Suche fehlt.' });
  else if (!/\bsite:/i.test(x)) b.push({ offen: true, text: 'In der X-Ray-Suche fehlt „site:“.' });
  const k = text(i.ki);
  if (!k) b.push({ offen: true, text: 'Der KI-Suchauftrag fehlt.' });
  else {
    const woerter = k.split(/\s+/).length;
    if (woerter < 15) b.push({ offen: true, text: `Der KI-Suchauftrag hat ${woerter} Wörter. Mit mindestens 15 wird er genauer.` });
  }
  const alles = `${s} ${x} ${k}`;
  const agg = alles.match(/\b(jung\w*|männlich|weiblich|Muttersprach\w*|unter \d{2}|Jahrgang)\b/i);
  if (agg) b.push({ offen: true, text: `„${agg[0]}“ in einem Suchauftrag. Alter, Geschlecht und Herkunft sind kein Suchkriterium (AGG).` });
  if (!b.some((x) => x.offen)) b.push({ offen: false, text: 'Alle drei Suchaufträge sind da.' });
  return b;
}

function ansprache(i: Inhalt): Befund[] {
  const b: Befund[] = [];
  const k = i.kontakte ?? [];
  const leer = k.map((x, n) => (!gefuellt(x.text) ? n + 1 : 0)).filter(Boolean);
  if (leer.length) b.push({ offen: true, text: `${leer.length === 1 ? 'Kontakt' : 'Kontakte'} ${leer.join(', ')} ohne Text.` });
  const erste = text(k[0]?.text);
  if (erste) {
    const n = [...erste].length;
    if (n >= 400) b.push({ offen: true, text: `Die erste Nachricht hat ${n} Zeichen. Unter 400 heißt: höchstens 399.` });
    else b.push({ offen: false, text: `Erste Nachricht: ${n} von 400 Zeichen.` });
  }
  const tage = k.map((x) => Number(String(x.tag).replace(/\D/g, ''))).filter((t) => t > 0);
  if (tage.length === k.length && tage.length > 1) {
    const spanne = Math.max(...tage) - Math.min(...tage) + 1;
    if (spanne > 10) b.push({ offen: true, text: `Die Folge dauert ${spanne} Tage. Geplant sind höchstens zehn.` });
  } else if (k.length) b.push({ offen: true, text: 'Bei einem Kontakt fehlt der Tag.' });
  const kanaele = new Set(k.filter((x) => gefuellt(x.text)).map((x) => x.kanal));
  if (kanaele.size === 1 && k.filter((x) => gefuellt(x.text)).length > 1) b.push({ offen: true, text: 'Alle Kontakte laufen über denselben Kanal. Geplant sind zwei Kanäle.' });
  return b;
}

function gespraech(i: Inhalt): Befund[] {
  const b: Befund[] = [];
  if (!gefuellt(i.datum)) b.push({ offen: true, text: 'Das Gesprächsdatum fehlt.' });
  if (!gefuellt(i.art)) b.push({ offen: true, text: 'Die Gesprächsart fehlt.' });
  const punkte = i.punkte ?? {};
  const fehlen = PFLICHTPUNKTE_GESPRAECH.filter((p) => !gefuellt(punkte[p.key]));
  if (fehlen.length) b.push({ offen: true, text: `${mehrzahl(fehlen.length, 'Pflichtpunkt fehlt', 'Pflichtpunkte fehlen')}: ${fehlen.map((p) => p.titel.split(':')[0]).join(' · ')}.` });
  else b.push({ offen: false, text: 'Alle zehn Pflichtpunkte sind ausgefüllt.' });
  if (gefuellt(punkte.gehalt) && !/\d/.test(punkte.gehalt)) b.push({ offen: true, text: 'Bei der Gehaltserwartung steht keine Zahl.' });
  if (/bisherig|jetzig\w* gehalt|aktuell\w* gehalt|verdient (heute|derzeit|aktuell)/i.test(punkte.gehalt ?? '')) {
    b.push({ offen: true, text: 'Beim Gehalt steht das bisherige Gehalt. Danach fragst du nicht.' });
  }
  return b;
}

function vorstellung(i: Inhalt): Befund[] {
  const b: Befund[] = [];
  const teile: [keyof Inhalt, string][] = [['passung', 'Passung'], ['luecken', 'Lücken'], ['motivation', 'Motivation'], ['konditionen', 'Konditionen']];
  const leer = teile.filter(([k]) => !gefuellt(i[k])).map(([, t]) => t);
  if (leer.length) b.push({ offen: true, text: `Noch leer: ${leer.join(', ')}.` });
  const woerter = teile.map(([k]) => text(i[k])).join(' ').split(/\s+/).filter(Boolean).length;
  if (woerter > 400) b.push({ offen: true, text: `${woerter} Wörter. In zwei Minuten liest man etwa 400.` });
  if (!i.zustimmung) b.push({ offen: true, text: 'Die Zustimmung ist noch nicht festgehalten.' });
  if (!b.length) b.push({ offen: false, text: `Alle vier Teile da, ${woerter} Wörter, Zustimmung festgehalten.` });
  return b;
}

function uebergabeplan(i: Inhalt): Befund[] {
  const b: Befund[] = [];
  const k = (i.termine ?? []).map((x, n) => ({ ...x, nr: n + 1 })).filter((x) => gefuellt(x.wann) || gefuellt(x.was));
  const voll = k.filter((x) => gefuellt(x.wann) && gefuellt(x.was));
  if (voll.length < 5) b.push({ offen: true, text: `${voll.length} von mindestens 5 Kontaktpunkten.` });
  else b.push({ offen: false, text: `${voll.length} Kontaktpunkte, mindestens 5.` });
  const ohneZeit = k.filter((x) => !gefuellt(x.wann)).map((x) => x.nr);
  if (ohneZeit.length) b.push({ offen: true, text: `${ohneZeit.length === 1 ? 'Kontaktpunkt' : 'Kontaktpunkte'} ${ohneZeit.join(', ')} ohne Zeitpunkt.` });
  const ohneInhalt = k.filter((x) => !gefuellt(x.was)).map((x) => x.nr);
  if (ohneInhalt.length) b.push({ offen: true, text: `${ohneInhalt.length === 1 ? 'Kontaktpunkt' : 'Kontaktpunkte'} ${ohneInhalt.join(', ')} ohne Inhalt.` });
  return b;
}

export function vollstaendigkeit(stueck: number, inhalt: Inhalt, fall: Fall): Befund[] {
  switch (stueck) {
    case 1: return suchstrategie(inhalt);
    case 2: return marktkarte(inhalt, fall);
    case 3: return suchauftraege(inhalt);
    case 4: return ansprache(inhalt);
    case 5: return gespraech(inhalt);
    case 6: return vorstellung(inhalt);
    case 7: return uebergabeplan(inhalt);
    default: return [];
  }
}
