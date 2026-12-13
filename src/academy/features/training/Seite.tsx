import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Phone } from 'lucide-react';
import { AcademyLayout } from '../../components/AcademyLayout';
import { useCourseState } from '../../lib/ausbildung';
import { TRAININGS, UEBERSICHT } from './baum';
import { stand, useVersuche } from './daten';
import './training.css';

// Trainingsraum (W4): Übersicht. Vorbilder: Hyperbound und Poised (Stufen bestimmen die Hilfen),
// UX-Kniffe T1. Kein Punktwert, keine Rangliste: nur, wie oft und wann zuletzt geübt wurde.

export default function Seite() {
  const { data: versuche } = useVersuche();
  const { data: kurs } = useCourseState();
  const lektion = kurs?.modules.find((m) => m.sort_order === 4)?.lessons.find((l) => l.sort_order === 3);
  return (
    <AcademyLayout>
      <div className="ak-band training-band" role="note">Übung · Es wird niemand angerufen</div>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Trainingsraum</p>
        <h1 className="ak-h1 mt-2">Üben ohne Risiko</h1>
        <p className="ak-text mt-4">Rollenspiele mit Herrn Brandt, einem erfundenen Kandidaten. Du wählst je Zug einen Satz, er antwortet nach festem Drehbuch. Danach siehst du Hinweise mit Zitat und Zeitmarke.</p>
        <p className="ak-klein mt-3">Nur du siehst deine Versuche, bis du einen teilst. Ob ein Training für deine Eintrittskarte zählt, bestätigt deine Trainerin.</p>

        <ul className="ak-liste mt-8">
          {UEBERSICHT.map((u) => {
            const tr = TRAININGS[u.key];
            const s = tr ? stand(versuche, tr.training, tr.stufe) : null;
            const inhalt = (
              <>
                <span className="ak-nr" data-art={u.offen ? 'offen' : undefined} aria-hidden="true">{u.offen ? <Phone /> : <Lock className="h-3.5 w-3.5" />}</span>
                <span className="min-w-0">
                  <span className="ak-zeile-titel" style={{ color: u.offen ? undefined : 'var(--ak-ls)' }}>
                    {u.titel}{u.stufe ? ` · Stufe ${u.stufe}` : ''}{tr ? ` · ${tr.stufeName}` : ''}
                  </span>
                  <span className="ak-klein mt-1 block">{u.text}</span>
                </span>
                {u.offen && s
                  ? <span className={`ak-chip ak-zahl${s.anzahl ? ' ak-chip-ak' : ''}`}>{s.text}</span>
                  : <span className="ak-chip">folgt</span>}
              </>
            );
            return (
              <li key={u.key}>
                {u.offen
                  ? <Link to={`/training/${u.key}`} className="ak-zeile training-zeile">{inhalt}</Link>
                  : <div className="ak-zeile training-zeile" aria-disabled="true">{inhalt}</div>}
              </li>
            );
          })}
        </ul>

        <div className="ak-karte mt-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="min-w-0">
            <p className="m-0 font-semibold">Zum Nachlesen vor dem Anruf</p>
            {lektion
              ? <Link to={`/thema/${lektion.id}`} className="ak-link mt-1">Thema 4.3: {lektion.title}</Link>
              : <p className="ak-klein mt-1 mb-0">Thema 4.3: Der erste Anruf</p>}
          </div>
          <Link to="/training/erstanruf-1" className="ak-knopf">Erstanruf üben <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </AcademyLayout>
  );
}
