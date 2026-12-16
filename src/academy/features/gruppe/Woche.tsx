import { WocheTermin, wochenAnfang } from '../../components/Bento';
import { useMeineGruppe } from '../../lib/gruppe';
import { uhr, useRaum } from './daten';

// W7 · Termine in „Diese Woche“ (W26): Live-Runden und Fristen der Nacharbeit.
export default function GruppeWoche() {
  const { data: mg } = useMeineGruppe();
  const { data: raum } = useRaum();
  if (!mg || !raum) return null;

  const von = wochenAnfang();
  const bis = new Date(von);
  bis.setDate(von.getDate() + 7);
  const inWoche = (d: Date) => d >= von && d < bis;

  const runden = raum.runden.filter((r) => inWoche(new Date(r.starts_at)));
  // Nacharbeit nur für Teilnehmende; das Datum als lokaler Tag (Bento.tsx)
  const fristen = mg.ich_rolle === 'trainerin' ? [] : raum.runden
    .filter((r) => r.nacharbeit && r.nacharbeit_bis)
    .map((r) => ({ id: r.id, tag: new Date(`${r.nacharbeit_bis}T00:00:00`) }))
    .filter((f) => inWoche(f.tag));
  if (!runden.length && !fristen.length) return null;

  return (
    <>
      {runden.map((r) => <WocheTermin key={r.id} wann={r.starts_at} titel={`Live-Runde ${r.nr}`} zeit={uhr(r.starts_at)} to="/gruppe" />)}
      {fristen.map((f) => <WocheTermin key={`${f.id}-nacharbeit`} wann={f.tag} titel="Nacharbeit" zeit="bis 23:59" to="/gruppe" />)}
    </>
  );
}
