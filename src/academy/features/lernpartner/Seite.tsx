import { lazy, Suspense, useState, type ComponentType } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import {
  LP_KEY, eichungAbgeben, feedbackSenden, genitiv, tagMonat, useEichung, usePartnerStuecke, vorname,
  type Bewertung, type Eichung, type PartnerDaten, type PartnerStueck, type Review,
} from './daten';
import { RUBRIK, WERTE, faehigkeitVon, stueckTitel, wertText, type Wert } from './rubrik';
import './lernpartner.css';

// W21 Feedback für den Lernpartner: erst eichen, dann Feedback ohne Note.
// Vorbilder: Coursera (Peer Review nach Rubrik, Eichung an Beispielen mit bekannter Wertung), Maven (Projekte
// ohne Noten), Greenhouse (fremde Bögen erst nach der eigenen Abgabe). Ändert nichts an Freischaltung oder Prüfung.

// Ansicht eines Stücks aus dem Übungsmandat (W5), nur wenn dessen Ordner da ist; sonst eine schlichte Liste.
type Ansicht = ComponentType<{ stueck: number; inhalt: Record<string, unknown> }>;
const ansichtLader = Object.values(import.meta.glob<{ StueckAnsicht: Ansicht }>('../uebungsmandat/Ansicht.tsx'))[0];
const StueckAnsicht = ansichtLader ? lazy(() => ansichtLader().then((m) => ({ default: m.StueckAnsicht }))) : null;

function texteIn(wert: unknown): string[] {
  if (typeof wert === 'string') return wert.trim() ? [wert.trim()] : [];
  if (Array.isArray(wert)) return wert.flatMap(texteIn);
  if (wert && typeof wert === 'object') return Object.values(wert).flatMap(texteIn);
  return [];
}
function Stueck({ stueck, inhalt }: { stueck: number; inhalt: Record<string, unknown> }) {
  if (StueckAnsicht) return <Suspense fallback={<p className="ak-klein m-0">Wird geladen …</p>}><StueckAnsicht stueck={stueck} inhalt={inhalt} /></Suspense>;
  return <ul className="lp-einfach">{texteIn(inhalt).map((t, n) => <li key={n}>{t}</li>)}</ul>;
}

/** ja / nein / kam nicht vor als echte Optionsfelder (Tastatur, Screenreader) */
function Wahl({ id, text, wert, onWahl, nurLesen }: { id: string; text: string; wert: Wert | undefined; onWahl?: (w: Wert) => void; nurLesen?: boolean }) {
  return (
    <div className="lp-punkt" role="radiogroup" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="lp-punkt-text">{text}</p>
      <div className="lp-wahlen">
        {WERTE.map(([w, label]) => (
          <label key={w} className="lp-wahl">
            <input type="radio" name={id} value={w} checked={wert === w} disabled={nurLesen} onChange={() => onWahl?.(w)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schritt 1: Erst eichen
// ---------------------------------------------------------------------------
function Eichen({ e, neuLaden }: { e: Eichung; neuLaden: () => void }) {
  const [antworten, setAntworten] = useState<Record<string, Wert>>({});
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const mitDativ = e.trainerin ?? 'deiner Trainerin';
  const alle = e.beispiele.flatMap((b) => b.punkte.map((p) => p.key));
  const fertig = alle.every((k) => antworten[k]);

  const abgeben = async () => {
    setBusy(true); setFehler('');
    try { await eichungAbgeben(antworten); neuLaden(); }
    catch (err) { setFehler((err as Error).message); }
    finally { setBusy(false); }
  };

  if (e.ergebnis) {
    const r = e.ergebnis;
    const referenz = (key: string) => r.abweichungen.find((a) => a.key === key)?.referenz ?? r.antworten[key];
    return (
      <div className="mt-5 grid gap-4">
        <div className="ak-karte p-6" role="status">
          <p className="ak-h3 m-0 ak-zahl">
            {r.treffer === r.gesamt ? `Du lagst bei allen ${r.gesamt} Punkten gleich mit ${mitDativ}.` : `Du lagst bei ${r.treffer} von ${r.gesamt} Punkten gleich mit ${mitDativ}.`}
          </p>
          {r.abweichungen.map((a) => (
            <p key={a.key} className="ak-text mt-3 mb-0">Daneben lagst du bei „{a.text}“. {a.begruendung}</p>
          ))}
          <p className="ak-klein mt-4 mb-0">Die Eichung machst du einmal. Sie zählt für nichts, sie stimmt nur deinen Blick ab.</p>
        </div>
        <details className="lp-details">
          <summary className="ak-link">Musterbeispiele noch einmal ansehen</summary>
          <div className="mt-3 grid gap-4">
            {e.beispiele.map((b) => (
              <div key={b.id} className="ak-rahmen p-5">
                <span className="ak-chip">{b.hinweis}</span>
                <h3 className="ak-h3 mt-3">{b.titel}</h3>
                <div className="lp-stueck mt-3"><Stueck stueck={b.stueck} inhalt={b.inhalt} /></div>
                <ul className="ak-liste mt-4">
                  {b.punkte.map((p) => (
                    <li key={p.key} className="lp-vergleich">
                      <span>{p.text}</span>
                      <span className="ak-klein">Du: {wertText(r.antworten[p.key])} · {e.trainerin ?? 'Trainerin'}: {wertText(referenz(p.key))}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      </div>
    );
  }

  return (
    <form className="mt-5 grid gap-4" onSubmit={(ev) => { ev.preventDefault(); if (fertig) abgeben(); }}>
      {e.beispiele.map((b) => (
        <section key={b.id} className="ak-rahmen p-5" aria-labelledby={`lp-b-${b.nr}`}>
          <span className="ak-chip">{b.hinweis}</span>
          <h3 id={`lp-b-${b.nr}`} className="ak-h3 mt-3">Musterbeispiel {b.nr} · {b.titel}</h3>
          <div className="ak-karte lp-stueck mt-3 p-5"><Stueck stueck={b.stueck} inhalt={b.inhalt} /></div>
          <div className="mt-4">
            {b.punkte.map((p) => (
              <Wahl key={p.key} id={`lp-e-${p.key}`} text={p.text} wert={antworten[p.key]} onWahl={(w) => setAntworten((x) => ({ ...x, [p.key]: w }))} />
            ))}
          </div>
        </section>
      ))}
      <p className="ak-klein m-0">Einmal pro Person. Danach siehst du, wo du anders lagst als {mitDativ}.</p>
      <button type="submit" className="ak-knopf justify-self-start" disabled={busy || !fertig}>{busy ? 'Wird verglichen …' : 'Vergleichen'}</button>
      {!fertig && <p className="ak-klein m-0 ak-zahl">{alle.filter((k) => antworten[k]).length} von {alle.length} Punkten bewertet</p>}
      {fehler && <p className="lp-fehler m-0" role="alert">{fehler}</p>}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Schritt 2: Feedback zum Stück des Lernpartners
// ---------------------------------------------------------------------------
function FeedbackAnsicht({ r, titel }: { r: Review; titel: string }) {
  return (
    <div className="ak-rahmen p-5">
      <p className="ak-klein m-0">{titel} · {tagMonat(r.created_at)}</p>
      <ul className="ak-liste mt-2">
        {r.rubrik.map((b, n) => (
          <li key={n} className="lp-vergleich"><span>{b.punkt}</span><span className="ak-klein">{wertText(b.wert)}</span></li>
        ))}
      </ul>
      <p className="mt-3 mb-0"><b className="font-semibold">Stark:</b> <span className="lp-absatz">{r.staerke}</span></p>
      <p className="mt-2 mb-0"><b className="font-semibold">Ändern würde ich:</b> <span className="lp-absatz">{r.aenderung}</span></p>
    </div>
  );
}

function FeedbackForm({ s, name, neuLaden }: { s: PartnerStueck; name: string; neuLaden: () => void }) {
  const rubrik = RUBRIK[s.stueck];
  const f = faehigkeitVon(s.stueck);
  const [werte, setWerte] = useState<Record<number, Wert>>({});
  const [staerke, setStaerke] = useState('');
  const [aenderung, setAenderung] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const punkte = rubrik?.punkte ?? [];
  const fertig = punkte.every((_, n) => werte[n]) && staerke.trim() && aenderung.trim();

  const senden = async () => {
    setBusy(true); setFehler('');
    try {
      const bewertung: Bewertung[] = punkte.map((p, n) => ({ punkt: p, wert: werte[n] }));
      await feedbackSenden(s.id, bewertung, staerke, aenderung);
      neuLaden();
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <form className="mt-5 grid gap-4" onSubmit={(e) => { e.preventDefault(); if (fertig) senden(); }}>
      <div>
        <h3 className="ak-h3">Rubrik{f ? ` · Fähigkeit ${f.nr}: ${f.titel}` : ''}</h3>
        {f && <p className="ak-klein mt-1 mb-0">{f.nachweis}</p>}
        <div className="mt-3">
          {punkte.map((p, n) => (
            <Wahl key={p} id={`lp-r-${s.id}-${n}`} text={p} wert={werte[n]} onWahl={(w) => setWerte((x) => ({ ...x, [n]: w }))} />
          ))}
        </div>
      </div>
      <label className="grid gap-1">
        <span className="font-semibold">Was ist stark?</span>
        <textarea className="ak-feld" rows={3} maxLength={1500} value={staerke} onChange={(e) => setStaerke(e.target.value)} />
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Was würdest du ändern?</span>
        <textarea className="ak-feld" rows={3} maxLength={1500} value={aenderung} onChange={(e) => setAenderung(e.target.value)} />
      </label>
      <p className="ak-klein m-0">{vorname(name)} sieht dein Feedback ohne Note. Fremdes Feedback siehst du erst nach deinem eigenen.</p>
      <button type="submit" className="ak-knopf justify-self-start" disabled={busy || !fertig}>{busy ? 'Wird gesendet …' : 'Feedback senden'}</button>
      {fehler && <p className="lp-fehler m-0" role="alert">{fehler}</p>}
    </form>
  );
}

function Feedback({ d, neuLaden }: { d: PartnerDaten; neuLaden: () => void }) {
  const [wahl, setWahl] = useState<string | null>(null);
  const p = d.partner;
  const s = d.stuecke.find((x) => x.id === wahl) ?? d.stuecke.find((x) => x.offen) ?? d.stuecke[0];
  const titel = <h2 id="lp-schritt-2" className="ak-h2">{d.geeicht && p && s ? `2 · ${genitiv(p.name)} ${stueckTitel(s.stueck)}` : '2 · Feedback geben'}</h2>;
  if (!d.geeicht) return <>{titel}<p className="ak-text ak-leise mt-3 mb-0">Erst nach der Eichung.</p></>;
  if (!p) return <>{titel}<p className="ak-text ak-leise mt-3 mb-0">Du hast noch keinen Lernpartner. Deine Trainerin teilt ihn zu.</p></>;
  if (!s) {
    return <>{titel}<p className="ak-text ak-leise mt-3 mb-0">{vorname(p.name)} hat noch kein Stück für die Gruppe eingereicht. Sobald es da ist, steht es hier.</p></>;
  }

  return (
    <>
    {titel}
    <div className="mt-3">
      {d.stuecke.length > 1 && (
        <div className="lp-auswahl" role="group" aria-label={`Stücke von ${vorname(p.name)}`}>
          {d.stuecke.map((x) => (
            <button key={x.id} type="button" className="ak-knopf-rand" aria-pressed={x.id === s.id} onClick={() => setWahl(x.id)}>
              {stueckTitel(x.stueck)}{x.offen ? '' : ' · gegeben'}
            </button>
          ))}
        </div>
      )}
      <div className="ak-karte lp-stueck mt-4 p-5">
        <p className="ak-klein m-0">{s.eingereicht_at ? `Eingereicht am ${tagMonat(s.eingereicht_at)}` : 'Eingereicht'}{s.version > 1 ? ` · Fassung ${s.version}` : ''}</p>
        <div className="mt-3"><Stueck stueck={s.stueck} inhalt={s.inhalt} /></div>
      </div>

      {s.offen ? (
        <>
          {s.mein && <p className="ak-klein mt-4 mb-0">Zur vorigen Fassung hast du schon Feedback gegeben. Das hier ist die neue.</p>}
          <FeedbackForm key={`${s.id}-${s.version}`} s={s} name={p.name} neuLaden={neuLaden} />
        </>
      ) : (
        <div className="mt-5 grid gap-4">
          <p className="ak-text m-0" role="status">Gesendet. {vorname(p.name)} sieht es beim Stück im Übungsmandat.</p>
          {s.mein && <FeedbackAnsicht r={s.mein} titel="Dein Feedback" />}
          {s.andere && (
            s.andere.length
              ? <>{s.andere.map((r, n) => <FeedbackAnsicht key={n} r={r} titel="Weiteres Feedback zu diesem Stück" />)}</>
              : <p className="ak-klein m-0">Weiteres Feedback zu diesem Stück gibt es noch nicht.</p>
          )}
        </div>
      )}
    </div>
    </>
  );
}

export default function Seite() {
  const qc = useQueryClient();
  const eichung = useEichung();
  const stuecke = usePartnerStuecke();
  const neuLaden = () => qc.invalidateQueries({ queryKey: LP_KEY });

  if (eichung.isLoading || stuecke.isLoading) return <Laden />;
  const fehler = eichung.error ?? stuecke.error;
  const p = stuecke.data?.partner ?? null;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Lernpartner · ohne Note</p>
        <h1 className="ak-h1 mt-2">{p ? `Feedback für ${vorname(p.name)}` : 'Feedback für deinen Lernpartner'}</h1>
        {fehler ? (
          <p className="ak-text mt-4" role="alert">Das konnte nicht geladen werden: {(fehler as Error).message}</p>
        ) : (
          <>
            <p className="ak-text ak-leise mt-4">Erst eichst du dich an zwei Musterbeispielen. Dann gibst du {p ? vorname(p.name) : 'deinem Lernpartner'} Feedback zu einem Stück.</p>

            <section className="mt-12" aria-labelledby="lp-schritt-1">
              <h2 id="lp-schritt-1" className="ak-h2">1 · Erst eichen</h2>
              <p className="ak-text mt-2 mb-0">Bewerte zwei Musterbeispiele.</p>
              {eichung.data && <Eichen e={eichung.data} neuLaden={neuLaden} />}
            </section>

            <section className="mt-14" aria-labelledby="lp-schritt-2">
              {stuecke.data && <Feedback d={stuecke.data} neuLaden={neuLaden} />}
            </section>
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
