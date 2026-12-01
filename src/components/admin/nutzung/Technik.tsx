import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { seitenName } from '@/lib/nutzungPosthog';
import { Kasten, Kennzahl, Laden, Leer } from './teile';
import { NichtVerbunden } from './Seiten';
import { Abspieler } from './Abspieler';

/** Nutzung & Verhalten › Technik (Etappe F, 01.12.2026): Fehler aus PostHog und KI-Aufrufe aus unserer Messung. */
type Fehler = {
  fingerabdruck: string; art: string; meldung: string; pfad: string; bereich: string; anzahl: number; besuche: number;
  browser: string; erst: string; zuletzt: string; sitzungen: string[];
};
type Ki = { zweck: string; aufrufe: number; fehler: number; dauer_ms: number | null; tokens_ein: number | null; tokens_aus: number | null; modell: string | null; zuletzt: string };
type Status = 'neu' | 'in_arbeit' | 'erledigt' | 'ignoriert';
const STATUS_NAME: Record<Status, string> = { neu: 'neu', in_arbeit: 'in Arbeit', erledigt: 'erledigt', ignoriert: 'ignoriert' };

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

export function TechnikReiter({ tage }: { tage: number }) {
  const qc = useQueryClient();
  const [spiel, setSpiel] = useState<string | null>(null);
  const fehler = useQuery({
    queryKey: ['nutzung', 'fehler', tage],
    queryFn: async () => (await supabase.functions.invoke('nutzung-posthog', { body: { action: 'fehler', tage: Math.min(tage, 90) } })).data as { verbunden?: boolean; fehler?: Fehler[] } | null,
    staleTime: 2 * 60_000,
  });
  const status = useQuery({
    queryKey: ['nutzung', 'fehler-status'],
    queryFn: async () => { const { data } = await rpc('admin_fehler_status', {}); return (data ?? {}) as Record<string, { status: Status }>; },
  });
  const ki = useQuery({
    queryKey: ['nutzung', 'ki', tage],
    queryFn: async () => { const { data, error } = await rpc('admin_ki_aufrufe', { p_tage: tage }); if (error) throw new Error(error.message); return (data ?? []) as Ki[]; },
  });

  const setze = async (fp: string, s: Status) => {
    const { error } = await rpc('admin_fehler_setzen', { p_fingerabdruck: fp, p_status: s });
    if (error) toast.error(error.message); else await qc.invalidateQueries({ queryKey: ['nutzung', 'fehler-status'] });
  };

  const liste = fehler.data?.fehler ?? [];
  if (spiel) return <Abspieler id={spiel} titel="Besuch mit Fehler" onZurueck={() => setSpiel(null)} />;
  const offen = liste.filter((f) => (status.data?.[f.fingerabdruck]?.status ?? 'neu') !== 'erledigt' && status.data?.[f.fingerabdruck]?.status !== 'ignoriert');
  const kiSumme = (ki.data ?? []).reduce((s, k) => ({ a: s.a + k.aufrufe, f: s.f + k.fehler }), { a: 0, f: 0 });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl name="Fehler" wert={liste.reduce((s, f) => s + f.anzahl, 0)} hinweis={`${liste.length} verschiedene`} />
        <Kennzahl name="davon offen" wert={offen.length} />
        <Kennzahl name="KI-Aufrufe" wert={kiSumme.a} />
        <Kennzahl name="KI-Fehlerquote" wert={kiSumme.a ? `${Math.round((kiSumme.f / kiSumme.a) * 1000) / 10} %` : '–'} />
      </div>

      <Kasten titel="Fehler">
        {fehler.isLoading ? <Laden /> : !fehler.data?.verbunden ? <NichtVerbunden /> : liste.length === 0 ? <Leer>Keine Fehler im Zeitraum. Erfasst werden nur Besuche mit Einwilligung.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 pr-2 font-normal">Meldung</th><th className="py-1 pr-2 font-normal">Wo</th><th className="py-1 pr-2 font-normal">Anzahl</th>
                <th className="py-1 pr-2 font-normal">Browser</th><th className="py-1 pr-2 font-normal">Zuletzt</th><th className="py-1 font-normal">Status</th>
              </tr></thead>
              <tbody>
                {liste.map((f) => {
                  const st = (status.data?.[f.fingerabdruck]?.status ?? 'neu') as Status;
                  return (
                    <tr key={f.fingerabdruck} className={cn('border-t align-top', (st === 'erledigt' || st === 'ignoriert') && 'text-muted-foreground')}>
                      <td className="py-2 pr-2">
                        <p className="font-medium">{f.art || 'Fehler'}</p>
                        <p className="text-xs text-muted-foreground">{f.meldung}</p>
                        {f.sitzungen.length > 0 && (
                          <div className="mt-1 flex gap-2 text-xs">
                            {f.sitzungen.map((s, i) => <button key={s} type="button" className="underline-offset-2 hover:underline" onClick={() => setSpiel(s)}>▶ Aufzeichnung {i + 1}</button>)}
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-2">{f.bereich ? `${f.bereich === 'aufnahme' ? 'Aufnahme' : f.bereich === 'plattform' ? 'Plattform' : 'Website'} › ` : ''}{seitenName(f.pfad)}</td>
                      <td className="py-2 pr-2 tabular-nums">{f.anzahl}<span className="text-xs text-muted-foreground"> · {f.besuche} Besuche</span></td>
                      <td className="py-2 pr-2">{f.browser}</td>
                      <td className="py-2 pr-2 whitespace-nowrap">{f.zuletzt ? formatDistanceToNow(new Date(f.zuletzt), { addSuffix: true, locale: de }) : '–'}</td>
                      <td className="py-2">
                        <select className="rounded-md border bg-transparent px-1 py-0.5 text-xs" value={st} onChange={(e) => void setze(f.fingerabdruck, e.target.value as Status)}>
                          {(Object.keys(STATUS_NAME) as Status[]).map((s) => <option key={s} value={s}>{STATUS_NAME[s]}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Kasten>

      <Kasten titel="KI-Aufrufe je Funktion">
        {ki.isLoading ? <Laden /> : ki.error ? <Leer>Die Messung ist noch nicht eingerichtet (Migration ausstehend).</Leer> : (ki.data ?? []).length === 0 ? <Leer>Noch keine gemessenen Aufrufe.</Leer> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 pr-2 font-normal">Funktion</th><th className="py-1 pr-2 font-normal">Aufrufe</th><th className="py-1 pr-2 font-normal">Dauer Ø</th>
              <th className="py-1 pr-2 font-normal">Tokens (ein/aus)</th><th className="py-1 pr-2 font-normal">Fehler</th><th className="py-1 font-normal">Zuletzt</th>
            </tr></thead>
            <tbody>
              {(ki.data ?? []).map((k) => (
                <tr key={k.zweck} className="border-t">
                  <td className="py-1.5 pr-2">{k.zweck}<span className="block text-xs text-muted-foreground">{k.modell}</span></td>
                  <td className="py-1.5 pr-2 tabular-nums">{k.aufrufe}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{k.dauer_ms != null ? `${(k.dauer_ms / 1000).toFixed(1).replace('.', ',')} s` : '–'}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{(k.tokens_ein ?? 0).toLocaleString('de-DE')} / {(k.tokens_aus ?? 0).toLocaleString('de-DE')}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{k.fehler}</td>
                  <td className="py-1.5 whitespace-nowrap">{format(new Date(k.zuletzt), 'dd.MM. HH:mm', { locale: de })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Nur Zahlen (Zweck, Modell, Dauer, Tokens, Erfolg), nie Eingaben oder Antworten; nach 180 Tagen gelöscht. Gemessen werden Functions über die gemeinsame KI-Schnittstelle; ältere Functions mit eigenem Aufruf folgen.</p>
      </Kasten>
    </div>
  );
}
