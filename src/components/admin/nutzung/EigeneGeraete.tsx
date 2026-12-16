import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Check, Copy, Smartphone } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { geraetIntern, setzeGeraetIntern } from '@/lib/nutzungSteuern';

/** QR-Code als SVG-Pfad (ohne Bild-Datei), damit das Handy den Link mit der Kamera öffnen kann. */
function Qr({ text }: { text: string }) {
  const { n, d } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const anzahl = qr.getModuleCount();
    let pfad = '';
    for (let r = 0; r < anzahl; r++) for (let c = 0; c < anzahl; c++) if (qr.isDark(r, c)) pfad += `M${c} ${r}h1v1h-1z`;
    return { n: anzahl, d: pfad };
  }, [text]);
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} className="h-28 w-28 shrink-0 rounded-md bg-white" role="img" aria-label="QR-Code für den Link">
      <path d={d} fill="#111" shapeRendering="crispEdges" />
    </svg>
  );
}

/**
 * Eigene Geräte aus der Website-Zählung nehmen (16.12.2026). Bisher galt nur ein Gerät als „eigenes“, auf dem
 * einmal das Admin-Dashboard offen war; Handys und die Browser in LinkedIn oder WhatsApp zählten mit.
 * Der Link `?intern=1` setzt die Markierung auf jedem Gerät (src/lib/internGeraet.ts), `?intern=0` nimmt sie zurück.
 */
export function EigeneGeraete() {
  const [intern, setIntern] = useState(geraetIntern);
  const [kopiert, setKopiert] = useState(false);
  const link = `${window.location.origin}/?intern=1`;
  const kopieren = async () => {
    try { await navigator.clipboard.writeText(link); setKopiert(true); setTimeout(() => setKopiert(false), 2000); } catch { setKopiert(false); }
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-foreground px-2 py-1 text-xs text-background hover:opacity-90">
          <Smartphone className="h-3.5 w-3.5" aria-hidden />
          Eigene Geräte ausgeblendet
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,24rem)] space-y-3 text-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-medium">Dieses Gerät nicht mitzählen</p>
            <p className="text-xs text-muted-foreground">{intern ? 'Besuche von hier zählen nicht mit.' : 'Besuche von hier zählen gerade mit.'}</p>
          </div>
          <Switch checked={intern} onCheckedChange={(an) => { setzeGeraetIntern(an); setIntern(an); }} aria-label="Dieses Gerät nicht mitzählen" />
        </div>
        <div className="border-t pt-3">
          <p className="font-medium">Eure Handys</p>
          <p className="text-xs text-muted-foreground">
            Den Link einmal auf jedem eigenen Handy öffnen, auch im Browser von LinkedIn und WhatsApp. Danach zählt das Gerät nicht mehr mit.
          </p>
          <div className="mt-2 flex items-center gap-3">
            <Qr text={link} />
            <div className="min-w-0 space-y-2">
              <p className="break-all rounded-md bg-muted px-2 py-1 font-mono text-[11px]">{link}</p>
              <button type="button" onClick={kopieren} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                {kopiert ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                {kopiert ? 'Kopiert' : 'Link kopieren'}
              </button>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">Frühere Besuche dieser Geräte bleiben in den Zahlen. Zurücknehmen: denselben Link mit „?intern=0“ öffnen.</p>
      </PopoverContent>
    </Popover>
  );
}
