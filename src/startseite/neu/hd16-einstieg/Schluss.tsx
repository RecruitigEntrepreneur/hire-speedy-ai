// Schluss-Karte von HD16 (Fassung der Schluss-Karte aus Sektion 1): die eine Suche aus Sicht des Headhunters.
// Ein Zeiger drückt den Hauptknopf, der Stand springt weiter, bis die Kandidatin eingestellt ist und das Honorar
// fällig wird. Alle Werte sind Beispiele (90.000 € Jahresgehalt, 15 % = 13.500 €).
import { useEffect, useState } from "react";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { useTx } from "@/startseite/website/uebersetzen";

const SCHRITTE = [
  { stand: "Neu in deinem Bereich", knopf: "Suche übernehmen" },
  { stand: "Du suchst", knopf: "Kandidatin vorstellen" },
  { stand: "Vorgestellt", knopf: "Gespräch ansehen" },
  { stand: "Eingestellt", knopf: "Honorar fällig" },
];
const WEG = ["Suche", "Vorgestellt", "Gespräch", "Eingestellt"];
const ENDE = SCHRITTE.length - 1;

export function Schluss({ an, sofort }: { an: boolean; sofort: boolean }) {
  const tx = useTx();
  const [n, setN] = useState(0);
  const [druck, setDruck] = useState(false);
  const [zeiger, setZeiger] = useState(false);

  useEffect(() => {
    const uhren: ReturnType<typeof setTimeout>[] = [];
    const spaeter = (f: () => void, ms: number) => uhren.push(setTimeout(f, ms));
    if (!an) {
      spaeter(() => { setN(0); setZeiger(false); setDruck(false); }, 0);
    } else if (sofort) {
      spaeter(() => setN(ENDE), 0);
    } else {
      spaeter(() => setZeiger(true), 500);
      for (let i = 1; i <= ENDE; i++) {
        const t = 1500 + (i - 1) * 1500;
        spaeter(() => setDruck(true), t - 170);
        spaeter(() => { setDruck(false); setN(i); }, t);
      }
      spaeter(() => setZeiger(false), 1500 + (ENDE - 1) * 1500 + 350);
    }
    return () => uhren.forEach(clearTimeout);
  }, [an, sofort]);

  const fertig = n === ENDE;
  return (
    <div className="hd16-sch" data-fertig={fertig}>
      <div className="hd16-sch-kopf">
        <div className="hd16-eine-kreis" aria-hidden="true"><MatchuntLogo size={28} /></div>
        <div className="hd16-sch-wer">
          <b>{tx("Leitung Konstruktion")}</b>
          <span className="mu-leise">{tx("Maschinenbau · Region Stuttgart")}</span>
        </div>
        <span key={n} className="hd16-sch-stand">{tx(SCHRITTE[n].stand)}</span>
      </div>

      <dl className="hd16-sch-fakten">
        <div><dt>{tx("Jahresgehalt")}</dt><dd>{tx("90.000 €")}</dd></div>
        <div><dt>{tx("Dein Honorar")}</dt><dd>{tx("13.500 €")}</dd></div>
        <div><dt>{tx("Kundenschutz")}</dt><dd>{tx("12 Monate")}</dd></div>
      </dl>

      <ul className="hd16-eine-daten">
        <li>{tx("Briefing")}</li>
        <li>{tx("Anzeige")}</li>
        <li>{tx("Leitfaden")}</li>
      </ul>

      <p className="hd16-sch-von">
        <i aria-hidden="true">{tx("Du")}</i>
        <span className="mu-leise">{tx("Vorgestellt von dir, nach einem Gespräch")}</span>
      </p>

      <div className="hd16-sch-tat">
        <span className="hd16-sch-knopf" data-druck={druck} data-ruhe={fertig}>
          <span key={n}>{tx(SCHRITTE[n].knopf)}</span>
        </span>
        <span className="hd16-sch-zeiger" data-da={zeiger} data-druck={druck} aria-hidden="true" />
      </div>

      <ol className="hd16-sch-weg" aria-label={tx("Stand deiner Suche")}>
        {WEG.map((w, i) => (
          <li key={w} data-an={i <= n}>{tx(w)}</li>
        ))}
      </ol>

      <p className="hd16-sch-fuss" data-da={fertig}>{tx("Beispiel: 15 % von 90.000 € Jahresgehalt. Die Rechnung schreibt Matchunt.")}</p>
    </div>
  );
}
