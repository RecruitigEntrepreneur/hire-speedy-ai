import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Meldung } from './Rahmen';
import { TR, nachrichtSenden, seitText, tagMonat, useGesendet, useUebersicht, vorname, type Person, type TrGruppe } from './daten';

// Bereich „Nicht aktiv“: Wer seit sieben Tagen nichts gemacht hat, bekommt ein Angebot statt Druck.
// Eine kleine Direktnachricht der Trainerin; die Person sieht sie auf ihrem Lernweg. Keine Sperre,
// kein Hinweis an andere (Vorbild HubSpot: die Erinnerung geht an die Trainerin, nicht an die Gruppe).

const vorschlag = (name: string) =>
  `Hallo ${vorname(name) || name}, wie läuft es bei dir? Wenn dir etwas im Weg steht, sag mir Bescheid. Wir finden einen Weg.`;

export function NachrichtForm({ gruppe, p, vorlage = true }: { gruppe: string; p: Pick<Person, 'user_id' | 'name'>; vorlage?: boolean }) {
  const qc = useQueryClient();
  const [text, setText] = useState(vorlage ? vorschlag(p.name) : '');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState('');
  const [fehler, setFehler] = useState('');
  const feld = `tr-dm-${p.user_id}`;
  const senden = async () => {
    setBusy(true); setFehler(''); setOk('');
    try {
      await nachrichtSenden(gruppe, p.user_id, text);
      setText('');
      setOk(`Gesendet. ${vorname(p.name) || p.name} sieht sie auf dem Lernweg.`);
      await qc.invalidateQueries({ queryKey: [...TR, 'gesendet', gruppe] });
    } catch (e) { setFehler((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) senden(); }}>
      <label htmlFor={feld} className="ak-klein">Nachricht an {vorname(p.name) || p.name}</label>
      <textarea id={feld} className="ak-feld" rows={3} maxLength={2000} value={text} onChange={(e) => { setText(e.target.value); setOk(''); }} />
      <button type="submit" className="ak-knopf-rand justify-self-start" disabled={busy || !text.trim()}>{busy ? 'Wird gesendet …' : 'Nachricht senden'}</button>
      <Meldung ok={ok} fehler={fehler} />
    </form>
  );
}

function Gesendet({ g, namen }: { g: TrGruppe; namen: Map<string, string> }) {
  const { data } = useGesendet(g.id);
  if (!data?.length) return null;
  return (
    <section aria-labelledby="tr-gesendet" className="grid gap-3">
      <h3 id="tr-gesendet" className="ak-h3">Deine Nachrichten</h3>
      <ul className="ak-liste">
        {data.map((n) => (
          <li key={n.id} className="ak-zeile tr-gesendet">
            <div className="min-w-0">
              <p className="ak-klein m-0">An {namen.get(n.an) ?? 'eine Person'} · {tagMonat(n.created_at)} · {n.gelesen_at ? `gelesen am ${tagMonat(n.gelesen_at)}` : 'noch nicht gelesen'}</p>
              <p className="tr-absatz mt-1 mb-0">{n.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NichtAktivBereich({ g, mit }: { g: TrGruppe; mit: (p: string) => string }) {
  const { data: u, isLoading, error } = useUebersicht(g.id);
  if (isLoading) return <p className="ak-klein" aria-busy="true">Wird geladen …</p>;
  if (error || !u) return <p className="ak-text" role="alert">Die Gruppe konnte nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  const leute = u.leute.filter((p) => p.nicht_aktiv).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const namen = new Map(u.leute.map((p) => [p.user_id, p.name]));
  return (
    <div className="grid gap-10">
      <div>
        <h2 className="ak-h2">Nicht aktiv</h2>
        <p className="ak-text mt-3 mb-0">Seit {u.schwelle_tage} Tagen oder länger nichts gemacht. Ein Angebot hilft mehr als Druck.</p>
        <p className="ak-klein mt-2 mb-0">Keine Sperre. Nur die Person sieht deine Nachricht, sonst niemand.</p>
      </div>
      {leute.length === 0 ? (
        <p className="ak-text ak-leise m-0">Alle waren in den letzten {u.schwelle_tage} Tagen aktiv.</p>
      ) : (
        <ul className="ak-liste grid gap-3">
          {leute.map((p) => (
            <li key={p.user_id} className="ak-rahmen p-5 grid gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className="m-0 font-semibold">{p.name}</p>
                <Link to={mit(`/trainerin/person/${p.user_id}`)} className="ak-link tr-link">Zur Person</Link>
              </div>
              <p className="ak-klein m-0">
                {p.zuletzt_aktiv ? `${seitText(p.tage_inaktiv)} nicht aktiv` : `noch nichts gemacht · ${seitText(p.tage_inaktiv)} in der Gruppe`}
              </p>
              <NachrichtForm gruppe={g.id} p={p} />
            </li>
          ))}
        </ul>
      )}
      <Gesendet g={g} namen={namen} />
    </div>
  );
}
