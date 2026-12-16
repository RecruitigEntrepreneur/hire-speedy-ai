import { StandZeile } from '../../components/Bento';
import { useMeineFaehigkeiten } from './daten';

// Zeile in „Dein Stand“ (W26): grün bestätigt (nur durch die Trainerin), schwarz angewandt, grau offen. Keine Prozent.
export default function Stand() {
  const { data } = useMeineFaehigkeiten();
  if (!data) return null;
  const angewandt = data.faehigkeiten.filter((f) => f.stufe === 'angewandt').length;
  return <StandZeile text={`${data.bestaetigt} von 12 Fähigkeiten`} gesamt={12} gefuellt={data.bestaetigt} teil={angewandt} />;
}
