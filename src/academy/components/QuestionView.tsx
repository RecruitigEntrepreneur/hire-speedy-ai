import { ArrowDown, ArrowUp, Check, X } from 'lucide-react';
import type { Answer, MatchOptions, Option, PublicQuestion, QuestionType } from '../lib/ausbildung';

export const TYPE_LABEL: Record<QuestionType, string> = {
  single: 'Eine Antwort',
  multi: 'Mehrere Antworten richtig',
  order: 'Reihenfolge',
  match: 'Zuordnen',
};

/** Startwert je Fragetyp: Reihenfolge beginnt in der (gemischten) Anzeigereihenfolge. */
export function initialAnswer(q: PublicQuestion): Answer | undefined {
  if (q.type === 'order') return (q.options as Option[]).map((o) => o.id);
  if (q.type === 'multi') return [];
  if (q.type === 'match') return {};
  return undefined;
}

export function isComplete(q: PublicQuestion, a: Answer | undefined): boolean {
  if (a === undefined) return false;
  if (q.type === 'single') return typeof a === 'string' && a.length > 0;
  if (q.type === 'multi') return Array.isArray(a) && a.length > 0;
  if (q.type === 'order') return Array.isArray(a) && a.length === (q.options as Option[]).length;
  const left = (q.options as MatchOptions).left;
  return typeof a === 'object' && !Array.isArray(a) && left.every((l) => !!(a as Record<string, string>)[l.id]);
}

export function missingHint(q: PublicQuestion): string {
  if (q.type === 'multi') return 'Wähle mindestens eine Antwort.';
  if (q.type === 'match') return 'Ordne jedem Punkt links etwas zu.';
  return 'Wähle zuerst eine Antwort.';
}

interface Props {
  question: PublicQuestion;
  value: Answer | undefined;
  onChange: (a: Answer) => void;
  /** Nach der Auswertung: richtige Lösung zum Einfärben, Eingabe gesperrt. */
  reveal?: { correct: boolean; correct_answer: Answer } | null;
}

/** Fall und Frage im Matchunt-Stil (gleich für Abfrage, Wiederholen und Modul-Test). */
export function QuestionHead({ q }: { q: { case_text: string | null; prompt: string } }) {
  return (
    <>
      {q.case_text && <p className="ak-fall">{q.case_text}</p>}
      <p className="ak-h3 m-0">{q.prompt}</p>
    </>
  );
}

export function QuestionView({ question: q, value, onChange, reveal }: Props) {
  const locked = !!reveal;

  if (q.type === 'single' || q.type === 'multi') {
    const options = q.options as Option[];
    const selected = q.type === 'single' ? [value as string].filter(Boolean) : ((value as string[]) ?? []);
    const correctIds = reveal ? (Array.isArray(reveal.correct_answer) ? reveal.correct_answer as string[] : [reveal.correct_answer as string]) : [];
    const toggle = (id: string) => {
      if (locked) return;
      if (q.type === 'single') onChange(id);
      else onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    };
    return (
      <div role={q.type === 'single' ? 'radiogroup' : 'group'} className="grid gap-2">
        {options.map((o) => {
          const isSel = selected.includes(o.id);
          const isRight = correctIds.includes(o.id);
          const art = reveal ? (isRight ? 'richtig' : isSel ? 'falsch' : 'aus') : isSel ? 'gewaehlt' : undefined;
          return (
            <button
              key={o.id}
              type="button"
              role={q.type === 'single' ? 'radio' : 'checkbox'}
              aria-checked={isSel}
              disabled={locked}
              onClick={() => toggle(o.id)}
              className="ak-option"
              data-art={art}
            >
              <span className="ak-haken" data-form={q.type === 'single' ? 'rund' : 'eckig'} data-an={isSel}>
                {isSel && <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="flex-1">{o.text}</span>
              {reveal && isRight && <span className="ak-chip ak-chip-ok">richtig</span>}
              {reveal && isSel && !isRight && <span className="ak-chip ak-chip-fehler">deine Wahl</span>}
            </button>
          );
        })}
      </div>
    );
  }

  if (q.type === 'order') {
    const byId = new Map((q.options as Option[]).map((o) => [o.id, o]));
    const order = (value as string[]) ?? (q.options as Option[]).map((o) => o.id);
    const move = (i: number, d: -1 | 1) => {
      const j = i + d;
      if (locked || j < 0 || j >= order.length) return;
      const next = [...order];
      [next[i], next[j]] = [next[j], next[i]];
      onChange(next);
    };
    const correctOrder = reveal ? (reveal.correct_answer as string[]) : null;
    return (
      <div className="grid gap-2">
        <ol className="ak-liste grid gap-2">
          {order.map((id, i) => {
            const right = correctOrder ? correctOrder[i] === id : null;
            return (
              <li key={id} className="ak-option" data-art={right === null ? undefined : right ? 'richtig' : 'falsch'} style={{ cursor: 'default' }}>
                <span className="ak-nr" style={{ width: 28, height: 28 }}>{i + 1}</span>
                <span className="flex-1">{byId.get(id)?.text}</span>
                {!locked && (
                  <span className="flex gap-1">
                    <button type="button" aria-label="Nach oben" disabled={i === 0} onClick={() => move(i, -1)} className="ak-knopf-rand ak-klein-knopf" style={{ padding: '0 10px' }}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label="Nach unten" disabled={i === order.length - 1} onClick={() => move(i, 1)} className="ak-knopf-rand ak-klein-knopf" style={{ padding: '0 10px' }}><ArrowDown className="h-4 w-4" /></button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {correctOrder && !reveal?.correct && (
          <p className="ak-klein m-0"><b style={{ color: 'var(--ak-ok-tx)' }}>Richtige Reihenfolge: </b>{correctOrder.map((id, i) => `${i + 1}. ${byId.get(id)?.text}`).join(' · ')}</p>
        )}
      </div>
    );
  }

  // match
  const opts = q.options as MatchOptions;
  const map = (value as Record<string, string>) ?? {};
  const correctMap = reveal ? (reveal.correct_answer as Record<string, string>) : null;
  const rightText = new Map(opts.right.map((r) => [r.id, r.text]));
  return (
    <div className="grid gap-2">
      {opts.left.map((l) => {
        const chosen = map[l.id] ?? '';
        const right = correctMap ? correctMap[l.id] === chosen : null;
        return (
          <div key={l.id} className="ak-option grid gap-2" data-art={right === null ? undefined : right ? 'richtig' : 'falsch'} style={{ cursor: 'default', display: 'grid' }}>
            <span className="font-medium">{l.text}</span>
            <div>
              <select
                aria-label={`Zuordnung für: ${l.text}`}
                disabled={locked}
                value={chosen}
                title={rightText.get(chosen) ?? ''}
                onChange={(e) => onChange({ ...map, [l.id]: e.target.value })}
                className="ak-auswahl"
              >
                <option value="">Bitte wählen …</option>
                {opts.right.map((r) => <option key={r.id} value={r.id}>{r.text}</option>)}
              </select>
              {correctMap && right === false && <p className="ak-klein mt-1" style={{ color: 'var(--ak-ok-tx)' }}>Richtig: {rightText.get(correctMap[l.id])}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ResultMark({ correct }: { correct: boolean }) {
  return correct
    ? <span className="ak-chip ak-chip-ok"><Check className="h-3.5 w-3.5" /> richtig</span>
    : <span className="ak-chip ak-chip-fehler"><X className="h-3.5 w-3.5" /> falsch</span>;
}
