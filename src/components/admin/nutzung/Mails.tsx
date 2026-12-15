import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Kasten, Kennzahl, Laden, Leer } from './teile';

/**
 * Nutzung & Verhalten › Mails (Etappe G, 01.12.2026): Wirkung unserer Mails je Mailart.
 * Grundlage: email_events; Zustellung, Öffnen und Klicks meldet Resend per Webhook.
 * Dazu die Anteile der App-Einwilligung (Plattform-Messung, Mail-Wirkung).
 */
type Zeile = { art: string; gesendet: number; geoeffnet: number; geklickt: number; fehler: number; stunden_bis_offen: number | null };

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

const NAMEN: Record<string, string> = {
  intake_resume: 'Aufnahme fortsetzen', abbrecher_zurueckholen: 'Abbrecher zurückholen', website_chat_antwort: 'Antwort im Website-Chat',
  nutzung_wochenbericht: 'Wochenbericht', nutzung_alarm: 'Alarm', offer_candidate_reminder: 'Angebot · Erinnerung an Kandidat',
};
const prozent = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '–');

export function MailsReiter({ tage }: { tage: number }) {
  const mails = useQuery({
    queryKey: ['nutzung', 'mails', tage],
    queryFn: async () => { const { data, error } = await rpc('admin_mail_wirkung', { p_tage: tage }); if (error) throw new Error(error.message); return (data ?? []) as Zeile[]; },
  });
  const app = useQuery({
    queryKey: ['nutzung', 'app-einwilligungen'],
    queryFn: async () => (await rpc('admin_app_einwilligungen')).data as { gefragt: number; statistik: number; verbessern: number; mails: number } | null,
  });
  if (mails.isLoading) return <Laden />;
  if (mails.error) return <Leer>Die Auswertung ist noch nicht eingerichtet (Migration ausstehend).</Leer>;
  const z = mails.data ?? [];
  const summe = z.reduce((s, x) => ({ g: s.g + x.gesendet, o: s.o + x.geoeffnet, k: s.k + x.geklickt }), { g: 0, o: 0, k: 0 });
  const a = app.data;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl name="Mails gesendet" wert={summe.g} />
        <Kennzahl name="geöffnet" wert={prozent(summe.o, summe.g)} hinweis="soweit gemessen" />
        <Kennzahl name="Link geklickt" wert={prozent(summe.k, summe.g)} />
        <Kennzahl name="App-Einwilligung" wert={a ? `${a.statistik} / ${a.gefragt}` : '–'} hinweis={a ? `${a.verbessern} Aufzeichnungen · ${a.mails} Mail-Wirkung` : undefined} />
      </div>
      <Kasten titel="Je Mailart">
        {z.length === 0 ? <Leer>Keine Mails im Zeitraum.</Leer> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 pr-2 font-normal">Mailart</th><th className="py-1 pr-2 font-normal">gesendet</th><th className="py-1 pr-2 font-normal">geöffnet</th>
                <th className="py-1 pr-2 font-normal">geklickt</th><th className="py-1 pr-2 font-normal">nicht zugestellt</th><th className="py-1 font-normal">Ø bis geöffnet</th>
              </tr></thead>
              <tbody>
                {z.map((x) => (
                  <tr key={x.art} className="border-t">
                    <td className="py-1.5 pr-2">{NAMEN[x.art] ?? x.art.replace(/_/g, ' ')}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{x.gesendet}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{prozent(x.geoeffnet, x.gesendet)}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{prozent(x.geklickt, x.gesendet)}</td>
                    <td className="py-1.5 pr-2 tabular-nums">{x.fehler || '–'}</td>
                    <td className="py-1.5 tabular-nums">{x.stunden_bis_offen != null ? `${x.stunden_bis_offen.toLocaleString('de-DE')} Std.` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Öffnen und Klicks meldet Resend, soweit Öffnungs- und Klickmessung dort an ist; viele Mailprogramme blockieren das Zählbild, „geöffnet“ ist deshalb eher zu niedrig. Nur Summen je Mailart.</p>
      </Kasten>
    </div>
  );
}
