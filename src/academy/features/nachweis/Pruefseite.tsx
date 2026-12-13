import { useParams } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { NachweisKarte } from './NachweisKarte';
import { STATUS_TEXT, usePruefung } from './daten';
import './nachweis.css';

// W9 Öffentliche Prüfseite /nachweis/:nummer, ohne Konto (academy_nachweis_pruefen ist für „anon“ freigegeben).
// Zeigt nur Name, Nummer, Abschlussjahr, Status und „gültig bis“ – und nur, wenn die Person die Seite
// freigegeben hat. Sonst dieselbe Antwort wie bei einer unbekannten Nummer.
// ◆ Später: Abzeichen im Open-Badges-Format und QR-Code (Vorbilder: Trailhead, Domestika).
export default function Pruefseite() {
  const { nummer } = useParams();
  const { data, isLoading, error } = usePruefung(nummer);
  if (isLoading) return <Laden />;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Prüfseite</p>
        {error ? (
          <p className="ak-text mt-4">Die Prüfseite konnte nicht geladen werden.</p>
        ) : !data || !data.oeffentlich ? (
          <>
            <h1 className="ak-h2 mt-2">Diese Prüfseite ist nicht öffentlich.</h1>
            <p className="ak-text mt-4">Die Person kann sie in ihrem Konto freigeben.</p>
          </>
        ) : (
          <>
            <h1 className="ak-h1 mt-2">{data.name}</h1>
            <p className="mt-4 mb-0">
              {data.status === 'aktiv' ? (
                <span className="ak-chip ak-chip-ok"><BadgeCheck className="h-4 w-4" aria-hidden="true" /> gültig</span>
              ) : (
                <span className="ak-chip">{STATUS_TEXT[data.status]}</span>
              )}
            </p>
            <div className="mt-6 max-w-[440px]">
              <NachweisKarte jahr={data.jahr} name={data.name} nummer={data.nummer} gueltigBis={data.gueltig_bis} />
            </div>
            <dl className="nw-dl mt-6">
              <div><dt>Abschluss</dt><dd>Matchunt Akademie · Abschluss {data.jahr}</dd></div>
              <div><dt>Nummer</dt><dd className="ak-zahl">{data.nummer}</dd></div>
              <div><dt>Status</dt><dd>{STATUS_TEXT[data.status]}</dd></div>
              <div><dt>gültig bis</dt><dd className="ak-zahl">{new Date(data.gueltig_bis).toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' })}</dd></div>
            </dl>
          </>
        )}
        <p className="ak-klein mt-8 mb-0">Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</p>
      </section>
    </AcademyLayout>
  );
}
