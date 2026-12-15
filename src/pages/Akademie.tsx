import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import Einstieg from '@/startseite/neu/ab1-einstieg';
import FuerWen from '@/startseite/neu/ac2-fuer-wen';
import Lernen from '@/startseite/neu/ac3-lernen';
import Geld from '@/startseite/neu/ab6-geld';
import Mitbringen from '@/startseite/neu/ac5-mitbringen';
import Danach from '@/startseite/neu/ac6-danach';
import Pakete from '@/startseite/neu/ac7-pakete';
import Profil from '@/startseite/neu/ad3-nachweis-profil';
import Rein from '@/startseite/neu/ac8-rein';
import Gruender from '@/startseite/neu/hd14-gruender';
import Fragen from '@/startseite/neu/ab5-fragen';
import { Rahmen } from '@/startseite/website/Rahmen';
import { Kopf } from '@/startseite/website/Kopf';
import { websiteSprache } from './website/sprache';
import '@/startseite/matchunt/stil.css';
import '@/startseite/seiten/seiten.css';
import '@/startseite/schriften.css';

/**
 * Akademie-Seite der Website (/akademie): Seite HZC „Akademie C“ aus dem Website-Labor (15.12.2026, Marko: „C soll so
 * live gehen“). Kommt per `node scripts/startseite-aus-labor.mjs`. Die Knöpfe führen in die Akademie-App auf
 * akademie.<domain>; „Anmelden“ in der Kopfzeile führt hier zur Anmeldung der Akademie.
 */
const SEKTIONEN = [
  ['neu:ab1', Einstieg], ['neu:ac2', FuerWen], ['neu:ac3', Lernen], ['neu:ab6', Geld], ['neu:ac5', Mitbringen],
  ['neu:ac6', Danach], ['neu:ac7', Pakete], ['neu:ad3', Profil], ['neu:ac8', Rein], ['neu:hd14', Gruender], ['neu:ab5', Fragen],
] as const;

export default function Akademie() {
  const code = useMemo(() => websiteSprache(), []);
  const { hash } = useLocation();
  useEffect(() => { document.title = 'Matchunt Akademie: Ausbildung zum Headhunter | Matchunt'; }, []);
  useEffect(() => {
    const ziel = hash.slice(1);
    if (!ziel) return;
    const uhr = window.setTimeout(() => document.getElementById(ziel)?.scrollIntoView({ block: 'start' }), 60);
    return () => window.clearTimeout(uhr);
  }, [hash]);
  return (
    <div className="mu-schriften">
      <Rahmen code={code} stil="apple" modus="hell" kopf={<Kopf art="headhunter" aktiv="akademie" />}>
        {SEKTIONEN.map(([id, Teil]) => (
          <div key={id} className="sa-teil">
            <div className="mu" data-stil="apple" data-modus="hell"><Teil /></div>
          </div>
        ))}
      </Rahmen>
    </div>
  );
}
