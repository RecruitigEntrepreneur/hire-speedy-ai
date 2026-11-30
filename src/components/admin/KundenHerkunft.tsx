import { useKundenHerkunft } from '@/hooks/useHerkunft';
import { herkunftText, linkArt } from '@/lib/herkunft';

/**
 * Zwei Zeilen in den Kunden-Details (24.11.2026): woher der Kunde kam (erste Aufnahme)
 * und die Firmendaten, die er dort selbst angegeben hat.
 */
export function KundenHerkunft({ clientUserId, email }: { clientUserId: string; email?: string | null }) {
  const { data, isLoading } = useKundenHerkunft(clientUserId, email);
  const text = data ? herkunftText(data.herkunft, data.link) : null;
  const firma = data ? [data.entwurf.company_industry, data.entwurf.company_size && `${data.entwurf.company_size} Mitarbeitende`].filter(Boolean).join(' · ') : '';
  return (
    <>
      <div>
        <p className="text-sm text-muted-foreground">Gekommen über</p>
        <p className="font-medium">
          {isLoading ? '…' : text ?? (data?.link ? linkArt(data.link) : 'keine Angabe')}
        </p>
        {data?.link && <p className="text-xs text-muted-foreground">{data.link.label}</p>}
      </div>
      <div>
        <p className="text-sm text-muted-foreground">Firmendaten aus der Aufnahme</p>
        <p className="font-medium">{isLoading ? '…' : firma || '—'}</p>
      </div>
    </>
  );
}
