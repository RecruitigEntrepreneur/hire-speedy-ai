import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TRAININGS } from '@/academy/features/training/baum';
import { normCheck } from '@/academy/features/eignung/daten';
import { tippFinden, wegLesen } from '@/academy/features/eignung/Check';
import {
  TR, entscheiden, useBewerbungen, type Bewerbung, type BewerbungStatus, type ZielGruppe,
} from '@/academy/features/trainerin/daten';

// Admin-Bereich · Akademie · Reiter „Bewerbungen“ (Marko, 16.12.2026: „sobald ich es im Admin-Dashboard approve“).
// Dieselben Daten und dieselbe Entscheidung wie in der Ansicht der Trainerin (academy_trainerin_bewerbungen,
// academy_bewerbung_entscheiden; ein Admin gilt dort als Trainerin). Ein Mensch entscheidet, immer mit Begründung.
// Mit der Entscheidung springt das Band der wartenden Person in der Akademie von selbst um (lib/funnel bandVon).

const STATUS: Record<BewerbungStatus, string> = {
  eingereicht: 'wartet', gespraech_gebucht: 'Termin bestätigt', zugesagt: 'Zusage', noch_nicht: 'Noch nicht',
};
const STUNDEN: Record<string, string> = { unter_8: 'unter 8', '8_10': '8–10', mehr_10: 'mehr als 10' };
const GUETE = { gut: 'stark', mittel: 'mittel', schlecht: 'schwach' } as const;
const text = (x: unknown) => (typeof x === 'string' ? x : '');
const offen = (b: Bewerbung) => b.status === 'eingereicht' || b.status === 'gespraech_gebucht';
const tag = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });

function Weg({ b }: { b: Bewerbung }) {
  const c = b.aufgaben?.check;
  if (!c || typeof c !== 'object') return <p className="text-sm text-muted-foreground">Diese Bewerbung hat keinen klickbaren Check. Die Aufgaben stehen in der Akademie unter „Trainerin“.</p>;
  const mit = (x: string) => x.replace(/\{name\}/g, b.name);
  const stand = normCheck(c as Record<string, unknown>);
  const { schritte } = wegLesen(stand.weg);
  const tipp = tippFinden(schritte);
  const zweite = stand.tippZug ? TRAININGS['erstanruf-1'].zuege[stand.tippZug]?.[stand.wieder ?? -1] : undefined;
  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="text-muted-foreground">Erster Anlauf · {schritte.length} Züge</p>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          {schritte.map((s, n) => <li key={n}>{mit(s.wahl.text)} <span className="text-muted-foreground">({GUETE[s.wahl.guete]})</span></li>)}
        </ol>
      </div>
      <div>
        <p className="text-muted-foreground">Tipp und zweiter Anlauf</p>
        {tipp && stand.tippZug
          ? <p className="mt-1">Tipp: {tipp.titel}. {zweite ? <>Danach gewählt: {mit(zweite.text)} <span className="text-muted-foreground">({GUETE[zweite.guete]})</span></> : 'Der zweite Anlauf fehlt.'}</p>
          : <p className="mt-1">Kein Tipp nötig, kein Pflichtpunkt verfehlt.</p>}
      </div>
    </div>
  );
}

const OHNE = 'ohne';

function Ansehen({ b, gruppen, zu }: { b: Bewerbung; gruppen: ZielGruppe[]; zu: () => void }) {
  const qc = useQueryClient();
  const [gruppe, setGruppe] = useState(gruppen[0]?.id ?? OHNE);
  const [grund, setGrund] = useState('');
  const [busy, setBusy] = useState<'' | 'zugesagt' | 'noch_nicht'>('');
  const kurz = grund.trim().length < 10;
  const los = async (wahl: 'zugesagt' | 'noch_nicht') => {
    setBusy(wahl);
    try {
      await entscheiden(b.id, wahl, grund.trim(), wahl === 'zugesagt' && gruppe !== OHNE ? gruppe : null);
      await qc.invalidateQueries({ queryKey: [...TR, 'bewerbungen'] });
      toast.success(wahl === 'zugesagt' ? `Zusage an ${b.name} ist gespeichert.` : `„Noch nicht“ an ${b.name} ist gespeichert.`);
      zu();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(''); }
  };
  return (
    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{b.name}</DialogTitle>
        <DialogDescription>
          {text(b.angaben?.fachbereich) || '–'} · {STUNDEN[text(b.angaben?.stunden)] ?? '–'} Stunden pro Woche · eingegangen am {tag(b.updated_at)}
        </DialogDescription>
      </DialogHeader>
      <Weg b={b} />
      {offen(b) ? (
        b.eigene ? <p className="text-sm text-muted-foreground">Über deine eigene Bewerbung entscheidet jemand anderes.</p> : (
          <div className="space-y-3 border-t pt-4">
            <div className="space-y-1.5">
              <Label>Gruppe bei Zusage</Label>
              {gruppen.length === 0
                ? <p className="text-sm text-muted-foreground">Es gibt noch keine Gruppe. Die Zusage geht auch ohne; die Gruppe kommt später dazu.</p>
                : (
                  <Select value={gruppe} onValueChange={setGruppe}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={OHNE}>Ohne Gruppe</SelectItem>
                      {gruppen.map((g) => <SelectItem key={g.id} value={g.id}>{g.name} · {g.teilnehmende} von {g.max_size} Plätzen</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bw-grund">Begründung (Pflicht)</Label>
              <Textarea id="bw-grund" rows={3} maxLength={2000} value={grund} onChange={(e) => setGrund(e.target.value)} placeholder="Zwei bis drei Sätze. Die Person liest sie." />
            </div>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button disabled={!!busy || kurz} onClick={() => los('zugesagt')}>
                {busy === 'zugesagt' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Zusagen
              </Button>
              <Button variant="outline" disabled={!!busy || kurz} onClick={() => los('noch_nicht')}>
                {busy === 'noch_nicht' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Noch nicht
              </Button>
            </DialogFooter>
          </div>
        )
      ) : (
        <div className="space-y-1 border-t pt-4 text-sm">
          <p className="font-medium">{STATUS[b.status]}{b.gruppe ? ` · ${b.gruppe.name}` : ''}{b.entschieden_at ? ` · am ${tag(b.entschieden_at)}` : ''}{b.entschieden_von ? ` von ${b.entschieden_von}` : ''}</p>
          {b.begruendung && <p className="whitespace-pre-wrap text-muted-foreground">{b.begruendung}</p>}
          <p className="text-muted-foreground">{b.angenommen_at ? 'Gebucht, der Platz ist angenommen.' : b.status === 'zugesagt' ? 'Noch nicht gebucht.' : ''}</p>
        </div>
      )}
    </DialogContent>
  );
}

export function AdminBewerbungen() {
  const { data, isLoading, error } = useBewerbungen();
  const [auf, setAuf] = useState<string | null>(null);
  if (isLoading) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (error || !data) return <p className="py-8 text-sm text-destructive" role="alert">Die Bewerbungen konnten nicht geladen werden{error ? `: ${(error as Error).message}` : '.'}</p>;
  const liste = data.bewerbungen;
  const gewaehlt = liste.find((b) => b.id === auf) ?? null;
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Bereich · Stunden</TableHead>
              <TableHead>Stand</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {liste.map((b) => (
              <TableRow key={b.id}>
                <TableCell>
                  <div className="font-medium">{b.name}</div>
                  <div className="text-xs text-muted-foreground">{offen(b) ? `eingegangen am ${tag(b.updated_at)}` : b.entschieden_at ? `entschieden am ${tag(b.entschieden_at)}` : ''}</div>
                </TableCell>
                <TableCell>{text(b.angaben?.fachbereich) || '–'} · {STUNDEN[text(b.angaben?.stunden)] ?? '–'}</TableCell>
                <TableCell>
                  <Badge variant={offen(b) ? 'default' : 'secondary'}>{STATUS[b.status]}</Badge>
                  {b.status === 'zugesagt' && <span className="ml-2 text-xs text-muted-foreground">{b.angenommen_at ? 'gebucht' : 'noch nicht gebucht'}</span>}
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="outline" size="sm" onClick={() => setAuf(b.id)}>{offen(b) ? 'Ansehen und entscheiden' : 'Ansehen'}</Button>
                </TableCell>
              </TableRow>
            ))}
            {liste.length === 0 && (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">Gerade wartet keine Bewerbung. Entschiedene stehen hier 30 Tage lang.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
      <Dialog open={!!gewaehlt} onOpenChange={(o) => { if (!o) setAuf(null); }}>
        {gewaehlt && <Ansehen key={gewaehlt.id} b={gewaehlt} gruppen={data.gruppen} zu={() => setAuf(null)} />}
      </Dialog>
    </Card>
  );
}

/** Zahl der wartenden Bewerbungen für den Reiter. */
export function useWartend() {
  const { data } = useBewerbungen();
  return data ? data.bewerbungen.filter(offen).length : 0;
}
