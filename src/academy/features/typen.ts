import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { LessonContent } from '../lib/ausbildung';

/**
 * Eine Funktion der Akademie (ein Wireframe W4–W25) als abschaltbarer Baustein.
 * Alles, was eine Funktion braucht, liegt in ihrem Ordner unter src/academy/features/<key>/
 * und in ihrer eigenen Migration. Eingehängt wird sie nur über die Liste in features/index.ts.
 */
export type Bereich = 'vorher' | 'lernen' | 'ueben' | 'gruppe' | 'pruefung' | 'danach' | 'trainerin';

type Lazy<P = object> = LazyExoticComponent<ComponentType<P>>;

export interface AkRoute {
  pfad: string;
  Seite: Lazy;
  /** ohne Anmeldung erreichbar (z. B. Selbsttest, öffentliche Prüfseite) */
  oeffentlich?: boolean;
}

export interface AkNav {
  text: string;
  pfad: string;
  icon: LucideIcon;
  /** „haupt“ steht immer in der Kopfzeile, „mehr“ im Menü „Mehr“ */
  ort: 'haupt' | 'mehr';
  reihenfolge: number;
  nurTrainerin?: boolean;
}

export interface AkFeature {
  key: string;
  titel: string;
  /** Nummer des Wireframes, z. B. „W11“ */
  wireframe: string;
  bereich: Bereich;
  routen?: AkRoute[];
  nav?: AkNav[];
  /**
   * Übersicht im Bento-Stil (W26, Startseite im Kurs). Alle Teile nutzen die Bausteine aus
   * components/Bento.tsx und geben `null` zurück, wenn sie nichts zu zeigen haben.
   */
  /** Kachel im Raster (4 von 12 Spalten); kleinere Reihenfolge steht weiter vorn */
  kachel?: { Kachel: Lazy; reihenfolge: number };
  /** Zeilen in „Heute“: null, eine oder mehrere <HeuteZeile /> */
  heute?: { Zeilen: Lazy; reihenfolge: number };
  /** Termine in „Diese Woche“: null oder mehrere <WocheTermin /> */
  woche?: Lazy;
  /** Zeile in „Dein Stand“: <StandZeile /> */
  stand?: { Zeile: Lazy; reihenfolge: number };
  /**
   * Große Kachel für eine Phase (Bewerbung, vor dem Start, Zulassung, Abschluss): <HeldKachel /> oder null.
   * Es erscheint die erste, die etwas zeigt (kleinerer Vorrang zuerst); sonst „Weiter“ aus dem Kurs.
   * Solange Daten laden, <KachelGeruest gross /> zurückgeben, damit nichts springt.
   */
  held?: { Held: Lazy; vorrang: number };
  /** ersetzt den festen Block „Weg zur Prüfung“ unten auf dem Lernweg (W8) */
  pruefungsweg?: Lazy;
  /** Knopf oder Feld in der Kopfzeile (z. B. Suche, „Frag die Akademie“) */
  kopfzeile?: Lazy;
  /** Steckplätze in einem Thema */
  thema?: {
    /** ersetzt den Platzhalter „Das Video folgt“, wenn die Lektion ein Video hat */
    Video?: Lazy<{ lesson: LessonContent }>;
    /** erscheint unter dem Lesetext */
    NachText?: Lazy<{ lesson: LessonContent }>;
    /** kleine Werkzeuge neben „Vorlesen“ (z. B. „Für unterwegs speichern“) */
    Werkzeug?: Lazy<{ lesson: LessonContent }>;
  };
  /** Steckplätze in einem Stück des Übungsmandats (W5), z. B. die Hinweise (W20) neben dem Entwurf */
  entwurf?: { Hinweise?: Lazy<EntwurfProps> };
  /** läuft beim Abmelden (z. B. Gerätespeicher leeren) */
  beimAbmelden?: () => void | Promise<void>;
}

/** Was ein Steckplatz im Übungsmandat bekommt: Nummer des Stücks, Inhalt, der Übungsfall */
export interface EntwurfProps { stueck: number; inhalt: unknown; fall: unknown }
