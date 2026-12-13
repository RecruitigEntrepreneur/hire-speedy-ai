import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { AcademyLayout, Laden } from '../components/AcademyLayout';
import { QuestionHead, QuestionView, ResultMark, TYPE_LABEL, initialAnswer, isComplete, missingHint } from '../components/QuestionView';
import { Answer, StartedAttempt, TopicFeedback, answerTopic, locate, startAttempt, useCourseState } from '../lib/ausbildung';

// Abfrage nach jedem Thema: sofortige Rückmeldung mit Begründung (wie bisher). Neu: Hinweis auf das
// Wiederholen nach 2, 7 und 21 Tagen (Trigger academy__enqueue_reviews legt die Fragen an).

export default function AbfragePage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: state, isLoading } = useCourseState();
  const { module: m, lesson: ls } = locate(state, lessonId);

  const [attempt, setAttempt] = useState<StartedAttempt | null>(null);
  const [startError, setStartError] = useState('');
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer | undefined>();
  const [feedback, setFeedback] = useState<TopicFeedback | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const started = useRef(-1);

  useEffect(() => {
    if (!lessonId || started.current === round) return;
    started.current = round;
    setAttempt(null); setIndex(0); setFeedback(null); setResults([]); setStartError('');
    startAttempt('topic', lessonId)
      .then((a) => { setAttempt(a); setAnswer(initialAnswer(a.questions[0])); })
      .catch((e: Error) => setStartError(e.message));
  }, [lessonId, round]);

  if (isLoading) return <Laden />;
  if (!m || !ls) return <Navigate to="/dashboard" replace />;

  const q = attempt?.questions[index];
  const finished = !!feedback?.finished;

  const check = async () => {
    if (!attempt || !q) return;
    if (!isComplete(q, answer)) { setHint(missingHint(q)); return; }
    setBusy(true);
    try {
      const fb = await answerTopic(attempt.attempt_id, q.id, answer as Answer);
      setFeedback(fb);
      setResults((r) => [...r, fb.correct]);
      qc.invalidateQueries({ queryKey: ['academy', 'review'] });
      if (fb.finished) qc.invalidateQueries({ queryKey: ['academy', 'state'] });
    } catch (e) {
      setHint((e as Error).message);
    } finally { setBusy(false); }
  };

  const next = () => {
    if (!attempt) return;
    const n = index + 1;
    setIndex(n); setFeedback(null); setHint('');
    setAnswer(initialAnswer(attempt.questions[n]));
    window.scrollTo(0, 0);
  };

  const score = results.filter(Boolean).length;
  const showSummary = finished && index === (attempt?.total ?? 0) - 1;
  const nextLesson = m.lessons.find((l) => l.sort_order > ls.sort_order);

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <Link to={`/thema/${ls.id}`} className="ak-zurueck"><ArrowLeft className="h-4 w-4" /> Zurück zum Thema</Link>
        <p className="ak-dach mt-6">Abfrage · Thema {m.sort_order}.{ls.sort_order}</p>
        <h1 className="ak-h2 mt-2">{ls.title}</h1>

        {startError && <p className="ak-text mt-8">{startError}</p>}
        {!attempt && !startError && <div className="ak-balken mt-10 max-w-[240px]"><i style={{ ['--wert' as string]: 0.4 }} /></div>}

        {attempt && q && (
          <>
            <div className="ak-schritte mt-8" aria-label={`Frage ${index + 1} von ${attempt.total}`}>
              {attempt.questions.map((_, i) => (
                <span key={i} data-art={i < results.length ? (results[i] ? 'ok' : 'falsch') : i === index ? 'jetzt' : undefined} />
              ))}
            </div>
            <p className="ak-klein mt-3">Frage {index + 1} von {attempt.total} · {TYPE_LABEL[q.type]}</p>

            <div className="ak-karte mt-4 p-6">
              <QuestionHead q={q} />
              <div className="mt-5">
                <QuestionView
                  key={q.id}
                  question={q}
                  value={answer}
                  onChange={(a) => { setAnswer(a); setHint(''); }}
                  reveal={feedback ? { correct: feedback.correct, correct_answer: feedback.correct_answer } : null}
                />
              </div>

              {feedback && (
                <div className="ak-rueck" data-art={feedback.correct ? 'ok' : 'falsch'} role="status">
                  <ResultMark correct={feedback.correct} />
                  <p className="mt-2 mb-0"><b>Warum:</b> {feedback.explanation}</p>
                  <p className="ak-klein mt-2 mb-0">Diese Frage kommt in 2, 7 und 21 Tagen zum Wiederholen wieder.</p>
                </div>
              )}

              {hint && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{hint}</p>}

              <div className="mt-6 flex flex-wrap gap-2">
                {!feedback && <button onClick={check} disabled={busy} className="ak-knopf">{busy ? 'Wird geprüft …' : 'Antwort prüfen'}</button>}
                {feedback && !showSummary && <button onClick={next} className="ak-knopf">Nächste Frage <ArrowRight className="h-4 w-4" /></button>}
              </div>
            </div>

            {showSummary && feedback && (
              <div className="ak-rahmen mt-6 p-6" role="status">
                <p className="ak-h2 ak-zahl">{score} von {attempt.total} richtig</p>
                <p className="ak-text mt-2">
                  {feedback.passed
                    ? <span className="ak-stempel">Bestanden. Das Thema ist abgehakt.</span>
                    : 'Noch nicht bestanden, ab 80 % ist es geschafft. Lies die Begründungen und versuch es gleich noch einmal. Es kommen teils andere Fragen.'}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {feedback.passed ? (
                    <button
                      onClick={async () => { await qc.invalidateQueries({ queryKey: ['academy', 'state'] }); navigate(nextLesson ? `/thema/${nextLesson.id}` : `/modul/${m.id}`); }}
                      className="ak-knopf"
                    >
                      {nextLesson ? 'Weiter zum nächsten Thema' : 'Zum Modul-Test'} <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button onClick={() => setRound((r) => r + 1)} className="ak-knopf"><RotateCcw className="h-4 w-4" /> Noch einmal</button>
                  )}
                  <Link to={`/thema/${ls.id}`} className="ak-knopf-rand">Thema noch mal lesen</Link>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
