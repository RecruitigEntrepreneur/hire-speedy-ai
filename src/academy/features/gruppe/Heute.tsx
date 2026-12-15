import { HeuteZeile } from '../../components/Bento';
import { useMeineGruppe } from '../../lib/gruppe';
import { isoTag, uhr, useRaum } from './daten';

// W7 · Zeilen in „Heute“ (W26): Live-Runde heute, offene Reflexion; heute geschrieben bleibt abgehakt stehen.
export default function GruppeHeute() {
  const { data: mg } = useMeineGruppe();
  const { data: raum } = useRaum();
  if (!mg || !raum) return null;

  const jetzt = new Date();
  const heute = isoTag(jetzt);
  const runden = raum.runden.filter((r) => isoTag(r.starts_at) === heute && new Date(r.ends_at) > jetzt);
  const teilnehmer = mg.ich_rolle !== 'trainerin';
  const aktuell = [...raum.reflexionen].reverse().find((r) => r.faellig);
  const offen = teilnehmer && !!aktuell && !aktuell.meine;
  const geschrieben = teilnehmer && !offen && raum.reflexionen.some((r) => r.meine && isoTag(r.meine.updated_at) === heute);
  if (!runden.length && !offen && !geschrieben) return null;

  return (
    <>
      {runden.map((r) => <HeuteZeile key={r.id} text={`Live-Runde ${r.nr}`} meta={uhr(r.starts_at)} to="/gruppe" />)}
      {offen && <HeuteZeile text="Reflexion schreiben" to="/gruppe" />}
      {geschrieben && <HeuteZeile text="Reflexion geschrieben" erledigt />}
    </>
  );
}
