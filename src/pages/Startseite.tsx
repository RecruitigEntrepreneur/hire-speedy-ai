import { useEffect, useMemo } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import Einstieg from '@/startseite/neu/k12-einstieg-suche';
import Logos from '@/startseite/matchunt/s09-2-logos';
import Klammer from '@/startseite/matchunt/s12-1-klammer';
import SatzWeg from '@/startseite/matchunt/s18-4-satzweg-blau';
import Bahnen from '@/startseite/neu/kb3-bahnen';
// 13.12.2026 (Marko): Honorar-Sektion in Fassung 15.5 – Zitat erst groß, Anhalten beim Hereinscrollen, drehende Säule.
import Preis from '@/startseite/matchunt/s15-5-preis';
import Plattform from '@/startseite/neu/pf8-galerie';
import DemoBuchen from '@/startseite/neu/dt4-demo-buchen';
import Fragen from '@/startseite/matchunt/s80-fragen';
import { Rahmen } from '@/startseite/website/Rahmen';
import { Kopf } from '@/startseite/website/Kopf';
import type { Code } from '@/startseite/website/sprachen';
import { websiteSprache } from './website/sprache';
import '@/startseite/matchunt/stil.css';
import '@/startseite/seiten/seiten.css';
import '@/startseite/schriften.css';

/**
 * Die Website: Startseite C aus dem Website-Labor (27.11.2026, Marko: „ersetzen und live bringen“; 30.11.2026 neu:
 * Plattform-Galerie, Demo buchen, blauer Fuß).
 *
 * Die Sektionen liegen unter src/startseite und kommen per `node scripts/startseite-aus-labor.mjs`
 * aus dem Labor (dort wird weiter gefeilt). Diese Datei legt nur Reihenfolge, Rahmen und Sprache fest.
 * „/“ zeigt Deutsch (oder die im Menü gewählte Sprache), „/w/<sprache>“ eine bestimmte.
 */
const SEKTIONEN = [
  ['neu:k12', Einstieg], ['rm:1@2', Logos], ['lo:1@1', Klammer], ['le:0@4', SatzWeg], ['neu:kb3', Bahnen],
  ['un:4@5', Preis], ['neu:pf8', Plattform], ['neu:dt4', DemoBuchen], ['rl:5', Fragen],
] as const;

/** Titel im Browser-Tab und für Suchmaschinen, je Sprache (Österreich und Schweiz lesen Deutsch). */
const TITEL: Record<string, string> = {
  de: 'Matchunt – die Plattform für erfolgsbasiertes Headhunting',
  en: 'Matchunt – the platform for success-based headhunting',
  sv: 'Matchunt – plattformen för resultatbaserad headhunting',
  nb: 'Matchunt – plattformen for resultatbasert headhunting',
};

/** Sprungmarken der Kopfzeile („Ablauf“, „Honorar“), auch von den Unterseiten aus (/#ablauf). „demo“: Knopf
 *  „Neuen Termin wählen“ in der Absage-Mail einer Demo (/w/de#demo). */
const ANKER: Record<string, string> = { 'le:0@4': 'ablauf', 'un:4@5': 'honorar', 'neu:dt4': 'demo' };

export default function Startseite() {
  const { sprache } = useParams<{ sprache?: string }>();
  const code: Code = useMemo(() => websiteSprache(sprache), [sprache]);
  const { hash } = useLocation();
  useEffect(() => { document.title = TITEL[code.slice(0, 2)] ?? TITEL.de; }, [code]);
  // Von einer Unterseite kommend (/#ablauf): Die Seite lädt nach, der Browser findet die Marke beim Laden
  // noch nicht. Deshalb nach dem ersten Zeichnen selbst hinspringen.
  useEffect(() => {
    const ziel = hash.slice(1);
    if (!ziel) return;
    const uhr = window.setTimeout(() => document.getElementById(ziel)?.scrollIntoView({ block: 'start' }), 60);
    return () => window.clearTimeout(uhr);
  }, [hash]);
  return (
    <div className="mu-schriften">
      {/* Kopf A und Fuß A (27.11.2026): Kopfzeile bleibt oben stehen. Den blauen Abschluss-Aufruf vor dem Fuß hat
          Marko am selben Tag wieder entfernt – nach den Fragen kommt direkt der Fuß. */}
      <Rahmen code={code} stil="apple" modus="hell" kopf={<Kopf />}>
        {SEKTIONEN.map(([id, Teil]) => (
          <div key={id} id={ANKER[id]} className="sa-teil">
            <div className="mu" data-stil="apple" data-modus="hell"><Teil /></div>
          </div>
        ))}
      </Rahmen>
    </div>
  );
}
