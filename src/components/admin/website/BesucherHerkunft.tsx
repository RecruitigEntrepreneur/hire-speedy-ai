import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { KANAL_NAME, ZIEL_NAME, ladeHerkunft, ladeLive, seitenName, sekundenText, type Filter, type Herkunft } from '@/lib/nutzungPosthog';
import { Kasten, Kennzahl, Laden, Leer } from '@/components/admin/nutzung/teile';
import { NichtVerbunden } from '@/components/admin/nutzung/Seiten';
import { FilterLeiste } from '@/components/admin/nutzung/FilterLeiste';

const FRISCH = 5 * 60_000;
const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const STUNDEN = Array.from({ length: 17 }, (_, i) => i + 6);
const GERAET: Record<string, string> = { Desktop: 'Rechner', Mobile: 'Handy', Tablet: 'Tablet' };
const SPRACHE: Record<string, string> = { de: 'Deutsch', en: 'Englisch', sv: 'Schwedisch', nb: 'Norwegisch', no: 'Norwegisch', hr: 'Kroatisch', fr: 'Französisch', it: 'Italienisch', nl: 'Niederländisch', pl: 'Polnisch' };
const STADT: Record<string, string> = { Munich: 'München', Cologne: 'Köln', Vienna: 'Wien', Zurich: 'Zürich', Nuremberg: 'Nürnberg', Hanover: 'Hannover', Brunswick: 'Braunschweig' };
const LAND: Record<string, string> = { DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', HR: 'Kroatien', NL: 'Niederlande', SE: 'Schweden', NO: 'Norwegen', US: 'USA', GB: 'Großbritannien', FR: 'Frankreich', IT: 'Italien', PL: 'Polen' };

const prozent = (x: number | null | undefined) => (x == null ? '–' : `${Math.round(x * 100)} %`);

function Balken({ zeilen }: { zeilen: { name: string; wert: number; zusatz?: string }[] }) {
  const max = Math.max(1, ...zeilen.map((z) => z.wert));
  if (zeilen.length === 0) return <Leer>Noch keine Daten.</Leer>;
  return (
    <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 text-sm">
      {zeilen.map((z) => (
        <div key={z.name} className="contents">
          <span className="truncate">{z.name}</span>
          <span className="h-2 rounded-full bg-foreground/70" style={{ width: `${Math.max(3, (z.wert / max) * 100)}%` }} />
          <span className="tabular-nums text-muted-foreground">{z.wert}{z.zusatz ? ` · ${z.zusatz}` : ''}</span>
        </div>
      ))}
    </div>
  );
}

function Wochenraster({ zeiten }: { zeiten: Herkunft['zeiten'] }) {
  const max = Math.max(1, ...zeiten.map((z) => z.besuche));
  const wert = (t: number, h: number) => zeiten.find((z) => z.tag === t && z.stunde === h)?.besuche ?? 0;
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[420px] gap-[2px] text-[10px] text-muted-foreground" style={{ gridTemplateColumns: `1.6rem repeat(${STUNDEN.length}, minmax(0,1fr))` }}>
        <span />
        {STUNDEN.map((h) => <span key={h} className="text-center">{h % 2 === 0 ? h : ''}</span>)}
        {TAGE.map((name, i) => (
          <div key={name} className="contents">
            <span>{name}</span>
            {STUNDEN.map((h) => {
              const n = wert(i + 1, h);
              return <span key={h} title={`${name} ${h} Uhr: ${n}`} className="h-3 rounded-sm bg-foreground" style={{ opacity: n ? 0.12 + 0.78 * (n / max) : 0.05 }} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Website & Besucher › Besucher (Etappe C, 01.12.2026): woher Besucher kommen und was daraus wird. */
export function BesucherHerkunft({ tage }: { tage: number }) {
  const [filter, setFilter] = useState<Filter>({});
  const h = useQuery({ queryKey: ['nutzung', 'herkunft', tage, filter], queryFn: () => ladeHerkunft(tage, filter), staleTime: FRISCH });
  const live = useQuery({ queryKey: ['nutzung', 'live'], queryFn: ladeLive, refetchInterval: 30_000, staleTime: 25_000 });

  if (h.isLoading) return <Laden />;
  const d = h.data;
  if (!d?.verbunden) return <NichtVerbunden grund={d?.fehler} />;
  if (d.fehler) return <Leer>{d.fehler}</Leer>;
  const k = d.kennzahlen;
  const ziele = d.ziele ?? [];
  const zieleJeKanal = new Map<string, Record<string, number>>();
  ziele.forEach((z) => { const m = zieleJeKanal.get(z.kanal) ?? {}; m[z.ziel] = (m[z.ziel] ?? 0) + z.besuche; zieleJeKanal.set(z.kanal, m); });
  const t = d.trichter;
  const liveJe = live.data?.je ?? {};

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md border px-2 py-1 text-xs">
          ● Gerade {live.data?.gesamt ?? 0} auf der Seite{liveJe.aufnahme ? `, ${liveJe.aufnahme} in der Aufnahme` : ''}
        </span>
        <div className="min-w-0 flex-1"><FilterLeiste filter={filter} setFilter={setFilter} mitBereich={false} /></div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kennzahl name="Besucher" wert={k?.besucher ?? 0} hinweis="mit Einwilligung" />
        <Kennzahl name="Besuche" wert={k?.besuche ?? 0} />
        <Kennzahl name="Dauer Ø" wert={sekundenText(k?.dauer_sekunden)} />
        <Kennzahl name="Nur eine Seite" wert={prozent(k?.nur_eine_seite)} />
        <Kennzahl name="Wiederkehrer" wert={prozent(k?.wiederkehrer)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Kasten titel="Kanäle">
          <Balken zeilen={(d.kanaele ?? []).map((x) => {
            const z = zieleJeKanal.get(x.kanal) ?? {};
            const anfr = z.stelle_anfragen ?? 0;
            const demo = (z.demo_gebucht ?? 0) + (z.demo_buchen ?? 0);
            const zusatz = [demo ? `${demo} Demo` : '', anfr ? `${anfr} Anfrage-Klick` : ''].filter(Boolean).join(', ');
            return { name: KANAL_NAME[x.kanal] ?? x.kanal, wert: x.besuche, zusatz: zusatz || undefined };
          })} />
        </Kasten>
        <Kasten titel="Länder und Städte">
          <Balken zeilen={(d.laender ?? []).slice(0, 6).map((x) => ({ name: LAND[x.code] ?? x.name, wert: x.besuche }))} />
          {(d.staedte ?? []).length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              {(d.staedte ?? []).slice(0, 8).map((s) => `${STADT[s.stadt] ?? s.stadt} ${s.besuche}`).join(' · ')}
            </p>
          )}
        </Kasten>
        <Kasten titel="Gerät und Sprache">
          <Balken zeilen={(d.geraete ?? []).map((x) => ({ name: GERAET[x.geraet] ?? x.geraet, wert: x.besuche }))} />
          <p className="mt-3 text-xs text-muted-foreground">
            {(d.sprachen ?? []).map((s) => `${SPRACHE[s.sprache] ?? s.sprache} ${s.besuche}`).join(' · ') || '–'}
          </p>
        </Kasten>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Kasten titel="Trichter Website → Anfrage">
          <Balken zeilen={[
            { name: 'Besuche', wert: t?.besuche ?? 0 },
            { name: 'Weiter als Startseite', wert: t?.weiter ?? 0 },
            { name: 'Demo gebucht', wert: t?.demo ?? 0 },
            { name: '„Stelle anfragen“ geklickt', wert: t?.anfragen ?? 0 },
          ]} />
          <p className="mt-2 text-xs text-muted-foreground">Abgeschickte Anfragen je Quelle stehen in der Übersicht (eigene Daten).</p>
        </Kasten>
        <Kasten titel="Ziele">
          <Balken zeilen={Object.entries(ziele.reduce<Record<string, number>>((m, z) => { m[z.ziel] = (m[z.ziel] ?? 0) + z.besuche; return m; }, {}))
            .sort((a, b) => b[1] - a[1]).map(([z, n]) => ({ name: ZIEL_NAME[z] ?? z, wert: n }))} />
        </Kasten>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Kasten titel="Wann sie kommen"><Wochenraster zeiten={d.zeiten ?? []} /></Kasten>
        <Kasten titel="Einstiegsseiten">
          <Balken zeilen={(d.einstieg ?? []).map((x) => ({ name: seitenName(x.pfad), wert: x.besuche }))} />
        </Kasten>
      </div>
      {(d.wie_erfahren ?? []).length > 0 && (
        <Kasten titel="„Wie haben Sie von uns erfahren?“">
          <Balken zeilen={(d.wie_erfahren ?? []).map((x) => ({ name: x.antwort, wert: x.anzahl }))} />
          <p className="mt-2 text-xs text-muted-foreground">Umfrage auf der Website, freiwillig; nur mit „Seite verbessern“ und Schalter „Umfragen“.</p>
        </Kasten>
      )}
      <p className="text-xs text-muted-foreground">Nur Besuche mit Einwilligung „Statistik“ auf matchunt.ai; eigene Besuche ausgeblendet; Ort ungefähr aus der IP-Adresse (ohne Postleitzahl und Koordinaten).</p>
    </div>
  );
}
