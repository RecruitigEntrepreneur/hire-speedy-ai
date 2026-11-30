import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Uebersicht } from '@/components/admin/nutzung/Uebersicht';
import { WegReiter } from '@/components/admin/nutzung/Weg';
import { KundenReiter } from '@/components/admin/nutzung/Kunden';
import { HeadhunterReiter } from '@/components/admin/nutzung/Headhunter';
import { PersonenReiter } from '@/components/admin/nutzung/Personen';
import { Spaeter } from '@/components/admin/nutzung/teile';
import type { Reiter, Springe } from '@/components/admin/nutzung/typen';

/**
 * Nutzung & Verhalten (Etappe 1, 30.11.2026, Variante A + 2).
 *
 * Wie Kunden und Headhunter die Plattform nutzen, nur aus Daten, die der Server ohnehin hat.
 * Seiten mit Heatmap, Aufzeichnungen und Steuern kommen mit den Etappen 3 bis 5 (mit Einwilligung)
 * und stehen bis dahin als „später“ da. Konzept: NUTZUNG_VERHALTEN_KONZEPT.md.
 *
 * Reiter, Zeitraum, Test-Schalter und Auswahl stehen in der Adresse, damit Links aus den Akten
 * direkt an die richtige Stelle führen (?reiter=personen&kunde=…).
 */

const ZEITRAEUME = [7, 30, 90, 365] as const;
const REITER: { key: Reiter; name: string; spaeter?: boolean }[] = [
  { key: 'uebersicht', name: 'Übersicht' },
  { key: 'weg', name: 'Weg' },
  { key: 'kunden', name: 'Kunden' },
  { key: 'headhunter', name: 'Headhunter' },
  { key: 'seiten', name: 'Seiten', spaeter: true },
  { key: 'personen', name: 'Personen' },
  { key: 'aufzeichnungen', name: 'Aufzeichnungen', spaeter: true },
  { key: 'steuern', name: 'Steuern', spaeter: true },
];

export default function AdminNutzung() {
  const [params, setParams] = useSearchParams();
  const reiter = (REITER.some((r) => r.key === params.get('reiter')) ? params.get('reiter') : 'uebersicht') as Reiter;
  const tageRoh = Number(params.get('tage'));
  const tage = (ZEITRAEUME as readonly number[]).includes(tageRoh) ? tageRoh : 30;
  const mitTest = params.get('test') === '1';
  const wegRolle = params.get('rolle') === 'headhunter' ? 'headhunter' : 'kunden';
  const personArt = params.get('kunde') ? 'kunde' : params.get('headhunter') ? 'headhunter' : null;
  const personId = params.get('kunde') ?? params.get('headhunter');

  const setze = useCallback((aenderung: Record<string, string | null>) => {
    setParams((alt) => {
      const neu = new URLSearchParams(alt);
      for (const [k, v] of Object.entries(aenderung)) {
        if (v == null) neu.delete(k); else neu.set(k, v);
      }
      return neu;
    }, { replace: true });
  }, [setParams]);

  const springe: Springe = useCallback((ziel, extra) => {
    setze({ reiter: ziel, kunde: null, headhunter: null, ...(extra ?? {}) });
    window.scrollTo({ top: 0 });
  }, [setze]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Nutzung & Verhalten</h1>
            <p className="text-sm text-muted-foreground">Wie Kunden und Headhunter die Plattform nutzen.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch id="nutzung-test" checked={mitTest} onCheckedChange={(an) => setze({ test: an ? '1' : null })} />
              <Label htmlFor="nutzung-test" className="text-sm text-muted-foreground">Test-Konten mitzählen</Label>
            </div>
            <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label="Zeitraum">
              {ZEITRAEUME.map((z) => (
                <Button key={z} size="sm" variant={tage === z ? 'secondary' : 'ghost'} className="h-7 px-2.5"
                  onClick={() => setze({ tage: String(z) })}>
                  {z === 365 ? '1 Jahr' : `${z} Tage`}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <Tabs value={reiter} onValueChange={(v) => setze({ reiter: v })}>
          <TabsList className="flex h-auto flex-wrap justify-start">
            {REITER.map((r) => (
              <TabsTrigger key={r.key} value={r.key} className={r.spaeter ? 'text-muted-foreground/70' : undefined}>
                {r.name}{r.spaeter && <span className="ml-1 text-[10px]">später</span>}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="uebersicht" className="mt-4">
            {reiter === 'uebersicht' && <Uebersicht tage={tage} mitTest={mitTest} springe={springe} />}
          </TabsContent>
          <TabsContent value="weg" className="mt-4">
            {reiter === 'weg' && (
              <WegReiter rolle={wegRolle} setRolle={(r) => setze({ rolle: r === 'kunden' ? null : r })}
                tage={tage} mitTest={mitTest} springe={springe} />
            )}
          </TabsContent>
          <TabsContent value="kunden" className="mt-4">
            {reiter === 'kunden' && <KundenReiter tage={tage} mitTest={mitTest} springe={springe} />}
          </TabsContent>
          <TabsContent value="headhunter" className="mt-4">
            {reiter === 'headhunter' && <HeadhunterReiter tage={tage} mitTest={mitTest} springe={springe} />}
          </TabsContent>
          <TabsContent value="personen" className="mt-4">
            {reiter === 'personen' && (
              <PersonenReiter art={personArt} id={personId} mitTest={mitTest}
                waehle={(art, id) => setze({ kunde: art === 'kunde' ? id : null, headhunter: art === 'headhunter' ? id : null })} />
            )}
          </TabsContent>
          <TabsContent value="seiten" className="mt-4 grid gap-4 md:grid-cols-2">
            <Spaeter titel="Seiten mit Heatmap"
              text="Eine Seite mit Zahlen, Heatmap (Klicks, Bewegung, Klicks ins Leere) und den Aufzeichnungen der Abbrecher nebeneinander. Kommt mit Etappe 4, nur von Personen mit Einwilligung, alle Texte geschwärzt." />
            <Spaeter titel="Aktive Zeit und gelesene Bereiche"
              text="Wie lange auf welcher Seite gearbeitet wird und bis wohin gelesen wird. Kommt mit Etappe 3, nur mit Einwilligung." />
          </TabsContent>
          <TabsContent value="aufzeichnungen" className="mt-4">
            <Spaeter titel="Aufzeichnungen"
              text="Suche über alle Aufzeichnungen, Abspielen im Admin. Kommt mit Etappe 4 (PostHog EU, Frankfurt), nur mit Einwilligung. Kandidaten-, Vertrags-, Rechnungs- und Bankbereiche werden nie aufgezeichnet." />
          </TabsContent>
          <TabsContent value="steuern" className="mt-4">
            <Spaeter titel="Steuern"
              text="Funktions-Schalter (neue Funktionen erst für einen Teil der Firmen), A/B-Tests auf der Website, Regeln für Aufzeichnungen, interne Konten und Löschfristen. Kommt mit Etappe 5." />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
