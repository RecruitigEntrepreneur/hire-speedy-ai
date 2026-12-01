import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { ZIEL_NAME } from '@/lib/nutzungPosthog';
import { Kasten, Laden, Leer } from '@/components/admin/nutzung/teile';

/**
 * Website & Besucher › Tests (Etappe F, 01.12.2026): A/B-Tests der Website.
 * Fassungen verteilt PostHog über ein Feature-Flag (control/test); gezählt wird je Fassung, wie viele Besuche das Ziel
 * erreichen (benannte Klicks). Aussagekräftig erst ab etwa 1.000 Besuchen pro Woche.
 */
type Test = {
  id: string; name: string; flag: string; ziel: string; fassungen: { key: string; name: string }[];
  status: 'entwurf' | 'laeuft' | 'beendet'; start: string | null; ende: string | null; notiz: string | null;
};
type Ergebnis = { flag: string; fassungen: { fassung: string; besuche: number; ziele: number }[]; sicherheit: number | null };

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

const ZIELE = ['stelle_anfragen', 'demo_gebucht', 'fuer_headhunter', 'headhunter_bewerben'];

export function TestsAdmin() {
  const qc = useQueryClient();
  const tests = useQuery({
    queryKey: ['nutzung', 'tests'],
    queryFn: async () => { const { data, error } = await rpc('admin_tests'); if (error) throw new Error(error.message); return (data ?? []) as Test[]; },
  });
  const laufend = (tests.data ?? []).filter((t) => t.status !== 'entwurf');
  const ergebnisse = useQuery({
    queryKey: ['nutzung', 'tests-ergebnisse', laufend.map((t) => t.flag).join(',')],
    enabled: laufend.length > 0,
    queryFn: async () => (await supabase.functions.invoke('nutzung-posthog', { body: { action: 'tests', tests: laufend.map((t) => ({ flag: t.flag, ziel: t.ziel })) } })).data as { ergebnisse?: Ergebnis[] } | null,
    staleTime: 5 * 60_000,
  });
  const [neu, setNeu] = useState({ name: '', flag: '', ziel: 'stelle_anfragen', a: 'A (bisher)', b: 'B (neu)' });

  const speichern = async (t: Partial<Test> & { status: Test['status'] }) => {
    const { error } = await rpc('admin_test_speichern', {
      p_id: t.id ?? null, p_name: t.name, p_flag: t.flag, p_ziel: t.ziel, p_fassungen: t.fassungen ?? null, p_status: t.status, p_notiz: t.notiz ?? null,
    });
    if (error) { toast.error(error.message); return false; }
    await qc.invalidateQueries({ queryKey: ['nutzung', 'tests'] });
    return true;
  };

  if (tests.isLoading) return <Laden />;
  if (tests.error) return <Leer>Die Tests konnten nicht geladen werden (Migration noch nicht ausgeführt?).</Leer>;

  return (
    <div className="space-y-4">
      {(tests.data ?? []).length === 0 && <Leer>Noch keine Tests. Sinnvoll ab etwa 1.000 Besuchen pro Woche; vorher entscheidet der Zufall.</Leer>}
      {(tests.data ?? []).map((t) => {
        const e = ergebnisse.data?.ergebnisse?.find((x) => x.flag === t.flag);
        const name = (key: string) => t.fassungen.find((f) => f.key === key)?.name ?? key;
        return (
          <Kasten key={t.id} titel={t.name}
            rechts={<span className="text-xs text-muted-foreground">{t.status === 'laeuft' ? `läuft seit ${t.start ? format(new Date(t.start), 'dd.MM.', { locale: de }) : '–'}` : t.status === 'beendet' ? 'beendet' : 'Entwurf'} · Ziel: {ZIEL_NAME[t.ziel] ?? t.ziel}</span>}>
            {t.status === 'entwurf' ? (
              <p className="text-sm text-muted-foreground">Vor dem Start: Feature-Flag <code>{t.flag}</code> in PostHog mit den Fassungen {t.fassungen.map((f) => f.key).join(' / ')} anlegen und Fassung B im Website-Code einbauen (<code>testFassung('{t.flag}')</code>).</p>
            ) : !e || e.fassungen.length === 0 ? <Leer>Noch keine Besuche in diesem Test.</Leer> : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 pr-2 font-normal">Fassung</th><th className="py-1 pr-2 font-normal">Besuche</th><th className="py-1 pr-2 font-normal">Ziel erreicht</th><th className="py-1 font-normal">Quote</th></tr></thead>
                <tbody>
                  {e.fassungen.map((f) => (
                    <tr key={f.fassung} className="border-t">
                      <td className="py-1.5 pr-2">{name(f.fassung)}</td><td className="py-1.5 pr-2 tabular-nums">{f.besuche}</td>
                      <td className="py-1.5 pr-2 tabular-nums">{f.ziele}</td><td className="py-1.5 tabular-nums">{f.besuche ? `${Math.round((f.ziele / f.besuche) * 1000) / 10} %` : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {e?.sicherheit != null && <p className="mt-2 text-sm">Sicherheit, dass die beste Fassung wirklich besser ist: <b className="font-medium">{e.sicherheit.toLocaleString('de-DE')} %</b> {e.sicherheit < 95 ? '(noch nicht entschieden, ab 95 %)' : ''}</p>}
            <div className="mt-3 flex justify-end gap-2">
              {t.status === 'entwurf' && <Button size="sm" onClick={() => void speichern({ ...t, status: 'laeuft' })}>Starten</Button>}
              {t.status === 'laeuft' && <Button size="sm" variant="secondary" onClick={() => void speichern({ ...t, status: 'beendet' })}>Beenden</Button>}
            </div>
          </Kasten>
        );
      })}
      <Kasten titel="Neuer Test">
        <div className="grid gap-2 sm:grid-cols-2">
          <Input className="h-8 text-sm" placeholder="Name, z. B. Überschrift Startseite" value={neu.name} onChange={(e) => setNeu({ ...neu, name: e.target.value })} />
          <Input className="h-8 text-sm" placeholder="Flag, z. B. startseite-ueberschrift" value={neu.flag} onChange={(e) => setNeu({ ...neu, flag: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-') })} />
          <Input className="h-8 text-sm" placeholder="Fassung A" value={neu.a} onChange={(e) => setNeu({ ...neu, a: e.target.value })} />
          <Input className="h-8 text-sm" placeholder="Fassung B" value={neu.b} onChange={(e) => setNeu({ ...neu, b: e.target.value })} />
          <label className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">Ziel</span>
            <select className="rounded-md border bg-transparent px-2 py-1 text-sm" value={neu.ziel} onChange={(e) => setNeu({ ...neu, ziel: e.target.value })}>
              {ZIELE.map((z) => <option key={z} value={z}>{ZIEL_NAME[z] ?? z}</option>)}
            </select>
          </label>
          <div className="flex justify-end">
            <Button size="sm" disabled={!neu.name.trim() || neu.flag.length < 3} onClick={async () => {
              const ok = await speichern({ name: neu.name.trim(), flag: neu.flag, ziel: neu.ziel, fassungen: [{ key: 'control', name: neu.a }, { key: 'test', name: neu.b }], status: 'entwurf' });
              if (ok) setNeu({ name: '', flag: '', ziel: 'stelle_anfragen', a: 'A (bisher)', b: 'B (neu)' });
            }}>Als Entwurf anlegen</Button>
          </div>
        </div>
      </Kasten>
    </div>
  );
}
