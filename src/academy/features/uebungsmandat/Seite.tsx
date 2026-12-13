import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Info, Library, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { useCourseState } from '../../lib/ausbildung';
import { useMeineGruppe } from '../../lib/gruppe';
import { FEATURES, featureAn } from '../index';

// Hinweise (W20) kommen über den Steckplatz `entwurf.Hinweise`, damit der Ordner `hinweise` ohne Umbau entfernt werden kann
const Hinweise = FEATURES.find((f) => f.entwurf?.Hinweise)?.entwurf?.Hinweise;
import { FALL, STUECKE, StueckInfo, stueckInfo } from './fall';
import { Inhalt, vervollstaendigen } from './inhalt';
import { vollstaendigkeit } from './pruefen';
import { Editor } from './Editoren';
import { StueckAnsicht } from './Ansicht';
import { Briefing } from './Briefing';
import {
  ANZEIGE_TEXT, Anzeige, Kommentar, Mandat, Sichtbarkeit, Status, StueckZeile, anzeige, einreichen, mandatKey, speichern,
  tagMonat, uhrzeit, useBeispiel, useMandat, weiterBearbeiten, werktageSpaeter,
} from './daten';
import './uebungsmandat.css';

// Übungsmandat (W5). Vorbilder: Trailhead und GitHub Skills (Seitenleiste mit Schritten, „Arbeit prüfen“
// nach festen Regeln mit konkretem Befund), UX-Kniffe T3. Die Prüfung nennt nur Formales und hält
// nichts auf: Einreichen geht immer. Rückmeldung gibt ein Mensch (Trainerin, später Lernpartner).

const CHIP: Record<Anzeige, string> = { offen: 'ak-chip', entwurf: 'ak-chip ak-chip-ak', eingereicht: 'ak-chip', rueckmeldung: 'ak-chip ak-chip-ak' };

function useTrainerinName() {
  const { data } = useMeineGruppe();
  return data?.mitglieder.find((m) => m.rolle === 'trainerin')?.name ?? null;
}

function useLektion(modul: number, thema: number) {
  const { data } = useCourseState();
  return data?.modules.find((m) => m.sort_order === modul)?.lessons.find((l) => l.sort_order === thema);
}

function StueckListe({ mandat, aktiv }: { mandat: Mandat; aktiv: number | null }) {
  return (
    <ol className="uebungsmandat-stuecke">
      {STUECKE.map((s) => {
        const z = mandat.stuecke.find((x) => x.stueck === s.nr);
        const a = anzeige(z, mandat.kommentare);
        return (
          <li key={s.nr}>
            <Link to={`/uebungsmandat/${s.nr}`} className="uebungsmandat-stueck-link" aria-current={aktiv === s.nr ? 'page' : undefined}>
              <span className="ak-nr" data-art={z?.status === 'angenommen' ? 'fertig' : aktiv === s.nr ? 'offen' : undefined}>
                {z?.status === 'angenommen' ? <Check strokeWidth={2.5} /> : s.nr}
              </span>
              <span className="min-w-0">
                <span className="uebungsmandat-stueck-titel">{s.titel}</span>
                <span className={`${z?.status === 'angenommen' ? 'ak-chip ak-chip-ok' : CHIP[a]} uebungsmandat-stueck-chip`}>{z?.status === 'angenommen' ? 'angenommen' : ANZEIGE_TEXT[a]}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function Uebersicht({ mandat }: { mandat: Mandat }) {
  const naechstes = STUECKE.find((s) => {
    const z = mandat.stuecke.find((x) => x.stueck === s.nr);
    return !z || z.status === 'entwurf' || z.status === 'zurueck';
  }) ?? STUECKE[0];
  return (
    <div className="grid gap-6">
      <div className="ak-karte p-6">
        <h2 className="ak-h3">So läuft das Übungsmandat</h2>
        <p className="mt-2 mb-0">Ein erfundener Kunde, eine Stelle, sieben Stücke. Jedes Modul liefert ein Stück. Du speicherst Entwürfe, prüfst die Vollständigkeit und reichst ein. Deine Trainerin gibt dir Rückmeldung, als wäre sie die Kundin.</p>
        <Link to={`/uebungsmandat/${naechstes.nr}`} className="ak-knopf mt-5">Stück {naechstes.nr}: {naechstes.titel} <ArrowRight className="h-4 w-4" /></Link>
      </div>
      <div>
        <h2 className="ak-h3">Das Briefing</h2>
        <p className="ak-klein mt-1">So kam der Auftrag vom Kunden.</p>
        <div className="mt-4"><Briefing /></div>
      </div>
    </div>
  );
}

function Leiste({ status, eingereichtAt, trainerin, rueckmeldungDa }: { status: Status | null; eingereichtAt: string | null; trainerin: string; rueckmeldungDa: boolean }) {
  const eingereicht = status === 'eingereicht' || status === 'zurueck' || status === 'angenommen';
  const schritt = rueckmeldungDa ? 2 : eingereicht ? 1 : 0;
  const bis = eingereichtAt ? tagMonat(werktageSpaeter(eingereichtAt)) : null;
  const punkte = [
    'Entwurf',
    eingereicht && eingereichtAt ? `eingereicht am ${tagMonat(eingereichtAt)}` : 'eingereicht',
    rueckmeldungDa ? `Rückmeldung von ${trainerin} da` : bis && eingereicht ? `Rückmeldung von ${trainerin} bis ${bis}` : `Rückmeldung von ${trainerin} in drei Werktagen`,
  ];
  return (
    <ol className="uebungsmandat-leiste" aria-label="Stand des Stücks">
      {punkte.map((p, n) => (
        <li key={n} data-art={n < schritt ? 'ok' : n === schritt ? 'jetzt' : undefined} aria-current={n === schritt ? 'step' : undefined}>
          {n > 0 && <span className="uebungsmandat-leiste-pfeil" aria-hidden="true">→</span>}
          <span className="uebungsmandat-leiste-schritt">{n < schritt && <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />}{p}</span>
        </li>
      ))}
    </ol>
  );
}

function Rueckmeldungen({ liste, status, wer, bis }: { liste: Kommentar[]; status: Status | null; wer: string; bis: string | null }) {
  return (
    <section className="mt-10" aria-labelledby="rueckmeldungen">
      <h3 id="rueckmeldungen" className="ak-h3">Rückmeldungen</h3>
      {liste.length === 0 ? (
        <p className="ak-klein mt-2">
          {status === 'eingereicht' && bis ? `Noch keine Rückmeldung. ${wer.charAt(0).toUpperCase() + wer.slice(1)} antwortet bis ${bis}.` : 'Rückmeldungen stehen hier, sobald du eingereicht hast.'}
        </p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {liste.map((k) => (
            <li key={k.id} className="ak-rahmen p-5">
              <p className="ak-klein m-0">{k.autor} · {k.rolle === 'trainerin' ? 'Trainerin' : 'Lernpartner'} · {tagMonat(k.created_at)}, {uhrzeit(k.created_at)}</p>
              <p className="mt-2 mb-0 whitespace-pre-line">{k.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BeispielDaneben({ id }: { id: string }) {
  const [params, setParams] = useSearchParams();
  const { data, isLoading } = useBeispiel(id);
  const zu = () => { const p = new URLSearchParams(params); p.delete('beispiel'); setParams(p, { replace: true }); };
  if (isLoading) return null;
  if (!data) return null;
  const nr = STUECKE.find((s) => s.key === data.art)?.nr;
  return (
    <details className="uebungsmandat-beispiel" open>
      <summary>
        <span className="min-w-0"><span className="ak-klein block">Beispiel zum Vergleich · {data.herkunft}</span><span className="font-semibold">{data.titel}</span></span>
      </summary>
      <div className="mt-4">{nr && <StueckAnsicht stueck={nr} inhalt={data.inhalt} />}</div>
      <button type="button" className="ak-link mt-4" onClick={zu}><X className="h-4 w-4" /> Beispiel schließen</button>
    </details>
  );
}

function StueckBereich({ info, zeile, kommentare }: { info: StueckInfo; zeile: StueckZeile | undefined; kommentare: Kommentar[] }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const trainerinName = useTrainerinName();
  const trainerin = trainerinName ?? 'deiner Trainerin'; // „Rückmeldung von …“
  const wer = trainerinName ?? 'deine Trainerin';
  const lektion = useLektion(info.lektion.modul, info.lektion.thema);

  const [inhalt, setInhalt] = useState<Inhalt>(() => vervollstaendigen(info.nr, zeile?.inhalt));
  const [sicht, setSicht] = useState<Sichtbarkeit>(zeile?.sichtbarkeit ?? 'trainerin');
  const [status, setStatus] = useState<Status | null>(zeile?.status ?? null);
  const [eingereichtAt, setEingereichtAt] = useState<string | null>(zeile?.eingereicht_at ?? null);
  const [version, setVersion] = useState(zeile?.version ?? 1);
  const [speicher, setSpeicher] = useState<{ zustand: 'ruhe' | 'wartet' | 'fehler'; zeit: string | null }>({ zustand: 'ruhe', zeit: zeile?.updated_at ?? null });
  const [geprueft, setGeprueft] = useState(false);
  const [bestaetigen, setBestaetigen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const aus = status === 'eingereicht' || status === 'angenommen';

  const geaendert = useRef(false);
  const aktuell = useRef({ inhalt, sicht });
  aktuell.current = { inhalt, sicht };
  const kette = useRef<Promise<void>>(Promise.resolve());

  const cacheSetzen = useCallback((teil: Partial<StueckZeile>) => {
    qc.setQueryData<Mandat>(mandatKey(user?.id), (alt) => {
      if (!alt) return alt;
      const da = alt.stuecke.some((s) => s.stueck === info.nr);
      const basis: StueckZeile = { id: '', stueck: info.nr, inhalt: aktuell.current.inhalt, status: 'entwurf', sichtbarkeit: aktuell.current.sicht, version: 1, eingereicht_at: null, updated_at: new Date().toISOString() };
      const stuecke = da ? alt.stuecke.map((s) => (s.stueck === info.nr ? { ...s, inhalt: aktuell.current.inhalt, ...teil } : s)) : [...alt.stuecke, { ...basis, ...teil }];
      return { ...alt, stuecke };
    });
  }, [qc, user?.id, info.nr]);

  // Speichern: nacheinander, nie zwei Aufrufe gleichzeitig
  const sichern = useCallback(() => {
    kette.current = kette.current.then(async () => {
      if (!geaendert.current) return;
      geaendert.current = false;
      try {
        const r = await speichern(info.nr, aktuell.current.inhalt, aktuell.current.sicht);
        setStatus(r.status);
        setSpeicher({ zustand: geaendert.current ? 'wartet' : 'ruhe', zeit: r.updated_at });
        cacheSetzen({ status: r.status, sichtbarkeit: aktuell.current.sicht, updated_at: r.updated_at });
      } catch {
        geaendert.current = true;
        setSpeicher((s) => ({ ...s, zustand: 'fehler' }));
      }
    });
    return kette.current;
  }, [info.nr, cacheSetzen]);

  const setze = useCallback((f: (alt: Inhalt) => Inhalt) => {
    geaendert.current = true;
    setInhalt(f);
    setSpeicher((s) => ({ ...s, zustand: 'wartet' }));
  }, []);
  const sichtWaehlen = (s: Sichtbarkeit) => { setSicht(s); if (!aus) { geaendert.current = true; setSpeicher((x) => ({ ...x, zustand: 'wartet' })); } };

  useEffect(() => {
    if (!geaendert.current) return;
    const t = setTimeout(() => { void sichern(); }, speicher.zustand === 'fehler' ? 5000 : 1200);
    return () => clearTimeout(t);
  }, [inhalt, sicht, sichern, speicher.zustand]);

  // Beim Verlassen des Stücks noch speichern
  const sichernRef = useRef(sichern);
  sichernRef.current = sichern;
  useEffect(() => () => { if (geaendert.current) void sichernRef.current(); }, []);

  const befunde = useMemo(() => (geprueft ? vollstaendigkeit(info.nr, inhalt, FALL) : null), [geprueft, info.nr, inhalt]);
  const offen = befunde?.filter((b) => b.offen).length ?? 0;

  const jetztEinreichen = async () => {
    setBusy(true); setFehler('');
    try {
      await sichern();
      if (geaendert.current) throw new Error('Der Entwurf konnte nicht gespeichert werden. Bitte versuch es gleich noch einmal.');
      const r = await einreichen(info.nr, sicht);
      setStatus(r.status); setEingereichtAt(r.eingereicht_at ?? null); setVersion(r.version); setBestaetigen(false);
      cacheSetzen({ status: r.status, eingereicht_at: r.eingereicht_at ?? null, version: r.version, sichtbarkeit: sicht, updated_at: r.updated_at });
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  const klickEinreichen = () => {
    setGeprueft(true);
    const b = vollstaendigkeit(info.nr, inhalt, FALL);
    if (b.some((x) => x.offen)) { setBestaetigen(true); return; }
    void jetztEinreichen();
  };
  const oeffnen = async () => {
    setBusy(true); setFehler('');
    try {
      const r = await weiterBearbeiten(info.nr);
      setStatus(r.status);
      cacheSetzen({ status: r.status, updated_at: r.updated_at });
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  const eigene = kommentare.filter((k) => k.stueck === info.nr);
  const seit = eingereichtAt ? new Date(eingereichtAt).getTime() : Infinity;
  const rueckmeldungDa = status === 'zurueck' || status === 'angenommen' || (status === 'eingereicht' && eigene.some((k) => new Date(k.created_at).getTime() >= seit));
  const bis = eingereichtAt ? tagMonat(werktageSpaeter(eingereichtAt)) : null;
  const beispielId = featureAn('beispiele') ? params.get('beispiel') : null;
  const mitHinweise = info.hinweise && !!Hinweise;

  const speicherText = speicher.zustand === 'fehler'
    ? 'Nicht gespeichert. Neuer Versuch in wenigen Sekunden.'
    : speicher.zustand === 'wartet'
      ? 'Wird gespeichert …'
      : speicher.zeit && status ? `Entwurf gespeichert, ${uhrzeit(speicher.zeit)}` : 'Noch nichts gespeichert.';

  return (
    <article aria-labelledby="stueck-titel">
      <p className="ak-dach">Stück {info.nr} von 7 · Modul {info.etappe + 1}</p>
      <h2 id="stueck-titel" className="ak-h2 mt-2">{info.titel}</h2>
      <p className="ak-text mt-3">{info.aufgabe}</p>
      <div className="uebungsmandat-links mt-4">
        {lektion
          ? <Link to={`/thema/${lektion.id}`} className="ak-link"><BookOpen className="h-4 w-4" /> Vorlage: Thema {info.lektion.modul}.{info.lektion.thema}</Link>
          : <span className="ak-klein">Vorlage: Thema {info.lektion.modul}.{info.lektion.thema}</span>}
        {featureAn('beispiele') && info.beispiele && <Link to={`/beispiele?art=${info.key}`} className="ak-link"><Library className="h-4 w-4" /> Beispiel ansehen</Link>}
        <details className="uebungsmandat-briefing-auf">
          <summary className="ak-link">Briefing</summary>
          <div className="mt-3"><Briefing /></div>
        </details>
      </div>

      <div className="mt-6"><Leiste status={status} eingereichtAt={eingereichtAt} trainerin={trainerin} rueckmeldungDa={rueckmeldungDa} /></div>

      {params.get('uebernommen') && !aus && (
        <div className="ak-rueck mt-6" role="status">
          <p className="m-0">Aus einem Musterbeispiel übernommen. Es gehört zu einer anderen Stelle: Passe jede Zeile an den Fall Krüger an.</p>
        </div>
      )}
      {beispielId && <div className="mt-6"><BeispielDaneben id={beispielId} /></div>}

      {aus && (
        <div className="ak-karte mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="m-0">
            <b>{status === 'angenommen' ? 'Angenommen.' : 'Eingereicht.'}</b>{' '}
            {eingereichtAt && `${tagMonat(eingereichtAt)}, ${uhrzeit(eingereichtAt)} · `}Fassung {version} · sichtbar für {sicht === 'gruppe' ? 'deine Gruppe' : 'deine Trainerin'}
          </p>
          {status === 'eingereicht' && <button type="button" className="ak-knopf-rand" onClick={oeffnen} disabled={busy}>Weiter bearbeiten</button>}
        </div>
      )}

      <div className={`mt-8 ${mitHinweise ? 'uebungsmandat-mit-hinweisen' : ''}`}>
        <div className="min-w-0"><Editor stueck={info.nr} inhalt={inhalt} setze={setze} aus={aus} /></div>
        {mitHinweise && Hinweise && <Suspense fallback={null}><div className="uebungsmandat-hinweise-platz"><Hinweise stueck={info.nr} inhalt={inhalt} fall={FALL} /></div></Suspense>}
      </div>

      {!aus && (
        <div className="uebungsmandat-aktionen">
          <p className="ak-klein m-0" role="status" aria-live="polite">{speicherText}</p>

          {befunde && (
            <div className="uebungsmandat-befund" aria-live="polite">
              <p className="m-0 font-semibold">{offen === 0 ? 'Formal ist alles da.' : `${offen} ${offen === 1 ? 'Punkt ist' : 'Punkte sind'} noch offen.`}</p>
              <ul className="mt-2 grid gap-1.5">
                {befunde.map((b, n) => (
                  <li key={n} className="uebungsmandat-befund-zeile" data-offen={b.offen}>
                    <span aria-hidden="true">{b.offen ? <Info className="h-4 w-4" /> : <Check className="h-4 w-4" />}</span>
                    <span><span className="sr-only">{b.offen ? 'Offen: ' : 'Erledigt: '}</span>{b.text}</span>
                  </li>
                ))}
              </ul>
              <p className="ak-klein mt-3 mb-0">Die Prüfung sieht nur Formales. Inhaltlich gibt dir {wer} Rückmeldung.</p>
            </div>
          )}

          <fieldset className="uebungsmandat-sicht">
            <legend className="font-semibold">Wer sieht das Stück nach dem Einreichen?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {([['gruppe', 'meine Gruppe'], ['trainerin', 'nur Trainerin']] as [Sichtbarkeit, string][]).map(([k, t]) => (
                <label key={k} className="uebungsmandat-wahl" data-an={sicht === k}>
                  <input type="radio" name={`sicht-${info.nr}`} value={k} checked={sicht === k} onChange={() => sichtWaehlen(k)} />
                  <span>{t}</span>
                </label>
              ))}
            </div>
            <p className="ak-klein mt-2 mb-0">Deine Trainerin kann auch Entwürfe lesen.</p>
          </fieldset>

          {bestaetigen && (
            <div className="ak-rahmen p-5" role="alertdialog" aria-label="Trotzdem einreichen?">
              <p className="m-0 font-semibold">{offen} {offen === 1 ? 'Punkt ist' : 'Punkte sind'} noch offen. Trotzdem einreichen?</p>
              <p className="ak-klein mt-1 mb-0">Das ist erlaubt. Die Punkte stehen oben.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="ak-knopf" onClick={jetztEinreichen} disabled={busy}>{busy ? 'Wird eingereicht …' : 'Trotzdem einreichen'}</button>
                <button type="button" className="ak-knopf-rand" onClick={() => setBestaetigen(false)}>Weiter bearbeiten</button>
              </div>
            </div>
          )}

          {fehler && <p className="m-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{fehler}</p>}

          {!bestaetigen && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="ak-knopf" onClick={klickEinreichen} disabled={busy}>{busy ? 'Wird eingereicht …' : 'Einreichen'}</button>
              <button type="button" className="ak-knopf-rand" onClick={() => setGeprueft(true)}>Vollständigkeit prüfen</button>
            </div>
          )}
        </div>
      )}
      {aus && fehler && <p className="mt-4" role="alert" style={{ color: 'var(--ak-fehler)' }}>{fehler}</p>}

      <Rueckmeldungen liste={eigene} status={status} wer={wer} bis={bis} />
    </article>
  );
}

export default function Seite() {
  const { stueck } = useParams();
  const nr = stueck ? Number(stueck) : null;
  const info = nr ? stueckInfo(nr) : undefined;
  const { data: mandat, isLoading, error } = useMandat();

  if (stueck && !info) return <Navigate to="/uebungsmandat" replace />;
  if (isLoading) return <Laden />;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-seite">
        <p className="ak-dach">Übungsmandat · erfundener Fall</p>
        <h1 className="ak-h1 mt-2 uebungsmandat-h1">{FALL.stelle}, {FALL.kunde.name}</h1>
        <p className="ak-klein mt-2">Antriebstechnik, Mittelstand, Raum Stuttgart. Alle Firmen und Personen in diesem Fall sind erfunden.</p>

        {error || !mandat ? (
          <p className="ak-text mt-8">Das Übungsmandat konnte nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>
        ) : (
          <div className="uebungsmandat-raster mt-8">
            <nav aria-label="Die sieben Stücke" className={info ? 'uebungsmandat-nur-breit' : undefined}>
              <StueckListe mandat={mandat} aktiv={info?.nr ?? null} />
            </nav>
            <div className="min-w-0">
              {info && (
                <div className="uebungsmandat-nur-schmal uebungsmandat-mobilnav">
                  <Link to="/uebungsmandat" className="ak-zurueck"><ArrowLeft className="h-4 w-4" /> Alle Stücke</Link>
                  <span className="flex gap-1">
                    {info.nr > 1 && <Link to={`/uebungsmandat/${info.nr - 1}`} className="uebungsmandat-blaettern" aria-label="Voriges Stück"><ChevronLeft className="h-5 w-5" /></Link>}
                    {info.nr < 7 && <Link to={`/uebungsmandat/${info.nr + 1}`} className="uebungsmandat-blaettern" aria-label="Nächstes Stück"><ChevronRight className="h-5 w-5" /></Link>}
                  </span>
                </div>
              )}
              {info
                ? <StueckBereich key={info.nr} info={info} zeile={mandat.stuecke.find((s) => s.stueck === info.nr)} kommentare={mandat.kommentare} />
                : <Uebersicht mandat={mandat} />}
            </div>
          </div>
        )}
      </section>
    </AcademyLayout>
  );
}
