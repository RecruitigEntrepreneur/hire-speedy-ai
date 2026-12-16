// Die 12 Fähigkeiten, die ein Matchunt-Headhunter nachweisen muss (AKADEMIE_ZIELBILD.md, Abschnitt 6).
// Jede ist als beobachtbares Verhalten formuliert. Gemeinsame Quelle für Fähigkeiten (W22),
// Zulassung (W8), Lernpartner-Feedback (W21) und Trainerin (W10). Bestätigen dürfen nur Menschen.

export interface Faehigkeit { nr: number; titel: string; nachweis: string; etappe: number }

export const FAEHIGKEITEN: Faehigkeit[] = [
  { nr: 1, etappe: 1, titel: 'Stelle verstehen', nachweis: 'Suchstrategie auf einer Seite: höchstens fünf Muss-Kriterien, Gehaltsband, drei Wechselgründe, präzise Rückfragen an den Kunden' },
  { nr: 2, etappe: 2, titel: 'Marktkarte', nachweis: 'Mindestens 30 Zielfirmen mit Begründung, keine gesperrte Firma' },
  { nr: 3, etappe: 2, titel: 'Suchen', nachweis: 'Suchstring, X-Ray-Suche, KI-Suchauftrag; von 20 gelieferten Profilen passen mindestens 60 %' },
  { nr: 4, etappe: 3, titel: 'Ansprache schreiben', nachweis: 'Folge aus drei Kontakten, erste Nachricht unter 400 Zeichen, persönlicher Grund, Datenschutz-Hinweis, kein Kundenname' },
  { nr: 5, etappe: 3, titel: 'Erstanruf', nachweis: 'Höchstens drei Minuten, Name und Zweck, Interesse geklärt, Termin außerhalb der Arbeitszeit, kein Überreden' },
  { nr: 6, etappe: 4, titel: 'Motivationsgespräch', nachweis: 'Alle zehn Pflichtpunkte erfasst, darunter Wechselgrund, Gehaltserwartung, Kündigungsfrist, laufende Prozesse, Gegenangebots-Risiko' },
  { nr: 7, etappe: 5, titel: 'Urteilen', nachweis: 'Fünf Profile gegen die Muss-Kriterien, je höchstens eine Stufe Abweichung vom Urteil erfahrener Headhunter, mit Belegen' },
  { nr: 8, etappe: 5, titel: 'Ohne Namen einreichen', nachweis: 'Einschätzung ohne erkennbare Merkmale, gegliedert, in zwei Minuten verständlich, Zustimmung festgehalten' },
  { nr: 9, etappe: 5, titel: 'KI prüfen', nachweis: 'Findet alle drei eingebauten Fehler in einer KI-Zusammenfassung und kennt ihre Grenzen' },
  { nr: 10, etappe: 6, titel: 'Vorab-Zusage und Verhandlung', nachweis: 'Holt die Vorab-Zusage ein und kennt die Mindestbedingung; das Angebot überrascht niemanden' },
  { nr: 11, etappe: 6, titel: 'Gegenangebot und Zeit bis zum Start', nachweis: 'Entkräftet ein Gegenangebot mit den eigenen Gründen der Kandidatin, Plan mit mindestens fünf Kontaktpunkten' },
  { nr: 12, etappe: 7, titel: 'Recht und Dokumentation', nachweis: 'Mindestens 90 % der Fallfragen richtig, dokumentiert noch am selben Tag in Matchunt' },
];
