// Neue Sektion HD12 „Akademie“ (Für Headhunter, 02.12.2026): Fassung von Sektion 44 „Stapel“ mit Inhalten für
// Headhunter. Karten, Abstände und Bewegung wie Sektion 44: große Karten schieben sich beim Scrollen von unten
// übereinander, die verdeckten werden etwas kleiner und dunkler. Jede Karte: links das Modul, rechts ein kleines
// Fenster aus der Akademie, das einmal spielt, wenn die Karte ins Bild kommt. Die letzte Karte ist das blaue Feld.
// Statt vier Schritten sechs Karten: fünf Module und die Prüfung. Über der Überschrift eine Überzeile.
// Alle Klassen mit hd12- statt s44-, damit nichts mit dem Vorbild zusammenstößt.
// Module und Themen aus der Akademie in hire-speedy-ai (src/academy/lib/demoContent.ts, Beispielinhalt), auf
// Website-Deutsch ohne englische Fachwörter (Intake → Briefing, Boolean → Suchoperatoren UND, ODER, NICHT).
// Namen in den Fenstern sind Platzhalter (Kandidatin 1, Leitung Konstruktion), keine Dauer- oder Teilnehmerzahlen.
// Offene Prüfpunkte:
// - Ist die Akademie auch für Einsteiger ohne Erfahrung offen? Sonst „Headhunter werden“ in der Überschrift anpassen.
// - 13.12.2026: Karte 6 sagt nicht mehr „zählt für deine Stufe“ (die Liga hat keine Stufen) und „Abschluss“ statt „Zertifikat“.
// - Bleibt die Testfrage in Karte 2 (Gleichbehandlung) so stehen? Vor dem Livegang fachlich prüfen lassen.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd12.css";

const d = (s: number) => ({ ["--d" as string]: s });
const klemme = (x: number) => Math.max(0, Math.min(1, x));
const Haken = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.2l2.3 2.3 4.7-5" /></svg>
);
const Buch = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6.5C10.4 5.2 8.3 4.5 5 4.5v13c3.3 0 5.4.7 7 2 1.6-1.3 3.7-2 7-2v-13c-3.3 0-5.4.7-7 2z" /><path d="M12 6.5v13" /></svg>
);
const Lupe = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></svg>
);
const Siegel = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="10" r="6" /><path d="M9.5 10.2l1.7 1.7 3.3-3.5" /><path d="M8.5 15l-1.5 5.5 5-2.5 5 2.5-1.5-5.5" /></svg>
);

// 1 Grundlagen: eine Lektion ist gelesen, der Fortschritt wächst. Danach kommt der Test zum Modul.
function BildLektion() {
  const tx = useTx();
  return (
    <div className="hd12-s1">
      <div className="hd12-wer">
        <div className="hd12-k1"><Buch /></div>
        <div className="hd12-name"><b>{tx("Grundlagen")}</b><span>{tx("Modul der Akademie")}</span></div>
        <span className="hd12-stand">
          <span className="hd12-alt" style={d(1.6)}>{tx("Lektion offen")}</span>
          <span className="hd12-a" style={d(1.8)}>{tx("Lektion gelesen")}</span>
        </span>
      </div>
      <ol className="hd12-lektionen">
        <li><span className="hd12-haken"><span><Haken /></span></span>{tx("Wie Headhunter verdienen")}</li>
        <li><span className="hd12-haken"><span className="hd12-a" style={d(1.4)}><Haken /></span></span>{tx("Erfolgshonorar oder fester Auftrag")}</li>
        <li><span className="hd12-haken" />{tx("Woran viele am Anfang scheitern")}</li>
        <li data-test="true"><span className="hd12-haken" />{tx("Test zum Modul")}</li>
      </ol>
      <div className="hd12-fortschritt">
        <span>{tx("Fortschritt im Modul")}</span>
        <span className="hd12-balken"><i style={{ ...d(1.4), "--von": "25%", "--bis": "50%" } as CSSProperties} /></span>
      </div>
    </div>
  );
}

// 2 Diskretion und Datenschutz: eine Testfrage, die Antwort wird gewählt und ist richtig.
function BildTest() {
  const tx = useTx();
  return (
    <div className="hd12-s2">
      <div className="hd12-wer">
        <div className="hd12-k1">?</div>
        <div className="hd12-name"><b>{tx("Test zum Modul")}</b><span>{tx("Diskretion und Datenschutz")}</span></div>
        <span className="hd12-stand">
          <span className="hd12-alt" style={d(2.3)}>{tx("Offen")}</span>
          <span className="hd12-a" style={d(2.5)}>{tx("Richtig")}</span>
        </span>
      </div>
      <p className="hd12-frage">{tx("Welche Anforderung darf ins Profil?")}</p>
      <ul className="hd12-wahl">
        <li><i />{tx("Jung und dynamisch")}</li>
        <li className="hd12-druck">
          <i />{tx("Erfahrung mit Steuerungstechnik")}
          <b className="hd12-gewaehlt hd12-a" style={d(2.2)}><i><Haken /></i>{tx("Erfahrung mit Steuerungstechnik")}</b>
          <span className="hd12-zeiger" />
        </li>
        <li><i />{tx("Deutsch als Muttersprache")}</li>
      </ul>
    </div>
  );
}

// 3 Briefing und Anforderungsprofil: aus den Notizen werden Felder (wie Karte 1 in Sektion 44).
function BildProfil() {
  const tx = useTx();
  return (
    <div className="hd12-s3">
      <div className="hd12-blatt">
        <span className="hd12-art">{tx("Notizen aus dem Briefing")}</span>
        <b>{tx("Leitung Konstruktion")}</b>
        <i /><i /><i /><i /><i />
      </div>
      <dl className="hd12-felder">
        <div className="hd12-a" style={d(0.5)}><dt>{tx("Anforderungsprofil")}</dt><dd><b>{tx("Leitung Konstruktion")}</b></dd></div>
        <div className="hd12-a" style={d(1.1)}><dt>{tx("Muss")}</dt><dd><span className="hd12-marken"><span className="hd12-marke">{tx("Maschinenbau")}</span><span className="hd12-marke">{tx("Führung")}</span></span></dd></div>
        <div className="hd12-a" style={d(1.7)}><dt>{tx("Kann")}</dt><dd><span className="hd12-marke">{tx("Englisch")}</span></dd></div>
        <div className="hd12-bereit hd12-a" style={d(2.5)}><i><Haken /></i>{tx("Bereit für die Suche")}</div>
      </dl>
    </div>
  );
}

// 4 Passive Kandidaten finden: die Suche setzt sich Wort für Wort zusammen, darunter die Treffer.
const SUCHE: [string, "wort" | "op" | "klammer"][] = [
  ["(", "klammer"], ["„Konstrukteur“", "wort"], ["ODER", "op"], ["„Konstrukteurin“", "wort"], [")", "klammer"],
  ["UND", "op"], ["„Maschinenbau“", "wort"], ["NICHT", "op"], ["„Praktikum“", "wort"],
];
function BildSuche() {
  const tx = useTx();
  return (
    <div className="hd12-s4">
      <div className="hd12-suchfeld">
        <Lupe />
        <span className="hd12-zeile">
          {SUCHE.map(([t, art], i) => <span key={i} className={`hd12-${art} hd12-a`} style={d(0.5 + i * 0.22)}>{art === "klammer" ? t : tx(t)}</span>)}
        </span>
      </div>
      <p className="hd12-unterzeile hd12-a" style={d(2.6)}>{tx("Treffer")}</p>
      <ul className="hd12-treffer">
        {[["74%", "52%"], ["66%", "40%"], ["80%", "48%"]].map(([a, b], i) => (
          <li key={i} className="hd12-a" style={d(2.8 + i * 0.3)}>
            <i />
            <span><i style={{ width: a }} /><i style={{ width: b }} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// 5 Die erste Ansprache: eine kurze, persönliche Nachricht, die gesendet wird (wie Karte 3 in Sektion 44).
function BildAnsprache() {
  const tx = useTx();
  // Ein Satz als ein Schlüssel; {x} ist die hervorgehobene Stelle in der Mitte.
  const [vor, nach = ""] = tx("Ihr Projekt zur {x} hat mich neugierig gemacht.").split("{x}");
  return (
    <div className="hd12-s5">
      <div className="hd12-wer">
        <div className="hd12-k1">{tx("K1")}</div>
        <div className="hd12-name"><b>{tx("An: Kandidatin 1")}</b><span>{tx("für: Leitung Konstruktion")}</span></div>
        <span className="hd12-stand">
          <span className="hd12-alt" style={d(2.3)}>{tx("Entwurf")}</span>
          <span className="hd12-a" style={d(2.5)}>{tx("Gesendet")}</span>
        </span>
      </div>
      <div className="hd12-brief">
        <p>{tx("Guten Tag,")}</p>
        <p>{vor}<span className="hd12-hell">{tx("Steuerung der Fertigungslinie")}</span>{nach}</p>
        <i style={{ width: "88%" }} />
        <p>{tx("Haben Sie diese Woche Zeit für ein kurzes Gespräch?")}</p>
      </div>
      <div className="hd12-tat">
        <span className="hd12-knopf">{tx("Nachricht senden")}</span>
        <span className="hd12-zeiger" />
      </div>
    </div>
  );
}

// 6 Prüfung und Zertifikat: die Leiste füllt sich, das Zertifikat wird unterschrieben (wie Karte 4 in Sektion 44).
const WEG = ["Module", "Tests", "Prüfung", "Abschluss"];
function BildZertifikat() {
  const tx = useTx();
  return (
    <div className="hd12-s6">
      <div className="hd12-wer">
        <div className="hd12-k1"><Siegel /></div>
        <div className="hd12-name"><b>{tx("Abschluss")}</b><span>{tx("Matchunt-Akademie")}</span></div>
        <span className="hd12-stand">
          <span className="hd12-alt" style={d(3.9)}>{tx("Prüfung offen")}</span>
          <span className="hd12-a" style={d(4.1)}>{tx("Bestanden")}</span>
        </span>
      </div>
      <p className="hd12-fuer"><span>{tx("Ausgestellt für")}</span><span className="mu-name-verdeckt" /></p>
      <ol className="hd12-weg">
        {WEG.map((w, i) => <li key={w} className="hd12-f" style={d(0.6 + i * 0.65)}>{tx(w)}</li>)}
      </ol>
      <div className="hd12-sign">
        <svg viewBox="0 0 220 60" fill="none">
          <path className="hd12-zug" d="M8 44C26 10 38 8 40 30C42 50 58 14 70 26C80 36 76 48 92 34C104 24 110 46 124 36C140 24 150 40 204 30" pathLength={1} />
        </svg>
        <span>{tx("Unterschrift")}</span>
      </div>
    </div>
  );
}

const KARTEN: { wort: string; satz: string; Bild: () => ReactNode }[] = [
  { wort: "Grundlagen der Personalvermittlung", satz: "Wie Headhunter verdienen: Erfolgshonorar oder fester Auftrag. Mit Test am Ende.", Bild: BildLektion },
  { wort: "Diskretion und Datenschutz", satz: "Wer was sehen darf, Datenschutz und Gleichbehandlung im Alltag. Mit Test am Ende.", Bild: BildTest },
  { wort: "Briefing und Anforderungsprofil", satz: "Das erste Gespräch mit der Firma und was davon ins Profil gehört. Mit Test am Ende.", Bild: BildProfil },
  { wort: "Passive Kandidaten finden", satz: "Wo Menschen sind, die gerade nicht suchen, und wie du sie findest. Mit Test am Ende.", Bild: BildSuche },
  { wort: "Die erste Ansprache", satz: "Die Nachricht, die beantwortet wird, und wie du Kandidaten gut begleitest. Mit Test am Ende.", Bild: BildAnsprache },
  { wort: "Prüfung und Abschluss", satz: "Arbeitsprobe in 72 Stunden und Live-Prüfung mit zwei Headhuntern. Den Abschluss kann man nicht kaufen, nur bestehen.", Bild: BildZertifikat },
];

/** Für Akademie C („Was du lernst“ mit Bild): die sechs gebauten Bilder, ohne den Kartenstapel. */
export const BILDER = { BildLektion, BildTest, BildProfil, BildSuche, BildAnsprache, BildZertifikat };

function Karte({ k, i }: { k: (typeof KARTEN)[number]; i: number }) {
  const tx = useTx();
  const ref = useRef<HTMLLIElement>(null);
  const [da, setDa] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const b = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setDa(true); b.disconnect(); } }, { threshold: 0.4 });
    b.observe(el);
    return () => b.disconnect();
  }, []);
  const letzte = i === KARTEN.length - 1;
  return (
    <li ref={ref} className="hd12-karte" data-art={letzte ? "feld" : i % 2 ? "zwei" : "eins"} data-da={da} style={{ ["--i" as string]: i }}>
      <div className="hd12-text">
        <span className="hd12-nr" aria-hidden="true">{i + 1}</span>
        <h3 className="mu-h3 hd12-h3">{tx(k.wort)}</h3>
        <p>{tx(k.satz)}</p>
      </div>
      <div className="hd12-seite" aria-hidden="true">
        <div className="hd12-bild"><k.Bild /></div>
      </div>
    </li>
  );
}

export function Akademie() {
  const tx = useTx();
  const karten = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = karten.current;
    if (!el) return;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)");
    let bild = 0;
    const mess = () => {
      bild = 0;
      const alle = Array.from(el.children) as HTMLElement[];
      if (ruhig.matches || getComputedStyle(alle[0]).position !== "sticky") {
        alle.forEach((a) => a.style.setProperty("--tief", "0"));
        return;
      }
      const stufe = parseFloat(getComputedStyle(alle[0]).getPropertyValue("--stufe")) || 22;
      // Wie weit ist jede Karte schon über ihre Vorgängerin gefahren?
      const decke = alle.map((a, j) => {
        if (j === 0) return 0;
        const vor = alle[j - 1].getBoundingClientRect();
        const r = a.getBoundingClientRect();
        return klemme(1 - (r.top - vor.top - stufe) / (vor.height * 0.9));
      });
      alle.forEach((a, i) => {
        let tief = 0;
        for (let j = i + 1; j < alle.length; j++) tief += decke[j];
        a.style.setProperty("--tief", tief.toFixed(3));
      });
    };
    const an = () => { if (!bild) bild = requestAnimationFrame(mess); };
    mess();
    window.addEventListener("scroll", an, { passive: true });
    window.addEventListener("resize", an);
    return () => { window.removeEventListener("scroll", an); window.removeEventListener("resize", an); cancelAnimationFrame(bild); };
  }, []);

  return (
    <section className="hd12" aria-labelledby="hd12-titel">
      <div className="mu-wrap">
        <div className="hd12-kopf">
          <p className="hd12-dach">{tx("Matchunt-Akademie")}</p>
          <h2 id="hd12-titel" className="mu-h2">{tx("Headhunter werden. Oder besser werden.")}</h2>
        </div>
        <ol className="hd12-karten" ref={karten}>
          {KARTEN.map((k, i) => <Karte k={k} i={i} key={k.wort} />)}
        </ol>
      </div>
    </section>
  );
}
