import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { Meldung } from './Rahmen';
import { TRAININGS } from '../training/baum';
import { normCheck } from '../eignung/daten';
import { tippFinden, wegLesen } from '../eignung/Check';
import {
  TR, entscheiden, heuteIso, tagMonat, terminAnlegen, terminBestaetigen, terminLang, terminLoeschen, useBewerbungen, vorname,
  type Bewerbung, type BewerbungStatus, type Termin, type ZielGruppe,
} from './daten';

// Bereich „Bewerbungen“ (W12 aus Sicht der Trainerin): Angaben, drei Aufgaben, Gesprächstermin.
// Ein Mensch entscheidet, keine KI: „Zusage“ mit Gruppe oder „Noch nicht“, immer mit Begründung,
// die die Person liest. Die Aufgaben werden nicht automatisch bewertet.

const STATUS_TEXT: Record<BewerbungStatus, string> = {
  eingereicht: 'eingereicht', gespraech_gebucht: 'Termin bestätigt', zugesagt: 'Zusage', noch_nicht: 'Noch nicht',
};
const STUNDEN: Record<string, string> = { unter_8: 'unter 8', '8_10': '8–10', mehr_10: 'mehr als 10' };
const text = (x: unknown) => (typeof x === 'string' ? x : '');
const sicher = (u: string) => (/^https:\/\/[^\s]+$/i.test(u) ? u : null);

function Angaben({ b }: { b: Bewerbung }) {
  const a = b.angaben ?? {};
  const linkedin = text(a.linkedin);
  const hatCheck = !!(b.aufgaben && typeof b.aufgaben.check === 'object' && b.aufgaben.check);
  return (
    <dl className="tr-angaben">
      <div><dt>Fachbereich</dt><dd>{text(a.fachbereich) || '–'}</dd></div>
      <div><dt>Stunden pro Woche</dt><dd>{STUNDEN[text(a.stunden)] ?? '–'}</dd></div>
      {!hatCheck && <div className="tr-angaben-breit"><dt>Wo sie oder er Leute kennt</dt><dd className="tr-absatz">{text(a.netzwerk) || '–'}</dd></div>}
      {linkedin && (
        <div className="tr-angaben-breit"><dt>LinkedIn</dt>
          <dd>{sicher(linkedin) ? <a href={linkedin} target="_blank" rel="noopener noreferrer" className="ak-link tr-link tr-umbruch">{linkedin}</a> : <span className="tr-umbruch">{linkedin}</span>}</dd>
        </div>
      )}
    </dl>
  );
}

const GUETE = { gut: 'stark', mittel: 'mittel', schlecht: 'schwach' } as const;

/** Klickbarer Check (16.12.2026): der Weg durchs Gespräch, daneben die Einordnung aus dem Gesprächsbaum (von uns festgelegt, keine KI). */
function CheckWeg({ c, name }: { c: Record<string, unknown>; name: string }) {
  const mit = (x: string) => x.replace(/\{name\}/g, name);
  const stand = normCheck(c);
  const { schritte } = wegLesen(stand.weg);
  const tipp = tippFinden(schritte);
  const zweite = stand.tippZug ? TRAININGS['erstanruf-1'].zuege[stand.tippZug]?.[stand.wieder ?? -1] : undefined;
  return (
    <details className="tr-verlauf" open>
      <summary><ChevronDown className="h-4 w-4 tr-pfeil" aria-hidden="true" /> Weg durchs Gespräch lesen</summary>
      <div className="mt-3 grid gap-5">
        <div>
          <p className="ak-klein m-0">Erster Anlauf · {schritte.length} Züge</p>
          <ol className="tr-firmen mt-1">
            {schritte.map((s, n) => <li key={n}>{mit(s.wahl.text)} <span className="ak-klein">({GUETE[s.wahl.guete]})</span></li>)}
          </ol>
        </div>
        <div>
          <p className="ak-klein m-0">Tipp und zweiter Anlauf</p>
          {tipp && stand.tippZug
            ? <p className="mt-1 mb-0">Tipp: {tipp.titel}. {zweite ? <>Danach gewählt: {mit(zweite.text)} <span className="ak-klein">({GUETE[zweite.guete]})</span></> : 'Der zweite Anlauf fehlt.'}</p>
            : <p className="mt-1 mb-0">Kein Tipp nötig, kein Pflichtpunkt verfehlt.</p>}
        </div>
      </div>
    </details>
  );
}

function Aufgaben({ b }: { b: Bewerbung }) {
  const t = b.aufgaben ?? {};
  if (t.check && typeof t.check === 'object') return <CheckWeg c={t.check as Record<string, unknown>} name={b.name} />;
  const firmen = (Array.isArray(t.firmen) ? t.firmen : []) as { firma?: string; grund?: string }[];
  return (
    <details className="tr-verlauf">
      <summary><ChevronDown className="h-4 w-4 tr-pfeil" aria-hidden="true" /> Drei Aufgaben lesen</summary>
      <div className="mt-3 grid gap-5">
        <div>
          <p className="ak-klein m-0">Aufgabe 1 · Eine Ansprache in höchstens fünf Sätzen</p>
          <p className="tr-absatz mt-1 mb-0">{text(t.ansprache) || 'leer'}</p>
        </div>
        <div>
          <p className="ak-klein m-0">Aufgabe 2 · Fünf Firmen, je ein Satz warum</p>
          <ol className="tr-firmen mt-1">
            {firmen.filter((f) => text(f.firma).trim()).map((f, n) => <li key={n}><b className="font-semibold">{text(f.firma)}</b>{text(f.grund) ? `: ${text(f.grund)}` : ''}</li>)}
          </ol>
        </div>
        <div>
          <p className="ak-klein m-0">Aufgabe 3 · Ein kurzes Übungstelefonat</p>
          <p className="mt-1 mb-0">{t.telefonat_erledigt === true ? 'Laut eigener Angabe geführt.' : 'Noch nicht geführt.'}</p>
        </div>
      </div>
    </details>
  );
}

function Entscheiden({ b, gruppen }: { b: Bewerbung; gruppen: ZielGruppe[] }) {
  const qc = useQueryClient();
  const [wahl, setWahl] = useState<'zugesagt' | 'noch_nicht' | ''>('');
  const [gruppe, setGruppe] = useState(() => (gruppen.find((g) => g.meine) ?? gruppen[0])?.id ?? '');
  const [grund, setGrund] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const name = vorname(b.name) || b.name;
  const kurz = grund.trim().length < 10;
  const los = async () => {
    if (!wahl) return;
    setBusy(true); setFehler('');
    try { await entscheiden(b.id, wahl, grund.trim(), wahl === 'zugesagt' ? gruppe : null); await qc.invalidateQueries({ queryKey: [...TR, 'bewerbungen'] }); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); los(); }}>
      <fieldset className="grid gap-2">
        <legend className="ak-klein">Deine Entscheidung</legend>
        <div className="flex flex-wrap gap-x-6">
          <label className="tr-wahl"><input type="radio" name={`tr-ent-${b.id}`} checked={wahl === 'zugesagt'} onChange={() => setWahl('zugesagt')} /> Zusage</label>
          <label className="tr-wahl"><input type="radio" name={`tr-ent-${b.id}`} checked={wahl === 'noch_nicht'} onChange={() => setWahl('noch_nicht')} /> Noch nicht</label>
        </div>
      </fieldset>
      {wahl === 'zugesagt' && (
        <label className="tr-feld">
          <span className="ak-klein">Gruppe</span>
          <select className="ak-auswahl" value={gruppe} onChange={(e) => setGruppe(e.target.value)} required>
            {gruppen.map((g) => (
              <option key={g.id} value={g.id}>{g.name} · {g.teilnehmende} von {g.max_size} Plätzen{g.meine ? ' · deine' : ''}</option>
            ))}
          </select>
        </label>
      )}
      <label className="tr-feld">
        <span className="ak-klein">Begründung (Pflicht)</span>
        <textarea className="ak-feld" rows={3} maxLength={2000} value={grund} onChange={(e) => setGrund(e.target.value)}
          placeholder={wahl === 'noch_nicht' ? 'Was fehlt noch, und was hilft bis zur nächsten Bewerbung?' : 'Was hat dich überzeugt?'} />
      </label>
      <p className="ak-klein m-0">Die Person liest deine Begründung. Schreib ein, zwei Sätze an {name}.</p>
      <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || !wahl || kurz || (wahl === 'zugesagt' && !gruppe)}>
        {busy ? 'Wird gesendet …' : 'Entscheidung senden'}
      </button>
      <Meldung fehler={fehler} />
    </form>
  );
}

function Offen({ b, gruppen }: { b: Bewerbung; gruppen: ZielGruppe[] }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const bestaetigt = async () => {
    setBusy(true); setFehler('');
    try { await terminBestaetigen(b.id); await qc.invalidateQueries({ queryKey: [...TR, 'bewerbungen'] }); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <li className="ak-rahmen p-5 grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="m-0 font-semibold">{b.name}</p>
        <span className="ak-chip">{STATUS_TEXT[b.status]}</span>
      </div>
      <p className="ak-klein m-0 ak-zahl">
        {b.termin ? `Gespräch: ${terminLang(b.termin.starts_at)} · ${b.termin.dauer_min} Minuten` : b.aufgaben?.check ? 'Klickbarer Eignungscheck, ohne Gespräch' : 'Noch kein Gesprächstermin'}
      </p>
      <Angaben b={b} />
      <Aufgaben b={b} />
      {b.status === 'eingereicht' && b.termin && (
        <div className="grid gap-2">
          <button type="button" className="ak-knopf-rand justify-self-start" disabled={busy} onClick={bestaetigt}>{busy ? 'Wird gespeichert …' : 'Termin bestätigt'}</button>
          {/* ◆ Später: Bestätigung mit Teams-Link per Mail (Versand gibt es noch nicht). */}
          <p className="ak-klein m-0">Drück das, wenn du der Person den Termin mit Link geschickt hast.</p>
          <Meldung fehler={fehler} />
        </div>
      )}
      {b.eigene
        ? <p className="ak-klein m-0">Über deine eigene Bewerbung entscheidet jemand anderes.</p>
        : <Entscheiden b={b} gruppen={gruppen} />}
    </li>
  );
}

function Termine({ termine }: { termine: Termin[] }) {
  const qc = useQueryClient();
  const [tag, setTag] = useState('');
  const [zeit, setZeit] = useState('');
  const [dauer, setDauer] = useState(15);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState('');
  const [fehler, setFehler] = useState('');
  const neu = () => qc.invalidateQueries({ queryKey: [...TR, 'bewerbungen'] });
  const anlegen = async () => {
    setBusy(true); setFehler(''); setOk('');
    try { await terminAnlegen(tag, zeit, dauer); setOk('Termin angelegt.'); setZeit(''); await neu(); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  const loeschen = async (id: string) => {
    setFehler(''); setOk('');
    try { await terminLoeschen(id); setOk('Termin gelöscht.'); await neu(); }
    catch (e) { setFehler((e as Error).message); }
  };
  return (
    <section aria-labelledby="tr-termine" className="grid gap-4">
      <div>
        <h3 id="tr-termine" className="ak-h3">Gesprächstermine</h3>
        <p className="ak-klein mt-1 mb-0">Freie Termine sehen alle, die sich bewerben. Zeiten in deutscher Zeit.</p>
      </div>
      <form className="ak-rahmen p-5 grid gap-3" onSubmit={(e) => { e.preventDefault(); anlegen(); }}>
        <div className="tr-felder-3">
          <label className="tr-feld"><span className="ak-klein">Datum</span>
            <input className="ak-feld" type="date" min={heuteIso()} value={tag} onChange={(e) => setTag(e.target.value)} required /></label>
          <label className="tr-feld"><span className="ak-klein">Beginn</span>
            <input className="ak-feld" type="time" step={300} value={zeit} onChange={(e) => setZeit(e.target.value)} required /></label>
          <label className="tr-feld"><span className="ak-klein">Dauer</span>
            <select className="ak-auswahl" value={dauer} onChange={(e) => setDauer(Number(e.target.value))}>
              <option value={15}>15 Minuten</option><option value={30}>30 Minuten</option>
            </select></label>
        </div>
        <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || !tag || !zeit}>{busy ? 'Wird angelegt …' : 'Termin anlegen'}</button>
        <Meldung ok={ok} fehler={fehler} />
      </form>
      {termine.length === 0 ? <p className="ak-klein m-0">Keine Termine in den nächsten 90 Tagen.</p> : (
        <ul className="ak-liste">
          {termine.map((t) => (
            <li key={t.id} className="ak-zeile tr-termin">
              <span className="ak-zahl">{terminLang(t.starts_at)} · {t.dauer_min} Min</span>
              {t.gebucht
                ? <span className="ak-klein">gebucht von {t.name}</span>
                : <span className="tr-termin-frei"><span className="ak-klein">frei</span>
                  <button type="button" className="ak-link tr-link tr-leise" onClick={() => loeschen(t.id)} aria-label={`Termin ${terminLang(t.starts_at)} löschen`}>Löschen</button></span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function BewerbungenBereich() {
  const { data, isLoading, error } = useBewerbungen();
  if (isLoading) return <p className="ak-klein" aria-busy="true">Wird geladen …</p>;
  if (error || !data) return <p className="ak-text" role="alert">Die Bewerbungen konnten nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  const offen = data.bewerbungen.filter((b) => b.status === 'eingereicht' || b.status === 'gespraech_gebucht');
  const entschieden = data.bewerbungen.filter((b) => b.status === 'zugesagt' || b.status === 'noch_nicht');
  return (
    <div className="grid gap-12">
      <div>
        <h2 className="ak-h2">Bewerbungen</h2>
        <p className="ak-text mt-3 mb-0">Ein Mensch entscheidet, keine KI. Die Aufgaben bewertet niemand automatisch.</p>
      </div>
      <section aria-labelledby="tr-bw-offen" className="grid gap-3">
        <h3 id="tr-bw-offen" className="ak-h3 ak-zahl">Offen · {offen.length}</h3>
        {offen.length === 0 ? <p className="ak-klein m-0">Gerade ist keine Bewerbung offen.</p>
          : <ul className="ak-liste grid gap-3">{offen.map((b) => <Offen key={b.id} b={b} gruppen={data.gruppen} />)}</ul>}
      </section>
      {entschieden.length > 0 && (
        <section aria-labelledby="tr-bw-fertig" className="grid gap-3">
          <h3 id="tr-bw-fertig" className="ak-h3">Entschieden, letzte 30 Tage</h3>
          <ul className="ak-liste">
            {entschieden.map((b) => (
              <li key={b.id} className="ak-zeile tr-gesendet">
                <div className="min-w-0">
                  <p className="m-0 font-semibold">{b.name} · {STATUS_TEXT[b.status]}{b.gruppe ? ` · ${b.gruppe.name}` : ''}</p>
                  <p className="ak-klein mt-1 mb-0">
                    {b.entschieden_at ? `am ${tagMonat(b.entschieden_at)}` : ''}{b.entschieden_von ? ` von ${vorname(b.entschieden_von)}` : ''}
                    {b.angenommen_at ? ' · Platz angenommen' : ''}
                  </p>
                  {b.begruendung && <p className="tr-absatz mt-1 mb-0">{b.begruendung}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Termine termine={data.termine} />
    </div>
  );
}
