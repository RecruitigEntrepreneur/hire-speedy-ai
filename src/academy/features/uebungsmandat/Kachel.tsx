import { Briefcase } from 'lucide-react';
import { Kachel, Segmente } from '../../components/Bento';
import { STUECKE } from './fall';
import { gefuellt } from './inhalt';
import { ANZEIGE_TEXT, anzeige, useMandat } from './daten';

// W5 · Kachel in der Übersicht (W26): das nächste offene Stück, die sieben Stücke als Segmente
// (grün = angenommen, schwarz = eingereicht) und der Stand des Entwurfs. Kein Punktwert.
const ZIEL_FIRMEN = 30; // wie in pruefen.ts

export default function UebungsmandatKachel() {
  const { data } = useMandat();
  if (!data) return null;

  const zeileVon = (nr: number) => data.stuecke.find((x) => x.stueck === nr);
  const werte = STUECKE.map((s) => {
    const st = zeileVon(s.nr)?.status;
    return st === 'angenommen' ? 'voll' as const : st === 'eingereicht' ? 'teil' as const : undefined;
  });
  const angenommen = werte.filter((w) => w === 'voll').length;
  const naechstes = STUECKE.find((s) => {
    const z = zeileVon(s.nr);
    return !z || z.status === 'entwurf' || z.status === 'zurueck';
  });

  let titel: string;
  let text: string | null = null;
  let aktion = 'Ansehen';
  let to = '/uebungsmandat';
  if (angenommen === STUECKE.length) {
    titel = 'Alle sieben Stücke angenommen';
  } else if (naechstes) {
    const z = zeileVon(naechstes.nr);
    titel = `Stück ${naechstes.nr} · ${naechstes.titel}`;
    if (!z) text = 'Noch nicht begonnen';
    else {
      const status = ANZEIGE_TEXT[anzeige(z, data.kommentare)];
      const firmen = naechstes.key === 'marktkarte' ? (z.inhalt.firmen ?? []).filter((f) => gefuellt(f.firma)).length : null;
      text = firmen === null ? status : `${status} · ${firmen} von ${ZIEL_FIRMEN} Firmen`;
    }
    aktion = 'Weiter';
    to = `/uebungsmandat/${naechstes.nr}`;
  } else {
    titel = 'Alle sieben Stücke eingereicht';
    text = 'Die Rückmeldung folgt';
  }

  return (
    <Kachel icon={Briefcase} bereich="Übungsmandat · Krüger Antriebe" titel={titel} aktion={aktion} to={to}>
      <div className="bn-stand-zeile">
        <span>{angenommen} von {STUECKE.length} angenommen</span>
        <Segmente werte={werte} />
      </div>
      {text && <p className="bn-meta">{text}</p>}
    </Kachel>
  );
}
