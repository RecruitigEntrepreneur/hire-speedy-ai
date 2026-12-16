import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronDown, Minus, PhoneOff, RotateCcw, Share2, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout } from '../../components/AcademyLayout';
import { useMeineGruppe } from '../../lib/gruppe';
import { PUNKTE, TRAININGS, Training } from './baum';
import { PunktErgebnis, Schritt, abspielen, auswerten, zeit } from './auswertung';
import { teilen, versuchSpeichern, versucheKey } from './daten';
import './training.css';

// Trainingsraum (W4): ein Rollenspiel in drei Teilen. Vorher (Lage, Ziel, Pflichtpunkte) · Während
// (ruhige Anrufansicht, simulierte Sprechzeit, keine Korrektur) · Danach (Hinweise mit Zitat und
// Zeitmarke, drei Zustände, „Ab hier neu spielen“). Vorbilder: Exec, Mursion, Duolingo Video Call (T1, T2).
//
// SPRACH-KI (später): Hier ersetzt ein Echtzeit-Sprachgespräch den festen Gesprächsbaum. Ablauf:
// Edge Function stellt ein kurzlebiges Token aus (nur für diese Sitzung, wenige Minuten gültig),
// der Browser spricht direkt mit dem Sprachmodell; die KI spielt nur Herrn Brandt nach seiner Akte.
// Dann ändert sich das Band zu „Übung · Die KI spielt nur den Kandidaten“. Die Pflichtpunkte bleiben
// Hinweise, nie eine Note; keine Auswertung von Stimme, Mimik oder Stimmung (EU AI Act Art. 5).
// Erst nach Entscheidung über Anbieter, Auftragsverarbeitung und Aufnahme-Einwilligung (◆).
const BAND = 'Übung · Es wird niemand angerufen';

type Phase = 'vorher' | 'gespraech' | 'danach';
const STATUS_TEXT: Record<PunktErgebnis['status'], string> = { erfuellt: 'erfüllt', nicht: 'nicht erfüllt', kam_nicht_vor: 'kam nicht vor' };

function useName() {
  const { user } = useAuth();
  const voll = (user?.user_metadata?.full_name as string | undefined)?.trim();
  return voll || '[dein Name]';
}

function Persona({ tr }: { tr: Training }) {
  return (
    <div className="training-persona">
      <span className="training-bild" aria-hidden="true">HB</span>
      <div className="min-w-0">
        <p className="m-0 font-semibold">Herr Brandt</p>
        <p className="ak-klein m-0">Vertriebsleiter bei einem Antriebshersteller · Großraumbüro, wenig Zeit · Haltung: {tr.haltung}</p>
        <p className="ak-klein m-0 mt-1"><span className="ak-chip training-etikett">Erfundene Person · festes Drehbuch</span></p>
      </div>
    </div>
  );
}

function Vorher({ tr, los }: { tr: Training; los: () => void }) {
  return (
    <div className="grid gap-6">
      <div className="ak-karte p-6">
        <Persona tr={tr} />
        <p className="mt-5 mb-0">{tr.lage}</p>
        <p className="mt-3 mb-0"><b>Dein Ziel:</b> Interesse klären und einen Termin nach Feierabend vereinbaren. Höchstens drei Minuten.</p>
      </div>
      <div>
        <h2 className="ak-h3">Darauf achten wir</h2>
        <ul className="training-punkte mt-3">
          {PUNKTE.map((p) => <li key={p.key}>{p.titel}</li>)}
        </ul>
        <p className="ak-klein mt-3">Du wählst je Zug einen von zwei oder drei Sätzen. Jeder Satz zählt Sprechzeit. {tr.spickzettel ? 'Ein Spickzettel hakt während des Gesprächs mit.' : 'Während des Gesprächs siehst du nur Stichworte.'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="ak-knopf" onClick={los}>Gespräch starten</button>
        <span className="ak-klein">Nur du siehst diesen Versuch, bis du ihn teilst.</span>
      </div>
    </div>
  );
}

function Spickzettel({ tr, ergebnis }: { tr: Training; ergebnis: Record<string, PunktErgebnis> }) {
  return (
    <aside className="training-spick" aria-label={tr.spickzettel ? 'Spickzettel' : 'Stichworte'}>
      <p className="m-0 font-semibold">{tr.spickzettel ? 'Spickzettel' : 'Stichworte'}</p>
      <ul className="mt-2 grid gap-1.5">
        {PUNKTE.map((p) => {
          const ok = tr.spickzettel && ergebnis[p.key]?.status === 'erfuellt';
          return (
            <li key={p.key} className="training-spick-zeile" data-ok={ok || undefined}>
              <span aria-hidden="true">{ok ? <Check className="h-4 w-4" /> : <span className="training-spick-punkt" />}</span>
              <span>{p.titel}{ok && <span className="sr-only">, erledigt</span>}</span>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function RaumInhalt({ tr }: { tr: Training }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const name = useName();
  const { data: gruppe } = useMeineGruppe();
  const [phase, setPhase] = useState<Phase>('vorher');
  const [schritte, setSchritte] = useState<Schritt[]>([]);
  const [wartet, setWartet] = useState(false);
  const [einstieg, setEinstieg] = useState<{ t: number; satz: string } | null>(null);
  const [duAufgelegt, setDuAufgelegt] = useState(false);
  const [versuchId, setVersuchId] = useState<string | null>(null);
  const [speicherFehler, setSpeicherFehler] = useState('');
  const [geteilt, setGeteilt] = useState(false);
  const [teilFehler, setTeilFehler] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const chatEnde = useRef<HTMLDivElement>(null);
  const kopf = useRef<HTMLHeadingElement>(null);

  const lauf = useMemo(() => abspielen(tr, schritte, name), [tr, schritte, name]);
  const ergebnis = useMemo(() => auswerten(tr, schritte, name), [tr, schritte, name]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { chatEnde.current?.scrollIntoView({ block: 'nearest' }); }, [schritte.length, wartet]);

  // Während Herr Brandt „spricht“, steht seine Antwort noch nicht da
  const sichtbar = wartet ? lauf.zeilen.slice(0, -1) : lauf.zeilen;
  const uhr = wartet ? lauf.zeilen[lauf.zeilen.length - 1].t : lauf.dauer;

  const starten = (ab: Schritt[], mitEinstieg: boolean) => {
    clearTimeout(timer.current);
    const vorher = abspielen(tr, ab, name);
    const letzte = [...vorher.zeilen].reverse().find((z) => z.wer === 'brandt');
    setEinstieg(mitEinstieg && letzte ? { t: vorher.dauer, satz: letzte.text } : null);
    setSchritte(ab); setWartet(false); setDuAufgelegt(false);
    setVersuchId(null); setSpeicherFehler(''); setGeteilt(false); setTeilFehler('');
    setPhase('gespraech');
    window.scrollTo(0, 0);
  };

  const waehlen = (i: number) => {
    if (!lauf.zug || wartet) return;
    const zug = lauf.zug;
    setSchritte((s) => [...s, { zug, wahl: i }]);
    setWartet(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setWartet(false), 700);
  };

  const speichern = async (ab: Schritt[], vonDir: boolean) => {
    const l = abspielen(tr, ab, name);
    const e = auswerten(tr, ab, name);
    const verlauf = l.zeilen.map((z) => (z.schritt !== undefined
      ? { wer: z.wer, text: z.text, t: z.t, zug: ab[z.schritt].zug, wahl: ab[z.schritt].wahl, guete: z.guete }
      : { wer: z.wer, text: z.text, t: z.t }));
    try {
      const r = await versuchSpeichern({
        training_key: tr.training, stufe: tr.stufe, verlauf,
        pflichtpunkte: { ...e, _dauer: l.dauer, _ende: vonDir ? 'du_aufgelegt' : l.ende ?? 'offen' },
      });
      setVersuchId(r.id);
      qc.invalidateQueries({ queryKey: versucheKey(user?.id) });
    } catch (err) { setSpeicherFehler((err as Error).message); }
  };

  const beenden = (vonDir: boolean) => {
    clearTimeout(timer.current);
    setWartet(false);
    setDuAufgelegt(vonDir);
    setPhase('danach');
    window.scrollTo(0, 0);
    void speichern(schritte, vonDir);
  };
  useEffect(() => { if (phase === 'danach') kopf.current?.focus(); }, [phase]);

  const mitPartner = async () => {
    if (!versuchId) return;
    setTeilFehler('');
    try { await teilen(versuchId); setGeteilt(true); qc.invalidateQueries({ queryKey: versucheKey(user?.id) }); } catch (e) { setTeilFehler((e as Error).message); }
  };

  const optionen = lauf.zug ? tr.zuege[lauf.zug] : [];
  const partner = gruppe?.partner?.name;

  return (
    <>
      {phase === 'vorher' && <Vorher tr={tr} los={() => starten([], false)} />}

      {phase === 'gespraech' && (
        <div className="training-anruf-raster">
          <div className="training-anruf">
            <div className="training-anruf-kopf">
              <span className="training-bild klein" aria-hidden="true">HB</span>
              <span className="min-w-0">
                <span className="block font-semibold">Herr Brandt</span>
                <span className="ak-klein">Erfundene Person · festes Drehbuch</span>
              </span>
              <span className="training-uhr ak-zahl" aria-label={`Sprechzeit ${zeit(uhr)}`}>{zeit(uhr)}</span>
              {!lauf.ende && (
                <button type="button" className="ak-knopf-rand ak-klein-knopf training-auflegen" onClick={() => beenden(true)}>
                  <PhoneOff className="h-4 w-4" /> Auflegen
                </button>
              )}
            </div>

            {einstieg && (
              <p className="training-einstieg" role="status">Wir steigen bei {zeit(einstieg.t)} ein. Herr Brandt: „{einstieg.satz}“ Du bist dran.</p>
            )}

            <ol className="training-chat" aria-label="Gesprächsverlauf">
              {sichtbar.map((z, n) => (
                <li key={n} className="training-satz" data-wer={z.wer}>
                  <span className="training-satz-kopf ak-zahl">{z.wer === 'du' ? 'Du' : 'Herr Brandt'} · {zeit(z.t)}</span>
                  <span className="training-blase">{z.text}</span>
                </li>
              ))}
              {wartet && <li className="training-satz" data-wer="brandt"><span className="training-blase training-tippt" aria-label="Herr Brandt antwortet">Herr Brandt …</span></li>}
            </ol>
            <div ref={chatEnde} />

            {!wartet && lauf.zug && (
              <fieldset className="training-wahl">
                <legend className="font-semibold">Was sagst du?</legend>
                <div className="mt-3 grid gap-2">
                  {optionen.map((w, i) => (
                    <button key={i} type="button" className="ak-option training-option" onClick={() => waehlen(i)}>
                      {w.text.split('{name}').join(name)}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            {!wartet && lauf.ende && (
              <div className="training-ende">
                <p className="m-0 font-semibold">{lauf.ende === 'aufgelegt' ? 'Herr Brandt hat aufgelegt.' : 'Das Gespräch ist zu Ende.'}</p>
                <button type="button" className="ak-knopf mt-3" onClick={() => beenden(false)}>Hinweise ansehen</button>
              </div>
            )}
          </div>
          <Spickzettel tr={tr} ergebnis={ergebnis} />
        </div>
      )}

      {phase === 'danach' && (
        <div className="grid gap-6">
          <div>
            <h2 ref={kopf} tabIndex={-1} className="ak-h2 training-fokus">Hinweise, keine Note</h2>
            <p className="ak-text mt-2">
              Dauer {zeit(lauf.dauer)} · höchstens 3:00.{' '}
              {duAufgelegt ? 'Du hast aufgelegt.' : lauf.ende === 'aufgelegt' ? 'Herr Brandt hat aufgelegt.' : ''}
            </p>
            {speicherFehler && <p className="ak-klein mt-1" role="alert" style={{ color: 'var(--ak-fehler)' }}>Der Versuch wurde nicht gespeichert: {speicherFehler}</p>}
          </div>

          <ul className="grid gap-3">
            {PUNKTE.map((p) => {
              const e = ergebnis[p.key];
              return (
                <li key={p.key} className="ak-rahmen training-karte" data-status={e.status}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="m-0 font-semibold">{p.titel}</p>
                    <span className={`ak-chip ${e.status === 'erfuellt' ? 'ak-chip-ok' : e.status === 'nicht' ? 'ak-chip-fehler' : ''}`}>
                      {e.status === 'erfuellt' ? <Check className="h-3.5 w-3.5" /> : e.status === 'nicht' ? <X className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                      {STATUS_TEXT[e.status]}{e.status === 'kam_nicht_vor' ? ' (zählt nicht)' : ''}
                    </span>
                  </div>
                  {e.beleg && (
                    <blockquote className="training-zitat">
                      „{e.beleg.zitat}“ <span className="ak-klein ak-zahl">· {zeit(e.beleg.t)}</span>
                    </blockquote>
                  )}
                  <p className="mt-2 mb-0">{e.grund}</p>
                  {e.spaeter && <p className="ak-klein mt-2 mb-0">Später nachgeholt bei {zeit(e.spaeter.t)}: „{e.spaeter.zitat}“</p>}
                  {e.status === 'nicht' && e.besser && (
                    <p className="training-besser"><span className="ak-klein block">So geht es auch</span>„{e.besser}“</p>
                  )}
                  {e.status === 'nicht' && e.beleg && (
                    <button type="button" className="ak-knopf-rand mt-3" onClick={() => starten(schritte.slice(0, e.beleg!.schritt), true)}>
                      <RotateCcw className="h-4 w-4" /> Ab hier neu spielen
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <details className="training-verlauf">
            <summary className="font-semibold"><ChevronDown className="h-4 w-4 training-verlauf-pfeil" aria-hidden="true" /> Ganzes Gespräch lesen</summary>
            <ol className="mt-3 grid gap-2">
              {lauf.zeilen.map((z, n) => (
                <li key={n} className="training-verlauf-zeile">
                  <span className="ak-klein ak-zahl">{zeit(z.t)}</span>
                  <span><b className="font-semibold">{z.wer === 'du' ? 'Du' : 'Herr Brandt'}:</b> {z.text}
                    {z.schritt !== undefined && (
                      <button type="button" className="ak-link ak-klein training-ab" onClick={() => starten(schritte.slice(0, z.schritt), true)}>Ab hier neu spielen</button>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </details>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="ak-knopf" onClick={() => starten([], false)}><RotateCcw className="h-4 w-4" /> Noch einmal von vorn</button>
            <button type="button" className="ak-knopf-rand" onClick={mitPartner} disabled={!versuchId || geteilt}>
              {geteilt ? <><Check className="h-4 w-4" /> Geteilt</> : <><Share2 className="h-4 w-4" /> Mit Lernpartner teilen</>}
            </button>
          </div>
          {geteilt && (
            <p className="ak-klein m-0" role="status">
              {partner ? `${partner} und deine Trainerin können den Verlauf jetzt lesen.` : 'Du hast noch keinen Lernpartner. Deine Trainerin kann den Verlauf jetzt lesen.'}
            </p>
          )}
          {teilFehler && <p className="ak-klein m-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{teilFehler}</p>}
          <p className="ak-klein m-0">Ob das Training für deine Eintrittskarte zählt, bestätigt deine Trainerin.</p>
        </div>
      )}
    </>
  );
}

export default function Raum() {
  const { key } = useParams();
  const tr = key ? TRAININGS[key] : undefined;
  if (!tr) return <Navigate to="/training" replace />;
  return (
    <AcademyLayout>
      <div className="ak-band training-band" role="note">{BAND}</div>
      <section className="ak-wrap ak-seite training-weit">
        <Link to="/training" className="ak-zurueck"><ArrowLeft className="h-4 w-4" /> Trainingsraum</Link>
        <p className="ak-dach mt-6">Training · Stufe {tr.stufe} von 3 · {tr.stufeName}</p>
        <h1 className="ak-h1 mt-2 training-h1">{tr.titel}</h1>
        <div className="mt-8"><RaumInhalt key={tr.key} tr={tr} /></div>
      </section>
    </AcademyLayout>
  );
}
