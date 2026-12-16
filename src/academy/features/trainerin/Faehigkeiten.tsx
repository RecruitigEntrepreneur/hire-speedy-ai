import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FAEHIGKEITEN } from '../../lib/faehigkeiten';
import { StueckLesen, TrainingLesen } from './Belege';
import { Meldung } from './Rahmen';
import {
  TR, belegArt, bestaetigen, quelleName, tagMonat, useFaehigkeitenAller, useUebersicht, vorname, zuruecknehmen,
  type FaehigkeitStand, type Person, type Quelle, type Stufe, type TrGruppe,
} from './daten';

// Fähigkeiten bestätigen (W22 aus Sicht der Trainerin). Bestätigen dürfen nur Menschen, und zwar nur die
// Trainerin der Gruppe. Sie sieht den Beleg (Stück, geteiltes Training) und bestätigt, was sie dort sieht.

const KI_SATZ = 'Du bestätigst, was du im Beleg siehst. Die KI bestätigt nie.';
const STUFE_TEXT: Record<Stufe, string> = { offen: 'offen', geuebt: 'geübt', angewandt: 'angewandt', bestaetigt: 'bestätigt' };
const CHIP: Record<Stufe, string> = { offen: 'ak-chip', geuebt: 'ak-chip', angewandt: 'ak-chip ak-chip-ak', bestaetigt: 'ak-chip ak-chip-ok' };

const info = (nr: number) => FAEHIGKEITEN.find((f) => f.nr === nr);
/** Belege, die eine Bestätigung tragen: Quellen der Stufe „angewandt“, erfüllt, mit Beleg */
const belege = (f: FaehigkeitStand) => f.quellen.filter((q) => q.stufe === 'angewandt' && q.erfuellt && q.beleg_id && belegArt(q.art));

function belegZeile(q: Quelle) {
  if (q.art === 'abgabe') return `${quelleName(q)} · ${q.status === 'angenommen' ? 'angenommen' : 'eingereicht'}`;
  if (q.art === 'training') return `${quelleName(q)} · ${q.anzahl} ${q.anzahl === 1 ? 'Versuch' : 'Versuche'} mit allen Punkten`;
  if (q.art === 'modultest') return `${quelleName(q)} bestanden · feste Fragen`;
  return quelleName(q);
}

function BelegAnsehen({ q, name }: { q: Quelle; name: string }) {
  const [auf, setAuf] = useState(false);
  const lesbar = q.art === 'abgabe' || q.art === 'training';
  return (
    <li className="tr-beleg">
      <div className="tr-beleg-kopf">
        <span>{belegZeile(q)}</span>
        {lesbar && (
          <button type="button" className="ak-link tr-link" aria-expanded={auf} onClick={() => setAuf((x) => !x)}>
            {auf ? 'Schließen' : q.art === 'abgabe' ? 'Stück ansehen' : 'Training lesen'}
          </button>
        )}
      </div>
      {auf && q.beleg_id && (
        <div className="mt-2">
          {q.art === 'abgabe' ? <StueckLesen id={q.beleg_id} /> : <TrainingLesen id={q.beleg_id} name={vorname(name) || name} />}
        </div>
      )}
    </li>
  );
}

/** Eine Fähigkeit auf Stufe „angewandt“: Belege ansehen, mit optionaler Notiz bestätigen. */
export function FaehigkeitPruefen({ user, name, f }: { user: string; name: string; f: FaehigkeitStand }) {
  const qc = useQueryClient();
  const liste = belege(f);
  const [wahl, setWahl] = useState(liste[0]?.beleg_id ?? '');
  const [notiz, setNotiz] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const i = info(f.nr);
  const q = liste.find((x) => x.beleg_id === wahl) ?? liste[0];

  const los = async () => {
    if (!q?.beleg_id) return;
    setBusy(true); setFehler('');
    try {
      await bestaetigen(user, f.nr, belegArt(q.art)!, q.beleg_id, notiz);
      await qc.invalidateQueries({ queryKey: TR });
    } catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="ak-rahmen p-5 grid gap-4">
      <div>
        <p className="m-0 font-semibold">{f.nr} {i?.titel}</p>
        <p className="ak-klein mt-1 mb-0">{i?.nachweis}</p>
      </div>
      {liste.length === 0 ? (
        <p className="ak-klein m-0">Kein Beleg gefunden.</p>
      ) : (
        <ul className="ak-liste grid gap-2" aria-label="Belege">
          {liste.map((x) => <BelegAnsehen key={x.beleg_id!} q={x} name={name} />)}
        </ul>
      )}
      {liste.length > 0 && (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); los(); }}>
          {liste.length > 1 && (
            <label className="tr-feld">
              <span className="ak-klein">Bestätigen mit</span>
              <select className="ak-auswahl" value={wahl} onChange={(e) => setWahl(e.target.value)}>
                {liste.map((x) => <option key={x.beleg_id!} value={x.beleg_id!}>{quelleName(x)}</option>)}
              </select>
            </label>
          )}
          <label className="tr-feld">
            <span className="ak-klein">Notiz für {vorname(name) || 'die Person'} (freiwillig)</span>
            <textarea className="ak-feld" rows={2} maxLength={2000} value={notiz} onChange={(e) => setNotiz(e.target.value)} />
          </label>
          <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy}>{busy ? 'Wird bestätigt …' : 'Bestätigen'}</button>
          <Meldung fehler={fehler} />
        </form>
      )}
    </div>
  );
}

/** Eine bestätigte Fähigkeit: Beleg, Notiz und „Zurücknehmen“ mit Rückfrage. */
function FaehigkeitBestaetigt({ user, name, f }: { user: string; name: string; f: FaehigkeitStand }) {
  const qc = useQueryClient();
  const [frage, setFrage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const b = f.bestaetigung!;
  const q = f.quellen.find((x) => x.beleg_id === b.beleg_id);
  const i = info(f.nr);
  const weg = async () => {
    setBusy(true); setFehler('');
    try { await zuruecknehmen(user, f.nr); await qc.invalidateQueries({ queryKey: TR }); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); setFrage(false); }
  };
  return (
    <div className="ak-rahmen p-5 grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="m-0 font-semibold">{f.nr} {i?.titel}</p>
        <span className={CHIP.bestaetigt}>bestätigt</span>
      </div>
      <p className="ak-klein m-0">
        {q ? '' : 'Beleg liegt vor · '}bestätigt am {tagMonat(b.at)}{b.von ? ` von ${vorname(b.von)}` : ''}
      </p>
      {b.notiz && <p className="tr-absatz m-0">Notiz: {b.notiz}</p>}
      {q && <ul className="ak-liste" aria-label="Beleg"><BelegAnsehen q={q} name={name} /></ul>}
      {!frage ? (
        <button type="button" className="ak-link tr-link tr-leise justify-self-start" onClick={() => setFrage(true)}>Zurücknehmen</button>
      ) : (
        <div role="alertdialog" aria-labelledby={`tr-zurueck-${user}-${f.nr}`} className="grid gap-2">
          <p id={`tr-zurueck-${user}-${f.nr}`} className="m-0">Bestätigung zurücknehmen? {vorname(name) || 'Die Person'} sieht dann wieder „angewandt“.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ak-knopf-rand" disabled={busy} onClick={weg}>{busy ? 'Wird zurückgenommen …' : 'Ja, zurücknehmen'}</button>
            <button type="button" className="ak-knopf-rand" onClick={() => setFrage(false)}>Behalten</button>
          </div>
        </div>
      )}
      <Meldung fehler={fehler} />
    </div>
  );
}

/** Alle 12 Fähigkeiten einer Person (Seite der Person). */
export function FaehigkeitenListe({ user, name, liste }: { user: string; name: string; liste: FaehigkeitStand[] }) {
  return (
    <ol className="ak-liste grid gap-3">
      {liste.map((f) => {
        const i = info(f.nr);
        if (f.stufe === 'angewandt') return <li key={f.nr}><FaehigkeitPruefen user={user} name={name} f={f} /></li>;
        if (f.stufe === 'bestaetigt' && f.bestaetigung) return <li key={f.nr}><FaehigkeitBestaetigt user={user} name={name} f={f} /></li>;
        return (
          <li key={f.nr} className="tr-fk-zeile">
            <div className="min-w-0">
              <p className="m-0 font-semibold">{f.nr} {i?.titel}</p>
              <p className="ak-klein mt-1 mb-0">{f.stufe === 'geuebt' ? 'geübt, noch kein Beleg für „angewandt“' : 'noch kein Beleg'}</p>
            </div>
            <span className={CHIP[f.stufe]}>{STUFE_TEXT[f.stufe]}</span>
          </li>
        );
      })}
    </ol>
  );
}

function PersonBlock({ p, mit, daten }: { p: Person; mit: (pf: string) => string; daten: ReturnType<typeof useFaehigkeitenAller>[number] }) {
  const offen = (daten.data?.faehigkeiten ?? []).filter((f) => f.stufe === 'angewandt');
  return (
    <section aria-labelledby={`tr-fk-${p.user_id}`} className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 id={`tr-fk-${p.user_id}`} className="ak-h3">{p.name}</h3>
        <Link to={mit(`/trainerin/person/${p.user_id}`)} className="ak-link tr-link">Alle 12 Fähigkeiten</Link>
      </div>
      {daten.isLoading ? <p className="ak-klein m-0" aria-busy="true">Wird geladen …</p>
        : daten.error ? <p className="tr-fehler m-0" role="alert">{(daten.error as Error).message}</p>
          : offen.length === 0 ? <p className="ak-klein m-0">Gerade nichts zu bestätigen.</p>
            : offen.map((f) => <FaehigkeitPruefen key={f.nr} user={p.user_id} name={p.name} f={f} />)}
    </section>
  );
}

/** Bereich „Fähigkeiten bestätigen“: je Person (nach Name) die Fähigkeiten auf Stufe „angewandt“. */
export function FaehigkeitenBereich({ g, mit }: { g: TrGruppe; mit: (p: string) => string }) {
  const { data: u, isLoading, error } = useUebersicht(g.id);
  const leute = (u?.leute ?? []).filter((p) => (p.faehigkeiten_offen ?? 0) > 0).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const daten = useFaehigkeitenAller(leute.map((p) => p.user_id));
  if (isLoading) return <p className="ak-klein" aria-busy="true">Wird geladen …</p>;
  if (error || !u) return <p className="ak-text" role="alert">Die Fähigkeiten konnten nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  return (
    <div className="grid gap-8">
      <div>
        <h2 className="ak-h2">Fähigkeiten bestätigen</h2>
        <p className="ak-text mt-3 mb-0 tr-klar">{KI_SATZ}</p>
        <p className="ak-klein mt-2 mb-0">Hier stehen Fähigkeiten auf Stufe „angewandt“, mit Beleg aus Training, Abgabe oder Modul-Test.</p>
      </div>
      {leute.length === 0
        ? <p className="ak-text ak-leise m-0">Gerade wartet keine Fähigkeit auf dich.</p>
        : leute.map((p, n) => <PersonBlock key={p.user_id} p={p} mit={mit} daten={daten[n]} />)}
    </div>
  );
}
