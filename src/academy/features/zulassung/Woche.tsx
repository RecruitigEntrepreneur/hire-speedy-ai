import { WocheTermin } from '../../components/Bento';
import { useCourseState } from '../../lib/ausbildung';
import { useEintrittskarte } from './daten';
import { alleModuleBestanden, phaseVon } from './phase';
import { uhr, useServerJetzt } from './zeit';

// Termine in „Diese Woche“ (W26): Frist der laufenden Arbeitsprobe und die gebuchte Live-Prüfung.
// WocheTermin zeigt nur, was in die laufende Woche fällt. Titel kurz: eine Spalte ist am Desktop gut 90 px breit.
export default function Woche() {
  const { data: state } = useCourseState();
  const alle = alleModuleBestanden(state);
  const { data: k } = useEintrittskarte(alle);
  const jetzt = useServerJetzt(k?.jetzt);
  if (!alle || !k) return null;

  const phase = phaseVon(k, jetzt);
  const p = k.arbeitsprobe;
  return (
    <>
      {phase === 'laeuft' && p && <WocheTermin wann={p.due_at} titel="Abgabe" zeit={`bis ${uhr(p.due_at)}`} to="/arbeitsprobe" />}
      {phase === 'abgegeben' && k.buchung && <WocheTermin wann={k.buchung.starts_at} titel="Live-Prüfung" zeit={uhr(k.buchung.starts_at)} to="/zulassung" />}
    </>
  );
}
