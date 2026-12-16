import { WocheTermin } from '../../components/Bento';
import { uhrzeit, useMeinPlatz } from './daten';

// Termin in „Diese Woche“ (W26): das Gespräch zur Bewerbung, solange es aussteht.
export default function Woche() {
  const { data } = useMeinPlatz();
  const s = data?.bewerbung.status;
  if (!data?.termin || data.bewerbung.angenommen_at || (s !== 'eingereicht' && s !== 'gespraech_gebucht')) return null;
  return <WocheTermin wann={data.termin.starts_at} titel="Gespräch" zeit={uhrzeit(data.termin.starts_at)} to="/platz" />;
}
