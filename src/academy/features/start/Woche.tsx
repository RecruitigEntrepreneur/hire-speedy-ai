import { WocheTermin } from '../../components/Bento';
import { kurz, usePlan } from './plan';

// Termine in „Diese Woche“ (W26): die festgelegten Lernblöcke, jede Woche gleich.
export default function Woche() {
  const { data: plan } = usePlan();
  if (!plan) return null;
  return (
    <>
      {plan.bloecke.map((b) => (
        <WocheTermin key={`${b.tag}-${b.von}`} tag={b.tag - 1} titel="Lernblock" zeit={`${kurz(b.von)}–${kurz(b.bis)}`} />
      ))}
    </>
  );
}
