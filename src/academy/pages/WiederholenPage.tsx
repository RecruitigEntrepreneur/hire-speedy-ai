import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { AcademyLayout, Laden } from '../components/AcademyLayout';
import { QuestionHead, QuestionView, ResultMark, TYPE_LABEL, initialAnswer, isComplete, missingHint } from '../components/QuestionView';
import { Answer, ReviewFeedback, ReviewQuestion, answerReview, useReviewToday, wannWieder } from '../lib/ausbildung';

// Wiederholen (W3). Vorbilder: Zielbild Abschnitt 4 (Abruffragen nach 2, 7 und 21 Tagen), UX-Kniffe
// („Endlich statt endlos“: höchstens fünf Fragen, dann „Für heute erledigt“), Trailhead (Wiederholen
// ohne Folgen). Zählt für nichts: keine Wertung, keine Freischaltung, keine Serie.

export default function WiederholenPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useReviewToday(5);
  const [runde, setRunde] = useState<ReviewQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer | undefined>();
  const [feedback, setFeedback] = useState<ReviewFeedback | null>(null);
  const [richtig, setRichtig] = useState(0);
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);

  // Die Runde wird einmal festgehalten, damit sich die Liste beim Antworten nicht verschiebt.
  useEffect(() => {
    if (data && runde === null) {
      setRunde(data.questions);
      if (data.questions[0]) setAnswer(initialAnswer(data.questions[0]));
    }
  }, [data, runde]);

  if (isLoading || runde === null) return <Laden />;

  const q = runde[index];
  const fertig = runde.length === 0 || (index === runde.length - 1 && !!feedback);

  const pruefen = async () => {
    if (!q) return;
    if (!isComplete(q, answer)) { setHint(missingHint(q)); return; }
    setBusy(true);
    try {
      const fb = await answerReview(q.id, answer as Answer);
      setFeedback(fb);
      if (fb.correct) setRichtig((r) => r + 1);
    } catch (e) { setHint((e as Error).message); } finally { setBusy(false); }
  };

  const weiter = () => {
    const n = index + 1;
    setIndex(n); setFeedback(null); setHint('');
    setAnswer(initialAnswer(runde[n]));
    window.scrollTo(0, 0);
  };

  const abschliessen = () => qc.invalidateQueries({ queryKey: ['academy', 'review'] });

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Wiederholen</p>
        <h1 className="ak-h1 mt-2">Heute wiederholen</h1>
        <p className="ak-text ak-leise mt-4">Fragen aus Themen, die du schon kannst. Sie kommen nach 2, 7 und 21 Tagen wieder. Das zählt für keine Wertung und hilft beim Behalten.</p>

        {runde.length === 0 ? (
          <div className="ak-karte mt-10 p-6">
            <p className="ak-stempel"><Check className="h-5 w-5" /> Für heute erledigt.</p>
            <p className="ak-text mt-2">
              {data?.next_due_at
                ? `Die nächsten Fragen kommen ${wannWieder(data.next_due_at)}.`
                : 'Zwei Tage nach deiner ersten Abfrage kommen die Fragen zum ersten Mal wieder.'}
            </p>
            <Link to="/dashboard" className="ak-knopf-rand mt-5">Zum Lernweg</Link>
          </div>
        ) : (
          <>
            <div className="ak-schritte mt-10" aria-label={`Frage ${index + 1} von ${runde.length}`}>
              {runde.map((_, i) => <span key={i} data-art={i < index || (i === index && feedback) ? 'ok' : i === index ? 'jetzt' : undefined} />)}
            </div>
            <p className="ak-klein mt-3">
              Frage {index + 1} von {runde.length} · aus „{q.lesson_title}“ · {q.learned_days_ago === 0 ? 'heute gelernt' : `vor ${q.learned_days_ago} ${q.learned_days_ago === 1 ? 'Tag' : 'Tagen'} gelernt`} · {TYPE_LABEL[q.type]}
            </p>

            <div className="ak-karte mt-4 p-6">
              <QuestionHead q={q} />
              <div className="mt-5">
                <QuestionView key={q.id} question={q} value={answer} onChange={(a) => { setAnswer(a); setHint(''); }}
                  reveal={feedback ? { correct: feedback.correct, correct_answer: feedback.correct_answer } : null} />
              </div>
              {feedback && (
                <div className="ak-rueck" data-art={feedback.correct ? 'ok' : 'falsch'} role="status">
                  <ResultMark correct={feedback.correct} />
                  <p className="mt-2 mb-0"><b>Warum:</b> {feedback.explanation}</p>
                  <p className="ak-klein mt-2 mb-0">
                    {feedback.next_due_at ? `Diese Frage kommt ${wannWieder(feedback.next_due_at)} wieder.` : 'Diese Frage sitzt. Sie kommt nicht mehr.'}
                  </p>
                </div>
              )}
              {hint && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{hint}</p>}
              <div className="mt-6 flex flex-wrap gap-2">
                {!feedback && <button onClick={pruefen} disabled={busy} className="ak-knopf">{busy ? 'Wird geprüft …' : 'Antwort prüfen'}</button>}
                {feedback && !fertig && <button onClick={weiter} className="ak-knopf">Nächste Frage <ArrowRight className="h-4 w-4" /></button>}
              </div>
            </div>

            {fertig && (
              <div className="ak-rahmen mt-6 p-6" role="status">
                <p className="ak-stempel"><Check className="h-5 w-5" /> Für heute erledigt.</p>
                <p className="ak-text mt-2 ak-zahl">{richtig} von {runde.length} saßen sofort.{data && data.due_count > runde.length ? ` ${data.due_count - runde.length} weitere kommen morgen dran.` : ''}</p>
                <Link to="/dashboard" onClick={abschliessen} className="ak-knopf mt-5">Zum Lernweg</Link>
              </div>
            )}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
