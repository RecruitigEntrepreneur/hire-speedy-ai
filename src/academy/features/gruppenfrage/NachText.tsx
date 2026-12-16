import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { LessonContent } from '../../lib/ausbildung';
import { GF_KEY, antworten, auswahlGroesse, einordnen, frageStellen, mitSatz, useThemaFragen, type FrageFuerMich, type GestellteFrage, type ThemaDaten } from './daten';
import './gruppenfrage.css';

// W16 Frage an die Gruppe, im Thema nach dem Lesetext. Vorbild: HBS Online (Cold Call an etwa ein Drittel
// der Kohorte; erst die eigene Antwort, dann die der anderen). Bei uns ohne ablaufende Uhr: nur ein ruhiger
// Richtwert. Antworten ohne Namen; es zählt als Teilnahme, nicht als Note.

const tag = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });

function Zitate({ texte }: { texte: string[] }) {
  return (
    <ul className="gf-zitate">
      {texte.map((t, n) => <li key={n}>„{t}“</li>)}
    </ul>
  );
}

function DuBistDran({ f, trainerin, neuLaden }: { f: FrageFuerMich; trainerin: string | null; neuLaden: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const feld = `gf-antwort-${f.id}`;

  if (f.meine !== null) {
    const andere = f.antworten ?? [];
    return (
      <section className="ak-rahmen p-6" aria-labelledby={`gf-titel-${f.id}`}>
        <p className="ak-dach m-0">Frage an die Gruppe</p>
        <p className="ak-h3 mt-2">{f.frage}</p>
        <p className="ak-klein mt-4 mb-0">Deine Antwort</p>
        <p className="gf-eigene mt-1 mb-0">„{f.meine}“</p>
        <h3 id={`gf-titel-${f.id}`} className="gf-zwischen mt-6">So hat deine Gruppe geantwortet</h3>
        {andere.length ? <Zitate texte={andere} /> : <p className="ak-klein mt-2 mb-0">Noch hat niemand sonst geantwortet. Schau später wieder vorbei.</p>}
        {f.einordnung && (
          <p className="gf-einordnung mt-4 mb-0"><b className="font-semibold">{trainerin ?? 'Deine Trainerin'} ordnet ein:</b> {f.einordnung}</p>
        )}
        <p className="ak-klein mt-4 mb-0">Die Antworten stehen ohne Namen hier.</p>
      </section>
    );
  }

  const senden = async () => {
    setBusy(true); setFehler('');
    try { await antworten(f.id, text); neuLaden(); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <form className="ak-karte p-6" onSubmit={(e) => { e.preventDefault(); if (text.trim()) senden(); }} aria-labelledby={`gf-dran-${f.id}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p id={`gf-dran-${f.id}`} className="ak-dach m-0">Du bist dran</p>
        <p className="ak-klein m-0">etwa zwei Minuten</p>
      </div>
      <p className="ak-h3 mt-2">{f.frage}</p>
      <label htmlFor={feld} className="ak-klein mt-4 block">Deine Antwort in zwei, drei Sätzen</label>
      <textarea id={feld} className="ak-feld mt-1" rows={3} maxLength={800} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="ak-klein mt-2 mb-0">{mitSatz(f.mit)} Das zählt als Teilnahme, nicht als Note.</p>
      <button type="submit" className="ak-knopf-rand mt-4" disabled={busy || !text.trim()}>{busy ? 'Wird gesendet …' : 'Antwort senden'}</button>
      {fehler && <p className="gf-fehler mt-3 mb-0" role="alert">{fehler}</p>}
    </form>
  );
}

function Einordnen({ f, neuLaden }: { f: GestellteFrage; neuLaden: () => void }) {
  const [text, setText] = useState(f.einordnung ?? '');
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState('');
  const feld = `gf-einordnen-${f.id}`;
  const speichern = async () => {
    setBusy(true); setMeldung('');
    try { await einordnen(f.id, text); setMeldung('Gespeichert. Die Ausgewählten sehen es nach ihrer eigenen Antwort.'); neuLaden(); }
    catch (e) { setMeldung((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <div className="gf-gestellt">
      <p className="ak-klein m-0 ak-zahl">Gestellt am {tag(f.created_at)} · {f.antworten.length} von {f.ausgewaehlt} haben geantwortet</p>
      <p className="mt-1 mb-0 font-semibold">{f.frage}</p>
      {f.antworten.length ? <Zitate texte={f.antworten} /> : <p className="ak-klein mt-2 mb-0">Noch keine Antwort.</p>}
      <form className="mt-4 grid gap-2" onSubmit={(e) => { e.preventDefault(); speichern(); }}>
        <label htmlFor={feld} className="ak-klein">Einordnen</label>
        <textarea id={feld} className="ak-feld" rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Zum Beispiel: Beide fragen nach dem Grund statt nach dem Alter." />
        <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || text.trim() === (f.einordnung ?? '')}>{busy ? 'Wird gespeichert …' : 'Einordnung speichern'}</button>
        {meldung && <p className="ak-klein m-0" role="status">{meldung}</p>}
      </form>
    </div>
  );
}

function FuerTrainerin({ d, lesson, neuLaden }: { d: Extract<ThemaDaten, { rolle: 'trainerin' }>; lesson: LessonContent; neuLaden: () => void }) {
  const [frage, setFrage] = useState('');
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState('');
  const n = d.gruppe.teilnehmende;
  const stellen = async () => {
    setBusy(true); setMeldung('');
    try {
      const r = await frageStellen(d.gruppe.id, lesson.id, frage);
      setFrage('');
      setMeldung(`Gestellt. ${r.ausgewaehlt} von ${r.teilnehmende} sehen die Frage jetzt in diesem Thema.`);
      neuLaden();
    } catch (e) { setMeldung((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className="ak-rahmen p-6" aria-labelledby="gf-trainerin">
      <p id="gf-trainerin" className="ak-dach m-0">Frage an die Gruppe · {d.gruppe.name}</p>
      <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (frage.trim()) stellen(); }}>
        <label htmlFor="gf-neue-frage" className="ak-klein">Deine Frage zu diesem Thema</label>
        <textarea id="gf-neue-frage" className="ak-feld" rows={2} maxLength={400} value={frage} onChange={(e) => setFrage(e.target.value)}
          placeholder="Zum Beispiel: Der Kunde will nur Kandidatinnen unter 35. Was antwortest du ihm?" />
        <p className="ak-klein m-0 ak-zahl">
          {n > 0 ? `Etwa ein Drittel bekommt sie, mindestens drei: ${auswahlGroesse(n)} von ${n}, zufällig.` : 'In der Gruppe ist noch niemand.'}
        </p>
        <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || frage.trim().length < 5 || n === 0}>
          {busy ? 'Wird gestellt …' : 'Frage an die Gruppe stellen'}
        </button>
        {meldung && <p className="ak-klein m-0" role="status">{meldung}</p>}
      </form>
      {d.fragen.length > 0 && (
        <div className="mt-6 grid gap-6">
          {d.fragen.map((f) => <Einordnen key={f.id} f={f} neuLaden={neuLaden} />)}
        </div>
      )}
    </section>
  );
}

export default function NachText({ lesson }: { lesson: LessonContent }) {
  const qc = useQueryClient();
  const { data } = useThemaFragen(lesson.id);
  const neuLaden = () => qc.invalidateQueries({ queryKey: GF_KEY });
  if (!data) return null;
  if (data.rolle === 'trainerin') return <FuerTrainerin d={data} lesson={lesson} neuLaden={neuLaden} />;
  if (!data.fragen.length) return null;
  return (
    <div className="grid gap-4">
      {data.fragen.map((f) => <DuBistDran key={f.id} f={f} trainerin={data.trainerin} neuLaden={neuLaden} />)}
    </div>
  );
}
