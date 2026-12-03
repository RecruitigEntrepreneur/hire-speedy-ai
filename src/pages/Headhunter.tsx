import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import Einstieg from '@/startseite/neu/hd16-einstieg';
import Leiste from '@/startseite/neu/hd2-leiste';
import HonorarRegler from '@/startseite/neu/hd18-honorar-regler';
import BereicheZeichen from '@/startseite/neu/hd19-bereiche-zeichen';
import Schutz from '@/startseite/neu/hd6-schutz';
import Buero from '@/startseite/neu/hd9-buero';
import AnbindungenKompakt from '@/startseite/neu/hd20-anbindungen-kompakt';
import Liga from '@/startseite/neu/hd11-liga';
import Akademie from '@/startseite/neu/hd12-akademie';
import Gruender from '@/startseite/neu/hd14-gruender';
import Fragen from '@/startseite/neu/hd13-fragen';
import Abschluss from '@/startseite/neu/hd15-abschluss';
import { Rahmen } from '@/startseite/website/Rahmen';
import { Kopf } from '@/startseite/website/Kopf';
import { websiteSprache } from './website/sprache';
import '@/startseite/matchunt/stil.css';
import '@/startseite/seiten/seiten.css';
import '@/startseite/schriften.css';

/**
 * „Für Headhunter“: Seite HF („Für Headhunter F“) aus dem Website-Labor (03.12.2026, Marko: „lass den Stand live bringen“).
 * Kommt per `node scripts/startseite-aus-labor.mjs`. Gegenüber Seite D: neue Reihenfolge mit zwölf statt vierzehn
 * Sektionen, Honorar mit Regler (HD18), Bereiche mit Zeichen und Tinte (HD19), „Dein Kandidat bleibt deiner“ (HD6),
 * Anbindungen kompakt (HD20). Oben der Kopf der Website mit Menü und Sprachwahl; der Einstieg braucht three; übersetzt in
 * Englisch, Schwedisch und Norwegisch (website/uebersetzung/hd-*).
 */
const SEKTIONEN = [
  ['neu:hd16', Einstieg], ['neu:hd2', Leiste], ['neu:hd18', HonorarRegler], ['neu:hd19', BereicheZeichen],
  ['neu:hd6', Schutz], ['neu:hd9', Buero], ['neu:hd20', AnbindungenKompakt], ['neu:hd11', Liga],
  ['neu:hd12', Akademie], ['neu:hd14', Gruender], ['neu:hd13', Fragen], ['neu:hd15', Abschluss],
] as const;

/** Sprungmarken der Kopfzeile dieser Seite. „Ablauf“ zeigt seit Seite F auf „Dein Büro ist eingerichtet“ (die Sektion
 *  „Ein Weg von der Stelle bis zum Honorar“ ist entfallen), „Verdienst“ auf das Honorar mit Regler. */
const ANKER: Record<string, string> = { 'neu:hd9': 'ablauf', 'neu:hd18': 'verdienst' };

export default function Headhunter() {
  const code = useMemo(() => websiteSprache(), []);
  const { hash } = useLocation();
  // Titel nach dem Suchbegriff der Seite (Labor: neu/hd16-einstieg/seo.ts, 02.12.2026)
  useEffect(() => { document.title = 'Mandate für Headhunter, ohne Akquise | Matchunt'; }, []);
  useEffect(() => {
    const ziel = hash.slice(1);
    if (!ziel) return;
    const uhr = window.setTimeout(() => document.getElementById(ziel)?.scrollIntoView({ block: 'start' }), 60);
    return () => window.clearTimeout(uhr);
  }, [hash]);
  return (
    <div className="mu-schriften">
      <Rahmen code={code} stil="apple" modus="hell" kopf={<Kopf art="headhunter" />}>
        {SEKTIONEN.map(([id, Teil]) => (
          <div key={id} id={ANKER[id]} className="sa-teil">
            <div className="mu" data-stil="apple" data-modus="hell"><Teil /></div>
          </div>
        ))}
      </Rahmen>
    </div>
  );
}
