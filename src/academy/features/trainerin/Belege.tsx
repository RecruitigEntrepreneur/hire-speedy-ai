import { lazy, Suspense, type ComponentType } from 'react';
import { ChevronDown } from 'lucide-react';
import { featureAn } from '../index';
import { TRAINING_TITEL, kurzDatum, tagMonat, useAbgabe, useGeteiltesTraining, type Kommentar } from './daten';

// Belege lesen: ein Stück des Übungsmandats (W5) und ein geteiltes Training (W4).
// Beide Ansichten kommen lose aus ihren Ordnern: fehlt einer, steht hier ein Satz statt der Ansicht.

type Ansicht = ComponentType<{ stueck: number; inhalt: Record<string, unknown> }>;
const ansichtLader = Object.values(import.meta.glob<{ StueckAnsicht: Ansicht }>('../uebungsmandat/Ansicht.tsx'))[0];
const StueckAnsicht = ansichtLader ? lazy(() => ansichtLader().then((m) => ({ default: m.StueckAnsicht }))) : null;

// Titel der Pflichtpunkte aus dem Trainingsraum, wenn es ihn gibt
const baum = Object.values(import.meta.glob<{ PUNKTE?: { key: string; titel: string }[] }>('../training/baum.ts', { eager: true }))[0];
const PUNKT_TITEL: Record<string, string> = Object.fromEntries((baum?.PUNKTE ?? []).map((p) => [p.key, p.titel]));
const PUNKT_REIHE = (baum?.PUNKTE ?? []).map((p) => p.key);
const rang = (k: string) => { const i = PUNKT_REIHE.indexOf(k); return i < 0 ? 99 : i; };

export function Rueckmeldungen({ liste }: { liste: Kommentar[] }) {
  if (!liste.length) return null;
  return (
    <div className="grid gap-3">
      <p className="ak-klein m-0">Bisherige Rückmeldungen</p>
      <ul className="tr-faden">
        {liste.map((k) => (
          <li key={k.id}>
            <p className="ak-klein m-0"><span className="tr-autor">{k.autor}</span> · {k.rolle === 'trainerin' ? 'Trainerin' : 'Lernpartner'} · {tagMonat(k.created_at)}</p>
            <p className="tr-absatz mt-1 mb-0">{k.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ein eingereichtes Stück mit Inhalt (für die Trainerin der Gruppe geprüft). */
export function StueckLesen({ id, mitRueckmeldungen = false }: { id: string; mitRueckmeldungen?: boolean }) {
  const { data, isLoading, error } = useAbgabe(id);
  if (isLoading) return <p className="ak-klein m-0" aria-busy="true">Das Stück wird geladen …</p>;
  if (error || !data) return <p className="tr-fehler m-0" role="alert">Das Stück konnte nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  return (
    <div className="grid gap-5">
      <div className="tr-beleg-flaeche">
        {StueckAnsicht && featureAn('uebungsmandat') ? (
          <Suspense fallback={<p className="ak-klein m-0">Wird geladen …</p>}>
            <StueckAnsicht stueck={data.stueck} inhalt={data.inhalt} />
          </Suspense>
        ) : (
          <p className="ak-klein m-0">Die Ansicht des Übungsmandats ist gerade aus.</p>
        )}
      </div>
      {mitRueckmeldungen && <Rueckmeldungen liste={data.kommentare} />}
    </div>
  );
}

const STATUS_TEXT: Record<string, string> = { erfuellt: 'erfüllt', nicht: 'nicht erfüllt', kam_nicht_vor: 'kam nicht vor' };
const zeit = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

/** Ein Trainingsversuch, nur wenn die Person ihn geteilt hat (sonst sieht die Trainerin ihn nicht). */
export function TrainingLesen({ id, name }: { id: string; name: string }) {
  const { data, isLoading, error } = useGeteiltesTraining(featureAn('training') ? id : null);
  if (!featureAn('training')) return <p className="ak-klein m-0">Der Trainingsraum ist gerade aus.</p>;
  if (isLoading) return <p className="ak-klein m-0" aria-busy="true">Der Verlauf wird geladen …</p>;
  if (error) return <p className="tr-fehler m-0" role="alert">Der Verlauf konnte nicht geladen werden: {(error as Error).message}</p>;
  if (!data) {
    return (
      <p className="ak-klein m-0">
        {name} hat diesen Versuch nicht geteilt. Du siehst nur, dass es ihn gibt. Bitte sie oder ihn, ihn zu teilen.
      </p>
    );
  }
  const punkte = Object.entries(data.pflichtpunkte ?? {}).filter(([k]) => !k.startsWith('_'))
    .sort(([a], [b]) => rang(a) - rang(b)) as [string, { status?: string; grund?: string }][];
  const titel = TRAINING_TITEL[data.training_key.replace(/-\d+$/, '')] ?? data.training_key;
  return (
    <div className="tr-beleg-flaeche grid gap-4">
      <p className="ak-klein m-0">Training {titel} · Stufe {data.stufe} · {kurzDatum(data.created_at)} · geteilt</p>
      {punkte.length > 0 && (
        <ul className="ak-liste grid gap-2">
          {punkte.map(([k, p]) => (
            <li key={k} className="tr-punkt">
              <span className="font-semibold">{PUNKT_TITEL[k] ?? k}</span>
              <span className="ak-klein">{STATUS_TEXT[p?.status ?? ''] ?? p?.status ?? ''}{p?.grund ? ` · ${p.grund}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
      <details className="tr-verlauf">
        <summary><ChevronDown className="h-4 w-4 tr-pfeil" aria-hidden="true" /> Ganzes Gespräch lesen</summary>
        <ol className="mt-3 grid gap-2">
          {(data.verlauf ?? []).map((z, n) => (
            <li key={n} className="tr-verlauf-zeile">
              <span className="ak-klein ak-zahl">{zeit(z.t ?? 0)}</span>
              <span><b className="font-semibold">{z.wer === 'du' ? name : 'Herr Brandt'}:</b> {z.text}</span>
            </li>
          ))}
        </ol>
      </details>
      <p className="ak-klein m-0">Die Hinweise kommen aus festen Regeln, nicht aus einer Bewertung.</p>
    </div>
  );
}
