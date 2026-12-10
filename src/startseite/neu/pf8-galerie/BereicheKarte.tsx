// Karte „Bereiche“ in der Plattform-Galerie 60.8 (10.12.2026, Marko: „da wo das Mail-Pingpong steht, die Bereiche
// zeigen … wie bei Sektion 4 im Headhunter Dashboard“). Die acht Bereiche mit ihren Zeichen wie HD19 (Für Headhunter F,
// Sektion 4), Daten aus HD5. Der markierte Bereich wechselt ruhig, Drüberfahren wählt ihn; unten seine Beispiel-Stellen.
// Wortwahl: „suchen“, nicht „besetzen“ (wie HD5/H12: noch keine belegte Einstellung je Bereich). Beispiele, keine
// laufenden Suchen.
// 10.12.2026 (Marko: „wenn man auf eine Karte klickt, CTA direkt ins Onboarding“): jede Kachel führt auf den
// öffentlichen Aufnahme-Link (START_URL, wie alle Kunden-Knöpfe). Eigenes Markup statt <Karte>, weil deren Bild-Teil
// aria-hidden ist; Links dürfen darin nicht stehen. Tinten (HD19) bewusst nicht: das Zeichen trägt den Bereich schon.
import { useEffect, useState } from "react";
import { START_URL, useSichtbar } from "@/startseite/nachbau/basis";
import { kl } from "@/startseite/nachbau/rampTakt";
import { Zeichen, type ZeichenArt } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import { BEREICHE as HD5 } from "../hd5-bereiche/Bereiche";
import { useTx } from "@/startseite/website/uebersetzen";

const TAKT = 2600;

// Die acht aus HD5 plus Medizin und Recht (10.12.2026, Marko: „welche Bereiche fehlen noch?“ → „Medizin und Recht“).
// Nur hier ergänzt; HD5/HD19 bleiben bei acht (dort hängt an jedem Bereich auch eine Tinten-Geschichte).
type Bereich = { name: string; stellen: string[]; z: ZeichenArt };
const MEDIZIN: Bereich = { name: "Medizin und Pharma", stellen: ["Ärztliche Leitung", "Apothekenleitung", "PTA"], z: "kreuz" };
const RECHT: Bereich = { name: "Recht und Compliance", stellen: ["Leitung Recht", "Compliance Officer", "Datenschutz"], z: "waage" };
const nach = (name: string) => HD5.findIndex((b) => b.name === name) + 1;
const BEREICHE: Bereich[] = [
  ...HD5.slice(0, nach("IT")), MEDIZIN,
  ...HD5.slice(nach("IT"), nach("Personal")), RECHT,
  ...HD5.slice(nach("Personal")),
];

export function BereicheKarte() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const [wahl, setWahl] = useState(2); // Finanzen passt zur Beispiel-Stelle „Leitung Controlling“
  const [halt, setHalt] = useState(false);

  useEffect(() => {
    if (!da || halt) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setWahl((w) => (w + 1) % BEREICHE.length), TAKT);
    return () => window.clearInterval(t);
  }, [da, halt]);

  const b = BEREICHE[wahl];
  return (
    <article className="s602-k s602-klein" ref={ref} aria-labelledby="pf8-ber-titel">
      <h3 className="s602-kt" id="pf8-ber-titel">{tx("Für diese Bereiche suchen unsere Headhunter.")}</h3>
      <div className="s602-bild">
      <div className="s602-app pf8-ber" onMouseLeave={() => setHalt(false)}>
        <ul className="pf8-ber-raster">
          {BEREICHE.map((x, i) => (
            <li key={x.name}>
              <a
                href={START_URL}
                className={kl(i === wahl && "da")}
                aria-label={tx("Stelle in {bereich} beschreiben", { bereich: tx(x.name) })}
                onMouseEnter={() => { setWahl(i); setHalt(true); }}
                onFocus={() => { setWahl(i); setHalt(true); }}
                onBlur={() => setHalt(false)}
              >
                <Zeichen art={x.z} an={da} verzug={i * 90} className="pf8-ber-z" />
                <span>{tx(x.name)}</span>
                <svg className="pf8-ber-pfeil" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </a>
            </li>
          ))}
        </ul>
        <div className="pf8-ber-stellen">
          <p>{tx("Zum Beispiel in")} <b key={b.name}>{tx(b.name)}</b></p>
          <ul key={b.name} aria-hidden="true">{b.stellen.map((s) => <li key={s}>{tx(s)}</li>)}</ul>
        </div>
      </div>
      </div>
    </article>
  );
}
