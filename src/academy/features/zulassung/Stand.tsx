import { StandZeile } from '../../components/Bento';
import { useCourseState } from '../../lib/ausbildung';
import { useEintrittskarte } from './daten';
import { alleModuleBestanden, karteStand, phaseVon, pruefungVorbei } from './phase';
import { useServerJetzt } from './zeit';

// Zeile „Prüfung“ in „Dein Stand“ (W26): vor Modul 8 nur der Hinweis, danach die Phase aus der Eintrittskarte.
// Hinweise kurz halten (etwa 22 Zeichen), sonst bricht die Zeile in der schmalen Kachel um.

/** „24.12.“ */
const tagKurz = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' });
export default function Stand() {
  const { data: state } = useCourseState();
  const alle = alleModuleBestanden(state);
  const { data: k } = useEintrittskarte(alle);
  const jetzt = useServerJetzt(k?.jetzt);

  if (!state) return null;
  if (!alle) return <StandZeile text="Prüfung" hinweis={`nach Modul ${state.modules_total}`} />;
  if (!k) return <StandZeile text="Prüfung" />;

  const phase = phaseVon(k, jetzt);
  let hinweis: string;
  if (phase === 'bescheid') {
    const b = k.bescheid!;
    hinweis = b.ergebnis === 'bestanden' ? 'bestanden' : b.neue_probe_ab ? `neue Probe ab ${tagKurz(b.neue_probe_ab)}` : 'neue Probe möglich';
  } else if (phase === 'laeuft') {
    hinweis = 'Arbeitsprobe läuft';
  } else if (phase === 'abgegeben') {
    hinweis = !k.buchung ? 'Live-Prüfung buchen' : pruefungVorbei(k.buchung, jetzt) ? 'Bescheid folgt' : `Live-Prüfung am ${tagKurz(k.buchung.starts_at)}`;
  } else if (phase === 'abgelaufen') {
    hinweis = 'nicht abgegeben';
  } else {
    hinweis = `Eintrittskarte ${karteStand(k).erfuellt} von 3`;
  }
  return <StandZeile text="Prüfung" hinweis={hinweis} />;
}
