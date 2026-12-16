import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { QuestionHead, QuestionView, ResultMark, TYPE_LABEL, initialAnswer, isComplete } from '../../components/QuestionView';
import type { Answer } from '../../lib/ausbildung';
import { AB, MeinAbschluss, WartungErgebnis, WartungVersuch, wartungAbschliessen, wartungAntworten, wartungStarten } from './daten';

// W25 Wartung: 15 Fallfragen, etwa 20 Minuten, beliebig oft. Gleiche Prüf-Technik wie die Modul-Tests:
// Antworten werden gespeichert, ausgewertet wird beim Abschließen, Lösung und Begründung kommen erst danach.
// Version 1 zieht die Fragen aus den Abfragen zu Recht und Dokumentation (Themen 8.1, 8.2, 3.3, 5.3).
// ◆ Eigene Fragen zu neuen Regeln (z. B. Entgelttransparenz) folgen.

export function Wartung({ m }: { m: MeinAbschluss }) {
  const qc = useQueryClient();
  const w = m.wartung!;
  const [versuch, setVersuch] = useState<WartungVersuch | null>(null);
  const [antwort, setAntwort] = useState<Record<string, Answer>>({});
  const [index, setIndex] = useState(0);
  const [fragen, setFragen] = useState(false);
  const [ergebnis, setErgebnis] = useState<WartungErgebnis | null>(null);
  const [zeigen, setZeigen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const beruehrt = useRef(new Set<string>());
  const kette = useRef<Promise<unknown>>(Promise.resolve());

  const los = async () => {
    setBusy(true); setFehler(''); setErgebnis(null); setZeigen(false);
    try {
      const v = await wartungStarten();
      const start: Record<string, Answer> = {};
      v.questions.forEach((q) => { const a = v.answers?.[q.id] ?? initialAnswer(q); if (a !== undefined) start[q.id] = a; });
      beruehrt.current = new Set(Object.keys(v.answers ?? {}));
      setVersuch(v); setAntwort(start); setIndex(0);
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  const qs = versuch?.questions ?? [];
  const q = qs[index];
  const beantwortet = (x: (typeof qs)[number]) => isComplete(x, antwort[x.id]) && (x.type !== 'order' || beruehrt.current.has(x.id));
  const anzahl = qs.filter(beantwortet).length;

  const sichern = (id: string) => {
    if (!versuch) return;
    const frage = qs.find((x) => x.id === id);
    const a = antwort[id];
    if (!frage || !isComplete(frage, a)) return;
    kette.current = kette.current.then(() => wartungAntworten(versuch.attempt_id, id, a)).catch((e: Error) => setFehler(e.message));
  };
  const gehe = (zu: number) => { if (q) sichern(q.id); setIndex(zu); setFehler(''); };

  const abschliessen = async () => {
    if (!versuch) return;
    setBusy(true); setFehler('');
    try {
      if (q) sichern(q.id);
      await kette.current;
      const r = await wartungAbschliessen(versuch.attempt_id);
      setErgebnis(r); setVersuch(null); setFragen(false);
      await qc.invalidateQueries({ queryKey: [...AB] });
      await qc.invalidateQueries({ queryKey: ['academy', 'nachweis'] });
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="ak-karte mt-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="ak-h3">Wartung {w.zyklus}</h2>
        {w.bestanden_at && <span className="ak-chip ak-chip-ok"><Check className="h-3.5 w-3.5" /> erledigt</span>}
      </div>
      <p className="mt-2 mb-0">15 Fallfragen zu neuen Regeln. Etwa 20 Minuten, beliebig oft.</p>
      <p className="ak-klein mt-1 mb-0">
        {w.bestanden_at
          ? `Für diesen Zyklus erledigt am ${new Date(w.bestanden_at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}.`
          : `Fällig ab ${new Date(m.nachweis!.wartung_faellig_ab).toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric' })}. Bestanden ab 80 % richtig.`}
        {w.letzter && !ergebnis ? ` Letzter Versuch: ${w.letzter.score} von ${w.letzter.total} richtig.` : ''}
      </p>

      {!versuch && !ergebnis && (
        <button type="button" className="ak-knopf mt-5" onClick={los} disabled={busy || !m.aktiv}>
          {busy ? 'Fragen werden gezogen …' : w.offen ? 'Wartung fortsetzen' : 'Wartung starten'}
        </button>
      )}

      {ergebnis && (
        <div className="ak-rahmen mt-5 p-5" role="status">
          <p className="ak-h3 ak-zahl m-0">{ergebnis.score} von {ergebnis.total} richtig</p>
          {ergebnis.passed
            ? <p className="ak-stempel mt-2 mb-0"><Check className="h-5 w-5" /> Wartung {w.zyklus} erledigt.</p>
            : <p className="mt-2 mb-0">Noch nicht. Ab {ergebnis.pass_pct} % ist es geschafft. Du kannst gleich noch einmal, mit neuen Fragen.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="ak-knopf-rand" onClick={() => setZeigen((x) => !x)}>{zeigen ? 'Fragen ausblenden' : 'Fragen mit Lösung ansehen'}</button>
            {!ergebnis.passed && <button type="button" className="ak-knopf" onClick={los} disabled={busy}>Noch einmal</button>}
          </div>
        </div>
      )}

      {ergebnis && zeigen && ergebnis.review.map((r, i) => (
        <div key={r.question_id} className="ak-rahmen mt-4 p-5">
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

      {versuch && q && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="ak-klein">Frage {index + 1} von {qs.length} · {TYPE_LABEL[q.type]}</span>
            <span className="ak-klein ak-zahl">{anzahl} beantwortet</span>
          </div>
          <div className="ak-balken mt-2"><i style={{ ['--wert' as string]: (index + 1) / Math.max(1, qs.length) }} /></div>
          <div className="ak-rahmen mt-4 p-5">
            <QuestionHead q={q} />
            <div className="mt-4">
              <QuestionView key={q.id} question={q} value={antwort[q.id]}
                onChange={(a) => { beruehrt.current.add(q.id); setAntwort((x) => ({ ...x, [q.id]: a })); }} />
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="ak-knopf-rand" onClick={() => gehe(index - 1)} disabled={index === 0}>Zurück</button>
              {index < qs.length - 1
                ? <button type="button" className="ak-knopf" onClick={() => gehe(index + 1)}>Weiter <ArrowRight className="h-4 w-4" /></button>
                : <button type="button" className="ak-knopf" onClick={() => { if (q) sichern(q.id); setFragen(true); }}><Check className="h-4 w-4" /> Abschließen</button>}
            </div>
          </div>
          {fragen && (
            <div className="ak-rahmen mt-4 p-5" role="alertdialog" aria-label="Wartung abschließen">
              <p className="m-0 font-semibold">Jetzt auswerten?</p>
              <p className="mt-1 mb-0">{anzahl} von {qs.length} beantwortet.{anzahl < qs.length ? ' Unbeantwortete Fragen zählen als falsch.' : ''}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="ak-knopf" onClick={abschliessen} disabled={busy}>{busy ? 'Wird ausgewertet …' : 'Auswerten'}</button>
                <button type="button" className="ak-knopf-rand" onClick={() => setFragen(false)}>Weiter prüfen</button>
              </div>
            </div>
          )}
        </div>
      )}
      {fehler && <p className="mt-3 mb-0" role="alert">{fehler}</p>}
    </div>
  );
}
