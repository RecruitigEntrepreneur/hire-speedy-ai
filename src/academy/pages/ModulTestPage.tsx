import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Flag } from 'lucide-react';
import { AcademyLayout, Laden } from '../components/AcademyLayout';
import { QuestionHead, QuestionView, ResultMark, TYPE_LABEL, initialAnswer, isComplete } from '../components/QuestionView';
import {
  Answer, AttemptResult, StartedAttempt, finishAttempt, formatDateTime, locate, saveTestAnswer, startAttempt, useCourseState,
} from '../lib/ausbildung';

// Modul-Test (W6). Vorbilder: Webflow (Prüfungsleitfaden vorab, „Flag for review“, Bericht je Bereich,
// ruhiger Stempel), HubSpot (Rückmeldung nach Lernzielen), Masterplan (Selbsterklärung vor dem Abschluss).
// Auswertung und Sperre bleiben serverseitig (academy_start_attempt, academy_finish_attempt).

export default function ModulTestPage() {
  const { moduleId } = useParams();
  const qc = useQueryClient();
  const { data: state, isLoading } = useCourseState();
  const { module: m } = locate(state, undefined, moduleId);

  const [los, setLos] = useState(false);
  const [allein, setAllein] = useState(false);
  const [attempt, setAttempt] = useState<StartedAttempt | null>(null);
  const [startError, setStartError] = useState('');
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [markiert, setMarkiert] = useState<Set<string>>(new Set());
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [showReview, setShowReview] = useState(false);
  const started = useRef(false);
  const touched = useRef(new Set<string>());
  const saving = useRef<Promise<void>>(Promise.resolve());
  const failed = useRef(new Set<string>());

  // Ein offener Versuch läuft ohne Vorspann weiter.
  const fortsetzen = !!m?.open_test_attempt;
  useEffect(() => {
    if (!moduleId || started.current || !(los || fortsetzen)) return;
    started.current = true;
    startAttempt('module', moduleId)
      .then((a) => {
        setAttempt(a);
        const init: Record<string, Answer> = {};
        a.questions.forEach((q) => {
          const start = a.answers?.[q.id] ?? initialAnswer(q);
          if (start !== undefined) init[q.id] = start;
        });
        setAnswers(init);
      })
      .catch((e: Error) => setStartError(e.message));
  }, [moduleId, los, fortsetzen]);

  if (isLoading) return <Laden />;
  if (!m) return <Navigate to="/dashboard" replace />;

  const offeneAbfragen = m.lessons.filter((l) => !l.quiz_done).length;
  const wartenBis = !m.passed && m.retry_at && new Date(m.retry_at) > new Date() && !m.open_test_attempt ? m.retry_at : null;
  const gesperrt = !fortsetzen && !result && (offeneAbfragen > 0 || !!wartenBis);

  const questions = attempt?.questions ?? [];
  const q = questions[index];
  const beantwortet = (x: (typeof questions)[number]) => isComplete(x, answers[x.id]) && (x.type !== 'order' || attempt?.answers?.[x.id] !== undefined || touched.current.has(x.id));
  const answeredCount = questions.filter(beantwortet).length;

  const persist = (qid: string) => {
    if (!attempt) return;
    const question = questions.find((x) => x.id === qid);
    const a = answers[qid];
    if (!question || !isComplete(question, a)) return;
    saving.current = saving.current
      .then(() => saveTestAnswer(attempt.attempt_id, qid, a))
      .then(
        () => { failed.current.delete(qid); },
        () => { failed.current.add(qid); setError('Eine Antwort konnte nicht gespeichert werden. Beim Abgeben versuchen wir es erneut.'); },
      );
  };

  const go = (to: number) => { setError(''); if (q) persist(q.id); setIndex(to); window.scrollTo(0, 0); };
  const umMarkieren = (id: string) => setMarkiert((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const submit = async () => {
    if (!attempt) return;
    setBusy(true); setError('');
    try {
      if (q) persist(q.id);
      await saving.current;
      for (const qid of [...failed.current]) { await saveTestAnswer(attempt.attempt_id, qid, answers[qid]); failed.current.delete(qid); }
      const res = await finishAttempt(attempt.attempt_id);
      setResult(res); setConfirming(false);
      qc.invalidateQueries({ queryKey: ['academy', 'state'] });
      window.scrollTo(0, 0);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const nextModule = result?.next_module_id ? state?.modules.find((x) => x.id === result.next_module_id) : undefined;
  const weakest = result?.by_lesson.filter((b) => b.wrong > 0).sort((a, b) => b.wrong - a.wrong)[0];

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <Link to={`/modul/${m.id}`} className="ak-zurueck"><ArrowLeft className="h-4 w-4" /> Modul {m.sort_order} · {m.title}</Link>
        <p className="ak-dach mt-6">Modul-Test {m.sort_order}</p>
        <h1 className="ak-h2 mt-2">{m.title}</h1>

        {gesperrt && (
          <div className="ak-karte mt-8 p-6">
            <p className="m-0 font-semibold">{offeneAbfragen > 0 ? 'Der Test ist noch zu' : 'Kurze Pause'}</p>
            <p className="mt-1 mb-0">
              {offeneAbfragen > 0
                ? `Er öffnet sich, wenn alle Abfragen dieses Moduls bestanden sind. Es fehlen noch ${offeneAbfragen}.`
                : `Der nächste Versuch mit neuen Fragen geht ab ${formatDateTime(wartenBis as string)}.`}
            </p>
            <Link to={`/modul/${m.id}`} className="ak-knopf-rand mt-5">Zum Modul</Link>
          </div>
        )}

        {/* Vorher: Regeln und Selbsterklärung */}
        {!gesperrt && !los && !fortsetzen && !result && (
          <div className="ak-karte mt-8 p-6">
            <h2 className="ak-h3">So läuft der Test</h2>
            <ul className="mt-3 grid gap-1.5 pl-5" style={{ listStyle: 'disc' }}>
              <li>{m.test_question_count} Fragen aus allen drei Themen dieses Moduls</li>
              <li>bestanden ab {m.test_pass_pct} %, falsche Antworten kosten nichts extra</li>
              <li>keine Zeitgrenze, du kannst zwischen den Fragen springen</li>
              <li>markiere unsichere Fragen und sieh sie vor dem Abgeben noch einmal an</li>
              <li>nach einem Fehlversuch {m.test_retry_minutes} Minuten Pause, dann neue Fragen</li>
            </ul>
            <label className="mt-5 flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={allein} onChange={(e) => setAllein(e.target.checked)} className="mt-1 h-5 w-5" style={{ accentColor: 'var(--ak-ak)' }} />
              <span>Ich bearbeite den Test allein und ohne fremde Hilfe.</span>
            </label>
            <button type="button" className="ak-knopf mt-5" disabled={!allein} onClick={() => setLos(true)}>Test starten <ArrowRight className="h-4 w-4" /></button>
          </div>
        )}

        {startError && <div className="ak-karte mt-8 p-5"><p className="m-0">{startError}</p></div>}
        {(los || fortsetzen) && !attempt && !startError && !result && <div className="ak-balken mt-10 max-w-[240px]"><i style={{ ['--wert' as string]: 0.4 }} /></div>}

        {/* Ergebnis */}
        {result && (
          <div className="mt-8 grid gap-6">
            <div className="ak-rahmen p-6" role="status">
              <p className="ak-h2 ak-zahl">{result.score} von {result.total} richtig</p>
              {result.passed
                ? <p className="ak-stempel mt-2"><Check className="h-5 w-5" /> Modul {m.sort_order} geschafft. {nextModule ? `Modul ${nextModule.sort_order} ist offen.` : 'Das war das letzte Modul.'}</p>
                : <p className="ak-text mt-2">Noch nicht bestanden. Ab {result.pass_pct} % ist es geschafft.</p>}
              {!result.passed && result.retry_at && <p className="mt-1 mb-0">Nächster Versuch mit neuen Fragen ab <b>{formatDateTime(result.retry_at)}</b></p>}
              <div className="mt-5 flex flex-wrap gap-2">
                {result.passed && nextModule && <Link to={`/modul/${nextModule.id}`} className="ak-knopf">Weiter zu Modul {nextModule.sort_order} <ArrowRight className="h-4 w-4" /></Link>}
                {result.passed && !nextModule && <Link to="/dashboard" className="ak-knopf">Zum Lernweg</Link>}
                {!result.passed && weakest && <Link to={`/thema/${weakest.lesson_id}`} className="ak-knopf">Thema {m.sort_order}.{weakest.sort_order} noch mal lesen</Link>}
                <button onClick={() => setShowReview((v) => !v)} className="ak-knopf-rand">{showReview ? 'Fragen ausblenden' : result.passed ? 'Fragen durchgehen' : 'Fehler durchgehen'}</button>
              </div>
            </div>

            <div className="ak-karte p-6">
              <h2 className="ak-h3">Ergebnis je Thema</h2>
              <ul className="ak-liste mt-2">
                {result.by_lesson.map((b) => (
                  <li key={b.lesson_id} className="ak-zeile grid-cols-[minmax(0,1fr)_auto]" style={{ padding: '12px 0' }}>
                    <span>{m.sort_order}.{b.sort_order} {b.title}</span>
                    <span className={`ak-chip ak-zahl ${b.wrong === 0 ? 'ak-chip-ok' : b.wrong / b.total > 0.2 ? 'ak-chip-fehler' : ''}`}>{b.total - b.wrong} / {b.total}</span>
                  </li>
                ))}
              </ul>
            </div>

            {showReview && result.review.filter((r) => (result.passed ? true : !r.correct)).map((r, i) => (
              <div key={r.question_id} className="ak-karte p-6">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="ak-klein">Frage {i + 1} · {TYPE_LABEL[r.type]}</span>
                  <ResultMark correct={r.correct} />
                </div>
                <QuestionHead q={r} />
                <div className="mt-4">
                  <QuestionView question={{ id: r.question_id, type: r.type, case_text: r.case_text, prompt: r.prompt, options: r.options }}
                    value={r.your_answer ?? undefined} onChange={() => undefined} reveal={{ correct: r.correct, correct_answer: r.correct_answer }} />
                </div>
                <p className="mt-4 mb-0"><b>Warum:</b> {r.explanation}</p>
              </div>
            ))}
          </div>
        )}

        {/* Test */}
        {attempt && q && !result && (
          <>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
              <span className="ak-klein">Frage {index + 1} von {questions.length} · {TYPE_LABEL[q.type]}</span>
              <span className="ak-klein ak-zahl">{answeredCount} beantwortet{markiert.size ? ` · ${markiert.size} markiert` : ''}</span>
            </div>
            <div className="mt-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(questions.length, 15)}, minmax(0, 1fr))` }}>
              {questions.map((x, i) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Zu Frage ${i + 1}${markiert.has(x.id) ? ', markiert' : ''}`}
                  aria-current={i === index ? 'step' : undefined}
                  className="ak-zahl"
                  style={{
                    height: 36, borderRadius: 8, font: 'inherit', fontSize: 13, cursor: 'pointer',
                    border: `1.5px solid ${i === index ? 'var(--ak-tx)' : markiert.has(x.id) ? 'var(--ak-ak)' : 'var(--ak-ln)'}`,
                    background: beantwortet(x) ? 'var(--ak-fl2)' : 'var(--ak-bg)', color: 'var(--ak-tx)',
                  }}
                >{i + 1}</button>
              ))}
            </div>

            <div className="ak-karte mt-5 p-6">
              <QuestionHead q={q} />
              <div className="mt-5">
                <QuestionView key={q.id} question={q} value={answers[q.id]}
                  onChange={(a) => { touched.current.add(q.id); setAnswers((prev) => ({ ...prev, [q.id]: a })); }} />
              </div>
              <button type="button" onClick={() => umMarkieren(q.id)} className="ak-link mt-4" aria-pressed={markiert.has(q.id)}>
                <Flag className="h-4 w-4" /> {markiert.has(q.id) ? 'Markierung entfernen' : 'Zum Prüfen markieren'}
              </button>
              {error && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{error}</p>}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                <button onClick={() => go(index - 1)} disabled={index === 0} className="ak-knopf-rand">Zurück</button>
                {index < questions.length - 1
                  ? <button onClick={() => go(index + 1)} className="ak-knopf">Weiter <ArrowRight className="h-4 w-4" /></button>
                  : <button onClick={() => setConfirming(true)} className="ak-knopf"><Check className="h-4 w-4" /> Test abgeben</button>}
              </div>
            </div>

            {confirming && (
              <div className="ak-rahmen mt-4 p-6" role="alertdialog" aria-label="Test abgeben">
                <p className="m-0 font-semibold">Test jetzt abgeben?</p>
                <p className="mt-1 mb-0">
                  {answeredCount} von {questions.length} Fragen beantwortet.
                  {answeredCount < questions.length && ' Unbeantwortete Fragen zählen als falsch.'}
                  {markiert.size > 0 && ` ${markiert.size} ${markiert.size === 1 ? 'Frage ist' : 'Fragen sind'} noch markiert.`}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={submit} disabled={busy} className="ak-knopf">{busy ? 'Wird ausgewertet …' : 'Endgültig abgeben'}</button>
                  {markiert.size > 0 && <button onClick={() => { setConfirming(false); go(questions.findIndex((x) => markiert.has(x.id))); }} className="ak-knopf-rand">Markierte ansehen</button>}
                  <button onClick={() => setConfirming(false)} className="ak-knopf-rand">Weiter prüfen</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
