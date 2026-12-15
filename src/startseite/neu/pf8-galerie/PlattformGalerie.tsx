// Fassung 60.8 „Plattform · Galerie“ (30.11.2026, Marko: Skizze A in Größe M, „baue eine neue Sektion im Builder“).
// Die fünf Karten aus 60.4 (Stand 30.11.: Aufnahme, Wer sucht, Werkzeuge, Bis zur Unterschrift, Vergleich)
// nebeneinander. Karten 560 px, der Vergleich 740 px; die nächste schaut immer heraus. Wischen und Trackpad mit
// Einrasten, Pfeile, Punkte zum Springen, Pfeiltasten, wenn die Reihe den Fokus hat. Nichts läuft von selbst.
// 60.4 bis 60.7 bleiben unverändert.
// 30.11.2026 (Marko: „wenn wir von oben scrollen, dass es dann zur Seite weiter geht“, Fassung A): Am Rechner bleibt
// die Kartenreihe beim Herunterscrollen stehen, und das Scrollen schiebt die Karten gleichmäßig nach links (1 px runter =
// 1 px seitwärts). Nach der letzten Karte löst sie sich, die Seite läuft weiter. Pfeile, Punkte, Ziehen, Trackpad und
// Pfeiltasten bewegen dann den Scrollweg mit. Bei „weniger Bewegung“ und wenn die Reihe nicht in den Bildschirm passt
// (z. B. aufgeklappter Vergleich), bleibt die normale Galerie.
// 30.11.2026 (Marko: „bei mobile soll das auch funktionieren“): auch am Handy. Die Karten sind dort höher als manche
// Bildschirme; beim Anheften werden sie deshalb als Ganzes passend verkleinert (CSS zoom, höchstens auf 70 %). Gemessen
// wird an der kleinen Bildschirmhöhe (100svh), damit das Ein- und Ausblenden der Browserleiste nichts verspringen lässt.
// Seitliches Wischen auf der Reihe schiebt dann ebenfalls den Scrollweg.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as TastenEreignis, type PointerEvent as ZeigerEreignis } from "react";
import { START_URL } from "@/startseite/nachbau/basis";
import { kl } from "@/startseite/nachbau/rampTakt";
import { Werkzeuge } from "@/startseite/matchunt/s60-3-plattform/Werkzeuge";
import { Aufnahme, Suche, UnterschriftKurz } from "../pf4-plattform/Plattform4";
import { BereicheKarte } from "./BereicheKarte";
import { Vergleich } from "../pf4-plattform/Vergleich";
import { useTx } from "@/startseite/website/uebersetzen";
import "./pf8.css";

// Reihenfolge 30.11.2026 (Marko): Vergleich an zweiter Stelle, danach die Werkzeuge.
const KARTEN = [
  // 12.12.2026 (Marko): bisherige Karte plus eingelesene Anzeige, Fortschritt, Gehalt mit einem Klick und was danach passiert.
  // (Ein Versuch mit fünf getrennten Bildern war schlechter und ist wieder raus.)
  { name: "Aufnahme", karte: <Aufnahme mehr />, breit: false },
  { name: "Vergleich", karte: <Vergleich />, breit: true },
  { name: "Werkzeuge", karte: <Werkzeuge />, breit: false },
  // 10.12.2026 (Marko): „Bis zur Unterschrift“ steckt jetzt unten in „Wer sucht“; an ihrer Stelle die Bereiche.
  { name: "Wer sucht", karte: <Suche unten={<UnterschriftKurz />} />, breit: false },
  { name: "Bereiche", karte: <BereicheKarte />, breit: false },
];

const Pfeil = ({ zurueck }: { zurueck?: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" style={zurueck ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function PlattformGalerie() {
  const tx = useTx();
  const flaeche = useRef<HTMLDivElement>(null);
  const [da, setDa] = useState(0);
  const N = KARTEN.length;
  const bahn = useRef<HTMLDivElement>(null);
  const kleber = useRef<HTMLDivElement>(null);
  const steuer = useRef<HTMLDivElement>(null);
  const [haft, setHaft] = useState<{ hoehe: number; oben: number; zoom: number; kh: number; handy: boolean } | null>(null);
  const angeheftet = useRef(false);
  // Höhe der Reihe ohne Verkleinerung, und ob gerade verkleinert angeheftet ist (sonst schaltet die Messung hin und her).
  const kleberNatuerlich = useRef(0);
  const verkleinert = useRef(false);
  const mass = useRef({ weg: 0, oben: 0 });
  const natuerlich = useRef(0); // Kartenhöhe ohne Anheften (Handy: alle so hoch wie die längste)

  // Abstand links = Innenabstand der Reihe (scroll-padding liefert im Browser nur die Formel, nicht die Pixel).
  const rand = () => (flaeche.current ? parseFloat(getComputedStyle(flaeche.current).paddingLeft) || 0 : 0);
  const plaetze = () => Array.from(flaeche.current?.children ?? []) as HTMLElement[];

  // Welche Karte steht gerade vorn? Die, deren linke Kante am nächsten am Rand liegt; ganz rechts zählt die letzte.
  const vorn = () => {
    const f = flaeche.current;
    if (!f) return 0;
    const r = rand();
    let beste = 0;
    let abstand = Infinity;
    plaetze().forEach((el, i) => {
      const d = Math.abs(el.offsetLeft - f.scrollLeft - r);
      if (d < abstand) { abstand = d; beste = i; }
    });
    return f.scrollLeft + f.clientWidth >= f.scrollWidth - 4 ? N - 1 : beste;
  };
  // Ziel des letzten Klicks: Wer schnell zweimal „weiter“ drückt, während die Reihe noch gleitet, springt trotzdem
  // genau eine Karte weiter. Sobald die Reihe steht, gilt wieder die Karte vorn.
  const ziel = useRef<number | null>(null);
  useEffect(() => {
    const f = flaeche.current;
    if (!f) return;
    let ruhe = 0;
    const scroll = () => {
      setDa(ziel.current ?? vorn());
      window.clearTimeout(ruhe);
      ruhe = window.setTimeout(() => { ziel.current = null; setDa(vorn()); }, 160);
    };
    f.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    setDa(vorn());
    return () => { f.removeEventListener("scroll", scroll); window.removeEventListener("resize", scroll); window.clearTimeout(ruhe); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Angeheftet: Wie weit ist die Bahn schon durchgescrollt? Daraus folgt die Stellung der Reihe.
  const folgen = () => {
    const b = bahn.current;
    const f = flaeche.current;
    if (!angeheftet.current || !b || !f) return;
    const { weg, oben } = mass.current;
    const anteil = Math.min(Math.max((oben - b.getBoundingClientRect().top) / weg, 0), 1);
    f.scrollLeft = anteil * weg;
  };
  // Kleine Bildschirmhöhe (100svh): bleibt gleich, wenn am Handy die Browserleiste ein- und ausfährt.
  const kleineHoehe = () => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
    const h = probe.offsetHeight;
    probe.remove();
    return h || window.innerHeight;
  };
  // Anheften? Mit Maus (ab 768 px Breite), wenn die Reihe in den Bildschirm passt. Sonst (Handy, Tablet, niedriges Fenster)
  // verkleinert, wenn sie auf mindestens 70 % passt. 30.11.2026: vorher erst ab 1001 px, dazwischen glitt nichts mit.
  const messen = () => {
    const f = flaeche.current;
    const k = kleber.current;
    if (!f || !k) return;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rechner = window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)").matches;
    if (!angeheftet.current) natuerlich.current = Math.max(0, ...plaetze().map((p) => p.offsetHeight));
    if (!angeheftet.current || !verkleinert.current) kleberNatuerlich.current = k.offsetHeight;
    const weg = f.scrollWidth - f.clientWidth;
    // Stehende Kopfzeile der Website (Rahmen mit Kopf, .mw-kopf-halter): Die Reihe klebt darunter, nicht dahinter.
    const kopfEl = document.querySelector<HTMLElement>(".mw-kopf-halter");
    const kopf = kopfEl && getComputedStyle(kopfEl).position === "sticky" ? Math.round(kopfEl.getBoundingClientRect().height) : 0;
    let an = false;
    let zoom = 1;
    let hoch = window.innerHeight;
    let klein = false;
    if (!ruhig && weg > 0 && rechner && kleberNatuerlich.current + 40 <= hoch - kopf) {
      an = true;
    } else if (!ruhig && weg > 0 && natuerlich.current > 0) {
      klein = true;
      hoch = kleineHoehe();
      const frei = hoch - kopf - (steuer.current?.offsetHeight ?? 0) - 8 - 12 - 16; // Polster der Reihe und etwas Luft
      zoom = Math.min(1, Math.round((frei / natuerlich.current) * 1000) / 1000);
      an = zoom >= 0.7 && !f.querySelector(".pf4-vgl.offen"); // aufgeklappter Vergleich passt nie in den Bildschirm
    }
    const hoehe = k.offsetHeight;
    const oben = kopf + Math.max(0, Math.round((hoch - kopf - hoehe) / 2));
    mass.current = { weg, oben };
    angeheftet.current = an;
    verkleinert.current = an && klein;
    setHaft((alt) => {
      const neu = an ? { hoehe: hoehe + weg, oben, zoom, kh: natuerlich.current, handy: klein } : null;
      const gleich = alt && neu && alt.hoehe === neu.hoehe && alt.oben === neu.oben && alt.zoom === neu.zoom && alt.kh === neu.kh && alt.handy === neu.handy;
      return gleich || (!alt && !neu) ? alt : neu;
    });
    folgen();
  };
  useEffect(() => {
    const k = kleber.current;
    const f = flaeche.current;
    if (!k || !f) return;
    const beobachter = new ResizeObserver(() => messen());
    beobachter.observe(k);
    window.addEventListener("resize", messen);
    window.addEventListener("scroll", folgen, { passive: true });
    // Trackpad seitlich über der angehefteten Reihe: in den Scrollweg der Seite umleiten.
    const rad = (e: WheelEvent) => {
      if (!angeheftet.current || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      window.scrollBy({ top: e.deltaX, behavior: "instant" as ScrollBehavior });
    };
    f.addEventListener("wheel", rad, { passive: false });
    messen();
    return () => {
      beobachter.disconnect();
      window.removeEventListener("resize", messen);
      window.removeEventListener("scroll", folgen);
      f.removeEventListener("wheel", rad);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const geh = (i: number) => {
    const f = flaeche.current;
    const n = Math.max(0, Math.min(N - 1, i));
    const el = plaetze()[n];
    if (!f || !el) return;
    ziel.current = n;
    setDa(n);
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const links = Math.max(0, el.offsetLeft - rand());
    if (angeheftet.current && bahn.current) {
      const { weg, oben } = mass.current;
      const y = window.scrollY + bahn.current.getBoundingClientRect().top - oben + Math.min(links, weg);
      window.scrollTo({ top: y, behavior: (ruhig ? "instant" : "smooth") as ScrollBehavior });
      return;
    }
    f.scrollTo({ left: links, behavior: (ruhig ? "instant" : "smooth") as ScrollBehavior });
  };
  const schritt = (d: number) => geh((ziel.current ?? vorn()) + d);

  // Ziehen mit der Maus wie Wischen am Handy (30.11.2026, Marko: „einfach wie auf dem Handy zur Seite wischen“).
  // Erst ab 5 px Bewegung gilt es als Ziehen, damit Klicks auf Knöpfe in den Karten (Umschalter) normal gehen.
  // Beim Loslassen rastet die nächste Karte ein; wer deutlich zieht, kommt mindestens eine Karte weiter.
  const zug = useRef<{ x: number; links: number; seite: number; start: number; id: number; bewegt: boolean } | null>(null);
  const geradeGezogen = useRef(false);
  const [zieht, setZieht] = useState(false);
  const runter = (e: ZeigerEreignis<HTMLDivElement>) => {
    const f = flaeche.current;
    const maus = e.pointerType === "mouse";
    if (!f || (maus && e.button !== 0) || (!maus && !angeheftet.current)) return; // Finger nur angeheftet, sonst wischt der Browser selbst
    zug.current = { x: e.clientX, links: f.scrollLeft, seite: window.scrollY, start: vorn(), id: e.pointerId, bewegt: false };
    if (maus && !(e.target as HTMLElement).closest("button, a, input")) e.preventDefault(); // kein Markieren von Text
  };
  const bewegen = (e: ZeigerEreignis<HTMLDivElement>) => {
    const f = flaeche.current;
    const z = zug.current;
    if (!f || !z) return;
    const dx = e.clientX - z.x;
    if (!z.bewegt) {
      if (Math.abs(dx) < 5) return;
      z.bewegt = true;
      ziel.current = null;
      f.setPointerCapture(z.id);
      setZieht(true);
    }
    if (angeheftet.current) window.scrollTo({ top: z.seite - dx, behavior: "instant" as ScrollBehavior });
    else f.scrollLeft = z.links - dx;
  };
  const loslassen = (e: ZeigerEreignis<HTMLDivElement>) => {
    const z = zug.current;
    zug.current = null;
    if (!z?.bewegt) return;
    const dx = e.clientX - z.x;
    geradeGezogen.current = true;
    window.setTimeout(() => { geradeGezogen.current = false; }, 0);
    setZieht(false);
    let n = vorn();
    if (n === z.start && Math.abs(dx) > 50) n = z.start + (dx < 0 ? 1 : -1);
    geh(n);
  };

  const taste = (e: TastenEreignis<HTMLDivElement>) => {
    if (!angeheftet.current || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    e.preventDefault();
    schritt(e.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <section className="s602 pf8">
      <div className="mu-wrap">
        <h2 className="mu-h2 s602-h2">{tx("Ihr Arbeitsplatz für jede Besetzung.")}</h2>
        <p className="pf4-unter">{tx("Eine Plattform für alles: Anzeige hochladen, Headhunter suchen lassen, Kandidaten ansehen, Interviews planen, Feedback geben, Vertrag schicken.")}</p>
        <div className="s602-knoepfe">
          <a className="mu-knopf" href={START_URL}>{tx("Stelle beschreiben")}</a>
          <a className="mu-knopf s602-zweit" href="#pf8-ablauf">{tx("Ablauf ansehen")}</a>
        </div>
      </div>
      <div ref={bahn} className="pf8-bahn" style={haft ? { height: haft.hoehe } : undefined}>
      <div ref={kleber} className={kl("pf8-kleber", haft && "an", haft?.handy && "handy")}
        style={haft ? ({ "--pf8-oben": `${haft.oben}px`, "--pf8-zoom": haft.zoom, "--pf8-kh": `${haft.kh}px` } as CSSProperties) : undefined}>
      <div ref={flaeche} id="pf8-ablauf" className={kl("pf8-flaeche", zieht && "zieht")} tabIndex={0} role="region" aria-label={tx("Die Plattform in fünf Karten, seitlich blättern")}
        onPointerDown={runter} onPointerMove={bewegen} onPointerUp={loslassen} onPointerCancel={loslassen} onKeyDown={taste}
        onClickCapture={(e) => { if (geradeGezogen.current) { e.preventDefault(); e.stopPropagation(); } }}>
        {KARTEN.map((k) => (
          <div key={k.name} className={kl("pf8-platz", k.breit && "breit")}>{k.karte}</div>
        ))}
      </div>
      <div ref={steuer} className="mu-wrap pf8-steuer">
        <div className="pf8-punkte">
          {KARTEN.map((k, i) => (
            <button key={k.name} type="button" className={kl(i === da && "da")} aria-label={tx("Karte {n} von {g}: {name}", { n: i + 1, g: N, name: tx(k.name) })} aria-current={i === da ? "true" : undefined} onClick={() => geh(i)} />
          ))}
        </div>
        <div className="pf8-pfeile">
          <button type="button" aria-label={tx("Vorherige Karte")} disabled={da === 0} onClick={() => schritt(-1)}><Pfeil zurueck /></button>
          <button type="button" aria-label={tx("Nächste Karte")} disabled={da === N - 1} onClick={() => schritt(1)}><Pfeil /></button>
        </div>
      </div>
      </div>
      </div>
      <div className="mu-wrap"><p className="mu-klein s602-note">{tx("Beispiel, keine echten Daten.")}</p></div>
    </section>
  );
}
