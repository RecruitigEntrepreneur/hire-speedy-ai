import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import Einstieg from '@/startseite/neu/hd16-einstieg';
import Leiste from '@/startseite/neu/hd2-leiste';
import Klammer from '@/startseite/neu/hd3-klammer';
import Bereiche from '@/startseite/neu/hd5-bereiche';
import Einmal from '@/startseite/neu/hd4-einmal';
import Weg from '@/startseite/neu/hd8-weg';
import Honorar from '@/startseite/neu/hd7-honorar';
import Buero from '@/startseite/neu/hd9-buero';
import Anbindungen from '@/startseite/neu/hd10-anbindungen';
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
 * „Für Headhunter“: Seite HD („Für Headhunter D“) aus dem Website-Labor (03.12.2026, Marko: „die aktuelle Headhunter-Seite
 * ersetzt diese Seite D“). Kommt per `node scripts/startseite-aus-labor.mjs`. Oben steht der Kopf der Website mit Menü und
 * Sprachwahl (03.12.2026, Marko: „hier fehlt das Menü“); der Einstieg braucht die 3D-Bibliothek three; der Abschluss ist
 * die letzte Sektion der Seite. Die Sektionen sind in Englisch, Schwedisch und Norwegisch übersetzt (website/uebersetzung/hd-*).
 */
const SEKTIONEN = [
  ['neu:hd16', Einstieg], ['neu:hd2', Leiste], ['neu:hd3', Klammer], ['neu:hd5', Bereiche], ['neu:hd4', Einmal],
  ['neu:hd8', Weg], ['neu:hd7', Honorar], ['neu:hd9', Buero], ['neu:hd10', Anbindungen], ['neu:hd11', Liga],
  ['neu:hd12', Akademie], ['neu:hd14', Gruender], ['neu:hd13', Fragen], ['neu:hd15', Abschluss],
] as const;

/** Sprungmarken der Kopfzeile dieser Seite („Ablauf“, „Verdienst“). */
const ANKER: Record<string, string> = { 'neu:hd8': 'ablauf', 'neu:hd7': 'verdienst' };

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
