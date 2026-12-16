// Inhalt der Prüfung: sechs Teile der Arbeitsprobe (Teil A) und fünf Stationen der Live-Prüfung (Teil B).
// Quelle: AKADEMIE_ZIELBILD.md Abschnitt 6 und 7.

export interface TeilInfo { nr: number; titel: string; was: string[] }

export const TEILE: TeilInfo[] = [
  { nr: 1, titel: 'Suchstrategie', was: ['Höchstens fünf Muss-Kriterien, dazu die Kann-Kriterien', 'Gehaltsband und ob es zum Markt passt', 'Drei Gründe, warum jemand wechselt', 'Rückfragen an den Kunden'] },
  { nr: 2, titel: 'Marktkarte', was: ['Mindestens 30 Zielfirmen, je mit Grund', 'Wettbewerber, Nachbarbranchen und Region', 'Gesperrte Firmen abgeglichen'] },
  { nr: 3, titel: 'Suchaufträge', was: ['Ein Suchstring', 'Eine X-Ray-Suche', 'Ein Auftrag an eine KI-Suche in Alltagssprache'] },
  { nr: 4, titel: 'Ansprache', was: ['Folge aus drei Kontakten über zwei Kanäle', 'Erste Nachricht unter 400 Zeichen', 'Persönlicher Grund, Datenschutz-Hinweis, kein Kundenname'] },
  { nr: 5, titel: 'Urteil über 5 Profile', was: ['Je Profil: passt, passt teilweise oder passt nicht', 'Mit Beleg gegen die Muss-Kriterien'] },
  { nr: 6, titel: 'Vorstellung', was: ['Einschätzung zu deinem stärksten Profil', 'Passung, Lücken, Motivation und Konditionen', 'Ohne Namen und ohne Merkmale, an denen man die Person erkennt'] },
];

export const URTEILE = [
  { wert: 'passt', text: 'passt' },
  { wert: 'teilweise', text: 'passt teilweise' },
  { wert: 'nicht', text: 'passt nicht' },
] as const;

export const STATIONEN = [
  { nr: 1, titel: 'Erstanruf', text: 'Du rufst eine Person am Arbeitsplatz an. Höchstens drei Minuten.' },
  { nr: 2, titel: 'Kandidatengespräch', text: 'Wichtige Fakten sind verdeckt. Gute Fragen bringen sie ans Licht.' },
  { nr: 3, titel: 'Rückfrage beim Kunden', text: 'Du klärst offene Punkte oder führst ein Nachgespräch.' },
  { nr: 4, titel: 'Angebot und Gegenangebot', text: 'Du holst die Vorab-Zusage ein und entkräftest ein Gegenangebot.' },
  { nr: 5, titel: 'Verteidigung der Arbeitsprobe', text: 'Die Prüfenden fragen nach deiner Arbeitsprobe.' },
];

export const TEIL_STATUS_TEXT = { offen: 'offen', entwurf: 'Entwurf', fertig: 'fertig' } as const;
