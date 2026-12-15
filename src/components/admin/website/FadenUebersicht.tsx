import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { KANAL_NAME, seitenName } from '@/lib/nutzungPosthog';
import { HERKUNFT_NAME } from '@/lib/herkunft';
import { Kasten, Laden, Leer } from '@/components/admin/nutzung/teile';

/**
 * Website & Besucher › Übersicht: „Vom ersten Besuch bis zur Besetzung“ (Etappe H, 01.12.2026).
 * Stufen und Umsatz je Kanal aus unseren eigenen Daten (Demo-Termine, Aufnahmen, Verträge, Besetzungen,
 * Rechnungen); Besucher aus PostHog. Website-Besuche vor dem ersten Kontakt nur mit Schalter „Faden“.
 */
type Faden = {
  stufen: { demo: number; aufnahmen: number; anfragen: number; vertraege: number; besetzt: number; umsatz_cents: number };
  dauer_tage: { demo_aufnahme: number | null; aufnahme_anfrage: number | null; anfrage_vertrag: number | null; vertrag_besetzt: number | null };
  je_kanal: { kanal: string; aufnahmen: number; anfragen: number; vertraege: number; besetzt: number; umsatz_cents: number }[];
  mit_kennung: number;
};
type Weg = { firma: string | null; titel: string | null; kanal: string; ph_kennung: string | null; schritte: { zeit: string; was: string; cents?: number }[] };

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

const KANAL: Record<string, string> = { ...HERKUNFT_NAME, kampagne: 'Kampagne', persoenlich: 'Persönlicher Link', direkt: 'Direkt / Website' };
const euro = (cents: number) => (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const tageText = (x: number | null) => (x == null ? '–' : `Ø ${x.toLocaleString('de-DE')} Tage`);

export function FadenUebersicht({ tage }: { tage: number }) {
  const faden = useQuery({
    queryKey: ['nutzung', 'faden', tage],
    queryFn: async () => { const { data, error } = await rpc('admin_faden', { p_tage: tage }); if (error) throw new Error(error.message); return data as Faden; },
  });
  const besucher = useQuery({
    queryKey: ['nutzung', 'herkunft-kopf', tage],
    queryFn: async () => (await supabase.functions.invoke('nutzung-posthog', { body: { action: 'herkunft', tage } })).data as { kennzahlen?: { besucher: number }; kanaele?: { kanal: string; besuche: number }[] } | null,
    staleTime: 10 * 60_000,
  });
  const [auswahl, setAuswahl] = useState<string>('');

  if (faden.isLoading) return <Laden />;
  if (faden.error || !faden.data) return <Leer>Der Faden ist noch nicht eingerichtet (Migration ausstehend).</Leer>;
  const f = faden.data;
  const stufen: [string, string, string?][] = [
    [besucher.data?.kennzahlen ? String(besucher.data.kennzahlen.besucher) : '–', 'Besucher', 'mit Einwilligung'],
    [String(f.stufen.demo), 'Demo gebucht', 'Outlook-Termine'],
    [String(f.stufen.aufnahmen), 'Aufnahme begonnen'],
    [String(f.stufen.anfragen), 'Anfrage'],
    [String(f.stufen.vertraege), 'Vertrag', 'DocuSign'],
    [String(f.stufen.besetzt), 'Besetzt'],
    [euro(f.stufen.umsatz_cents), 'Umsatz', 'Rechnungen'],
  ];

  return (
    <div className="space-y-4 lg:col-span-2">
      <Kasten titel="Vom ersten Besuch bis zur Besetzung">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {stufen.map(([wert, name, hinweis], i) => (
            <div key={name} className={i === stufen.length - 1 ? 'rounded-md bg-foreground p-2 text-center text-background' : 'rounded-md bg-muted p-2 text-center'}>
              <div className="text-lg font-semibold tabular-nums">{wert}</div>
              <div className="text-xs">{name}</div>
              {hinweis && <div className="text-[10px] opacity-70">{hinweis}</div>}
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Demo → Aufnahme {tageText(f.dauer_tage.demo_aufnahme)} · Aufnahme → Anfrage {tageText(f.dauer_tage.aufnahme_anfrage)} ·
          Anfrage → Vertrag {tageText(f.dauer_tage.anfrage_vertrag)} · Vertrag → Besetzung {tageText(f.dauer_tage.vertrag_besetzt)}
        </p>
      </Kasten>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Kasten titel="Je Kanal bis zum Umsatz">
          {f.je_kanal.length === 0 ? <Leer>Noch keine Aufnahmen im Zeitraum.</Leer> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 pr-2 font-normal">Kanal</th><th className="py-1 pr-2 font-normal">Aufnahmen</th><th className="py-1 pr-2 font-normal">Anfragen</th>
                <th className="py-1 pr-2 font-normal">Verträge</th><th className="py-1 pr-2 font-normal">Besetzt</th><th className="py-1 text-right font-normal">Umsatz</th>
              </tr></thead>
              <tbody>
                {f.je_kanal.map((k) => (
                  <tr key={k.kanal} className="border-t">
                    <td className="py-1.5 pr-2">{KANAL[k.kanal] ?? k.kanal}</td><td className="py-1.5 pr-2 tabular-nums">{k.aufnahmen}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{k.anfragen}</td><td className="py-1.5 pr-2 tabular-nums">{k.vertraege}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{k.besetzt}</td><td className="py-1.5 text-right tabular-nums">{k.umsatz_cents ? euro(k.umsatz_cents) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {(besucher.data?.kanaele ?? []).length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">Website-Besuche je Kanal: {(besucher.data?.kanaele ?? []).slice(0, 6).map((k) => `${KANAL_NAME[k.kanal] ?? k.kanal} ${k.besuche}`).join(' · ')}</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">Kanal einer Anfrage: Antwort „Wie sind Sie auf uns gekommen?“, sonst Kampagnen-Link bzw. Art des Links.</p>
        </Kasten>
        <WegEinerAnfrage auswahl={auswahl} setAuswahl={setAuswahl} />
      </div>
    </div>
  );
}

function WegEinerAnfrage({ auswahl, setAuswahl }: { auswahl: string; setAuswahl: (v: string) => void }) {
  const liste = useQuery({
    queryKey: ['nutzung', 'faden-auswahl'],
    queryFn: async () => ((await rpc('admin_faden_weg', { p_draft: null })).data as { auswahl: { id: string; firma: string | null; titel: string | null }[] } | null)?.auswahl ?? [],
  });
  const weg = useQuery({
    queryKey: ['nutzung', 'faden-weg', auswahl],
    enabled: Boolean(auswahl),
    queryFn: async () => (await rpc('admin_faden_weg', { p_draft: auswahl })).data as Weg | null,
  });
  const besuche = useQuery({
    queryKey: ['nutzung', 'faden-besuche', weg.data?.ph_kennung],
    enabled: Boolean(weg.data?.ph_kennung),
    queryFn: async () => (await supabase.functions.invoke('nutzung-posthog', { body: { action: 'person_besuche', kennung: weg.data?.ph_kennung } })).data as { besuche?: { zeit: string; kanal: string; seiten: number; pfade: string[]; bereich: string }[] } | null,
  });
  const eintraege = [
    ...(besuche.data?.besuche ?? []).filter((b) => b.bereich === 'website').map((b) => ({ zeit: b.zeit, was: `Website-Besuch über ${KANAL_NAME[b.kanal] ?? b.kanal}: ${b.pfade.map(seitenName).join(', ')}` })),
    ...(weg.data?.schritte ?? []).map((s) => ({ zeit: s.zeit, was: s.cents ? `${s.was} ${euro(s.cents)}` : s.was })),
  ].sort((a, b) => a.zeit.localeCompare(b.zeit));
  return (
    <Kasten titel="Weg einer Anfrage">
      <select className="w-full rounded-md border bg-transparent px-2 py-1 text-sm" value={auswahl} onChange={(e) => setAuswahl(e.target.value)}>
        <option value="">Anfrage wählen …</option>
        {(liste.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.firma ?? 'Firma'} · {a.titel ?? 'Stelle'}</option>)}
      </select>
      {auswahl && (
        <ol className="mt-3 space-y-1 text-sm">
          {eintraege.map((e, i) => (
            <li key={i} className="flex gap-2"><span className="w-12 shrink-0 tabular-nums text-muted-foreground">{format(new Date(e.zeit), 'dd.MM.', { locale: de })}</span><span>{e.was}</span></li>
          ))}
          {weg.data && !weg.data.ph_kennung && <li className="text-xs text-muted-foreground">Website-Besuche vor dem ersten Kontakt erscheinen mit Schalter „Faden“ (Steuern) und Einwilligung „Statistik“.</li>}
        </ol>
      )}
    </Kasten>
  );
}
