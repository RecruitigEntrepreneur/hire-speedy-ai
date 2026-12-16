import { HeuteZeile } from '../../components/Bento';
import { useHeuteBeantwortet, useOffeneFragen } from './daten';

// W16 · Zeilen in „Heute“ (W26): offene Frage an die Gruppe; heute beantwortet bleibt abgehakt stehen.
export default function GruppenfrageHeute() {
  const { data: offen } = useOffeneFragen();
  const { data: beantwortet } = useHeuteBeantwortet();
  if (offen?.length) {
    return (
      <>
        {offen.slice(0, 3).map((f) => (
          <HeuteZeile key={f.id} text={`Frage an die Gruppe · Thema ${f.modul}.${f.thema}`} to={`/thema/${f.lesson_id}`} />
        ))}
      </>
    );
  }
  if (beantwortet) return <HeuteZeile text="Frage an die Gruppe beantwortet" erledigt />;
  return null;
}
