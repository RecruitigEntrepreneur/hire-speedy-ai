import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { featureAn } from '../index';
import { vorname } from '../faehigkeiten/zuordnung';
import { Eintrittskarte, ZL, buchen, starten, useEintrittskarte, useTermine } from './daten';
import { STATIONEN, TEILE } from './teile';
import { restText, tagMonat, terminKurz, terminText, uhr, useServerJetzt } from './zeit';
import './zulassung.css';

// W8 Zulassung und Arbeitsprobe. Vorbilder: Trailhead Superbadge (neuer Fall ohne Anleitung), Coursera
// (KI-Nutzung offenlegen), HubSpot (Status mit zugesagter Rückmeldefrist), Webflow (Prüfungsleitfaden vorab).
// Es entscheiden zwei Headhunter, nie die Trainerin. Die KI schreibt nur Protokoll, nie das Urteil.
// Startzeit und Frist stehen auf dem Server; die Uhr hier zeigt nur an.

function Zeile({ text, wert, ok, unter }: { text: string; wert: string; ok: boolean; unter?: string }) {
  return (
    <li className="ak-zeile grid-cols-[minmax(0,1fr)_auto]" style={{ padding: '12px 0' }}>
      <span className="min-w-0">
        <span className="block">{text}</span>
        {unter && <span className="ak-klein mt-1 block">{unter}</span>}
      </span>
      <span className={`ak-chip ak-zahl ${ok ? 'ak-chip-ok' : ''}`}>{wert}</span>
    </li>
  );
}

function Karte({ k }: { k: Eintrittskarte }) {
  const lea = vorname(k.trainerin) ?? 'deiner Trainerin';
  const t = k.trainings;
  return (
    <div className="ak-karte mt-8 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="ak-h3">Eintrittskarte</h2>
        {k.vollstaendig && <span className="ak-chip ak-chip-ok"><Check className="h-3.5 w-3.5" /> vollständig</span>}
      </div>
      <ul className="ak-liste mt-3">
        <Zeile text="Modul-Tests bestanden" wert={`${k.modul_tests.bestanden} / ${k.modul_tests.gesamt}`} ok={k.modul_tests.gesamt > 0 && k.modul_tests.bestanden === k.modul_tests.gesamt} />
        <Zeile
          text={`Trainings, je zweimal mit allen Punkten, bestätigt von ${lea}`}
          wert={`${t.erfuellt} / ${t.gesamt}`}
          ok={t.erfuellt === t.gesamt}
          unter={t.liste.map((x) => `${x.titel} ${Math.min(x.volle, 2)} von 2${x.bestaetigt ? ', bestätigt' : ''}`).join(' · ')}
        />
        <Zeile text="12 Fähigkeiten bestätigt" wert={`${k.faehigkeiten.bestaetigt} / ${k.faehigkeiten.gesamt}`} ok={k.faehigkeiten.bestaetigt >= k.faehigkeiten.gesamt} />
      </ul>
      {featureAn('faehigkeiten') && !k.vollstaendig && (
        <Link to="/faehigkeiten" className="zl-weiter mt-2">Zu deinen Fähigkeiten <ArrowRight className="h-4 w-4" /></Link>
      )}
    </div>
  );
}

function TeilA({ k }: { k: Eintrittskarte }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const jetzt = useServerJetzt(k.jetzt);
  const [fragen, setFragen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const p = k.arbeitsprobe;
  const laeuft = !!p && !p.abgegeben_at && new Date(p.due_at).getTime() > jetzt;
  const abgelaufen = !!p && !p.abgegeben_at && !laeuft;
  // Nach „noch nicht“ geht es mit einer neuen Arbeitsprobe weiter (frühestens ab dem Datum im Bescheid).
  const wiederholen = !!p?.abgegeben_at && k.bescheid?.ergebnis === 'noch_nicht';
  const startBlock = !laeuft && (!p?.abgegeben_at || wiederholen);

  const los = async () => {
    setBusy(true); setFehler('');
    try {
      await starten();
      await qc.invalidateQueries({ queryKey: [...ZL] });
      navigate('/arbeitsprobe');
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="ak-rahmen mt-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="ak-h3">Teil A · Arbeitsprobe</h2>
        {laeuft && <span className="ak-chip ak-zahl">{restText(new Date(p!.due_at).getTime() - jetzt)}</span>}
        {p?.abgegeben_at && !wiederholen && <span className="ak-chip ak-chip-ok"><Check className="h-3.5 w-3.5" /> abgegeben</span>}
      </div>

      {wiederholen && k.quittung && (
        <p className="ak-klein mt-2 mb-0">Letzte Arbeitsprobe: Prüfnummer {k.quittung.pruefnummer}, eingegangen am {tagMonat(k.quittung.eingegangen_at)}.</p>
      )}

      {p?.abgegeben_at && !wiederholen && k.quittung && (
        <>
          <p className="mt-2 mb-0 font-semibold">{p.fall}</p>
          <p className="zl-quittung mt-3 mb-0" role="status">
            <span className="zl-stueck">Eingegangen am {tagMonat(k.quittung.eingegangen_at)}, {uhr(k.quittung.eingegangen_at)}</span> · <span className="zl-stueck">Prüfnummer {k.quittung.pruefnummer}</span> · <span className="zl-stueck">Ergebnis bis {tagMonat(k.quittung.ergebnis_bis)}</span>
          </p>
          <Link to="/arbeitsprobe" className="zl-weiter mt-2">Abgabe ansehen <ArrowRight className="h-4 w-4" /></Link>
        </>
      )}

      {laeuft && (
        <>
          <p className="ak-klein mt-1 mb-0">neuer Fall</p>
          <p className="mt-1 mb-0 font-semibold">{p!.fall}</p>
          <p className="ak-klein mt-1 mb-0">Frist: {terminText(p!.due_at)} Uhr · {p!.teile_fertig} von 6 Teilen fertig</p>
          <Link to="/arbeitsprobe" className="ak-knopf mt-5">Weiter bearbeiten <ArrowRight className="h-4 w-4" /></Link>
        </>
      )}

      {abgelaufen && (
        <p className="mt-2 mb-0">Die Frist ist am {tagMonat(p!.due_at)} um {uhr(p!.due_at)} Uhr abgelaufen. Die Arbeitsprobe wurde nicht abgegeben.</p>
      )}

      {startBlock && (
        <>
          <ul className="zl-punkte mt-3">
            <li>Ein neuer Fall, nicht dein Übungsmandat.</li>
            <li>72 Stunden ab Start. Die Frist prüft der Server.</li>
            <li>Sechs Teile: {TEILE.map((t) => t.titel).join(', ')}.</li>
            <li>Du kannst jederzeit unterbrechen. Die Frist läuft weiter.</li>
            <li>KI darfst du nutzen. Schreib dazu, wofür.</li>
          </ul>
          {!k.start_moeglich && k.start_hinweis && <p className="ak-klein mt-4 mb-0">{k.start_hinweis}</p>}
          {!fragen ? (
            <button type="button" className="ak-knopf mt-5" disabled={!k.start_moeglich} onClick={() => setFragen(true)}>Arbeitsprobe starten</button>
          ) : (
            <div className="ak-karte mt-5 p-5" role="alertdialog" aria-label="Arbeitsprobe starten">
              <p className="m-0 font-semibold">Jetzt starten?</p>
              <p className="mt-1 mb-0">Ab jetzt laufen 72 Stunden. Anhalten lässt sich die Frist nicht.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="ak-knopf" onClick={los} disabled={busy}>{busy ? 'Fall wird gezogen …' : 'Ja, jetzt starten'}</button>
                <button type="button" className="ak-knopf-rand" onClick={() => setFragen(false)} disabled={busy}>Abbrechen</button>
              </div>
            </div>
          )}
          {fehler && <p className="mt-3 mb-0" role="alert">{fehler}</p>}
        </>
      )}
    </div>
  );
}

function TeilB({ k }: { k: Eintrittskarte }) {
  const qc = useQueryClient();
  const abgegeben = !!k.arbeitsprobe?.abgegeben_at && !k.bescheid;
  const { data: t } = useTermine(abgegeben || !!k.buchung);
  const [wahl, setWahl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const gebucht = t?.gebucht ?? k.buchung;

  const ok = async () => {
    if (!wahl) return;
    setBusy(true); setFehler('');
    try { await buchen(wahl); await qc.invalidateQueries({ queryKey: [...ZL] }); setWahl(null); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="ak-rahmen mt-6 p-6">
      <h2 className="ak-h3">Teil B · Live-Prüfung</h2>
      <p className="mt-1 mb-0">75 Minuten, 5 Stationen, Ausweis und Kamera.</p>

      <details className="zl-leitfaden mt-3">
        <summary>Prüfungsleitfaden</summary>
        <ol className="ak-liste mt-1">
          {STATIONEN.map((s) => (
            <li key={s.nr} className="ak-zeile grid-cols-[32px_minmax(0,1fr)]" style={{ padding: '10px 0' }}>
              <span className="ak-nr" aria-hidden="true">{s.nr}</span>
              <span><b>{s.titel}.</b> {s.text}</span>
            </li>
          ))}
        </ol>
        <p className="ak-klein mt-2 mb-0">
          Jede Station dauert etwa zehn Minuten. Zwei Headhunter prüfen, nie deine Trainerin. Die KI schreibt nur Protokoll.
          Stimme, Mimik oder Stimmung wertet niemand aus.
        </p>
      </details>

      {gebucht ? (
        <div className="mt-4">
          <p className="m-0 font-semibold">Gebucht: {terminText(gebucht.starts_at)} Uhr</p>
          <p className="ak-klein mt-1 mb-0">Bitte Ausweis, Kamera und einen ruhigen Raum bereithalten.</p>
          {gebucht.raum_url && <p className="ak-klein mt-1 mb-0">Raum: {gebucht.raum_url}</p>}
        </div>
      ) : !k.arbeitsprobe?.abgegeben_at ? (
        <p className="ak-klein mt-4 mb-0">Buchen geht nach der Abgabe von Teil A.</p>
      ) : t?.darf_buchen ? (
        <>
          <p className="mt-4 mb-0 font-semibold">Termin wählen</p>
          {t.frei.length === 0 ? (
            <p className="ak-klein mt-1 mb-0">Gerade sind keine Termine frei. Neue Termine folgen [Datum].</p>
          ) : (
            <div className="zl-termine mt-2" role="radiogroup" aria-label="Freie Termine">
              {t.frei.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={wahl === s.id} className="zl-termin" data-an={wahl === s.id} onClick={() => setWahl(s.id)}>
                  {terminKurz(s.starts_at)}
                </button>
              ))}
            </div>
          )}
          {wahl && <button type="button" className="ak-knopf mt-4" onClick={ok} disabled={busy}>{busy ? 'Wird gebucht …' : 'Termin buchen'}</button>}
          {fehler && <p className="mt-3 mb-0" role="alert">{fehler}</p>}
        </>
      ) : null}
    </div>
  );
}

export default function Seite() {
  const { data: k, isLoading, error } = useEintrittskarte();
  if (isLoading) return <Laden />;
  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Zulassung</p>
        <h1 className="ak-h1 mt-2">Deine Zulassung</h1>
        <p className="ak-text mt-4">
          Die Zulassung kann man nicht kaufen, nur bestehen. Es entscheiden zwei Headhunter, nie deine Trainerin. Die KI schreibt nur Protokoll.
        </p>

        {error || !k ? (
          <p className="ak-text mt-6">Die Zulassung konnte nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>
        ) : (
          <>
            {k.bescheid && featureAn('nachweis') && (
              <Link to="/bescheid" className="ak-karte zl-bescheid mt-8 p-6">
                <span className="min-w-0">
                  <span className="block font-semibold">Dein Bescheid ist da</span>
                  <span className="ak-klein mt-1 block">vom {tagMonat(k.bescheid.entschieden_at)}</span>
                </span>
                <span className="ak-knopf">Ansehen</span>
              </Link>
            )}
            <Karte k={k} />
            <TeilA k={k} />
            <TeilB k={k} />
            {k.ist_pruefer && (
              <p className="mt-8 mb-0"><Link to="/pruefen" className="zl-weiter">Zum Prüferbogen <ArrowRight className="h-4 w-4" /></Link></p>
            )}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
