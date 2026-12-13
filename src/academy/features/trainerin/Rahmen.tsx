import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { useIstTrainerin } from '../../lib/gruppe';
import { featureAn } from '../index';
import { useGewaehlteGruppe, vorname, wocheText, type TrGruppe } from './daten';
import './trainerin.css';

// Kopf aller Seiten der Trainerin: „Lea · Gruppe · Woche 3 von 6“, Auswahl der Gruppe (wenn mehrere),
// darunter die Bereiche. Jeder Bereich erscheint nur, wenn seine Funktion an ist.

interface Bereich { key: string; text: string; pfad: string }
function bereiche(): Bereich[] {
  return [
    { key: 'uebersicht', text: 'Übersicht', pfad: '/trainerin' },
    ...(featureAn('uebungsmandat') ? [{ key: 'abgaben', text: 'Abgaben', pfad: '/trainerin/abgaben' }] : []),
    ...(featureAn('faehigkeiten') ? [{ key: 'faehigkeiten', text: 'Fähigkeiten', pfad: '/trainerin/faehigkeiten' }] : []),
    { key: 'nicht-aktiv', text: 'Nicht aktiv', pfad: '/trainerin/nicht-aktiv' },
    ...(featureAn('eignung') ? [{ key: 'bewerbungen', text: 'Bewerbungen', pfad: '/trainerin/bewerbungen' }] : []),
  ];
}

type Inhalt = (g: TrGruppe, mit: (pfad: string) => string) => ReactNode;

/**
 * Rahmen mit Kopf und Bereichen. `ohneGruppe` zeigt den Inhalt auch ohne eigene Gruppe
 * (Bewerbungen haben noch keine Gruppe); dann bekommt er `null`.
 */
export function TrainerinRahmen({ children, ohneGruppe }:
  { children: Inhalt; ohneGruppe?: undefined } | { children: (g: TrGruppe | null, mit: (pfad: string) => string) => ReactNode; ohneGruppe: true }) {
  const { isLoading, error, name, liste, gruppe, waehlen, mit } = useGewaehlteGruppe();
  const { pathname } = useLocation();
  const { data: istTrainerin, isLoading: rolleLaedt } = useIstTrainerin();
  if (isLoading || rolleLaedt) return <Laden />;

  if (!istTrainerin) {
    return (
      <AcademyLayout>
        <section className="ak-wrap ak-schmal ak-seite">
          <p className="ak-dach">Ansicht der Trainerin</p>
          <h1 className="ak-h1 mt-2">Nur für Trainerinnen</h1>
          <p className="ak-text ak-leise mt-4">Diese Seite sehen nur Trainerinnen einer Gruppe.</p>
          <Link to="/dashboard" className="ak-knopf-rand mt-8">Zum Lernweg</Link>
        </section>
      </AcademyLayout>
    );
  }

  if (error || !gruppe) {
    return (
      <AcademyLayout>
        <section className="ak-wrap ak-seite">
          <p className="ak-dach">Ansicht der Trainerin</p>
          {error ? (
            <p className="ak-text mt-4" role="alert">Die Ansicht konnte nicht geladen werden: {(error as Error).message}</p>
          ) : ohneGruppe ? (
            <div className="mt-6">{(children as (g: null, m: (p: string) => string) => ReactNode)(null, mit)}</div>
          ) : (
            <>
              <h1 className="ak-h1 mt-2">Noch keine Gruppe</h1>
              <p className="ak-text ak-leise mt-4">Sobald du Trainerin einer Gruppe bist, siehst du sie hier.</p>
              {featureAn('eignung') && <Link to="/trainerin/bewerbungen" className="ak-knopf-rand mt-8">Zu den Bewerbungen</Link>}
            </>
          )}
        </section>
      </AcademyLayout>
    );
  }

  const aktiv = (b: Bereich) => (b.key === 'uebersicht' ? pathname === '/trainerin' || pathname.startsWith('/trainerin/person/') : pathname === b.pfad);
  const kopf = [vorname(name) || null, gruppe.name, wocheText(gruppe)].filter(Boolean).join(' · ');

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-seite">
        <p className="ak-dach">Ansicht der Trainerin</p>
        {liste.length > 1 && (
          <label className="tr-gruppenwahl mt-4">
            <span className="ak-klein">Gruppe</span>
            <select className="ak-auswahl" value={gruppe.id} onChange={(e) => waehlen(e.target.value)}>
              {liste.map((g) => <option key={g.id} value={g.id}>{g.name} · {wocheText(g)}</option>)}
            </select>
          </label>
        )}
        <h1 className="ak-h2 ak-zahl mt-3 tr-kopf">{kopf}</h1>
        <nav className="tr-reiter mt-6" aria-label="Bereiche der Trainerin">
          {bereiche().map((b) => (
            <Link key={b.key} to={mit(b.pfad)} aria-current={aktiv(b) ? 'page' : undefined}>{b.text}</Link>
          ))}
        </nav>
        <div className="mt-8">{(children as Inhalt)(gruppe, mit)}</div>
      </section>
    </AcademyLayout>
  );
}

export function Meldung({ ok, fehler }: { ok?: string; fehler?: string }) {
  if (fehler) return <p className="tr-fehler mt-3 mb-0" role="alert">{fehler}</p>;
  if (ok) return <p className="ak-klein mt-3 mb-0" role="status">{ok}</p>;
  return null;
}
