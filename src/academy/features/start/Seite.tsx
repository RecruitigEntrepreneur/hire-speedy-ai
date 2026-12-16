import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Bell, CalendarPlus, Check, Plus, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { useMeineGruppe, wochentag } from '../../lib/gruppe';
import { featureAn } from '..';
import {
  BEREICHE, TAGE_KURZ, TAGE_LANG, VORSCHLAG, blockText, dauer, kurz, planSchluessel, planSpeichern, sortiert,
  stundenText, summeMinuten, ueberschneidung, usePlan, type Block, type Plan,
} from './plan';
import { endeText, kalenderDatei, kalenderLaden, type KalenderEingabe } from './ics';
import './start.css';

// W14 · Dein Start: Ziel, Woche, Kalender. Vorbilder (AKADEMIE_UX_KNIFFE.md L1, Erkenntnis 1 und 2):
// Wenn-dann-Plan beim Start („Wann lernst du?“), Wochenziel mit Reserve statt Serie, endlicher Plan.
// Gespeichert wird automatisch, kurz nach jeder Änderung.

type Status = 'ruhig' | 'speichert' | 'gespeichert' | 'fehler';

export default function Seite() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: gespeichert, isLoading } = usePlan();
  const { data: gruppe } = useMeineGruppe();
  const [plan, setPlan] = useState<Plan>({ bereich: null, netzwerk: '', bloecke: [] });
  const [geaendert, setGeaendert] = useState(false);
  const [status, setStatus] = useState<Status>('ruhig');
  const [fehler, setFehler] = useState('');
  const [neu, setNeu] = useState<Block>({ tag: 1, von: '19:00', bis: '21:00' });
  const geladen = useRef(false);

  // Gespeicherten Plan einmal übernehmen
  useEffect(() => {
    if (geladen.current || isLoading) return;
    geladen.current = true;
    if (gespeichert) setPlan(gespeichert);
  }, [gespeichert, isLoading]);

  // Automatisch speichern, 700 ms nach der letzten Änderung
  useEffect(() => {
    if (!geaendert || !user) return;
    setStatus('speichert');
    const t = setTimeout(async () => {
      try {
        await planSpeichern(user.id, plan);
        qc.setQueryData(planSchluessel(user.id), plan);
        setStatus('gespeichert');
      } catch (e) {
        setStatus('fehler');
        setFehler((e as Error).message);
      }
    }, 700);
    return () => clearTimeout(t);
  }, [plan, geaendert, user, qc]);

  if (isLoading) return <Laden />;

  const aendern = (p: Partial<Plan>) => { setPlan((x) => ({ ...x, ...p })); setGeaendert(true); };
  const summe = summeMinuten(plan.bloecke);
  const neuUngueltig = neu.von >= neu.bis;
  const neuDoppelt = !neuUngueltig && ueberschneidung(plan.bloecke, neu);
  const voll = plan.bloecke.length >= 21;

  const hinzufuegen = () => {
    if (neuUngueltig || neuDoppelt || voll) return;
    aendern({ bloecke: sortiert([...plan.bloecke, neu]) });
  };
  const entfernen = (i: number) => aendern({ bloecke: plan.bloecke.filter((_, j) => j !== i) });

  const g = gruppe?.gruppe;
  const live = g && g.live_weekday && g.live_time ? { gruppe: g.name, wochentag: g.live_weekday, zeit: g.live_time, link: g.join_url } : null;
  const kalender: KalenderEingabe = { bloecke: plan.bloecke, live, ab: g?.starts_on ?? null, bis: g?.ends_on ?? null };

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <Link to="/dashboard" className="ak-zurueck"><ArrowLeft className="h-4 w-4" /> Lernweg</Link>
        <p className="ak-dach mt-6">Dein Start</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="ak-h1">Ziel und Woche festlegen</h1>
          <p className="ak-klein m-0 start-status" role="status" aria-live="polite">
            {status === 'speichert' && 'Wird gespeichert …'}
            {status === 'gespeichert' && <><Check className="h-4 w-4" aria-hidden="true" /> Gespeichert</>}
            {status === 'fehler' && <span style={{ color: 'var(--ak-fehler)' }}>Nicht gespeichert: {fehler}</span>}
          </p>
        </div>
        <p className="ak-text ak-leise mt-4">Fünf Minuten. Alles wird gleich gespeichert, du kannst es jederzeit ändern.</p>

        {/* 1 · Dein Ziel */}
        <section className="start-abschnitt" aria-labelledby="start-ziel">
          <p className="start-nr" aria-hidden="true">1</p>
          <div className="min-w-0">
            <h2 id="start-ziel" className="ak-h2">Dein Ziel</h2>
            <p className="start-frage" id="start-bereich-frage">In welchem Bereich willst du suchen?</p>
            <div className="start-chips" role="radiogroup" aria-labelledby="start-bereich-frage">
              {BEREICHE.map((b) => (
                <button
                  key={b}
                  type="button"
                  role="radio"
                  aria-checked={plan.bereich === b}
                  className="start-chip"
                  onClick={() => aendern({ bereich: plan.bereich === b ? null : b })}
                >
                  {plan.bereich === b && <Check className="h-4 w-4" aria-hidden="true" />}{b}
                </button>
              ))}
            </div>

            <label htmlFor="start-netzwerk" className="start-frage block">Wo kennst du Leute beim Vornamen?</label>
            <textarea
              id="start-netzwerk"
              className="ak-feld mt-3"
              rows={3}
              maxLength={1000}
              value={plan.netzwerk}
              onChange={(e) => aendern({ netzwerk: e.target.value })}
              placeholder="Zum Beispiel: Maschinenbau in Ostwestfalen, frühere Kollegen aus dem Vertrieb"
              aria-describedby="start-netzwerk-hinweis"
            />
            <p id="start-netzwerk-hinweis" className="ak-klein mt-2">Das sieht deine Gruppe in der ersten Reflexion.</p>
          </div>
        </section>

        {/* 2 · Deine Woche */}
        <section className="start-abschnitt" aria-labelledby="start-woche">
          <p className="start-nr" aria-hidden="true">2</p>
          <div className="min-w-0">
            <h2 id="start-woche" className="ak-h2">Deine Woche</h2>
            <p className="start-frage">Wann lernst du? Lege feste Blöcke an.</p>

            <ol className="start-leiste" aria-label="Deine Lernblöcke von Montag bis Sonntag">
              {TAGE_KURZ.map((t, i) => {
                const amTag = plan.bloecke.filter((b) => b.tag === i + 1);
                return (
                  <li key={t} className="start-tag" data-belegt={amTag.length > 0}>
                    <span className="start-tag-name" aria-hidden="true">{t}</span>
                    <span className="sr-only">{TAGE_LANG[i]}: {amTag.length ? amTag.map((b) => `${kurz(b.von)} bis ${kurz(b.bis)} Uhr`).join(', ') : 'frei'}</span>
                    {amTag.map((b) => (
                      <span key={b.von} className="start-block ak-zahl" aria-hidden="true">{kurz(b.von)}–{kurz(b.bis)}</span>
                    ))}
                  </li>
                );
              })}
            </ol>

            <p className="start-summe ak-zahl">= {stundenText(summe)}</p>
            <p className="ak-klein mt-1">Ziel 8 Stunden, 2 Stunden Reserve. Eine schwache Woche ist eingeplant, es gibt keine Serie, die reißt.</p>

            {plan.bloecke.length === 0 ? (
              <div className="ak-karte mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
                <span>
                  <span className="block font-semibold">Vorschlag für den Anfang</span>
                  <span className="ak-klein">{VORSCHLAG.map(blockText).join(' · ')} = {stundenText(summeMinuten(VORSCHLAG))}</span>
                </span>
                <button type="button" className="ak-knopf-rand ak-klein-knopf" onClick={() => aendern({ bloecke: VORSCHLAG })}>Übernehmen</button>
              </div>
            ) : (
              <ul className="ak-liste mt-6">
                {plan.bloecke.map((b, i) => (
                  <li key={`${b.tag}-${b.von}`} className="ak-zeile grid-cols-[minmax(0,1fr)_auto]" style={{ padding: '6px 0' }}>
                    <span>
                      <span className="font-semibold">{TAGE_LANG[b.tag - 1]}</span>
                      <span className="ak-leise ak-zahl"> · {b.von}–{b.bis} Uhr · {stundenText(dauer(b))}</span>
                    </span>
                    <button type="button" className="start-weg" onClick={() => entfernen(i)} aria-label={`${TAGE_LANG[b.tag - 1]} ${b.von} bis ${b.bis} entfernen`}>
                      <X className="h-4 w-4" aria-hidden="true" /> entfernen
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form className="start-neu" onSubmit={(e) => { e.preventDefault(); hinzufuegen(); }} aria-label="Lernblock anlegen">
              <label className="start-feld">
                <span className="ak-klein">Wochentag</span>
                <select className="ak-auswahl" value={neu.tag} onChange={(e) => setNeu({ ...neu, tag: Number(e.target.value) })}>
                  {TAGE_LANG.map((t, i) => <option key={t} value={i + 1}>{t}</option>)}
                </select>
              </label>
              <label className="start-feld">
                <span className="ak-klein">von</span>
                <input type="time" className="ak-auswahl ak-zahl" step={900} value={neu.von} onChange={(e) => setNeu({ ...neu, von: e.target.value })} required />
              </label>
              <label className="start-feld">
                <span className="ak-klein">bis</span>
                <input type="time" className="ak-auswahl ak-zahl" step={900} value={neu.bis} onChange={(e) => setNeu({ ...neu, bis: e.target.value })} required />
              </label>
              <button type="submit" className="ak-knopf-rand start-neu-knopf" disabled={neuUngueltig || neuDoppelt || voll}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Block anlegen
              </button>
            </form>
            {neuUngueltig && <p className="ak-klein mt-2" role="alert">„bis“ muss nach „von“ liegen.</p>}
            {neuDoppelt && <p className="ak-klein mt-2" role="alert">Dieser Block überschneidet sich mit einem anderen am selben Tag.</p>}
          </div>
        </section>

        {/* 3 · Kalender */}
        <section className="start-abschnitt" aria-labelledby="start-kalender">
          <p className="start-nr" aria-hidden="true">3</p>
          <div className="min-w-0">
            <h2 id="start-kalender" className="ak-h2">Kalender</h2>
            <p className="start-frage">Trag die Blöcke in deinen Kalender ein.</p>
            <ul className="start-kal-liste ak-klein">
              <li>{plan.bloecke.length ? `Lernblöcke: ${plan.bloecke.map(blockText).join(' · ')}` : 'Noch keine Lernblöcke angelegt.'}</li>
              {live && g
                ? <li>Live-Runde {g.name}: {wochentag(live.wochentag)}, {kurz(live.zeit.slice(0, 5))} Uhr</li>
                : <li>Die Live-Runde kommt dazu, sobald deine Gruppe feststeht.</li>}
              <li>Jede Woche, {endeText(kalender)}. Zeitzone Berlin.</li>
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                className="ak-knopf"
                disabled={plan.bloecke.length === 0 && !live}
                onClick={() => kalenderLaden(kalenderDatei(kalender))}
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Kalender-Datei laden
              </button>
              {featureAn('erinnerungen') && (
                <Link to="/einstellungen" className="ak-link start-link"><Bell className="h-4 w-4" aria-hidden="true" /> Erinnerungen einstellen</Link>
              )}
            </div>
            <p className="ak-klein mt-3">Ein Abo, das sich selbst aktualisiert, folgt. Änderst du deine Woche, lade die Datei neu.</p>
          </div>
        </section>

        {/* Abschluss (16.12.2026): die Seite endete ohne nächsten Schritt. */}
        <div className="start-weiter">
          <div className="min-w-0">
            <p className="m-0 font-semibold">Das war alles für den Start.</p>
            <p className="ak-klein mt-1 mb-0">Deine Angaben sind gespeichert. Jetzt beginnt dein erster Lerntag.</p>
          </div>
          <Link to="/dashboard" className="ak-knopf">Zum Lernweg <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </section>
    </AcademyLayout>
  );
}
