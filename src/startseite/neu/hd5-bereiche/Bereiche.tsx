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
import { useSeitenSprache } from "@/startseite/website/kontext";
import { TeMarke } from "@/startseite/nachbau3/te/Marke";
import type { Art } from "@/startseite/nachbau3/te/tinte";
import { Zeichen, type ZeichenArt } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import "./hd5.css";

// z = Zeichen, tinte = Tinten-Geschichte des Bereichs (nur in der Fassung mit Zeichen, HD19)
// exportiert für die Bereiche-Karte der Plattform-Galerie (pf8, 10.12.2026)
export const BEREICHE: { name: string; ton: number; stellen: string[]; z: ZeichenArt; tinte: Art }[] = [
  { name: "Technik und Produktion", ton: 100, stellen: ["Leitung Konstruktion", "Leitung Produktion", "Projektingenieur"], z: "zahnrad", tinte: "technik" },
  { name: "Vertrieb", ton: 75, stellen: ["Vertriebsleitung", "Key-Account-Management", "Vertrieb Außendienst"], z: "kurve", tinte: "vertrieb" },
  { name: "Finanzen", ton: 55, stellen: ["Leitung Finanzen", "Leitung Controlling", "Bilanzbuchhaltung"], z: "bank", tinte: "finanzen" },
  { name: "IT", ton: 85, stellen: ["IT-Leitung", "Softwareentwicklung", "IT-Sicherheit"], z: "bildschirm", tinte: "it" },
  // 10.12.2026 (Marko): Medizin und Recht dazu, jetzt zehn Bereiche
  { name: "Medizin und Pharma", ton: 60, stellen: ["Ärztliche Leitung", "Apothekenleitung", "PTA"], z: "kreuz", tinte: "medizin" },
  { name: "Einkauf und Logistik", ton: 65, stellen: ["Leitung Einkauf", "Strategischer Einkauf", "Leitung Logistik"], z: "paket", tinte: "logistik" },
  { name: "Personal", ton: 45, stellen: ["Leitung Personal", "HR Business Partner", "Personalreferent"], z: "kennen", tinte: "personal" },
  { name: "Recht und Compliance", ton: 50, stellen: ["Leitung Recht", "Compliance Officer", "Datenschutz"], z: "waage", tinte: "recht" },
  { name: "Marketing", ton: 70, stellen: ["Leitung Marketing", "Produktmanagement", "Kommunikation"], z: "megafon", tinte: "marketing" },
  { name: "Geschäftsführung", ton: 92, stellen: ["Kaufmännische Leitung", "Technische Leitung", "Leitung Standort"], z: "krone", tinte: "fuehrung" },
];
const TAKT_MS = 3800;
// Mit Zeichen und Tinte (HD19, 03.12.2026): die Karte in der Mitte bleibt länger, damit ihre Tinte bis zur letzten
// Stellung kommt. Die Tinte startet kurz nachdem die Karte in der Mitte liegt.
// Ablauf auf der mittleren Karte wie auf der Kunden-Seite (K1, Sektion 19.1): das Zeichen zeichnet sich Strich für
// Strich, dann zeigt die Tinte ihre Geschichte, danach zeichnet sich das Zeichen neu. Kein Verlauf, kein Ausfüllen
// (Marko, 03.12.2026).
const TAKT_TINTE_MS = 9800, TINTE_NACH_MS = 1900, TINTE_BIS_MS = 8300;

export function Bereiche({ zeichen = false }: { zeichen?: boolean } = {}) {
  const tx = useTx();
  // Finanzen zeigt am Ende die Währung: auf Schwedisch und Norwegisch die Krone („kr“), sonst den Euro
  const sprach = (useSeitenSprache() ?? "de").slice(0, 2);
  const krone = sprach === "sv" || sprach === "nb" || sprach === "no";
  const [tinteAn, setTinteAn] = useState(-1); // Karte, deren Tinte gerade läuft
  const [runde, setRunde] = useState<number[]>(() => BEREICHE.map(() => 0));
  const [farbe, setFarbe] = useState("#1d1d1f");
  // Markenfarben Blau → Lila für Zeichen und Tinte der mittleren Karte (Marko, 03.12.2026: „nimm unsere Farben“)
  const [verlauf, setVerlauf] = useState<[string, string]>(["#0071e3", "#8e5cf6"]);
  const [ref, da] = useSichtbar<HTMLDivElement>(0.4);
  const [an, setAn] = useState(0);
  const [fest, setFest] = useState(false);
  const zug = useRef<number | null>(null);
  const gezogen = useRef(false);
  const n = BEREICHE.length;
  const geh = (i: number) => { setFest(true); setAn(((i % n) + n) % n); };

  useEffect(() => {
    if (!da || fest || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAn((a) => (a + 1) % n), zeichen ? TAKT_TINTE_MS : TAKT_MS);
    return () => clearInterval(t);
  }, [da, fest, n, zeichen]);

  // Mittlere Karte: Zeichen zeichnet sich, dann die Tinte, dann wieder das Zeichen.
  useEffect(() => {
    if (!zeichen || !da || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const neu = () => setRunde((r) => r.map((x, i) => (i === an ? x + 1 : x)));
    const el = ref.current;
    const st = el ? getComputedStyle(el) : null;
    const tinte = st?.getPropertyValue("--mu-tx").trim() ?? "";
    const ak = st?.getPropertyValue("--mu-ak").trim(), lila = st?.getPropertyValue("--hd19-lila").trim();
    if (ak && lila) setVerlauf([ak, lila]);
    const t0 = setTimeout(neu, 0);
    const t1 = setTimeout(() => { if (tinte) setFarbe(tinte); setTinteAn(an); }, TINTE_NACH_MS);
    const t2 = setTimeout(() => { setTinteAn(-1); neu(); }, TINTE_BIS_MS);
    return () => { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2); setTinteAn(-1); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zeichen, da, an]);

  const taste = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); geh(an + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); geh(an - 1); }
  };

  return (
    <section className={zeichen ? "hd5 hd19" : "hd5"}>
      {zeichen && (
        <svg className="hd19-defs" width="0" height="0" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="hd19-verlauf" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="86" y2="0">
              <stop offset="0" style={{ stopColor: "var(--mu-ak)" }} />
              <stop offset="1" style={{ stopColor: "var(--hd19-lila)" }} />
            </linearGradient>
          </defs>
        </svg>
      )}
      <div className="mu-wrap hd5-kopf">
        <h2 className="mu-h2">{tx("Such dort, wo du dich auskennst.")}</h2>
        <p className="mu-text mu-leise">{tx("Fach- und Führungsstellen in zehn Bereichen.")}</p>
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
              {zeichen ? (
                <span className="hd19-bild" aria-hidden="true">
                  {tinteAn === i
                    ? <TeMarke art={b.tinte === "finanzen" && krone ? "finanzenKr" : b.tinte} className="hd19-leinwand" spanne={2.3} hoch={2.3} farbe={farbe} verlauf={verlauf} />
                    : <Zeichen art={b.z} an={da} verzug={d === 0 ? 0 : 200 + Math.abs(d) * 160} neu={runde[i]} />}
                </span>
              ) : <i className="hd5-farbe" aria-hidden="true" />}
              <b>{tx(b.name)}</b>
              {/* 10.12.2026 (Marko: „man weiß erstmal nicht, was gemeint ist“): Überschrift über den Beispielen */}
              <div className="hd5-stellen">
                <small className="hd5-stellen-titel">{tx("Typische Stellen")}</small>
                <ul>{b.stellen.map((s) => <li key={s}>{tx(s)}</li>)}</ul>
              </div>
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
