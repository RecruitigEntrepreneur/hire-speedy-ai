import { Phone } from 'lucide-react';
import { Kachel } from '../../components/Bento';
import { PUNKTE, TRAININGS, UEBERSICHT, type PunktKey, type Training } from './baum';
import { stand, useLetzteAuswertungen, useVersuche, type Auswertung } from './daten';

// W4 · Kachel in der Übersicht (W26): das nächste offene Training mit Stand (wie oft, was zuletzt fehlte).
// Kein Punktwert. „Offen“ heißt: im letzten Versuch blieb ein Pflichtpunkt offen, oder es gab noch keinen.

// Endete das Gespräch vorzeitig (aufgelegt), fehlt auch, was „nicht vorkam“, aber nötig gewesen wäre.
// Bei „Kein Kundenname“ und „Nicht überreden“ ist „kam nicht vor“ immer in Ordnung.
const NOETIG = new Set<PunktKey>(['name_zweck', 'interesse', 'termin']);

const OFFEN: Training[] = UEBERSICHT.filter((u) => u.offen && TRAININGS[u.key]).map((u) => TRAININGS[u.key]);

/** Titel des ersten nicht erfüllten Pflichtpunkts; null, wenn alles erfüllt war; undefined ohne Auswertung */
function fehlte(a: Auswertung | undefined): string | null | undefined {
  if (!a) return undefined;
  const status = (k: PunktKey) => (a.pflichtpunkte?.[k] as { status?: string } | undefined)?.status;
  if (!PUNKTE.some((p) => status(p.key))) return undefined;
  const nicht = PUNKTE.find((p) => status(p.key) === 'nicht');
  if (nicht) return nicht.titel;
  if (a.pflichtpunkte?._ende === 'fertig') return null;
  return PUNKTE.find((p) => status(p.key) === 'kam_nicht_vor' && NOETIG.has(p.key))?.titel ?? null;
}

export default function TrainingKachel() {
  const { data: versuche } = useVersuche();
  const { data: letzte } = useLetzteAuswertungen();
  if (!versuche || !letzte || !OFFEN.length) return null;

  const letzter = (tr: Training) => letzte.find((a) => a.training_key === tr.training && a.stufe === tr.stufe);
  const tr = OFFEN.find((t) => fehlte(letzter(t)) !== null) ?? OFFEN[OFFEN.length - 1];
  const s = stand(versuche, tr.training, tr.stufe);
  const f = fehlte(letzter(tr));
  const anzahl = `${s.anzahl} ${s.anzahl === 1 ? 'Versuch' : 'Versuche'}`;
  // ohne Auswertung (ältere Versuche) bleibt es bei „wie oft, wann zuletzt“
  const zeile = !s.anzahl ? 'Noch nicht geübt · etwa 5 Minuten'
    : f === undefined ? s.text
      : `${anzahl} · ${f ? `zuletzt fehlte: ${f}` : 'zuletzt alles erfüllt'}`;

  return (
    <Kachel icon={Phone} bereich="Trainingsraum" titel={`${tr.titel} · Stufe ${tr.stufe}`} aktion={s.anzahl ? 'Noch einmal' : 'Üben'} to={`/training/${tr.key}`}>
      <p className="bn-meta">{zeile}</p>
    </Kachel>
  );
}
