import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';
import { Loader2, Mail, Phone } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import {
  GRUND_NAME, ladeAbbrecher, ladeGrund, ladeVerlauf, mailSenden, vermerken, vorlagen, QUELLE_KURZ, SCHRITTE_REIHE, SCHRITT_NAME, STATUS_NAME,
  type AbbrecherStatus, type Vermerk,
} from '@/lib/abbrecher';

const STATUS_WAHL: AbbrecherStatus[] = ['neu', 'angerufen', 'mail_gesendet', 'zurueckgeholt', 'kein_interesse', 'spaeter'];

const VERMERK_TEXT = (v: Vermerk) => {
  if (v.art === 'erkannt') return 'als Abbrecher erkannt';
  if (v.art === 'angerufen') return `angerufen${v.status && v.status !== 'angerufen' ? ` · ${STATUS_NAME[v.status]}` : ''}`;
  if (v.art === 'mail') return `Mail gesendet: „${v.text ?? ''}“`;
  if (v.art === 'status') return `Status: ${v.status ? STATUS_NAME[v.status] : '–'}`;
  return 'Notiz';
};

/** Detail einer Aufnahme: Kasten „Zurückholen“ für Abbrecher (Etappe B, 01.12.2026). */
export function ZurueckholenKasten({ draftId }: { draftId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const absender = (user?.user_metadata?.full_name as string | undefined) ?? 'Ihr Matchunt-Team';
  const liste = useQuery({ queryKey: ['abbrecher', 'liste'], queryFn: () => ladeAbbrecher(90), staleTime: 30_000 });
  const verlauf = useQuery({ queryKey: ['abbrecher', 'verlauf', draftId], queryFn: () => ladeVerlauf(draftId) });
  const grund = useQuery({ queryKey: ['abbrecher', 'grund', draftId], queryFn: () => ladeGrund(draftId) });
  const a = liste.data?.find((x) => x.id === draftId);

  const [anruf, setAnruf] = useState(false);
  const [mail, setMail] = useState(false);
  const [notiz, setNotiz] = useState('');
  const [busy, setBusy] = useState(false);

  const neuLaden = () => Promise.all([
    qc.invalidateQueries({ queryKey: ['abbrecher'] }),
    qc.invalidateQueries({ queryKey: ['abbrecher-zahl'] }),
  ]);

  const tun = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await f(); toast.success(ok); await neuLaden(); } catch (e) { toast.error(e instanceof Error ? e.message : 'Das ging nicht.'); } finally { setBusy(false); }
  };

  if (liste.isLoading) return null;
  if (!a) {
    return (
      <Card><CardContent className="p-5 text-sm text-muted-foreground">
        Diese Aufnahme ist gerade aktiv oder kein Abbrecher (unter 15 Minuten ohne Aktivität).
      </CardContent></Card>
    );
  }

  const aktiv = SCHRITTE_REIHE.indexOf((a.schritt === 'code' ? 'start' : a.schritt) as typeof SCHRITTE_REIHE[number]);

  return (
    <Card className="border-foreground/60">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">Zurückholen</h2>
          <p className="text-xs text-muted-foreground">über {QUELLE_KURZ[a.quelle] ?? a.quelle} · zuletzt {format(new Date(a.zuletzt), 'dd.MM. HH:mm', { locale: de })}</p>
        </div>

        {a.schritt === 'rueckfrage' ? (
          <p className="text-sm">Unsere Rückfrage ist noch offen.</p>
        ) : (
          <div className="grid grid-cols-5 gap-1 text-center text-xs">
            {SCHRITTE_REIHE.map((s, i) => (
              <div key={s} className={cn('border-t-[3px] pt-1', i <= aktiv ? 'border-foreground' : 'border-muted text-muted-foreground', i === aktiv && 'font-medium')}>
                {SCHRITT_NAME[s]}{i < aktiv ? ' ✓' : i === aktiv ? ' · hier aufgehört' : ''}
              </div>
            ))}
          </div>
        )}

        {grund.data && (
          <p className="rounded-md bg-muted px-3 py-2 text-sm">
            <span className="text-muted-foreground">Antwort auf „Was hat gefehlt?“: </span>
            {GRUND_NAME[grund.data.split(':')[0]] ?? grund.data.split(':')[0]}
            {grund.data.includes(':') && <> – „{grund.data.slice(grund.data.indexOf(':') + 1).trim()}“</>}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5">
          {STATUS_WAHL.map((s) => (
            <button key={s} type="button" disabled={busy}
              onClick={() => s !== a.status && tun(() => vermerken(draftId, 'status', s), `Status: ${STATUS_NAME[s]}`)}
              className={cn('rounded-full border px-2.5 py-0.5 text-xs', s === a.status ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}>
              {STATUS_NAME[s]}
            </button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          {a.telefon ? (
            <Button asChild variant="outline" size="sm" className="gap-1.5" onClick={() => setTimeout(() => setAnruf(true), 300)}>
              <a href={`tel:${a.telefon.replace(/[^\d+]/g, '')}`}><Phone className="h-4 w-4" /> Anrufen · {a.telefon}</a>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled title="Keine Telefonnummer – über die Firmen-Website suchen">
              <Phone className="mr-1.5 h-4 w-4" /> Keine Nummer
            </Button>
          )}
          <Button variant="outline" size="sm" className="gap-1.5" disabled={!a.email} onClick={() => setMail(true)}>
            <Mail className="h-4 w-4" /> Mail vorbereiten …
          </Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => tun(() => vermerken(draftId, 'status', 'kein_interesse'), 'Als „kein Interesse“ vermerkt.')}>
            Kein Interesse
          </Button>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium">Verlauf</p>
          <ol className="space-y-1 text-sm">
            {(verlauf.data ?? []).map((v) => (
              <li key={v.id}>
                <span className="text-muted-foreground">{format(new Date(v.zeit), 'dd.MM. HH:mm', { locale: de })}</span>
                {' · '}{VERMERK_TEXT(v)}{v.von ? <span className="text-muted-foreground"> · {v.von}</span> : null}
                {v.text && v.art !== 'mail' && <span className="text-muted-foreground">: „{v.text}“</span>}
              </li>
            ))}
          </ol>
          <div className="mt-2 flex gap-2">
            <Input value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="Vermerk hinzufügen, z. B. „Rückruf morgen 10 Uhr“" className="h-8 text-sm" />
            <Button size="sm" variant="secondary" disabled={busy || !notiz.trim()}
              onClick={() => tun(async () => { await vermerken(draftId, 'notiz', null, notiz.trim()); setNotiz(''); }, 'Vermerk gespeichert.')}>
              Speichern
            </Button>
          </div>
        </div>
      </CardContent>

      <AnrufDialog offen={anruf} onClose={() => setAnruf(false)} busy={busy}
        onSpeichern={(status, text) => tun(async () => { await vermerken(draftId, 'angerufen', status, text); setAnruf(false); }, 'Anruf vermerkt.')} />
      <MailDialog offen={mail} onClose={() => setMail(false)} an={a.email ?? ''}
        vorlagenListe={vorlagen({ name: a.name, titel: a.titel, schritt: a.schritt }, absender)}
        onSenden={(betreff, text) => tun(async () => {
          const r = await mailSenden(draftId, betreff, text);
          if (!r.gesendet) throw new Error(r.fehler ?? 'Die Mail wurde nicht zugestellt.');
          setMail(false);
        }, 'Mail gesendet.')} busy={busy} />
    </Card>
  );
}

function AnrufDialog({ offen, onClose, onSpeichern, busy }: {
  offen: boolean; onClose: () => void; busy: boolean; onSpeichern: (status: AbbrecherStatus, text: string) => void;
}) {
  const [ergebnis, setErgebnis] = useState<AbbrecherStatus>('angerufen');
  const [text, setText] = useState('');
  const wahl: { s: AbbrecherStatus; name: string }[] = [
    { s: 'angerufen', name: 'Erreicht, macht weiter' },
    { s: 'spaeter', name: 'Nicht erreicht / später' },
    { s: 'zurueckgeholt', name: 'Zurückgeholt' },
    { s: 'kein_interesse', name: 'Kein Interesse' },
  ];
  return (
    <Dialog open={offen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Wie lief der Anruf?</DialogTitle></DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          {wahl.map((w) => (
            <button key={w.s} type="button" onClick={() => setErgebnis(w.s)}
              className={cn('rounded-full border px-3 py-1 text-sm', ergebnis === w.s ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground')}>
              {w.name}
            </button>
          ))}
        </div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Notiz, z. B. „Mailbox, morgen 10 Uhr erneut“" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Abbrechen</Button>
          <Button disabled={busy} onClick={() => onSpeichern(ergebnis, text.trim())}>Speichern</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MailDialog({ offen, onClose, an, vorlagenListe, onSenden, busy }: {
  offen: boolean; onClose: () => void; an: string; busy: boolean;
  vorlagenListe: ReturnType<typeof vorlagen>; onSenden: (betreff: string, text: string) => void;
}) {
  const [gewaehlt, setGewaehlt] = useState(vorlagenListe[0]?.schluessel ?? '');
  const v = useMemo(() => vorlagenListe.find((x) => x.schluessel === gewaehlt) ?? vorlagenListe[0], [gewaehlt, vorlagenListe]);
  const [betreff, setBetreff] = useState(v?.betreff ?? '');
  const [text, setText] = useState(v?.text ?? '');
  const waehle = (s: string) => {
    const neu = vorlagenListe.find((x) => x.schluessel === s);
    setGewaehlt(s);
    if (neu) { setBetreff(neu.betreff); setText(neu.text); }
  };
  return (
    <Dialog open={offen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Mail an {an}</DialogTitle>
          <DialogDescription>Geht erst raus, wenn du auf „Senden“ drückst. Antworten kommen an dich.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          {vorlagenListe.map((x) => (
            <button key={x.schluessel} type="button" onClick={() => waehle(x.schluessel)}
              className={cn('rounded-md border px-2.5 py-1 text-xs', gewaehlt === x.schluessel ? 'border-foreground' : 'text-muted-foreground')}>
              {x.name}
            </button>
          ))}
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Betreff</Label>
          <Input value={betreff} onChange={(e) => setBetreff(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Text · „{'{link}'}“ wird zum Knopf „Anfrage fortsetzen“ (neuer Zugang, 14 Tage)</Label>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={11} />
        </div>
        <p className="text-xs text-muted-foreground">Unten in der Mail automatisch: Gültigkeit des Links und der Hinweis, wie man keine weiteren Nachrichten bekommt.</p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Abbrechen</Button>
          <Button disabled={busy || !betreff.trim() || !text.trim()} onClick={() => onSenden(betreff.trim(), text.trim())}>
            {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Senden
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
