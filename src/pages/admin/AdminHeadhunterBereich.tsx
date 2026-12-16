import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { BereichUebersicht, mehrzahl, zahlText as n, type BereichKachel, type DranZeile } from '@/components/admin/BereichUebersicht';
import { ladeOffen } from '@/lib/zentrale/api';
import { ladeHeadhunterBereich } from '@/lib/zentrale/bereichZahlen';

/** Admin › Headhunter › Übersicht (10.12.2026, Kachel-Ansicht): Netzwerk, Liga und Akademie laufen hier zusammen; die Seiten bleiben als Reiter. */

const tag = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const tageBis = (iso: string) => Math.max(0, Math.ceil((Date.parse(`${iso}T23:59:59`) - Date.now()) / 86_400_000));

export default function AdminHeadhunterBereich() {
  const b = useQuery({ queryKey: ['admin-headhunter-bereich'], queryFn: ladeHeadhunterBereich, staleTime: 60_000 });
  const offenQ = useQuery({ queryKey: ['zentrale-offen'], queryFn: ladeOffen, staleTime: 30_000, retry: false });
  const d = b.data;
  const offen = (art: string) => offenQ.data?.find((o) => o.art === art);
  const zeichnen = offen('headhunter_zeichnen')?.anzahl ?? 0;
  const pruefen = offen('headhunter_pruefen')?.anzahl ?? 0;

  const dran: DranZeile[] = [
    zeichnen ? { text: mehrzahl(zeichnen, 'Headhunter-Vertrag gegenzeichnen', 'Headhunter-Verträge gegenzeichnen'), seit: offen('headhunter_zeichnen')!.seit, knopf: 'Zeichnen', href: '/admin/recruiters' } : null,
    pruefen ? { text: mehrzahl(pruefen, 'Headhunter prüfen', 'Headhunter prüfen'), seit: offen('headhunter_pruefen')!.seit, knopf: 'Prüfen', href: '/admin/recruiters' } : null,
    d?.nachweise ? { text: mehrzahl(d.nachweise, 'Nachweis prüfen', 'Nachweise prüfen'), knopf: 'Prüfen', href: '/admin/recruiters' } : null,
    d?.saison && tageBis(d.saison.endet) <= 14 ? { text: `Saison ${d.saison.label} endet`, hinweis: `am ${tag(d.saison.endet)}`, knopf: 'Öffnen', href: '/admin/liga' } : null,
  ].filter(Boolean) as DranZeile[];

  const satz = d
    ? `${n(d.aktiv)} Headhunter mit Zugang, ${n(d.imOnboarding)} im Onboarding. ${dran.length ? `${dran.length} ${dran.length === 1 ? 'Sache wartet' : 'Sachen warten'} auf dich.` : 'Nichts wartet auf dich.'}`
    : 'Netzwerk, Liga und Akademie an einem Ort.';

  const kacheln: BereichKachel[] = d ? [
    { titel: 'Netzwerk', href: '/admin/recruiters', gross: n(d.aktiv), unter: `mit Zugang · ${n(d.imOnboarding)} im Onboarding`, zeilen: [{ name: 'zur Prüfung', wert: n(d.inPruefung) }, { name: 'gegenzeichnen', wert: n(zeichnen) }, { name: 'Nachweise offen', wert: n(d.nachweise) }] },
    { titel: 'Liga', href: '/admin/liga', gross: d.saison ? `${tageBis(d.saison.endet)} Tage` : '–', unter: d.saison ? `bis Saisonende ${d.saison.label}` : 'keine Saison läuft', zeilen: [{ name: 'nächste Saison', wert: d.naechsteSaison ?? '–' }, { name: 'Punkte-Ereignisse', wert: n(d.ligaEvents) }] },
    { titel: 'Akademie', href: '/admin/academy', gross: n(d.kurse), unter: `${d.kurse === 1 ? 'Kurs' : 'Kurse'} · ${n(d.kurseVeroeffentlicht)} veröffentlicht`, zeilen: [{ name: 'Mitglieder', wert: n(d.mitglieder) }, { name: 'Einschreibungen', wert: n(d.einschreibungen) }] },
  ] : [];

  return (
    <BereichUebersicht
      titel="Headhunter" satz={satz}
      aktion={<Button asChild><Link to="/admin/recruiters">Headhunter einladen</Link></Button>}
      dran={dran}
      blick={[
        { wert: n(d?.aktiv), text: 'mit Zugang' },
        { wert: n(d?.imOnboarding), text: 'im Onboarding' },
        { wert: n(zeichnen + pruefen), text: 'warten auf Prüfung oder Zeichnung' },
        { wert: d?.saison ? `${tageBis(d.saison.endet)} T.` : '–', text: 'bis Saisonende' },
      ]}
      kacheln={kacheln} laedt={b.isLoading} fehler={b.isError} nochmal={() => b.refetch()}
      fuss="Jede Kachel öffnet die bisherige Seite. Die Zahlen zählen wie die Seiten selbst, Test-Konten eingeschlossen."
    />
  );
}
