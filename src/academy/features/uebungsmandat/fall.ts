// Der Übungsfall des Übungsmandats (W5). Alles erfunden: Firma, Kunden, Personen.
// Feste Beispieldaten laut features/README.md: „Leitung Vertrieb, Krüger Antriebe GmbH“, Kandidatin Katrin Berger.
// Die Sperrliste nennt drei Bestandskunden des Auftraggebers; sie dürfen nicht angesprochen werden.

export const FALL = {
  stelle: 'Leitung Vertrieb',
  kunde: {
    name: 'Krüger Antriebe GmbH',
    // Woran man den Kunden im Text erkennt (für Hinweise und Prüfung)
    namensteile: ['Krüger Antriebe', 'Krüger', 'Krueger', 'Kruger'],
  },
  unternehmen:
    'Familiengeführter Hersteller von Getriebemotoren und Servoantrieben für Förder-, Verpackungs- und Landtechnik. ' +
    'Rund 420 Mitarbeitende, Sitz im Raum Stuttgart, etwa 95 Mio. € Umsatz, knapp die Hälfte davon im Export.',
  anlass: 'Der Vertriebsleiter geht in neun Monaten in Rente. Die Nachfolge soll vorher starten und drei Monate eingearbeitet werden.',
  berichtet: 'Berichtet an die Geschäftsführung (zweite Generation der Familie).',
  team: 'Acht Personen: fünf im Außendienst, drei im Innendienst. Dazu zwei Handelsvertretungen im Ausland.',
  aufgaben: [
    'Vertrieb Inland und Export führen und weiterentwickeln',
    'Die zehn größten Kunden aus dem Maschinenbau selbst betreuen',
    'Preise, Rahmenverträge und Vertriebsplanung verantworten',
    'Das Geschäft mit Servoantrieben aufbauen (heute 8 % vom Umsatz)',
    'Eng mit Entwicklung und Produktion zusammenarbeiten',
  ],
  anforderungen: [
    'Mehrjährige Vertriebserfahrung in der Antriebstechnik oder im Maschinenbau',
    'Führung eines Vertriebsteams mit mindestens fünf Personen',
    'Erfahrung mit großen Maschinenbau-Kunden (OEM) und Rahmenverträgen',
    'Technische Ausbildung oder Studium, zum Beispiel Maschinenbau oder Elektrotechnik',
    'Verhandlungssicheres Englisch',
    'Reisebereitschaft, etwa 30 % der Zeit',
    'Kenntnisse in SAP',
    'Erfahrung mit Servoantrieben',
    'Wohnort im Raum Stuttgart oder Bereitschaft zum Umzug',
  ],
  gehalt: '115.000 bis 135.000 € fix, dazu bis zu 20 % variabel. Dienstwagen, auch privat.',
  gehaltVon: 115000,
  gehaltBis: 135000,
  rahmen: '30 Tage Urlaub, ein Tag Homeoffice pro Woche. Start spätestens in sechs Monaten.',
  ausschluesse: [
    'Niemand, der in den letzten zwei Jahren bei Krüger Antriebe gearbeitet hat',
    'Niemand aus den Firmen auf der Sperrliste',
    'Keine reinen Key-Account-Leute ohne Führungserfahrung',
  ],
  sperrliste: [
    { firma: 'Merzlinger Fördertechnik GmbH', grund: 'Bestandskunde seit 2009' },
    { firma: 'Oberkamp Verpackungsmaschinen AG', grund: 'größter Kunde, Rahmenvertrag' },
    { firma: 'Tannreuth Landtechnik GmbH', grund: 'Bestandskunde und Entwicklungspartner' },
  ],
  ablauf: 'Zwei Gespräche: zuerst mit der Geschäftsführung, dann ein halber Tag im Werk mit dem Team. Entscheidung innerhalb einer Woche.',
  kandidatin: {
    name: 'Katrin Berger',
    namensteile: ['Katrin Berger', 'Katrin', 'Berger'],
    alter: 44,
    rolle: 'Vertriebsleiterin',
    firma: 'Hessler Getriebebau GmbH',
    firmenteile: ['Hessler Getriebebau', 'Hessler'],
    ort: 'Heilbronn',
    unterschrift: '15. Januar',
    start: '1. Mai',
  },
};

export type Fall = typeof FALL;

/** Die zehn Pflichtpunkte des Motivationsgesprächs (Fähigkeit 6; Lektionen 5.1 bis 5.3). */
export const PFLICHTPUNKTE_GESPRAECH: { key: string; titel: string; hilfe: string }[] = [
  { key: 'weg', titel: 'Wechselgrund: Was treibt weg?', hilfe: 'In den Worten der Kandidatin' },
  { key: 'hin', titel: 'Was die neue Stelle bieten muss', hilfe: 'Woran merkt sie nach einem Jahr, dass es richtig war?' },
  { key: 'jetzt', titel: 'Warum jetzt', hilfe: 'Der Anlass, warum sie gerade offen ist' },
  { key: 'skala', titel: 'Interesse von 1 bis 10', hilfe: 'Und was fehlt zur 10?' },
  { key: 'belege', titel: 'Belege zu den Muss-Kriterien', hilfe: 'Je Kriterium ein konkretes Beispiel' },
  { key: 'gehalt', titel: 'Gehaltserwartung und Untergrenze', hilfe: 'Erwartung, nicht das bisherige Gehalt' },
  { key: 'kuendigung', titel: 'Kündigungsfrist und frühester Start', hilfe: 'Laut Vertrag, mit Datum' },
  { key: 'prozesse', titel: 'Laufende Prozesse', hilfe: 'Andere Gespräche, Stand und Tempo' },
  { key: 'gegenangebot', titel: 'Gegenangebots-Risiko', hilfe: '„Was machen Sie, wenn Ihr Chef mehr bietet?“' },
  { key: 'zustimmung', titel: 'Zustimmung zur Vorstellung', hilfe: 'Wann und wofür sie zugestimmt hat' },
];

export interface StueckInfo {
  nr: number;
  key: 'suchstrategie' | 'marktkarte' | 'suchauftraege' | 'ansprache' | 'gespraech' | 'vorstellung' | 'uebergabeplan';
  titel: string;
  /** Etappe wie im Zielbild (0–7); in der Oberfläche „Modul etappe + 1“ */
  etappe: number;
  faehigkeit: number;
  lektion: { modul: number; thema: number };
  aufgabe: string;
  /** Gibt es dazu Beispiele in der Bibliothek (W19)? */
  beispiele: boolean;
  /** Hinweise zum Entwurf (W20) neben dem Text */
  hinweise: boolean;
}

export const STUECKE: StueckInfo[] = [
  {
    nr: 1, key: 'suchstrategie', titel: 'Suchstrategie', etappe: 1, faehigkeit: 1, lektion: { modul: 2, thema: 1 }, beispiele: true, hinweise: true,
    aufgabe: 'Schreib deine Suchstrategie auf eine Seite: höchstens fünf Muss-Kriterien, die Kann-Kriterien, ein Gehaltsband mit Quelle, drei Wechselgründe und deine Rückfragen an den Kunden.',
  },
  {
    nr: 2, key: 'marktkarte', titel: 'Marktkarte', etappe: 2, faehigkeit: 2, lektion: { modul: 3, thema: 1 }, beispiele: true, hinweise: false,
    aufgabe: 'Finde 30 Zielfirmen, in denen passende Leute heute arbeiten. Schreib zu jeder Firma einen Grund und die Region. Firmen von der Sperrliste lässt du weg.',
  },
  {
    nr: 3, key: 'suchauftraege', titel: 'Suchaufträge', etappe: 2, faehigkeit: 3, lektion: { modul: 3, thema: 2 }, beispiele: false, hinweise: false,
    aufgabe: 'Schreib drei Suchaufträge: einen Suchstring, eine X-Ray-Suche über Google und einen KI-Suchauftrag in Alltagssprache.',
  },
  {
    nr: 4, key: 'ansprache', titel: 'Ansprache', etappe: 3, faehigkeit: 4, lektion: { modul: 4, thema: 1 }, beispiele: true, hinweise: true,
    aufgabe: 'Plane drei Kontakte in höchstens zehn Tagen, über zwei Kanäle. Die erste Nachricht bleibt unter 400 Zeichen und nennt keinen Kunden.',
  },
  {
    nr: 5, key: 'gespraech', titel: 'Gespräch', etappe: 4, faehigkeit: 6, lektion: { modul: 5, thema: 3 }, beispiele: false, hinweise: false,
    aufgabe: 'Führe das Gespräch mit Katrin Berger, Vertriebsleiterin bei der Hessler Getriebebau GmbH in Heilbronn. Dein Lernpartner spielt sie nach ihrer Rollenkarte. Halte danach die zehn Pflichtpunkte fest.',
  },
  {
    nr: 6, key: 'vorstellung', titel: 'Vorstellung', etappe: 5, faehigkeit: 8, lektion: { modul: 6, thema: 2 }, beispiele: true, hinweise: true,
    aufgabe: 'Schreib die Einschätzung zu Katrin Berger für den Kunden. Gegliedert, in zwei Minuten gelesen. Niemand darf die Person daran erkennen.',
  },
  {
    nr: 7, key: 'uebergabeplan', titel: 'Übergabeplan', etappe: 6, faehigkeit: 11, lektion: { modul: 7, thema: 3 }, beispiele: true, hinweise: false,
    aufgabe: 'Katrin Berger hat am 15. Januar unterschrieben. Sie hat drei Monate Kündigungsfrist zum Monatsende und startet am 1. Mai. Plane mindestens fünf Kontaktpunkte bis zum Start.',
  },
];

export const stueckInfo = (nr: number) => STUECKE.find((s) => s.nr === nr);
