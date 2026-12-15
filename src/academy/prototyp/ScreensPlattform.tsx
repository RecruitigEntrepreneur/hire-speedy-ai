import { useState } from 'react';
import { Compass, GraduationCap, MessageSquare, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { MatchuntFrame, useProto } from './shared';

const NewTag = () => <span className="ml-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">neu</span>;

/* H1 – Headhunter-Onboarding, Schritt 2, vorbefüllt */
export function AngabenScreen() {
  const { go } = useProto();
  const chips = ['Sales und Marketing', 'Key Account', 'Vertrieb', 'Fach', 'Mittelstand', 'Deutschland', 'Deutsch', 'Englisch', 'Active Sourcing', 'Netzwerk'];
  const [on, setOn] = useState<string[]>(chips);
  const toggle = (c: string) => setOn((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]));
  return (
    <div className="min-h-[calc(100vh-88px)] bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl space-y-4">
        <p className="text-sm text-muted-foreground">Headhunter-Onboarding · Schritt 2 von 4 · bestehender Ablauf</p>
        <h1 className="text-2xl font-bold">Deine Expertise. Unser gemeinsamer Start.</h1>

        <Card className="border-primary/50">
          <CardContent className="flex items-center gap-3 p-4">
            <GraduationCap className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-medium">Aus der Akademie übernommen <NewTag /></p>
              <p className="text-sm text-muted-foreground">Abschluss 2027 bestanden · bitte nur prüfen, nichts neu eintippen</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-4">
            <p className="font-medium">1 Deine Firma</p>
            <p className="text-sm text-muted-foreground">Noch keine Website? Kein Problem. Name und Anschrift kommen aus der Akademie, als Nachweis reicht die Gewerbeanmeldung (in Etappe 7 vorbereitet).</p>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="rounded-md border px-3 py-2">Jana Meier Personalberatung*</div>
              <div className="rounded-md border px-3 py-2">Musterstraße 12, 33602 Bielefeld*</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-4">
            <p className="font-medium">2 Was du besetzt und wie du arbeitest</p>
            <div className="flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <button key={c} onClick={() => toggle(c)} className={`rounded-full border px-3 py-1 text-sm ${on.includes(c) ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground'}`}>{c}</button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
              <span className="text-muted-foreground">Erfahrung:</span>
              <span className="rounded-full border border-primary bg-primary/10 px-3 py-1 text-primary">unter 2 Jahre</span>
              <span className="rounded-full border px-3 py-1">Matchunt Akademie · Abschluss 2027</span>
              <NewTag />
            </div>
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground">3 Unterschrift · 4 Vier Fragen · 5 Zusammenfassung · danach Vertrag per DocuSign und Freischaltung, wie bei allen Headhuntern.</p>
        <div className="flex gap-2">
          <Button onClick={() => go('dashboard')}>Angaben bestätigen</Button>
          <span className="self-center text-xs text-muted-foreground">Im Prototyp springst du direkt ins Dashboard nach der Freischaltung.</span>
        </div>
      </div>
    </div>
  );
}

/* H2 – Dashboard mit Startphase-Karte */
export function DashboardScreen() {
  const { go } = useProto();
  return (
    <MatchuntFrame role="recruiter" active="Übersicht">
      <div className="mx-auto max-w-5xl space-y-4">
        <Card>
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div><h1 className="text-2xl font-bold tracking-tight">Guten Morgen, Jana</h1><p className="mt-1 text-sm text-muted-foreground">Du hast 2 Kandidaten in der Pipeline.</p></div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm"><Compass className="mr-1.5 h-3.5 w-3.5" />Rundgang</Button>
              <Button size="sm"><UserPlus className="mr-1.5 h-3.5 w-3.5" />Kandidaten anlegen</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/50">
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Deine Startphase <NewTag /></h2>
              <span className="text-sm text-muted-foreground">Tag 18 von 90</span>
            </div>
            <Progress value={20} />
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Mentorin</p>
                <p className="font-medium">Sabine R. · Gold Partner*</p>
                <p className="text-sm text-muted-foreground">Nächstes Gespräch Do 14:00 (Woche 6)</p>
                <div className="mt-2 flex gap-2"><Button size="sm" variant="outline"><MessageSquare className="mr-1 h-3.5 w-3.5" />Nachricht</Button><Button size="sm" variant="ghost">Termin ändern</Button></div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Vier-Augen</p>
                <p className="font-medium">1 von 3 Einreichungen freigegeben</p>
                <p className="text-sm text-muted-foreground">Danach gehen deine Einreichungen direkt an den Kunden.</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Bisher</p>
                <p className="text-sm">2 Einreichungen · 0 Kunden-Interviews · 1 Rückmeldung vom Kunden</p>
                <p className="mt-1 text-sm text-muted-foreground">Startrunde mittwochs 18:00, freiwillig</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Liga-Karte (unverändert)</div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card><CardContent className="p-5"><h2 className="font-semibold">Aufgaben</h2><p className="mt-2 text-sm text-muted-foreground">Gespräch mit Kandidat K-1042 erfassen · heute</p></CardContent></Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between"><h2 className="font-semibold">Pipeline</h2><Button size="sm" variant="outline" onClick={() => go('einreichen')}>Öffnen</Button></div>
              <p className="mt-2 text-sm text-muted-foreground">Key Account Manager · 1 bereit zum Vorstellen · 1 beim Kunden</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </MatchuntFrame>
  );
}

/* H3 – Einreichen mit Vier-Augen */
export function EinreichenScreen() {
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  return (
    <MatchuntFrame role="recruiter" active="Pipeline">
      <div className="mx-auto max-w-4xl space-y-4">
        <h1 className="text-2xl font-bold">Pipeline</h1>
        <Card>
          <CardContent className="space-y-3 p-5">
            <p className="text-sm text-muted-foreground">Key Account Manager Industrie (m/w/d) · Kunde Maschinenbau*</p>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div><p className="font-medium">Markus T.*</p><p className="text-sm text-muted-foreground">Gespräch abgeschlossen · Lebenslauf da · Passung: passt gut</p></div>
              {sent ? <Badge variant="secondary">Bei Mentorin · seit gerade eben</Badge> : <Button onClick={() => setOpen(true)}>Vorstellen</Button>}
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div><p className="font-medium">Stefan W.*</p><p className="text-sm text-muted-foreground">Von Sabine freigegeben · beim Kunden seit 3 Tagen</p></div>
              <Badge variant="outline">Beim Kunden</Badge>
            </div>
          </CardContent>
        </Card>
        {sent && <p className="text-sm text-muted-foreground">Sabine antwortet innerhalb von 24 Stunden. Antwortet sie nicht, springt Matchunt ein*.</p>}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Markus T. vorstellen</DialogTitle>
            <DialogDescription>Key Account Manager Industrie (m/w/d)</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">Kandidat, Passung und Einschätzung wie bisher.</p>
            <label className="flex items-start gap-2">
              <Checkbox checked={consent} onCheckedChange={(v) => { setConsent(v === true); setErr(''); }} className="mt-0.5" />
              <span>Ich habe die ausdrückliche Einwilligung des Kandidaten zur Weitergabe seiner Daten (DSGVO Art. 6).</span>
            </label>
            <div className="rounded-md border border-primary/50 bg-primary/5 p-3">
              <p className="font-medium">Geht zuerst an deine Mentorin <NewTag /></p>
              <p className="mt-1 text-muted-foreground">Sabine R. sieht die Einreichung genauso, wie der Kunde sie sehen würde, und antwortet innerhalb von 24 Stunden. Erst nach ihrem „passt“ geht sie an den Kunden. Einreichung 2 von 3.</p>
            </div>
            {err && <p className="text-destructive">{err}</p>}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Abbrechen</Button>
            <Button onClick={() => (consent ? (setSent(true), setOpen(false)) : setErr('Bitte bestätige zuerst die Einwilligung.'))}>An Mentorin senden</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MatchuntFrame>
  );
}

/* M1 – Mentor-Ansicht */
export function MentorScreen() {
  const items = ['Muss-Kriterien mit Belegen', 'Keine erkennbaren Merkmale', 'Gehalt, Kündigungsfrist, Wechselgrund vollständig', 'Zustimmung des Kandidaten dokumentiert'];
  const [checks, setChecks] = useState<boolean[]>([true, true, false, true]);
  const [note, setNote] = useState('Die Kündigungsfrist fehlt. Bitte im Gespräch nachfragen und ergänzen, dann gern direkt an den Kunden.');
  const [result, setResult] = useState<'' | 'passt' | 'zurueck'>('');
  return (
    <MatchuntFrame role="recruiter" active="Meine Neuen">
      <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-[260px_1fr]">
        <Card>
          <CardContent className="space-y-2 p-4">
            <h1 className="font-semibold">Meine Neuen <NewTag /></h1>
            <p className="text-xs text-muted-foreground">3 von höchstens 5</p>
            <div className="rounded-md border border-primary/50 p-2 text-sm"><p className="font-medium">Jana M.</p><p className="text-muted-foreground">Tag 18 · 1 wartet auf dich</p></div>
            <div className="rounded-md border p-2 text-sm"><p className="font-medium">Murat K.</p><p className="text-muted-foreground">Tag 18 · 2 von 3 frei</p></div>
            <div className="rounded-md border p-2 text-sm"><p className="font-medium">Elena S.</p><p className="text-muted-foreground">Tag 62 · Vier-Augen beendet</p></div>
            <p className="pt-2 text-xs text-muted-foreground">Deine Vergütung: 250 € je Neuer, 500 € Bonus bei deren erster Einstellung (aus dem Matchunt-Anteil).</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Einreichung von Jana · Markus T.*</h2><Badge variant="outline">wartet seit 3 Std.</Badge></div>
            <div className="rounded-md border p-3 text-sm">
              <p className="text-xs text-muted-foreground">So würde der Kunde es sehen</p>
              <p className="mt-1 font-medium">Key Account Manager, 9 Jahre Vertrieb Antriebstechnik</p>
              <p className="text-muted-foreground">Passung: betreut 4 OEM-Großkunden, technische Ausbildung · Lücke: kein SAP · Wechselgrund: keine Entwicklung beim jetzigen Arbeitgeber · Gehaltswunsch 78.000 € · Verfügbarkeit: ?</p>
            </div>
            <div className="space-y-2 text-sm">
              {items.map((it, i) => (
                <label key={it} className="flex items-center gap-2">
                  <Checkbox checked={checks[i]} onCheckedChange={(v) => setChecks((c) => c.map((x, j) => (j === i ? v === true : x)))} /> {it}
                </label>
              ))}
            </div>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} className="h-20 w-full rounded-md border bg-transparent p-2 text-sm" />
            {result ? (
              <p className="text-sm text-primary">{result === 'passt' ? 'Freigegeben. Die Einreichung geht jetzt an den Kunden.' : 'Zurück an Jana, mit deinem Hinweis.'}</p>
            ) : (
              <div className="flex gap-2">
                <Button onClick={() => setResult('passt')}>Passt, an den Kunden</Button>
                <Button variant="outline" onClick={() => setResult('zurueck')}>Zurück mit Hinweis</Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MatchuntFrame>
  );
}
