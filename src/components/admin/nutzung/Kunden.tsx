import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNutzungKunden } from '@/hooks/useNutzung';
import {
  AUFNAHME_SCHRITT, aktivierungsPunkte, dauerText, heuteBerlin, quelleName, sortiereKunden, tageZwischen, zuletztText,
} from '@/lib/nutzung';
import { cn } from '@/lib/utils';
import { Fehler, Kasten, Laden, Leer } from './teile';
import type { Springe } from './typen';

/** Reiter „Kunden“: Firmen nach Handlungsbedarf, Stellen und abgebrochene Aufnahmen. */
export function KundenReiter({ tage, mitTest, springe }: { tage: number; mitTest: boolean; springe: Springe }) {
  const navigate = useNavigate();
  const { data, isLoading, error } = useNutzungKunden(tage, mitTest);
  const heute = heuteBerlin();
  const firmen = useMemo(() => (data ? sortiereKunden(data.kunden, heute) : []), [data, heute]);
  const stellen = useMemo(
    () => (data ? [...data.stellen].sort((a, b) => a.ich_suche - b.ich_suche || (a.live_seit ?? '').localeCompare(b.live_seit ?? '')) : []),
    [data],
  );

  if (isLoading) return <Laden />;
  if (error || !data) return <Fehler fehler={error} />;

  return (
    <div className="space-y-4">
      <Kasten titel="Firmen · nach Handlungsbedarf" rechts={<span className="text-xs text-muted-foreground">{firmen.length} Firmen</span>}>
        {firmen.length === 0 ? <Leer>Keine Firmen.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 font-normal">Firma</th>
                  <th className="py-1.5 pr-3 font-normal">Aktivierung</th>
                  <th className="py-1.5 pr-3 font-normal">Reaktion</th>
                  <th className="py-1.5 pr-3 font-normal">Ungesehen</th>
                  <th className="py-1.5 pr-3 font-normal">Aktiv (30 T)</th>
                  <th className="py-1.5 font-normal">Zuletzt da</th>
                </tr>
              </thead>
              <tbody>
                {firmen.map(({ kunde: k, bedarf }) => (
                  <tr key={k.kunde_id} className="cursor-pointer border-t hover:bg-muted/50"
                    onClick={() => springe('personen', { kunde: k.kunde_id })}>
                    <td className="py-2 pr-3">
                      <span className="block font-medium">{k.name}</span>
                      <span className="block text-xs text-muted-foreground">{bedarf.grund}</span>
                    </td>
                    <td className="py-2 pr-3">
                      <span className="flex gap-1" aria-label="Aktivierung">
                        {aktivierungsPunkte(k).map((p) => (
                          <span key={p.key} title={p.name}
                            className={cn('h-2 w-2 rounded-full', p.erreicht ? 'bg-foreground' : 'bg-muted-foreground/25')} />
                        ))}
                      </span>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{dauerText(k.reaktion_median_std)}</td>
                    <td className="py-2 pr-3 tabular-nums">{k.ungesehen || '–'}</td>
                    <td className="py-2 pr-3 tabular-nums">{k.aktive_tage_30} {k.aktive_tage_30 === 1 ? 'Tag' : 'Tage'}</td>
                    <td className="py-2 tabular-nums">{zuletztText(k.zuletzt_tag, heute)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Punkte: Vertrag · Stelle live · Bewerbung angesehen · Interview · Angebot · Einstellung. Zeile öffnet die Zeitleiste.
            </p>
          </div>
        )}
      </Kasten>

      <Kasten titel="Stellen · was Headhunter anzieht" rechts={<span className="text-xs text-muted-foreground">offen, nicht pausiert</span>}>
        {stellen.length === 0 ? <Leer>Keine offenen Stellen.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 font-normal">Stelle</th>
                  <th className="py-1.5 pr-3 font-normal">Live seit</th>
                  <th className="py-1.5 pr-3 font-normal">Ich suche</th>
                  <th className="py-1.5 pr-3 font-normal">Eingereicht</th>
                  <th className="py-1.5 font-normal">Interviews</th>
                </tr>
              </thead>
              <tbody>
                {stellen.map((s) => (
                  <tr key={s.job_id} className="border-t">
                    <td className="py-2 pr-3">
                      <span className="block">{s.titel}</span>
                      <span className="block text-xs text-muted-foreground">{s.firma}</span>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{s.live_seit ? `${tageZwischen(s.live_seit, heute)} T` : '–'}</td>
                    <td className="py-2 pr-3 tabular-nums">{s.ich_suche}</td>
                    <td className="py-2 pr-3 tabular-nums">{s.eingereicht}</td>
                    <td className="py-2 tabular-nums">{s.interviews}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Kasten>

      <Kasten titel="Aufnahmen abgebrochen" rechts={<span className="text-xs text-muted-foreground">begonnen in den letzten {tage} Tagen, 24 Std. still</span>}>
        {data.abgebrochen.length === 0 ? <Leer>Keine abgebrochenen Aufnahmen.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 font-normal">Firma (aus der Aufnahme)</th>
                  <th className="py-1.5 pr-3 font-normal">Stehen geblieben bei</th>
                  <th className="py-1.5 pr-3 font-normal">Seit</th>
                  <th className="py-1.5 pr-3 font-normal">Quelle</th>
                  <th className="py-1.5 font-normal">Kontakt</th>
                </tr>
              </thead>
              <tbody>
                {data.abgebrochen.map((d) => (
                  <tr key={d.draft_id} className="cursor-pointer border-t hover:bg-muted/50"
                    onClick={() => navigate(`/admin/intakes/${d.draft_id}`)}>
                    <td className="py-2 pr-3">{d.firma ?? <span className="text-muted-foreground">noch unbekannt</span>}</td>
                    <td className="py-2 pr-3">{AUFNAHME_SCHRITT[d.schritt] ?? d.schritt}</td>
                    <td className="py-2 pr-3 tabular-nums">{zuletztText(d.seit.slice(0, 10), heute)}</td>
                    <td className="py-2 pr-3">{quelleName(d.quelle)}</td>
                    <td className="py-2">{d.kontakt ? 'angegeben' : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-muted-foreground">Zeile öffnet die Aufnahme unter „Jobaufnahmen“.</p>
          </div>
        )}
      </Kasten>
    </div>
  );
}
