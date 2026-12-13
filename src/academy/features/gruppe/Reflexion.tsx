import { useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import { hilfreich, reflexionAntworten, type Reflexion } from './daten';

// Reflexion in Woche 1, 3 und 6 (Vorbild Maven: drei Reflexionen, die die Kohorte sieht).
// Die Antworten der anderen kommen erst nach der eigenen aus der Datenbank. „hilfreich“ ist freiwillig;
// die Reihenfolge bleibt die, in der die Antworten kamen, nie nach Reaktionen.

export function ReflexionBlock({ r, name, neuLaden, idPrefix }: {
  r: Reflexion;
  name: (id: string) => string;
  neuLaden: () => void;
  idPrefix: string;
}) {
  const [text, setText] = useState(r.meine?.text ?? '');
  const [aendern, setAendern] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const feld = `${idPrefix}-reflexion-${r.woche}`;
  const offen = !r.meine || aendern;

  const senden = async () => {
    if (!text.trim()) return;
    setBusy(true); setFehler('');
    try { await reflexionAntworten(r.woche, text); setAendern(false); neuLaden(); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  const reagieren = async (id: string) => {
    setFehler('');
    try { await hilfreich(id); neuLaden(); } catch (e) { setFehler((e as Error).message); }
  };

  return (
    <div>
      <p className="ak-dach m-0">Reflexion {r.nr} von 3 · Woche {r.woche}</p>
      <p className="ak-h3 mt-2">{r.frage}</p>

      {offen ? (
        <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); senden(); }}>
          <label htmlFor={feld} className="font-semibold">Deine Antwort</label>
          <textarea id={feld} className="ak-feld" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="ak-knopf-rand" disabled={busy || !text.trim()}>{busy ? 'Wird gespeichert …' : r.meine ? 'Speichern' : 'Antwort teilen'}</button>
            {r.meine && <button type="button" className="ak-link gr-link" onClick={() => { setText(r.meine?.text ?? ''); setAendern(false); }}>Abbrechen</button>}
          </div>
          {!r.meine && <p className="ak-klein m-0">Die Antworten der Gruppe siehst du nach deiner eigenen.</p>}
        </form>
      ) : (
        <div className="gr-eigene mt-4">
          <p className="ak-klein m-0">Deine Antwort</p>
          <p className="gr-absatz mt-1 mb-0">{r.meine?.text}</p>
          <button type="button" className="ak-link gr-link" onClick={() => setAendern(true)}>Ändern</button>
        </div>
      )}

      {r.antworten && (
        r.antworten.length === 0 ? (
          <p className="ak-klein mt-4 mb-0">Noch hat niemand sonst geantwortet.</p>
        ) : (
          <ul className="gr-antworten mt-4">
            {r.antworten.map((a) => (
              <li key={a.id}>
                <p className="gr-absatz m-0">{a.text}</p>
                <div className="gr-antwort-fuss">
                  <span className="ak-klein">{name(a.user_id)}</span>
                  <button
                    type="button"
                    className="gr-hilfreich"
                    aria-pressed={a.ich_hilfreich}
                    aria-label={`hilfreich${a.hilfreich ? `, ${a.hilfreich} ${a.hilfreich === 1 ? 'Reaktion' : 'Reaktionen'}` : ''}`}
                    onClick={() => reagieren(a.id)}
                  >
                    <ThumbsUp className="h-4 w-4" aria-hidden="true" /> hilfreich{a.hilfreich > 0 && <span className="ak-zahl"> · {a.hilfreich}</span>}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
      {fehler && <p className="gr-fehler mt-3 mb-0" role="alert">{fehler}</p>}
    </div>
  );
}
