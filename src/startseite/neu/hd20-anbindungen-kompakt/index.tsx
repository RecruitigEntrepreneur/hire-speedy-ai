// Neue Sektion HD20 „Anbindungen, kompakt“ (03.12.2026, Marko: „um die Hälfte kürzer“, „zeigen, was verbunden ist“,
// Wireframe A): die sechs heute verbundenen Werkzeuge in einer Reihe, jede mit einer Leitung zu Matchunt; was in Arbeit
// ist, steht nur noch als leise Zeile darunter. HD10 bleibt unverändert. Stand je Anbindung wie in HD10 (dort die
// offenen Prüfpunkte). Logo-Felder und der laufende Punkt kommen aus hd10.css.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { useTx } from "@/startseite/website/uebersetzen";
import "../hd10-anbindungen/hd10.css";
import "./hd20.css";

// name = für Vorleser; zeig = sichtbare Zeile unter dem Logo
type Werk = { name: string; zeig: string; logo?: string; breit?: boolean; schrift?: boolean };
const VERBUNDEN: Werk[] = [
  { name: "Lebenslauf", zeig: "Lebenslauf hochladen" },
  { name: "LinkedIn", zeig: "Profiltext einfügen", logo: "linkedin", breit: true },
  // Logo: offizieller Schriftzug von hubspot.com (Kopfzeile der Startseite, 09.12.2026), unverändert
  { name: "HubSpot", zeig: "Kandidaten übernehmen", logo: "hubspot", breit: true },
  { name: "Outlook", zeig: "Outlook-Kalender", logo: "outlook" },
  // Google Kalender: von Marko am 03.12.2026 als verbunden gemeldet (in HD10 und live steht er noch als „In Arbeit“)
  { name: "Google", zeig: "Google Kalender", logo: "google-kalender" },
  { name: "Teams", zeig: "Microsoft Teams", logo: "teams" },
  { name: "DocuSign", zeig: "Vertrag", logo: "docusign", breit: true },
];
// wie in der Kunden-Sektion V1 „Verbindungen“: dazu Workday (System der Firma), DATEV und Lexware (Rechnung)
const IN_ARBEIT = ["XING", "Bullhorn", "Salesforce", "Google Meet", "Zoom", "Personio", "Workday", "DATEV", "Lexware"];
const Blatt = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6" /></svg>;

export default function AnbindungenKompakt() {
  const tx = useTx();
  const ref = useRef<HTMLElement>(null);
  const [lauf, setLauf] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const b = new IntersectionObserver(([e]) => setLauf(e.isIntersecting), { threshold: 0.15 });
    b.observe(el);
    return () => b.disconnect();
  }, []);
  return (
    <section ref={ref} className="hd10 hd20" data-lauf={lauf}>
      <div className="mu-wrap">
        <div className="hd20-kopf">
          <h2 className="mu-h2">{tx("Arbeitet mit dem, was du jeden Tag nutzt.")}</h2>
          <p className="mu-text mu-leise">{tx("Lebenslauf, Kalender, Gespräch und Vertrag sind verbunden. Weitere folgen.")}</p>
        </div>
        <div className="hd20-bild">
          <ul className="hd20-reihe">
            {VERBUNDEN.map((w, i) => (
              <li key={w.name} className="hd20-werk" style={{ "--i": i } as CSSProperties}>
                <div className="hd20-karte">
                  <span className="hd10-ik" data-breit={!!w.breit} data-schrift={!!w.schrift} aria-hidden="true">
                    {w.logo ? <img src={`/logos/werkzeuge/${w.logo}.svg`} alt="" /> : w.schrift ? <span>{w.name}</span> : <Blatt />}
                  </span>
                  <b><span className="hd10-nur-leser">{w.name}: </span>{tx(w.zeig)}</b>
                  <span className="hd10-stand">{tx("Verbunden")}</span>
                </div>
                <span className="hd10-leitung" aria-hidden="true"><i /></span>
              </li>
            ))}
          </ul>
          <div className="hd10-kern hd20-kern" aria-hidden="true"><MatchuntLogo size={32} /><b>Matchunt</b></div>
          <p className="hd20-folgt">{tx("In Arbeit")}: {IN_ARBEIT.join(", ")}</p>
        </div>
      </div>
    </section>
  );
}
