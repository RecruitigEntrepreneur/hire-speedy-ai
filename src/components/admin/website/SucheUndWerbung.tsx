import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { seitenName } from '@/lib/nutzungPosthog';
import { Kasten, Kennzahl, Laden, Leer } from '@/components/admin/nutzung/teile';
import { NichtVerbunden } from '@/components/admin/nutzung/Seiten';

/**
 * Website & Besucher › „Suche & LinkedIn“ und „Werbung“ (Etappe E, 01.12.2026).
 * Was heute schon geht: Besuche aus Google, LinkedIn, KI-Assistenten und Kampagnen (PostHog, nur mit Einwilligung).
 * Suchbegriffe (Search Console) und Zahlen der LinkedIn-Seite kommen, sobald die Konten in PostHog verbunden sind.
 */
type Gruppe = { name: string; besuche: number; demo: number; anfragen: number };
type Quellen = {
  verbunden?: boolean; fehler?: string; summe?: { google: number; linkedin: number; ki: number }; besuche_gesamt?: number;
  google?: Gruppe[]; linkedin?: Gruppe[]; ki?: Gruppe[]; kampagnen?: Gruppe[];
  suchbegriffe?: { begriff: string; einblendungen: number; klicks: number; position: number | null; seite: string | null }[] | null;
  gsc_verbunden?: boolean;
};
type Kampagnen = {
  anfragen: { kampagne: string; aufnahmen: number; anfragen: number; angenommen: number }[];
  kosten: { id: string; kampagne: string; netz: string | null; monat: string; betrag: number; notiz: string | null }[];
};

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

const ladeQuellen = async (tage: number) => {
  const { data, error } = await supabase.functions.invoke('nutzung-posthog', { body: { action: 'quellen', tage } });
  if (error) return { verbunden: false, fehler: 'Die Function „nutzung-posthog“ antwortet nicht (noch nicht ausgerollt?).' } as Quellen;
  return data as Quellen;
};

function Tabelle({ zeilen, erste, mitSeite = false }: { zeilen: Gruppe[]; erste: string; mitSeite?: boolean }) {
  if (zeilen.length === 0) return <Leer>Noch keine Besuche aus dieser Quelle.</Leer>;
  return (
    <table className="w-full text-sm">
      <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 pr-2 font-normal">{erste}</th><th className="py-1 pr-2 font-normal">Besuche</th><th className="py-1 pr-2 font-normal">Demo</th><th className="py-1 font-normal">Anfrage-Klicks</th></tr></thead>
      <tbody>
        {zeilen.map((z) => (
          <tr key={z.name} className="border-t">
            <td className="py-1.5 pr-2">{mitSeite ? seitenName(z.name) : z.name}</td>
            <td className="py-1.5 pr-2 tabular-nums">{z.besuche}</td>
            <td className="py-1.5 pr-2 tabular-nums">{z.demo}</td>
            <td className="py-1.5 tabular-nums">{z.anfragen}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SucheUndLinkedIn({ tage }: { tage: number }) {
  const q = useQuery({ queryKey: ['nutzung', 'quellen', tage], queryFn: () => ladeQuellen(tage), staleTime: 5 * 60_000 });
  if (q.isLoading) return <Laden />;
  const d = q.data;
  if (!d?.verbunden) return <NichtVerbunden grund={d?.fehler} />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl name="Besuche aus Suchmaschinen" wert={d.summe?.google ?? 0} />
        <Kennzahl name="Besuche aus LinkedIn" wert={d.summe?.linkedin ?? 0} />
        <Kennzahl name="Besuche aus KI-Assistenten" wert={d.summe?.ki ?? 0} />
        <Kennzahl name="Besuche gesamt" wert={d.besuche_gesamt ?? 0} hinweis="mit Einwilligung, ohne eigene" />
      </div>
      <Kasten titel="Suchbegriffe (Google Search Console)">
        {d.gsc_verbunden && d.suchbegriffe ? (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 pr-2 font-normal">Suchbegriff</th><th className="py-1 pr-2 font-normal">Einblendungen</th><th className="py-1 pr-2 font-normal">Klicks</th><th className="py-1 font-normal">Position</th></tr></thead>
            <tbody>
              {d.suchbegriffe.map((s) => (
                <tr key={s.begriff} className="border-t">
                  <td className="py-1.5 pr-2">{s.begriff}</td><td className="py-1.5 pr-2 tabular-nums">{s.einblendungen}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{s.klicks}</td><td className="py-1.5 tabular-nums">{s.position?.toFixed(1).replace('.', ',') ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>In PostHog › Data pipelines › Sources „Google Search Console“ mit dem Google-Konto verbinden, in dem matchunt.ai bestätigt ist.</li>
            <li>Den Namen der Tabelle als Secret <code>POSTHOG_GSC_TABELLE</code> eintragen; danach erscheinen hier Suchbegriffe, Einblendungen, Klicks und Position.</li>
            <li>Genauso „Bing Webmaster Tools“ (Bing ist Quelle für die ChatGPT-Suche).</li>
          </ol>
        )}
      </Kasten>
      <div className="grid gap-4 lg:grid-cols-2">
        <Kasten titel="Google & Co. · nach Einstiegsseite"><Tabelle zeilen={d.google ?? []} erste="Einstiegsseite" mitSeite /></Kasten>
        <Kasten titel="KI-Assistenten · nach Herkunft"><Tabelle zeilen={d.ki ?? []} erste="Assistent" /></Kasten>
      </div>
      <Kasten titel="LinkedIn · nach Beitrag bzw. Kampagne">
        <Tabelle zeilen={d.linkedin ?? []} erste="Beitrag / Kennung" />
        <p className="mt-2 text-xs text-muted-foreground">
          Tipp: Links in LinkedIn-Beiträgen mit <code>?quelle=linkedin-…</code> versehen (Kampagnen-Links), dann erscheint jeder Beitrag einzeln.
          Reichweite und Follower der Matchunt-Seite kommen, sobald „LinkedIn Pages“ in PostHog verbunden ist; Branchen und Jobtitel der Besucher
          (Website Demographics) zeigt LinkedIn im Campaign Manager, wenn der Insight Tag unter Steuern an ist.
        </p>
      </Kasten>
    </div>
  );
}

export function WerbungAdmin({ tage }: { tage: number }) {
  const qc = useQueryClient();
  const quellen = useQuery({ queryKey: ['nutzung', 'quellen', tage], queryFn: () => ladeQuellen(tage), staleTime: 5 * 60_000 });
  const kampagnen = useQuery({
    queryKey: ['nutzung', 'kampagnen', tage],
    queryFn: async () => { const { data, error } = await rpc('admin_kampagnen', { p_tage: tage }); if (error) throw new Error(error.message); return data as Kampagnen; },
  });
  const [neu, setNeu] = useState({ kampagne: '', netz: '', monat: format(new Date(), 'yyyy-MM-dd'), betrag: '' });

  if (kampagnen.isLoading) return <Laden />;
  if (kampagnen.error) return <Leer>Die Kampagnen konnten nicht geladen werden (Migration noch nicht ausgeführt?).</Leer>;
  const k = kampagnen.data!;
  const besuche = new Map((quellen.data?.kampagnen ?? []).map((g) => [g.name.toLowerCase(), g]));
  const namen = [...new Set([...besuche.keys(), ...k.anfragen.map((a) => a.kampagne), ...k.kosten.map((c) => c.kampagne)])];
  const kostenJe = (n: string) => k.kosten.filter((c) => c.kampagne === n).reduce((s, c) => s + Number(c.betrag), 0);
  const zeilen = namen.map((n) => {
    const b = besuche.get(n); const a = k.anfragen.find((x) => x.kampagne === n); const kosten = kostenJe(n);
    return { name: n, besuche: b?.besuche ?? 0, demo: b?.demo ?? 0, klicks: b?.anfragen ?? 0, anfragen: a?.anfragen ?? 0, angenommen: a?.angenommen ?? 0, kosten };
  }).sort((x, y) => y.besuche + y.anfragen * 10 - (x.besuche + x.anfragen * 10));
  const summeKosten = zeilen.reduce((s, z) => s + z.kosten, 0);
  const summeAnfragen = zeilen.reduce((s, z) => s + z.anfragen, 0);
  const euro = (x: number) => x.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

  const speichern = async () => {
    const { error } = await rpc('admin_kampagne_kosten', { p_kampagne: neu.kampagne, p_netz: neu.netz, p_monat: neu.monat, p_betrag: Number(neu.betrag.replace(',', '.')), p_notiz: null });
    if (error) { toast.error(error.message); return; }
    setNeu({ ...neu, kampagne: '', betrag: '' });
    await qc.invalidateQueries({ queryKey: ['nutzung', 'kampagnen'] });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl name="Ausgaben" wert={euro(summeKosten)} />
        <Kennzahl name="Besuche über Kampagnen" wert={zeilen.reduce((s, z) => s + z.besuche, 0)} />
        <Kennzahl name="Anfragen über Kampagnen" wert={summeAnfragen} hinweis="eigene Daten (?quelle=)" />
        <Kennzahl name="Kosten pro Anfrage" wert={summeAnfragen ? euro(summeKosten / summeAnfragen) : '–'} />
      </div>
      <Kasten titel="Kampagnen">
        {zeilen.length === 0 ? <Leer>Noch keine Kampagnen. Links mit ?quelle=… oder utm_campaign=… erscheinen hier.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 pr-2 font-normal">Kampagne</th><th className="py-1 pr-2 font-normal">Besuche</th><th className="py-1 pr-2 font-normal">Demo</th>
                <th className="py-1 pr-2 font-normal">Anfrage-Klicks</th><th className="py-1 pr-2 font-normal">Anfragen</th><th className="py-1 pr-2 font-normal">angenommen</th>
                <th className="py-1 pr-2 font-normal">Kosten</th><th className="py-1 font-normal">je Anfrage</th>
              </tr></thead>
              <tbody>
                {zeilen.map((z) => (
                  <tr key={z.name} className="border-t">
                    <td className="py-1.5 pr-2">{z.name}</td><td className="py-1.5 pr-2 tabular-nums">{z.besuche}</td><td className="py-1.5 pr-2 tabular-nums">{z.demo}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{z.klicks}</td><td className="py-1.5 pr-2 tabular-nums">{z.anfragen}</td><td className="py-1.5 pr-2 tabular-nums">{z.angenommen}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{z.kosten ? euro(z.kosten) : '–'}</td>
                    <td className="py-1.5 tabular-nums">{z.kosten && z.anfragen ? euro(z.kosten / z.anfragen) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Kasten>
      <Kasten titel="Kosten eintragen">
        <div className="flex flex-wrap gap-2">
          <Input className="h-8 w-44 text-sm" placeholder="Kampagne (Kennung)" value={neu.kampagne} onChange={(e) => setNeu({ ...neu, kampagne: e.target.value })} />
          <Input className="h-8 w-32 text-sm" placeholder="Netz (LinkedIn …)" value={neu.netz} onChange={(e) => setNeu({ ...neu, netz: e.target.value })} />
          <Input className="h-8 w-36 text-sm" type="date" value={neu.monat} onChange={(e) => setNeu({ ...neu, monat: e.target.value })} />
          <Input className="h-8 w-28 text-sm" placeholder="Betrag €" value={neu.betrag} onChange={(e) => setNeu({ ...neu, betrag: e.target.value })} />
          <Button size="sm" variant="secondary" disabled={!neu.kampagne.trim() || !neu.betrag.trim()} onClick={() => void speichern()}>Speichern</Button>
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {k.kosten.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <span className="w-20 text-muted-foreground">{format(new Date(c.monat), 'MMM yyyy', { locale: de })}</span>
              <span className="flex-1">{c.kampagne}{c.netz ? ` · ${c.netz}` : ''}</span>
              <span className="tabular-nums">{euro(Number(c.betrag))}</span>
              <button type="button" aria-label="Löschen" className="text-muted-foreground hover:text-foreground"
                onClick={async () => { await rpc('admin_kampagne_kosten', { p_kampagne: null, p_netz: null, p_monat: null, p_betrag: null, p_loeschen: c.id }); await qc.invalidateQueries({ queryKey: ['nutzung', 'kampagnen'] }); }}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Sobald Werbekonten (Google Ads, LinkedIn Ads, Meta) in PostHog verbunden sind, kommen die Ausgaben automatisch.</p>
      </Kasten>
    </div>
  );
}
