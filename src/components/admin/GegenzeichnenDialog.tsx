import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/**
 * Rahmenvertrag gegenzeichnen, direkt dort, wo der Knopf steht (12.12.2026).
 * Bisher führte jeder Knopf „Gegenzeichnen“ zu Konten, wo es nicht geht; gegenzeichnen
 * ließ sich nur tief in der Jobaufnahme. Jetzt derselbe Weg (contract-admin, action
 * countersign) aus der Akte heraus, mit Rückfrage: Der Rahmenvertrag wird wirksam; den
 * Zugang zum Dashboard gibt erst die Gegenzeichnung des Einzelauftrags (contract-admin → afterCountersign).
 */
export interface GegenzeichnenVertrag {
  id: string;
  nummer: string | null;
  unterschrieben: string | null;
  unterzeichner: string | null;
  paket?: string | null;
}

const TAG = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });

async function fehlerText(error: unknown): Promise<string> {
  const ctx = (error as { context?: { json?: () => Promise<{ message?: string } | null> } })?.context;
  if (ctx && typeof ctx.json === 'function') {
    const body = await ctx.json().catch(() => null);
    if (body?.message) return body.message;
  }
  if ((error as { name?: string })?.name === 'FunctionsFetchError') return 'Die Vertragsfunktion ist gerade nicht erreichbar. Bitte später erneut versuchen.';
  return error instanceof Error ? error.message : 'Unbekannter Fehler.';
}

export function GegenzeichnenDialog({ vertrag, firma, aufnahmeId, zu, fertig }: {
  vertrag: GegenzeichnenVertrag; firma: string; aufnahmeId?: string | null; zu: () => void; fertig: () => void;
}) {
  const los = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('contract-admin', { body: { action: 'countersign', framework_id: vertrag.id } });
      if (error) throw new Error(await fehlerText(error));
      if (data && typeof data === 'object' && 'reason' in data) throw new Error(String((data as { message?: string }).message ?? 'Gegenzeichnen nicht möglich.'));
      return data as { already?: boolean } | null;
    },
    onSuccess: (data) => {
      toast.success(data?.already ? 'Der Vertrag war schon gegengezeichnet.' : 'Gegengezeichnet. Der Vertrag ist wirksam.');
      fertig();
      zu();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && !los.isPending && zu()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rahmenvertrag gegenzeichnen</DialogTitle>
          <DialogDescription>{firma} · {vertrag.nummer ?? 'ohne Nummer'}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p>
            {vertrag.unterschrieben
              ? <>Der Kunde hat am {TAG.format(new Date(vertrag.unterschrieben))} unterschrieben{vertrag.unterzeichner ? <>, unterzeichnet von {vertrag.unterzeichner}</> : null}.</>
              : 'Der Kunde hat noch nicht unterschrieben. Matchunt zeichnet zuletzt.'}
          </p>
          <p>Mit deiner Gegenzeichnung wird der Rahmenvertrag wirksam. Zugang zu seinem Dashboard bekommt der Kunde, sobald auch der Einzelauftrag gegengezeichnet ist.</p>
          {aufnahmeId && (
            <p className="text-muted-foreground">
              Prüfbericht und Vertragsverlauf stehen in der <Link className="underline underline-offset-4" to={`/admin/intakes/${aufnahmeId}`}>Jobaufnahme</Link>.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={zu} disabled={los.isPending}>Abbrechen</Button>
          <Button onClick={() => los.mutate()} disabled={los.isPending || !vertrag.unterschrieben}>{los.isPending ? 'Wird gegengezeichnet …' : 'Gegenzeichnen'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
