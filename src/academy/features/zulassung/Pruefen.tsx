import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { Briefing, Lesen } from './Ansicht';
import { Stationen, StationEintrag, Urteil, ZL, bogenAbgeben, bogenSpeichern, useIstPruefer, usePruefenFall, usePruefenListe } from './daten';
import { STATIONEN, TEILE } from './teile';
import { tagMonat, terminKurz, uhr } from './zeit';
import './zulassung.css';

// W8 Prüferbogen für die zwei Prüfenden (Rolle academy_pruefer; die Seite prüft die Rolle selbst).
// Jede prüfende Person trägt allein ein und sieht den anderen Bogen nicht. Die Trainerin der Person darf
// nicht prüfen (Server: academy__zl_pruef_hindernis). Der Bescheid entsteht erst nach zwei Bögen.
// Die KI schreibt nur Protokoll, nie das Urteil: dieser Bogen hat kein KI-Feld und keinen Vorschlag.

const URTEIL_TEXT: Record<Urteil, string> = { ueber: 'über der Schwelle', unter: 'unter der Schwelle' };
const leer = (): Stationen => Object.fromEntries(STATIONEN.map((s) => [String(s.nr), { urteil: null, begruendung: '' }]));
const MEIN_BOGEN_TEXT = { offen: 'offen', entwurf: 'Entwurf', abgegeben: 'abgegeben' } as const;

function Bogen({ id }: { id: string }) {
  const qc = useQueryClient();
  const { data: f, isLoading, error } = usePruefenFall(id);
  const [st, setSt] = useState<Stationen>(leer());
  const stRef = useRef<Stationen>(leer());
  const timer = useRef<number | undefined>(undefined);
  const kette = useRef<Promise<unknown>>(Promise.resolve());
  const [stand, setStand] = useState('');
  const [fragen, setFragen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const geladen = useRef<string | null>(null);

  useEffect(() => {
    if (!f || geladen.current === f.attempt_id) return;
    geladen.current = f.attempt_id;
    const s = { ...leer(), ...(f.mein_bogen?.stationen ?? {}) };
    stRef.current = s; setSt(s);
  }, [f]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (isLoading) return <div className="ak-balken mt-8 max-w-[240px]"><i style={{ ['--wert' as string]: 0.4 }} /></div>;
  if (error || !f) return <p className="ak-text mt-6" role="alert">{error ? (error as Error).message : 'Diese Prüfung gibt es nicht.'}</p>;

  const fest = !!f.mein_bogen?.abgegeben_at || !!f.bescheid;
  const speichern = () => {
    window.clearTimeout(timer.current);
    kette.current = kette.current.then(async () => {
      try {
        const r = await bogenSpeichern(id, stRef.current);
        setStand(`Entwurf gespeichert um ${uhr(r.gespeichert_at)}`);
      } catch (e) { setStand((e as Error).message); }
    });
    return kette.current;
  };
  const setze = (nr: number, neu: Partial<StationEintrag>) => {
    stRef.current = { ...stRef.current, [String(nr)]: { ...stRef.current[String(nr)], ...neu } };
    setSt(stRef.current);
    setStand('Wird gespeichert …');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void speichern(); }, 1000);
  };
  const vollstaendig = STATIONEN.every((s) => st[String(s.nr)]?.urteil && st[String(s.nr)]?.begruendung.trim());
  const abgeben = async () => {
    setBusy(true); setFehler('');
    try {
      await speichern();
      await kette.current;
      await bogenAbgeben(id);
      await qc.invalidateQueries({ queryKey: [...ZL, 'pruefen'] });
      setFragen(false);
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <>
      <p className="ak-dach mt-6">Prüfnummer {f.pruefnummer}</p>
      <h2 className="ak-h2 mt-2">{f.name}</h2>
      <p className="ak-klein mt-2 mb-0">
        {f.fall.titel} · abgegeben am {tagMonat(f.abgegeben_at)}, {uhr(f.abgegeben_at)}
        {f.termin ? ` · Live-Prüfung ${terminKurz(f.termin)} Uhr` : ' · Live-Prüfung noch nicht gebucht'}
      </p>

      <Briefing fall={f.fall} offen={false} />
      <div className="ak-karte mt-4 p-5">
        <h3 className="ak-h3">Arbeitsprobe</h3>
        {TEILE.map((t) => (
          <details key={t.nr} className="zl-briefing mt-2">
            <summary>{t.nr} {t.titel}</summary>
            <div className="mt-2 mb-3"><Lesen nr={t.nr} inhalt={f.teile?.[String(t.nr)]?.inhalt} fall={f.fall} /></div>
          </details>
        ))}
        <p className="mt-4 mb-0 font-semibold">Wofür KI genutzt wurde</p>
        <p className="zl-text mt-1 mb-0">{f.ki_nutzung || '–'}</p>
      </div>

      <h3 className="ak-h3 mt-10">Dein Bogen</h3>
      <p className="ak-klein mt-1 mb-0">
        Du urteilst allein. Den anderen Bogen siehst du nicht. Bestanden ist nur, wenn beide Bögen alle fünf Stationen über der Schwelle sehen.
      </p>

      <ol className="ak-liste mt-4 grid gap-4">
        {STATIONEN.map((s) => {
          const e = st[String(s.nr)] ?? { urteil: null, begruendung: '' };
          return (
            <li key={s.nr}>
              <fieldset className="zl-station" disabled={fest}>
                <legend className="font-semibold">{s.nr} {s.titel}</legend>
                <p className="ak-klein mt-1 mb-0">{s.text}</p>
                <div className="zl-urteile mt-3" role="radiogroup" aria-label={`Urteil zu Station ${s.nr}`}>
                  {(['ueber', 'unter'] as Urteil[]).map((u) => (
                    <button key={u} type="button" role="radio" aria-checked={e.urteil === u} className="ak-option"
                      data-art={e.urteil === u ? 'gewaehlt' : undefined} onClick={() => setze(s.nr, { urteil: u })}>
                      <span className="ak-haken" data-form="rund" data-an={e.urteil === u}>{e.urteil === u && <Check className="h-3.5 w-3.5" />}</span>
                      {URTEIL_TEXT[u]}
                    </button>
                  ))}
                </div>
                <label className="ak-klein mt-3 block" htmlFor={`begr-${s.nr}`}>Begründung (geht an die Person)</label>
                <textarea id={`begr-${s.nr}`} className="ak-feld mt-1" rows={3} value={e.begruendung}
                  onChange={(ev) => setze(s.nr, { begruendung: ev.target.value })} />
              </fieldset>
            </li>
          );
        })}
      </ol>

      {f.bescheid ? (
        <div className="ak-karte mt-6 p-6" role="status">
          <p className="m-0 font-semibold">Bescheid vom {tagMonat(f.bescheid.entschieden_at)}: {f.bescheid.ergebnis === 'bestanden' ? 'bestanden' : 'noch nicht bestanden'}</p>
        </div>
      ) : f.mein_bogen?.abgegeben_at ? (
        <div className="ak-karte mt-6 p-6" role="status">
          <p className="ak-stempel m-0"><Check className="h-5 w-5" /> Dein Bogen ist abgegeben</p>
          <p className="ak-klein mt-1 mb-0">am {tagMonat(f.mein_bogen.abgegeben_at)}, {uhr(f.mein_bogen.abgegeben_at)}. Der Bescheid entsteht, sobald der zweite Bogen da ist.</p>
        </div>
      ) : (
        <div className="ak-rahmen mt-6 p-6">
          {stand && <p className="ak-klein m-0" role="status">{stand}</p>}
          <p className="ak-klein mt-1 mb-0">Abgeben geht ab Beginn der Live-Prüfung. Danach lässt sich der Bogen nicht mehr ändern.</p>
          {!fragen ? (
            <button type="button" className="ak-knopf mt-4" disabled={!vollstaendig} onClick={() => setFragen(true)}>Bogen abgeben</button>
          ) : (
            <div className="ak-karte mt-4 p-5" role="alertdialog" aria-label="Bogen abgeben">
              <p className="m-0 font-semibold">Bogen endgültig abgeben?</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="ak-knopf" onClick={abgeben} disabled={busy}>{busy ? 'Wird abgegeben …' : 'Ja, abgeben'}</button>
                <button type="button" className="ak-knopf-rand" onClick={() => setFragen(false)} disabled={busy}>Abbrechen</button>
              </div>
            </div>
          )}
          {fehler && <p className="mt-3 mb-0" role="alert">{fehler}</p>}
        </div>
      )}
    </>
  );
}

export default function PruefenSeite() {
  const { data: ist, isLoading } = useIstPruefer();
  const [params, setParams] = useSearchParams();
  const id = params.get('a');
  const { data: liste, error } = usePruefenListe(!!ist);

  if (isLoading) return <Laden />;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        {id ? (
          <button type="button" className="ak-zurueck zl-zurueck" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={() => setParams({})}>
            <ArrowLeft className="h-4 w-4" /> Alle Prüfungen
          </button>
        ) : (
          <Link to="/zulassung" className="ak-zurueck zl-zurueck"><ArrowLeft className="h-4 w-4" /> Zulassung</Link>
        )}
        {!id && (
          <>
            <p className="ak-dach mt-6">Prüfen</p>
            <h1 className="ak-h1 mt-2">Prüferbogen</h1>
          </>
        )}

        {!ist ? (
          <p className="ak-text mt-6">Diese Seite ist nur für Prüfende.</p>
        ) : id ? (
          <Bogen key={id} id={id} />
        ) : (
          <>
            <p className="ak-text mt-4">Je Station: über oder unter der Schwelle, mit Begründung. Der Bescheid entsteht, wenn beide Bögen abgegeben sind.</p>
            <p className="ak-klein mt-2 mb-0">Die KI schreibt höchstens Protokoll. Das Urteil schreibst du.</p>
            {error && <p className="mt-4" role="alert">{(error as Error).message}</p>}
            {liste && liste.length === 0 && <p className="ak-text mt-8">Gerade wartet keine Prüfung auf dich.</p>}
            <ul className="ak-liste mt-6">
              {(liste ?? []).map((z) => (
                <li key={z.attempt_id}>
                  <button type="button" className="ak-zeile grid-cols-[minmax(0,1fr)_auto]" onClick={() => setParams({ a: z.attempt_id })}>
                    <span className="min-w-0">
                      <span className="ak-zeile-titel block">{z.pruefnummer} · {z.name}</span>
                      <span className="ak-klein mt-1 block">{z.fall}</span>
                      <span className="ak-klein block">
                        {z.termin ? `Live-Prüfung ${terminKurz(z.termin)} Uhr` : 'Live-Prüfung noch nicht gebucht'}
                        {z.entschieden ? ' · Bescheid steht' : ` · ${z.boegen_abgegeben} von 2 Bögen abgegeben`}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={`ak-chip ${z.mein_bogen === 'abgegeben' ? 'ak-chip-ok' : ''}`}>{MEIN_BOGEN_TEXT[z.mein_bogen]}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
