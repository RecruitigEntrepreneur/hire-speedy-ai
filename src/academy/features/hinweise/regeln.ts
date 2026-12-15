// W20 · Hinweise zum Entwurf: feste Regeln, die beim Schreiben mitlesen.
// Nur Hinweise: keine Bewertung, keine Note, keine Freischaltung. Nichts davon wird gespeichert oder verschickt.
// Die Regeln kennen das Übungsmandat nicht; sie bekommen Stück, Inhalt und die Eckdaten des Falls.

export interface HinweisFall {
  kunde: { name: string; namensteile: string[] };
  kandidatin: { name: string; namensteile: string[]; alter: number; firma: string; firmenteile: string[] };
}

export interface Hinweis {
  id: string;
  /** „hinweis“: hier lohnt ein zweiter Blick · „passt“: Regel geprüft, nichts aufgefallen */
  art: 'hinweis' | 'passt';
  text: string;
  /** Lektion, in der es steht (Modul.Thema wie in der Oberfläche) */
  lektion?: { modul: number; thema: number };
}

type Daten = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const liste = (v: unknown) => (Array.isArray(v) ? v : []);

const ORDINAL = ['ersten', 'zweiten', 'dritten', 'vierten', 'fünften', 'sechsten', 'siebten', 'achten'];
const satzName = (n: number) => (n < ORDINAL.length ? `im ${ORDINAL[n]} Satz` : `in Satz ${n + 1}`);

/** Sätze trennen (Punkt, Frage- oder Ausrufezeichen, Zeilenumbruch) */
export function saetze(t: string): string[] {
  return t.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Wort oder Wortgruppe als ganzes Wort finden (auch mit Umlauten) */
function findeWort(text: string, wort: string): string | null {
  const re = new RegExp(`(^|[^\\p{L}])(${escape(wort)})(?=$|[^\\p{L}])`, 'iu');
  const m = text.match(re);
  return m ? m[2] : null;
}
const findeEines = (text: string, woerter: string[]) => {
  for (const w of [...woerter].sort((a, b) => b.length - a.length)) {
    const t = findeWort(text, w);
    if (t) return t;
  }
  return null;
};

/** „Guten Tag Herr Brandt, Ihr Vortrag …“ → „Ihr Vortrag …“ */
const ohneAnrede = (s: string) => s.replace(/^(guten (tag|morgen|abend)|hallo|hi|liebe[rs]?|sehr geehrte[rs]?)\b[^,]*,\s*/i, '').replace(/^\p{Ll}/u, (c) => c.toUpperCase());
const kurz = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()} …` : s);

// Merkmale, die nach dem AGG nicht in Suche und Vorstellung gehören
const AGG = /(^|[^\p{L}])(verheiratet|ledig|geschieden|verwitwet|Kinder|Kind|schwanger\w*|Elternzeit|Religion|Konfession|Herkunft|Nationalität|Muttersprach\w*|Behinderung|Schwerbehinder\w*|krank|Krankheit\w*|erkrankt|Hautfarbe|männlich|weiblich)(?=$|[^\p{L}])/iu;

function suchstrategie(d: Daten): Hinweis[] {
  const out: Hinweis[] = [];
  const muss = liste(d.muss).map(str).filter((s) => s.trim());
  if (muss.length > 5) out.push({ id: 'muss', art: 'hinweis', text: `${muss.length} Muss-Kriterien. Höchstens fünf, der Rest gehört zu Kann.`, lektion: { modul: 2, thema: 1 } });
  else if (muss.length) out.push({ id: 'muss', art: 'passt', text: `${muss.length} von höchstens 5 Muss-Kriterien.` });
  const alles = [...muss, ...liste(d.kann).map(str)].join('\n');
  const alter = alles.match(/(^|[^\p{L}])(jung\w*|Jahrgang|unter \d{2}|bis \d{2} Jahre)(?=$|[^\p{L}])/iu);
  const agg = alles.match(AGG);
  const treffer = alter?.[2] ?? agg?.[2];
  if (treffer) out.push({ id: 'agg', art: 'hinweis', text: `„${treffer}“ in den Kriterien. Alter, Geschlecht und Herkunft sind kein Kriterium (AGG).`, lektion: { modul: 8, thema: 1 } });
  return out;
}

function ansprache(d: Daten, fall: HinweisFall): Hinweis[] {
  const out: Hinweis[] = [];
  const kontakte = liste(d.kontakte).map((k) => str((k as Daten)?.text));
  const erste = kontakte[0]?.trim() ?? '';
  if (erste) {
    const n = [...erste].length;
    out.push(n < 400
      ? { id: 'zeichen', art: 'passt', text: `${n} von 400 Zeichen.` }
      : { id: 'zeichen', art: 'hinweis', text: `${n} von 400 Zeichen. Kürze um ${n - 399}.`, lektion: { modul: 4, thema: 1 } });

    const s = saetze(erste);
    const idx = s.findIndex((x) => findeEines(x, fall.kunde.namensteile));
    out.push(idx >= 0
      ? { id: 'kunde', art: 'hinweis', text: `Kundenname ${satzName(idx)}. In der ersten Nachricht nennst du keinen Kunden.`, lektion: { modul: 4, thema: 1 } }
      : { id: 'kunde', art: 'passt', text: 'Kein Kundenname in der ersten Nachricht.' });

    const grund = s.find((x) => /aufgefallen|gelesen|gesehen|gehört|Ihr(em|en|er)? (Beitrag|Projekt|Vortrag|Artikel|Wechsel|Team|Werdegang)|Ihre (Arbeit|Station|Erfahrung mit)|dein(em|en|er)? (Beitrag|Projekt|Vortrag)|bei Ihnen|bei dir/i.test(x));
    out.push(grund
      ? { id: 'grund', art: 'passt', text: `Persönlicher Grund erkennbar: „${kurz(ohneAnrede(grund))}“` }
      : { id: 'grund', art: 'hinweis', text: 'Kein persönlicher Grund erkennbar. Schreib, was dir an dieser Person aufgefallen ist.', lektion: { modul: 4, thema: 1 } });

    out.push(/datenschutz|art\.?\s*14|dsgvo/i.test(erste)
      ? { id: 'datenschutz', art: 'passt', text: 'Datenschutz-Hinweis vorhanden.' }
      : { id: 'datenschutz', art: 'hinweis', text: 'Kein Datenschutz-Hinweis. Ein Link zu deinen Datenschutzhinweisen gehört in die erste Nachricht.', lektion: { modul: 3, thema: 3 } });
  }
  kontakte.slice(1).forEach((t, n) => {
    if (t && findeEines(t, fall.kunde.namensteile)) {
      out.push({ id: `kunde-${n + 2}`, art: 'hinweis', text: `Kundenname in Kontakt ${n + 2}. Den Namen nennst du erst, wenn die Person Interesse zeigt.`, lektion: { modul: 4, thema: 1 } });
    }
  });
  return out;
}

function vorstellung(d: Daten, fall: HinweisFall): Hinweis[] {
  const out: Hinweis[] = [];
  const t = ['passung', 'luecken', 'motivation', 'konditionen'].map((k) => str(d[k])).join('\n');
  if (!t.trim()) return out;
  const lektion = { modul: 6, thema: 2 };

  const name = findeEines(t, fall.kandidatin.namensteile);
  if (name) out.push({ id: 'name', art: 'hinweis', text: `Name im Text: „${name}“. Die Vorstellung kommt ohne Namen aus.`, lektion });

  const alter = t.match(new RegExp(`(^|[^\\d])(${fall.kandidatin.alter}\\s*(Jahre|J\\.)(?!n)(\\s+alt)?)`, 'i'))?.[2]
    ?? t.match(/(^|[^\p{L}])(\d{2}\s*Jahre\s+alt|\d{2}-?jährige?r?|Jahrgang\s*\d{2,4}|geboren\s+\S+)/iu)?.[2];
  if (alter) out.push({ id: 'alter', art: 'hinweis', text: `Alter im Text: „${alter}“. Das Alter lässt du weg.`, lektion });

  const firma = findeEines(t, [fall.kandidatin.firma, ...fall.kandidatin.firmenteile]);
  const rechtsform = t.match(/(^|[^\p{L}])((?:\p{Lu}[\p{L}&.-]*\s+){1,3}(?:GmbH(?: & Co\. KG)?|AG|SE|KG))(?=$|[^\p{L}])/u)?.[2];
  const kunde = (s: string) => !!findeEines(s, fall.kunde.namensteile);
  const genannt = firma ?? (rechtsform && !kunde(rechtsform) ? rechtsform : null);
  if (genannt) out.push({ id: 'firma', art: 'hinweis', text: `Genaue Firma im Text: „${genannt}“. Beschreib die Firma, ohne sie zu nennen.`, lektion });

  const agg = t.match(AGG)?.[2];
  if (agg) out.push({ id: 'agg', art: 'hinweis', text: `„${agg}“ im Text. Das gehört nicht in die Vorstellung (AGG).`, lektion: { modul: 8, thema: 1 } });

  if (!out.length) out.push({ id: 'merkmale', art: 'passt', text: 'Kein Name, kein Alter, keine genaue Firma gefunden.' });
  return out;
}

/**
 * Hinweise zu einem Stück des Übungsmandats. Zur Zeit für Stück 1 (Suchstrategie), 4 (Ansprache)
 * und 6 (Vorstellung); für andere Stücke eine leere Liste.
 */
export function hinweiseFuer(stueck: number, inhalt: unknown, fall: HinweisFall): Hinweis[] {
  const d = (inhalt && typeof inhalt === 'object' ? inhalt : {}) as Daten;
  if (stueck === 1) return suchstrategie(d);
  if (stueck === 4) return ansprache(d, fall);
  if (stueck === 6) return vorstellung(d, fall);
  return [];
}
