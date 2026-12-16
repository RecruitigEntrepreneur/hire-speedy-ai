import { lazy, Suspense, useMemo, useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import type { MeineGruppe } from '../../lib/gruppe';
import { featureAn } from '../index';
import {
  STUECK_TITEL, fragenGesehen, fragenJetztGesehen, namen, postLoeschen, posten, tagMonat, useAbgabeInhalt, useAbgaben, zeitpunkt,
  type Abgabe, type Post, type Raum,
} from './daten';
import { ReflexionBlock } from './Reflexion';

// Kanäle als Reiter (Vorbild Maven: feste Kanäle, Ankündigungen auch per Mail).
// „neu“ bei Fragen merkt sich nur dieser Browser (kein Druck, keine Zähler in der Datenbank).

type Kanal = 'ankuendigung' | 'frage' | 'abgaben' | 'reflexionen';

// Ansicht eines Stücks aus dem Übungsmandat (W5), nur wenn dessen Ordner da ist.
type Ansicht = ComponentType<{ stueck: number; inhalt: Record<string, unknown> }>;
const ansichtLader = Object.values(import.meta.glob<{ StueckAnsicht: Ansicht }>('../uebungsmandat/Ansicht.tsx'))[0];
const StueckAnsicht = ansichtLader ? lazy(() => ansichtLader().then((m) => ({ default: m.StueckAnsicht }))) : null;

function Beitrag({ p, name, rolle, darfLoeschen, neuSeit, onLoeschen }: {
  p: Post; name: string; rolle?: string; darfLoeschen: boolean; neuSeit: number; onLoeschen: () => void;
}) {
  return (
    <div>
      <p className="ak-klein m-0">
        <span className="gr-autor">{name}</span>{rolle ? ` · ${rolle}` : ''} · {zeitpunkt(p.created_at)}
        {neuSeit > 0 && Date.parse(p.created_at) > neuSeit && <span className="ak-chip ak-chip-ak gr-neu">neu</span>}
      </p>
      <p className="gr-absatz mt-1 mb-0">{p.text}</p>
      {darfLoeschen && <button type="button" className="ak-link gr-link gr-leise" onClick={onLoeschen}>Löschen</button>}
    </div>
  );
}

function Antworten({ frage, antworten, name, rolleVon, ich, trainerin, neuSeit, neuLaden }: {
  frage: Post; antworten: Post[]; name: (id: string) => string; rolleVon: (id: string) => string | undefined;
  ich: string; trainerin: boolean; neuSeit: number; neuLaden: () => void;
}) {
  const [auf, setAuf] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const feld = `gr-antwort-${frage.id}`;
  const loeschen = async (id: string) => { try { await postLoeschen(id); neuLaden(); } catch (e) { setFehler((e as Error).message); } };
  const senden = async () => {
    setBusy(true); setFehler('');
    try { await posten('frage', text, frage.id); setText(''); setAuf(false); neuLaden(); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <li className="ak-rahmen p-5">
      <Beitrag p={frage} name={name(frage.autor_id)} rolle={rolleVon(frage.autor_id)} neuSeit={neuSeit}
        darfLoeschen={frage.autor_id === ich || trainerin} onLoeschen={() => loeschen(frage.id)} />
      {antworten.length > 0 && (
        <ul className="gr-faden mt-3">
          {antworten.map((a) => (
            <li key={a.id}>
              <Beitrag p={a} name={name(a.autor_id)} rolle={rolleVon(a.autor_id)} neuSeit={neuSeit}
                darfLoeschen={a.autor_id === ich || trainerin} onLoeschen={() => loeschen(a.id)} />
            </li>
          ))}
        </ul>
      )}
      {auf ? (
        <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) senden(); }}>
          <label htmlFor={feld} className="ak-klein">Deine Antwort</label>
          <textarea id={feld} className="ak-feld" rows={2} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="ak-knopf-rand" disabled={busy || !text.trim()}>{busy ? 'Wird gesendet …' : 'Antwort senden'}</button>
            <button type="button" className="ak-link gr-link" onClick={() => setAuf(false)}>Abbrechen</button>
          </div>
        </form>
      ) : (
        <button type="button" className="ak-link gr-link" onClick={() => setAuf(true)}>Antworten</button>
      )}
      {fehler && <p className="gr-fehler mt-2 mb-0" role="alert">{fehler}</p>}
    </li>
  );
}

function AbgabeZeile({ a, name, ich, partner }: { a: Abgabe; name: string; ich: string; partner: string | null }) {
  const [auf, setAuf] = useState(false);
  const { data: inhalt, isLoading } = useAbgabeInhalt(auf ? a.id : null);
  const mandatAn = featureAn('uebungsmandat');
  const titel = STUECK_TITEL[a.stueck] ?? `Stück ${a.stueck}`;
  return (
    <li>
      <div className="ak-zeile gr-abgabe">
        <span className="min-w-0">
          <span className="ak-zeile-titel">{a.user_id === ich ? 'Du' : name} · {titel}</span>
          <span className="ak-klein mt-1 block">
            {a.eingereicht_at ? `eingereicht am ${tagMonat(a.eingereicht_at)}` : 'eingereicht'}{a.version > 1 ? ` · Fassung ${a.version}` : ''}
          </span>
        </span>
        <span className="gr-abgabe-links">
          {a.user_id === ich ? (
            mandatAn && <Link to={`/uebungsmandat/${a.stueck}`} className="ak-link gr-link">Öffnen</Link>
          ) : (
            <>
              {a.user_id === partner && featureAn('lernpartner') && <Link to="/feedback" className="ak-link gr-link">Feedback geben</Link>}
              {mandatAn && StueckAnsicht && (
                <button type="button" className="ak-link gr-link" aria-expanded={auf} onClick={() => setAuf((x) => !x)}>{auf ? 'Schließen' : 'Ansehen'}</button>
              )}
            </>
          )}
        </span>
      </div>
      {auf && StueckAnsicht && (
        <div className="ak-karte gr-stueck p-5">
          {isLoading || !inhalt ? <p className="ak-klein m-0">Wird geladen …</p> : (
            <Suspense fallback={<p className="ak-klein m-0">Wird geladen …</p>}><StueckAnsicht stueck={a.stueck} inhalt={inhalt} /></Suspense>
          )}
        </div>
      )}
    </li>
  );
}

export function Kanaele({ raum, mg, neuLaden }: { raum: Raum; mg: MeineGruppe; neuLaden: () => void }) {
  const { user } = useAuth();
  const ich = user?.id ?? '';
  const [reiter, setReiter] = useState<Kanal>('ankuendigung');
  const [gesehen, setGesehen] = useState(() => fragenGesehen(raum.gruppe_id));
  const [neuSeit, setNeuSeit] = useState(0);
  const [frage, setFrage] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const name = namen(mg.mitglieder);
  const rolleVon = (id: string) => {
    const r = mg.mitglieder.find((m) => m.user_id === id)?.rolle;
    return r === 'trainerin' ? 'Trainerin' : r === 'mentor' ? 'Mentor' : undefined;
  };
  const teilnehmende = useMemo(() => mg.mitglieder.filter((m) => m.rolle === 'teilnehmer').map((m) => m.user_id), [mg.mitglieder]);
  const abgaben = useAbgaben(reiter === 'abgaben' ? raum.gruppe_id : undefined, teilnehmende);

  const ankuendigungen = raum.posts.filter((p) => p.kanal === 'ankuendigung' && !p.parent_id).reverse();
  const fragen = raum.posts.filter((p) => p.kanal === 'frage' && !p.parent_id).reverse();
  const antwortenZu = (id: string) => raum.posts.filter((p) => p.parent_id === id);
  const neu = raum.posts.filter((p) => p.kanal === 'frage' && p.autor_id !== ich && Date.parse(p.created_at) > gesehen).length;
  const reflexionen = raum.reflexionen.filter((r) => r.faellig).reverse();

  const waehlen = (k: Kanal) => {
    setReiter(k);
    if (k === 'frage') { setNeuSeit(gesehen); fragenJetztGesehen(raum.gruppe_id); setGesehen(Date.now()); }
  };
  const frageStellen = async () => {
    setBusy(true); setFehler('');
    try { await posten('frage', frage); setFrage(''); neuLaden(); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  const loeschen = async (id: string) => { try { await postLoeschen(id); neuLaden(); } catch (e) { setFehler((e as Error).message); } };

  const reiterListe: [Kanal, string][] = [['ankuendigung', 'Ankündigungen'], ['frage', 'Fragen'], ['abgaben', 'Abgaben'], ['reflexionen', 'Reflexionen']];

  return (
    <section className="gr-kanaele" aria-labelledby="gr-kanaele">
      <h2 id="gr-kanaele" className="ak-h3">Kanäle</h2>
      <div className="ak-reiter mt-3" role="tablist" aria-label="Kanäle der Gruppe">
        {reiterListe.map(([k, text]) => (
          <button key={k} type="button" role="tab" id={`gr-tab-${k}`} aria-controls={`gr-panel-${k}`} aria-selected={reiter === k} onClick={() => waehlen(k)}>
            {text}{k === 'frage' && neu > 0 && <span className="ak-chip ak-chip-ak gr-neu" aria-label={`${neu} neu`}>{neu}<span className="gr-neu-wort" aria-hidden="true">&nbsp;neu</span></span>}
          </button>
        ))}
      </div>

      <div className="mt-5" role="tabpanel" id={`gr-panel-${reiter}`} aria-labelledby={`gr-tab-${reiter}`}>
        {reiter === 'ankuendigung' && (
          <>
            {/* ⚠ erst nach Produkt-Fix: Versand der Ankündigungen per Mail ist noch nicht gebaut. */}
            <p className="ak-klein m-0">Schreibt nur die Trainerin.</p>
            {ankuendigungen.length === 0 ? <p className="ak-text ak-leise mt-4 mb-0">Noch keine Ankündigung.</p> : (
              <ul className="ak-liste mt-4 grid gap-3">
                {ankuendigungen.map((p) => (
                  <li key={p.id} className="ak-rahmen p-5">
                    <Beitrag p={p} name={name(p.autor_id)} rolle={rolleVon(p.autor_id)} neuSeit={0}
                      darfLoeschen={raum.trainerin} onLoeschen={() => loeschen(p.id)} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {reiter === 'frage' && (
          <>
            <form className="ak-karte grid gap-3 p-5" onSubmit={(e) => { e.preventDefault(); if (frage.trim()) frageStellen(); }}>
              <label htmlFor="gr-frage" className="font-semibold">Deine Frage an die Gruppe</label>
              <textarea id="gr-frage" className="ak-feld" rows={2} maxLength={4000} value={frage} onChange={(e) => setFrage(e.target.value)} />
              <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || !frage.trim()}>{busy ? 'Wird gesendet …' : 'Frage stellen'}</button>
            </form>
            {fragen.length === 0 ? <p className="ak-text ak-leise mt-4 mb-0">Noch keine Fragen. Stell die erste.</p> : (
              <ul className="ak-liste mt-4 grid gap-3">
                {fragen.map((f) => (
                  <Antworten key={f.id} frage={f} antworten={antwortenZu(f.id)} name={name} rolleVon={rolleVon}
                    ich={ich} trainerin={raum.trainerin} neuSeit={neuSeit} neuLaden={neuLaden} />
                ))}
              </ul>
            )}
          </>
        )}

        {reiter === 'abgaben' && (
          <>
            <p className="ak-klein m-0">Stücke aus dem Übungsmandat, die für die Gruppe eingereicht sind.</p>
            {abgaben.isLoading ? <p className="ak-klein mt-4 mb-0">Wird geladen …</p>
              : abgaben.error ? <p className="ak-text ak-leise mt-4 mb-0">Die Abgaben sind gerade nicht verfügbar.</p>
                : !abgaben.data?.length ? <p className="ak-text ak-leise mt-4 mb-0">Noch hat niemand ein Stück für die Gruppe eingereicht.</p>
                  : (
                    <ul className="ak-liste mt-2">
                      {abgaben.data.map((a) => <AbgabeZeile key={a.id} a={a} name={name(a.user_id)} ich={ich} partner={mg.partner?.user_id ?? null} />)}
                    </ul>
                  )}
          </>
        )}

        {reiter === 'reflexionen' && (
          reflexionen.length === 0 ? (
            <p className="ak-text ak-leise m-0">Die erste Reflexion kommt in Woche 1.</p>
          ) : (
            <div className="grid gap-4">
              {reflexionen.map((r) => (
                <div key={r.woche} className="ak-rahmen p-5"><ReflexionBlock r={r} name={name} neuLaden={neuLaden} idPrefix="kanal" /></div>
              ))}
            </div>
          )
        )}
        {fehler && <p className="gr-fehler mt-3 mb-0" role="alert">{fehler}</p>}
      </div>
    </section>
  );
}
