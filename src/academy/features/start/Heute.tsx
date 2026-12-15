import { HeuteZeile, wochentagIndex } from '../../components/Bento';
import { useCourseState } from '../../lib/ausbildung';
import { useMeineGruppe } from '../../lib/gruppe';
import { kurz, usePlan } from './plan';

// Zeilen in „Heute“ (W26): die Lernblöcke von heute (ohne Link, nur zur Orientierung). Ohne Plan ein Hinweis
// auf „Dein Start“, aber nur mit Platz in einer Gruppe, die noch nicht zu Ende ist, und solange der Kurs
// nicht geschafft ist (der Kursstand ist für alle Angemeldeten lesbar, auch während der Bewerbung).

const beendet = (endsOn: string | null | undefined) => {
  if (!endsOn) return false;
  const [j, m, t] = endsOn.split('-').map(Number);
  return new Date(j, m - 1, t + 1).getTime() <= Date.now();
};

export default function Heute() {
  const { data: plan, isLoading } = usePlan();
  const { data: gruppe, isLoading: gruppeLaedt } = useMeineGruppe();
  const { data: state } = useCourseState();
  if (isLoading || gruppeLaedt) return null;

  if (!plan || plan.bloecke.length === 0) {
    const geschafft = !!state && state.modules_total > 0 && state.modules_passed >= state.modules_total;
    return gruppe && !beendet(gruppe.gruppe.ends_on) && !geschafft ? <HeuteZeile text="Dein Start festlegen" meta="5 Min" to="/start" /> : null;
  }
  const heute = wochentagIndex() + 1; // Plan: 1 = Montag
  return (
    <>
      {plan.bloecke.filter((b) => b.tag === heute).map((b) => (
        <HeuteZeile key={`${b.von}-${b.bis}`} text="Lernblock" meta={`${kurz(b.von)}–${kurz(b.bis)} Uhr`} />
      ))}
    </>
  );
}
