import { Navigate, useParams } from 'react-router-dom';
import { featureAn } from '../index';
import { AbgabenBereich } from './Abgaben';
import { BewerbungenBereich } from './Bewerbungen';
import { FaehigkeitenBereich } from './Faehigkeiten';
import { NichtAktivBereich } from './NichtAktiv';
import { TrainerinRahmen } from './Rahmen';

// /trainerin/:bereich – jede Kachel der Übersicht führt in ihren Bereich.
// Ein Bereich erscheint nur, wenn seine Funktion an ist; sonst geht es zurück zur Übersicht.
export default function Bereich() {
  const { bereich } = useParams();
  if (bereich === 'abgaben' && featureAn('uebungsmandat')) return <TrainerinRahmen>{(g) => <AbgabenBereich g={g} />}</TrainerinRahmen>;
  if (bereich === 'faehigkeiten' && featureAn('faehigkeiten')) return <TrainerinRahmen>{(g, mit) => <FaehigkeitenBereich g={g} mit={mit} />}</TrainerinRahmen>;
  if (bereich === 'nicht-aktiv') return <TrainerinRahmen>{(g, mit) => <NichtAktivBereich g={g} mit={mit} />}</TrainerinRahmen>;
  if (bereich === 'bewerbungen' && featureAn('eignung')) return <TrainerinRahmen ohneGruppe>{() => <BewerbungenBereich />}</TrainerinRahmen>;
  return <Navigate to="/trainerin" replace />;
}
