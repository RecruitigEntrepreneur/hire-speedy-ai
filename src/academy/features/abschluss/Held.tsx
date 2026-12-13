import { GraduationCap } from 'lucide-react';
import { HeldKachel, KachelGeruest } from '../../components/Bento';
import { useCourseState } from '../../lib/ausbildung';
import { useMeinAbschluss } from './daten';

// Große Kachel der Übersicht (W26) mit aktivem Abschluss (W25): Gültigkeit, Wartung, Netzwerk.
// Mitten im Kurs wird nichts geladen; abgelaufene oder widerrufene Abschlüsse zeigen hier nichts.

const monatJahr = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });

export default function Held() {
  const { data: state } = useCourseState();
  const mittenImKurs = !!state && state.modules_passed < state.modules_total;
  const { data, isLoading } = useMeinAbschluss(!mittenImKurs);

  if (mittenImKurs) return null;
  if (isLoading) return <KachelGeruest gross />;
  const n = data?.nachweis;
  if (!n || !data?.aktiv || (n.status !== 'aktiv' && n.status !== 'wartung_faellig')) return null;

  const w = data.wartung;
  const wartung = !w ? null
    : w.bestanden_at ? `Wartung ${w.zyklus} erledigt`
      : n.status === 'wartung_faellig' ? `Wartung ${w.zyklus} ist fällig`
        : `Wartung ${w.zyklus}`;
  return (
    <HeldKachel
      icon={GraduationCap}
      bereich="Dein Abschluss"
      titel={`Abschluss ${n.jahr} · aktiv bis ${monatJahr(n.valid_until)}`}
      text={[wartung, 'Netzwerk der Absolventen'].filter(Boolean).join(' · ')}
      knopf={{ text: 'Zum Abschluss', to: '/abschluss' }}
    />
  );
}
