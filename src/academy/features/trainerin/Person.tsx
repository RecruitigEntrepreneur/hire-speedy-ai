import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { featureAn } from '../index';
import { FaehigkeitenListe } from './Faehigkeiten';
import { NachrichtForm } from './NichtAktiv';
import { TrainerinRahmen } from './Rahmen';
import { tageText, useFaehigkeitenVon, useUebersicht, type TrGruppe } from './daten';

// Eine Person der Gruppe: Stand in einer Zeile, ihre 12 Fähigkeiten mit Belegen und eine Nachricht.
// Kein Vergleich mit anderen, keine Rangfolge.

function Inhalt({ g, mit, person }: { g: TrGruppe; mit: (p: string) => string; person: string }) {
  const { data: u, isLoading, error } = useUebersicht(g.id);
  const p = u?.leute.find((x) => x.user_id === person);
  const fkAn = featureAn('faehigkeiten') && !!u?.quellen.faehigkeiten;
  const fk = useFaehigkeitenVon(p?.user_id, fkAn);
  if (isLoading) return <p className="ak-klein" aria-busy="true">Wird geladen …</p>;
  if (error || !u) return <p className="ak-text" role="alert">Die Gruppe konnte nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  const zurueck = <Link to={mit('/trainerin')} className="ak-zurueck tr-link"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Zur Übersicht</Link>;
  if (!p) return <div className="grid gap-4">{zurueck}<p className="ak-text m-0">Diese Person ist nicht in deiner Gruppe.</p></div>;

  const teile = [
    u.module_gesamt !== null && p.module_bestanden !== null
      ? (p.module_bestanden >= u.module_gesamt ? 'alle Module bestanden' : `Etappe ${p.module_bestanden}`) : null,
    featureAn('uebungsmandat') && p.abgaben_eingereicht !== null ? `Abgaben ${p.abgaben_eingereicht} von ${u.stuecke_gesamt}` : null,
    featureAn('training') && p.trainings_versuche !== null ? `Trainings ${p.trainings_versuche} gemacht` : null,
    `zuletzt aktiv ${p.zuletzt_aktiv ? tageText(p.tage_inaktiv) : 'noch nie'}`,
  ].filter(Boolean);

  return (
    <div className="grid gap-10">
      <div className="grid gap-3">
        {zurueck}
        <h2 className="ak-h2">{p.name}</h2>
        <p className="ak-klein m-0 ak-zahl">{teile.join(' · ')}</p>
      </div>
      {fkAn && (
        <section aria-labelledby="tr-person-fk" className="grid gap-4">
          <div>
            <h3 id="tr-person-fk" className="ak-h3 ak-zahl">12 Fähigkeiten · {fk.data?.bestaetigt ?? p.faehigkeiten_bestaetigt ?? 0} bestätigt</h3>
            <p className="ak-klein mt-1 mb-0">Du bestätigst, was du im Beleg siehst. Die KI bestätigt nie.</p>
            {featureAn('training') && <p className="ak-klein mt-1 mb-0">Trainings-Transkripte siehst du nur, wenn die Person sie geteilt hat.</p>}
          </div>
          {fk.isLoading ? <p className="ak-klein m-0" aria-busy="true">Wird geladen …</p>
            : fk.error ? <p className="tr-fehler m-0" role="alert">{(fk.error as Error).message}</p>
              : fk.data ? <FaehigkeitenListe user={p.user_id} name={p.name} liste={fk.data.faehigkeiten} /> : null}
        </section>
      )}
      <section aria-labelledby="tr-person-nachricht" className="ak-rahmen p-5 grid gap-3 tr-schmal">
        <h3 id="tr-person-nachricht" className="ak-h3">Nachricht schreiben</h3>
        <p className="ak-klein m-0">Nur {p.name} sieht sie, auf dem eigenen Lernweg.</p>
        <NachrichtForm gruppe={g.id} p={p} vorlage={p.nicht_aktiv} />
      </section>
    </div>
  );
}

export default function Person() {
  const { person = '' } = useParams();
  return <TrainerinRahmen>{(g, mit) => <Inhalt g={g} mit={mit} person={person} />}</TrainerinRahmen>;
}
