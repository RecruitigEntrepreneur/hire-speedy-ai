import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { useMeineGruppe } from '../../lib/gruppe';
import { NACHRICHTEN_KEY, gelesen, tagMonat, useGeleseneNachrichten, useMeineNachrichten, vorname } from './daten';
import './trainerin.css';

// W10 · Deine Nachrichten: was die Trainerin dir direkt schreibt. Nur du siehst sie, ohne Zähler und ohne
// Hinweis an andere. „Gelesen“ nimmt die Nachricht aus „Heute“; sie bleibt hier unter „Gelesen“ stehen.
export default function Nachrichten() {
  const qc = useQueryClient();
  const { data: offen, isLoading, error } = useMeineNachrichten();
  const { data: alt } = useGeleseneNachrichten();
  const { data: mg } = useMeineGruppe();
  const [busy, setBusy] = useState<string | null>(null);
  const [fehler, setFehler] = useState('');

  if (isLoading) return <Laden />;

  const nameVon = (id: string) => vorname(mg?.mitglieder.find((m) => m.user_id === id)?.name) || 'deiner Trainerin';
  const weg = async (id: string) => {
    setBusy(id); setFehler('');
    try { await gelesen(id); await qc.invalidateQueries({ queryKey: NACHRICHTEN_KEY }); }
    catch (e) { setFehler((e as Error).message); }
    finally { setBusy(null); }
  };

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Nachrichten</p>
        <h1 className="ak-h1 mt-2">Deine Nachrichten</h1>
        <p className="ak-text ak-leise mt-3">Von deiner Trainerin. Nur du siehst sie.</p>

        {error ? (
          <p className="ak-text mt-8" role="alert">Die Nachrichten konnten nicht geladen werden: {(error as Error).message}</p>
        ) : !offen?.length ? (
          <p className="ak-text mt-8">Gerade ist keine neue Nachricht da.</p>
        ) : (
          <ul className="ak-liste mt-8 grid gap-3 p-0">
            {offen.map((n) => (
              <li key={n.id} className="ak-karte grid gap-3 p-6">
                <p className="ak-klein m-0">Von {vorname(n.von) || 'deiner Trainerin'} · {tagMonat(n.created_at)}</p>
                <p className="ak-text tr-absatz m-0">{n.text}</p>
                <button type="button" className="ak-knopf-rand justify-self-start" disabled={busy === n.id} onClick={() => weg(n.id)}>
                  {busy === n.id ? 'Wird gespeichert …' : 'Gelesen'}
                </button>
              </li>
            ))}
          </ul>
        )}
        {fehler && <p className="tr-fehler mt-3 mb-0" role="alert">{fehler}</p>}

        {!!alt?.length && (
          <section className="mt-12" aria-labelledby="tr-gelesen">
            <h2 id="tr-gelesen" className="ak-h3">Gelesen</h2>
            <ul className="ak-liste mt-2 p-0">
              {alt.map((n) => (
                <li key={n.id} className="ak-zeile">
                  <div className="min-w-0">
                    <p className="ak-klein m-0">Von {nameVon(n.von)} · {tagMonat(n.created_at)}</p>
                    <p className="tr-absatz mt-1 mb-0">{n.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </section>
    </AcademyLayout>
  );
}
