import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { db, type MeineGruppe } from '../../lib/gruppe';
import {
  ablaufText, isoTag, partnerZuordnen, posten, reflexionFrageSetzen, rundeLoeschen, rundeSpeichern, terminText, trainerinVon, uhr,
  type Raum, type Runde, type RundeEingabe,
} from './daten';

// Bedienung der Trainerin direkt auf der Gruppenseite: schlicht, in Rahmen-Karten.
// Jede Aktion prüft die Datenbank noch einmal (Trainerin genau dieser Gruppe).

interface Form extends Omit<RundeEingabe, 'recording_min'> { recording_min: string }

const zwei = (n: number) => String(n).padStart(2, '0');
function plus90(von: string) {
  const [h, m] = von.split(':').map(Number);
  const t = Math.min(23 * 60 + 59, h * 60 + m + 90);
  return `${zwei(Math.floor(t / 60))}:${zwei(t % 60)}`;
}
function neueRunde(runden: Runde[], liveTime: string | null): Form {
  const letzte = runden[runden.length - 1];
  const von = letzte ? uhr(letzte.starts_at) : (liveTime?.slice(0, 5) ?? '18:00');
  return {
    id: null, nr: (letzte?.nr ?? 0) + 1, titel: '',
    tag: letzte ? isoTag(new Date(Date.parse(letzte.starts_at) + 7 * 86_400_000)) : isoTag(new Date()),
    von, bis: letzte ? uhr(letzte.ends_at) : plus90(von),
    ablauf: '', join_url: '', recording_url: '', recording_min: '', folien_url: '', nacharbeit: '', nacharbeit_bis: '',
  };
}
const ausRunde = (r: Runde): Form => ({
  id: r.id, nr: r.nr, titel: r.titel, tag: isoTag(r.starts_at), von: uhr(r.starts_at), bis: uhr(r.ends_at),
  ablauf: r.ablauf ?? '', join_url: r.join_url ?? '', recording_url: r.recording_url ?? '',
  recording_min: r.recording_min ? String(r.recording_min) : '', folien_url: r.folien_url ?? '',
  nacharbeit: r.nacharbeit ?? '', nacharbeit_bis: r.nacharbeit_bis ?? '',
});

function Meldung({ ok, fehler }: { ok: string; fehler: string }) {
  if (fehler) return <p className="gr-fehler mt-3 mb-0" role="alert">{fehler}</p>;
  if (ok) return <p className="ak-klein mt-3 mb-0" role="status">{ok}</p>;
  return null;
}

function Ankuendigung({ neuLaden }: { neuLaden: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState('');
  const [fehler, setFehler] = useState('');
  const senden = async () => {
    setBusy(true); setFehler(''); setOk('');
    try { await posten('ankuendigung', text); setText(''); setOk('Gesendet. Steht jetzt im Kanal „Ankündigungen“.'); neuLaden(); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <form className="ak-rahmen grid content-start gap-3 p-5" onSubmit={(e) => { e.preventDefault(); if (text.trim()) senden(); }}>
      <h3 className="ak-h3">Ankündigung schreiben</h3>
      <label htmlFor="gr-ank" className="ak-klein">Text an die ganze Gruppe</label>
      <textarea id="gr-ank" className="ak-feld" rows={3} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      {/* ◆ Später: Ankündigungen zusätzlich per Mail an die Gruppe (Versand noch nicht gebaut). */}
      <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || !text.trim()}>{busy ? 'Wird gesendet …' : 'Ankündigung senden'}</button>
      <Meldung ok={ok} fehler={fehler} />
    </form>
  );
}

function RundeBearbeiten({ raum, mg, neuLaden }: { raum: Raum; mg: MeineGruppe; neuLaden: () => void }) {
  const [wahl, setWahl] = useState<string>('neu');
  const [f, setF] = useState<Form>(() => neueRunde(raum.runden, mg.gruppe.live_time));
  const [loeschenFrage, setLoeschenFrage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState('');
  const [fehler, setFehler] = useState('');
  const trainerin = trainerinVon(mg.mitglieder)?.name ?? null;
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: k === 'nr' ? Number(e.target.value) : e.target.value }));

  const waehlen = (id: string) => {
    setWahl(id); setOk(''); setFehler(''); setLoeschenFrage(false);
    const r = raum.runden.find((x) => x.id === id);
    setF(r ? ausRunde(r) : neueRunde(raum.runden, mg.gruppe.live_time));
  };
  const speichern = async () => {
    setBusy(true); setOk(''); setFehler('');
    try {
      const id = await rundeSpeichern(raum.gruppe_id, { ...f, recording_min: f.recording_min ? Number(f.recording_min) : null });
      setWahl(id); setF((x) => ({ ...x, id }));
      setOk('Gespeichert.');
      neuLaden();
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  const loeschen = async () => {
    if (!f.id) return;
    setBusy(true); setFehler('');
    try { await rundeLoeschen(f.id); setOk('Runde gelöscht.'); setWahl('neu'); setF(neueRunde(raum.runden.filter((r) => r.id !== f.id), mg.gruppe.live_time)); neuLaden(); }
    catch (e) { setFehler((e as Error).message); } finally { setBusy(false); setLoeschenFrage(false); }
  };
  const feld = (k: keyof Form, label: string, typ = 'text', extra: Record<string, unknown> = {}) => (
    <label className="gr-feld">
      <span className="ak-klein">{label}</span>
      <input className="ak-feld" type={typ} value={String(f[k] ?? '')} onChange={set(k)} {...extra} />
    </label>
  );

  return (
    <form className="ak-rahmen grid content-start gap-3 p-5" onSubmit={(e) => { e.preventDefault(); speichern(); }}>
      <h3 className="ak-h3">Runde anlegen oder bearbeiten</h3>
      <label className="gr-feld">
        <span className="ak-klein">Runde</span>
        <select className="ak-auswahl" value={wahl} onChange={(e) => waehlen(e.target.value)}>
          <option value="neu">Neue Runde</option>
          {raum.runden.map((r) => <option key={r.id} value={r.id}>Live-Runde {r.nr} · {terminText(r)}</option>)}
        </select>
      </label>
      <div className="gr-felder-4">
        {feld('nr', 'Nr.', 'number', { min: 1, max: 99, required: true })}
        {feld('tag', 'Datum', 'date', { required: true })}
        {feld('von', 'Beginn', 'time', { required: true })}
        {feld('bis', 'Ende', 'time', { required: true })}
      </div>
      {feld('titel', 'Thema', 'text', { required: true, maxLength: 160, placeholder: 'Suchstrings live verbessern' })}
      {feld('ablauf', 'Ablauf', 'text', { maxLength: 400, placeholder: ablaufText({ ablauf: null }, trainerin) })}
      {/* ◆ Später: Teams-Besprechung per Microsoft-Graph-Schnittstelle anlegen, dann kommt der Link von dort. */}
      {feld('join_url', 'Link zum Beitreten (Teams)', 'url', { placeholder: 'https://teams.microsoft.com/…' })}
      <div className="gr-felder-2">
        {/* ◆ Später: Aufzeichnung in Supabase Storage, spätestens 72 Stunden nach der Runde. */}
        {feld('recording_url', 'Aufzeichnung (Link)', 'url', { placeholder: 'https://…' })}
        {feld('recording_min', 'Länge in Minuten', 'number', { min: 1, max: 600 })}
      </div>
      {feld('folien_url', 'Folien (Link)', 'url', { placeholder: 'https://…' })}
      <div className="gr-felder-2">
        {feld('nacharbeit', 'Nacharbeit', 'text', { maxLength: 600 })}
        {feld('nacharbeit_bis', 'Nacharbeit bis', 'date')}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="ak-knopf-rand" disabled={busy}>{busy ? 'Wird gespeichert …' : 'Runde speichern'}</button>
        {f.id && !loeschenFrage && <button type="button" className="ak-link gr-link gr-leise" onClick={() => setLoeschenFrage(true)}>Runde löschen</button>}
      </div>
      {loeschenFrage && (
        <div role="alertdialog" aria-labelledby="gr-loeschen-frage" className="grid gap-2">
          <p id="gr-loeschen-frage" className="m-0">Live-Runde {f.nr} wirklich löschen? Das geht nicht rückgängig.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ak-knopf-rand gr-gefahr" disabled={busy} onClick={loeschen}>Ja, löschen</button>
            <button type="button" className="ak-knopf-rand" onClick={() => setLoeschenFrage(false)}>Behalten</button>
          </div>
        </div>
      )}
      <Meldung ok={ok} fehler={fehler} />
    </form>
  );
}

function Lernpartner({ raum, mg, neuLaden }: { raum: Raum; mg: MeineGruppe; neuLaden: () => void }) {
  const qc = useQueryClient();
  const [fehler, setFehler] = useState('');
  const [ok, setOk] = useState('');
  const paare = useQuery({
    queryKey: ['academy', 'gruppe-paare', raum.gruppe_id],
    queryFn: async (): Promise<Record<string, string | null>> => {
      const { data, error } = await db.from('academy_group_members').select('user_id,partner_user_id').eq('group_id', raum.gruppe_id);
      if (error) throw new Error(error.message);
      return Object.fromEntries((data ?? []).map((m: { user_id: string; partner_user_id: string | null }) => [m.user_id, m.partner_user_id]));
    },
  });
  const leute = useMemo(() => mg.mitglieder.filter((m) => m.rolle === 'teilnehmer').sort((a, b) => a.name.localeCompare(b.name, 'de')), [mg.mitglieder]);
  const zuordnen = async (user: string, partner: string) => {
    setFehler(''); setOk('');
    try {
      await partnerZuordnen(raum.gruppe_id, user, partner || null);
      await paare.refetch();
      qc.invalidateQueries({ queryKey: ['academy', 'gruppe'] });
      neuLaden();
      setOk('Gespeichert. Beide sehen es sofort.');
    } catch (e) { setFehler((e as Error).message); }
  };
  return (
    <div className="ak-rahmen grid content-start gap-3 p-5">
      <h3 className="ak-h3">Lernpartner zuordnen</h3>
      <p className="ak-klein m-0">Immer zu zweit. Wer neu zugeordnet wird, verliert den alten Partner.</p>
      {leute.length < 2 ? <p className="ak-klein m-0">Dafür braucht die Gruppe mindestens zwei Teilnehmende.</p> : (
        <ul className="ak-liste">
          {leute.map((m) => (
            <li key={m.user_id} className="gr-paar">
              <label htmlFor={`gr-paar-${m.user_id}`} className="min-w-0">{m.name}</label>
              <select id={`gr-paar-${m.user_id}`} className="ak-auswahl" value={paare.data?.[m.user_id] ?? ''} disabled={!paare.data}
                onChange={(e) => zuordnen(m.user_id, e.target.value)}>
                <option value="">kein Lernpartner</option>
                {leute.filter((x) => x.user_id !== m.user_id).map((x) => <option key={x.user_id} value={x.user_id}>{x.name}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}
      <Meldung ok={ok} fehler={fehler} />
    </div>
  );
}

function ReflexionsFragen({ raum, neuLaden }: { raum: Raum; neuLaden: () => void }) {
  const [fragen, setFragen] = useState<Record<number, string>>(() => Object.fromEntries(raum.reflexionen.map((r) => [r.woche, r.frage])));
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState('');
  const [fehler, setFehler] = useState('');
  const speichern = async () => {
    setBusy(true); setOk(''); setFehler('');
    try {
      for (const r of raum.reflexionen) {
        if ((fragen[r.woche] ?? '').trim() !== r.frage) await reflexionFrageSetzen(raum.gruppe_id, r.woche, fragen[r.woche]);
      }
      setOk('Gespeichert.');
      neuLaden();
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="ak-rahmen grid content-start gap-3 p-5" onSubmit={(e) => { e.preventDefault(); speichern(); }}>
      <h3 className="ak-h3">Fragen der Reflexionen</h3>
      {raum.reflexionen.map((r) => (
        <label key={r.woche} className="gr-feld">
          <span className="ak-klein">Woche {r.woche}</span>
          <textarea className="ak-feld" rows={2} maxLength={300} value={fragen[r.woche] ?? ''} onChange={(e) => setFragen((x) => ({ ...x, [r.woche]: e.target.value }))} />
        </label>
      ))}
      <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy}>{busy ? 'Wird gespeichert …' : 'Fragen speichern'}</button>
      <Meldung ok={ok} fehler={fehler} />
    </form>
  );
}

export function TrainerinBereich({ raum, mg, neuLaden }: { raum: Raum; mg: MeineGruppe; neuLaden: () => void }) {
  return (
    <section className="mt-14" aria-labelledby="gr-trainerin">
      <h2 id="gr-trainerin" className="ak-h2">Für dich als Trainerin</h2>
      <p className="ak-klein mt-1">Diesen Bereich sehen nur Trainerinnen.</p>
      <div className="gr-trainerin-raster mt-6">
        <Ankuendigung neuLaden={neuLaden} />
        <Lernpartner raum={raum} mg={mg} neuLaden={neuLaden} />
        <RundeBearbeiten raum={raum} mg={mg} neuLaden={neuLaden} />
        <ReflexionsFragen raum={raum} neuLaden={neuLaden} />
      </div>
    </section>
  );
}
