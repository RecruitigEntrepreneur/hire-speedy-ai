import { useQuery } from '@tanstack/react-query';
import { BereichUebersicht, mehrzahl, zahlText as n, type BereichKachel, type DranZeile } from '@/components/admin/BereichUebersicht';
import { contractApi, type AdminCase } from '@/lib/contractApi';
import { ladeVermittlungBereich } from '@/lib/zentrale/bereichZahlen';

/** Admin › Vermittlung › Übersicht (10.12.2026, Kachel-Ansicht): Kandidaten, Interviews, Unterschriften und Vorgänge laufen hier zusammen. */

const tage = (iso: string | null) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 86_400_000) : null);
// Dieselbe Regel wie auf der Seite „Unterschriften“ (AdminVertraege.needs)
const klaeren = (c: AdminCase) => !!c.adminCaseAt || c.contract.recruiterCheck === 'differs' || (c.contract.status === 'reported' && (tage(c.contract.reportedAt) ?? 0) >= 5) || c.contract.status === 'declined';

export default function AdminVermittlungBereich() {
  const b = useQuery({ queryKey: ['admin-vermittlung-bereich'], queryFn: ladeVermittlungBereich, staleTime: 60_000 });
  const u = useQuery({ queryKey: ['admin-vermittlung-unterschriften'], queryFn: () => contractApi.adminCases(), retry: false, staleTime: 60_000 });
  const d = b.data;
  const faelle = u.data?.cases ?? null;
  const zuKlaeren = faelle?.filter(klaeren) ?? [];

  const dran: DranZeile[] = [
    zuKlaeren.length ? { text: mehrzahl(zuKlaeren.length, 'Unterschrift klären', 'Unterschriften klären'), seit: zuKlaeren.map((c) => c.acceptedAt).filter(Boolean).sort()[0] ?? null, knopf: 'Klären', href: '/admin/vertraege' } : null,
    d?.interviewsOhneErgebnis ? { text: mehrzahl(d.interviewsOhneErgebnis, 'Interview ohne Ergebnis', 'Interviews ohne Ergebnis'), hinweis: 'Termin vorbei', knopf: 'Ansehen', href: '/admin/interviews' } : null,
    d?.vorgaengeRisiko ? { text: mehrzahl(d.vorgaengeRisiko, 'Vorgang mit hohem Risiko', 'Vorgänge mit hohem Risiko'), knopf: 'Ansehen', href: '/admin/deal-health' } : null,
  ].filter(Boolean) as DranZeile[];

  const satz = d
    ? `${n(d.vorstellungen)} Vorstellungen, ${n(d.interviewsKommend)} kommende Interviews. ${dran.length ? `${dran.length} ${dran.length === 1 ? 'Sache wartet' : 'Sachen warten'} auf dich.` : 'Nichts wartet auf dich.'}`
    : 'Kandidaten, Interviews, Unterschriften und Vorgänge an einem Ort.';

  const kacheln: BereichKachel[] = d ? [
    { titel: 'Kandidaten', href: '/admin/candidates', gross: n(d.kandidaten), unter: 'Kandidaten', zeilen: [{ name: 'vorgestellt', wert: n(d.vorstellungen) }] },
    { titel: 'Interviews', href: '/admin/interviews', gross: n(d.interviews), unter: 'gesamt', zeilen: [{ name: 'kommende', wert: n(d.interviewsKommend) }, { name: 'ohne Ergebnis', wert: n(d.interviewsOhneErgebnis) }] },
    { titel: 'Unterschriften', href: '/admin/vertraege', gross: faelle ? n(faelle.length) : u.isLoading ? '…' : '–', unter: 'Verträge nach der Zusage', zeilen: [{ name: 'zu klären', wert: faelle ? n(zuKlaeren.length) : '–' }] },
    { titel: 'Vorgänge', href: '/admin/deal-health', gross: n(d.vorgaenge), unter: 'bewertet', zeilen: [{ name: 'hohes Risiko', wert: n(d.vorgaengeRisiko) }, { name: 'Ø Wert', wert: d.schnittScore != null ? `${d.schnittScore} %` : '–' }] },
  ] : [];

  return (
    <BereichUebersicht
      titel="Vermittlung" satz={satz}
      dran={dran}
      blick={[
        { wert: n(d?.vorstellungen), text: 'Vorstellungen' },
        { wert: n(d?.interviewsHeute), text: 'Interviews heute' },
        { wert: n(d?.interviewsKommend), text: 'kommende Interviews' },
        { wert: n(d?.interviewsDurchgefuehrt), text: 'durchgeführt' },
      ]}
      kacheln={kacheln} laedt={b.isLoading} fehler={b.isError} nochmal={() => b.refetch()}
      fuss="Jede Kachel öffnet die bisherige Seite. Die Zahlen zählen wie die Seiten selbst, Test-Konten eingeschlossen."
    />
  );
}
