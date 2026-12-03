// Neue Sektion HD5 „Such dort, wo du dich auskennst.“ (Für Headhunter, 02.12.2026): Fassung von Q3 „Tiefen-Galerie“
// mit Inhalten für Headhunter. Aufbau, Maße und Bewegung wie Q3: die acht Bereiche stehen schräg im Raum, die Karte
// in der Mitte liegt flach und zeigt drei Beispiel-Stellen. Weiter mit Pfeilen, Wischen, Ziehen, Tastatur oder Klick
// auf eine Karte; solange niemand eingreift, dreht sie sich ruhig weiter. Klassen mit eigenem Präfix hd5-.
// Prüfpunkte:
// - Beispiel-Stellen je Bereich wie in Q3 übernommen; mit dem Team abgleichen, ob sie zu den Suchen passen, die
//   Headhunter bei Matchunt übernehmen können. Es sind Beispiele für Stellen, keine laufenden Suchen.
// - Link „Als Headhunter bewerben“ führt auf BEWERBEN_URL (Recruiter-Onboarding).
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { BEWERBEN_URL, useSichtbar } from "@/startseite/nachbau/basis";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd5.css";

const BEREICHE: { name: string; ton: number; stellen: string[] }[] = [
  { name: "Technik und Produktion", ton: 100, stellen: ["Leitung Konstruktion", "Leitung Produktion", "Projektingenieur"] },
  { name: "Vertrieb", ton: 75, stellen: ["Vertriebsleitung", "Key-Account-Management", "Vertrieb Außendienst"] },
  { name: "Finanzen", ton: 55, stellen: ["Leitung Finanzen", "Leitung Controlling", "Bilanzbuchhaltung"] },
  { name: "IT", ton: 85, stellen: ["IT-Leitung", "Softwareentwicklung", "IT-Sicherheit"] },
  { name: "Einkauf und Logistik", ton: 65, stellen: ["Leitung Einkauf", "Strategischer Einkauf", "Leitung Logistik"] },
  { name: "Personal", ton: 45, stellen: ["Leitung Personal", "HR Business Partner", "Personalreferent"] },
  { name: "Marketing", ton: 70, stellen: ["Leitung Marketing", "Produktmanagement", "Kommunikation"] },
  { name: "Geschäftsführung", ton: 92, stellen: ["Kaufmännische Leitung", "Technische Leitung", "Leitung Standort"] },
];
const TAKT_MS = 3800;

export function Bereiche() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLDivElement>(0.4);
  const [an, setAn] = useState(0);
  const [fest, setFest] = useState(false);
  const zug = useRef<number | null>(null);
  const gezogen = useRef(false);
  const n = BEREICHE.length;
  const geh = (i: number) => { setFest(true); setAn(((i % n) + n) % n); };

  useEffect(() => {
    if (!da || fest || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAn((a) => (a + 1) % n), TAKT_MS);
    return () => clearInterval(t);
  }, [da, fest, n]);

  const taste = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); geh(an + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); geh(an - 1); }
  };

  return (
    <section className="hd5">
      <div className="mu-wrap hd5-kopf">
        <h2 className="mu-h2">{tx("Such dort, wo du dich auskennst.")}</h2>
        <p className="mu-text mu-leise">{tx("Fach- und Führungsstellen in acht Bereichen.")}</p>
      </div>
      <div
        ref={ref}
        className="hd5-raum"
        role="group"
        aria-roledescription={tx("Galerie")}
        aria-label={tx("Bereiche")}
        tabIndex={0}
        onKeyDown={taste}
        onPointerDown={(e) => { zug.current = e.clientX; }}
        onPointerUp={(e) => { if (zug.current === null) return; const dx = e.clientX - zug.current; zug.current = null; if (Math.abs(dx) > 40) { gezogen.current = true; geh(an + (dx < 0 ? 1 : -1)); } }}
        onPointerCancel={() => { zug.current = null; }}
      >
        {BEREICHE.map((b, i) => {
          // kürzester Weg im Kreis, damit die Galerie endlos wirkt
          let d = i - an;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          return (
            <button
              key={b.name}
              type="button"
              className="hd5-karte"
              data-mitte={d === 0}
              aria-current={d === 0}
              tabIndex={-1}
              onClick={() => { if (gezogen.current) { gezogen.current = false; return; } geh(i); }}
              style={{ "--d": d, "--a": Math.abs(d), "--ton": `${b.ton}%` } as CSSProperties}
            >
              <i className="hd5-farbe" aria-hidden="true" />
              <b>{tx(b.name)}</b>
              <ul className="hd5-stellen">{b.stellen.map((s) => <li key={s}>{tx(s)}</li>)}</ul>
            </button>
          );
        })}
      </div>
      <div className="mu-wrap hd5-fuss">
        <div className="hd5-steuer">
          <button type="button" aria-label={tx("Vorheriger Bereich")} onClick={() => geh(an - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <span aria-live="polite">{tx("{a} von {n}", { a: an + 1, n })}</span>
          <button type="button" aria-label={tx("Nächster Bereich")} onClick={() => geh(an + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        </div>
        <span className="mu-klein">{tx("Beispiele für Stellen, keine laufenden Suchen.")}</span>
        <a className="mu-link" href={BEWERBEN_URL}>{tx("Als Headhunter bewerben")}</a>
      </div>
    </section>
  );
}
