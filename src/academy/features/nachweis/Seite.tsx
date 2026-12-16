import { akademieBasis } from '@/akademiePfad';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Linkedin, Printer, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { featureAn } from '../index';
import { tagMonat, tagMonatJahr, monatJahr, uhr } from '../zulassung/zeit';
import { NachweisKarte } from './NachweisKarte';
import { Bescheid, NW, STATUS_TEXT, ausstellen, einspruchEinlegen, linkedinLink, oeffentlichSetzen, useBescheid } from './daten';
import './nachweis.css';

// W9 Bescheid und Nachweis. Vorbilder: MasterClass (Namen prüfen, dann ausstellen, danach unveränderlich),
// Trailhead (öffentliche Prüfseite mit Status), HBS Online (Prüf-Link, LinkedIn-Anleitung), HubSpot und Webflow
// (Gültigkeit zwei Jahre). Den Bescheid haben zwei Headhunter geschrieben; die KI schreibt nur Protokoll.
// Druckansicht über window.print mit Druck-CSS statt einer erzeugten PDF-Datei.

// Zusagen in den Texten: „Zwei Wiederholungen in sechs Monaten sind im Preis enthalten“ (Zielbild Abschnitt 7) ◆,
// „Du bekommst eine schriftliche Antwort“ auf einen Einspruch ◆ (Frist und Ablauf nach Entscheidung).
const URTEIL = { ueber: 'über der Schwelle', unter: 'unter der Schwelle' } as const;

function Stationen({ b }: { b: Bescheid }) {
  return (
    <ol className="ak-liste mt-6">
      {b.stationen.map((s) => (
        <li key={s.nr} className="nw-station">
          <div className="ak-zeile nw-kopf" style={{ borderBottom: 0, paddingBottom: 4 }}>
            <span className="ak-nr" data-art={s.ueber ? 'fertig' : undefined} aria-hidden="true">{s.nr}</span>
            <span className="ak-zeile-titel"><span className="sr-only">Station {s.nr}: </span>{s.titel}</span>
            <span className={`ak-chip ${s.ueber ? 'ak-chip-ok' : ''}`}>{s.ueber ? 'über der Schwelle' : 'unter der Schwelle'}</span>
          </div>
          <details className="nw-begruendung" open={!s.ueber}>
            <summary>Begründung</summary>
            {s.urteile.map((u, i) => (
              <div key={i} className="nw-urteil">
                <p className="ak-klein m-0">{u.pruefer} · {u.urteil ? URTEIL[u.urteil] : '–'}</p>
                <p className="mt-1 mb-0">{u.begruendung || '–'}</p>
              </div>
            ))}
          </details>
        </li>
      ))}
    </ol>
  );
}

function Einspruch({ b, setzen }: { b: Bescheid; setzen: (neu: Bescheid) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const vorbei = new Date() > new Date(`${b.einspruch_bis}T23:59:59`);
  if (b.einspruch) {
    return (
      <div className="ak-rahmen nw-nicht-drucken mt-6 p-5" role="status">
        <p className="m-0 font-semibold">Einspruch eingegangen am {tagMonat(b.einspruch.eingereicht_at)}</p>
        <p className="ak-klein mt-1 mb-0">
          Status: {b.einspruch.status === 'eingegangen' ? 'eingegangen' : b.einspruch.status === 'in_pruefung' ? 'wird geprüft' : 'entschieden'}.
          {' '}Du bekommst eine schriftliche Antwort.
        </p>
        {b.einspruch.antwort && <p className="mt-3 mb-0">{b.einspruch.antwort}</p>}
      </div>
    );
  }
  if (vorbei) return <p className="ak-klein mt-6 mb-0">Die Frist für einen Einspruch endete am {tagMonat(b.einspruch_bis)}.</p>;
  const senden = async () => {
    setBusy(true); setFehler('');
    try { setzen(await einspruchEinlegen(text)); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <details className="nw-einspruch nw-nicht-drucken mt-6">
      <summary>Einspruch innerhalb von 14 Tagen, bis {tagMonat(b.einspruch_bis)}</summary>
      <label className="ak-klein mt-2 block" htmlFor="einspruch">Wogegen legst du Einspruch ein, und warum?</label>
      <textarea id="einspruch" className="ak-feld mt-1" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className="ak-knopf-rand mt-3" onClick={senden} disabled={busy || text.trim().length < 20}>
        {busy ? 'Wird gesendet …' : 'Einspruch einlegen'}
      </button>
      {fehler && <p className="mt-2 mb-0" role="alert">{fehler}</p>}
    </details>
  );
}

function Ausstellen({ b, setzen }: { b: Bescheid; setzen: (neu: Bescheid) => void }) {
  const [name, setName] = useState(b.name_vorschlag);
  const [richtig, setRichtig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const los = async () => {
    setBusy(true); setFehler('');
    try { setzen(await ausstellen(name)); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="ak-karte nw-nicht-drucken mt-10 p-6">
      <h2 className="ak-h3">Dein Abschluss</h2>
      <label className="mt-4 block font-semibold" htmlFor="nw-name">Name auf dem Nachweis</label>
      <input id="nw-name" className="ak-feld mt-2" value={name} onChange={(e) => { setName(e.target.value); setRichtig(false); }} autoComplete="name" />
      <p className="ak-klein mt-2 mb-0">So steht er auf dem Nachweis und auf der Prüfseite.</p>
      <p className="mt-4 mb-0 font-semibold">Nach dem Ausstellen lässt sich nichts mehr ändern.</p>
      <label className="mt-3 flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={richtig} onChange={(e) => setRichtig(e.target.checked)} className="mt-1 h-5 w-5" style={{ accentColor: 'var(--ak-ak)' }} />
        <span>Mein Name ist richtig geschrieben.</span>
      </label>
      <button type="button" className="ak-knopf mt-5" onClick={los} disabled={!richtig || busy || name.trim().length < 3}>
        {busy ? 'Wird ausgestellt …' : 'Abschluss ausstellen'}
      </button>
      {fehler && <p className="mt-3 mb-0" role="alert">{fehler}</p>}
    </div>
  );
}

function Abschluss({ b, setzen }: { b: Bescheid; setzen: (neu: Bescheid) => void }) {
  const n = b.nachweis!;
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const schalten = async () => {
    setBusy(true); setFehler('');
    try { setzen(await oeffentlichSetzen(!n.oeffentlich)); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="nw-nicht-drucken mt-10">
      <h2 className="ak-h2">Dein Abschluss</h2>
      <div className="nw-abschluss mt-5">
        <NachweisKarte jahr={n.jahr} name={n.name} nummer={n.nummer} gueltigBis={n.valid_until} />
        <div className="grid content-start gap-3">
          <p className="m-0">Ausgestellt am {tagMonatJahr(n.ausgestellt_at)} · Status: {STATUS_TEXT[n.status]}</p>
          <div className="flex flex-wrap gap-2">
            <a href={linkedinLink(n, `${window.location.origin}${akademieBasis()}`)} target="_blank" rel="noopener noreferrer" className="ak-knopf-rand">
              <Linkedin className="h-4 w-4" aria-hidden="true" /> Zu LinkedIn hinzufügen
            </a>
            <Link to={`/nachweis/${n.nummer}`} className="ak-knopf-rand"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Prüfseite ansehen</Link>
          </div>
          <div className="nw-schalter mt-2">
            <button type="button" role="switch" aria-checked={n.oeffentlich} aria-labelledby="nw-oeff" className="nw-switch" onClick={schalten} disabled={busy}>
              <span aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p id="nw-oeff" className="m-0 font-semibold">Prüfseite öffentlich</p>
              <p className="ak-klein mt-1 mb-0">
                Nur mit deiner Einwilligung. Dann sieht jede Person mit dem Link deinen Namen, die Nummer, das Jahr und den Status.
                {!n.oeffentlich && ' Solange sie aus ist, zeigt auch der Link in LinkedIn nichts an.'}
              </p>
            </div>
          </div>
          {fehler && <p className="m-0" role="alert">{fehler}</p>}
          {featureAn('abschluss') && (
            <Link to="/abschluss" className="nw-weiter">Wartung und Netzwerk <ArrowRight className="h-4 w-4" /></Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Seite() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: b, isLoading, error } = useBescheid();

  // Beim Drucken alle Begründungen aufklappen (auch über das Menü des Browsers).
  useEffect(() => {
    const auf = () => document.querySelectorAll<HTMLDetailsElement>('.nw-begruendung').forEach((d) => { d.open = true; });
    window.addEventListener('beforeprint', auf);
    return () => window.removeEventListener('beforeprint', auf);
  }, []);

  if (isLoading) return <Laden />;
  const setzen = (neu: Bescheid) => qc.setQueryData([...NW, 'bescheid', user?.id], neu);
  const vor = (b?.name_vorschlag || (user?.user_metadata?.full_name as string | undefined) || '').trim().split(/\s+/)[0];

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite nw-bescheid">
        <p className="ak-dach">Bescheid</p>
        {error ? (
          <p className="ak-text mt-4">Der Bescheid konnte nicht geladen werden: {(error as Error).message}</p>
        ) : !b ? (
          <>
            <h1 className="ak-h1 mt-2">Noch kein Bescheid</h1>
            <p className="ak-text mt-4">Der Bescheid kommt, wenn beide Prüfenden ihren Bogen abgegeben haben.</p>
            <Link to="/zulassung" className="ak-knopf-rand mt-6">Zur Zulassung</Link>
          </>
        ) : (
          <>
            <h1 className="ak-h1 mt-2">{b.ergebnis === 'bestanden' ? `Bestanden, ${vor}.` : `Noch nicht bestanden, ${vor}.`}</h1>
            <p className="ak-text mt-4">
              Bescheid vom {tagMonat(b.entschieden_at)} · Prüfer: {b.pruefer.join(', ')}
            </p>
            <p className="ak-klein mt-1 mb-0">
              {b.pruefnummer ? `Prüfnummer ${b.pruefnummer} · ` : ''}entschieden am {tagMonatJahr(b.entschieden_at)}, {uhr(b.entschieden_at)} Uhr
            </p>
            {b.ergebnis === 'noch_nicht' && (
              <p className="ak-text mt-4">
                Zwei Headhunter haben deine Prüfung bewertet. An einzelnen Stationen fehlt noch etwas. Die Begründungen stehen unten.
              </p>
            )}

            <Stationen b={b} />

            <div className="nw-nicht-drucken mt-4 flex flex-wrap gap-2">
              <button type="button" className="ak-knopf-rand" onClick={() => {
                document.querySelectorAll<HTMLDetailsElement>('.nw-begruendung').forEach((d) => { d.open = true; });
                window.print();
              }}>
                <Printer className="h-4 w-4" aria-hidden="true" /> Begründung drucken
              </button>
            </div>
            <p className="nw-nur-drucken ak-klein mt-6">Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</p>

            <Einspruch b={b} setzen={setzen} />

            {b.ergebnis === 'noch_nicht' ? (
              <div className="ak-karte nw-nicht-drucken mt-10 p-6">
                <h2 className="ak-h3">So geht es weiter</h2>
                <p className="mt-2 mb-0">
                  {b.neue_probe_ab ? `Eine neue Arbeitsprobe geht ab ${tagMonat(b.neue_probe_ab)}, mit einem neuen Fall.` : 'Eine neue Arbeitsprobe geht mit einem neuen Fall.'}
                  {' '}Zwei Wiederholungen in sechs Monaten sind im Preis enthalten.
                </p>
                <Link to="/zulassung" className="ak-knopf-rand mt-4">Zur Zulassung</Link>
              </div>
            ) : b.nachweis ? (
              <Abschluss b={b} setzen={setzen} />
            ) : (
              <Ausstellen b={b} setzen={setzen} />
            )}
            {b.nachweis && <p className="nw-nur-drucken ak-klein mt-2">Nachweis Nr. {b.nachweis.nummer} · gültig bis {monatJahr(b.nachweis.valid_until)}</p>}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
