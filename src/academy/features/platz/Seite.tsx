import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { wochentag } from '../../lib/gruppe';
import {
  MeinPlatz, PLATZ_KEY, annehmen, neuAb, startDatum, tagMonat, tagMonatJahr, terminLang, uhrText, useMeinPlatz, zurueckgeben,
} from './daten';
import { CHECK_GESPRAECH, GESPRAECH, OFFEN, useFunnelStand } from '../../lib/funnel';
import { Zusage } from '../buchung/Seiten';
import { WEBSITE_AKADEMIE } from '../../lib/adressen';
import './platz.css';

// W13 Zusage und Platz. Vorbilder: YC und Toptal (Zusage und Absage mit Begründung, „neu bewerben ab …“),
// Baymard und Stripe (alles Wichtige auf einer Seite, Endpreis, Kündigungsknopf ohne Hürden).
// Keine Schein-Knappheit: die Zahl der Zusagen ist echt und läuft nicht ab.

function Zugesagt({ d }: { d: MeinPlatz }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const [fragen, setFragen] = useState(false);
  const [zurueck, setZurueck] = useState(false);
  const g = d.gruppe;
  const angenommen = !!d.bewerbung.angenommen_at;
  const tag = g?.live_weekday ? `${wochentag(g.live_weekday).toLowerCase()}s` : '[Wochentag]s';

  const setzen = (neu: MeinPlatz) => {
    qc.setQueryData([...PLATZ_KEY, user?.id], neu);
    qc.invalidateQueries({ queryKey: ['academy', 'gruppe'] });
    qc.invalidateQueries({ queryKey: ['academy', 'bewerbung'] });
  };
  const ja = async () => {
    setBusy(true); setFehler(''); setZurueck(false);
    try { setzen(await annehmen()); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };
  const abgeben = async () => {
    setBusy(true); setFehler('');
    try { setzen(await zurueckgeben()); setFragen(false); setZurueck(true); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <>
      {d.bewerbung.entschieden_at && <p className="ak-klein m-0">Bescheid vom {tagMonat(d.bewerbung.entschieden_at)}</p>}
      <h1 className="ak-h1 mt-2">Du hast einen Platz in {g?.name ?? '[Gruppe]'}.</h1>
      <p className="ak-text mt-4">
        Start am {startDatum(g?.starts_on ?? null)}. Sechs Wochen, eine Live-Runde pro Woche, {tag} um {uhrText(g?.live_time ?? null)}.
      </p>

      {d.bewerbung.begruendung && (
        <div className="pl-zitat mt-6">
          <p className="ak-klein m-0">Aus unserer Begründung</p>
          <p className="mt-1 mb-0">{d.bewerbung.begruendung}</p>
        </div>
      )}

      <div className="ak-karte mt-8 p-6">
        <p className="m-0 ak-zahl">
          Wir starten ab <b>{g?.min_size ?? '[Zahl]'} Zusagen</b>. Bisher: <b>{d.zusagen ?? 0}</b>.
        </p>
        <p className="ak-klein mt-1 mb-0">Die Zahl ist echt, sie läuft nicht ab.</p>
      </div>

      <dl className="pl-zeilen mt-6">
        <div className="pl-zeile">
          <dt>Preis</dt>
          <dd>
            <span className="font-semibold">Pilotgruppe – keine Gebühr</span>
            {/* ◆ erst nach Entscheidung: Preis ab Gruppe 2 hängt an ZFU-Zulassung und Prüfung durch den Anwalt */}
            <span className="ak-klein mt-1 block">ab Gruppe 2 – 1.490 € oder 2 × 745 €</span>
          </dd>
        </div>
        <div className="pl-zeile">
          <dt>Was du wissen musst</dt>
          <dd>
            <ul className="pl-punkte">
              <li>14 Tage Widerrufsrecht</li>
              <li>Kündigung jederzeit über den Knopf „Platz zurückgeben“</li>
              {/* ◆ Nummer erst nach der Zulassung durch die ZFU */}
              <li>ZFU-Zulassung Nr. [Nummer]</li>
            </ul>
          </dd>
        </div>
      </dl>

      <div className="mt-8" aria-live="polite">
        {!angenommen ? (
          <>
            {zurueck && <p className="mt-0 mb-4">Platz zurückgegeben. Solange die Gruppe Plätze hat, kannst du ihn wieder annehmen.</p>}
            <button type="button" className="ak-knopf" disabled={busy} onClick={ja}>{busy ? 'Wird gespeichert …' : 'Platz annehmen'}</button>
          </>
        ) : (
          <div className="ak-rahmen p-6">
            <p className="pl-angenommen m-0"><Check className="h-5 w-5" aria-hidden="true" /> Angenommen. Als Nächstes: dein Start.</p>
            <Link to="/start" className="ak-knopf mt-4">Zu deinem Start <ArrowRight className="h-4 w-4" /></Link>

            <div className="pl-rueckgabe mt-6">
              {!fragen ? (
                <button type="button" className="ak-knopf-rand" onClick={() => setFragen(true)}>Platz zurückgeben</button>
              ) : (
                <div role="alertdialog" aria-labelledby="pl-frage" aria-describedby="pl-frage-text">
                  <p id="pl-frage" className="m-0 font-semibold">Platz wirklich zurückgeben?</p>
                  <p id="pl-frage-text" className="mt-1 mb-0">
                    Dein Platz in {g?.name ?? 'der Gruppe'} wird frei. Solange die Gruppe Plätze hat, kannst du ihn wieder annehmen.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className="ak-knopf-rand pl-gefahr" disabled={busy} onClick={abgeben}>
                      {busy ? 'Wird zurückgegeben …' : 'Ja, Platz zurückgeben'}
                    </button>
                    <button type="button" className="ak-knopf-rand" disabled={busy} onClick={() => setFragen(false)}>Platz behalten</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {fehler && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{fehler}</p>}
      </div>
    </>
  );
}

export default function Seite() {
  const { data, isLoading, error } = useMeinPlatz();
  const { data: stand, isLoading: standLaedt } = useFunnelStand();
  if (isLoading || standLaedt) return <Laden />;
  const s = data?.bewerbung.status;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        {error ? (
          <p className="ak-text" role="alert">Dein Stand konnte nicht geladen werden: {(error as Error).message}</p>
        ) : !data ? (
          <>
            <p className="ak-dach">Dein Platz</p>
            <h1 className="ak-h1 mt-2">Noch keine Bewerbung</h1>
            <p className="ak-text ak-leise mt-4">Vor dem Platz kommt der Eignungscheck: deine Angaben{GESPRAECH ? ', drei kleine Aufgaben und ein Gespräch von 15 Minuten' : ' und drei kleine Aufgaben'}.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link to="/bewerbung" className="ak-knopf">Eignungscheck starten <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/selbsttest" className="ak-link">Erst der Selbsttest</Link>
            </div>
          </>
        ) : s === 'entwurf' ? (
          <>
            <p className="ak-dach">Dein Platz</p>
            <h1 className="ak-h1 mt-2">Deine Bewerbung läuft</h1>
            <p className="ak-text ak-leise mt-4">Sie ist noch ein Entwurf. Sobald alle drei Schritte erledigt sind, reichst du sie ein.</p>
            <Link to="/bewerbung" className="ak-knopf mt-8">Eignungscheck fortsetzen <ArrowRight className="h-4 w-4" /></Link>
          </>
        ) : s === 'eingereicht' || s === 'gespraech_gebucht' ? (
          <>
            <p className="ak-dach">Dein Platz</p>
            <h1 className="ak-h1 mt-2">Deine Bewerbung ist da.</h1>
            {GESPRAECH ? (
              <>
                <p className="ak-text mt-4">
                  {data.termin ? <>Dein Gespräch: <b>{terminLang(data.termin.starts_at)}</b>.</> : 'Dein Gespräch: Termin folgt.'}{' '}
                  Danach entscheidet ein Mensch und sagt dir Bescheid.
                </p>
                {/* ◆ später: Bestätigung per E-Mail mit Teams-Link */}
                <p className="ak-klein mt-2">Den Teams-Link schicken wir dir vor dem Gespräch.</p>
              </>
            ) : (
              // ◆ Wer liest und bis wann: offen, Platzhalter bleiben sichtbar.
              <p className="ak-text mt-4">{OFFEN.leser} liest {CHECK_GESPRAECH ? 'deinen Weg durchs Gespräch' : 'deine Aufgaben'}. Du bekommst die Antwort bis {OFFEN.antwortFrist} per E-Mail.</p>
            )}
            <Link to="/bewerbung?schritt=3" className="ak-knopf-rand mt-8">Bewerbung ansehen</Link>
          </>
        ) : s === 'noch_nicht' ? (
          <>
            {data.bewerbung.entschieden_at && <p className="ak-klein m-0">Bescheid vom {tagMonat(data.bewerbung.entschieden_at)}</p>}
            <h1 className="ak-h2 mt-2">Noch nicht, und zwar deshalb:</h1>
            <div className="pl-zitat mt-5">
              <p className="m-0">{data.bewerbung.begruendung}</p>
            </div>
            <p className="ak-text mt-6">
              {data.bewerbung.entschieden_at
                ? `Du kannst dich ab ${tagMonatJahr(neuAb(data.bewerbung.entschieden_at))} neu bewerben.`
                : 'Du kannst dich in drei Monaten neu bewerben.'}
            </p>
            {WEBSITE_AKADEMIE
              ? <a href={WEBSITE_AKADEMIE} className="ak-knopf-rand mt-8">Zur Akademie-Seite</a>
              : <Link to="/dashboard" className="ak-knopf-rand mt-8">Zum Lernweg</Link>}
          </>
        ) : stand?.bestellung ? (
          <Navigate to="/gebucht" replace />
        ) : data.bewerbung.angenommen_at ? (
          // Pilot: wer seinen Platz schon auf dem alten Weg angenommen hat, sieht ihn weiter (W13).
          <Zugesagt d={data} />
        ) : (
          <Zusage begruendung={data.bewerbung.begruendung} entschiedenAm={data.bewerbung.entschieden_at} />
        )}
      </section>
    </AcademyLayout>
  );
}
