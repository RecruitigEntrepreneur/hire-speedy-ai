// Neue Sektion HD10 „Anbindungen für Headhunter“ (Für Headhunter, 02.12.2026): Fassung von V1 „Verbindungen“
// (neu/v1-verbindungen) mit Inhalten für Headhunter. Aussehen, Maße und Bewegung wie V1: Matchunt als Knoten in der
// Mitte, darüber und darunter je eine Schiene mit drei Gruppen; zu jeder Gruppe mit einem verbundenen Werkzeug läuft ein
// Punkt die Leitung entlang, was „in Arbeit“ ist, steht gestrichelt und ist so beschriftet. Kein Wort „Partner“.
// Gruppen in der Reihenfolge einer Suche: oben Kandidaten anlegen, Kandidaten übernehmen, Termin – in der Mitte
// Matchunt – unten Gespräch, Vertrag, Bewerbermanagement der Firma.
// Logos unverändert aus public/logos/werkzeuge (wie V1). Ohne Logo-Datei: Lebenslauf mit dem Blatt-Zeichen aus V1,
// HubSpot, Bullhorn und Salesforce als Namens-Kachel (Name als Schriftzug, kein Logo nachgebaut, nichts geladen).
// LinkedIn: kein Anschluss an LinkedIn selbst – du fügst den Profiltext ein, Matchunt liest ihn aus; so steht es da.
// Offene Prüfpunkte:
// - Stand je Anbindung mit dem Produkt prüfen (P8). Hier verbunden: Lebenslauf hochladen, LinkedIn-Profiltext,
//   HubSpot (Kandidaten übernehmen), Outlook-Kalender, Microsoft Teams, DocuSign. In Arbeit: XING, Bullhorn,
//   Salesforce, Google Kalender, Google Meet, Zoom, Personio.
// - Markenregeln der Anbieter vor Livegang prüfen (Logos in Originalfarben, LinkedIn- und XING-Schriftzug, Namens-Kacheln).
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd10.css";

// breit = Schriftzug (Wortmarke), dort steht der Name nicht noch einmal daneben, außer `zeig` (LinkedIn-Profiltext).
// schrift = keine Logo-Datei vorhanden: Name als Schriftzug in der Kachel. Ohne logo und ohne schrift: Blatt-Zeichen.
type Werk = { name: string; logo?: string; breit?: boolean; schrift?: boolean; zeig?: string; fertig: boolean };
type Gruppe = { titel: string; satz: string; werke: Werk[] };
const OBEN: Gruppe[] = [
  { titel: "Kandidaten anlegen", satz: "Aus Lebenslauf und Profiltext wird die Kandidatenakte.", werke: [
    { name: "Lebenslauf hochladen", fertig: true },
    { name: "LinkedIn-Profiltext", logo: "linkedin", breit: true, zeig: "Profiltext einfügen", fertig: true },
    { name: "XING", logo: "xing", breit: true, fertig: false },
  ] },
  { titel: "Kandidaten übernehmen", satz: "Deine Kandidaten aus deinem bisherigen System holen.", werke: [
    { name: "HubSpot", schrift: true, fertig: true },
    { name: "Bullhorn", schrift: true, fertig: false },
    { name: "Salesforce", schrift: true, fertig: false },
  ] },
  { titel: "Termin", satz: "Die Terminseite zeigt nur deine freien Zeiten.", werke: [
    { name: "Outlook-Kalender", logo: "outlook", fertig: true },
    { name: "Google Kalender", logo: "google-kalender", fertig: false },
  ] },
];
const UNTEN: Gruppe[] = [
  { titel: "Gespräch", satz: "Der Link zum Gespräch entsteht beim Termin.", werke: [
    { name: "Microsoft Teams", logo: "teams", fertig: true },
    { name: "Google Meet", logo: "google-meet", fertig: false },
    { name: "Zoom", logo: "zoom", breit: true, fertig: false },
  ] },
  { titel: "Vertrag", satz: "Den Vertrag schließt du am Bildschirm.", werke: [
    { name: "DocuSign", logo: "docusign", breit: true, fertig: true },
  ] },
  { titel: "Bewerbermanagement der Firma", satz: "Deine Vorschläge direkt im System der Firma.", werke: [
    { name: "Personio", logo: "personio", breit: true, fertig: false },
  ] },
];
const Blatt = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6" /></svg>;

function Schiene({ gruppen, oben, ab }: { gruppen: Gruppe[]; oben?: boolean; ab: number }) {
  const tx = useTx();
  return (
    <ul className="hd10-schiene" data-oben={oben || undefined}>
      {gruppen.map((g, i) => {
        const fertig = g.werke.some((w) => w.fertig);
        return (
          <li key={g.titel} className="hd10-werk" data-fertig={fertig} style={{ "--i": ab + i } as CSSProperties}>
            <span className="hd10-leitung" aria-hidden="true">{fertig && <i />}</span>
            <div className="hd10-kachel">
              <h3>{tx(g.titel)}</h3>
              <p>{tx(g.satz)}</p>
              <ul className="hd10-liste">
                {g.werke.map((w) => {
                  const versteckt = (w.breit || w.schrift) && !w.zeig;
                  return (
                    <li key={w.name} className="hd10-zeile" data-fertig={w.fertig}>
                      <span className="hd10-ik" data-breit={!!w.breit} data-schrift={!!w.schrift} aria-hidden="true">
                        {w.logo ? <img src={`/logos/werkzeuge/${w.logo}.svg`} alt="" /> : w.schrift ? <span>{w.name}</span> : <Blatt />}
                      </span>
                      <b className={versteckt ? "hd10-nur-leser" : undefined}>{w.zeig ? <><span className="hd10-nur-leser">LinkedIn: </span>{tx(w.zeig)}</> : tx(w.name)}</b>
                      <span className="hd10-stand">{w.fertig ? tx("Verbunden") : tx("In Arbeit")}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Anbindungen() {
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
    <section ref={ref} className="hd10" data-lauf={lauf}>
      <div className="mu-wrap">
        <div className="hd10-kopf">
          <h2 className="mu-h2">{tx("Arbeitet mit dem, was du jeden Tag nutzt.")}</h2>
          <p className="mu-text mu-leise">{tx("Lebenslauf, Kalender, Gespräch und Vertrag sind verbunden. Weitere folgen.")}</p>
        </div>
        <div className="hd10-bild">
          <Schiene gruppen={OBEN} oben ab={0} />
          <div className="hd10-kern" aria-hidden="true"><MatchuntLogo size={40} /><b>Matchunt</b></div>
          <Schiene gruppen={UNTEN} ab={3} />
        </div>
      </div>
    </section>
  );
}
