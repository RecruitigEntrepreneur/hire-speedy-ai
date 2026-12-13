import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { FAEHIGKEITEN } from '../../lib/faehigkeiten';
import { featureAn } from '../index';
import { STUFE_TEXT, belegZeile, useMeineFaehigkeiten, zielPfad, type Stufe } from './daten';
import { ZUORDNUNG, vorname } from './zuordnung';
import './faehigkeiten.css';

// W22 Deine 12 Fähigkeiten. Vorbilder: Zielbild Abschnitt 6 (Fähigkeiten als beobachtbares Verhalten),
// Khan Academy laut UX-Kniffe (Stufen mit klaren Regeln statt Prozent, Liste statt Netzdiagramm),
// Exec und Gradescope (Belege statt Noten). Bestätigen dürfen nur Menschen (die Trainerin), die KI nie.

const CHIP: Record<Stufe, string> = { offen: 'ak-chip', geuebt: 'ak-chip fk-chip-rand', angewandt: 'ak-chip ak-chip-ak', bestaetigt: 'ak-chip ak-chip-ok' };

export default function Seite() {
  const { data, isLoading, error } = useMeineFaehigkeiten();
  if (isLoading) return <Laden />;

  const trainerin = vorname(data?.trainerin);
  const n = data?.bestaetigt ?? 0;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Weg zur Prüfung</p>
        <h1 className="ak-h1 mt-2">Deine 12 Fähigkeiten</h1>

        {error || !data ? (
          <p className="ak-text mt-6">Die Fähigkeiten konnten nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>
        ) : (
          <>
            <div className="mt-8 grid gap-3">
              <p className="ak-h2 ak-zahl m-0">{n} von 12 bestätigt</p>
              <div className="ak-schritte" aria-hidden="true">
                {data.faehigkeiten.map((f) => (
                  <span key={f.nr} data-art={f.stufe === 'bestaetigt' ? 'ok' : f.stufe === 'angewandt' ? 'jetzt' : undefined} />
                ))}
              </div>
              <p className="ak-text m-0">Sind alle 12 bestätigt, ist deine Eintrittskarte zur Prüfung vollständig.</p>
              <p className="ak-klein m-0">bestätigt nur von deiner Trainerin{trainerin ? ` ${trainerin}` : ''}</p>
            </div>

            <dl className="fk-regeln mt-8">
              <div><dt><span className={CHIP.offen}>offen</span></dt><dd>noch nichts dazu gemacht</dd></div>
              <div><dt><span className={CHIP.geuebt}>geübt</span></dt><dd>Abfrage oder Training dazu gemacht</dd></div>
              <div><dt><span className={CHIP.angewandt}>angewandt</span></dt><dd>Stück eingereicht, Training zweimal mit allen Punkten oder Modul-Test bestanden</dd></div>
              <div><dt><span className={CHIP.bestaetigt}>bestätigt</span></dt><dd>deine Trainerin hat es mit Beleg bestätigt</dd></div>
            </dl>

            <ol className="ak-liste mt-8">
              {data.faehigkeiten.map((f) => {
                const info = FAEHIGKEITEN.find((x) => x.nr === f.nr);
                const zeile = belegZeile(f, data.trainerin);
                const pfad = zeile.ziel ? zielPfad(zeile.ziel, featureAn) : null;
                return (
                  <li key={f.nr} className="ak-zeile fk-zeile">
                    <span className="ak-nr" data-art={f.stufe === 'bestaetigt' ? 'fertig' : undefined} aria-hidden="true">
                      {f.nr}
                    </span>
                    <div className="min-w-0">
                      <p className="ak-zeile-titel m-0">{info?.titel}</p>
                      <p className="ak-klein mt-1 mb-0">{info?.nachweis}</p>
                      <p className="fk-beleg mt-2 mb-0">
                        {pfad ? (
                          <Link to={pfad} className="fk-weiter">{zeile.text} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                        ) : zeile.text}
                      </p>
                      {f.bestaetigung?.notiz && <p className="ak-klein mt-1 mb-0">Notiz: {f.bestaetigung.notiz}</p>}
                    </div>
                    <span className={CHIP[f.stufe]}>{STUFE_TEXT[f.stufe]}</span>
                  </li>
                );
              })}
            </ol>

            <details className="fk-warum mt-8">
              <summary>Woher die Belege kommen</summary>
              <ul className="ak-liste mt-2">
                {FAEHIGKEITEN.map((f) => (
                  <li key={f.nr} className="fk-warum-zeile"><b>{f.nr} {f.titel}.</b> {ZUORDNUNG[f.nr]?.warum}</li>
                ))}
              </ul>
            </details>

            {featureAn('zulassung') && (
              <Link to="/zulassung" className="ak-knopf-rand mt-8">Zur Eintrittskarte</Link>
            )}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
