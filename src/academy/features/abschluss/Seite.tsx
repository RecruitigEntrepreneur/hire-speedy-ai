import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import { featureAn } from '../index';
import { useMeinAbschluss } from './daten';
import { Netzwerk } from './Netzwerk';
import { Wartung } from './Wartung';
import './abschluss.css';

// W25 Nach dem Abschluss. Vorbilder: Trailhead (Wartung je Zyklus, Prüfseite mit Status „Wartung fällig“),
// HubSpot (Gültigkeit, Nutzergruppen vor Ort), HBS Online (Netzwerk mit regionalen Gruppen),
// Zielbild Abschnitt 8 (Startrunde 45 Minuten als Angebot, keine Pflicht). Nur mit Abschluss.

const STATUS = { aktiv: 'aktiv', wartung_faellig: 'Wartung fällig', abgelaufen: 'abgelaufen', widerrufen: 'nicht mehr gültig' } as const;
const monatJahr = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });

export default function Seite() {
  const { data: m, isLoading, error } = useMeinAbschluss();
  if (isLoading) return <Laden />;
  const n = m?.nachweis;

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Nach dem Abschluss</p>
        {error ? (
          <p className="ak-text mt-4">Die Seite konnte nicht geladen werden: {(error as Error).message}</p>
        ) : !n ? (
          <>
            <h1 className="ak-h1 mt-2">Wartung und Netzwerk</h1>
            <p className="ak-text mt-4">Diese Seite gibt es, sobald dein Abschluss ausgestellt ist.</p>
            {featureAn('zulassung') && <Link to="/zulassung" className="ak-knopf-rand mt-6">Zur Zulassung</Link>}
          </>
        ) : (
          <>
            <h1 className="ak-h1 mt-2">Dein Abschluss</h1>
            <div className="ak-rahmen mt-8 flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="min-w-0">
                <p className="m-0 font-semibold">Matchunt Akademie · Abschluss {n.jahr}</p>
                <p className="ak-klein ak-zahl mt-1 mb-0">
                  {n.status === 'abgelaufen' ? `abgelaufen am ${monatJahr(n.valid_until)}` : `aktiv bis ${monatJahr(n.valid_until)}`} · Nr. {n.nummer}
                </p>
              </div>
              <span className={`ak-chip ${n.status === 'aktiv' ? 'ak-chip-ok' : ''}`}>{STATUS[n.status]}</span>
            </div>
            {featureAn('nachweis') && (
              <Link to="/bescheid" className="ab-weiter mt-2">Bescheid, Prüfseite und LinkedIn <ArrowRight className="h-4 w-4" /></Link>
            )}

            <Wartung m={m!} />

            {m!.aktiv ? <Netzwerk m={m!} /> : (
              <p className="ak-text mt-12">Das Netzwerk der Absolventen ist nur mit aktivem Abschluss offen.</p>
            )}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
