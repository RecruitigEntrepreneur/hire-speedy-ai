import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MatchuntFrame, useProto } from './shared';

/* AD1 – Akademie-Cockpit */
export function CockpitScreen() {
  const { go } = useProto();
  const [decided, setDecided] = useState<Record<string, string>>({});
  const tiles: [string, string][] = [['7', 'Gespräche führen'], ['4', 'Arbeitsproben bewerten'], ['2', 'Live-Prüfungen heute'], ['1', 'Mentor seit über 24 Std. still']];
  const bewerber: [string, string, string][] = [
    ['Jana M.', 'Sales · 10 Std./Woche', 'Aufgaben erledigt · Gespräch Do 10:00'],
    ['Paul H.', 'Engineering · 6 Std./Woche', 'Gespräch geführt, Entscheidung offen'],
    ['Ines B.', 'IT · Tür B, 4 Jahre Agentur', 'Nachweis prüfen, dann Direktprüfung'],
    ['Lukas F.', 'Finance · 12 Std./Woche', 'Aufgabe 2 fehlt noch'],
  ];
  return (
    <MatchuntFrame role="admin" active="Akademie">
      <div className="mx-auto max-w-5xl space-y-4">
        <h1 className="text-2xl font-bold">Akademie</h1>
        <div className="grid gap-3 sm:grid-cols-4">
          {tiles.map(([n, t]) => (
            <Card key={t}><CardContent className="p-4"><p className="text-2xl font-semibold">{n}</p><p className="text-sm text-muted-foreground">{t}</p></CardContent></Card>
          ))}
        </div>
        <Tabs defaultValue="bewerber">
          <TabsList className="flex-wrap">
            <TabsTrigger value="bewerber">Bewerber</TabsTrigger>
            <TabsTrigger value="gruppen">Gruppen</TabsTrigger>
            <TabsTrigger value="pruefungen">Prüfungen</TabsTrigger>
            <TabsTrigger value="startphase">Startphase</TabsTrigger>
            <TabsTrigger value="inhalte">Inhalte</TabsTrigger>
            <TabsTrigger value="zahlen">Zahlen</TabsTrigger>
          </TabsList>

          <TabsContent value="bewerber">
            <Card><CardContent className="divide-y p-0">
              {bewerber.map(([name, info, status]) => (
                <div key={name} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <div><p className="font-medium">{name}</p><p className="text-sm text-muted-foreground">{info} · {status}</p></div>
                  {decided[name]
                    ? <Badge variant="secondary">{decided[name]}</Badge>
                    : <div className="flex gap-2">
                        <Button size="sm" onClick={() => setDecided((d) => ({ ...d, [name]: 'Platz in Gruppe Sales April' }))}>Platz geben</Button>
                        <Button size="sm" variant="outline" onClick={() => setDecided((d) => ({ ...d, [name]: 'Noch nicht, Begründung gesendet' }))}>Noch nicht</Button>
                      </div>}
                </div>
              ))}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="gruppen">
            <Card><CardContent className="space-y-3 p-4 text-sm">
              <div className="rounded-md border p-3"><p className="font-medium">Gruppe Sales April 2027</p><p className="text-muted-foreground">14 Plätze, 11 vergeben · Trainerin Lea · offene Sales-Stellen heute 14* → Start erlaubt (Regel: 2 offene Stellen je Teilnehmer*)</p></div>
              <div className="rounded-md border p-3"><p className="font-medium">Gruppe Engineering Mai 2027</p><p className="text-muted-foreground">14 Plätze, 6 vergeben · offene Engineering-Stellen 11* → höchstens 5 weitere Plätze</p></div>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="pruefungen">
            <Card><CardContent className="space-y-2 p-4 text-sm">
              <div className="flex items-center justify-between rounded-md border p-3"><span>Jana M. · Live-Prüfung heute 10:00 · Prüfer Sabine R., Tobias W.</span><Button size="sm" onClick={() => go('prueferbogen')}>Prüferbogen</Button></div>
              <div className="flex items-center justify-between rounded-md border p-3"><span>Murat K. · Arbeitsprobe abgegeben · 2 Prüfer zugewiesen</span><Badge variant="outline">bewerten</Badge></div>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="startphase">
            <Card><CardContent className="space-y-2 p-4 text-sm">
              <div className="rounded-md border p-3">Jana M. · Tag 18 · Mentorin Sabine R. · Vier-Augen 1 von 3 · 1 wartet seit 3 Std.</div>
              <div className="rounded-md border border-destructive/50 p-3">Elena S. · Tag 62 · Mentor seit 26 Std. still → <span className="text-destructive">Matchunt übernimmt die Prüfung*</span></div>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="inhalte">
            <Card><CardContent className="p-4 text-sm text-muted-foreground">Wie bisher: Etappen und Lektionen bearbeiten. Neu: Fallbank für Prüfungen, Persona-Karten für Trainings, Bewertungsbögen.</CardContent></Card>
          </TabsContent>

          <TabsContent value="zahlen">
            <Card><CardContent className="grid gap-3 p-4 text-sm sm:grid-cols-3">
              {[['Eignungscheck → Platz', '41 %*'], ['Ausbildung abgeschlossen', '86 %*'], ['Bestanden im ersten Anlauf', '68 %*'], ['Erste Einreichung in 30 Tagen', '82 %*'], ['Kunden-Interview in 90 Tagen', '54 %*'], ['Erste Einstellung in 12 Monaten', 'offen']].map(([k, v]) => (
                <div key={k} className="rounded-md border p-3"><p className="text-xl font-semibold">{v}</p><p className="text-muted-foreground">{k}</p></div>
              ))}
            </CardContent></Card>
          </TabsContent>
        </Tabs>
      </div>
    </MatchuntFrame>
  );
}

/* AD2 – Prüferbogen */
const POINTS: [string, string][] = [
  ['Wechselgrund weg von und hin zu', 'erfüllt · 03:12 „Was müsste passieren, damit …“'],
  ['Gehaltserwartung und Untergrenze', 'erfüllt · 05:40'],
  ['Kündigungsfrist', 'nicht gefunden'],
  ['Laufende Prozesse', 'erfüllt · 07:02'],
  ['Gegenangebots-Risiko', 'unsicher · 08:15'],
];

export function PrueferbogenScreen() {
  const [checks, setChecks] = useState<boolean[]>([true, true, false, true, false]);
  const [scores, setScores] = useState<Record<string, number>>({ Fragetechnik: 3, 'Urteil gegen die Muss-Kriterien': 2, 'Vertrauen und Gesprächsführung': 4 });
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [reason, setReason] = useState('');
  return (
    <MatchuntFrame role="admin" active="Prüferbogen">
      <div className="mx-auto max-w-4xl space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Prüferbogen · Station 2 Kandidatengespräch</h1>
          <p className="text-sm text-muted-foreground">Prüfling Jana M. · Prüfer 1 von 2 · Live-Prüfung 08.06.2027</p>
        </div>
        <Card>
          <CardContent className="space-y-2 p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Pflichtpunkte</h2><span className="text-xs text-muted-foreground">KI-Vorschlag mit Belegstelle · du entscheidest</span></div>
            {POINTS.map(([p, ki], i) => (
              <div key={p} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm last:border-0">
                <label className="flex items-center gap-2"><Checkbox checked={checks[i]} onCheckedChange={(v) => setChecks((c) => c.map((x, j) => (j === i ? v === true : x)))} />{p}</label>
                <span className="text-muted-foreground">KI: {ki}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Bewertung</h2><span className="text-xs text-muted-foreground">1 ungenügend · 2 knapp · 3 sicher · 4 stark</span></div>
            {Object.keys(scores).map((k) => (
              <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-1 text-sm">
                <span>{k}</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((n) => (
                    <button key={n} onClick={() => setScores((s) => ({ ...s, [k]: n }))} className={`h-8 w-8 rounded-md border text-sm ${scores[k] === n ? 'border-primary bg-primary/10 text-primary' : ''}`}>{n}</button>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-5 text-sm">
            <h2 className="font-semibold">K.-o. · nicht ausgleichbar</h2>
            <div className="flex flex-wrap gap-4">
              {['Diskretionsbruch', 'Diskriminierende Frage', 'Täuschung'].map((k) => <label key={k} className="flex items-center gap-2"><Checkbox />{k}</label>)}
            </div>
            <textarea value={reason} onChange={(e) => { setReason(e.target.value); setErr(''); }} placeholder="Begründung für den Bescheid" className="mt-2 h-20 w-full rounded-md border bg-transparent p-2" />
            {err && <p className="text-destructive">{err}</p>}
            {done ? (
              <p className="text-primary">Abgegeben. Sobald Prüfer 2 abgegeben hat, siehst du die Abweichung. Ab 2 Stufen Unterschied klärt ein dritter Prüfer*.</p>
            ) : (
              <Button onClick={() => (reason.trim().length < 10 ? setErr('Bitte schreib eine kurze Begründung, sie geht in den Bescheid.') : setDone(true))}>Bewertung abgeben</Button>
            )}
            <p className="text-xs text-muted-foreground">Keine Auswertung von Stimme oder Mimik. Die KI schlägt nur vor.</p>
          </CardContent>
        </Card>
      </div>
    </MatchuntFrame>
  );
}
