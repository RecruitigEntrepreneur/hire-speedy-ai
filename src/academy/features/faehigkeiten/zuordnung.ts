// Zuordnung Beleg → Fähigkeit (W22). Gleichlautend in der Migration 20261210180100_academy_faehigkeiten.sql
// (academy__fk_zuordnung); dort rechnet der Server die Stufe aus. Wer hier etwas ändert, ändert es dort mit.
//
// Stufen mit klarer Regel (keine Prozent):
//   offen → geübt (Abfrage oder Training dazu gemacht) → angewandt (passendes Stück eingereicht, Training
//   zweimal mit allen Punkten oder Modul-Test bestanden) → bestätigt (nur die Trainerin, nie die KI).
//
// Module zählen wie im Kurs „ausbildung“: Modul 1 ist Etappe 0 im Zielbild, Modul 8 ist Etappe 7.

export type QuellArt = 'abfrage' | 'modultest' | 'abgabe' | 'training';
export interface Quelle { stufe: 'geuebt' | 'angewandt'; art: QuellArt; schluessel: string }

const g = (art: QuellArt, schluessel: string): Quelle => ({ stufe: 'geuebt', art, schluessel });
const a = (art: QuellArt, schluessel: string): Quelle => ({ stufe: 'angewandt', art, schluessel });

/** Je Fähigkeit: woraus sie geübt und angewandt wird, und warum. */
export const ZUORDNUNG: Record<number, { quellen: Quelle[]; warum: string }> = {
  1: { quellen: [g('abfrage', '2.1'), a('abgabe', '1')], warum: 'Stück 1 ist die Suchstrategie. Thema 2.1 übt das Briefing.' },
  2: { quellen: [g('abfrage', '3.1'), a('abgabe', '2')], warum: 'Stück 2 ist die Marktkarte. Thema 3.1 erklärt die 30 Zielfirmen.' },
  3: { quellen: [g('abfrage', '3.2'), a('abgabe', '3')], warum: 'Stück 3 sind die Suchaufträge. Thema 3.2 übt Suchstring, X-Ray und KI-Suche.' },
  4: { quellen: [g('abfrage', '4.1'), a('abgabe', '4')], warum: 'Stück 4 ist die Ansprache. Thema 4.1 übt die erste Nachricht.' },
  5: {
    quellen: [g('training', 'erstanruf'), g('abfrage', '4.3'), a('training', 'erstanruf')],
    warum: 'Der Erstanruf zeigt sich nur im Gespräch: im Training Erstanruf, zweimal mit allen Punkten. Thema 4.3 übt die Regeln.',
  },
  6: { quellen: [g('abfrage', '5.1'), a('abgabe', '5')], warum: 'Stück 5 ist das festgehaltene Gespräch. Thema 5.1 übt Wechselgrund und Motivation.' },
  7: {
    quellen: [g('abfrage', '6.1'), a('modultest', '6')],
    warum: 'Urteilen über Profile prüft Modul 6 „Vorstellen, das überzeugt“ (Thema 6.1: wann du einreichst). Ein eigenes Stück dafür gibt es nicht.',
  },
  8: { quellen: [g('abfrage', '6.2'), a('abgabe', '6')], warum: 'Stück 6 ist die Vorstellung ohne Namen. Thema 6.2 übt die Einschätzung.' },
  9: {
    quellen: [g('abfrage', '6.3'), a('modultest', '6')],
    warum: 'KI prüfen steht in Thema 6.3 „KI richtig nutzen und prüfen“; angewandt ist es mit dem Modul-Test 6.',
  },
  10: {
    quellen: [g('training', 'gehaltsfrage'), g('abfrage', '7.2'), a('modultest', '7'), a('training', 'gehaltsfrage')],
    warum: 'Vorab-Zusage und Verhandlung lehrt Thema 7.2. Bis das Training Gehaltsfrage spielbar ist, gilt der Modul-Test 7.',
  },
  11: {
    quellen: [g('training', 'gegenangebot'), g('abfrage', '7.3'), a('abgabe', '7'), a('training', 'gegenangebot')],
    warum: 'Stück 7 ist der Übergabeplan mit Kontaktpunkten. Das Training Gegenangebot übt das Gespräch.',
  },
  12: {
    quellen: [g('abfrage', '8.1'), a('modultest', '8')],
    warum: 'Recht und Dokumentation prüft Modul 8 mit mindestens 90 % richtig. Thema 8.1 übt die Regeln.',
  },
};

export const TRAINING_TITEL: Record<string, string> = { erstanruf: 'Erstanruf', gehaltsfrage: 'Gehaltsfrage', gegenangebot: 'Gegenangebot' };
export const STUECK_TITEL: Record<string, string> = {
  1: 'Suchstrategie', 2: 'Marktkarte', 3: 'Suchaufträge', 4: 'Ansprache', 5: 'Gespräch', 6: 'Vorstellung', 7: 'Übergabeplan',
};

/** „Stück 1“, „Training Erstanruf“, „Abfrage 2.1“, „Modul-Test 6“ */
export function quelleName(q: Pick<Quelle, 'art' | 'schluessel'>) {
  switch (q.art) {
    case 'abgabe': return `Stück ${q.schluessel}`;
    case 'training': return `Training ${TRAINING_TITEL[q.schluessel] ?? q.schluessel}`;
    case 'modultest': return `Modul-Test ${q.schluessel}`;
    default: return `Abfrage ${q.schluessel}`;
  }
}

/** Vorname aus einem Anzeigenamen („Lea Berg“ → „Lea“) */
export const vorname = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] || null;
