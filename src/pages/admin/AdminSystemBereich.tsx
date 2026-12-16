import { useQuery } from '@tanstack/react-query';
import { BereichUebersicht, zahlText as n, type BereichKachel } from '@/components/admin/BereichUebersicht';
import { ladeSystemBereich } from '@/lib/zentrale/bereichZahlen';

/** Admin › System › Übersicht (10.12.2026, Kachel-Ansicht): Benutzer, Matching, Fachgebiete, Skill-Synonyme und Einstellungen laufen hier zusammen. */

const tag = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

export default function AdminSystemBereich() {
  const b = useQuery({ queryKey: ['admin-system-bereich'], queryFn: ladeSystemBereich, staleTime: 60_000 });
  const d = b.data;

  const satz = d
    ? `${n(d.zugaenge)} Zugänge, ${n(d.unbestaetigt)} noch nicht verifiziert.${d.matching ? ` Matching „${d.matching.name}“ aktiv.` : ''}`
    : 'Benutzer, Matching und Einstellungen an einem Ort.';

  const kacheln: BereichKachel[] = d ? [
    { titel: 'Benutzer', href: '/admin/users', gross: n(d.zugaenge), unter: 'Zugänge', zeilen: [{ name: 'Kunden · Headhunter · Admins', wert: `${n(d.kunden)} · ${n(d.headhunter)} · ${n(d.admins)}` }, { name: 'nicht verifiziert', wert: n(d.unbestaetigt) }] },
    { titel: 'Matching', href: '/admin/matching-config', gross: d.matching?.version ?? '–', unter: d.matching ? `${d.matching.name} · aktiv` : 'keine aktive Einstellung', zeilen: [{ name: 'geändert', wert: tag(d.matching?.geaendert ?? null) }] },
    { titel: 'Fachgebiete', href: '/admin/domains', gross: n(d.fachgebiete), unter: 'Fachgebiete', zeilen: [{ name: 'aktiv', wert: n(d.fachgebieteAktiv) }] },
    { titel: 'Skill-Synonyme', href: '/admin/skill-synonyms', gross: n(d.synonyme), unter: 'Synonyme', zeilen: [{ name: 'aktiv', wert: n(d.synonymeAktiv) }] },
    { titel: 'Einstellungen', href: '/admin/settings', gross: '4 Reiter', unter: 'Allgemein · Konditionen · E-Mail · Automatisierung' },
  ] : [];

  return (
    <BereichUebersicht
      titel="System" satz={satz}
      dran={[]}
      blick={[
        { wert: n(d?.zugaenge), text: 'Zugänge' },
        { wert: n(d?.unbestaetigt), text: 'nicht verifiziert' },
        { wert: n(d?.gesperrt), text: 'gesperrt' },
        { wert: d?.matching?.version ?? '–', text: 'Matching aktiv' },
      ]}
      kacheln={kacheln} laedt={b.isLoading} fehler={b.isError} nochmal={() => b.refetch()}
      fuss="Jede Kachel öffnet die bisherige Seite. Rückmeldungen und Verdachtsfälle stehen unter Auswertung."
    />
  );
}
