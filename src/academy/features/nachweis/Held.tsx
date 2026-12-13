import { FileCheck } from 'lucide-react';
import { HeldKachel, KachelGeruest } from '../../components/Bento';
import { useCourseState } from '../../lib/ausbildung';
import { useEintrittskarte } from '../zulassung/daten';
import { alleModuleBestanden } from '../zulassung/phase';
import { tagMonat } from '../zulassung/zeit';
import { useBescheid } from './daten';

// Große Kachel der Übersicht (W26) nach dem Bescheid (W9). „Bestanden“ nur, solange der Abschluss noch nicht
// ausgestellt ist (danach W25). „Noch nicht“ nur, solange keine neue Arbeitsprobe läuft (die zeigt W8):
// dafür zählt der Bescheid der jüngsten Arbeitsprobe aus der Eintrittskarte. Ruhig, ohne Druck.

/** Liegt ein Datum (DATE, „2026-12-24“) noch in der Zukunft? */
const spaeter = (tag: string) => new Date(`${tag}T00:00:00`).getTime() > Date.now();

export default function Held() {
  const { data: state } = useCourseState();
  const alle = alleModuleBestanden(state);
  const { data: b, isLoading } = useBescheid(alle);
  const { data: k, isLoading: karteLaedt } = useEintrittskarte(alle);

  if (!alle) return null;
  if (isLoading || karteLaedt) return <KachelGeruest gross />;
  if (!b) return null;
  const bescheid = { text: 'Begründung lesen', to: '/bescheid' };

  if (b.ergebnis === 'bestanden') {
    if (b.nachweis) return null;
    return (
      <HeldKachel
        icon={FileCheck}
        bereich="Dein Bescheid"
        titel="Bestanden. Jetzt den Abschluss ausstellen"
        text={`Bescheid vom ${tagMonat(b.entschieden_at)}${b.pruefnummer ? ` · Prüfnummer ${b.pruefnummer}` : ''}`}
        knopf={{ text: 'Zum Bescheid', to: '/bescheid' }}
      />
    );
  }

  if (k?.bescheid?.ergebnis !== 'noch_nicht') return null;
  const ab = b.neue_probe_ab && spaeter(b.neue_probe_ab) ? b.neue_probe_ab : null;
  const jetzt = !ab && k.start_moeglich;
  return (
    <HeldKachel
      icon={FileCheck}
      bereich="Dein Bescheid"
      titel="Noch nicht bestanden"
      text={
        ab ? `Eine neue Arbeitsprobe geht ab ${tagMonat(ab)}, mit einem neuen Fall.`
          : jetzt ? 'Eine neue Arbeitsprobe geht jetzt, mit einem neuen Fall.'
            : k.start_hinweis ?? 'Eine neue Arbeitsprobe geht mit einem neuen Fall.'
      }
      knopf={jetzt ? { text: 'Zur Zulassung', to: '/zulassung' } : bescheid}
      zweit={jetzt ? bescheid : undefined}
    />
  );
}
