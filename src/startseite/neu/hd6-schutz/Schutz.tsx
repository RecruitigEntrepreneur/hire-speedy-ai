// Neue Sektion HD6 „Dein Kandidat bleibt deiner“ (Für Headhunter, 02.12.2026): Fassung von Sektion 39 „Notizen“
// (src/matchunt/s39-notizen) mit Inhalten für Headhunter. Aufbau, Abstände und Ablauf sind unverändert (Markierungen
// ploppen nacheinander auf, Zettel kommen, füllen sich und haken ab; läuft einmal, sobald die Bühne im Bild ist);
// Stile in hd6.css mit Vorsatz hd6-. Links die Vorstellung, wie die Firma sie sieht: „Kandidatin 1, für: Leitung
// Konstruktion“, der Name verdeckt („Name nach Freigabe“), Eckdaten und Einschätzung als Balken, unten „Vorgestellt
// von: Du · Silber Partner“. Die vier Zettel sind hier keine Gesprächsnotizen, sondern die vier Regeln, die den
// Headhunter schützen (Eignung zuerst, Freigabe durch die Kandidatin, Kundenschutz 12 Monate, wer zuerst einreicht,
// behält). Rechts „Dein Kandidat bleibt deiner.“ und der Satz dazu.
// Offene Prüfpunkte:
// - Neu im Blatt ist die Zeile mit dem verdeckten Namen; dafür hat das Blatt eine Balkenzeile weniger als in 39
//   (fünf statt sechs), damit es etwa so hoch bleibt wie der Zettelstapel.
// - Der vierte Zettel ist geteilt in „Wer zuerst“ / „einreicht, behält“, weil die kleine Zeile am Handy nicht
//   umbricht (wie in 39) und „Wer zuerst einreicht,“ bei 375 px nicht hineinpasst.
import { useEffect, useRef, useState } from "react";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd6.css";

// Balken je Zeile in Prozent; „m“ = Nummer der Markierung, die an diesem Balken aufploppt (Zeilen aus 39, eine weniger).
const ZEILEN: { b: number; m?: number }[][] = [
  [{ b: 34 }, { b: 22, m: 0 }, { b: 28 }],
  [{ b: 48 }, { b: 30 }],
  [{ b: 20, m: 1 }, { b: 40 }, { b: 18 }],
  [{ b: 26 }, { b: 30 }, { b: 22, m: 2 }],
  [{ b: 18, m: 3 }, { b: 44 }],
];
// Die vier Zettel: Satzanfang klein, Satzende groß
const ZETTEL: [string, string | null][] = [
  ["Die Firma sieht", "erst die Eignung"],
  ["Den Namen", "gibt sie selbst frei"],
  // 03.12.2026, Marko: „Matchunt spricht gar nicht die Kandidaten des Headhunters an, nie – er kann das wie sein
  // eigenes CRM nutzen.“ Vorher stand hier „Kundenschutz · 12 Monate“.
  ["Matchunt", "spricht sie nie an"],
  ["Wer zuerst", "einreicht, behält"],
];
const reihe = (i: number) => ({ ["--i" as string]: i });

export function Schutz() {
  const tx = useTx();
  const ref = useRef<HTMLElement>(null);
  const [an, setAn] = useState(false);

  useEffect(() => {
    const el = ref.current?.querySelector(".hd6-buehne");
    if (!el) return;
    const b = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setAn(true); b.disconnect(); } }, { threshold: 0.4 });
    b.observe(el);
    return () => b.disconnect();
  }, []);

  return (
    <section className="hd6" ref={ref} data-hd6-an={an}>
      <div className="mu-wrap hd6-raster">
        <div className="hd6-buehne">
          <div className="hd6-blatt" aria-hidden="true">
            <div className="hd6-kopf">
              <div className="hd6-kreis">{tx("K1")}</div>
              <div className="hd6-wer"><b>{tx("Kandidatin {n}", { n: 1 })}</b><span className="mu-leise">{tx("für: {stelle}", { stelle: tx("Leitung Konstruktion") })}</span></div>
            </div>
            <p className="hd6-name"><span className="mu-name-verdeckt" /><span className="mu-leise">{tx("Name nach Freigabe")}</span></p>
            <p className="hd6-marke">{tx("Eckdaten und Einschätzung")}</p>
            <div className="hd6-zeilen">
              {ZEILEN.map((z, i) => (
                <div key={i} className="hd6-zeile">
                  {z.map((s, j) => (
                    <span key={j} style={{ width: `${s.b}%` }}>
                      {s.m !== undefined && <b className="hd6-punkt" style={reihe(s.m)} />}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <p className="hd6-von"><i>{tx("Du")}</i><span className="mu-leise">{tx("Vorgestellt von: Du · Silber Partner")}</span></p>
          </div>

          <ul className="hd6-zettel" aria-label={tx("Was dich schützt")}>
            {ZETTEL.map(([feld, wert], i) => (
              <li key={feld} style={reihe(i)}>
                <span className="hd6-feld">{tx(feld)}</span>
                {wert ? <span className="hd6-wert">{tx(wert)}</span> : <span className="hd6-grau" aria-hidden="true"><i /><i /></span>}
                <svg className="hd6-haken" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><circle cx="14" cy="14" r="13" /><path d="M8.5 14.5 L12.5 18.5 L20 10.5" pathLength={1} /></svg>
              </li>
            ))}
          </ul>
        </div>

        <div className="hd6-text">
          <h2 className="mu-h2">{tx("Dein Kandidat bleibt deiner.")}</h2>
          <p className="mu-text">{tx("Die Firma sieht erst die Eignung. Den Namen gibt deine Kandidatin selbst frei. Matchunt spricht deine Kandidaten nie an: Du nutzt es wie dein eigenes CRM.")}</p>
        </div>
      </div>
    </section>
  );
}
