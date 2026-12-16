import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { BereichUebersicht, mehrzahl, zahlText as n, type BereichKachel, type DranZeile } from '@/components/admin/BereichUebersicht';
import { ladeKundenOhneReaktion } from '@/components/admin/KundenOhneReaktion';
import { cn } from '@/lib/utils';
import { ladeOffen } from '@/lib/zentrale/api';
import { ladeKunden } from '@/lib/zentrale/kunden';
import { ladeKundenBereich } from '@/lib/zentrale/bereichKunden';

/**
 * Admin › Kunden › Übersicht (10.12.2026, Kachel-Ansicht): oben was wartet, daneben die Eckzahlen,
 * darunter je bisheriger Kunden-Seite eine Kachel. Die Seiten selbst bleiben unverändert als Reiter.
 */

const tag = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : '');

export default function AdminKundenBereich() {
  const b = useQuery({ queryKey: ['admin-kunden-bereich'], queryFn: ladeKundenBereich, staleTime: 60_000 });
  const offenQ = useQuery({ queryKey: ['zentrale-offen'], queryFn: ladeOffen, staleTime: 30_000, retry: false });
  const liste = useQuery({ queryKey: ['admin-kunden', false], queryFn: () => ladeKunden(false), staleTime: 60_000 });
  const ohne = useQuery({ queryKey: ['admin-kunden-ohne-reaktion'], queryFn: ladeKundenOhneReaktion, retry: false, staleTime: 60_000 });

  const d = b.data;
  // 12.12.2026: Ohne Migration „Zentrale“ (live) fehlen diese Zeilen nicht mehr stumm,
  // sie kommen dann aus den Zählungen des Bereichs und der Kundenliste.
  const ersatz = (art: string): { anzahl: number; seit: string | null } | undefined => {
    const n = art === 'aufnahmen' ? d?.aufnahmenPruefen : art === 'stellen' ? d?.stellenPruefen
      : art === 'kundenvertraege' ? liste.data?.kunden.filter((k) => k.vertrag === 'wartet_auf_uns').length : null;
    return n ? { anzahl: n, seit: null } : undefined;
  };
  const offen = (art: string) => (offenQ.isError ? ersatz(art) : offenQ.data?.find((o) => o.art === art));
  const dran: DranZeile[] = [
    d?.firmenOffen ? { text: mehrzahl(d.firmenOffen, 'Firma prüfen', 'Firmen prüfen'), seit: d.firmenSeit, knopf: 'Prüfen', href: '/admin/firmen-pruefen' } : null,
    offen('aufnahmen')?.anzahl ? { text: mehrzahl(offen('aufnahmen')!.anzahl, 'Jobaufnahme prüfen', 'Jobaufnahmen prüfen'), seit: offen('aufnahmen')!.seit ?? undefined, knopf: 'Prüfen', href: '/admin/intakes' } : null,
    offen('stellen')?.anzahl ? { text: mehrzahl(offen('stellen')!.anzahl, 'Stelle freigeben', 'Stellen freigeben'), seit: offen('stellen')!.seit ?? undefined, knopf: 'Prüfen', href: '/admin/jobs' } : null,
    offen('kundenvertraege')?.anzahl ? { text: mehrzahl(offen('kundenvertraege')!.anzahl, 'Rahmenvertrag gegenzeichnen', 'Rahmenverträge gegenzeichnen'), seit: offen('kundenvertraege')!.seit ?? undefined, knopf: 'Öffnen', href: '/admin/kunden/liste?filter=wartet' } : null,
    // 12.12.2026: je Firma eine Zeile mit Weg zur Akte, statt der Karte unten noch einmal
    ...(ohne.data ?? []).map((r): DranZeile => ({ text: `${r.company} reagiert nicht auf 2 Erinnerungen`, seit: r.since, knopf: 'Zur Akte', href: r.kunde ? `/admin/kunden/${r.kunde}` : '/admin/kunden/liste' })),
  ].filter(Boolean) as DranZeile[];

  const kunden = liste.data?.kunden ?? null;
  const mitVertrag = kunden?.filter((k) => k.vertrag === 'aktiv').length ?? null;
  const ungesehen = kunden?.reduce((s, k) => s + k.ungesehen, 0) ?? null;
  const satz = d
    ? `${n(mitVertrag)} ${mitVertrag === 1 ? 'Kunde' : 'Kunden'} mit Vertrag, ${n(d.veroeffentlicht)} Stellen veröffentlicht. ${dran.length ? `${dran.length} ${dran.length === 1 ? 'Sache wartet' : 'Sachen warten'} auf dich.` : 'Nichts wartet auf dich.'}`
    : 'Alles zu Kunden an einem Ort.';

  const weg = d ? [
    { name: 'Akquise', wert: d.akquiseFirmen, unter: 'Firmen', href: '/admin/outreach' },
    { name: 'Demo', wert: d.demoKommend, unter: 'kommend', href: '/admin/demo-termine' },
    { name: 'Aufnahme', wert: d.aufnahmenBegonnen, unter: 'begonnen', href: '/admin/intakes', dran: !!d.abbrecher },
    { name: 'Anfrage', wert: d.anfragen, unter: 'abgeschickt', href: '/admin/intakes' },
    { name: 'Vertrag', wert: mitVertrag, unter: 'Rahmenverträge', href: '/admin/kunden/liste?filter=vertrag' },
    { name: 'Stellen', wert: d.veroeffentlicht, unter: 'live', href: '/admin/jobs' },
    { name: 'Besetzt', wert: d.besetzungen, unter: 'gesamt', href: '/admin/besetzungen' },
  ] : [];
  const vorne = d ? (
    <section className="space-y-2" aria-label="Kunden-Weg">
      <h2 className="text-sm font-semibold">Kunden-Weg</h2>
      <ol className="handy-wischen -mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-7 md:px-0 [&::-webkit-scrollbar]:hidden">
        {weg.map((w, i) => (
          <li key={w.name} className="min-w-[6.5rem] shrink-0 md:min-w-0">
            <Link to={w.href} className={cn('block min-h-11 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', w.dran && 'border-foreground')}>
              <span className="block text-xs text-muted-foreground">{i + 1}. {w.name}</span>
              <span className="block text-xl font-semibold tabular-nums">{n(w.wert)}</span>
              <span className="block text-xs text-muted-foreground">{w.unter}</span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        {d.aufnahmenBegonnen != null && d.anfragen != null ? `Von ${n(d.aufnahmenBegonnen)} begonnenen Aufnahmen kamen ${n(d.anfragen)} als Anfrage an.` : ''}
        {d.abbrecher ? ` ${mehrzahl(d.abbrecher, 'Abbrecher wartet', 'Abbrecher warten')} auf einen Anruf.` : ''}
        {' '}Jede Stufe öffnet ihren Reiter. Umrandet ist, wo jemand von uns am Zug ist.
      </p>
    </section>
  ) : null;

  const kacheln: BereichKachel[] = d ? [
    { titel: 'Kundenliste', href: '/admin/kunden/liste', gross: n(kunden?.length), unter: 'Firmen ohne Test-Konten, je mit Akte', zeilen: [{ name: 'mit Vertrag', wert: n(mitVertrag) }, { name: 'ungesehene Vorstellungen', wert: n(ungesehen) }] },
    { titel: 'Konten', href: '/admin/clients', gross: n(d.konten), unter: 'Kunden-Konten', zeilen: [{ name: 'gesperrt', wert: n(d.gesperrt) }, { name: 'aktive Stellen', wert: n(d.aktiveStellen) }] },
    { titel: 'Firmen prüfen', href: '/admin/firmen-pruefen', gross: n(d.firmenOffen), unter: 'Firmen warten auf Prüfung', zeilen: [{ name: 'älteste', wert: d.firmenSeit ? tag(d.firmenSeit) : '–' }] },
    { titel: 'Jobaufnahmen', href: '/admin/intakes', gross: n(d.aufnahmenPruefen), unter: 'zur Prüfung', zeilen: [{ name: 'Abbrecher', wert: n(d.abbrecher) }, { name: 'neu in 7 Tagen', wert: n(d.aufnahmenNeu7) }] },
    { titel: 'Aufnahme-Links', href: '/admin/intake-links', gross: n(d.linksAktiv), unter: 'aktive Links' },
    { titel: 'Stellen', href: '/admin/jobs', gross: n(d.veroeffentlicht), unter: `veröffentlicht von ${n(d.stellen)}`, zeilen: [{ name: 'zur Prüfung', wert: n(d.stellenPruefen) }, { name: 'Entwürfe', wert: n(d.entwuerfe) }] },
    { titel: 'Demo-Termine', href: '/admin/demo-termine', gross: n(d.demoKommend), unter: 'kommende Termine', zeilen: [{ name: 'nächster', wert: d.demoNaechster ? tag(d.demoNaechster) : '–' }] },
    { titel: 'Zusammenarbeit', href: '/admin/zusammenarbeit', gross: n(d.ruhendeStellen), unter: 'Stellen ruhen' },
    { titel: 'Akquise', href: '/admin/outreach', gross: n(d.akquiseFirmen), unter: 'Firmen in der Ansprache' },
  ] : [];

  const kachel = (titel: string) => kacheln.find((k) => k.titel === titel)!;
  const gruppen = d ? [
    { titel: 'Gewinnen', kacheln: [kachel('Akquise'), kachel('Demo-Termine'), kachel('Aufnahme-Links')] },
    { titel: 'Aufnehmen', kacheln: [kachel('Jobaufnahmen'), kachel('Firmen prüfen')] },
    { titel: 'Betreuen', kacheln: [kachel('Kundenliste'), kachel('Konten'), kachel('Stellen'), kachel('Zusammenarbeit')] },
  ] : undefined;

  return (
    <BereichUebersicht
      titel="Kunden" satz={satz}
      aktion={<Button asChild><Link to="/admin/intake-links?neu=1">Aufnahme-Link anlegen</Link></Button>}
      vorne={vorne}
      dran={dran}
      blick={[
        { wert: n(mitVertrag), text: 'mit Vertrag' },
        { wert: n(d?.veroeffentlicht), text: 'Stellen veröffentlicht' },
        { wert: n(ungesehen), text: 'ungesehene Vorstellungen' },
        { wert: n(d?.abbrecher), text: 'Abbrecher zum Nachfassen' },
      ]}
      kacheln={kacheln} gruppen={gruppen} laedt={b.isLoading} fehler={b.isError} nochmal={() => b.refetch()}
      fuss="Jede Kachel öffnet ihre Seite. Die Zahlen zählen wie die Seiten selbst, Test-Konten eingeschlossen; nur Kundenliste und Verträge blenden sie aus."
    />
  );
}
