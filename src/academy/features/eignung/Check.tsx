// Eignungscheck als klickbares Gespräch (Marko, 16.12.2026: „easy klickbar … wie der Chat mit dem Kandidaten“ im Hero).
// Vorbilder aus der Recherche vom 16.12.2026: McKinsey Solve (Ansage „keine Vorbereitung“, Probe-Zug ohne Wertung),
// Duolingo English Test (der nächste Zug hängt von der Antwort ab), Hack Reactor (zweiter Anlauf mit Rückmeldung),
// Arctic Shores (jeder bekommt sofort einen Rückblick).
// Das Gespräch ist der feste Baum „Erstanruf, Stufe 1“ aus dem Trainingsraum (training/baum.ts); keine KI.
// Die Seite zeigt der Person keine Punkte und kein „richtig/falsch“. Der Tipp nennt einen Pflichtpunkt aus dem Baum.
// Über die Zulassung entscheidet ein Mensch (EU AI Act Anh. III Nr. 3).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check as Haken, Phone } from 'lucide-react';
import { BlattLaden, FunnelBlatt } from '../../components/FunnelBlatt';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { PUNKTE, TRAININGS, type PunktKey, type Wahl } from '../training/baum';
import {
  Angaben, CheckStand, FACHBEREICHE, STUNDEN, Status, einreichenCheck, entwurfSpeichern, leereAngaben, leereAufgaben, leererCheck,
  useBewerbung,
} from './daten';
import { OFFEN, SPERRE } from '../../lib/funnel';
import './eignung.css';

const BAUM = TRAININGS['erstanruf-1'];
const TIPP_MS = 800;
const ruhig = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const uhr = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** Gesprächszeit je Zug wie im Hero: etwa 15 Zeichen je Sekunde für beide Sätze. */
const dauer = (w: Wahl) => Math.ceil(w.text.length / 15) + Math.ceil(w.antwort.length / 15) + 1;

interface Schritt { zug: string; wahl: Wahl; index: number }
/** Den gespeicherten Weg durch den Baum nachgehen. `naechster` = offener Zug, null = Gespräch zu Ende. */
export function wegLesen(weg: CheckStand['weg']): { schritte: Schritt[]; naechster: string | null } {
  const schritte: Schritt[] = [];
  let zug: string | null = BAUM.erster;
  for (const z of weg) {
    if (!zug || z.zug !== zug) break;
    const wahl = BAUM.zuege[zug]?.[z.wahl];
    if (!wahl) break;
    schritte.push({ zug, wahl, index: z.wahl });
    zug = wahl.weiter;
  }
  return { schritte, naechster: zug };
}
/** Der Tipp: der erste Zug, bei dem ein Pflichtpunkt verfehlt wurde. Text aus dem Baum („Darauf achten wir“). */
export function tippFinden(schritte: Schritt[]): { zug: string; titel: string; grund: string } | null {
  for (const s of schritte) {
    for (const [key, w] of Object.entries(s.wahl.wirkung ?? {})) {
      if (w && !w.ok) return { zug: s.zug, titel: PUNKTE.find((p) => p.key === (key as PunktKey))?.titel ?? '', grund: w.grund };
    }
  }
  return null;
}

type Phase = 'start' | 'probe' | 'zu_dir' | 'anruf' | 'tipp' | 'satz' | 'rueckblick';
const STRICHE: Phase[] = ['zu_dir', 'anruf', 'tipp', 'rueckblick'];

export function CheckSeite() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: bewerbung, isLoading, error } = useBewerbung();
  const [angaben, setAngaben] = useState<Angaben | null>(null);
  const [check, setCheck] = useState<CheckStand>(leererCheck());
  const [status, setStatus] = useState<Status>('entwurf');
  const [los, setLos] = useState(false);
  const [tippt, setTippt] = useState(false);
  const [nochmal, setNochmal] = useState(false);
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState('');
  const hatZeile = useRef(false);
  const kette = useRef<Promise<void>>(Promise.resolve());
  const unten = useRef<HTMLDivElement>(null);
  const timer = useRef<number>();

  useEffect(() => {
    if (isLoading || error || angaben) return;
    setAngaben(bewerbung?.angaben ?? leereAngaben());
    setCheck(bewerbung?.aufgaben.check ?? leererCheck());
    setStatus(bewerbung?.status ?? 'entwurf');
    hatZeile.current = !!bewerbung;
  }, [isLoading, error, bewerbung, angaben]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const name = useMemo(() => {
    const n = user?.user_metadata?.full_name;
    return typeof n === 'string' && n.trim() ? n.trim() : 'Anna Weber';
  }, [user]);
  const mitName = (t: string) => t.replace(/\{name\}/g, name);

  /** Nach jedem Zug speichern, nacheinander. */
  const sichern = (a: Angaben, c: CheckStand) => {
    if (!user) return kette.current;
    kette.current = kette.current.then(async () => {
      try {
        await entwurfSpeichern(user.id, !hatZeile.current, a, { ...(bewerbung?.aufgaben ?? leereAufgaben()), check: c });
        hatZeile.current = true; setFehler('');
      } catch { setFehler('Gerade nicht gespeichert. Mach ruhig weiter, wir versuchen es beim nächsten Schritt noch einmal.'); }
    });
    return kette.current;
  };
  const setzen = (a: Angaben, c: CheckStand) => { setAngaben(a); setCheck(c); void sichern(a, c); };

  const { schritte, naechster } = useMemo(() => wegLesen(check.weg), [check.weg]);
  const tipp = useMemo(() => tippFinden(schritte), [schritte]);
  const zeit = 4 + schritte.reduce((s, x) => s + dauer(x.wahl), 0);

  const phase: Phase = !angaben ? 'start'
    : status !== 'entwurf' ? 'rueckblick'
      : !check.probe ? (los ? 'probe' : 'start')
        : !angaben.fachbereich || !angaben.stunden ? 'zu_dir'
          : naechster || tippt || check.tippZug === null ? 'anruf'
            : (check.tippZug !== '' && check.wieder === null) || nochmal ? 'tipp'
              : 'satz';

  useEffect(() => { unten.current?.scrollIntoView({ block: 'nearest', behavior: ruhig() ? 'auto' : 'smooth' }); }, [check.weg.length, tippt, phase, check.wieder]);

  if (isLoading || !angaben) return <BlattLaden />;
  if (error) return <AcademyLayout><section className="ak-wrap ak-schmal ak-seite"><p role="alert">Der Check lässt sich gerade nicht laden. Lade die Seite bitte neu.</p></section></AcademyLayout>;

  const brandtTippt = (dann?: () => void) => {
    if (ruhig()) { dann?.(); return; }
    setTippt(true);
    timer.current = window.setTimeout(() => { setTippt(false); dann?.(); }, TIPP_MS);
  };
  const waehlen = (i: number) => {
    if (!naechster || tippt) return;
    setzen(angaben, { ...check, weg: [...check.weg, { zug: naechster, wahl: i }] });
    brandtTippt();
  };
  const tippZeigen = () => setzen(angaben, { ...check, tippZug: tipp?.zug ?? '' });
  const wiederWaehlen = (i: number) => { setNochmal(true); setzen(angaben, { ...check, wieder: i }); brandtTippt(); };

  // Marko, 16.12.2026: nichts eintragen, nur wählen. Die eigene Nachricht ist gestrichen.
  const absenden = async (c: CheckStand = check) => {
    setSendet(true); setFehler('');
    try {
      setCheck(c);
      await sichern(angaben, c);
      const r = await einreichenCheck();
      setStatus(r.status);
      void qc.invalidateQueries({ queryKey: ['academy'] });
      window.scrollTo(0, 0);
    } catch (e) { setFehler((e as Error).message); } finally { setSendet(false); }
  };

  const strich = STRICHE.indexOf(phase);
  const tippSchritt = check.tippZug ? schritte.find((s) => s.zug === check.tippZug) : undefined;
  const vorTipp = tippSchritt ? schritte[schritte.indexOf(tippSchritt) - 1]?.wahl.antwort ?? BAUM.start : BAUM.start;

  return (
    <FunnelBlatt
      stufe={1} icon={phase === 'rueckblick' ? Haken : Phone}
      titel={phase !== 'rueckblick' ? 'Dein erster Anruf' : status === 'zugesagt' || status === 'noch_nicht' ? 'Dein Bescheid ist da' : 'Dein Check ist bei uns'}
      text={phase === 'start' ? 'Du rufst Herrn Brandt an und wählst, was du sagst. Er reagiert darauf. Danach bekommst du einen Tipp. Du musst nichts schreiben, nur wählen.'
        : phase === 'rueckblick' && status !== 'zugesagt' && status !== 'noch_nicht' ? <>{OFFEN.leser} liest deinen Weg. Du bekommst die Antwort bis {OFFEN.antwortFrist} per E-Mail.{SPERRE ? ' Als Nächstes wählst du dein Paket. Bezahlt wird erst nach unserer Zusage.' : ''}</> : undefined}
    >
        {phase === 'start' && (
          <>
            <ul className="eg-ansage">
              <li>Du brauchst keine Vorbereitung und kein Vorwissen.</li>
              <li>Es läuft keine Uhr gegen dich. Du kannst jederzeit pausieren, dein Stand bleibt.</li>
              <li>Ein Mensch aus unserem Team liest deinen Weg und entscheidet. Du bekommst Ja oder Noch nicht, mit Begründung.</li>
            </ul>
            <button type="button" className="ak-knopf mt-6" onClick={() => setLos(true)}>Los geht's <ArrowRight className="h-4 w-4" /></button>
          </>
        )}

        {phase !== 'start' && phase !== 'rueckblick' && strich >= 0 && (
          <div className="eg-striche" role="img" aria-label={`Abschnitt ${strich + 1} von ${STRICHE.length}`}>
            {STRICHE.map((s, n) => <span key={s} data-an={n <= strich ? 'ja' : undefined} />)}
          </div>
        )}

        {phase === 'probe' && (
          <div className="eg-tel mt-5">
            <p className="ak-klein m-0">Probe · zählt nicht</p>
            <div className="eg-verlauf mt-3">
              <p className="eg-blase eg-rein" data-wer="brandt">So geht es: Ich sage einen Satz, und du tippst auf deine Antwort. Probier es einmal.</p>
            </div>
            <div className="eg-saetze mt-3">
              <button type="button" className="eg-antwort eg-rein" onClick={() => setzen(angaben, { ...check, probe: true })}>Verstanden, es kann losgehen.</button>
            </div>
          </div>
        )}

        {phase === 'zu_dir' && (
          <div className="eg-tel mt-5">
            <p className="ak-klein m-0">Kurz zu dir</p>
            <div className="eg-verlauf mt-3">
              <p className="eg-blase eg-rein" data-wer="brandt">In welchem Bereich willst du später Stellen besetzen?</p>
              {angaben.fachbereich
                ? <p className="eg-blase eg-rein" data-wer="du">{angaben.fachbereich}</p>
                : <div className="eg-chips eg-rein" role="group" aria-label="Fachbereich">{FACHBEREICHE.map((f) => <button key={f} type="button" className="eg-chip" onClick={() => setzen({ ...angaben, fachbereich: f }, check)}>{f}</button>)}</div>}
              {angaben.fachbereich && (
                <>
                  <p className="eg-blase eg-rein" data-wer="brandt">Wie viele Stunden pro Woche hast du für die Ausbildung?</p>
                  <div className="eg-chips eg-rein" role="group" aria-label="Stunden pro Woche">{STUNDEN.map((s) => <button key={s.id} type="button" className="eg-chip" onClick={() => setzen({ ...angaben, stunden: s.id }, check)}>{s.text}</button>)}</div>
                </>
              )}
            </div>
          </div>
        )}

        {phase === 'anruf' && (
          <div className="eg-tel mt-5">
            <div className="eg-tel-kopf"><span>Herr Brandt · Übungsfigur</span><span className="eg-uhr" aria-label="Gesprächszeit">{uhr(zeit)}</span></div>
            {schritte.length === 0 && <p className="ak-klein mt-2 mb-0">{BAUM.lage}</p>}
            <div className="eg-verlauf mt-3" aria-live="polite">
              <p className="eg-blase" data-wer="brandt">{BAUM.start}</p>
              {schritte.map((s, n) => {
                const letzter = n === schritte.length - 1;
                return (
                  <div key={n} className="contents">
                    <p className={`eg-blase${letzter ? ' eg-rein' : ''}`} data-wer="du">{mitName(s.wahl.text)}</p>
                    {letzter && tippt
                      ? <p className="eg-blase eg-punkte" data-wer="brandt" aria-label="Herr Brandt antwortet"><i /><i /><i /></p>
                      : <p className={`eg-blase${letzter ? ' eg-rein' : ''}`} data-wer="brandt">{s.wahl.antwort}</p>}
                  </div>
                );
              })}
            </div>
            {!tippt && naechster && (
              <div className="eg-saetze mt-3">
                {BAUM.zuege[naechster].map((w, i) => (
                  <button key={`${naechster}-${i}`} type="button" className="eg-antwort eg-rein" style={{ animationDelay: `${i * 90}ms` }} onClick={() => waehlen(i)}>{mitName(w.text)}</button>
                ))}
              </div>
            )}
            {!tippt && !naechster && (
              <div className="eg-ende eg-rein mt-5">
                <p className="m-0 font-semibold">Das Gespräch ist zu Ende.</p>
                <p className="mt-1 mb-0">Es hat {uhr(zeit)} Minuten gedauert.{tipp ? '' : ' Diesmal gibt es keinen Tipp: In deinem Gespräch hat kein Pflichtpunkt gefehlt.'}</p>
                {tipp
                  ? <button type="button" className="ak-knopf mt-4" onClick={tippZeigen}>Weiter <ArrowRight className="h-4 w-4" /></button>
                  : <button type="button" className="ak-knopf mt-4" disabled={sendet} onClick={() => void absenden({ ...check, tippZug: '' })}>{sendet ? 'Wird abgeschickt …' : 'Absenden'} <ArrowRight className="h-4 w-4" /></button>}
              </div>
            )}
            <div ref={unten} />
          </div>
        )}

        {phase === 'tipp' && (
          <div className="eg-tel mt-5">
            {check.tippZug && tipp && tippSchritt && (
              <>
                <div className="eg-tipp eg-rein">
                  <p className="ak-klein m-0">Tipp der Trainerin</p>
                  <p className="mt-1 mb-0 font-semibold">Darauf achten wir: {tipp.titel}</p>
                  <p className="mt-1 mb-0">Bei dir an dieser Stelle: {tipp.grund}</p>
                </div>
                <p className="ak-klein mt-5 mb-0">Dieselbe Stelle noch einmal</p>
                <div className="eg-verlauf mt-2" aria-live="polite">
                  <p className="eg-blase" data-wer="brandt">{vorTipp}</p>
                  {check.wieder !== null && (
                    <>
                      <p className="eg-blase eg-rein" data-wer="du">{mitName(BAUM.zuege[check.tippZug][check.wieder].text)}</p>
                      {tippt
                        ? <p className="eg-blase eg-punkte" data-wer="brandt" aria-label="Herr Brandt antwortet"><i /><i /><i /></p>
                        : <p className="eg-blase eg-rein" data-wer="brandt">{BAUM.zuege[check.tippZug][check.wieder].antwort}</p>}
                    </>
                  )}
                </div>
                {check.wieder === null && (
                  <div className="eg-saetze mt-3">
                    {BAUM.zuege[check.tippZug].map((w, i) => (
                      <button key={i} type="button" className="eg-antwort eg-rein" style={{ animationDelay: `${i * 90}ms` }} onClick={() => wiederWaehlen(i)}>{mitName(w.text)}</button>
                    ))}
                  </div>
                )}
                {check.wieder !== null && !tippt && (
                  <button type="button" className="ak-knopf mt-5" disabled={sendet} onClick={() => void absenden()}>{sendet ? 'Wird abgeschickt …' : 'Absenden'} <ArrowRight className="h-4 w-4" /></button>
                )}
              </>
            )}
            <div ref={unten} />
          </div>
        )}

        {phase === 'satz' && (
          <div className="eg-tel mt-5">
            <p className="m-0 font-semibold">Du bist durch.</p>
            <p className="mt-1 mb-0">Schick deinen Check jetzt ab.</p>
            <button type="button" className="ak-knopf mt-5" disabled={sendet} onClick={() => void absenden()}>{sendet ? 'Wird abgeschickt …' : 'Absenden'} <ArrowRight className="h-4 w-4" /></button>
          </div>
        )}

        {phase === 'rueckblick' && (
          <>
            {/* ◆ Wer liest und bis wann: offen, Platzhalter bleiben im Text oben sichtbar. */}
            <div role="status">
              {status === 'zugesagt' || status === 'noch_nicht'
                ? <Link to="/platz" className="ak-knopf">Bescheid ansehen <ArrowRight className="h-4 w-4" /></Link>
                : SPERRE
                  ? <Link to="/weiter" className="ak-knopf">Weiter <ArrowRight className="h-4 w-4" /></Link>
                  : <Link to="/platz" className="ak-knopf">Stand deiner Bewerbung <ArrowRight className="h-4 w-4" /></Link>}
            </div>
            {schritte.length > 0 && (
              <details className="eg-rueck mt-6">
                <summary className="ak-link">So bist du durchs Gespräch gegangen</summary>
                <p className="ak-klein mt-3 mb-0">Das sind deine Sätze, in deiner Reihenfolge. Die Seite bewertet sie nicht.</p>
                <ol className="eg-weg mt-4">
                  {schritte.map((s, n) => <li key={n}>{mitName(s.wahl.text)}</li>)}
                </ol>
                {check.tippZug && check.wieder !== null && (
                  <p className="mt-4 mb-0"><span className="ak-klein block">Nach dem Tipp, zweiter Anlauf</span>{mitName(BAUM.zuege[check.tippZug]?.[check.wieder]?.text ?? '')}</p>
                )}
                {check.satz.trim() && <p className="mt-4 mb-0"><span className="ak-klein block">Deine Nachricht</span>{check.satz}</p>}
              </details>
            )}
          </>
        )}

        {fehler && <p className="ak-klein mt-4 mb-0" role="alert">{fehler}</p>}
    </FunnelBlatt>
  );
}
