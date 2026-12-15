import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout } from '../../components/AcademyLayout';
import { db, unwrap } from '../../lib/gruppe';
import { FRAGEN, SEKUNDEN_JE_FRAGE, auswerten, type AntwortId } from './fragen';
import './selbsttest.css';

// W11 Selbsttest „Passt der Beruf zu dir?“. Vorbilder: Typeform und GOV.UK (eine Frage pro Bildschirm,
// leichte erste Frage, kein Konto), 16Personalities (Ergebnis sofort, ohne E-Mail-Zwang).
// Ergebnis nach festen Regeln (fragen.ts), keine KI, nie eine Zahl. Antworten bleiben im Browser;
// wer angemeldet ist, bekommt das Ergebnis zusätzlich ins Konto (academy_selbsttests).

const SPEICHER = 'ak-selbsttest-v1';

interface Stand {
  antworten: Record<string, AntwortId>;
  /** -1 = Vorspann, sonst die aktuelle Frage */
  index: number;
  fertig: boolean;
  /** Konto, in dem dieses Ergebnis schon gespeichert ist */
  gespeichertFuer?: string;
}
const LEER: Stand = { antworten: {}, index: -1, fertig: false };

function laden(): Stand {
  try {
    const s = JSON.parse(localStorage.getItem(SPEICHER) ?? 'null') as Partial<Stand> | null;
    if (!s || typeof s !== 'object' || typeof s.antworten !== 'object' || s.antworten === null) return LEER;
    const index = Number.isInteger(s.index) ? Math.min(Math.max(s.index as number, -1), FRAGEN.length - 1) : -1;
    const fertig = !!s.fertig && FRAGEN.every((f) => s.antworten?.[f.id]);
    return { antworten: s.antworten, index, fertig, gespeichertFuer: typeof s.gespeichertFuer === 'string' ? s.gespeichertFuer : undefined };
  } catch {
    return LEER;
  }
}
function merken(s: Stand) {
  try { localStorage.setItem(SPEICHER, JSON.stringify(s)); } catch { /* privates Fenster: dann nur für diesen Besuch */ }
}

function restText(index: number) {
  const sekunden = (FRAGEN.length - index) * SEKUNDEN_JE_FRAGE;
  return sekunden <= 60 ? 'noch etwa eine Minute' : `etwa ${Math.round(sekunden / 60)} Minuten übrig`;
}

export default function Seite() {
  const { user } = useAuth();
  const [stand, setStand] = useState<Stand>(laden);
  const [gewaehlt, setGewaehlt] = useState<AntwortId | null>(null);
  const [speicherFehler, setSpeicherFehler] = useState('');
  const fokusRef = useRef<HTMLElement | null>(null);
  const ersterLauf = useRef(true);
  const speichert = useRef(false);
  const weiterTimer = useRef<number>();

  useEffect(() => { merken(stand); }, [stand]);
  useEffect(() => () => window.clearTimeout(weiterTimer.current), []);

  // Nach jedem Wechsel den Fokus auf die neue Frage bzw. das Ergebnis (nicht beim ersten Laden).
  useEffect(() => {
    if (ersterLauf.current) { ersterLauf.current = false; return; }
    window.scrollTo(0, 0);
    fokusRef.current?.focus({ preventScroll: true });
  }, [stand.index, stand.fertig]);

  // Angemeldet: das Ergebnis einmal ins Konto speichern.
  useEffect(() => {
    if (!user || !stand.fertig || stand.gespeichertFuer === user.id || speichert.current) return;
    speichert.current = true;
    setSpeicherFehler('');
    const saetze = auswerten(stand.antworten).map((s) => s.satz);
    Promise.resolve(db.from('academy_selbsttests').insert({ user_id: user.id, antworten: stand.antworten, saetze }))
      .then((res) => { unwrap(res); setStand((s) => ({ ...s, gespeichertFuer: user.id })); })
      .catch(() => setSpeicherFehler('Das Ergebnis konnte nicht in deinem Konto gespeichert werden. In diesem Browser bleibt es erhalten.'))
      .finally(() => { speichert.current = false; });
  }, [user, stand.fertig, stand.gespeichertFuer, stand.antworten]);

  const starten = () => setStand({ ...LEER, index: 0 });
  const neu = () => { setSpeicherFehler(''); setStand(LEER); };

  const waehlen = (frageId: string, id: AntwortId) => {
    if (gewaehlt) return;
    setGewaehlt(id);
    const ruhig = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Die Wahl bleibt kurz sichtbar, dann kommt die nächste Frage.
    weiterTimer.current = window.setTimeout(() => {
      setGewaehlt(null);
      setStand((s) => {
        const antworten = { ...s.antworten, [frageId]: id };
        const letzte = s.index >= FRAGEN.length - 1;
        return { antworten, index: letzte ? s.index : s.index + 1, fertig: letzte };
      });
    }, ruhig ? 0 : 260);
  };
  const zurueck = () => { window.clearTimeout(weiterTimer.current); setGewaehlt(null); setStand((s) => ({ ...s, index: s.index - 1 })); };
  const weiter = () => setStand((s) => ({ ...s, index: Math.min(s.index + 1, FRAGEN.length - 1) }));

  const ergebnis = stand.fertig ? auswerten(stand.antworten) : null;
  const f = !stand.fertig && stand.index >= 0 ? FRAGEN[stand.index] : null;
  const aktuell = f ? gewaehlt ?? stand.antworten[f.id] : undefined;
  const alleBeantwortet = FRAGEN.every((x) => stand.antworten[x.id]);

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        {ergebnis ? (
          <>
            <p className="ak-dach">Selbsttest · Passt der Beruf zu dir?</p>
            <h1 className="ak-h1 mt-2" tabIndex={-1} ref={(el) => { fokusRef.current = el; }} style={{ outline: 'none' }}>Dein Ergebnis in drei Sätzen</h1>
            <ul className="ak-liste mt-8" aria-label="Dein Ergebnis">
              {ergebnis.map((s) => (
                <li key={s.dimension} className="st-satz">
                  <p className="ak-klein m-0">{s.titel}</p>
                  <p className="st-satz-text mt-1 mb-0">{s.satz}</p>
                </li>
              ))}
            </ul>
            <p className="ak-klein mt-4">Ohne Punktzahl. Das Ergebnis gehört dir und kostet nichts.</p>
            {user && stand.gespeichertFuer === user.id && <p className="ak-klein mt-1">In deinem Konto gespeichert.</p>}
            {speicherFehler && <p className="ak-klein mt-1" role="alert" style={{ color: 'var(--ak-fehler)' }}>{speicherFehler}</p>}

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? '/bewerbung' : '/auth?mode=signup&next=/bewerbung'} className="ak-knopf">Eignungscheck starten <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/dashboard" className="ak-knopf-rand">Erstes Thema ansehen</Link>
            </div>
            <p className="ak-klein mt-4">Der Eignungscheck: drei kleine Aufgaben und ein Gespräch von 15 Minuten. Am Ende entscheidet ein Mensch.</p>
            <button type="button" className="ak-link mt-8" onClick={neu}>Noch einmal machen</button>
          </>
        ) : f ? (
          <>
            <p className="ak-dach">Selbsttest · Passt der Beruf zu dir?</p>
            <div className="ak-balken mt-6" role="progressbar" aria-label="Fortschritt" aria-valuemin={0} aria-valuemax={FRAGEN.length} aria-valuenow={stand.index}>
              <i style={{ ['--wert' as string]: stand.index / FRAGEN.length }} />
            </div>
            <div className="st-kopf mt-3">
              <span className="ak-klein ak-zahl">Frage {stand.index + 1} von {FRAGEN.length}</span>
              <span className="ak-klein">{restText(stand.index)}</span>
            </div>

            <div key={f.id} className="st-frage ak-karte mt-5 p-6">
              <p id="st-szene" className="st-szene m-0" tabIndex={-1} ref={(el) => { fokusRef.current = el; }}>{f.szene}</p>
              <div role="radiogroup" aria-labelledby="st-szene" className="st-wahl mt-5 grid gap-2">
                {f.antworten.map((a) => {
                  const an = aktuell === a.id;
                  return (
                    <button key={a.id} type="button" role="radio" aria-checked={an} className="ak-option" data-art={an ? 'gewaehlt' : undefined} onClick={() => waehlen(f.id, a.id)}>
                      <span className="ak-haken" data-form="rund" data-an={an}>{an && <Check className="h-3.5 w-3.5" />}</span>
                      <span className="flex-1">{a.text}</span>
                    </button>
                  );
                })}
              </div>
              <p className="ak-klein mt-4 mb-0">Es gibt keine falsche Antwort.</p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button type="button" className="ak-zurueck st-leer" onClick={zurueck}><ArrowLeft className="h-4 w-4" /> Zurück</button>
              {stand.antworten[f.id] && !gewaehlt && stand.index < FRAGEN.length - 1 && (
                <button type="button" className="ak-link" onClick={weiter}>Weiter <ArrowRight className="h-4 w-4" /></button>
              )}
              {stand.antworten[f.id] && !gewaehlt && stand.index === FRAGEN.length - 1 && alleBeantwortet && (
                <button type="button" className="ak-link" onClick={() => setStand((s) => ({ ...s, fertig: true }))}>Zum Ergebnis <ArrowRight className="h-4 w-4" /></button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="ak-dach">Selbsttest</p>
            <h1 className="ak-h1 mt-2" tabIndex={-1} ref={(el) => { fokusRef.current = el; }} style={{ outline: 'none' }}>Passt der Beruf zu dir?</h1>
            <p className="ak-text ak-leise mt-4">Zwölf kurze Szenen aus dem Alltag eines Headhunters. Wähl jeweils, was am ehesten zu dir passt.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="ak-chip">etwa {Math.round((FRAGEN.length * SEKUNDEN_JE_FRAGE) / 60)} Minuten</span>
              <span className="ak-chip">ohne Konto</span>
              <span className="ak-chip">ohne Punktzahl</span>
            </div>
            <button type="button" className="ak-knopf mt-8" onClick={starten}>Selbsttest starten <ArrowRight className="h-4 w-4" /></button>
            <p className="ak-klein mt-6">
              Deine Antworten bleiben in diesem Browser.{' '}
              {user ? 'Das Ergebnis speichern wir zusätzlich in deinem Konto.' : 'Mit einem Konto speichern wir das Ergebnis für dich.'}
            </p>
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
