import { HeuteZeile } from '../../components/Bento';
import { usePartnerStuecke, vorname } from './daten';

const heute = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

// W21 · Zeile in „Heute“ (W26): ein Stück des Lernpartners wartet auf Feedback; heute gegeben bleibt abgehakt stehen.
export default function LernpartnerHeute() {
  const { data } = usePartnerStuecke();
  if (!data?.partner) return null;
  const v = vorname(data.partner.name);
  if (data.stuecke.some((s) => s.offen)) return <HeuteZeile text={`Feedback für ${v}`} to="/feedback" />;
  if (data.stuecke.some((s) => s.mein && heute(s.mein.created_at))) return <HeuteZeile text={`Feedback für ${v} gegeben`} erledigt />;
  return null;
}
