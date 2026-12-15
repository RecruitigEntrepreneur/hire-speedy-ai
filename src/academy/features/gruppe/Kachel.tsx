import { Users } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Kachel } from '../../components/Bento';
import { useMeineGruppe, wochentag } from '../../lib/gruppe';
import { WOCHEN, fragenGesehen, isoTag, kurzName, kurzTag, leuteText, naechsteRunde, tagMonat, trainerinVon, uhr, useRaum, vorname } from './daten';

// W7 · Kachel in der Übersicht (W26): nächste Live-Runde, Thema mit der Trainerin, Lernpartner und neue Fragen.
// Vor dem Start: Startdatum und Rhythmus der Live-Runde. Ohne Gruppe: nichts.
export default function GruppeKachel() {
  const { user } = useAuth();
  const { data: mg } = useMeineGruppe();
  const { data: raum } = useRaum();
  if (!mg || !raum) return null;

  const g = mg.gruppe;
  const zeilen: string[] = [];
  let titel: string;

  if (raum.woche === null || raum.woche === 0) {
    titel = g.starts_on ? `Start am ${tagMonat(`${g.starts_on}T12:00:00Z`)}` : 'Start am [Datum]';
    const regel = g.live_weekday && g.live_time ? `Live-Runde ${wochentag(g.live_weekday).toLowerCase()}s ${g.live_time.slice(0, 5)}` : null;
    zeilen.push([regel, leuteText(mg.zusagen)].filter(Boolean).join(' · '));
  } else {
    const r = naechsteRunde(raum.runden, new Date());
    const trainerin = trainerinVon(mg.mitglieder);
    if (r) {
      titel = `Live-Runde ${r.nr} · ${isoTag(r.starts_at) === isoTag(new Date()) ? 'heute' : kurzTag(r.starts_at)} ${uhr(r.starts_at)}`;
      zeilen.push(trainerin && trainerin.user_id !== user?.id ? `${r.titel} · mit ${vorname(trainerin.name)}` : r.titel);
    } else {
      titel = g.status === 'beendet' || raum.woche > WOCHEN ? `Alle ${WOCHEN} Wochen vorbei` : 'Die nächsten Termine folgen';
    }
    // „neu“ wie im Kanal Fragen auf der Gruppenseite: nur in diesem Browser gemerkt
    const gesehen = fragenGesehen(raum.gruppe_id);
    const neu = raum.posts.filter((p) => p.kanal === 'frage' && p.autor_id !== user?.id && Date.parse(p.created_at) > gesehen).length;
    const unten = [
      mg.partner ? `${kurzName(mg.partner.name)} ist dein Lernpartner` : null,
      neu > 0 ? `${neu} ${neu === 1 ? 'neue Frage' : 'neue Fragen'}` : null,
    ].filter(Boolean);
    if (unten.length) zeilen.push(unten.join(' · '));
  }

  return (
    <Kachel icon={Users} bereich={g.name} titel={titel} aktion="Zur Gruppe" to="/gruppe">
      {zeilen.map((z) => <p key={z} className="bn-meta">{z}</p>)}
    </Kachel>
  );
}
