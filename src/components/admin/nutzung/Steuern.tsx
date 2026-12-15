import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import {
  ALARM_TEXT, WERKZEUG_TEXT, geraetIntern, ladeNotizen, ladeSchalter, notizAnlegen, notizLoeschen, setzeGeraetIntern,
  setzeSchalter, testberichtSenden, type Schalter, type WerkzeugName,
} from '@/lib/nutzungSteuern';
import { Kasten, Laden, Leer } from './teile';

const REIHE: WerkzeugName[] = ['umfragen', 'chat', 'texte_sichtbar', 'konsole', 'faden', 'clarity', 'ga4', 'linkedin', 'werbung', 'plattform', 'mails', 'ohne_einwilligung'];

type Verbrauch = { verbunden?: boolean; ereignisse?: number; aufzeichnungen?: number; umfragen?: number; fehler?: number; intern_geraete?: number; frei?: Record<string, number> };

/** Nutzung & Verhalten › Steuern (Etappe I, 01.12.2026). */
export function SteuernReiter() {
  const qc = useQueryClient();
  const schalter = useQuery({ queryKey: ['nutzung', 'schalter'], queryFn: ladeSchalter });
  const [entwurf, setEntwurf] = useState<Schalter | null>(null);
  useEffect(() => { if (schalter.data) setEntwurf(schalter.data); }, [schalter.data]);

  const speichern = async <K extends keyof Schalter>(k: K, text: string) => {
    if (!entwurf) return;
    try { await setzeSchalter(k, entwurf[k]); toast.success(text); await qc.invalidateQueries({ queryKey: ['nutzung', 'schalter'] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Speichern ging nicht.'); }
  };

  if (schalter.isLoading || !entwurf) return schalter.error ? <Leer>Die Einstellungen konnten nicht geladen werden (Migration noch nicht ausgeführt?).</Leer> : <Laden />;

  const setzeWerkzeug = (w: WerkzeugName, teil: Partial<Schalter['werkzeuge'][WerkzeugName]>) =>
    setEntwurf({ ...entwurf, werkzeuge: { ...entwurf.werkzeuge, [w]: { ...entwurf.werkzeuge[w], ...teil } } });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Kasten titel="Werkzeuge" className="lg:row-span-2">
        <div className="divide-y">
          {REIHE.map((w) => {
            const t = WERKZEUG_TEXT[w];
            const v = entwurf.werkzeuge[w] ?? { an: false };
            return (
              <div key={w} className="space-y-1.5 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.was}</p>
                    <p className="text-xs text-muted-foreground">Braucht: {t.braucht}</p>
                  </div>
                  <Switch checked={Boolean(v.an)} onCheckedChange={(an) => setzeWerkzeug(w, { an })} aria-label={t.name} />
                </div>
                {t.kennung && (
                  <Input value={v.kennung ?? ''} onChange={(e) => setzeWerkzeug(w, { kennung: e.target.value.trim() || null })}
                    placeholder={t.kennung} className="h-8 text-sm" />
                )}
                {w === 'werbung' && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input value={v.google_ads ?? ''} onChange={(e) => setzeWerkzeug(w, { google_ads: e.target.value.trim() || null })} placeholder="Google Ads (AW-…)" className="h-8 text-sm" />
                    <Input value={v.meta_pixel ?? ''} onChange={(e) => setzeWerkzeug(w, { meta_pixel: e.target.value.trim() || null })} placeholder="Meta Pixel-ID" className="h-8 text-sm" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Wirkt beim nächsten Laden der Website; das Einwilligungsfenster nennt nur, was an ist.</p>
          <Button size="sm" onClick={() => speichern('werkzeuge', 'Werkzeuge gespeichert.')}>Speichern</Button>
        </div>
      </Kasten>

      <Kasten titel="Wochenbericht per Mail">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm">Montags 8 Uhr: Besucher, Demos, Anfragen, Abbrecher, was auffällt.</p>
          <Switch checked={entwurf.wochenbericht.an} onCheckedChange={(an) => setEntwurf({ ...entwurf, wochenbericht: { ...entwurf.wochenbericht, an } })} aria-label="Wochenbericht" />
        </div>
        <Input className="mt-2 h-8 text-sm" placeholder="Empfänger, mit Komma getrennt"
          value={entwurf.wochenbericht.empfaenger.join(', ')}
          onChange={(e) => setEntwurf({ ...entwurf, wochenbericht: { ...entwurf.wochenbericht, empfaenger: e.target.value.split(/[,;\s]+/).filter(Boolean) } })} />
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={async () => {
            try { const n = await testberichtSenden(); toast.success(n ? 'Testbericht an dich gesendet.' : 'Kein Bericht gesendet.'); } catch (e) { toast.error(e instanceof Error ? e.message : 'Ging nicht.'); }
          }}>Testbericht an mich</Button>
          <Button size="sm" onClick={() => speichern('wochenbericht', 'Wochenbericht gespeichert.')}>Speichern</Button>
        </div>
      </Kasten>

      <Kasten titel="Alarme">
        <div className="space-y-2">
          {entwurf.alarme.map((a, i) => (
            <div key={a.art} className="flex flex-wrap items-center gap-2 text-sm">
              <Switch checked={a.an} onCheckedChange={(an) => setEntwurf({ ...entwurf, alarme: entwurf.alarme.map((x, j) => (j === i ? { ...x, an } : x)) })} aria-label={ALARM_TEXT[a.art].name} />
              <span>{ALARM_TEXT[a.art].name}</span>
              <Input type="number" className="h-7 w-16 text-sm" value={a.schwelle}
                onChange={(e) => setEntwurf({ ...entwurf, alarme: entwurf.alarme.map((x, j) => (j === i ? { ...x, schwelle: Number(e.target.value) || 0 } : x)) })} />
              <span className="text-muted-foreground">{ALARM_TEXT[a.art].einheit}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Täglich 8:30 Uhr geprüft; Mail an die Empfänger des Wochenberichts und Teams.</p>
          <Button size="sm" onClick={() => speichern('alarme', 'Alarme gespeichert.')}>Speichern</Button>
        </div>
      </Kasten>

      <NotizenKasten />
      <GeraeteUndVerbrauch />
    </div>
  );
}

function NotizenKasten() {
  const qc = useQueryClient();
  const notizen = useQuery({ queryKey: ['nutzung', 'notizen'], queryFn: () => ladeNotizen(365) });
  const [datum, setDatum] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [text, setText] = useState('');
  const neu = async () => {
    try { await notizAnlegen(datum, text.trim()); setText(''); await qc.invalidateQueries({ queryKey: ['nutzung', 'notizen'] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Ging nicht.'); }
  };
  return (
    <Kasten titel="Notizen im Verlauf">
      <div className="flex gap-2">
        <Input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className="h-8 w-36 text-sm" />
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="z. B. LinkedIn-Beitrag „Erst das Können“" className="h-8 text-sm" maxLength={300} />
        <Button size="sm" variant="secondary" disabled={!text.trim()} onClick={neu}>Anlegen</Button>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {(notizen.data ?? []).slice(0, 12).map((n) => (
          <li key={n.id} className="flex items-center gap-2">
            <span className="w-14 shrink-0 tabular-nums text-muted-foreground">{format(new Date(n.datum), 'dd.MM.', { locale: de })}</span>
            <span className="min-w-0 flex-1 truncate">{n.text}</span>
            <button type="button" aria-label="Notiz löschen" className="text-muted-foreground hover:text-foreground"
              onClick={async () => { await notizLoeschen(n.id).catch(() => undefined); await qc.invalidateQueries({ queryKey: ['nutzung', 'notizen'] }); }}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
        {(notizen.data ?? []).length === 0 && <li className="text-muted-foreground">Noch keine Notizen.</li>}
      </ul>
    </Kasten>
  );
}

function GeraeteUndVerbrauch() {
  const [intern, setIntern] = useState(geraetIntern());
  const v = useQuery({
    queryKey: ['nutzung', 'verbrauch'],
    queryFn: async () => (await supabase.functions.invoke('nutzung-posthog', { body: { action: 'verbrauch' } })).data as Verbrauch | null,
    staleTime: 10 * 60_000,
  });
  const zeile = (name: string, wert?: number, frei?: number) => (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
      <span>{name}</span>
      <span className="tabular-nums text-muted-foreground">{wert != null ? wert.toLocaleString('de-DE') : '–'} / {frei != null ? frei.toLocaleString('de-DE') : '–'}</span>
    </div>
  );
  return (
    <>
      <Kasten titel="Eigene Geräte">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm">Dieses Gerät auf der Website nicht mitzählen</p>
          <Switch checked={intern} onCheckedChange={(an) => { setzeGeraetIntern(an); setIntern(an); }} aria-label="Dieses Gerät ausblenden" />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Wer im Admin angemeldet ist, wird auf diesem Gerät automatisch ausgeblendet (gilt ab dem nächsten Website-Besuch).
          {v.data?.verbunden ? ` In 30 Tagen ${v.data.intern_geraete ?? 0} Geräte als intern erkannt.` : ''}
        </p>
      </Kasten>
      <Kasten titel="Verbrauch und Kosten">
        {!v.data?.verbunden ? <Leer>PostHog-Zahlen kommen, sobald die Function ausgerollt ist.</Leer> : (
          <div className="space-y-1.5">
            {zeile('Ereignisse diesen Monat', v.data.ereignisse, v.data.frei?.ereignisse)}
            {zeile('Aufzeichnungen', v.data.aufzeichnungen, v.data.frei?.aufzeichnungen)}
            {zeile('Umfrage-Antworten', v.data.umfragen, v.data.frei?.umfragen)}
            {zeile('Fehler-Meldungen', v.data.fehler, v.data.frei?.fehler)}
            {zeile('Heatmap-Seiten', 3, 3)}
            <p className="pt-1 text-sm font-medium">Kosten diesen Monat: 0 € <span className="font-normal text-muted-foreground">(innerhalb der Freimengen)</span></p>
            <p className="text-xs text-muted-foreground">Mehr Heatmap-Seiten und längere Aufbewahrung gibt es nur im Tarif „nach Verbrauch“ mit Ausgabengrenze.</p>
          </div>
        )}
      </Kasten>
    </>
  );
}
