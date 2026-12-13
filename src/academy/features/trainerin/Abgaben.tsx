import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { StueckLesen } from './Belege';
import { Meldung } from './Rahmen';
import {
  STUECK_TITEL, TR, ZUSAGE_WERKTAGE, kommentieren, seitText, statusSetzen, tagMonat, useAbgaben, vorname, wartet, werktageSpaeter,
  type AbgabeZeile, type TrGruppe,
} from './daten';

// Bereich „Abgaben“: eingereichte Stücke der Gruppe, älteste zuerst. Stück ansehen, Rückmeldung schreiben,
// Status „zurück zur Überarbeitung“ oder „angenommen“ (Funktionen des Übungsmandats, W5).

const tageSeit = (iso: string) => {
  const a = new Date(iso); a.setHours(0, 0, 0, 0);
  const b = new Date(); b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
};

function Bearbeiten({ a, fertig }: { a: AbgabeZeile; fertig: (text: string) => void }) {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const feld = `tr-rm-${a.id}`;
  const name = vorname(a.name) || a.name;

  const los = async (status: 'zurueck' | 'angenommen' | null) => {
    setBusy(true); setFehler('');
    try {
      if (text.trim()) await kommentieren(a.id, text.trim());
      if (status) await statusSetzen(a.id, status);
      setText('');
      await qc.invalidateQueries({ queryKey: TR });
      fertig(status === 'zurueck' ? `Zurück an ${name}, mit deiner Rückmeldung.`
        : status === 'angenommen' ? `Angenommen. ${name} sieht es sofort.` : `Rückmeldung gesendet. ${name} sieht sie sofort.`);
    } catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) los(null); }}>
      <label htmlFor={feld} className="ak-klein">Deine Rückmeldung an {name}</label>
      <textarea id={feld} className="ak-feld" rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Was trägt schon? Was ändert sie oder er als Nächstes?" />
      {a.status === 'eingereicht' ? (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ak-knopf-rand" disabled={busy || !text.trim()} onClick={() => los('zurueck')}>Zurück zur Überarbeitung</button>
            <button type="button" className="ak-knopf-rand" disabled={busy} onClick={() => los('angenommen')}>Annehmen</button>
            <button type="submit" className="ak-link tr-link" disabled={busy || !text.trim()}>Nur Rückmeldung senden</button>
          </div>
          <p className="ak-klein m-0">Für „zurück“ braucht es eine Rückmeldung. Beim Annehmen ist sie freiwillig.</p>
        </>
      ) : (
        <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || !text.trim()}>{busy ? 'Wird gesendet …' : 'Rückmeldung senden'}</button>
      )}
      <Meldung fehler={fehler} />
    </form>
  );
}

function Eintrag({ a }: { a: AbgabeZeile }) {
  const [auf, setAuf] = useState(false);
  const [ok, setOk] = useState('');
  const seit = a.eingereicht_at ? tageSeit(a.eingereicht_at) : null;
  const bis = a.eingereicht_at ? werktageSpaeter(a.eingereicht_at) : null;
  return (
    <li className="ak-rahmen p-5 grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="m-0 font-semibold">{a.name} · Stück {a.stueck} {STUECK_TITEL[a.stueck] ?? ''}</p>
        {a.status !== 'eingereicht' && <span className="ak-chip">{a.status === 'zurueck' ? 'zurück zur Überarbeitung' : 'angenommen'}</span>}
      </div>
      <p className="ak-klein m-0 ak-zahl">
        Fassung {a.version}
        {a.eingereicht_at && ` · eingereicht am ${tagMonat(a.eingereicht_at)} (${seitText(seit)})`}
        {wartet(a) && bis && ` · Rückmeldung bis ${tagMonat(bis)}`}
        {' · '}{a.sichtbarkeit === 'gruppe' ? 'die Gruppe sieht es' : 'nur du siehst es'}
      </p>
      <button type="button" className="ak-link tr-link justify-self-start" aria-expanded={auf} onClick={() => { setAuf((x) => !x); setOk(''); }}>
        {auf ? 'Schließen' : 'Stück ansehen und antworten'}
      </button>
      {auf && (
        <div className="grid gap-5">
          <StueckLesen id={a.id} mitRueckmeldungen />
          <Bearbeiten a={a} fertig={setOk} />
        </div>
      )}
      <Meldung ok={ok} />
    </li>
  );
}

export function AbgabenBereich({ g }: { g: TrGruppe }) {
  const { data, isLoading, error } = useAbgaben(g.id);
  if (isLoading) return <p className="ak-klein" aria-busy="true">Wird geladen …</p>;
  if (error || !data) return <p className="ak-text" role="alert">Die Abgaben konnten nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  const offen = data.filter(wartet);
  const gesehen = data.filter((a) => a.status === 'eingereicht' && !wartet(a));
  const erledigt = data.filter((a) => a.status !== 'eingereicht').sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 30);
  return (
    <div className="grid gap-10">
      <div>
        <h2 className="ak-h2">Abgaben</h2>
        <p className="ak-text mt-3 mb-0">Älteste zuerst. Deine Zusage: Rückmeldung in {ZUSAGE_WERKTAGE} Werktagen.</p>
      </div>
      <section aria-labelledby="tr-ab-offen" className="grid gap-3">
        <h3 id="tr-ab-offen" className="ak-h3 ak-zahl">Warten auf dich · {offen.length}</h3>
        {offen.length === 0 ? <p className="ak-klein m-0">Gerade wartet nichts.</p>
          : <ul className="ak-liste grid gap-3">{offen.map((a) => <Eintrag key={a.id} a={a} />)}</ul>}
      </section>
      {gesehen.length > 0 && (
        <section aria-labelledby="tr-ab-gesehen" className="grid gap-3">
          <h3 id="tr-ab-gesehen" className="ak-h3">Rückmeldung gegeben, Status offen</h3>
          <ul className="ak-liste grid gap-3">{gesehen.map((a) => <Eintrag key={a.id} a={a} />)}</ul>
        </section>
      )}
      {erledigt.length > 0 && (
        <details className="tr-verlauf">
          <summary><ChevronDown className="h-4 w-4 tr-pfeil" aria-hidden="true" /> Erledigt · {erledigt.length}</summary>
          <ul className="ak-liste grid gap-3 mt-3">{erledigt.map((a) => <Eintrag key={a.id} a={a} />)}</ul>
        </details>
      )}
    </div>
  );
}
