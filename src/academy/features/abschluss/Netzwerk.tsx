import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { AB, MeinAbschluss, antworten, beitreten, fallPosten, verlassen } from './daten';

// W25 Netzwerk der Absolventen: Startrunde als Angebot, regionale Gruppen, Fälle ohne Namen.
// Nur mit aktivem Abschluss (Server prüft). Wer etwas geschrieben hat, zeigt die Seite nicht an.
// Keine Ranglisten, keine Zähler für Beiträge.

const datum = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });

function Antwort({ fall, setzen }: { fall: string; setzen: (m: MeinAbschluss) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const senden = async () => {
    setBusy(true); setFehler('');
    try { setzen(await antworten(fall, text)); setText(''); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="mt-3">
      <label className="sr-only" htmlFor={`antwort-${fall}`}>Deine Antwort</label>
      <textarea id={`antwort-${fall}`} className="ak-feld" rows={2} placeholder="Deine Antwort" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className="ak-knopf-rand mt-2" onClick={senden} disabled={busy || text.trim().length < 2}>Antworten</button>
      {fehler && <p className="mt-2 mb-0" role="alert">{fehler}</p>}
    </div>
  );
}

export function Netzwerk({ m }: { m: MeinAbschluss }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [titel, setTitel] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [fehler, setFehler] = useState('');
  const setzen = (neu: MeinAbschluss) => qc.setQueryData([...AB, user?.id], neu);

  const gruppe = async (id: string, ich: boolean) => {
    setBusy(id); setFehler('');
    try { setzen(ich ? await verlassen(id) : await beitreten(id)); } catch (e) { setFehler((e as Error).message); } finally { setBusy(null); }
  };
  const posten = async () => {
    setBusy('fall'); setFehler('');
    try { setzen(await fallPosten(titel, text)); setTitel(''); setText(''); } catch (e) { setFehler((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <>
      <h2 className="ak-h2 mt-12">Netzwerk der Absolventen</h2>
      <ul className="ak-liste mt-4">
        <li className="ak-zeile grid-cols-[minmax(0,1fr)_auto]">
          <span className="min-w-0">
            <span className="ak-zeile-titel block">Startrunde</span>
            <span className="ak-klein mt-1 block">jeden Mittwoch, 45 Minuten, Fälle besprechen · Link: [Link]</span>
          </span>
          <span className="ak-chip">Angebot, keine Pflicht</span>
        </li>
      </ul>

      <h3 className="ak-h3 mt-8">Regionale Gruppen</h3>
      <ul className="ak-liste mt-2">
        {(m.gruppen ?? []).map((g) => (
          <li key={g.id} className="ak-zeile grid-cols-[minmax(0,1fr)_auto]">
            <span className="min-w-0">
              <span className="ak-zeile-titel block">{g.name}</span>
              <span className="ak-klein mt-1 block">{g.ich ? 'Du bist dabei.' : 'Treffen und Fragen aus der Region'}</span>
            </span>
            <button type="button" className="ak-knopf-rand" onClick={() => gruppe(g.id, g.ich)} disabled={busy === g.id}>
              {g.ich ? 'Verlassen' : 'Beitreten'}
            </button>
          </li>
        ))}
      </ul>

      <h3 className="ak-h3 mt-8">Stell deinen Fall vor</h3>
      <p className="ak-klein mt-1 mb-0">Ohne Namen, die Gruppe antwortet. Schreib keine Namen von Personen oder Firmen.</p>
      <div className="ak-karte mt-3 p-5">
        <label className="block font-semibold" htmlFor="fall-titel">Worum geht es?</label>
        <input id="fall-titel" className="ak-feld mt-2" value={titel} maxLength={120} onChange={(e) => setTitel(e.target.value)} />
        <label className="mt-4 block font-semibold" htmlFor="fall-text">Dein Fall</label>
        <textarea id="fall-text" className="ak-feld mt-2" rows={4} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="ak-knopf mt-4" onClick={posten} disabled={busy === 'fall' || titel.trim().length < 3 || text.trim().length < 20}>
          {busy === 'fall' ? 'Wird gepostet …' : 'Fall posten'}
        </button>
      </div>
      {fehler && <p className="mt-3 mb-0" role="alert">{fehler}</p>}

      <ul className="ak-liste mt-6 grid gap-4">
        {(m.faelle ?? []).map((f) => (
          <li key={f.id} className="ak-rahmen p-5">
            <p className="ak-klein m-0">{datum(f.created_at)}{f.meins ? ' · dein Fall' : ''}</p>
            <p className="mt-1 mb-0 font-semibold">{f.titel}</p>
            <p className="ab-text mt-2 mb-0">{f.text}</p>
            {f.antworten.length > 0 && (
              <ul className="ak-liste mt-3">
                {f.antworten.map((a) => (
                  <li key={a.id} className="ab-antwort">
                    <p className="ak-klein m-0">{datum(a.created_at)}{a.meins ? ' · deine Antwort' : ''}</p>
                    <p className="ab-text mt-1 mb-0">{a.text}</p>
                  </li>
                ))}
              </ul>
            )}
            <Antwort fall={f.id} setzen={setzen} />
          </li>
        ))}
      </ul>
    </>
  );
}
