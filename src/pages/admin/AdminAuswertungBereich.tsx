import { useQuery } from '@tanstack/react-query';
import { BereichUebersicht, mehrzahl, zahlText as n, type BereichKachel, type DranZeile } from '@/components/admin/BereichUebersicht';
import { ladeUebersicht } from '@/lib/nutzung';
import { ladeAuswertungBereich } from '@/lib/zentrale/bereichZahlen';

/** Admin › Auswertung › Übersicht (10.12.2026, Kachel-Ansicht): alle sechs Auswertungs-Seiten laufen hier zusammen; sie bleiben als Reiter. */

const stunden = (h: number | null | undefined) => (h == null ? '–' : h < 48 ? `${Math.round(h)} Std.` : `${Math.round(h / 24)} Tage`);

export default function AdminAuswertungBereich() {
  const b = useQuery({ queryKey: ['admin-auswertung-bereich'], queryFn: ladeAuswertungBereich, staleTime: 60_000 });
  const nutzung = useQuery({ queryKey: ['nutzung', 'uebersicht', 30, false], queryFn: () => ladeUebersicht(30, false), retry: false, staleTime: 60_000 });
  const d = b.data; const kz = nutzung.data?.kennzahlen;
  const nz = (x: number | undefined) => (kz ? n(x) : nutzung.isLoading ? '…' : '–');

  const dran: DranZeile[] = [
    d?.feedbackDringend ? { text: `${mehrzahl(d.feedbackDringend, 'Rückmeldung', 'Rückmeldungen')} mit P0/P1 offen`, knopf: 'Öffnen', href: '/admin/feedback' } : null,
    d?.verdachtOffen ? { text: mehrzahl(d.verdachtOffen, 'Verdachtsfall prüfen', 'Verdachtsfälle prüfen'), knopf: 'Prüfen', href: '/admin/fraud' } : null,
    kz?.ungesehen ? { text: `${mehrzahl(kz.ungesehen, 'Vorstellung', 'Vorstellungen')} länger als 3 Tage ungesehen`, knopf: 'Ansehen', href: '/admin/nutzung' } : null,
  ].filter(Boolean) as DranZeile[];

  const satz = d
    ? `Letzte 30 Tage: ${n(d.aufnahmen30)} Aufnahmen begonnen, ${n(d.demos30)} Demos gebucht. ${dran.length ? `${dran.length} ${dran.length === 1 ? 'Sache wartet' : 'Sachen warten'} auf dich.` : 'Nichts wartet auf dich.'}`
    : 'Nutzung, Website, Auswertung, Feedback, Verdachtsfälle und Protokoll an einem Ort.';

  const kacheln: BereichKachel[] = d ? [
    { titel: 'Nutzung & Verhalten', href: '/admin/nutzung', gross: nz(kz?.kunden_aktiv_woche), unter: 'Kunden aktiv (7 Tage)', zeilen: [{ name: 'Headhunter aktiv', wert: nz(kz?.headhunter_aktiv_woche) }, { name: 'Reaktionszeit', wert: kz ? stunden(kz.reaktionszeit_median_std) : nz(undefined) }] },
    { titel: 'Website & Besucher', href: '/admin/website', gross: n(d.aufnahmen30), unter: 'Aufnahmen begonnen (30 Tage)', zeilen: [{ name: 'Demos gebucht', wert: n(d.demos30) }] },
    { titel: 'Auswertung', href: '/admin/analytics', gross: 'Verlauf', unter: 'der Kandidaten, Raten und Rangliste' },
    { titel: 'Feedback', href: '/admin/feedback', gross: n(d.feedbackOffen), unter: 'offen', zeilen: [{ name: 'neu', wert: n(d.feedbackNeu) }, { name: 'P0/P1', wert: n(d.feedbackDringend) }] },
    { titel: 'Verdachtsfälle', href: '/admin/fraud', gross: n(d.verdachtOffen), unter: 'offen', zeilen: [{ name: 'bestätigt', wert: n(d.verdachtBestaetigt) }] },
    { titel: 'Protokoll', href: '/admin/activity', gross: n(d.protokollHeute), unter: 'Einträge heute', zeilen: [{ name: 'in 7 Tagen', wert: n(d.protokoll7) }] },
  ] : [];

  return (
    <BereichUebersicht
      titel="Auswertung" satz={satz}
      dran={dran}
      blick={[
        { wert: n(d?.aufnahmen30), text: 'Aufnahmen in 30 Tagen' },
        { wert: n(d?.demos30), text: 'Demos in 30 Tagen' },
        { wert: nz(kz?.kunden_aktiv_woche), text: 'Kunden aktiv (7 Tage)' },
        { wert: nz(kz?.headhunter_aktiv_woche), text: 'Headhunter aktiv (7 Tage)' },
      ]}
      kacheln={kacheln} laedt={b.isLoading} fehler={b.isError} nochmal={() => b.refetch()}
      fuss="Jede Kachel öffnet die bisherige Seite. Nutzung zählt ohne Test-Konten, die übrigen Zahlen wie die Seiten selbst."
    />
  );
}
