import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useKampagnenLinks, useWebsiteDaten, type WebsiteZeile } from '@/hooks/useHerkunft';
import { HERKUNFT_WERTE, HERKUNFT_NAME, herkunftText, type LinkKurz } from '@/lib/herkunft';
import { EinwilligungenAuswertung } from '@/components/admin/website/EinwilligungenAuswertung';
import { BesucherHerkunft } from '@/components/admin/website/BesucherHerkunft';
import { ChatsAdmin } from '@/components/admin/website/ChatsAdmin';
import { SucheUndLinkedIn, WerbungAdmin } from '@/components/admin/website/SucheUndWerbung';
import { TestsAdmin } from '@/components/admin/website/TestsAdmin';
import { FadenUebersicht } from '@/components/admin/website/FadenUebersicht';

/**
 * Website & Besucher (24.11.2026).
 *
 * Was heute schon echt ist (Stufe 1, ohne Einwilligung): woher die Anfragen kommen – Antwort auf
 * „Wie sind Sie auf uns gekommen?“, Quelle aus dem Website-Link (?quelle=) und Kampagnen-Links –,
 * der Weg von der Anfrage bis zur Besetzung, die Firmen, die angefragt haben, und die Sprache der Anfragen.
 * Besuche, Heatmaps, Besucherfirmen und Einwilligungen kommen erst mit den Werkzeugen der Website;
 * diese Reiter sagen das offen, statt Beispielzahlen zu zeigen.
 */

const ZEITRAEUME = [7, 30, 90, 365] as const;
const LIVE = ['published', 'filled', 'closed', 'paused'];
const SPRACHE: Record<string, string> = { de: 'Deutsch', 'de-AT': 'Deutsch (Österreich)', 'de-CH': 'Deutsch (Schweiz)', en: 'English', sv: 'Svenska', nb: 'Norsk' };

function zaehle<T>(liste: T[], schluessel: (x: T) => string | null) {
  const m = new Map<string, number>();
  liste.forEach((x) => { const k = schluessel(x) ?? ''; m.set(k, (m.get(k) ?? 0) + 1); });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function Balken({ name, zahl, max }: { name: string; zahl: number; max: number }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_2.5rem] items-center gap-3 py-1.5 text-sm">
      <span className="truncate">{name}</span>
      <span className="h-2 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${max ? Math.max(4, (zahl / max) * 100) : 0}%` }} />
      </span>
      <span className="text-right tabular-nums">{zahl}</span>
    </div>
  );
}

function Spaeter({ titel, text }: { titel: string; text: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{titel}</CardTitle>
        <CardDescription>{text}</CardDescription>
      </CardHeader>
    </Card>
  );
}

export default function AdminWebsite() {
  const navigate = useNavigate();
  // Links aus Teams und Mails springen direkt in einen Reiter (?reiter=chat).
  const [adresse] = useSearchParams();
  const reiterAusAdresse = adresse.get('reiter') ?? 'uebersicht';
  const [tage, setTage] = useState<(typeof ZEITRAEUME)[number]>(30);
  const { data, isLoading, error } = useWebsiteDaten(tage);
  const kampagnen = useKampagnenLinks();

  const auswertung = useMemo(() => {
    if (!data) return null;
    const { zeilen, stand, links } = data;
    const mitKontakt = zeilen.filter((z) => z.contact_email || z.submitted_at);
    const eingereicht = zeilen.filter((z) => z.submitted_at);
    const angenommen = zeilen.filter((z) => z.accepted_at);
    const live = zeilen.filter((z) => z.job_id && LIVE.includes(stand[z.job_id] ?? ''));
    const besetzt = zeilen.filter((z) => z.job_id && stand[z.job_id] === 'filled');
    const herkunft = zaehle(mitKontakt, (z) => z.herkunft);
    const quellen = zaehle(mitKontakt.filter((z) => z.quelle), (z) => z.quelle);
    const kampagnenZahl = zaehle(
      mitKontakt.filter((z) => z.link_id && links[z.link_id]?.link_type === 'campaign'),
      (z) => (z.link_id ? links[z.link_id].campaign_key || links[z.link_id].label : null),
    );
    const sprachen = zaehle(mitKontakt, (z) => z.language);
    return { mitKontakt, eingereicht, angenommen, live, besetzt, herkunft, quellen, kampagnenZahl, sprachen, links, stand };
  }, [data]);

  const standText = (z: WebsiteZeile, s: Record<string, string>) =>
    z.job_id && s[z.job_id] === 'filled' ? 'besetzt'
      : z.job_id && LIVE.includes(s[z.job_id] ?? '') ? 'Stelle live'
      : z.accepted_at ? 'angenommen'
      : z.submitted_at ? 'eingereicht' : 'begonnen';

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Website & Besucher</h1>
            <p className="text-sm text-muted-foreground">Woher Anfragen kommen und was daraus wird.</p>
          </div>
          <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label="Zeitraum">
            {ZEITRAEUME.map((z) => (
              <Button key={z} size="sm" variant={tage === z ? 'secondary' : 'ghost'} className="h-7 px-2.5" onClick={() => setTage(z)}>
                {z === 365 ? '1 Jahr' : `${z} Tage`}
              </Button>
            ))}
          </div>
        </div>

        {data?.spaltenFehlen && (
          <Alert>
            <AlertDescription>
              Die Felder für die Herkunft sind in dieser Datenbank noch nicht angelegt (Migration 20261124120000).
              Bis dahin zeigt die Seite nur Links und Stände.
            </AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue={reiterAusAdresse}>
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="uebersicht">Übersicht</TabsTrigger>
            <TabsTrigger value="besucher">Besucher</TabsTrigger>
            <TabsTrigger value="firmen">Firmen</TabsTrigger>
            <TabsTrigger value="kampagnen">Kampagnen-Links</TabsTrigger>
            <TabsTrigger value="suche">Suche &amp; LinkedIn</TabsTrigger>
            <TabsTrigger value="werbung">Werbung</TabsTrigger>
            <TabsTrigger value="tests">Tests</TabsTrigger>
            <TabsTrigger value="chat">Chat</TabsTrigger>
            <TabsTrigger value="einwilligungen">Einwilligungen</TabsTrigger>
            <TabsTrigger value="sprachen">Sprachen</TabsTrigger>
          </TabsList>

          {isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : error || !auswertung ? (
            <p className="py-10 text-sm text-destructive">Die Daten konnten nicht geladen werden.</p>
          ) : (
            <>
              <TabsContent value="uebersicht" className="mt-4 grid gap-4 lg:grid-cols-2">
                {/* Faden bis zur Besetzung (Etappe H, 01.12.2026) */}
                <FadenUebersicht tage={tage} />
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Von der Anfrage zur Besetzung</CardTitle>
                    <CardDescription>Aufnahmen der letzten {tage === 365 ? '12 Monate' : `${tage} Tage`}. Besuche stehen im Reiter „Besucher“.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {[
                      ['Aufnahme mit Kontakt', auswertung.mitKontakt.length],
                      ['Eingereicht', auswertung.eingereicht.length],
                      ['Angenommen', auswertung.angenommen.length],
                      ['Stelle live', auswertung.live.length],
                      ['Besetzt', auswertung.besetzt.length],
                    ].map(([n, z]) => <Balken key={n as string} name={n as string} zahl={z as number} max={auswertung.mitKontakt.length} />)}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Woher die Anfragen kommen</CardTitle>
                    <CardDescription>Antwort auf „Wie sind Sie auf uns gekommen?“ (freiwillig).</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {auswertung.mitKontakt.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Noch keine Aufnahmen in diesem Zeitraum.</p>
                    ) : (
                      [...HERKUNFT_WERTE.map((w) => [HERKUNFT_NAME[w], auswertung.herkunft.find(([k]) => k === w)?.[1] ?? 0] as const),
                        ['ohne Angabe', auswertung.herkunft.find(([k]) => k === '')?.[1] ?? 0] as const]
                        .filter(([, z]) => z > 0)
                        .sort((a, b) => b[1] - a[1])
                        .map(([n, z]) => <Balken key={n} name={n} zahl={z} max={auswertung.mitKontakt.length} />)
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Quellen aus Website-Links</CardTitle>
                    <CardDescription>Kennung aus Links wie matchunt.ai/?quelle=linkedin-nov – erste Quelle zählt.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {auswertung.quellen.length === 0
                      ? <p className="text-sm text-muted-foreground">Noch keine Anfrage über einen Website-Link mit Quelle.</p>
                      : auswertung.quellen.map(([n, z]) => <Balken key={n} name={n} zahl={z} max={auswertung.quellen[0][1]} />)}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Kampagnen-Links</CardTitle>
                    <CardDescription>Aufnahmen über Aufnahme-Links der Art „Kampagne“.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {auswertung.kampagnenZahl.length === 0
                      ? <p className="text-sm text-muted-foreground">Noch keine Aufnahme über einen Kampagnen-Link.</p>
                      : auswertung.kampagnenZahl.map(([n, z]) => <Balken key={n} name={n} zahl={z} max={auswertung.kampagnenZahl[0][1]} />)}
                  </CardContent>
                </Card>

                <div className="lg:col-span-2">
                  <Spaeter titel="Suchbegriffe bei Google" text="Stehen im Reiter „Suche & LinkedIn“, sobald die Google Search Console in PostHog verbunden ist. Besuche aus Google, LinkedIn und KI-Assistenten zeigt der Reiter schon jetzt." />
                </div>
              </TabsContent>

              <TabsContent value="besucher" className="mt-4">
                {/* Herkunft der Besucher aus PostHog (Etappe C, 01.12.2026); Heatmaps und Aufzeichnungen: Nutzung & Verhalten */}
                <BesucherHerkunft tage={tage} />
              </TabsContent>

              <TabsContent value="firmen" className="mt-4 space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Firmen, die angefragt haben</CardTitle>
                    <CardDescription>Angaben aus der Aufnahme, so wie die Firma sie selbst gemacht hat.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <FirmenTabelle zeilen={auswertung.mitKontakt} links={auswertung.links} stand={auswertung.stand} standText={standText} />
                  </CardContent>
                </Card>
                <Spaeter titel="Besucherfirmen ohne Anfrage" text="Welche Firma die Seite besucht hat – nie welche Person. Kommt mit dem Werkzeug für „Firmen-Erkennung“ (Stufe 4), nur mit Zustimmung und nach Prüfung durch den Anwalt." />
              </TabsContent>

              <TabsContent value="kampagnen" className="mt-4 space-y-4">
                <Card>
                  <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                    <div>
                      <CardTitle className="text-base">Kampagnen-Links</CardTitle>
                      <CardDescription>Aufnahme-Links der Art „Kampagne“. Angelegt werden sie unter Aufnahme-Links.</CardDescription>
                    </div>
                    <Button size="sm" className="gap-1.5" onClick={() => navigate('/admin/intake-links')}><Plus className="h-4 w-4" />Neuer Link</Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    {kampagnen.isLoading ? (
                      <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                    ) : !kampagnen.data?.length ? (
                      <p className="p-6 text-sm text-muted-foreground">Noch kein Kampagnen-Link angelegt.</p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Kennung</TableHead>
                            <TableHead>Quelle</TableHead>
                            <TableHead className="text-right">Begonnen</TableHead>
                            <TableHead className="text-right">Eingereicht</TableHead>
                            <TableHead className="text-right">Angelegt</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {kampagnen.data.map((l) => (
                            <TableRow key={l.id}>
                              <TableCell>
                                <span className="font-medium">{l.label}</span>
                                {l.revoked_at && <Badge variant="outline" className="ml-2 text-[10px] font-normal">gesperrt</Badge>}
                              </TableCell>
                              <TableCell className="text-muted-foreground">{l.campaign_key || '—'}</TableCell>
                              <TableCell className="text-muted-foreground">{l.source || '—'}</TableCell>
                              <TableCell className="text-right tabular-nums">{l.begonnen}</TableCell>
                              <TableCell className="text-right tabular-nums">{l.eingereicht}</TableCell>
                              <TableCell className="text-right text-xs text-muted-foreground">{format(new Date(l.created_at), 'dd.MM.yyyy', { locale: de })}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
                <p className="text-xs text-muted-foreground">
                  Website-Links mit Quelle (z. B. matchunt.ai/?quelle=messe-herbst) brauchen keinen eigenen Aufnahme-Link: die Quelle
                  wandert bis in die Aufnahme und steht in der Übersicht unter „Quellen aus Website-Links“.
                </p>
              </TabsContent>

              <TabsContent value="suche" className="mt-4">
                <SucheUndLinkedIn tage={tage} />
              </TabsContent>

              <TabsContent value="werbung" className="mt-4">
                <WerbungAdmin tage={tage} />
              </TabsContent>

              <TabsContent value="tests" className="mt-4">
                <TestsAdmin />
              </TabsContent>

              <TabsContent value="chat" className="mt-4">
                <ChatsAdmin />
              </TabsContent>

              <TabsContent value="einwilligungen" className="mt-4">
                <EinwilligungenAuswertung tage={tage} />
              </TabsContent>

              <TabsContent value="sprachen" className="mt-4 grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Sprache der Anfragen</CardTitle>
                    <CardDescription>In welcher Sprache die Aufnahme ausgefüllt wurde.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {auswertung.sprachen.length === 0
                      ? <p className="text-sm text-muted-foreground">Noch keine Aufnahmen in diesem Zeitraum.</p>
                      : auswertung.sprachen.map(([k, z]) => <Balken key={k} name={SPRACHE[k] ?? (k || 'nicht gewählt (Deutsch)')} zahl={z} max={auswertung.mitKontakt.length} />)}
                  </CardContent>
                </Card>
                <Spaeter titel="Sprache der Website-Besucher" text="Spracheinstellung der Besucher steht jetzt im Reiter „Besucher“ (Kasten „Gerät und Sprache“)." />
              </TabsContent>
            </>
          )}
        </Tabs>
      </div>
    </DashboardLayout>
  );
}

function FirmenTabelle({ zeilen, links, stand, standText }: {
  zeilen: WebsiteZeile[];
  links: Record<string, LinkKurz>;
  stand: Record<string, string>;
  standText: (z: WebsiteZeile, s: Record<string, string>) => string;
}) {
  const firmen = zeilen.filter((z) => z.company_name);
  if (!firmen.length) return <p className="p-6 text-sm text-muted-foreground">Noch keine Firma in diesem Zeitraum.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Firma</TableHead>
          <TableHead>Branche · Größe</TableHead>
          <TableHead>Gekommen über</TableHead>
          <TableHead>Stand</TableHead>
          <TableHead className="text-right">Seit</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {firmen.map((z) => {
          const s = standText(z, stand);
          return (
            <TableRow key={z.id}>
              <TableCell className="font-medium">{z.company_name}</TableCell>
              <TableCell className="text-muted-foreground">
                {[z.company_industry, z.company_size && `${z.company_size} MA`].filter(Boolean).join(' · ') || '—'}
              </TableCell>
              <TableCell>{herkunftText(z, z.link_id ? links[z.link_id] : null) ?? <span className="text-muted-foreground">—</span>}</TableCell>
              <TableCell>
                <Badge variant="outline" className={cn('font-normal', (s === 'besetzt' || s === 'Stelle live') && 'border-primary/40 text-primary')}>{s}</Badge>
              </TableCell>
              <TableCell className="text-right text-xs text-muted-foreground">{format(new Date(z.created_at), 'dd.MM.yyyy', { locale: de })}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
