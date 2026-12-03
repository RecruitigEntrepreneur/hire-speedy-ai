// Neue Sektion HD3 „Akquise oder Suche“ (Für Headhunter, 02.12.2026): Fassung von Sektion 12.1 „Klammer“
// (src/matchunt/s12-1-klammer) mit Inhalten für Headhunter. Aufbau, Abstände, Scroll-Ablauf, Tinte, Logo und
// Scroll-Halt sind unverändert übernommen; die Stile aus s12.css, s111.css und s121.css stehen gesammelt in hd3.css
// (Vorsatz hd3-). Geändert sind nur Texte, die Wörter in den kleinen Bildern, Zeichen und Ziel des Knopfs:
// Erst „Akquise kann viel Arbeit machen.“ mit vier schiefen Karten (Firmen anrufen, Pitch vorbereiten,
// Einzelvertrag verhandeln, Rechnung nachhalten), dann „Eine Suche kann ganz anders laufen.“ mit den vier Schritten
// in der Klammer (Firma hat unterschrieben, Stelle kommt fertig, Kandidatin vorstellen, Honorar kommt). Unten
// „Dir bleibt eine Aufgabe: die Richtigen finden.“; der markierte Satzteil führt zur Bewerbung (BEWERBEN_URL).
// Einzige Abweichung im Aufbau: Weil auch der Satzanfang wechselt („Akquise kann“ → „Eine Suche kann“), kippt
// er wie das Satzende (.hd3-anfang), ohne Balken.
// Offene Prüfpunkte:
// - Statt „so einfach sein.“ (12.1) steht „ganz anders laufen.“, weil die Story-Bibel „einfach“ meidet (02.12.2026).
// - Zeichen für „Honorar kommt“: Sektion 6 hat kein Geld-Zeichen; genommen ist „termin“ (Kalenderblatt mit Haken).
// - Der Knopf ist der markierte Satzteil „die Richtigen finden.“ (wie in 12.1); er heißt nicht „Als Headhunter
//   bewerben“. Falls ein ausdrücklicher Knopf gewünscht ist, mit Marko klären.
// - Kalender auf Karte 4 zählt wie in 12.1 Wochen (1–6) als Bild für das Warten auf die Zahlung; keine Aussage.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { TeMarke } from "@/startseite/nachbau3/te/Marke";
import type { Art } from "@/startseite/nachbau3/te/tinte";
import { Zeichen, type ZeichenArt } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import { BEWERBEN_URL } from "@/startseite/nachbau/basis";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { useTx, type Tx } from "@/startseite/website/uebersetzen";
import "./hd3.css";

// Die vier Karten (Zustand „Akquise“), mit derselben Schieflage wie in 12.1. bild bekommt tx, damit die Wörter im Bild übersetzt werden.
const KARTEN: { text: string; neu: string; zeichen: ZeichenArt; bild: (tx: Tx) => ReactNode; schief: number }[] = [
  { text: "Firmen anrufen", neu: "Firma hat unterschrieben", zeichen: "einstellen", schief: 2, bild: (tx) => <div className="hd3-post">{["Mailbox", "Wieder Mailbox", "Kein Bedarf"].map((t, i) => <span key={t} style={{ "--i": i } as CSSProperties}><u />{tx(t)}</span>)}</div> },
  { text: "Pitch vorbereiten", neu: "Stelle kommt fertig", zeichen: "stelle", schief: -3, bild: () => <div className="hd3-stapel">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div> },
  { text: "Einzelvertrag verhandeln", neu: "Kandidatin vorstellen", zeichen: "profil", schief: -2, bild: () => <div className="hd3-faecher">{[0, 1, 2, 3].map((i) => <i key={i} style={{ "--i": i } as CSSProperties}><u /><u /></i>)}</div> },
  { text: "Rechnung nachhalten", neu: "Honorar kommt", zeichen: "termin", schief: 4, bild: (tx) => <div className="hd3-kal"><u /><b><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span></b><small>{tx("Wochen")}</small></div> },
];
// Tinte wie in 12.1: Nach dem Umschwung zeichnen sich die vier Zeichen, dann werden alle vier zu Tinte und spielen
// die kleine Geschichte ihres Schritts, dann wieder die Zeichen – in Schleife. Fährt man über eine Karte, zeigt sie
// Tinte, solange die Maus darauf ist (am Handy: antippen, einige Sekunden).
// eins = viele werden ein Vertrag · stelle = Blatt · profil = Vorstellung ohne Namen · angebot = Siegel, Haken
const TINTE: Art[] = ["eins", "stelle", "profil", "angebot"];
const TIPP_DAUER = 7000, ZEICHNEN_FERTIG = 1900, VORFUEHR_DAUER = 7700, ZEICHEN_PAUSE = 4200;
// Ablauf über den Scroll-Weg (0–1) wie in 12.1: Das Logo steht bei 0,66 da, danach bleibt die Sektion noch stehen.
const HALT = 2200; // so lange bleibt die Seite beim Logo stehen (ms)
const SCHRAEG = 1; // 1 = Karten liegen anfangs schräg (wie in 12.1), 0 = gerade
const UMSCHWUNG = 0.36; // an dieser Stelle des Wegs schlagen die Karten um
const KLEIN = 0.3; // Größe der Klammern am Anfang und am Ende, bezogen auf ihre volle Größe

const klemme = (x: number) => Math.max(0, Math.min(1, x));
const stueck = (x: number, von: number, bis: number) => klemme((x - von) / (bis - von));
const weich = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function Klammer() {
  const tx = useTx();
  const ref = useRef<HTMLElement>(null);
  const block = useRef<HTMLDivElement>(null);
  const auf = useRef<HTMLSpanElement>(null);
  const zu = useRef<HTMLSpanElement>(null);
  const ende = useRef<HTMLDivElement>(null);
  const [neu, setNeu] = useState(false);
  const [logoDa, setLogoDa] = useState(false); // das Zeichen steht zwischen den Klammern: Stoß von unten, Münzdrehung, Name rollt aus
  const [schluss, setSchluss] = useState(false); // kurz vor dem Ende: der Balken unten kommt
  const [tinte, setTinte] = useState(-1);
  const [alle, setAlle] = useState(false);
  const [farbe, setFarbe] = useState("#0071e3");
  const [zeichenNeu, setZeichenNeu] = useState([0, 0, 0, 0]);
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (uhr.current) clearTimeout(uhr.current); }, []);
  const neuZeichnen = (i: number) => setZeichenNeu((z) => z.map((n, j) => (j === i ? n + 1 : n)));
  const raus = (i: number) => { setTinte((a) => (a === i ? -1 : a)); neuZeichnen(i); };
  const rein = (i: number, e: PointerEvent<HTMLLIElement>) => {
    if (!neu || tinte === i || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ak = getComputedStyle(e.currentTarget).getPropertyValue("--mu-ak").trim();
    if (ak) setFarbe(ak);
    if (tinte !== -1 && !alle) neuZeichnen(tinte);
    setTinte(i);
    if (uhr.current) clearTimeout(uhr.current);
    if (e.pointerType !== "mouse") uhr.current = setTimeout(() => raus(i), TIPP_DAUER);
  };
  // Während der Name neben dem Logo ausrollt, wird der Block breiter: die Klammern sollen mitgehen. Ihre Lage
  // wird sonst nur beim Scrollen berechnet, deshalb hier für die Dauer der Bewegung in jedem Bild neu.
  useEffect(() => {
    let bild = 0;
    const bis = performance.now() + 3600;
    const lauf = () => { window.dispatchEvent(new Event("resize")); if (performance.now() < bis) bild = requestAnimationFrame(lauf); };
    bild = requestAnimationFrame(lauf);
    return () => cancelAnimationFrame(bild);
  }, [logoDa]);
  // Kurzes Anhalten wie in 12.1: Kommt man beim Herunterscrollen zum ersten Mal beim Logo an, bleibt die Seite gut
  // zwei Sekunden stehen, bis Stoß, Münzdrehung und Name durch sind. Nur einmal, nur abwärts, nicht bei „Bewegung reduzieren“.
  const gehalten = useRef(false);
  const runter = useRef(true);
  useEffect(() => {
    let y0 = window.scrollY;
    const merk = () => { const y = window.scrollY; if (y !== y0) runter.current = y > y0; y0 = y; };
    window.addEventListener("scroll", merk, { passive: true });
    return () => window.removeEventListener("scroll", merk);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!logoDa || gehalten.current || !runter.current || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const q = -r.top / Math.max(1, r.height - window.innerHeight);
    if (q < 0.6 || q > 0.85) return; // nur wenn die Sektion gerade wirklich im Bild klebt
    gehalten.current = true;
    const y = window.scrollY, bis = performance.now() + HALT;
    const stopp = (e: Event) => e.preventDefault();
    const taste = (e: KeyboardEvent) => { if ([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "End", "Home"].includes(e.key)) e.preventDefault(); };
    let bild = 0;
    // festhalten: sofort bei jedem Scroll-Ereignis (auch Scrollbalken), dazu je Bild als Sicherung
    const fest = () => { if (performance.now() < bis && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" }); };
    const frei = () => { window.removeEventListener("wheel", stopp); window.removeEventListener("touchmove", stopp); window.removeEventListener("keydown", taste); window.removeEventListener("scroll", fest); cancelAnimationFrame(bild); clearTimeout(uhrHalt); };
    const halte = () => { if (performance.now() >= bis) { frei(); return; } fest(); bild = requestAnimationFrame(halte); };
    const uhrHalt = setTimeout(frei, HALT + 50);
    window.addEventListener("scroll", fest);
    window.addEventListener("wheel", stopp, { passive: false });
    window.addEventListener("touchmove", stopp, { passive: false });
    window.addEventListener("keydown", taste);
    bild = requestAnimationFrame(halte);
    return frei;
  }, [logoDa]);
  // Vorführung in Schleife, solange „Suche mit Matchunt“ gilt
  useEffect(() => {
    if (!neu || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ak = block.current ? getComputedStyle(block.current.querySelector(".hd3-karten") ?? block.current).getPropertyValue("--mu-ak").trim() : "";
    let schleife: ReturnType<typeof setTimeout>;
    const tinteAn = () => { if (ak) setFarbe(ak); setAlle(true); schleife = setTimeout(zeichenAn, VORFUEHR_DAUER); };
    const zeichenAn = () => { setAlle(false); setZeichenNeu((z) => z.map((n) => n + 1)); schleife = setTimeout(tinteAn, ZEICHEN_PAUSE); };
    schleife = setTimeout(tinteAn, ZEICHNEN_FERTIG);
    return () => { clearTimeout(schleife); setAlle(false); setTinte(-1); };
  }, [neu]);

  useEffect(() => {
    const el = ref.current, bl = block.current, e = ende.current;
    if (!el || !bl || !e) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pillen = Array.from(bl.querySelectorAll<HTMLElement>(".hd3-pk"));
    let bild = 0;
    const mess = () => {
      bild = 0;
      const ruhig = mq.matches;
      el.classList.toggle("hd3-still", ruhig);
      if (ruhig) { setNeu(true); setSchluss(true); }
      if (ruhig) {
        for (const x of [...pillen, e, auf.current, zu.current]) x?.removeAttribute("style");
        return;
      }
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const weg = r.height - vh;
      const q = weg <= 0 ? 0 : klemme(-r.top / weg);
      el.style.setProperty("--rein", weich(klemme(1 - r.top / (vh * 0.9))).toFixed(4));
      el.style.setProperty("--a", weich(stueck(q, 0, 0.22)).toFixed(4));

      // Umschwung: ab hier gilt „Suche mit Matchunt“ (zurück erst etwas früher, damit es an der Grenze nicht flackert)
      setNeu((war) => (war ? q > UMSCHWUNG - 0.03 : q >= UMSCHWUNG));
      setSchluss(q >= 0.57);
      setLogoDa(q >= 0.66);
      const gerade = weich(stueck(q, UMSCHWUNG - 0.01, UMSCHWUNG + 0.05));

      // Karten springen nacheinander auf und treten später nacheinander zurück.
      const b = stueck(q, 0.1, 0.3);
      const n = pillen.length;
      pillen.forEach((p, i) => {
        const s = stueck(b, (i / n) * 0.82, (i / n) * 0.82 + 0.18);
        const rein = 1 - Math.pow(1 - s, 3);
        const raus = weich(stueck(q, 0.55 + i * 0.01, 0.63 + i * 0.01));
        // beim Zurücktreten zieht jede Karte zur Mitte des Blocks und richtet sich gerade
        const dx = (bl.offsetWidth / 2 - (p.offsetLeft + p.offsetWidth / 2)) * raus;
        const dy = (bl.offsetHeight / 2 - (p.offsetTop + p.offsetHeight / 2)) * raus;
        // In Ruhe (kein Weg, volle Größe, gerade) ganz ohne transform, damit nichts zwischen Bildpunkten liegt.
        const dreh = KARTEN[i].schief * SCHRAEG * (1 - gerade);
        const gr = (0.35 + 0.65 * rein) * (1 - 0.55 * raus);
        p.style.transform = raus === 0 && dreh === 0 && gr > 0.999 ? "none" : `translate(${Math.round(dx)}px, ${Math.round(dy)}px) rotate(${dreh.toFixed(2)}deg) scale(${gr.toFixed(3)})`;
        p.style.opacity = (Math.min(1, s * 2.4) * (1 - raus)).toFixed(3);
      });

      // Klammern: erst eng in der Mitte, dann an den Ecken des Blocks, am Ende eng um das Logo.
      const offen = weich(stueck(q, 0.08, 0.24));
      const sichtbar = stueck(q, 0.07, 0.13).toFixed(3);
      const schluss = weich(stueck(q, 0.58, 0.69));
      const bw = bl.offsetWidth;
      const ew = e.offsetWidth;
      // die Klammern sind groß (so hoch wie die Karten) und stehen mittig; am Anfang und am Ende schrumpfen sie
      const gross = (KLEIN + (1 - KLEIN) * offen) * (1 - schluss) + KLEIN * schluss;
      for (const [k, seite] of [[auf.current, -1], [zu.current, 1]] as const) {
        if (!k) continue;
        const kw = k.offsetWidth;
        const x0 = seite * kw * KLEIN * 0.7, x1 = seite * (bw / 2 + kw * 0.42), x2 = seite * (ew / 2 + kw * KLEIN * 0.8);
        const x = (x0 + (x1 - x0) * offen) * (1 - schluss) + x2 * schluss;
        k.style.opacity = sichtbar;
        k.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), -50%) scale(${gross.toFixed(3)})`;
      }

      // voll da, bevor die Münzdrehung startet (q 0,66) – sonst hält der Scroll-Halt das Zeichen halb blass fest
      const da = stueck(q, 0.615, 0.655);
      const fed = 1 - Math.pow(1 - da, 3);
      e.style.opacity = da.toFixed(3);
      e.style.transform = `translate(-50%, -50%) scale(${(0.8 + 0.2 * fed).toFixed(3)})`;
      e.style.visibility = da > 0.01 ? "visible" : "hidden";
    };
    const an = () => { if (!bild) bild = requestAnimationFrame(mess); };
    mess();
    window.addEventListener("scroll", an, { passive: true });
    window.addEventListener("resize", an);
    mq.addEventListener("change", an);
    const spaet = window.setTimeout(mess, 400);
    return () => {
      window.removeEventListener("scroll", an);
      window.removeEventListener("resize", an);
      mq.removeEventListener("change", an);
      window.clearTimeout(spaet);
      cancelAnimationFrame(bild);
    };
  }, []);

  return (
    <section className="hd3" ref={ref} data-neu={neu} data-schluss={schluss} data-logo={logoDa}>
      <div className="hd3-klebt">
        <div className="hd3-tafel mu-feld">
          <div className="hd3-rahmen" aria-hidden="true">
            <i className="hd3-l hd3-l-o" /><i className="hd3-l hd3-l-u" /><i className="hd3-l hd3-l-l" /><i className="hd3-l hd3-l-r" />
            <i className="hd3-p hd3-p-ol" /><i className="hd3-p hd3-p-or" /><i className="hd3-p hd3-p-ul" /><i className="hd3-p hd3-p-ur" />
          </div>
          <div className="hd3-inhalt">
            {/* Satzanfang und Satzende schlagen mit den Karten um; das Ende trägt den Balken */}
            <h2 className="mu-h2 hd3-h2 hd3-titel">
              <span className="hd3-leise hd3-anfang">
                <span className="hd3-a0" aria-hidden={neu}>{tx("Akquise kann")}</span>
                <span className="hd3-a1" aria-hidden={!neu}>{tx("Eine Suche kann")}</span>
              </span>{" "}
              <span className="hd3-kipp">
                <span className="hd3-t0" aria-hidden={neu}>{tx("viel Arbeit machen.")}</span>
                <span className="hd3-t1" aria-hidden={!neu}>{tx("ganz anders laufen.")}</span>
              </span>
            </h2>
            <div className="hd3-block" ref={block}>
              <span className="hd3-klammer" ref={auf} aria-hidden="true">(</span>
              <ul className="hd3-karten" data-neu={neu} aria-label={neu ? tx("Die vier Schritte mit Matchunt") : tx("Was Akquise heute bedeutet")}>
                {KARTEN.map((k, i) => (
                  <li className="hd3-pk" key={k.text} data-tinte={neu && (alle || tinte === i)} onPointerMove={(e) => rein(i, e)} onPointerDown={(e) => rein(i, e)} onPointerLeave={(e) => { if (e.pointerType === "mouse" && tinte === i) raus(i); }}>
                    <div className="hd3-karte">
                      <div className="hd3-bild" aria-hidden="true">
                        <div className="hd3-b0">{k.bild(tx)}</div>
                        <div className="hd3-b1"><Zeichen art={k.zeichen} an={neu} verzug={200 + i * 220} neu={zeichenNeu[i]} /></div>
                        {neu && (alle || tinte === i) && <span className="hd3-tinte"><TeMarke art={TINTE[i]} className="hd3-leinwand" spanne={3.4} hoch={2.1} farbe={farbe} /></span>}
                      </div>
                      <div className="hd3-fuss">
                        <b aria-hidden="true">{i + 1}</b>
                        <div className="hd3-worte"><p className="hd3-w0" aria-hidden={neu}>{tx(k.text)}</p><p className="hd3-w1" aria-hidden={!neu}>{tx(k.neu)}</p></div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <span className="hd3-klammer" ref={zu} aria-hidden="true">)</span>
              {/* Am Ende steht zwischen den Klammern unser Logo; der Knopf ist der markierte Teil des Satzes unten */}
              <div className="hd3-logo" ref={ende} aria-hidden="true"><span className="hd3-zeichen"><MatchuntLogo size={44} /></span><b>Matchunt</b></div>
            </div>
            <p className="hd3-satz hd3-kipp">
              <span className="hd3-t0" aria-hidden={neu}>{tx("Anrufen, pitchen, verhandeln, Rechnungen nachhalten.")}</span>
              <span className="hd3-t1" aria-hidden={!neu}>{tx("Dir bleibt eine Aufgabe:")} <a className="hd3-marke" href={BEWERBEN_URL} tabIndex={neu ? 0 : -1}>
                  {tx("die Richtigen finden.")}
                  {/* Zeiger, der auf den Knopf kommt und klickt: zeigt, dass man hier klicken kann */}
                  <span className="hd3-zeiger" aria-hidden="true">
                    <i />
                    <svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 3l14 8-6 1.6L10.5 19z" /></svg>
                  </span>
                </a></span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
