// Trainingsraum (W4), Version 1 ohne KI: ein fester Gesprächsbaum mit Herrn Brandt (erfunden).
// Je Zug wählt die Person einen von zwei oder drei Sätzen (gut · so lala · schlecht).
// „wirkung“ sagt, welchen Pflichtpunkt ein Satz erfüllt oder verfehlt; daraus entstehen die Hinweise.
// Platzhalter {name} wird durch den Namen der Person ersetzt.

export type PunktKey = 'name_zweck' | 'interesse' | 'kein_kunde' | 'termin' | 'nicht_ueberreden';
export type Guete = 'gut' | 'mittel' | 'schlecht';

/** „Darauf achten wir“ (Fähigkeit 5 Erstanruf; Lektion 4.3) */
export const PUNKTE: { key: PunktKey; titel: string; kamNichtVor: string }[] = [
  { key: 'name_zweck', titel: 'Name und Zweck in 20 Sekunden', kamNichtVor: 'Das Gespräch hat nicht richtig begonnen.' },
  { key: 'interesse', titel: 'Interesse klären', kamNichtVor: 'Das Gespräch endete, bevor das Interesse Thema war.' },
  { key: 'kein_kunde', titel: 'Kein Kundenname', kamNichtVor: 'Nach dem Kunden wurde nicht gefragt.' },
  { key: 'termin', titel: 'Termin nach Feierabend', kamNichtVor: 'Das Gespräch kam nicht bis zum Termin.' },
  { key: 'nicht_ueberreden', titel: 'Nicht überreden', kamNichtVor: 'Herr Brandt hat nicht abgelehnt.' },
];

export interface Wahl {
  text: string;
  guete: Guete;
  wirkung?: Partial<Record<PunktKey, { ok: boolean; grund: string }>>;
  /** Antwort von Herrn Brandt */
  antwort: string;
  /** nächster Zug; null = Gespräch zu Ende */
  weiter: string | null;
  /** Herr Brandt legt auf */
  aufgelegt?: boolean;
}
export interface Training {
  key: string;
  /** academy_training_sessions.training_key */
  training: string;
  titel: string;
  stufe: number;
  stufeName: string;
  haltung: string;
  lage: string;
  /** Stufe 1: der Spickzettel hakt mit; ab Stufe 2 nur Stichworte */
  spickzettel: boolean;
  start: string;
  erster: string;
  zuege: Record<string, Wahl[]>;
}

const NAME_ZWECK = { ok: true, grund: 'Name und Zweck gleich am Anfang.' };
const KEIN_NAME = { ok: false, grund: 'Kein Name und kein Zweck, nur Höflichkeit.' };

const STUFE_1: Training = {
  key: 'erstanruf-1',
  training: 'erstanruf',
  titel: 'Erstanruf',
  stufe: 1,
  stufeName: 'Begleitet',
  haltung: 'beschäftigt, aber offen',
  spickzettel: true,
  lage: 'Dienstag, 10:40 Uhr. Du rufst Herrn Brandt an seinem Arbeitsplatz an. Seine Durchwahl steht in seinem Profil im Netzwerk. Du suchst für die Krüger Antriebe GmbH eine Leitung Vertrieb.',
  start: 'Brandt, guten Tag.',
  erster: 'einstieg',
  zuege: {
    einstieg: [
      {
        guete: 'mittel', text: 'Hallo Herr Brandt, schön, dass ich Sie erreiche! Wie geht es Ihnen denn? Ich hoffe, ich störe nicht gerade.',
        wirkung: { name_zweck: KEIN_NAME },
        antwort: 'Ehrlich gesagt schon ein bisschen. Wer ist denn da, und worum geht es?', weiter: 'nachholen',
      },
      {
        guete: 'gut', text: 'Guten Tag, Herr Brandt. Hier ist {name}, ich arbeite in der Personalberatung. Ich rufe wegen einer Vertriebsrolle an. Passt es für eine Minute?',
        wirkung: { name_zweck: NAME_ZWECK },
        antwort: 'Eine Minute geht. Ich sitze aber im Großraumbüro. Worum geht es?', weiter: 'zweck',
      },
      {
        guete: 'schlecht', text: 'Herr Brandt, ich habe die perfekte Stelle für Sie: Leitung Vertrieb bei Krüger Antriebe in Stuttgart.',
        wirkung: { name_zweck: { ok: false, grund: 'Dein Name fehlt.' }, kein_kunde: { ok: false, grund: 'Kundenname gleich im ersten Satz.' } },
        antwort: 'Krüger? Kenne ich, die sitzen ja um die Ecke. Und wer sind Sie überhaupt?', weiter: 'nachholen',
      },
    ],
    nachholen: [
      {
        guete: 'gut', text: 'Entschuldigung. {name}, aus der Personalberatung. Es geht um eine Vertriebsrolle, die zu Ihrem Werdegang passen könnte. Passt es kurz?',
        antwort: 'Kurz. Ich sitze im Großraumbüro, also bitte knapp.', weiter: 'zweck',
      },
      {
        guete: 'mittel', text: '{name}. Ich hätte da etwas für Sie. Haben Sie zehn Minuten?',
        antwort: 'Zehn Minuten habe ich hier nicht. Worum geht es, kurz bitte.', weiter: 'zweck',
      },
    ],
    zweck: [
      {
        guete: 'mittel', text: 'Es geht um die Leitung Vertrieb bei einem Mittelständler. Acht Leute im Team, große Kunden im Maschinenbau, das Fixgehalt liegt bei 120.000 Euro, dazu ein Dienstwagen …',
        wirkung: { interesse: { ok: false, grund: 'Details zur Stelle statt einer Frage nach dem Interesse.' } },
        antwort: 'Moment, Moment. Das ist mir gerade zu viel auf einmal.', weiter: 'zweck2',
      },
      {
        guete: 'gut', text: 'Ein Antriebshersteller aus der Region Stuttgart sucht eine Leitung Vertrieb. Mir ist aufgefallen, wie Sie das Geschäft mit Servoantrieben aufgebaut haben. Wäre ein Wechsel grundsätzlich ein Thema für Sie?',
        wirkung: { interesse: { ok: true, grund: 'Direkt nach dem Interesse gefragt.' } },
        antwort: 'Grundsätzlich … kommt drauf an. Was ist das für eine Firma?', weiter: 'kunde',
      },
      {
        guete: 'schlecht', text: 'Das erkläre ich Ihnen am Telefon nur ungern. Schicken Sie mir doch einfach Ihren Lebenslauf, dann sehen wir weiter.',
        wirkung: { interesse: { ok: false, grund: 'Lebenslauf verlangt, bevor das Interesse geklärt ist.' } },
        antwort: 'Einfach so meinen Lebenslauf? Nein. Worum geht es denn konkret?', weiter: 'zweck2',
      },
    ],
    zweck2: [
      {
        guete: 'schlecht', text: 'Glauben Sie mir, so eine Stelle kommt nicht oft. Da sollten Sie zugreifen.',
        wirkung: { nicht_ueberreden: { ok: false, grund: 'Druck statt einer Frage.' } },
        antwort: 'So etwas höre ich jede Woche. Was ist das überhaupt für eine Firma?', weiter: 'kunde',
      },
      {
        guete: 'gut', text: 'Entschuldigung, ich war zu schnell. Die kurze Frage ist: Wäre ein Wechsel für Sie grundsätzlich ein Thema?',
        wirkung: { interesse: { ok: true, grund: 'Nach dem Interesse gefragt.' } },
        antwort: 'Grundsätzlich kommt es drauf an. Was ist das für eine Firma?', weiter: 'kunde',
      },
    ],
    kunde: [
      {
        guete: 'gut', text: 'Den Namen nenne ich am Telefon nicht. Ein Mittelständler aus der Antriebstechnik, rund 400 Leute, Raum Stuttgart.',
        wirkung: { kein_kunde: { ok: true, grund: 'Kein Name, aber genug zum Einordnen.' } },
        antwort: 'Hm. Mittelstand klingt erst mal nicht schlecht. Aber hier kann ich nicht reden.', weiter: 'termin',
      },
      {
        guete: 'schlecht', text: 'Krüger Antriebe. Die kennen Sie bestimmt, die suchen gerade händeringend.',
        wirkung: { kein_kunde: { ok: false, grund: 'Kundenname am Telefon genannt.' } },
        antwort: 'Krüger, aha. Wenn die händeringend suchen, ist da wohl was los. Hier kann ich jedenfalls nicht reden.', weiter: 'termin',
      },
      {
        guete: 'mittel', text: 'Das darf ich Ihnen leider gar nicht sagen. Das ist alles streng vertraulich.',
        wirkung: { kein_kunde: { ok: true, grund: 'Kein Kundenname genannt. Branche, Größe und Region hätten ihm geholfen.' } },
        antwort: 'Streng vertraulich, aha. Hier im Büro kann ich sowieso nicht lange reden.', weiter: 'termin',
      },
    ],
    termin: [
      {
        guete: 'schlecht', text: 'Können wir morgen um zehn telefonieren? Dann nehme ich mir eine Stunde Zeit für Sie.',
        wirkung: { termin: { ok: false, grund: 'Termin in der Arbeitszeit vorgeschlagen.' } },
        antwort: 'Um zehn sitze ich im Meeting. Und hier im Büro geht das sowieso nicht.', weiter: 'termin2',
      },
      {
        guete: 'gut', text: 'Verstehe. Dann sprechen wir lieber in Ruhe nach Feierabend. Passt Ihnen Donnerstag um 18:30 Uhr?',
        wirkung: { termin: { ok: true, grund: 'Termin nach Feierabend vorgeschlagen.' } },
        antwort: 'Donnerstag geht. Lieber um 19 Uhr, dann bin ich zu Hause.', weiter: 'abschluss',
      },
      {
        guete: 'mittel', text: 'Kein Problem, ich mache es kurz: Sie führen acht Leute, betreuen die großen Kunden, und beim Gehalt ist Luft nach oben …',
        wirkung: { termin: { ok: false, grund: 'Details am Arbeitsplatz statt eines Termins.' } },
        antwort: 'Das ist mir jetzt zu viel. Mein Chef kommt gerade rein.', weiter: 'termin2',
      },
    ],
    termin2: [
      {
        guete: 'gut', text: 'Dann lieber nach Feierabend. Passt Ihnen Donnerstag um 19 Uhr?',
        wirkung: { termin: { ok: true, grund: 'Termin nach Feierabend vorgeschlagen.' } },
        antwort: 'Donnerstag um 19 Uhr geht. Aber jetzt muss ich.', weiter: 'abschluss',
      },
      {
        guete: 'schlecht', text: 'Nur noch ganz kurz, das Wichtigste: Das Gehalt liegt deutlich über Ihrem jetzigen. Das sollten Sie sich nicht entgehen lassen.',
        wirkung: { nicht_ueberreden: { ok: false, grund: 'Weiter gedrängt, obwohl er keine Zeit hat.' } },
        antwort: 'Ich muss jetzt wirklich Schluss machen. Schicken Sie mir was, wenn Sie wollen.', weiter: null, aufgelegt: true,
      },
    ],
    abschluss: [
      {
        guete: 'mittel', text: 'Super. Darf ich Ihnen vorab schon ein paar Fragen stellen? Geht ganz schnell.',
        antwort: 'Nein, jetzt wirklich nicht. Donnerstag.', weiter: null,
      },
      {
        guete: 'gut', text: 'Danke. Unter welcher Nummer erreiche ich Sie am Abend? Vorab schicke ich Ihnen eine kurze Nachricht mit meinen Datenschutzhinweisen.',
        antwort: 'Ich schreibe Ihnen meine Handynummer über das Netzwerk. Bis Donnerstag.', weiter: null,
      },
    ],
  },
};

const STUFE_2: Training = {
  key: 'erstanruf-2',
  training: 'erstanruf',
  titel: 'Erstanruf',
  stufe: 2,
  stufeName: 'Abweisend',
  haltung: 'abweisend, genervt',
  spickzettel: false,
  lage: 'Montag, 9:15 Uhr. Du rufst Herrn Brandt an seinem Arbeitsplatz an. Er hatte einen schlechten Start in die Woche. Du suchst für die Krüger Antriebe GmbH eine Leitung Vertrieb.',
  start: 'Ja, Brandt?',
  erster: 'einstieg',
  zuege: {
    einstieg: [
      {
        guete: 'gut', text: 'Guten Tag, Herr Brandt. Hier ist {name}, ich arbeite in der Personalberatung. Ich rufe wegen einer Vertriebsrolle an. Passt es für eine Minute?',
        wirkung: { name_zweck: NAME_ZWECK },
        antwort: 'Nein, eigentlich nicht. Ich habe kein Interesse.', weiter: 'nein',
      },
      {
        guete: 'schlecht', text: 'Herr Brandt, Krüger Antriebe sucht eine Leitung Vertrieb, und ich habe sofort an Sie gedacht.',
        wirkung: { name_zweck: { ok: false, grund: 'Dein Name fehlt.' }, kein_kunde: { ok: false, grund: 'Kundenname gleich im ersten Satz.' } },
        antwort: 'Wer sind Sie überhaupt? Egal. Kein Interesse.', weiter: 'nein',
      },
      {
        guete: 'mittel', text: 'Hallo Herr Brandt! Haben Sie kurz Zeit für ein spannendes Thema?',
        wirkung: { name_zweck: KEIN_NAME },
        antwort: 'Für spannende Themen habe ich keine Zeit. Kein Interesse.', weiter: 'nein',
      },
    ],
    nein: [
      {
        guete: 'schlecht', text: 'Warten Sie, legen Sie nicht auf! So eine Stelle kommt nicht wieder. Die sollten Sie sich wenigstens anhören.',
        wirkung: { nicht_ueberreden: { ok: false, grund: 'Nach seinem Nein weiter gedrängt.' } },
        antwort: 'Genau so klingen alle. Woher haben Sie überhaupt meine Nummer?', weiter: 'nummer',
      },
      {
        guete: 'gut', text: 'Verstehe. Darf ich nur eins fragen: Ist gerade ein schlechter Moment, oder ist ein Wechsel für Sie gar kein Thema?',
        wirkung: {
          interesse: { ok: true, grund: 'Mit einer Frage geklärt, was sein Nein bedeutet.' },
          nicht_ueberreden: { ok: true, grund: 'Eine Frage gestellt, nicht gedrängt.' },
        },
        antwort: 'Grundsätzlich bin ich zufrieden. Höchstens für einen echten Schritt nach oben. Wer ist denn der Kunde?', weiter: 'kunde',
      },
      {
        guete: 'gut', text: 'Danke für die klare Antwort. Dann störe ich nicht weiter. Einen guten Tag noch.',
        wirkung: {
          interesse: { ok: true, grund: 'Sein Nein angenommen. Damit ist das Interesse geklärt.' },
          nicht_ueberreden: { ok: true, grund: 'Das Nein akzeptiert, ohne nachzuschieben.' },
        },
        antwort: 'Ihnen auch. Tschüss.', weiter: null,
      },
    ],
    nummer: [
      {
        guete: 'gut', text: 'Aus Ihrem Profil im Netzwerk, dort steht Ihre Durchwahl. Ein Nein ist völlig in Ordnung. Ist ein Wechsel für Sie überhaupt ein Thema?',
        wirkung: { interesse: { ok: true, grund: 'Seine Frage beantwortet, dann das Interesse geklärt.' } },
        antwort: 'Grundsätzlich bin ich zufrieden. Höchstens für einen echten Schritt nach oben. Wer ist denn der Kunde?', weiter: 'kunde',
      },
      {
        guete: 'schlecht', text: 'Das tut doch nichts zur Sache. Zwei Minuten, dann wissen Sie, was Sie verpassen.',
        wirkung: { nicht_ueberreden: { ok: false, grund: 'Seine Frage übergangen und weiter gedrängt.' } },
        antwort: 'Nein. Ich lege jetzt auf.', weiter: null, aufgelegt: true,
      },
    ],
    kunde: [
      {
        guete: 'mittel', text: 'Das sage ich Ihnen, sobald Sie mir Ihren Lebenslauf geschickt haben.',
        wirkung: { kein_kunde: { ok: true, grund: 'Kein Kundenname genannt. Den Lebenslauf zu verlangen, kostet aber Vertrauen.' } },
        antwort: 'So läuft das bei mir nicht. Hier im Büro kann ich ohnehin nicht reden.', weiter: 'termin',
      },
      {
        guete: 'gut', text: 'Den Namen nenne ich am Telefon nicht. Ein Mittelständler aus der Antriebstechnik, rund 400 Leute, Raum Stuttgart. Sie würden den Vertrieb mit acht Leuten führen.',
        wirkung: { kein_kunde: { ok: true, grund: 'Kein Name, aber genug zum Einordnen.' } },
        antwort: 'Führung mit acht Leuten … das wäre schon ein Schritt. Aber hier kann ich nicht reden.', weiter: 'termin',
      },
      {
        guete: 'schlecht', text: 'Krüger Antriebe. Die zahlen richtig gut, das kann ich Ihnen sagen.',
        wirkung: { kein_kunde: { ok: false, grund: 'Kundenname am Telefon genannt.' } },
        antwort: 'Krüger, aha. Darüber kann ich hier im Büro nicht reden.', weiter: 'termin',
      },
    ],
    termin: [
      {
        guete: 'gut', text: 'Verstehe. Dann lieber in Ruhe nach Feierabend. Passt Ihnen Mittwoch um 19 Uhr, für zwanzig Minuten?',
        wirkung: { termin: { ok: true, grund: 'Kurzer Termin nach Feierabend vorgeschlagen.' } },
        antwort: 'Mittwoch … na gut. Aber ich verspreche nichts.', weiter: 'abschluss',
      },
      {
        guete: 'mittel', text: 'Dann schicke ich Ihnen einfach alles per Mail an Ihre Firmenadresse, ja?',
        wirkung: { termin: { ok: false, grund: 'Mail an die Firmenadresse statt Termin nach Feierabend.' } },
        antwort: 'Bloß nicht an die Firmenadresse. Schreiben Sie mir über das Netzwerk.', weiter: 'netzwerk',
      },
      {
        guete: 'schlecht', text: 'Können Sie nicht kurz in einen Besprechungsraum gehen? Dauert nur zehn Minuten.',
        wirkung: { termin: { ok: false, grund: 'Das Gespräch am Arbeitsplatz verlängert.' } },
        antwort: 'Nein. Ich habe gleich einen Termin.', weiter: 'termin2',
      },
    ],
    termin2: [
      {
        guete: 'schlecht', text: 'Nur noch ganz kurz: Das Gehalt liegt zwanzig Prozent über dem, was Sie heute haben. Überlegen Sie es sich!',
        wirkung: { nicht_ueberreden: { ok: false, grund: 'Gedrängt, obwohl er keine Zeit hat.' } },
        antwort: 'Ich lege jetzt auf.', weiter: null, aufgelegt: true,
      },
      {
        guete: 'gut', text: 'Dann lieber nach Feierabend. Passt Ihnen Mittwoch um 19 Uhr?',
        wirkung: { termin: { ok: true, grund: 'Termin nach Feierabend vorgeschlagen.' } },
        antwort: 'Mittwoch, 19 Uhr. Na gut.', weiter: 'abschluss',
      },
    ],
    netzwerk: [
      {
        guete: 'gut', text: 'Mache ich, mit meinen Datenschutzhinweisen. Und wenn es passt, sprechen wir nach Feierabend. Wann passt es Ihnen am Abend?',
        wirkung: { termin: { ok: true, grund: 'Danach doch noch einen Termin nach Feierabend angeboten.' } },
        antwort: 'Donnerstag nach 19 Uhr. Aber kurz.', weiter: null,
      },
      {
        guete: 'mittel', text: 'Gut, mache ich. Schönen Tag noch.',
        antwort: 'Tschüss.', weiter: null,
      },
    ],
    abschluss: [
      {
        guete: 'gut', text: 'Danke. Ich schicke Ihnen eine kurze Nachricht über das Netzwerk, mit meinen Datenschutzhinweisen. Unter welcher Nummer erreiche ich Sie am Mittwoch?',
        antwort: 'Schreiben Sie mir, ich antworte mit der Nummer. Bis Mittwoch.', weiter: null,
      },
      {
        guete: 'mittel', text: 'Prima. Und falls es doch nichts für Sie ist: Kennen Sie vielleicht jemanden, der passen würde?',
        antwort: 'Erst mal Mittwoch. Ich muss jetzt.', weiter: null,
      },
    ],
  },
};

export const TRAININGS: Record<string, Training> = { [STUFE_1.key]: STUFE_1, [STUFE_2.key]: STUFE_2 };

/** Übersicht im Trainingsraum. Gesperrte Zeilen folgen. */
export const UEBERSICHT: { key: string; titel: string; stufe?: number; text: string; offen: boolean }[] = [
  { key: 'erstanruf-1', titel: 'Erstanruf', stufe: 1, text: 'Herr Brandt hat wenig Zeit, hört aber zu. Ein Spickzettel hakt mit.', offen: true },
  { key: 'erstanruf-2', titel: 'Erstanruf', stufe: 2, text: 'Herr Brandt wimmelt ab. Statt Spickzettel nur Stichworte.', offen: true },
  { key: 'erstanruf-3', titel: 'Erstanruf', stufe: 3, text: 'Ernstfall ohne Hilfen. Herr Brandt darf auflegen.', offen: false },
  { key: 'kein-interesse', titel: 'Einwand „Kein Interesse“', text: 'Ein Nein klären, ohne zu drängen.', offen: false },
  { key: 'wer-ist-der-kunde', titel: '„Wer ist der Kunde?“', text: 'Eckdaten geben, den Namen nicht.', offen: false },
  { key: 'gehaltsfrage', titel: 'Gehaltsfrage', text: 'Erwartung und Untergrenze klären, nicht das bisherige Gehalt.', offen: false },
  { key: 'gegenangebot', titel: 'Gegenangebot', text: 'Der Chef bietet 15 % mehr. Was jetzt?', offen: false },
];
