// W11 Selbsttest „Passt der Beruf zu dir?“: Fragen und feste Regeln für das Ergebnis (keine KI).
// Zwölf kleine Szenen, je drei Antworten. Jede Frage gehört zu einer von vier Dimensionen;
// jede Antwort trägt intern einen Wert (0, 1 oder 2). Angezeigt wird nie eine Zahl, nur drei Sätze.
// ✔ heute sagbar: alle Texte unten. Die Werte sind eine Setzung von uns, keine geprüfte Skala.

export type Dimension = 'absagen' | 'telefon' | 'geld' | 'netzwerk';
export type AntwortId = 'a' | 'b' | 'c';

export interface Antwort { id: AntwortId; text: string; wert: 0 | 1 | 2 }
export interface Frage { id: string; dimension: Dimension; szene: string; antworten: [Antwort, Antwort, Antwort] }

/** Grobe Lesezeit je Frage, nur für „etwa … Minuten übrig“. */
export const SEKUNDEN_JE_FRAGE = 20;

export const DIMENSIONEN: Record<Dimension, string> = {
  absagen: 'Absagen',
  telefon: 'Telefon',
  geld: 'Geld und Zeit',
  netzwerk: 'Netzwerk',
};

// Die Reihenfolge der Antworten wechselt bewusst, damit die stärkste nicht immer oben steht.
export const FRAGEN: Frage[] = [
  {
    id: 'f1', dimension: 'netzwerk',
    szene: 'Denk an die Branche, die du am besten kennst. Wer würde dort deinen Anruf annehmen?',
    antworten: [
      { id: 'a', text: 'Viele, ich kenne dort Leute beim Vornamen', wert: 2 },
      { id: 'b', text: 'Ein paar frühere Kolleginnen und Kollegen', wert: 1 },
      { id: 'c', text: 'Kaum jemand, ich habe keine feste Branche', wert: 0 },
    ],
  },
  {
    id: 'f2', dimension: 'telefon',
    szene: 'Heute stehen zehn Anrufe bei Menschen an, die dich nicht kennen. Wie fühlt sich das an?',
    antworten: [
      { id: 'a', text: 'Ich schiebe es etwas auf, dann geht es', wert: 1 },
      { id: 'b', text: 'Gut, ich bin neugierig, wer rangeht', wert: 2 },
      { id: 'c', text: 'Ich würde lieber eine E-Mail schreiben', wert: 0 },
    ],
  },
  {
    id: 'f3', dimension: 'geld',
    szene: 'Dein erstes Honorar kommt oft erst nach drei Monaten. So lange dauert die Kündigungsfrist der Person. Wie gehst du damit um?',
    antworten: [
      { id: 'a', text: 'Ich brauche das Geld eigentlich früher', wert: 0 },
      { id: 'b', text: 'Das wird eng, aber ich plane es ein', wert: 1 },
      { id: 'c', text: 'Ich habe eine Rücklage oder ein anderes Einkommen', wert: 2 },
    ],
  },
  {
    id: 'f4', dimension: 'absagen',
    szene: 'Von zehn Anrufen enden neun mit Nein, zwei davon unfreundlich. Wie geht dein Tag weiter?',
    antworten: [
      { id: 'a', text: 'Ich rufe die Nächsten an, das gehört dazu', wert: 2 },
      { id: 'b', text: 'Ich mache eine Pause, dann geht es weiter', wert: 1 },
      { id: 'c', text: 'Das würde mir den Tag verderben', wert: 0 },
    ],
  },
  {
    id: 'f5', dimension: 'geld',
    szene: 'Die Ausbildung braucht sechs Wochen lang 8 bis 10 Stunden pro Woche. Wo findest du die?',
    antworten: [
      { id: 'a', text: 'Ich müsste dafür etwas anderes streichen', wert: 1 },
      { id: 'b', text: 'Im Moment sehe ich die Zeit nicht', wert: 0 },
      { id: 'c', text: 'Die Zeit ist frei, ich weiß schon, wann', wert: 2 },
    ],
  },
  {
    id: 'f6', dimension: 'telefon',
    szene: 'Eine Frau fragt am Telefon scharf: „Woher haben Sie meine Nummer?“ Was passiert bei dir?',
    antworten: [
      { id: 'a', text: 'Ich erkläre es ruhig und frage, ob es kurz passt', wert: 2 },
      { id: 'b', text: 'Ich werde nervös, finde aber Worte', wert: 1 },
      { id: 'c', text: 'Ich entschuldige mich und lege schnell auf', wert: 0 },
    ],
  },
  {
    id: 'f7', dimension: 'absagen',
    szene: 'Ein Kandidat sagt zwei Tage vor der Unterschrift ab. Drei Wochen Arbeit sind weg. Was machst du am nächsten Morgen?',
    antworten: [
      { id: 'a', text: 'Ich rufe die nächste Person auf meiner Liste an', wert: 2 },
      { id: 'b', text: 'Ich nehme mir einen Tag Abstand', wert: 1 },
      { id: 'c', text: 'Ich frage mich, ob das etwas für mich ist', wert: 0 },
    ],
  },
  {
    id: 'f8', dimension: 'netzwerk',
    szene: 'Du suchst still eine neue Leitung für eine Firma. Ein Bekannter von dort fragt, woran du gerade arbeitest.',
    antworten: [
      { id: 'a', text: 'Ich lenke ab, auch wenn mir das schwerfällt', wert: 1 },
      { id: 'b', text: 'Ich sage freundlich, dass ich darüber nicht spreche', wert: 2 },
      { id: 'c', text: 'Ich deute es an, er behält es sicher für sich', wert: 0 },
    ],
  },
  {
    id: 'f9', dimension: 'geld',
    szene: 'Als Headhunter auf Matchunt bist du selbstständig. Niemand sagt dir, wann du anfängst. Wie klingt das?',
    antworten: [
      { id: 'a', text: 'Ich brauche jemanden, der mir den Tag plant', wert: 0 },
      { id: 'b', text: 'Gut, wenn ich mir feste Zeiten setze', wert: 1 },
      { id: 'c', text: 'Genau so arbeite ich am liebsten', wert: 2 },
    ],
  },
  {
    id: 'f10', dimension: 'absagen',
    szene: 'Ein Kunde legt die Suche nach vier Wochen auf Eis. Ob es weitergeht, weiß niemand. Wie gehst du damit um?',
    antworten: [
      { id: 'a', text: 'Ich arbeite an den anderen Suchen weiter', wert: 2 },
      { id: 'b', text: 'Ich ärgere mich kurz, dann schaue ich nach vorn', wert: 1 },
      { id: 'c', text: 'So etwas raubt mir den Schlaf', wert: 0 },
    ],
  },
  {
    id: 'f11', dimension: 'telefon',
    szene: 'Eine Kandidatin sagt nach zwei Sätzen: „Kein Interesse.“ Was machst du?',
    antworten: [
      { id: 'a', text: 'Ich bedanke mich und lege auf', wert: 1 },
      { id: 'b', text: 'Ich frage freundlich, ob ich mich später melden darf', wert: 2 },
      { id: 'c', text: 'Ich fühle mich abgewiesen und brauche eine Pause', wert: 0 },
    ],
  },
  {
    id: 'f12', dimension: 'netzwerk',
    szene: 'Ein Kandidat erzählt von seiner Arbeit, voller Fachwörter. Wie gut kannst du folgen?',
    antworten: [
      { id: 'a', text: 'Gut, das ist meine Branche', wert: 2 },
      { id: 'b', text: 'Halbwegs, ich frage nach, wo nötig', wert: 1 },
      { id: 'c', text: 'Kaum, das wäre eine neue Welt für mich', wert: 0 },
    ],
  },
];

type Stufe = 'hoch' | 'mittel' | 'niedrig';

/** Je Dimension und Stufe ein vorgeschriebener Satz. */
export const SAETZE: Record<Dimension, Record<Stufe, string>> = {
  absagen: {
    hoch: 'Absagen bremsen dich kaum.',
    mittel: 'Absagen treffen dich, aber du machst weiter.',
    niedrig: 'Absagen kosten dich Kraft, und sie kommen in diesem Beruf oft.',
  },
  telefon: {
    hoch: 'Fremde Menschen anzurufen fällt dir leicht.',
    mittel: 'Kalt anzurufen kostet dich Überwindung, das lässt sich üben.',
    niedrig: 'Telefonieren ist der Kern des Berufs, probier es vorher aus.',
  },
  geld: {
    hoch: 'Zeit und Geld für den Anfang hast du eingeplant.',
    mittel: 'Plane für die ersten Monate eine Rücklage ein.',
    niedrig: 'Bis zum ersten Honorar vergehen Monate, kläre Zeit und Geld vorher.',
  },
  netzwerk: {
    hoch: 'Dein Netzwerk in einer Branche ist ein guter Start.',
    mittel: 'Dein Netzwerk ist ein Anfang, eine klare Branche stärkt es.',
    niedrig: 'Wähle eine Branche, deren Sprache du sprichst.',
  },
};

const REIHENFOLGE: Dimension[] = ['absagen', 'telefon', 'geld', 'netzwerk'];

export interface ErgebnisSatz { dimension: Dimension; titel: string; satz: string }

/**
 * Feste Regel: je Dimension die Summe der Werte (drei Fragen, also 0 bis 6).
 * Stufe: ab 5 „hoch“, 3 bis 4 „mittel“, bis 2 „niedrig“.
 * Aussagekräftig ist, was am weitesten von der Mitte (3) entfernt liegt; bei Gleichstand gilt
 * die Reihenfolge Absagen, Telefon, Geld und Zeit, Netzwerk. Die drei vorderen erscheinen,
 * in dieser festen Reihenfolge.
 */
export function auswerten(antworten: Record<string, AntwortId>): ErgebnisSatz[] {
  const summe: Record<Dimension, number> = { absagen: 0, telefon: 0, geld: 0, netzwerk: 0 };
  for (const f of FRAGEN) {
    const a = f.antworten.find((x) => x.id === antworten[f.id]);
    if (a) summe[f.dimension] += a.wert;
  }
  const stufe = (s: number): Stufe => (s >= 5 ? 'hoch' : s >= 3 ? 'mittel' : 'niedrig');
  return [...REIHENFOLGE]
    .sort((x, y) => Math.abs(summe[y] - 3) - Math.abs(summe[x] - 3) || REIHENFOLGE.indexOf(x) - REIHENFOLGE.indexOf(y))
    .slice(0, 3)
    .sort((x, y) => REIHENFOLGE.indexOf(x) - REIHENFOLGE.indexOf(y))
    .map((d) => ({ dimension: d, titel: DIMENSIONEN[d], satz: SAETZE[d][stufe(summe[d])] }));
}
