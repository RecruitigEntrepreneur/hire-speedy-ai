import type { AkFeature } from './typen';
import { feature as selbsttest } from './selbsttest';
import { feature as eignung } from './eignung';
import { feature as platz } from './platz';
import { feature as start } from './start';
import { feature as video } from './video';
import { feature as gruppenfrage } from './gruppenfrage';
import { feature as fragen } from './fragen';
import { feature as suche } from './suche';
import { feature as beispiele } from './beispiele';
import { feature as hinweise } from './hinweise';
import { feature as lernpartner } from './lernpartner';
import { feature as faehigkeiten } from './faehigkeiten';
import { feature as erinnerungen } from './erinnerungen';
import { feature as unterwegs } from './unterwegs';
import { feature as abschluss } from './abschluss';
import { feature as training } from './training';
import { feature as uebungsmandat } from './uebungsmandat';
import { feature as gruppe } from './gruppe';
import { feature as zulassung } from './zulassung';
import { feature as nachweis } from './nachweis';
import { feature as trainerin } from './trainerin';
import { feature as buchung } from './buchung';

/**
 * Alle zusätzlichen Funktionen der Akademie (Wireframes W4–W25, Stand 10.12.2026).
 *
 * Abschalten: den Schalter unten auf false setzen. Dann verschwinden Seiten, Menüpunkte und Karten
 * dieser Funktion; Daten in der Datenbank bleiben unberührt.
 * Ganz entfernen: Schalter und import löschen, Ordner src/academy/features/<key>/ löschen und die
 * Migration der Funktion zurücknehmen (siehe features/README.md).
 */
export const AN: Record<string, boolean> = {
  selbsttest: true,   // W11 Selbsttest „Passt der Beruf zu dir?“
  eignung: true,   // W12 Eignungscheck mit Aufgaben und Gespräch
  platz: true,   // W13 Zusage und Platz
  start: true,
  buchung: true,   // W27 Funnel: Einstieg mit Paket, Konto mit Code, Rückzahlung, Buchen (16.12.2026)   // W14 Dein Start: Ziel, Woche, Kalender
  video: true,   // W15 Video-Lektion mit Kapiteln und Transkript
  gruppenfrage: true,   // W16 Frage an die Gruppe
  fragen: true,   // W17 Frag die Akademie
  suche: true,   // W18 Suche über alles
  beispiele: true,   // W19 Beispiel-Bibliothek
  hinweise: true,   // W20 Hinweise zum Entwurf
  lernpartner: true,   // W21 Feedback für den Lernpartner
  faehigkeiten: true,   // W22 Deine 12 Fähigkeiten
  erinnerungen: true,   // W23 Erinnerungen
  unterwegs: true,   // W24 Am Handy: offline und zum Hören
  abschluss: true,   // W25 Nach dem Abschluss
  training: true,   // W4 Trainingsraum (Rollenspiel)
  uebungsmandat: true,   // W5 Übungsmandat
  gruppe: true,   // W7 Gruppe und Live-Runde
  zulassung: true,   // W8 Zulassung und Arbeitsprobe
  nachweis: true,   // W9 Bescheid und Nachweis
  trainerin: true,   // W10 Ansicht der Trainerin
};

const ALLE: AkFeature[] = [selbsttest, eignung, platz, start, video, gruppenfrage, fragen, suche, beispiele, hinweise, lernpartner, faehigkeiten, erinnerungen, unterwegs, abschluss, training, uebungsmandat, gruppe, zulassung, nachweis, trainerin, buchung];

export const FEATURES: AkFeature[] = ALLE.filter((f) => AN[f.key] !== false);
export const featureAn = (key: string) => FEATURES.some((f) => f.key === key);
