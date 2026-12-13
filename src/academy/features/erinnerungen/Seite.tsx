import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { STANDARD, einstellungenSchluessel, einstellungenSpeichern, useEinstellungen, useHeute, type Einstellungen, type Heute } from './daten';
import './erinnerungen.css';

// W23 · Erinnerungen. Vorbilder (AKADEMIE_UX_KNIFFE.md L1, Erkenntnis 1 und 2): höchstens eine Erinnerung
// zur geplanten Zeit, gebündelt statt vieler Pings, keine Serien und keine Schuldgefühle.
// Der Versand ist noch nicht gebaut (siehe daten.ts): Die Seite speichert die Auswahl und zeigt,
// wie die Nachricht heute aussähe.

const SCHALTER: { key: keyof Einstellungen; titel: string; text: string }[] = [
  { key: 'live_runde', titel: 'Live-Runde', text: 'eine Stunde vorher, mit Link' },
  { key: 'abgabe_vortag', titel: 'Abgabe morgen', text: 'am Vortag, nur wenn sie noch offen ist' },
  { key: 'wiederholen', titel: 'Heute wiederholen', text: 'um 19 Uhr, nur wenn etwas fällig ist' },
  { key: 'wochenrueckblick', titel: 'Wochenrückblick', text: 'sonntags: geschafft, offen, nächste Woche' },
];

const uhr = (d: Date) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const tagText = (d: Date) => d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });

interface Punkt { zeit: string; titel: string; text: string }

/** Was heute in der (gebündelten) Nachricht stünde. */
function punkteHeute(h: Heute, e: Einstellungen): Punkt[] {
  const p: Punkt[] = [];
  if (e.live_runde && h.live?.heute) {
    const beginn = new Date(h.live.beginn);
    p.push({
      zeit: uhr(new Date(beginn.getTime() - 3_600_000)),
      titel: `Live-Runde um ${uhr(beginn)} Uhr`,
      text: `${h.live.gruppe}. Beitreten: ${h.live.join_url ?? '[Link folgt]'}`,
    });
  }
  if (e.abgabe_vortag) {
    for (const a of h.abgaben) p.push({ zeit: '18:00', titel: `Abgabe morgen: ${a.titel}`, text: `Frist: ${a.frist}` });
  }
  if (e.wiederholen && h.wiederholen.faellig > 0) {
    const n = Math.min(h.wiederholen.faellig, 15);
    p.push({
      zeit: '19:00',
      titel: `${n} ${n === 1 ? 'Frage' : 'Fragen'} wiederholen`,
      text: `Etwa ${Math.max(1, Math.round(n * 0.7))} Minuten. Danach ist für heute Schluss.`,
    });
  }
  if (e.wochenrueckblick && h.wochentag === 7) {
    p.push({
      zeit: '18:00',
      titel: 'Deine Woche',
      text: `Geschafft: ${h.woche.themen_bestanden} Themen bestanden, ${h.woche.wiederholt} Fragen wiederholt. Offen: ${h.wiederholen.faellig} Fragen zum Wiederholen.`,
    });
  }
  return p.sort((a, b) => a.zeit.localeCompare(b.zeit));
}

function Schalter({ an, onChange, id, titel, text }: { an: boolean; onChange: (x: boolean) => void; id: string; titel: string; text: string }) {
  return (
    <li className="erinnerungen-zeile">
      <label htmlFor={id} className="erinnerungen-beschriftung">
        <span className="erinnerungen-titel" id={`${id}-titel`}>{titel}</span>
        <span className="ak-klein" id={`${id}-text`}>{text}</span>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={an}
        aria-labelledby={`${id}-titel`}
        aria-describedby={`${id}-text`}
        className="erinnerungen-schalter"
        onClick={() => onChange(!an)}
      >
        <span className="erinnerungen-knubbel" aria-hidden="true" />
      </button>
    </li>
  );
}

export default function Seite() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: gespeichert, isLoading } = useEinstellungen();
  const { data: heute } = useHeute();
  const [lokal, setLokal] = useState<Einstellungen | null>(null);
  const [status, setStatus] = useState('');

  if (isLoading) return <Laden />;
  const e = lokal ?? gespeichert ?? STANDARD;

  const umschalten = async (key: keyof Einstellungen, wert: boolean) => {
    if (!user) return;
    const neu = { ...e, [key]: wert };
    setLokal(neu);
    setStatus('Wird gespeichert …');
    try {
      await einstellungenSpeichern(user.id, neu);
      qc.setQueryData(einstellungenSchluessel(user.id), neu);
      setStatus('Gespeichert');
    } catch (err) {
      setLokal(e);
      setStatus(`Nicht gespeichert: ${(err as Error).message}`);
    }
  };

  const punkte = heute ? punkteHeute(heute, e) : [];
  const naechsteLive = heute?.live && !heute.live.heute ? new Date(heute.live.beginn) : null;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Erinnerungen</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="ak-h1">Wann wir dich erinnern</h1>
          <p className="ak-klein m-0 erinnerungen-status" role="status" aria-live="polite">
            {status === 'Gespeichert' ? <><Check className="h-4 w-4" aria-hidden="true" /> Gespeichert</> : status}
          </p>
        </div>
        <p className="ak-text ak-leise mt-4">Nur wenn es etwas zu tun gibt. Du entscheidest, was kommt.</p>

        <ul className="erinnerungen-liste" aria-label="Erinnerungen per Mail">
          {SCHALTER.map((s) => (
            <Schalter key={s.key} id={`erinnerung-${s.key}`} an={e[s.key]} titel={s.titel} text={s.text} onChange={(x) => umschalten(s.key, x)} />
          ))}
        </ul>

        <div className="ak-karte mt-8 p-6">
          <h2 className="ak-h3">Unsere Regeln</h2>
          <p className="mt-2 mb-0">
            Höchstens zwei Nachrichten am Tag, mehrere werden gebündelt. Keine Nachricht über verlorene Serien,
            kein „Du hast nachgelassen“. Abmelden geht mit einem Klick in jeder Mail.
          </p>
        </div>

        <h2 className="ak-h2 mt-12">So sähe deine Nachricht heute aus</h2>
        {!heute ? (
          <p className="ak-klein mt-3">Wird geladen …</p>
        ) : punkte.length === 0 ? (
          <div className="erinnerungen-mail mt-5">
            <p className="m-0 font-semibold">Heute käme keine Nachricht.</p>
            <p className="ak-klein mt-1 mb-0">
              {heute.wiederholen.faellig === 0 ? 'Es ist nichts zum Wiederholen fällig. ' : 'Das Wiederholen ist ausgeschaltet. '}
              {naechsteLive
                ? e.live_runde
                  ? `Nächste Live-Runde: ${tagText(naechsteLive)}, ${uhr(naechsteLive)} Uhr. Die Erinnerung käme um ${uhr(new Date(naechsteLive.getTime() - 3_600_000))} Uhr.`
                  : `Nächste Live-Runde: ${tagText(naechsteLive)}, ${uhr(naechsteLive)} Uhr.`
                : !heute.live ? 'Die Live-Runde kommt dazu, sobald deine Gruppe feststeht.' : ''}
            </p>
          </div>
        ) : (
          <div className="erinnerungen-mail mt-5" aria-label="Vorschau der Mail">
            <p className="ak-klein m-0">Von: Matchunt Akademie · heute, {punkte[0].zeit} Uhr</p>
            <p className="erinnerungen-betreff">Heute: {punkte.map((p) => p.titel).join(' · ')}</p>
            <ul className="erinnerungen-punkte">
              {punkte.map((p) => (
                <li key={p.titel}>
                  <span className="ak-zahl ak-klein">{p.zeit}</span>
                  <span>
                    <span className="block font-semibold">{p.titel}</span>
                    <span className="ak-klein">{p.text}</span>
                  </span>
                </li>
              ))}
            </ul>
            {punkte.length > 1 && <p className="ak-klein mt-3 mb-0">Mehrere Punkte kommen gebündelt in einer Nachricht.</p>}
            <p className="erinnerungen-abmelden">Keine Erinnerungen mehr? Mit einem Klick abmelden.</p>
          </div>
        )}
        <p className="ak-klein mt-4">Noch verschicken wir keine Erinnerungen. Deine Auswahl gilt, sobald es losgeht.</p>
      </section>
    </AcademyLayout>
  );
}
