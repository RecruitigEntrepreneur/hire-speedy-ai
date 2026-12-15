import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import {
  abbruchAnteil, aufzeichnungLesen, ladeAufzeichnung, ladeAufzeichnungen, ladeHeatmap, ladeSeiten, ladezeitUrteil, seitenName, sekundenText,
  type Filter, type HeatPunkt, type HeatTyp, type ScrollStufe, type SeitenZeile,
} from '@/lib/nutzungPosthog';
import { FilterLeiste } from './FilterLeiste';
import { cn } from '@/lib/utils';
import { Abspieler } from './Abspieler';
import { Kasten, Kennzahl, Laden, Leer } from './teile';

const FRISCH = 5 * 60_000;

/** Hinweis, solange PostHog nicht verbunden ist: was dafür zu tun ist. */
export function NichtVerbunden({ grund }: { grund?: string }) {
  return (
    <Kasten titel="PostHog ist noch nicht verbunden">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>PostHog EU, Projekt 376600: eingerichtet (01.12.2026), Projekt-Schlüssel steht in <code>.env</code>.</li>
        <li>Persönlicher Schlüssel (Rechte: query:read, heatmap:read, session_recording:read, zum Löschen session_recording:write) als Secret <code>POSTHOG_PERSONAL_API_KEY</code> für die Functions.</li>
        <li>Function <code>nutzung-posthog</code> ausrollen.</li>
        <li>Für Heatmaps aller Seiten: Tarif „nach Verbrauch“ mit Ausgabengrenze (im Gratis-Tarif 3 Seiten).</li>
      </ol>
      {grund && <p className="mt-2 text-xs text-muted-foreground">Meldung: {grund}</p>}
    </Kasten>
  );
}

/** Reiter „Seiten“: Liste der Seiten von Website und Aufnahme; eine Zeile öffnet die Seite mit Heatmap. */
export function SeitenReiter({ tage, seite, waehle }: { tage: number; seite: string | null; waehle: (url: string | null) => void }) {
  const [filter, setFilter] = useState<Filter>({});
  const seiten = useQuery({ queryKey: ['nutzung', 'ph-seiten', tage, filter], queryFn: () => ladeSeiten(tage, filter), staleTime: FRISCH });
  const einw = useQuery({
    queryKey: ['nutzung', 'einwilligungen', tage],
    queryFn: async () => {
      const { data } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: { gefragt: number; verbessern: number } | null }>)('admin_nutzung_einwilligungen', { p_tage: tage });
      return data;
    },
    staleTime: FRISCH,
  });

  if (seiten.isLoading) return <Laden />;
  const d = seiten.data;
  if (!d?.verbunden) return <NichtVerbunden grund={d?.fehler} />;
  if (d.fehler) return <Leer>{d.fehler}</Leer>;
  const zeilen = d.zeilen ?? [];
  const aktuell = seite ? zeilen.find((z) => z.url === seite) ?? { url: seite, pfad: (() => { try { return new URL(seite).pathname; } catch { return seite; } })(), bereich: 'aufnahme', besuche: 0, besucher: 0, wut: 0, leer: 0, scroll_pct: null, aktiv_sekunden: null, ausgaenge: null } : null;
  if (aktuell) return <SeiteMitHeatmap zeile={aktuell} tage={tage} onZurueck={() => waehle(null)} />;

  const website = zeilen.filter((z) => z.bereich === 'website');
  const aufnahme = zeilen.filter((z) => z.bereich === 'aufnahme');
  const plattform = zeilen.filter((z) => z.bereich === 'plattform');
  const summe = (f: (z: SeitenZeile) => number) => zeilen.reduce((s, z) => s + f(z), 0);
  const gefragt = einw.data?.gefragt ?? null;

  return (
    <div className="space-y-4">
      <FilterLeiste filter={filter} setFilter={setFilter} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kennzahl name="Besuche mit Einwilligung" wert={summe((z) => z.besuche)}
          hinweis={gefragt != null ? `${einw.data?.verbessern ?? 0} von ${gefragt} Gefragten erlauben „Seite verbessern“` : undefined} />
        <Kennzahl name="Wutklicks" wert={summe((z) => z.wut)} />
        <Kennzahl name="Klicks ins Leere" wert={summe((z) => z.leer)} />
      </div>
      <Kasten>
        {zeilen.length === 0 ? <Leer>Noch keine Daten. Sie kommen, sobald Besucher zugestimmt haben.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 font-normal">Seite</th>
                  <th className="py-1.5 pr-3 font-normal">Besuche</th>
                  <th className="py-1.5 pr-3 font-normal">Aktiv Ø</th>
                  <th className="py-1.5 pr-3 font-normal">Gescrollt / Abbruch</th>
                  <th className="py-1.5 pr-3 font-normal">Ladezeit</th>
                  <th className="py-1.5 pr-3 font-normal">Wutklicks</th>
                  <th className="py-1.5 font-normal">Ins Leere</th>
                </tr>
              </thead>
              <tbody>
                {[['Website', website], ['Aufnahme', aufnahme], ['Plattform', plattform]].map(([name, liste]) => (liste as SeitenZeile[]).length > 0 && (
                  <FragmentZeilen key={name as string} name={name as string} liste={liste as SeitenZeile[]} waehle={waehle} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Kasten>
      <p className="text-xs text-muted-foreground">Nur Besucher mit Einwilligung, alle Texte geschwärzt, eigene Besuche ausgeblendet. Ladezeit nach Google-Maß (75 % der Besuche schneller). Plattform-Seiten erscheinen mit der App-Einwilligung.</p>
    </div>
  );
}

function FragmentZeilen({ name, liste, waehle }: { name: string; liste: SeitenZeile[]; waehle: (url: string) => void }) {
  return (
    <>
      <tr><td colSpan={7} className="pt-3 text-xs text-muted-foreground">{name}</td></tr>
      {liste.map((z) => {
        const anteil = z.bereich === 'aufnahme' ? abbruchAnteil(z) : null;
        const abbruch = anteil != null ? `${anteil} % Abbruch` : null;
        return (
          <tr key={z.url} className="cursor-pointer border-t hover:bg-muted/50" onClick={() => waehle(z.url)}>
            <td className="py-2 pr-3 underline-offset-2 hover:underline">{seitenName(z.pfad)}</td>
            <td className="py-2 pr-3 tabular-nums">{z.besuche}</td>
            <td className="py-2 pr-3 tabular-nums">{sekundenText(z.aktiv_sekunden)}</td>
            <td className="py-2 pr-3 tabular-nums">{abbruch ?? (z.scroll_pct != null ? `${Math.round(z.scroll_pct)} % gescrollt` : '–')}</td>
            <td className="py-2 pr-3 tabular-nums"><Ladezeit z={z} /></td>
            <td className="py-2 pr-3 tabular-nums">{z.wut}</td>
            <td className="py-2 tabular-nums">{z.leer}</td>
          </tr>
        );
      })}
    </>
  );
}

/** Ladezeit als Sekunden mit Urteil; nur „langsam“ ist hervorgehoben. */
function Ladezeit({ z }: { z: SeitenZeile }) {
  const urteil = ladezeitUrteil(z.ladezeit);
  if (!urteil || !z.ladezeit) return <span className="text-muted-foreground">–</span>;
  const sek = z.ladezeit.lcp != null ? `${(z.ladezeit.lcp / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s · ` : '';
  return <span className={cn(urteil === 'langsam' && 'font-medium')} title={`LCP ${z.ladezeit.lcp ?? '–'} ms · INP ${z.ladezeit.inp ?? '–'} ms · CLS ${z.ladezeit.cls ?? '–'} · ${z.ladezeit.n} Messungen`}>{sek}{urteil}</span>;
}

const ARTEN: [HeatTyp, string][] = [['click', 'Klicks'], ['mousemove', 'Bewegung'], ['rageclick', 'Wut'], ['scrolldepth', 'Scrollen']];
const GERAETE = { rechner: [1024, 5000], handy: [0, 767] } as const;

/** Eine Seite: Zahlen, Heatmap und die Aufzeichnungen der Abbrecher nebeneinander (Weg 3). */
function SeiteMitHeatmap({ zeile, tage, onZurueck }: { zeile: SeitenZeile; tage: number; onZurueck: () => void }) {
  const [typ, setTyp] = useState<HeatTyp>('click');
  const [geraet, setGeraet] = useState<keyof typeof GERAETE>('rechner');
  const [nurAbbrecher, setNurAbbrecher] = useState(true);
  const [abspielen, setAbspielen] = useState<string | null>(null);
  const [min, max] = GERAETE[geraet];
  const heat = useQuery({ queryKey: ['nutzung', 'heat', zeile.url, typ, tage, geraet], queryFn: () => ladeHeatmap(zeile.url, typ, Math.min(tage, 90), min, max), staleTime: FRISCH });
  const aufz = useQuery({ queryKey: ['nutzung', 'aufz', zeile.url, nurAbbrecher, tage], queryFn: () => ladeAufzeichnungen(Math.min(tage, 90), zeile.url, nurAbbrecher), staleTime: FRISCH });
  const alle = useQuery({ queryKey: ['nutzung', 'aufz', zeile.url, false, tage], queryFn: () => ladeAufzeichnungen(Math.min(tage, 90), zeile.url, false), staleTime: FRISCH });
  const hintergrundId = alle.data?.zeilen?.[0]?.id ?? null;
  const name = seitenName(zeile.pfad);

  if (abspielen) return <Abspieler id={abspielen} titel={`Besucher · ${name}`} onZurueck={() => setAbspielen(null)} />;

  const abbruch = abbruchAnteil(zeile);
  const fold = heat.data?.fold;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <button type="button" onClick={onZurueck} className="text-sm text-muted-foreground hover:text-foreground">‹ Seiten</button>
        <p className="text-xs text-muted-foreground">{zeile.bereich === 'aufnahme' ? 'Aufnahme' : 'Website'} · {name} · nur Besuche mit Einwilligung</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl name="Besuche" wert={zeile.besuche} />
        <Kennzahl name={zeile.bereich === 'aufnahme' ? 'Hier abgebrochen' : 'Gescrollt Ø'}
          wert={zeile.bereich === 'aufnahme' ? (abbruch != null ? `${abbruch} %` : '–') : (zeile.scroll_pct != null ? `${Math.round(zeile.scroll_pct)} %` : '–')} />
        <Kennzahl name="Aktive Zeit Ø" wert={sekundenText(zeile.aktiv_sekunden)} />
        <Kennzahl name="Wutklicks" wert={zeile.wut} hinweis={`${zeile.leer} Klicks ins Leere`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <div className="mb-2 flex flex-wrap justify-between gap-2">
            <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label="Art der Heatmap">
              {ARTEN.map(([k, n]) => (
                <Button key={k} size="sm" variant={typ === k ? 'secondary' : 'ghost'} className="h-7 px-2.5" onClick={() => setTyp(k)}>{n}</Button>
              ))}
            </div>
            <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label="Gerät">
              {(['rechner', 'handy'] as const).map((g) => (
                <Button key={g} size="sm" variant={geraet === g ? 'secondary' : 'ghost'} className="h-7 px-2.5" onClick={() => setGeraet(g)}>
                  {g === 'rechner' ? 'Rechner' : 'Handy'}
                </Button>
              ))}
            </div>
          </div>
          {heat.isLoading ? <Laden /> : heat.data?.fehler ? <Leer>{heat.data.fehler}</Leer> : (
            <HeatmapBild typ={typ} punkte={heat.data?.results ?? []} hintergrundId={hintergrundId} url={zeile.url}
              breite={geraet === 'rechner' ? 1440 : 390} />
          )}
          <p className="mt-1 text-[11px] text-muted-foreground">
            Hintergrund: Bild aus einer Aufzeichnung, Texte geschwärzt.
            {fold && fold.total_count > 0 ? ` ${Math.round(fold.pct_below_fold)} % der Klicks unter dem ersten Bildschirm.` : ''}
          </p>
        </div>
        <div className="space-y-3">
          <Kasten titel={nurAbbrecher ? 'Aufzeichnungen der Abbrecher' : 'Aufzeichnungen dieser Seite'}
            rechts={
              <span className="flex gap-1">
                <Button size="sm" variant={nurAbbrecher ? 'secondary' : 'ghost'} className="h-6 px-2 text-xs" onClick={() => setNurAbbrecher(true)}>Abbrecher</Button>
                <Button size="sm" variant={!nurAbbrecher ? 'secondary' : 'ghost'} className="h-6 px-2 text-xs" onClick={() => setNurAbbrecher(false)}>Alle</Button>
              </span>
            }>
            {aufz.isLoading ? <Leer>Lädt …</Leer> : (aufz.data?.zeilen ?? []).length === 0 ? <Leer>Keine Aufzeichnungen.</Leer> : (
              <ul className="space-y-1">
                {(aufz.data?.zeilen ?? []).slice(0, 8).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">Besucher · {new Date(a.start).toLocaleDateString('de-DE')} · {sekundenText(a.aktiv ?? a.dauer)}</span>
                    <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => setAbspielen(a.id)}>▶ Abspielen</Button>
                  </li>
                ))}
              </ul>
            )}
          </Kasten>
        </div>
      </div>
    </div>
  );
}

type Replayer = import('posthog-js/rrweb').Replayer;

/**
 * Heatmap über einem Bild der Seite. Das Bild kommt aus einer Aufzeichnung (angehalten dort, wo die Seite
 * zum ersten Mal zu sehen ist); ohne Aufzeichnung bleibt ein leerer Rahmen. Punkte in einem Ton, ohne Ampel.
 */
function HeatmapBild({ typ, punkte, hintergrundId, url, breite }: {
  typ: HeatTyp; punkte: (HeatPunkt | ScrollStufe)[]; hintergrundId: string | null; url: string; breite: number;
}) {
  const rahmen = useRef<HTMLDivElement>(null);
  const buehne = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const [ma, setMa] = useState({ breite, hoehe: 900, skala: 1 });
  const hintergrund = useQuery({
    queryKey: ['nutzung', 'abspielen', hintergrundId],
    queryFn: () => ladeAufzeichnung(hintergrundId as string),
    enabled: Boolean(hintergrundId),
    staleTime: 30 * 60_000,
  });
  const ereignisse = useMemo(() => (hintergrund.data?.jsonl ? aufzeichnungLesen(hintergrund.data.jsonl).ereignisse : []), [hintergrund.data]);

  // Hintergrund aufbauen
  useEffect(() => {
    const ziel = buehne.current;
    const aussen = rahmen.current;
    if (!ziel || !aussen) return;
    let r: Replayer | null = null;
    let aus = false;
    const pfad = (() => { try { return new URL(url).pathname; } catch { return url; } })();
    const zeigeLeer = () => setMa({ breite, hoehe: Math.max(600, ...punkte.map((p) => ('pointer_y' in p ? p.pointer_y + 80 : 0))), skala: aussen.clientWidth / breite });
    if (ereignisse.length < 2) { ziel.innerHTML = ''; zeigeLeer(); return; }
    void import('posthog-js/rrweb').then(({ Replayer }) => {
      if (aus) return;
      ziel.innerHTML = '';
      r = new Replayer(ereignisse as never[], { root: ziel, showWarning: false, mouseTail: false, skipInactive: true });
      const start = ereignisse[0].timestamp;
      const treffer = ereignisse.find((e) =>
        (e.type === 4 && String(e.data?.href ?? '').includes(pfad))
        || (e.type === 5 && String(e.data?.payload?.href ?? '').includes(pfad)));
      r.pause(treffer ? treffer.timestamp - start + 500 : 0);
      setTimeout(() => {
        const iframe = ziel.querySelector('iframe');
        const doc = iframe?.contentDocument;
        const b = Number(iframe?.getAttribute('width')) || breite;
        const h = Math.max(doc?.documentElement?.scrollHeight ?? 0, Number(iframe?.getAttribute('height')) || 0, 600);
        if (iframe) { iframe.style.height = `${h}px`; iframe.setAttribute('height', String(h)); }
        const skala = aussen.clientWidth / b;
        const huelle = ziel.querySelector<HTMLElement>('.replayer-wrapper');
        if (huelle) { huelle.style.transform = `scale(${skala})`; huelle.style.transformOrigin = 'top left'; }
        setMa({ breite: b, hoehe: h, skala });
      }, 300);
    }).catch(() => zeigeLeer());
    return () => { aus = true; r?.destroy?.(); };
  }, [ereignisse, url, breite]); // eslint-disable-line react-hooks/exhaustive-deps

  // Punkte malen
  useEffect(() => {
    const c = leinwand.current;
    if (!c) return;
    const w = ma.breite * ma.skala;
    const h = Math.min(ma.hoehe * ma.skala, 4000);
    c.width = Math.round(w);
    c.height = Math.round(h);
    const g = c.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    if (typ === 'scrolldepth') {
      const stufen = punkte as ScrollStufe[];
      const alle = Math.max(1, ...stufen.map((s) => s.cumulative_count));
      for (const s of stufen) {
        const y = s.scroll_depth_bucket * ma.skala;
        const anteil = s.cumulative_count / alle;
        g.fillStyle = `rgba(17,17,17,${0.08 + 0.5 * (1 - anteil)})`;
        g.fillRect(0, y, c.width, 100 * ma.skala);
        if (s.scroll_depth_bucket % 500 === 0) {
          g.fillStyle = 'rgba(17,17,17,0.9)';
          g.font = '12px system-ui';
          g.fillText(`${Math.round(anteil * 100)} %`, c.width - 44, y + 14);
        }
      }
      return;
    }
    const liste = punkte as HeatPunkt[];
    const meist = Math.max(1, ...liste.map((p) => p.count));
    for (const p of liste) {
      const x = p.pointer_relative_x * w;
      const y = p.pointer_y * ma.skala;
      const a = 0.15 + 0.65 * (p.count / meist);
      const radius = typ === 'mousemove' ? 10 : 14;
      const verlauf = g.createRadialGradient(x, y, 0, x, y, radius);
      verlauf.addColorStop(0, `rgba(17,17,17,${a})`);
      verlauf.addColorStop(1, 'rgba(17,17,17,0)');
      g.fillStyle = verlauf;
      g.beginPath();
      g.arc(x, y, radius, 0, Math.PI * 2);
      g.fill();
    }
  }, [punkte, ma, typ]);

  return (
    <div ref={rahmen} className="max-h-[900px] overflow-y-auto overflow-x-hidden rounded-lg border bg-white">
      <div className="relative" style={{ height: Math.min(ma.hoehe * ma.skala, 4000) }}>
        <div ref={buehne} className={cn('pointer-events-none absolute left-0 top-0 origin-top-left', ereignisse.length < 2 && 'hidden')} />
        <canvas ref={leinwand} className="pointer-events-none absolute left-0 top-0" />
        {punkte.length === 0 && (
          <p className="absolute inset-x-0 top-6 text-center text-sm text-neutral-500">Noch keine Daten für diese Ansicht.</p>
        )}
      </div>
    </div>
  );
}
