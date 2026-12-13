import { Link } from 'react-router-dom';
import { vorname } from '../faehigkeiten/zuordnung';
import { useEintrittskarte } from './daten';
import { restText, tagMonat, terminKurz, useServerJetzt } from './zeit';
import './zulassung.css';

// Baustein „Weg zur Prüfung“ für den Lernweg (W1): die drei Zeilen der Eintrittskarte und der Stand von
// Teil A und Teil B, im Stil des bisherigen Blocks in AusbildungPage. Alle Zahlen kommen vom Server
// (academy_eintrittskarte). Einsetzen: <WegZurPruefung /> an Stelle des alten Blocks.

function Zeile({ text, wert, ok }: { text: string; wert: string; ok?: boolean }) {
  return (
    <li className="ak-zeile grid-cols-[minmax(0,1fr)_auto]" style={{ padding: '12px 0' }}>
      <span>{text}</span>
      <span className={`ak-chip ak-zahl ${ok ? 'ak-chip-ok' : ''}`}>{wert}</span>
    </li>
  );
}

export function WegZurPruefung() {
  const { data: k } = useEintrittskarte();
  const jetzt = useServerJetzt(k?.jetzt);
  if (!k) return null;

  const p = k.arbeitsprobe;
  const noch = k.bescheid?.ergebnis === 'noch_nicht';
  const teilA = !p || noch
    ? (k.start_moeglich ? 'startbar' : noch ? 'neuer Versuch folgt' : 'nach der Eintrittskarte')
    : p.abgegeben_at ? 'abgegeben'
      : new Date(p.due_at).getTime() > jetzt ? restText(new Date(p.due_at).getTime() - jetzt) : 'Frist abgelaufen';
  const teilB = k.bescheid
    ? (k.bescheid.ergebnis === 'bestanden' ? 'bestanden' : 'noch nicht')
    : k.buchung ? terminKurz(k.buchung.starts_at)
      : p?.abgegeben_at ? 'Termin wählen' : 'nach Teil A';

  return (
    <div className="ak-karte p-6">
      <h2 className="ak-h3">Weg zur Prüfung</h2>
      <p className="ak-klein mt-1">Die Zulassung kann man nicht kaufen, nur bestehen. Es entscheiden zwei Headhunter, nie deine Trainerin.</p>
      <ul className="ak-liste mt-4">
        <Zeile text="Modul-Tests bestanden" wert={`${k.modul_tests.bestanden} / ${k.modul_tests.gesamt}`}
          ok={k.modul_tests.gesamt > 0 && k.modul_tests.bestanden === k.modul_tests.gesamt} />
        <Zeile text={`Trainings, je zweimal mit allen Punkten, bestätigt von ${vorname(k.trainerin) ?? 'deiner Trainerin'}`}
          wert={`${k.trainings.erfuellt} / ${k.trainings.gesamt}`} ok={k.trainings.erfuellt === k.trainings.gesamt} />
        <Zeile text="12 Fähigkeiten bestätigt" wert={`${k.faehigkeiten.bestaetigt} / ${k.faehigkeiten.gesamt}`}
          ok={k.faehigkeiten.bestaetigt >= k.faehigkeiten.gesamt} />
        <Zeile text="Teil A · Arbeitsprobe, 72 Stunden" wert={teilA} ok={!!p?.abgegeben_at && !noch} />
        <Zeile text="Teil B · Live-Prüfung, fünf Stationen" wert={teilB} ok={k.bescheid?.ergebnis === 'bestanden'} />
      </ul>
      {k.quittung && !k.bescheid && (
        <p className="ak-klein mt-3 mb-0">Prüfnummer {k.quittung.pruefnummer} · Ergebnis bis {tagMonat(k.quittung.ergebnis_bis)}</p>
      )}
      <Link to={k.bescheid ? '/bescheid' : '/zulassung'} className="ak-knopf-rand mt-4">{k.bescheid ? 'Zum Bescheid' : 'Zur Zulassung'}</Link>
    </div>
  );
}

export default WegZurPruefung;
