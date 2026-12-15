import { HeuteZeile } from '../../components/Bento';
import { useMeineGruppe } from '../../lib/gruppe';
import { useGeleseneNachrichten, useMeineNachrichten, vorname } from './daten';

const heute = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

// W10 · Zeile in „Heute“ (W26): ungelesene Nachricht der Trainerin; heute gelesen bleibt abgehakt stehen.
// Der Text selbst steht auf /nachrichten, nicht in der Übersicht.
export default function NachrichtHeute() {
  const { data: offen } = useMeineNachrichten();
  const { data: gelesene } = useGeleseneNachrichten();
  const { data: mg } = useMeineGruppe();

  if (offen?.length) {
    const je = new Map<string, number>();
    for (const n of offen) {
      const v = vorname(n.von) || 'deiner Trainerin';
      je.set(v, (je.get(v) ?? 0) + 1);
    }
    return (
      <>
        {[...je].map(([v, n]) => (
          <HeuteZeile key={v} text={n === 1 ? `Nachricht von ${v}` : `${n} Nachrichten von ${v}`} to="/nachrichten" />
        ))}
      </>
    );
  }
  const n = gelesene?.find((x) => heute(x.gelesen_at));
  if (!n) return null;
  const v = vorname(mg?.mitglieder.find((m) => m.user_id === n.von)?.name) || 'deiner Trainerin';
  return <HeuteZeile text={`Nachricht von ${v} gelesen`} erledigt />;
}
