import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Lock } from 'lucide-react';
import { AcademyLayout, Laden } from '../components/AcademyLayout';
import { formatDateTime, locate, useCourseState } from '../lib/ausbildung';

// Modulseite. Vorbilder: Webflow University (Inhaltsverzeichnis mit Dauer und Zustand je Lektion),
// HubSpot und Webflow (Prüfungsregeln vorab offen sagen).

export default function ModulPage() {
  const { moduleId } = useParams();
  const { data: state, isLoading } = useCourseState();
  const { module: m } = locate(state, undefined, moduleId);

  if (isLoading) return <Laden />;
  if (!m) return <Navigate to="/dashboard" replace />;

  const quizzesDone = m.lessons.filter((l) => l.quiz_done).length;
  const allQuizzes = quizzesDone === m.lessons.length;
  const waiting = !m.passed && m.retry_at && new Date(m.retry_at) > new Date() && !m.open_test_attempt ? m.retry_at : null;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-seite">
        <Link to="/dashboard" className="ak-zurueck"><ArrowLeft className="h-4 w-4" /> Lernweg</Link>
        <p className="ak-dach mt-6">Modul {m.sort_order} von {state?.modules_total}</p>
        <h1 className="ak-h1 mt-2">{m.title}</h1>
        {m.description && <p className="ak-text ak-leise mt-4">{m.description}</p>}

        {!m.unlocked ? (
          <div className="ak-karte mt-8 flex items-center gap-3 p-5">
            <Lock className="h-5 w-5" style={{ color: 'var(--ak-ls)' }} />
            <span>Dieses Modul öffnet sich, sobald du den Test des vorherigen Moduls bestanden hast.</span>
          </div>
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div>
              <p className="ak-klein m-0">Jedes Thema: lesen, dann eine Abfrage mit sofortiger Begründung. Bestanden ab 80 %, beliebig oft.</p>
              <ol className="ak-liste mt-3">
                {m.lessons.map((l) => (
                  <li key={l.id}>
                    <Link to={`/thema/${l.id}`} className="ak-zeile grid-cols-[32px_minmax(0,1fr)_auto]">
                      {l.quiz_done
                        ? <span className="ak-nr" data-art="fertig" aria-label="bestanden"><Check strokeWidth={2.5} /></span>
                        : <span className="ak-nr" data-art="offen">{l.sort_order}</span>}
                      <span className="min-w-0">
                        <span className="ak-zeile-titel">{m.sort_order}.{l.sort_order} {l.title}</span>
                        {l.learning_goal && <span className="ak-klein mt-1 block">{l.learning_goal}</span>}
                      </span>
                      <span className="grid justify-items-end gap-1">
                        <span className="ak-klein ak-zahl whitespace-nowrap">{l.duration_min ?? 8} Min · {l.quiz_total} Fragen</span>
                        {l.quiz_done
                          ? <span className="ak-chip ak-chip-ok ak-zahl">{l.quiz_best_score}/{l.quiz_total}</span>
                          : l.learned ? <span className="ak-chip ak-chip-ak">Abfrage offen</span> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>

            <aside className="ak-rahmen self-start p-6 lg:sticky lg:top-24">
              <h2 className="ak-h3">Modul-Test</h2>
              <ul className="ak-klein mt-3 grid gap-1.5 pl-4" style={{ listStyle: 'disc' }}>
                <li>{m.test_question_count} Fragen aus allen drei Themen</li>
                <li>bestanden ab {m.test_pass_pct} %, keine Minuspunkte</li>
                <li>keine Zeitgrenze, du kannst Fragen zum Prüfen markieren</li>
                <li>nach einem Fehlversuch {m.test_retry_minutes} Minuten Pause, dann neue Fragen</li>
              </ul>
              {m.passed && <p className="ak-stempel mt-4">Bestanden mit {m.best_score} von {m.best_total}</p>}
              {!m.passed && m.test_attempts > 0 && m.last_passed === false && (
                <p className="ak-klein mt-4">Bisher bestes Ergebnis: {m.best_score} von {m.best_total}.</p>
              )}
              <div className="mt-5">
                {!allQuizzes ? (
                  <p className="ak-klein m-0">Öffnet sich nach {m.lessons.length - quizzesDone === 1 ? 'der letzten Abfrage' : `noch ${m.lessons.length - quizzesDone} Abfragen`}.</p>
                ) : waiting ? (
                  <p className="m-0">Nächster Versuch ab <b>{formatDateTime(waiting)}</b></p>
                ) : (
                  <Link to={`/modul/${m.id}/test`} className="ak-knopf">
                    {m.open_test_attempt ? 'Test fortsetzen' : m.passed ? 'Nochmal üben' : m.test_attempts ? 'Neuer Versuch' : 'Test starten'} <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </aside>
          </div>
        )}
      </section>
    </AcademyLayout>
  );
}
