// Neue Sektion HD15 „Abschluss für Headhunter“ (Für Headhunter, 02.12.2026): Fassung von Sektion 82 „Abschluss“
// (matchunt/s82-abschluss) mit Inhalten für Headhunter. Zwei gerahmte Tafeln mit Eck-Marken auf feinem Raster wie in
// der Vorlage, Präfix hd15- statt s82-. Oben die Leitfrage mit dem Hauptknopf „Als Headhunter bewerben“. Unten statt der
// Anzeige mit drei Wegen eine anonyme Stelle, wie der Headhunter sie sieht: Titel, Branche, Region, Firma verborgen,
// Honorar (Beispiel). Die vier Reiter sind die vier Unterlagen, die bereitliegen (Briefing, Anzeige, Erste Nachricht,
// Leitfaden); das Blatt füllt sich je Reiter anders wie in der Vorlage. Darunter „Suche übernehmen“.
// OFFEN (Prüfpunkte):
// - „Suche übernehmen“ führt wie der Hauptknopf zu BEWERBEN_URL (Stellen übernehmen kann nur, wer zugelassen ist).
// - Die Sätze zu den vier Unterlagen beschreiben nur, was der Name sagt; Inhalt der Unterlagen bitte gegenlesen.
// - Stelle und Honorar sind ein Beispiel (90.000 € Jahresgehalt → 13.500 €).
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { BEWERBEN_URL, useSichtbar } from "@/startseite/nachbau/basis";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd15.css";

const ik = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{d}</svg>
);
const IK_BRIEFING = ik(<><path d="M9 3h6v3H9z" /><path d="M9 4.5H6V21h12V4.5h-3" /><path d="M9 11h6M9 15h4" /></>);
const IK_BLATT = ik(<><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4" /><path d="M9 12h6M9 16h4" /></>);
const IK_NACHRICHT = ik(<><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></>);
const IK_LISTE = ik(<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4.5 6h.5M4.5 12h.5M4.5 18h.5" /></>);
const IK_SCHLOSS = ik(<><path d="M6 11h12v9H6z" /><path d="M9 11V8a3 3 0 0 1 6 0v3" /></>);

type Art = "einfuegen" | "datei" | "schreiben" | "liste";
// Texte bleiben hier deutsch und gehen beim Rendern durch tx(…).
// Die vier Unterlagen. `art` = wie sich das Blatt füllt (die drei Bewegungen der Vorlage, dazu Zeile für Zeile).
const WEGE: { art: Art; name: string; titel: string; satz: string; bild: ReactNode }[] = [
  { art: "einfuegen", name: "Briefing", titel: "Briefing", satz: "Das Briefing fasst zusammen, was die Firma sucht.", bild: IK_BRIEFING },
  { art: "datei", name: "Anzeige", titel: "Leitung Konstruktion (m/w/d)", satz: "Die Anzeige ist ohne Firmennamen geschrieben.", bild: IK_BLATT },
  { art: "schreiben", name: "Erste Nachricht", titel: "Entwurf für die erste Nachricht", satz: "Entwürfe für deine erste Nachricht an Kandidatinnen und Kandidaten.", bild: IK_NACHRICHT },
  { art: "liste", name: "Leitfaden", titel: "Gesprächsleitfaden", satz: "Der Gesprächsleitfaden für deine Gespräche zur Stelle.", bild: IK_LISTE },
];
const DATEI = "anzeige-leitung-konstruktion.pdf";
const STELLE = { titel: "Leitung Konstruktion (m/w/d)", branche: "Maschinenbau", region: "Region Stuttgart", honorar: "13.500 €", rechnung: "Beispiel: 15 % von 90.000 €" };
const ZEILEN = [94, 100, 82, 97, 88, 56];

/** Der Titel schreibt sich Buchstabe für Buchstabe (nur im Reiter „Erste Nachricht“). */
function Tipp({ text, an }: { text: string; an: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!an) return;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setInterval(() => setN((v) => (ruhig ? text.length : Math.min(text.length, v + 1))), 45);
    return () => window.clearInterval(id);
  }, [an, text]);
  return <span className="hd15-tipp" data-fertig={n >= text.length}>{text.slice(0, n)}</span>;
}

function Ecken() {
  return <><i className="hd15-ecke" /><i className="hd15-ecke" /><i className="hd15-ecke" /><i className="hd15-ecke" /></>;
}

export function AbschlussHD() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLDivElement>(0.4);
  const [weg, setWeg] = useState(0);
  const reiter = useRef<(HTMLButtonElement | null)[]>([]);
  const w = WEGE[weg];

  const taste = (e: KeyboardEvent) => {
    const r = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!r) return;
    e.preventDefault();
    const neu = (weg + r + WEGE.length) % WEGE.length;
    setWeg(neu);
    reiter.current[neu]?.focus();
  };

  return (
    <section className="hd15">
      <div className="hd15-netz" aria-hidden="true" />
      <div className="hd15-in">
        <div className="hd15-tafel hd15-kopf">
          <Ecken />
          <h2 className="mu-h1 hd15-h2">{tx("Welche Stelle übernimmst du zuerst?")}</h2>
          <p className="mu-text hd15-satz">{tx("Bewerben, Vertrag, erste Suche.")}</p>
          <a className="mu-knopf" href={BEWERBEN_URL}>{tx("Als Headhunter bewerben")}</a>
        </div>

        <div ref={ref} className="hd15-tafel hd15-kasten" data-da={da}>
          <Ecken />
          <div className="hd15-stelle">
            <div className="hd15-stelle-text">
              <b className="hd15-stelle-titel">{tx(STELLE.titel)}</b>
              <span className="hd15-meta">
                <span>{tx(STELLE.branche)}</span><span aria-hidden="true">·</span><span>{tx(STELLE.region)}</span><span className="hd15-punkt" aria-hidden="true">·</span>
                <span className="hd15-verborgen">{IK_SCHLOSS}{tx("Firma verborgen")}</span>
              </span>
            </div>
            <div className="hd15-honorar">
              <small>{tx("Dein Honorar")}</small>
              <b>{tx(STELLE.honorar)}</b>
              <small>{tx(STELLE.rechnung)}</small>
            </div>
          </div>
          <div className="hd15-reiter" role="tablist" aria-label={tx("Vier Unterlagen zur Stelle")} onKeyDown={taste}>
            {WEGE.map((x, i) => (
              <button
                key={x.art}
                ref={(el) => { reiter.current[i] = el; }}
                type="button"
                role="tab"
                id={`hd15-reiter-${i}`}
                aria-selected={i === weg}
                aria-controls="hd15-feld"
                tabIndex={i === weg ? 0 : -1}
                onClick={() => setWeg(i)}
              >
                {x.bild}{tx(x.name)}
              </button>
            ))}
          </div>
          <div className="hd15-feld" role="tabpanel" id="hd15-feld" aria-labelledby={`hd15-reiter-${weg}`}>
            <div key={weg} className="hd15-blatt" data-art={w.art} aria-hidden="true">
              {w.art === "datei" && <span className="hd15-datei">{IK_BLATT}{tx(DATEI)}</span>}
              <b className="hd15-titel">{w.art === "schreiben" ? <Tipp text={tx(w.titel)} an={da} /> : tx(w.titel)}</b>
              {ZEILEN.map((b, i) => (
                <i key={i} className="hd15-zeile" style={{ "--i": i, "--w": `${b}%` } as CSSProperties} />
              ))}
            </div>
            <div className="hd15-fuss">
              <p className="hd15-weg">{tx(w.satz)}</p>
              <a className="mu-knopf" href={BEWERBEN_URL}>{tx("Suche übernehmen")}</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
