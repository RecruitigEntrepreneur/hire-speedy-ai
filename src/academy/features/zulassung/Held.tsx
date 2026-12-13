import { Clock, Flag } from 'lucide-react';
import { HeldKachel, KachelGeruest } from '../../components/Bento';
import { useCourseState } from '../../lib/ausbildung';
import { useEintrittskarte, useProbeStand } from './daten';
import { alleModuleBestanden, fehltText, karteStand, phaseVon, pruefungVorbei } from './phase';
import { TEILE } from './teile';
import { restText, tagMonat, terminText, useServerJetzt } from './zeit';

// Große Kachel der Übersicht (W26) für die Zeit zwischen Modul 8 und Bescheid (W8). Nur wenn alle Module
// bestanden sind. Die Frist ist die einzige Uhr auf der Seite: echt, vom Server, minutengenau, ohne Sekunden.
// Mit Bescheid übernimmt der Nachweis (W9), mit Abschluss der Abschluss (W25).

const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Held() {
  const { data: state } = useCourseState();
  const alle = alleModuleBestanden(state);
  const { data: k, isLoading } = useEintrittskarte(alle);
  const jetzt = useServerJetzt(k?.jetzt);
  const phase = k ? phaseVon(k, jetzt) : null;
  const { data: stand, isLoading: standLaedt } = useProbeStand(phase === 'laeuft');

  if (!alle) return null;
  if (isLoading || standLaedt) return <KachelGeruest gross />;
  if (!k || !phase || phase === 'bescheid') return null;
  const zulassung = { text: 'Zur Zulassung', to: '/zulassung' };

  if (phase === 'laeuft') {
    const p = k.arbeitsprobe!;
    const teil = !stand
      ? `${p.teile_fertig} von 6 Teilen fertig`
      : !stand.teil
        ? 'Alle sechs Teile fertig · noch nicht abgegeben'
        : stand.status === 'entwurf'
          ? `Teil ${stand.teil} von 6 · Entwurf gespeichert`
          : `Teil ${stand.teil} von 6 · ${TEILE[stand.teil - 1].titel}`;
    return (
      <HeldKachel
        icon={Clock}
        bereich="Arbeitsprobe läuft"
        titel={gross(restText(new Date(p.due_at).getTime() - jetzt))}
        text={teil}
        ziel={`Abgabe bis ${terminText(p.due_at)} Uhr.`}
        knopf={{ text: 'Weiter', to: '/arbeitsprobe' }}
      />
    );
  }

  if (phase === 'abgegeben') {
    const nummer = k.quittung?.pruefnummer ?? k.arbeitsprobe?.pruefnummer;
    const b = k.buchung;
    const text = !b
      ? 'Als Nächstes wählst du den Termin für die Live-Prüfung.'
      : pruefungVorbei(b, jetzt)
        ? `Live-Prüfung war am ${tagMonat(b.starts_at)}.${k.quittung ? ` Der Bescheid kommt bis ${tagMonat(k.quittung.ergebnis_bis)}.` : ''}`
        : `Live-Prüfung am ${terminText(b.starts_at)} Uhr`;
    return (
      <HeldKachel
        icon={Flag}
        bereich="Arbeitsprobe abgegeben"
        titel={nummer ? `Eingegangen · Prüfnummer ${nummer}` : 'Eingegangen'}
        text={text}
        knopf={b ? zulassung : { text: 'Termin wählen', to: '/zulassung' }}
      />
    );
  }

  if (phase === 'abgelaufen') {
    const p = k.arbeitsprobe!;
    return (
      <HeldKachel
        icon={Flag}
        bereich="Deine Zulassung"
        titel="Die Frist ist abgelaufen"
        text={`Die Arbeitsprobe vom ${tagMonat(p.started_at)} wurde nicht abgegeben.${k.start_moeglich ? ' Du kannst eine neue starten.' : k.start_hinweis ? ` ${k.start_hinweis}` : ''}`}
        knopf={zulassung}
      />
    );
  }

  // Noch keine Arbeitsprobe: Stand der Eintrittskarte
  const { erfuellt, fehlt } = karteStand(k);
  if (k.vollstaendig) {
    return (
      <HeldKachel
        icon={Flag}
        bereich="Alle Module bestanden"
        titel="Du kannst die Arbeitsprobe starten"
        text={k.start_moeglich || !k.start_hinweis ? 'Eintrittskarte vollständig · 72 Stunden ab Start' : k.start_hinweis}
        knopf={zulassung}
      />
    );
  }
  return (
    <HeldKachel
      icon={Flag}
      bereich="Alle Module bestanden"
      titel="Als Nächstes kommt die Zulassung"
      text={`Eintrittskarte ${erfuellt} von 3 · ${fehltText(fehlt)}`}
      knopf={zulassung}
    />
  );
}
