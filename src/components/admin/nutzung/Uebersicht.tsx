import { useNutzungUebersicht } from '@/hooks/useNutzung';
import {
  AKTIVIERUNG_HEADHUNTER, AKTIVIERUNG_KUNDEN, abbruchName, dauerText,
} from '@/lib/nutzung';
import { aufnahmeAdresse } from '@/lib/nutzungPosthog';
import { Fehler, Kasten, Kennzahl, Laden, Leer, Zeile } from './teile';
import type { Springe } from './typen';

/** Reiter „Übersicht“: was diese Woche los ist und wo es hakt. */
export function Uebersicht({ tage, mitTest, springe }: { tage: number; mitTest: boolean; springe: Springe }) {
  const { data, isLoading, error } = useNutzungUebersicht(tage, mitTest);
  if (isLoading) return <Laden />;
  if (error || !data) return <Fehler fehler={error} />;

  const k = data.kennzahlen;
  const a = data.aufmerksamkeit;
  const kundenSchritte = data.aktivierung_kunden.filter((z) => z.schritt !== 'angebot');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl name="Kunden aktiv (7 Tage)" wert={k.kunden_aktiv_woche} />
        <Kennzahl name="Headhunter aktiv (7 Tage)" wert={k.headhunter_aktiv_woche} />
        <Kennzahl name="Reaktionszeit Kunde" wert={dauerText(k.reaktionszeit_median_std)}
          hinweis="Einreichung bis erstes Öffnen, Median" />
        <Kennzahl name="Ungesehene Bewerbungen" wert={k.ungesehen} hinweis="älter als 3 Tage" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Kasten titel="Aktivierung Kunden" rechts={<span className="text-xs text-muted-foreground">Firmen bisher</span>}>
          {kundenSchritte.map((z) => (
            <Zeile key={z.schritt} links={AKTIVIERUNG_KUNDEN[z.schritt] ?? z.schritt} rechts={z.anzahl} />
          ))}
        </Kasten>
        <Kasten titel="Aktivierung Headhunter" rechts={<span className="text-xs text-muted-foreground">Personen bisher</span>}>
          {data.aktivierung_headhunter.map((z) => (
            <Zeile key={z.schritt} links={AKTIVIERUNG_HEADHUNTER[z.schritt] ?? z.schritt} rechts={z.anzahl} />
          ))}
        </Kasten>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Kasten titel="Wo abgebrochen wird" rechts={<span className="text-xs text-muted-foreground">letzte {tage} Tage</span>}>
          {data.abbrueche.length === 0 ? <Leer>Keine Abbrüche.</Leer> : data.abbrueche.slice(0, 5).map((ab) => (
            <Zeile key={`${ab.bereich}-${ab.schritt}`} links={abbruchName(ab)}
              rechts={ab.bereich === 'aufnahme' ? <>{ab.anzahl}× · <span className="underline underline-offset-2">Ansehen</span></> : `${ab.anzahl}×`}
              onClick={() => (ab.bereich === 'aufnahme'
                ? springe('seiten', { seite: aufnahmeAdresse(ab.schritt) })
                : springe('headhunter'))} />
          ))}
          <p className="mt-2 px-1 text-[11px] text-muted-foreground">„Ansehen“ öffnet Heatmap und Aufzeichnungen dieses Schritts (nur Besucher mit Einwilligung).</p>
        </Kasten>
        <Kasten titel="Braucht Aufmerksamkeit">
          {a.kunden_ohne_antwort.slice(0, 3).map((x) => (
            <Zeile key={x.kunde_id} links={`Kunde antwortet nicht: ${x.name}`} rechts={`${x.tage} T`}
              onClick={() => springe('personen', { kunde: x.kunde_id })} />
          ))}
          {a.stellen_ohne_suchende.slice(0, 3).map((x) => (
            <Zeile key={x.job_id} links={`Stelle ohne Suchende: ${x.titel}`} rechts={`${x.tage} T`}
              onClick={() => springe('kunden')} />
          ))}
          <Zeile links="Ruhende Partner" rechts={a.ruhende_partner} onClick={() => springe('headhunter')} />
          {a.kunden_ohne_antwort.length === 0 && a.stellen_ohne_suchende.length === 0 && a.ruhende_partner === 0 && (
            <Leer>Gerade nichts.</Leer>
          )}
        </Kasten>
      </div>
    </div>
  );
}
