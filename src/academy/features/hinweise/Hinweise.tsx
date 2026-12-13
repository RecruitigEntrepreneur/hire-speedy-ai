import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, Info } from 'lucide-react';
import { useCourseState } from '../../lib/ausbildung';
import { hinweiseFuer, type HinweisFall } from './regeln';
import './hinweise.css';

// W20 · Hinweise zum Entwurf. Steht im Übungsmandat bei Stück 1, 4 und 6 neben dem Text.
// Feste Regeln, keine Bewertung: Die Hinweise zählen für nichts, werden nicht gespeichert und gehen an niemanden.

export interface HinweiseProps { stueck: number; inhalt: unknown; fall: HinweisFall }

export default function Hinweise({ stueck, inhalt, fall }: HinweiseProps) {
  const { data: state } = useCourseState();
  const liste = useMemo(() => hinweiseFuer(stueck, inhalt, fall), [stueck, inhalt, fall]);
  const lektion = (m: number, t: number) => state?.modules.find((x) => x.sort_order === m)?.lessons.find((l) => l.sort_order === t);

  // KI-ANSCHLUSS (später, nur Hinweis): Hier kann eine KI je Stück zwei bis drei Leitfragen ergänzen,
  // zum Beispiel „Woran erkennt der Kunde in Satz 2, dass du sein Briefing gelesen hast?“.
  // Regeln dafür: als „Leitfrage der KI“ gekennzeichnet, nie eine Bewertung oder Punktzahl, nie Teil
  // von Prüfung oder Freischaltung (EU AI Act, Anhang III Nr. 3). Der Text geht vorher ohne Namen an
  // die KI. Erst einbauen, wenn Anbieter und Auftragsverarbeitung geklärt sind (◆).

  return (
    <aside className="hinweise" aria-label="Hinweise zum Entwurf">
      <p className="hinweise-titel">Hinweise</p>
      {liste.length === 0 ? (
        <p className="ak-klein m-0">Sobald du schreibst, stehen hier Hinweise.</p>
      ) : (
        <ul className="hinweise-liste">
          {liste.map((h) => {
            const l = h.lektion ? lektion(h.lektion.modul, h.lektion.thema) : undefined;
            const chip = h.lektion ? `Thema ${h.lektion.modul}.${h.lektion.thema}` : null;
            return (
              <li key={h.id} className="hinweise-karte" data-art={h.art}>
                <span className="hinweise-zeichen" aria-hidden="true">{h.art === 'passt' ? <Check className="h-4 w-4" /> : <Info className="h-4 w-4" />}</span>
                <span className="min-w-0">
                  <span className="sr-only">{h.art === 'passt' ? 'Geprüft: ' : 'Hinweis: '}</span>
                  {h.text}
                  {chip && (l
                    ? <Link to={`/thema/${l.id}`} className="ak-chip hinweise-chip">{chip}</Link>
                    : <span className="ak-chip hinweise-chip">{chip}</span>)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="ak-klein hinweise-fuss">Hinweise, keine Bewertung. Sie zählen für nichts und gehen an niemanden.</p>
    </aside>
  );
}
