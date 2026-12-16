import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { FirmenPruefen } from '@/components/admin/companies/FirmenPruefen';

/**
 * Admin › Kunden › Firmen prüfen (10.12.2026, neu 13.12.2026): Zahlen als Filter, Suche,
 * Test-Konten ausblenden oder gesammelt ablehnen, Tabelle mit Prüfergebnis und der Prüfdialog.
 * Das Control Center zeigt davon nur die Kurzfassung (<FirmenPruefen kompakt />).
 */
export default function AdminFirmenPruefen() {
  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <FirmenPruefen />
      </div>
    </DashboardLayout>
  );
}
