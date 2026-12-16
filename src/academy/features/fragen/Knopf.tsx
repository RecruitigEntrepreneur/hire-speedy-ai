import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUp, MessageCircleQuestion, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { useCourseState, type Answer } from '../../lib/ausbildung';
import { QuestionHead, QuestionView, TYPE_LABEL, initialAnswer } from '../../components/QuestionView';
import { MODULTEST_AUS, frag, rueckmeldung, uebungHolen, type Absatz, type Antwort, type Uebung } from './daten';
import './fragen.css';

// W17 · Frag die Akademie. Knopf in der Kopfzeile, Seitenpanel rechts (am Handy volle Breite).
// Version 1 ohne Sprachmodell: Die Antwort sind Absätze aus den Lektionen, jeweils mit Quelle.
// Die Akademie bewertet hier nichts und schaltet nichts frei (AKADEMIE_UX_KNIFFE.md Erkenntnis 7).

interface Eintrag {
  id: number;
  frage: string;
  antwort?: Antwort;
  fehler?: string;
  ueben?: Uebung | 'laedt' | { fehler: string };
  wahl?: Answer;
  daumen?: boolean;
  feedbackId?: string;
}

// Der Verlauf bleibt erhalten, solange die Akademie offen ist (auch beim Seitenwechsel).
let gemerkterVerlauf: Eintrag[] = [];
let naechsteId = 1;

const BEISPIELE = ['Wann darf ich den Kundennamen nennen?', 'Wie lang ist eine Kündigungsfrist?', 'Was gehört in eine Marktkarte?'];

export default function FragenKnopf() {
  const [auf, setAuf] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const schliessen = useCallback(() => { setAuf(false); requestAnimationFrame(() => knopf.current?.focus()); }, []);
  const ziel = typeof document !== 'undefined' ? document.querySelector('.academy-shell') ?? document.body : null;

  return (
    <>
      <button
        ref={knopf}
        type="button"
        className="fragen-knopf"
        aria-label="Frag die Akademie"
        aria-haspopup="dialog"
        aria-expanded={auf}
        onClick={() => setAuf(true)}
      >
        <MessageCircleQuestion className="h-5 w-5" aria-hidden="true" />
        <span className="ak-nav-text">Frag die Akademie</span>
      </button>
      {auf && ziel && createPortal(<Panel onClose={schliessen} />, ziel)}
    </>
  );
}

function AbsatzText({ text }: { text: string }) {
  const zeilen = text.split('\n');
  const teile: ReactNode[] = [];
  let liste: string[] = [];
  const leeren = () => { if (liste.length) { teile.push(<ul key={`l${teile.length}`}>{liste.map((z, i) => <li key={i}>{z}</li>)}</ul>); liste = []; } };
  zeilen.forEach((z, i) => {
    if (z.startsWith('- ')) liste.push(z.slice(2));
    else { leeren(); teile.push(<p key={`p${i}`}>{z}</p>); }
  });
  leeren();
  return <div className="fragen-text">{teile}</div>;
}

function Quelle({ a }: { a: Absatz }) {
  return (
    <Link to={`/thema/${a.lesson_id}`} className="fragen-quelle">
      <span className="ak-chip">{a.nummer} {a.lektion}{a.art === 'vorlage' ? ' · Vorlage' : ''}{a.gesperrt ? ' · noch gesperrt' : ''}</span>
    </Link>
  );
}

function Panel({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const feld = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [verlauf, setVerlauf] = useState<Eintrag[]>(gemerkterVerlauf);
  const [eingabe, setEingabe] = useState('');
  const [laedt, setLaedt] = useState(false);
  const { data: kurs } = useCourseState();
  const [serverAus, setServerAus] = useState(false);
  const testOffen = serverAus || !!kurs?.modules.some((m) => m.open_test_attempt);

  useEffect(() => { gemerkterVerlauf = verlauf; }, [verlauf]);

  // Fokus ins Feld, Seite dahinter steht still, Escape schließt, Tab bleibt im Panel
  useEffect(() => {
    feld.current?.focus();
    const html = document.documentElement;
    const vorher = html.style.overflow;
    html.style.overflow = 'hidden';
    const taste = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const ziele = [...box.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((el) => el.offsetParent !== null);
      if (!ziele.length) return;
      const erstes = ziele[0];
      const letztes = ziele[ziele.length - 1];
      if (e.shiftKey && document.activeElement === erstes) { e.preventDefault(); letztes.focus(); }
      else if (!e.shiftKey && document.activeElement === letztes) { e.preventDefault(); erstes.focus(); }
    };
    document.addEventListener('keydown', taste);
    return () => { document.removeEventListener('keydown', taste); html.style.overflow = vorher; };
  }, [onClose]);

  const aendern = (id: number, teil: Partial<Eintrag>) => setVerlauf((v) => v.map((e) => (e.id === id ? { ...e, ...teil } : e)));

  const senden = async (text: string) => {
    const frage = text.trim();
    if (frage.length < 3 || laedt || testOffen) return;
    const id = naechsteId++;
    setVerlauf((v) => [...v, { id, frage }]);
    setEingabe('');
    setLaedt(true);
    requestAnimationFrame(() => log.current?.scrollTo({ top: log.current.scrollHeight }));
    try {
      const antwort = await frag(frage);
      aendern(id, { antwort });
    } catch (e) {
      const meldung = (e as Error).message;
      if (meldung === MODULTEST_AUS) setServerAus(true);
      aendern(id, { fehler: meldung });
    } finally {
      setLaedt(false);
    }
  };

  const ueben = async (e: Eintrag) => {
    // Geübt wird mit der ersten Quelle, deren Modul schon offen ist.
    const lesson = e.antwort?.absaetze.find((a) => !a.gesperrt)?.lesson_id;
    if (!lesson) return;
    aendern(e.id, { ueben: 'laedt' });
    try {
      const u = await uebungHolen(lesson, e.frage);
      aendern(e.id, { ueben: u, wahl: initialAnswer(u) });
    } catch (err) {
      const meldung = (err as Error).message;
      if (meldung === MODULTEST_AUS) setServerAus(true);
      aendern(e.id, { ueben: { fehler: meldung } });
    }
  };

  const daumen = async (e: Eintrag, hilfreich: boolean) => {
    const vorher = e.daumen;
    aendern(e.id, { daumen: hilfreich });
    try {
      const fid = await rueckmeldung(e.frage, e.antwort?.absaetze.map((a) => a.id) ?? [], hilfreich, e.feedbackId);
      aendern(e.id, { feedbackId: fid });
    } catch { aendern(e.id, { daumen: vorher }); }
  };

  return (
    <>
      <div className="fragen-schleier" onMouseDown={onClose} aria-hidden="true" />
      <div ref={box} className="fragen-panel" role="dialog" aria-modal="true" aria-labelledby="fragen-titel">
        <div className="fragen-kopf">
          <h2 id="fragen-titel" className="ak-h3">Frag die Akademie</h2>
          <button type="button" className="fragen-zu" onClick={onClose} aria-label="Schließen"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>

        <div ref={log} className="fragen-verlauf" role="log" aria-busy={laedt}>
          {verlauf.length === 0 && testOffen && (
            <p className="ak-text ak-leise m-0">Sobald du den Modultest abgeschlossen hast, ist die Hilfe wieder da.</p>
          )}
          {verlauf.length === 0 && !testOffen && (
            <div>
              <p className="ak-text m-0">Frag etwas zu den Themen. Du bekommst die passenden Stellen mit Quelle.</p>
              <p className="ak-klein mt-5">Zum Beispiel:</p>
              <div className="mt-2 grid gap-2">
                {BEISPIELE.map((b) => (
                  <button key={b} type="button" className="fragen-beispiel" onClick={() => senden(b)}>{b}</button>
                ))}
              </div>
            </div>
          )}

          {verlauf.map((e) => (
            <div key={e.id} className="fragen-eintrag">
              <p className="fragen-blase">{e.frage}</p>
              {!e.antwort && !e.fehler && <p className="ak-klein mt-3" aria-live="polite">Suche in den Themen …</p>}
              {e.fehler && <p className="fragen-fehler mt-3" role="alert">{e.fehler}</p>}
              {e.antwort && (
                <div className="mt-4">
                  {e.antwort.absaetze.length === 0 ? (
                    <p className="m-0">Dazu steht nichts in den Themen. Versuch es mit anderen Worten.</p>
                  ) : (
                    <>
                      {/* KI-Stelle: Kommt später antwort.ki = true mit einem Feld „antwort“, steht sie hier über
                          den Absätzen, gekennzeichnet „von KI formuliert“ und mit Quelle je Aussage. Die Absätze
                          darunter bleiben als Beleg sichtbar. */}
                      <p className="ak-klein m-0">Aus den Themen:</p>
                      <div className="mt-2 grid gap-3">
                        {e.antwort.absaetze.map((a) => (
                          <div key={a.id} className="fragen-absatz">
                            {a.abschnitt && <p className="fragen-abschnitt">{a.art === 'vorlage' && a.vorlage ? `${a.vorlage} · ` : ''}{a.abschnitt}</p>}
                            <AbsatzText text={a.text} />
                            <Quelle a={a} />
                          </div>
                        ))}
                      </div>
                      <div className="fragen-aktionen">
                        {!testOffen && e.antwort.absaetze.some((a) => !a.gesperrt) && (
                          <button type="button" className="ak-knopf-rand ak-klein-knopf" onClick={() => ueben(e)} disabled={e.ueben === 'laedt'}>
                            Hilf mir üben
                          </button>
                        )}
                        {!testOffen && e.antwort.absaetze.every((a) => a.gesperrt) && (
                          <span className="ak-klein">Üben geht, sobald das Modul offen ist.</span>
                        )}
                        <span className="flex-1" />
                        <button type="button" className="fragen-daumen" aria-pressed={e.daumen === true} aria-label="Hilfreich" onClick={() => daumen(e, true)}>
                          <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button type="button" className="fragen-daumen" aria-pressed={e.daumen === false} aria-label="Nicht hilfreich" onClick={() => daumen(e, false)}>
                          <ThumbsDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      {e.daumen !== undefined && <p className="ak-klein m-0 text-right" role="status">Danke, das hilft uns beim Verbessern.</p>}
                      {e.ueben && <UebenFeld e={e} onWahl={(wahl) => aendern(e.id, { wahl })} />}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="fragen-fuss">
          {testOffen ? (
            <p className="fragen-aus" role="status">{MODULTEST_AUS}</p>
          ) : (
            <form className="fragen-form" onSubmit={(ev) => { ev.preventDefault(); senden(eingabe); }}>
              <label htmlFor="fragen-feld" className="sr-only">Deine Frage</label>
              <textarea
                ref={feld}
                id="fragen-feld"
                className="ak-feld fragen-feld"
                rows={2}
                maxLength={500}
                value={eingabe}
                placeholder="Deine Frage"
                onChange={(ev) => setEingabe(ev.target.value)}
                onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); senden(eingabe); } }}
              />
              <button type="submit" className="ak-knopf fragen-senden" aria-label="Frage senden" disabled={eingabe.trim().length < 3 || laedt}>
                <ArrowUp className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>
          )}
          <p className="ak-klein mt-2 mb-0">Antwortet nur aus den 24 Themen. Bewertet nichts. Im Modultest aus.</p>
        </div>
      </div>
    </>
  );
}

function UebenFeld({ e, onWahl }: { e: Eintrag; onWahl: (a: Answer) => void }) {
  const u = e.ueben;
  if (u === 'laedt') return <p className="ak-klein mt-3">Suche eine passende Fallfrage …</p>;
  if (!u) return null;
  if ('fehler' in u) return <p className="fragen-fehler mt-3" role="alert">{u.fehler}</p>;
  return (
    <div className="fragen-ueben">
      <p className="ak-klein m-0">Übungsfrage aus „{u.lektion}“ · {TYPE_LABEL[u.type]}</p>
      <div className="mt-3"><QuestionHead q={u} /></div>
      <div className="mt-4"><QuestionView question={u} value={e.wahl} onChange={onWahl} /></div>
      <p className="ak-klein mt-4">Die Lösung gibt es hier nicht. Prüfen kannst du deine Antwort in der Abfrage des Themas.</p>
      <Link to={`/thema/${u.lesson_id}/abfrage`} className="ak-link mt-1" style={{ minHeight: 44 }}>
        Zur Abfrage <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
