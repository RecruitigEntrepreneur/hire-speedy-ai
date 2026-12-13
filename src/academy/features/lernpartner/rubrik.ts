// W21 · Rubrik je Stück des Übungsmandats, abgeleitet aus den 12 Fähigkeiten (lib/faehigkeiten.ts).
// Jeder Punkt ist beobachtbar und wird mit ja, nein oder „kam nicht vor“ bewertet. Es gibt keine Note.
import { FAEHIGKEITEN, type Faehigkeit } from '../../lib/faehigkeiten';

export type Wert = 'ja' | 'nein' | 'kam_nicht_vor';
export const WERTE: [Wert, string][] = [['ja', 'ja'], ['nein', 'nein'], ['kam_nicht_vor', 'kam nicht vor']];
export const wertText = (w: Wert | string | null | undefined) => WERTE.find(([k]) => k === w)?.[1] ?? '–';

export interface StueckRubrik { stueck: number; titel: string; faehigkeit: number; punkte: string[] }

export const RUBRIK: Record<number, StueckRubrik> = {
  1: { stueck: 1, titel: 'Suchstrategie', faehigkeit: 1, punkte: ['Höchstens fünf Muss-Kriterien', 'Gehaltsband mit Quelle', 'Drei Wechselgründe', 'Präzise Rückfragen an den Kunden'] },
  2: { stueck: 2, titel: 'Marktkarte', faehigkeit: 2, punkte: ['30 Firmen, jede mit Grund', 'Keine gesperrte Firma', 'Nachbarbranchen dabei', 'Region bei jeder Firma'] },
  3: { stueck: 3, titel: 'Suchaufträge', faehigkeit: 3, punkte: ['Suchstring trifft die Muss-Kriterien', 'X-Ray-Suche über Google', 'KI-Suchauftrag in Alltagssprache'] },
  4: { stueck: 4, titel: 'Ansprache', faehigkeit: 4, punkte: ['Drei Kontakte in höchstens zehn Tagen', 'Erste Nachricht unter 400 Zeichen', 'Persönlicher Grund', 'Datenschutz-Hinweis', 'Kein Kundenname'] },
  5: { stueck: 5, titel: 'Gespräch', faehigkeit: 6, punkte: ['Alle zehn Pflichtpunkte erfasst', 'Wechselgrund in ihren Worten', 'Gehaltserwartung und Kündigungsfrist', 'Gegenangebots-Risiko geklärt'] },
  6: { stueck: 6, titel: 'Vorstellung', faehigkeit: 8, punkte: ['Keine erkennbaren Merkmale', 'Gegliedert', 'In zwei Minuten verständlich', 'Zustimmung festgehalten'] },
  7: { stueck: 7, titel: 'Übergabeplan', faehigkeit: 11, punkte: ['Mindestens fünf Kontaktpunkte', 'Bis zum Start verteilt', 'Gegenangebot bedacht'] },
};

export const faehigkeitVon = (stueck: number): Faehigkeit | undefined => FAEHIGKEITEN.find((f) => f.nr === RUBRIK[stueck]?.faehigkeit);
export const stueckTitel = (stueck: number) => RUBRIK[stueck]?.titel ?? `Stück ${stueck}`;
