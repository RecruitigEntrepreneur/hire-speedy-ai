import { Link } from 'react-router-dom';
import { featureAn } from '../index';
import { TrainerinRahmen } from './Rahmen';
import { ZUSAGE_WERKTAGE, seitText, tageText, useIstPruefer, useUebersicht, type Person, type TrGruppe, type Uebersicht } from './daten';

// W10 Ansicht der Trainerin: drei Signale und die Gruppe nach Name.
// Vorbilder: HubSpot (Erinnerung an die Trainerin, nicht Druck auf die Lernenden), Masterplan (keine
// Einblicke in private Coach-Gespräche). Bestenlisten wie bei MasterClass at Work oder Trailhead Tracker
// übernehmen wir nicht: keine Sortierknöpfe, keine Balken zum Vergleichen, Signale lösen Angebote aus.

function Kachel({ zu, zahl, titel, zeile }: { zu: string; zahl: number; titel: string; zeile: string }) {
  return (
    <Link to={zu} className="tr-kachel">
      <span className="tr-kachel-zahl ak-zahl" aria-hidden="true">{zahl}</span>
      <span className="tr-kachel-titel"><span className="sr-only">{zahl} </span>{titel}</span>
      <span className="ak-klein">{zeile}</span>
    </Link>
  );
}

function Kacheln({ u, mit }: { u: Uebersicht; mit: (p: string) => string }) {
  const k = u.kacheln;
  const abgaben = featureAn('uebungsmandat') && u.quellen.abgaben && k.abgaben_warten !== null;
  const fk = featureAn('faehigkeiten') && u.quellen.faehigkeiten && k.faehigkeiten_offen !== null;
  const warten = k.abgaben_warten ?? 0;
  return (
    <div className="tr-kacheln">
      {abgaben && (
        <Kachel zu={mit('/trainerin/abgaben')} zahl={warten}
          titel={warten === 1 ? 'Abgabe wartet' : 'Abgaben warten'}
          zeile={`${warten > 0 ? `älteste ${seitText(k.aelteste_tage)} · ` : ''}Zusage: ${ZUSAGE_WERKTAGE} Werktage`} />
      )}
      {fk && (
        <Kachel zu={mit('/trainerin/faehigkeiten')} zahl={k.faehigkeiten_offen ?? 0}
          titel={k.faehigkeiten_offen === 1 ? 'Fähigkeit bestätigen' : 'Fähigkeiten bestätigen'}
          zeile="mit Beleg aus Training und Abgabe" />
      )}
      <Kachel zu={mit('/trainerin/nicht-aktiv')} zahl={k.nicht_aktiv}
        titel={k.nicht_aktiv === 0 ? `seit ${u.schwelle_tage} Tagen nicht aktiv`
          : `${k.nicht_aktiv === 1 ? seitText(k.nicht_aktiv_tage) : `seit ${k.nicht_aktiv_tage} oder mehr Tagen`} nicht aktiv`}
        zeile="Nachricht schreiben, keine Sperre" />
    </div>
  );
}

/** Etappe wie im Zielbild: Modul 1 ist Etappe 0. Wer alle Modul-Tests hat, ist durch. */
function etappe(p: Person, gesamt: number | null) {
  if (p.module_bestanden === null || gesamt === null) return '–';
  return gesamt > 0 && p.module_bestanden >= gesamt ? 'alle' : String(p.module_bestanden);
}

function Tabelle({ u, mit }: { u: Uebersicht; mit: (p: string) => string }) {
  const abgaben = featureAn('uebungsmandat') && u.quellen.abgaben;
  const trainings = featureAn('training') && u.quellen.trainings;
  const bestaetigt = featureAn('faehigkeiten') && u.quellen.faehigkeiten;
  const leute = [...u.leute].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  if (!leute.length) return <p className="ak-text ak-leise">In der Gruppe ist noch niemand.</p>;
  return (
    <table className="tr-tabelle">
      <caption className="sr-only">Die Gruppe, nach Name sortiert</caption>
      <thead>
        <tr>
          <th scope="col">Name, alphabetisch</th>
          <th scope="col">Etappe</th>
          {abgaben && <th scope="col">Abgaben</th>}
          {trainings && <th scope="col">Trainings</th>}
          <th scope="col">zuletzt aktiv</th>
        </tr>
      </thead>
      <tbody>
        {leute.map((p) => (
          <tr key={p.user_id}>
            <th scope="row"><Link to={mit(`/trainerin/person/${p.user_id}`)} className="tr-name">{p.name}</Link></th>
            <td data-label="Etappe" className="ak-zahl">{etappe(p, u.module_gesamt)}</td>
            {abgaben && <td data-label="Abgaben" className="ak-zahl">{p.abgaben_eingereicht ?? 0} von {u.stuecke_gesamt}</td>}
            {trainings && (
              <td data-label="Trainings" className="ak-zahl">
                {bestaetigt && p.trainings_bestaetigt !== null ? `${p.trainings_bestaetigt} bestätigt` : `${p.trainings_versuche ?? 0} gemacht`}
              </td>
            )}
            <td data-label="zuletzt aktiv">{p.zuletzt_aktiv ? tageText(p.tage_inaktiv) : 'noch nichts'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Inhalt({ g, mit }: { g: TrGruppe; mit: (p: string) => string }) {
  const { data: u, isLoading, error } = useUebersicht(g.id);
  const pruefer = useIstPruefer(featureAn('zulassung'));
  if (isLoading) return <p className="ak-klein" aria-busy="true">Wird geladen …</p>;
  if (error || !u) return <p className="ak-text" role="alert">Die Übersicht konnte nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  return (
    <>
      <Kacheln u={u} mit={mit} />
      <section className="mt-12" aria-labelledby="tr-gruppe">
        <h2 id="tr-gruppe" className="ak-h3">Die Gruppe</h2>
        <p className="ak-klein mt-1 mb-0">Nach Name, ohne Rangfolge. Etappe 0 ist Modul 1.</p>
        <div className="mt-4"><Tabelle u={u} mit={mit} /></div>
        {featureAn('training') && u.quellen.trainings && (
          <p className="ak-klein mt-4 mb-0">Trainings-Transkripte siehst du nur, wenn die Person sie geteilt hat.</p>
        )}
      </section>
      {pruefer.data && (
        <p className="ak-klein mt-10 mb-0">
          Du bist auch Prüfende. <Link to="/pruefen" className="ak-link tr-link">Zu den Prüfungen</Link>
        </p>
      )}
    </>
  );
}

export default function Seite() {
  return <TrainerinRahmen>{(g, mit) => <Inhalt g={g} mit={mit} />}</TrainerinRahmen>;
}
