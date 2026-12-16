import { Link } from 'react-router-dom';
import { Check, ClipboardList } from 'lucide-react';
import { HeldKachel, KachelGeruest } from '../../components/Bento';
import { SCHRITTE, angabenFertig, aufgabenFertig, naechsterSchritt, useBewerbung } from '../eignung/daten';
import { neuAb, tagMonatJahr, terminKurz, terminLang, useMeinPlatz } from './daten';

// Große Kachel der Übersicht (W26) während der Bewerbung (W12, W13): nur solange es eine Bewerbung gibt,
// die noch nicht angenommen ist. Entwurf → der echte nächste Schritt; eingereicht → das Gespräch;
// zugesagt → der Platz; noch nicht → ab wann es wieder geht. Keine Schein-Knappheit.
// Rechts die drei Schritte der Bewerbung im Stil des Wegs durchs Modul (bei „noch nicht“ ohne, damit es ruhig bleibt).

type Art = 'fertig' | 'jetzt' | undefined;

/** „9. Januar“ aus einem DATE der Datenbank, sonst der sichtbare Platzhalter */
const startTag = (d: string | null | undefined) => {
  if (!d) return '[Datum]';
  const [j, m, t] = d.split('-').map(Number);
  return new Date(j, m - 1, t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
};

function Schritt({ text, art, leise, to }: { text: string; art: Art; leise?: string; to?: string }) {
  const inhalt = (
    <>
      <span className="bn-punkt" data-art={art} aria-hidden="true">{art === 'fertig' && <Check strokeWidth={3} />}</span>
      <span className="bn-weg-text">{text}</span>
      {leise && <span className="bn-leise">{leise}</span>}
      {art === 'fertig' && <span className="sr-only">(erledigt)</span>}
    </>
  );
  return <li>{to ? <Link to={to} className="bn-vorne">{inhalt}</Link> : <span>{inhalt}</span>}</li>;
}

function Schritte({ arten, leise, links, extra }: { arten: Art[]; leise?: (string | undefined)[]; links?: boolean; extra?: { text: string; art: Art } }) {
  const erledigt = arten.filter((a) => a === 'fertig').length;
  return (
    <>
      <p className="bn-bereich">Dein Weg zum Platz</p>
      <ol className="bn-weg">
        {SCHRITTE.map((text, i) => (
          <Schritt key={text} text={`${i + 1} ${text}`} art={arten[i]} leise={leise?.[i]} to={links ? `/bewerbung?schritt=${i + 1}` : undefined} />
        ))}
        {extra && <Schritt text={extra.text} art={extra.art} />}
      </ol>
      <p className="bn-meta bn-unten">{erledigt} von 3 Schritten erledigt</p>
    </>
  );
}

export default function Held() {
  const { data, isLoading } = useMeinPlatz();
  const entwurf = data?.bewerbung.status === 'entwurf';
  const { data: bewerbung, isLoading: bewerbungLaedt } = useBewerbung(entwurf);

  if (isLoading || (entwurf && bewerbungLaedt)) return <KachelGeruest gross />;
  if (!data || data.bewerbung.angenommen_at) return null;
  const s = data.bewerbung.status;

  if (s === 'entwurf') {
    const n = bewerbung ? naechsterSchritt(bewerbung.angaben, bewerbung.aufgaben) : 1;
    const fertig = bewerbung ? [angabenFertig(bewerbung.angaben), aufgabenFertig(bewerbung.aufgaben), false] : [false, false, false];
    return (
      <HeldKachel
        icon={ClipboardList}
        bereich="Deine Bewerbung"
        titel={`Schritt ${n} von 3 · ${SCHRITTE[n - 1]}`}
        text="Entwurf gespeichert"
        knopf={{ text: 'Weiter', to: `/bewerbung?schritt=${n}` }}
        rechts={<Schritte arten={fertig.map((f, i) => (f ? 'fertig' : i + 1 === n ? 'jetzt' : undefined))} leise={[undefined, undefined, '15 Min']} links />}
      />
    );
  }

  if (s === 'eingereicht' || s === 'gespraech_gebucht') {
    const t = data.termin;
    const jetzt = Date.now();
    const beginn = t ? new Date(t.starts_at).getTime() : 0;
    const vorbei = !!t && beginn + t.dauer_min * 60_000 < jetzt;
    // In den nächsten sechs Tagen reicht der Wochentag, sonst mit Datum.
    const wann = t ? (beginn > jetzt && beginn - jetzt < 6 * 86_400_000 ? terminKurz(t.starts_at) : terminLang(t.starts_at)) : '';
    return (
      <HeldKachel
        icon={ClipboardList}
        bereich="Deine Bewerbung"
        titel={!t ? 'Deine Bewerbung ist da' : vorbei ? `Dein Gespräch war am ${wann}` : `Dein Gespräch am ${wann}`}
        text={!t ? 'Gespräch: Termin folgt. Danach entscheidet ein Mensch.' : vorbei ? 'Jetzt entscheidet ein Mensch und sagt dir Bescheid.' : 'Danach entscheidet ein Mensch und sagt dir Bescheid.'}
        knopf={{ text: 'Bewerbung ansehen', to: '/platz' }}
        rechts={
          <Schritte
            arten={['fertig', 'fertig', vorbei ? 'fertig' : 'jetzt']}
            leise={[undefined, undefined, t && !vorbei ? terminKurz(t.starts_at) : undefined]}
            extra={{ text: 'Entscheidung', art: vorbei ? 'jetzt' : undefined }}
          />
        }
      />
    );
  }

  if (s === 'zugesagt') {
    // Zusage ohne Gruppe (16.12.2026): Es gibt keinen Platz zum Annehmen; das Band oben führt zum Bezahlen.
    if (!data.gruppe) return null;
    return (
      <HeldKachel
        icon={ClipboardList}
        bereich="Deine Bewerbung"
        titel={`Du hast einen Platz in ${data.gruppe?.name ?? '[Gruppe]'}`}
        text={`Start am ${startTag(data.gruppe?.starts_on)}. Annehmen kannst du hier.`}
        knopf={{ text: 'Platz ansehen', to: '/platz' }}
        rechts={<Schritte arten={['fertig', 'fertig', 'fertig']} extra={{ text: 'Platz annehmen', art: 'jetzt' }} />}
      />
    );
  }

  // noch_nicht
  const ab = data.bewerbung.entschieden_at;
  return (
    <HeldKachel
      icon={ClipboardList}
      bereich="Deine Bewerbung"
      titel="Noch nicht"
      text={ab ? `Neu bewerben ab ${tagMonatJahr(neuAb(ab))}` : 'Neu bewerben in drei Monaten'}
      knopf={{ text: 'Begründung lesen', to: '/platz' }}
    />
  );
}
