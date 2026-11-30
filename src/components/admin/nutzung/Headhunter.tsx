import { useNavigate } from 'react-router-dom';
import { useNutzungHeadhunter } from '@/hooks/useNutzung';
import { HH_SCHRITT, WERKZEUGE, dauerText, heuteBerlin, monatName, zuletztText } from '@/lib/nutzung';
import { Fehler, Kasten, Laden, Leer, Zeile } from './teile';
import type { Springe } from './typen';

/**
 * Reiter „Headhunter“: wer im Onboarding hängt, wer auf uns wartet, wer bleibt, wer einschläft.
 * Bewusst ohne Stunden je Person und ohne Rangliste; „zuletzt da“ dient nur dem Nachfragen.
 */
export function HeadhunterReiter({ tage, mitTest, springe }: { tage: number; mitTest: boolean; springe: Springe }) {
  const navigate = useNavigate();
  const { data, isLoading, error } = useNutzungHeadhunter(tage, mitTest);
  const heute = heuteBerlin();
  if (isLoading) return <Laden />;
  if (error || !data) return <Fehler fehler={error} />;

  const anteil = (n: number | null, von: number) => (n == null ? '–' : `${n} von ${von}`);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Kasten titel="Im Onboarding hängen geblieben" rechts={<span className="text-xs text-muted-foreground">seit mehr als 24 Std.</span>}>
          {data.haengen.length === 0 ? <Leer>Niemand.</Leer> : data.haengen.map((h) => (
            <Zeile key={`${h.case_id}-${h.user_id}`}
              links={<>{h.name} <span className="text-muted-foreground">· bei {HH_SCHRITT[h.schritt] ?? h.schritt}</span></>}
              rechts={zuletztText(h.seit.slice(0, 10), heute)}
              onClick={h.case_id ? () => navigate(`/admin/recruiters/${h.case_id}`) : undefined} />
          ))}
        </Kasten>
        <Kasten titel="Wartet auf unsere Freigabe"
          rechts={<span className="text-xs text-muted-foreground">Median {dauerText(data.wartezeit_freigabe_median_std)}</span>}>
          {data.wartet_freigabe.length === 0 ? <Leer>Niemand wartet.</Leer> : data.wartet_freigabe.map((w) => (
            <Zeile key={w.case_id} links={w.name} rechts={`fertig ${zuletztText(w.seit.slice(0, 10), heute)}`}
              onClick={() => navigate(`/admin/recruiters/${w.case_id}`)} />
          ))}
        </Kasten>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Kasten titel="Bleiben sie dabei?" rechts={<span className="text-xs text-muted-foreground">aktiv in der Woche nach Freischaltung</span>}>
          {data.kohorten.length === 0 ? <Leer>In den letzten vier Monaten niemand freigeschaltet.</Leer> : (
            <div className="grid grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,0.8fr))] gap-x-3 gap-y-1.5 text-sm">
              <span className="text-xs text-muted-foreground">Freigeschaltet im</span>
              <span className="text-xs text-muted-foreground">Woche 1</span>
              <span className="text-xs text-muted-foreground">Woche 4</span>
              <span className="text-xs text-muted-foreground">Woche 12</span>
              {data.kohorten.map((k) => (
                <div key={k.monat} className="contents">
                  <span>{monatName(k.monat)}</span>
                  <span className="tabular-nums">{anteil(k.woche1, k.woche1_von)}</span>
                  <span className="tabular-nums">{anteil(k.woche4, k.woche4_von)}</span>
                  <span className="tabular-nums">{anteil(k.woche12, k.woche12_von)}</span>
                </div>
              ))}
            </div>
          )}
        </Kasten>
        <Kasten titel="Ruhende Partner" rechts={<span className="text-xs text-muted-foreground">früher eingereicht, 30 Tage nicht da</span>}>
          {data.ruhend.length === 0 ? <Leer>Niemand.</Leer> : data.ruhend.slice(0, 8).map((r) => (
            <Zeile key={r.user_id} links={r.name} rechts={`zuletzt ${zuletztText(r.zuletzt, heute)}`}
              onClick={() => springe('personen', { headhunter: r.user_id })} />
          ))}
        </Kasten>
      </div>

      <Kasten titel="Werkzeuge" rechts={<span className="text-xs text-muted-foreground">alle Headhunter zusammen, letzte {tage} Tage</span>}>
        <div className="grid gap-x-8 md:grid-cols-2">
          {WERKZEUGE.map(([key, name]) => <Zeile key={key} links={name} rechts={data.werkzeuge[key] ?? 0} />)}
        </div>
      </Kasten>

      <p className="text-xs text-muted-foreground">
        Keine Stunden je Person, keine Rangliste. Nutzung hat keine Folgen für Liga, Partnerstatus oder Honorar.
      </p>
    </div>
  );
}
