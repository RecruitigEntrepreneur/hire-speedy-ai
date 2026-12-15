import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CalendarPlus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { datum, useIstTrainerin, useMeineGruppe, wochentag, type MeineGruppe } from '../../lib/gruppe';
import { featureAn } from '../index';
import {
  RAUM_KEY, WOCHEN, ablaufText, abspracheSpeichern, beitreten, fristText, kurzTag, laenge, leuteText, naechsteRunde, namen, sicher, tagMonat,
  terminText, trainerinVon, useRaum, vergangeneRunden, vorname, wocheVon, type Raum, type Runde,
} from './daten';
import { dateiLaden, rundenKalender } from './ics';
import { Kanaele } from './Kanaele';
import { ReflexionBlock } from './Reflexion';
import { TrainerinBereich } from './Trainerin';
import './gruppe.css';

// W7 Gruppe und Live-Runde. Vorbilder: Maven (feste Kanäle, Ankündigungen auch per Mail, drei Reflexionen,
// Aufzeichnung hängt in der Woche, Ablauf „I do, We do, You do“), HubSpot Bootcamp (Aufzeichnung plus
// Nacharbeit), Reforge (Aufzeichnung spätestens nach 72 Stunden), HBS Online (Peer Help).
// Keine Rangfolge: Leute alphabetisch, ohne Fortschritt. Kein Countdown vor der Live-Runde.

/** Uhrzeit für „Beitreten“: prüft alle 30 Sekunden still, ohne etwas herunterzuzählen. */
function useJetzt(ms = 30_000) {
  const [jetzt, setJetzt] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setJetzt(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return jetzt;
}

function kopfZeile(mg: MeineGruppe, raum: Raum) {
  const leute = leuteText(mg.zusagen);
  const w = raum.woche;
  if (w === null || w === 0) return `${leute} · Start am ${datum(mg.gruppe.starts_on)}`;
  if (mg.gruppe.status === 'beendet' || w > WOCHEN) return `${leute} · alle ${WOCHEN} Wochen vorbei`;
  return `${leute} · Woche ${w} von ${WOCHEN}`;
}

function LiveRunde({ r, mg, raum, jetzt }: { r: Runde | null; mg: MeineGruppe; raum: Raum; jetzt: Date }) {
  const trainerin = trainerinVon(mg.mitglieder)?.name ?? null;
  const kalender = () => dateiLaden(
    rundenKalender(mg.gruppe.name, raum.runden, trainerin, mg.gruppe.join_url),
    'matchunt-akademie-live-runden.ics',
  );
  const regel = mg.gruppe.live_weekday && mg.gruppe.live_time
    ? `Die Live-Runde ist immer ${wochentag(mg.gruppe.live_weekday).toLowerCase()}s um ${mg.gruppe.live_time.slice(0, 5)}.` : null;

  if (!r) {
    return (
      <div className="ak-karte p-6">
        <p className="ak-klein m-0">Live-Runde</p>
        <p className="ak-h3 mt-2">{raum.runden.length ? 'Keine weitere Runde geplant.' : 'Die Termine folgen.'}</p>
        {regel && <p className="ak-klein mt-2 mb-0">{regel}</p>}
        {raum.runden.length > 0 && (
          <button type="button" className="ak-knopf-rand mt-5" onClick={kalender}><CalendarPlus className="h-4 w-4" aria-hidden="true" /> Kalender-Datei laden</button>
        )}
      </div>
    );
  }

  const b = beitreten(r, jetzt);
  // ◆ Später: Termin per Microsoft-Graph-Schnittstelle als Teams-Besprechung anlegen; join_url kommt dann von dort.
  const link = sicher(r.join_url) ?? sicher(mg.gruppe.join_url);
  return (
    <div className="ak-karte p-6">
      <p className="ak-klein m-0 ak-zahl">Live-Runde {r.nr} · {terminText(r)}</p>
      <h2 className="ak-h2 mt-2">{r.titel}</h2>
      <p className="ak-klein mt-2 mb-0">{ablaufText(r, trainerin)}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {b.offen && link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="ak-knopf">Beitreten <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
        ) : (
          <span className="gr-warten ak-zahl" aria-disabled="true">{b.offen ? 'Der Link folgt' : `Beitreten ab ${b.abText}`}</span>
        )}
        <button type="button" className="ak-knopf-rand" onClick={kalender}><CalendarPlus className="h-4 w-4" aria-hidden="true" /> Kalender-Datei laden</button>
      </div>
      <p className="ak-klein mt-3 mb-0">Ein Abo, das sich selbst aktualisiert, folgt.</p>
    </div>
  );
}

function Vergangen({ runden, startsOn }: { runden: Runde[]; startsOn: string | null }) {
  if (!runden.length) return null;
  return (
    <section aria-labelledby="gr-vergangen">
      <h2 id="gr-vergangen" className="ak-h3">Vergangene Wochen</h2>
      <p className="ak-klein mt-1 mb-0">Verpasst? Aufzeichnung ansehen und die Nacharbeit bis Sonntag abgeben.</p>
      <ul className="ak-liste mt-2">
        {runden.map((r) => {
          const rec = sicher(r.recording_url);
          const folien = sicher(r.folien_url);
          return (
            <li key={r.id} className="ak-zeile gr-woche">
              <div className="min-w-0">
                <p className="ak-zeile-titel m-0">Woche {wocheVon(r, startsOn)} · {r.titel}</p>
                <p className="ak-klein mt-1 mb-0">Live-Runde {r.nr} · {kurzTag(r.starts_at)}, {tagMonat(r.starts_at)}</p>
                <div className="gr-links">
                  {/* ◆ Später: Aufzeichnung aus Supabase Storage, spätestens 72 Stunden nach der Runde in der Woche. */}
                  {rec
                    ? <a href={rec} target="_blank" rel="noopener noreferrer" className="ak-link gr-link ak-zahl">Aufzeichnung{r.recording_min ? ` · ${laenge(r.recording_min)}` : ''}</a>
                    : <span className="ak-klein gr-link-ersatz">Aufzeichnung folgt</span>}
                  {folien && <a href={folien} target="_blank" rel="noopener noreferrer" className="ak-link gr-link">Folien</a>}
                </div>
                {r.nacharbeit && (
                  <p className="gr-nacharbeit m-0">
                    <b className="font-semibold">Nacharbeit{r.nacharbeit_bis ? ` bis ${fristText(r.nacharbeit_bis)}` : ''}:</b> {r.nacharbeit}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Partner({ mg, raum, neuLaden }: { mg: MeineGruppe; raum: Raum; neuLaden: () => void }) {
  const { user } = useAuth();
  const gespeichert = raum.absprache?.text ?? '';
  const [text, setText] = useState(gespeichert);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const [ok, setOk] = useState(false);
  useEffect(() => { setText(gespeichert); }, [gespeichert]);
  const name = namen(mg.mitglieder);
  const p = mg.partner;

  const speichern = async () => {
    setBusy(true); setFehler(''); setOk(false);
    try { await abspracheSpeichern(text); setOk(true); neuLaden(); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="ak-karte p-5">
      <h2 className="ak-h3">Dein Lernpartner</h2>
      {!p ? (
        <p className="ak-klein mt-2 mb-0">Deine Trainerin teilt dir bald einen Lernpartner zu. Dann steht hier eure Absprache.</p>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); speichern(); }}>
          <p className="gr-partner-name mt-2 mb-0">{p.name}</p>
          <label htmlFor="gr-absprache" className="ak-klein mt-4 block">Eure Absprache</label>
          <textarea id="gr-absprache" className="ak-feld mt-1" rows={3} maxLength={500} value={text} onChange={(e) => { setText(e.target.value); setOk(false); }}
            placeholder="Zum Beispiel: Rollenspiel Do 19:00 · ihr tauscht Marktkarten bis Freitag" />
          <p className="ak-klein mt-1 mb-0">
            {raum.absprache?.updated_at
              ? `Ihr beide könnt sie ändern. Zuletzt ${raum.absprache.updated_by === user?.id ? 'von dir' : `von ${vorname(name(raum.absprache.updated_by))}`} am ${tagMonat(raum.absprache.updated_at)}.`
              : 'Ihr beide könnt sie ändern.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <button type="submit" className="ak-knopf-rand" disabled={busy || text.trim() === gespeichert}>{busy ? 'Wird gespeichert …' : 'Speichern'}</button>
            {featureAn('lernpartner') && <Link to="/feedback" className="ak-link gr-link">Feedback geben</Link>}
          </div>
          {ok && <p className="ak-klein mt-2 mb-0" role="status">Gespeichert. {vorname(p.name)} sieht es sofort.</p>}
          {fehler && <p className="gr-fehler mt-2 mb-0" role="alert">{fehler}</p>}
        </form>
      )}
    </div>
  );
}

function Leute({ mg }: { mg: MeineGruppe }) {
  const { user } = useAuth();
  const trainerin = trainerinVon(mg.mitglieder);
  const mentoren = mg.mitglieder.filter((m) => m.rolle === 'mentor');
  const leute = mg.mitglieder.filter((m) => m.rolle === 'teilnehmer').sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return (
    <div className="ak-rahmen p-5">
      <h2 className="ak-h3">Leute in der Gruppe</h2>
      {trainerin && <p className="ak-klein mt-2 mb-0">Trainerin: {trainerin.name}</p>}
      {mentoren.length > 0 && <p className="ak-klein mt-1 mb-0">Mentor: {mentoren.map((m) => m.name).join(', ')}</p>}
      <ul className="gr-leute mt-3">
        {leute.map((m) => <li key={m.user_id}>{m.name}{m.user_id === user?.id ? ' (du)' : ''}</li>)}
      </ul>
      <p className="ak-klein mt-3 mb-0">alphabetisch, ohne Fortschritt oder Rang</p>
    </div>
  );
}

export default function Seite() {
  const qc = useQueryClient();
  const jetzt = useJetzt();
  const { data: mg, isLoading, error } = useMeineGruppe();
  const { data: raum, isLoading: raumLaedt, error: raumFehler } = useRaum();
  const { data: istTrainerin } = useIstTrainerin();
  const neuLaden = () => qc.invalidateQueries({ queryKey: RAUM_KEY });

  if (isLoading || (mg && raumLaedt)) return <Laden />;

  if (error || raumFehler || !mg || !raum) {
    return (
      <AcademyLayout>
        <section className="ak-wrap ak-schmal ak-seite">
          <p className="ak-dach">Deine Gruppe</p>
          {error || raumFehler ? (
            <p className="ak-text mt-4" role="alert">Die Gruppe konnte nicht geladen werden: {((error ?? raumFehler) as Error).message}</p>
          ) : (
            <>
              <h1 className="ak-h1 mt-2">Noch keine Gruppe</h1>
              <p className="ak-text ak-leise mt-4">Sobald du einen Platz in einer Gruppe hast, findest du hier Live-Runden, Kanäle und deinen Lernpartner.</p>
              {featureAn('platz') && <Link to="/platz" className="ak-knopf mt-8">Zu deinem Platz <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
            </>
          )}
        </section>
      </AcademyLayout>
    );
  }

  const name = namen(mg.mitglieder);
  const naechste = naechsteRunde(raum.runden, jetzt);
  const vergangen = vergangeneRunden(raum.runden, jetzt);
  const aktuell = [...raum.reflexionen].reverse().find((r) => r.faellig);
  const binTrainerin = mg.ich_rolle === 'trainerin';

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-seite">
        <p className="ak-dach">Deine Gruppe</p>
        <h1 className="ak-h1 mt-2">{mg.gruppe.name}</h1>
        <p className="ak-text ak-leise ak-zahl mt-3">{kopfZeile(mg, raum)}</p>

        <div className="gr-raster mt-8">
          <div className="gr-spalte gap-10">
            <LiveRunde r={naechste} mg={mg} raum={raum} jetzt={jetzt} />
            <Vergangen runden={vergangen} startsOn={mg.gruppe.starts_on} />
            {aktuell && (
              <section className="ak-rahmen p-6" aria-label="Reflexion">
                <ReflexionBlock r={aktuell} name={name} neuLaden={neuLaden} idPrefix="haupt" />
              </section>
            )}
            <Kanaele raum={raum} mg={mg} neuLaden={neuLaden} />
          </div>
          <aside className="gr-spalte gap-4" aria-label="Lernpartner und Gruppe">
            {!binTrainerin && <Partner mg={mg} raum={raum} neuLaden={neuLaden} />}
            <Leute mg={mg} />
          </aside>
        </div>

        {istTrainerin && <TrainerinBereich raum={raum} mg={mg} neuLaden={neuLaden} />}
      </section>
    </AcademyLayout>
  );
}
