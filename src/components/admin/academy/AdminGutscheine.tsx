import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { db, unwrap } from '@/academy/lib/gruppe';
import { PAKETE, paketVon, type PaketKey } from '@/academy/lib/funnel';
import { AKADEMIE_APP } from '@/startseite/website/adressen';

// Admin-Bereich · Akademie · Reiter „Gutscheine“ (Marko, 16.12.2026: „Gutscheincode im Admin machen für kostenlosen
// Start der Akademie“, Wireframe A „beim Bezahlen“ mit Link). Ein Gutschein ersetzt nur das Geld und deckt immer die
// ganze Gebühr des Pakets; Eignungscheck und Zusage bleiben. Migration 20261216130000_academy_gutscheine.sql.

type Gutschein = {
  id: string; code: string; paket: PaketKey | null; max: number; gueltig_bis: string | null; notiz: string | null;
  gesperrt: boolean; created_at: string; eingeloest: { name: string; paket: PaketKey; am: string }[];
};
const KEY = ['academy', 'admin', 'gutscheine'] as const;
const tag = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const heute = () => new Date().toLocaleDateString('sv-SE');
// Ohne 0, O, 1, I: am Telefon und beim Abtippen nicht zu verwechseln.
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const neuerCode = () => {
  const z = crypto.getRandomValues(new Uint32Array(8));
  return `START-${Array.from(z, (n) => ZEICHEN[n % ZEICHEN.length]).join('')}`;
};
const linkVon = (code: string) => `${AKADEMIE_APP}/einstieg?code=${encodeURIComponent(code)}`;
const kopieren = async (was: string, meldung: string) => {
  try { await navigator.clipboard.writeText(was); toast.success(meldung); } catch { toast.error('Kopieren hat nicht geklappt. Markier den Text und kopier ihn von Hand.'); }
};
const abgelaufen = (g: Gutschein) => !!g.gueltig_bis && g.gueltig_bis < heute();
const stand = (g: Gutschein) =>
  g.gesperrt ? 'gesperrt' : abgelaufen(g) ? 'abgelaufen' : g.eingeloest.length >= g.max ? 'eingelöst' : 'offen';

export function AdminGutscheine() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: KEY,
    queryFn: async () => unwrap<Gutschein[]>(await db.rpc('academy_gutscheine_liste')),
  });
  const [code, setCode] = useState(neuerCode);
  const [paket, setPaket] = useState<'alle' | PaketKey>('alle');
  const [max, setMax] = useState('1');
  const [bis, setBis] = useState('');
  const [notiz, setNotiz] = useState('');
  const [busy, setBusy] = useState(false);
  const [zeile, setZeile] = useState<string | null>(null);

  const anlegen = async () => {
    setBusy(true);
    try {
      const r = unwrap<{ code: string }>(await db.rpc('academy_gutschein_anlegen', {
        p_code: code, p_paket: paket === 'alle' ? null : paket, p_max: Math.round(Number(max)) || 1, p_gueltig_bis: bis || null, p_notiz: notiz,
      }));
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success(`Gutschein ${r.code} angelegt.`);
      setCode(neuerCode()); setNotiz(''); setMax('1'); setBis(''); setPaket('alle');
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const sperren = async (g: Gutschein) => {
    setZeile(g.id);
    try {
      unwrap(await db.rpc('academy_gutschein_sperren', { p_id: g.id, p_gesperrt: !g.gesperrt }));
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success(g.gesperrt ? `Gutschein ${g.code} gilt wieder.` : `Gutschein ${g.code} gesperrt.`);
    } catch (e) { toast.error((e as Error).message); } finally { setZeile(null); }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div>
            <h3 className="text-base font-semibold">Neuer Gutschein</h3>
            <p className="text-sm text-muted-foreground">Ein Gutschein ersetzt die Zahlung für das ganze Paket. Eignungscheck und deine Zusage bleiben. Eingelöst wird er auf der Seite „Bezahlen“.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="gs-code">Code</Label>
              <div className="flex gap-2">
                <Input id="gs-code" className="font-mono uppercase" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} spellCheck={false} autoComplete="off" />
                <Button type="button" variant="outline" onClick={() => setCode(neuerCode())}>Neu würfeln</Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Gilt für</Label>
              <Select value={paket} onValueChange={(v) => setPaket(v as 'alle' | PaketKey)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="alle">alle Pakete</SelectItem>
                  {PAKETE.map((p) => <SelectItem key={p.key} value={p.key}>nur „{p.name}“</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gs-max">Wie oft einlösbar</Label>
              <Input id="gs-max" type="number" min={1} max={1000} value={max} onChange={(e) => setMax(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gs-bis">Gültig bis (freiwillig)</Label>
              <Input id="gs-bis" type="date" min={heute()} value={bis} onChange={(e) => setBis(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gs-notiz">Notiz, nur für dich</Label>
              <Input id="gs-notiz" value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="Für wen ist der Code?" />
            </div>
          </div>
          <Button type="button" onClick={() => void anlegen()} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Gutschein anlegen
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : error ? (
            <p className="text-sm text-destructive" role="alert">Die Gutscheine konnten nicht geladen werden: {(error as Error).message}</p>
          ) : !data?.length ? (
            <p className="text-sm text-muted-foreground">Noch kein Gutschein. Leg oben den ersten an.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead><TableHead>Gilt für</TableHead><TableHead>Eingelöst</TableHead><TableHead>Notiz</TableHead><TableHead>Stand</TableHead><TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((g) => {
                  const s = stand(g);
                  return (
                    <TableRow key={g.id} className={s === 'offen' ? undefined : 'text-muted-foreground'}>
                      <TableCell className="whitespace-nowrap font-mono">{g.code}</TableCell>
                      <TableCell>{g.paket ? `nur „${paketVon(g.paket)?.name ?? g.paket}“` : 'alle Pakete'}</TableCell>
                      <TableCell>
                        {g.eingeloest.length} von {g.max}
                        {g.eingeloest.map((e) => (
                          <span key={`${e.name}${e.am}`} className="block text-xs text-muted-foreground">{e.name} · {paketVon(e.paket)?.name ?? e.paket} · {tag(e.am)}</span>
                        ))}
                      </TableCell>
                      <TableCell>{g.notiz ?? '–'}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{s}</Badge>
                        {g.gueltig_bis && <span className="block text-xs text-muted-foreground">bis {tag(g.gueltig_bis)}</span>}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button type="button" size="sm" variant="outline" onClick={() => void kopieren(linkVon(g.code), 'Link kopiert.')}>Link kopieren</Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => void kopieren(g.code, 'Code kopiert.')}>Code kopieren</Button>
                          <Button type="button" size="sm" variant="ghost" disabled={zeile === g.id} onClick={() => void sperren(g)}>{g.gesperrt ? 'Wieder freigeben' : 'Sperren'}</Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
