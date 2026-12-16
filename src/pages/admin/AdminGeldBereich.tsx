import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { BereichUebersicht, mehrzahl, type BereichKachel, type DranZeile } from '@/components/admin/BereichUebersicht';
import { buchhaltungApi, dateShort, eur0 } from '@/lib/buchhaltungApi';

/**
 * Admin › Geld › Übersicht (10.12.2026, Kachel-Ansicht): Besetzungen (mit seinen sechs Reitern) und Pakete & Konditionen
 * laufen hier zusammen. Alle Zahlen kommen aus denselben Abfragen wie die Seiten selbst.
 */
export default function AdminGeldBereich() {
  const q = useQuery({ queryKey: ['admin-buchhaltung', 'overview'], queryFn: () => buchhaltungApi.overview() });
  const zahlungen = useQuery({ queryKey: ['admin-buchhaltung', 'zahlungen'], queryFn: () => buchhaltungApi.payments(), retry: false });
  const faelle = useQuery({ queryKey: ['admin-buchhaltung', 'faelle'], queryFn: () => buchhaltungApi.cases(), retry: false });
  const kond = useQuery({ queryKey: ['admin-buchhaltung', 'konditionen'], queryFn: () => buchhaltungApi.conditions(), retry: false });

  const d = q.data; const k = d?.kpis; const z = zahlungen.data; const f = faelle.data; const c = kond.data;
  const fristVorbei = !!(k?.draftsUntil && d && k.draftsUntil < d.today);
  const naechste = d?.rows.filter((r) => r.next.action).length ?? 0;
  const lade = (x: { isLoading: boolean }) => (x.isLoading ? '…' : '–');

  const dran: DranZeile[] = [
    k?.drafts ? { text: mehrzahl(k.drafts, 'Rechnung freigeben', 'Rechnungen freigeben'), hinweis: k.draftsUntil ? (fristVorbei ? `Frist seit ${dateShort(k.draftsUntil)} vorbei` : `bis ${dateShort(k.draftsUntil)}`) : undefined, warn: fristVorbei, knopf: 'Freigeben', href: '/admin/besetzungen?reiter=rechnungen' } : null,
    k?.dunnable ? { text: mehrzahl(k.dunnable, 'Rechnung kann gemahnt werden', 'Rechnungen können gemahnt werden'), hinweis: `${eur0(k.overdueCents)} überfällig`, knopf: 'Ansehen', href: '/admin/besetzungen?reiter=rechnungen' } : null,
    z?.reported.length ? { text: `${mehrzahl(z.reported.length, 'Kunde meldet', 'Kunden melden')} eine Zahlung`, knopf: 'Buchen', href: '/admin/besetzungen?reiter=zahlungen' } : null,
    z?.open.length ? { text: mehrzahl(z.open.length, 'Kontobewegung buchen', 'Kontobewegungen buchen'), hinweis: z.safeCount ? `${z.safeCount} sichere Vorschläge` : undefined, knopf: 'Öffnen', href: '/admin/besetzungen?reiter=zahlungen' } : null,
    f?.count ? { text: mehrzahl(f.count, 'Fall klären', 'Fälle klären'), knopf: 'Öffnen', href: '/admin/besetzungen?reiter=faelle' } : null,
    k?.run.items ? { text: `${k.run.runName}: ${mehrzahl(k.run.items, 'Posten', 'Posten')}`, hinweis: `bis ${dateShort(k.run.deadline)}`, knopf: 'Öffnen', href: '/admin/besetzungen?reiter=gutschriften' } : null,
  ].filter(Boolean) as DranZeile[];

  const satz = k
    ? `Offen ${eur0(k.openCents)}, überfällig ${eur0(k.overdueCents)}. ${dran.length ? `${dran.length} ${dran.length === 1 ? 'Sache wartet' : 'Sachen warten'} auf dich.` : 'Nichts wartet auf dich.'}`
    : 'Besetzungen, Rechnungen, Gutschriften und Konditionen an einem Ort.';

  const kacheln: BereichKachel[] = d && k ? [
    { titel: 'Fahrplan', href: '/admin/besetzungen?reiter=fahrplan', gross: String(d.rows.length), unter: d.rows.length === 1 ? 'Besetzung' : 'Besetzungen', zeilen: [{ name: 'nächster Schritt für dich', wert: String(naechste) }] },
    { titel: 'Rechnungen', href: '/admin/besetzungen?reiter=rechnungen', gross: String(d.invoices.length), unter: 'Rechnungen', zeilen: [{ name: 'zur Freigabe', wert: fristVorbei ? `${k.drafts} · Frist vorbei` : String(k.drafts), warn: fristVorbei }, { name: 'überfällig', wert: eur0(k.overdueCents), warn: k.overdueCents > 0 }] },
    { titel: 'Zahlungen', href: '/admin/besetzungen?reiter=zahlungen', gross: z ? String(z.open.length) : lade(zahlungen), unter: 'offene Kontobewegungen', zeilen: [{ name: 'sichere Vorschläge', wert: z ? String(z.safeCount) : lade(zahlungen) }, ...(z?.lastImport ? [{ name: 'letzter Auszug', wert: dateShort(z.lastImport.createdAt.slice(0, 10)) }] : [])] },
    { titel: 'Gutschriften', href: '/admin/besetzungen?reiter=gutschriften', gross: String(k.run.items), unter: `Posten im ${k.run.runName}`, zeilen: [{ name: 'bis', wert: dateShort(k.run.deadline) }, ...(k.run.blockedItems ? [{ name: 'gesperrt', wert: String(k.run.blockedItems) }] : [])] },
    { titel: 'Fälle', href: '/admin/besetzungen?reiter=faelle', gross: f ? String(f.count) : lade(faelle), unter: 'offen' },
    { titel: 'Export', href: '/admin/besetzungen?reiter=export', gross: 'Monate', unter: 'Buchungen, Belege und offene Posten' },
    { titel: 'Pakete & Konditionen', href: '/admin/pakete', gross: c ? String(c.rows.length) : lade(kond), unter: 'Fassungen', zeilen: [{ name: 'Stichtag Fassung 2', wert: c?.settings.activeFrom ? dateShort(c.settings.activeFrom) : '–' }, { name: 'Zustimmung', wert: c ? `${c.consents.count} von ${c.consents.total}` : lade(kond) }] },
  ] : [];

  return (
    <BereichUebersicht
      titel="Geld" satz={satz}
      aktion={<Button asChild><Link to="/admin/besetzungen?reiter=rechnungen">Rechnungen ansehen</Link></Button>}
      dran={dran}
      blick={[
        { wert: k ? eur0(k.openCents) : '–', text: 'offen' },
        { wert: k ? <span className={k.overdueCents > 0 ? 'text-destructive' : undefined}>{eur0(k.overdueCents)}</span> : '–', text: 'überfällig' },
        { wert: k ? String(k.drafts) : '–', text: 'zur Freigabe' },
        { wert: d ? String(d.rows.length) : '–', text: 'Besetzungen' },
      ]}
      kacheln={kacheln} laedt={q.isLoading} fehler={q.isError} nochmal={() => q.refetch()}
      fuss="Jede Kachel öffnet die bisherige Seite mit ihrem Reiter. Beträge rechnet weiter nur das System."
    >
      {d && d.blockers.length > 0 && (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Rechnungen, Stornos und Gutschriften sind gesperrt, bis das eingetragen ist: {d.blockers.join(', ')}.</p>
      )}
    </BereichUebersicht>
  );
}
