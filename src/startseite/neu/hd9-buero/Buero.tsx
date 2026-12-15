// Neue Sektion HD9 „Dein Büro ist eingerichtet“ (Für Headhunter, 02.12.2026): Fassung von Plattform 60.8 „Galerie“
// (neu/pf8-galerie) mit Inhalten für Headhunter. Aussehen, Maße, Abstände und Bewegung wie 60.8: blaues Feld mit
// Überschrift, Zeile und zwei Knöpfen, darunter fünf Karten nebeneinander (560 px, die nächste schaut heraus), Pfeile,
// Punkte, Wischen und Ziehen mit Einrasten, Pfeiltasten; am Rechner bleibt die Reihe beim Scrollen stehen und gleitet
// seitwärts, am Handy verkleinert angeheftet. Jede Karte zeigt ein kleines App-Fenster mit eigenem Ablauf (läuft, wenn
// die Karte ins Bild kommt), gebaut aus den Bausteinen von 60.2/60.4 (s602.css, pf4.css, s603.css), hier als hd9- kopiert.
// Karten: Stellen für dich · Deine Kandidatenakte · Das geführte Gespräch · Deine Termine · Heute zu tun.
// Die Vergleichs-Karte von 60.8 entfällt, darum gibt es keine breite Karte mehr.
// Alle Daten sind Beispiele („Beispiel, keine echten Daten.“ unter der Sektion).
// Offene Prüfpunkte:
// - Honorare: 90.000 € → 13.500 € ist das bestätigte Beispiel; 12.000 € in der zweiten Stelle ist ein weiteres
//   Beispiel (15 % von 80.000 €). Falls nur das bestätigte Beispiel stehen soll, dort „Dein Honorar“ ohne Zahl zeigen.
// - Reiter der Kandidatenakte (Profil, Lebenslauf, Gespräch, Einschätzung, Termine) und Fragen im Gesprächsleitfaden
//   mit der App abgleichen.
// - Stand je Funktion (P8): Lebenslauf auslesen, LinkedIn-Profiltext, Terminseite zum Outlook-Kalender, Teams-Link,
//   Aufgaben für heute; Texte der Knöpfe („Suche übernehmen“, „Gespräch starten“) wie in der App?
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as TastenEreignis, type PointerEvent as ZeigerEreignis, type ReactNode, type RefObject } from "react";
import { BEWERBEN_URL, HH_ANMELDEN_URL, useSichtbar } from "@/startseite/nachbau/basis";
import { kl, useSchritte } from "@/startseite/nachbau/rampTakt";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd9.css";

/* ------------------------------------------------------------------ Bausteine (wie Karte, Haken, Person in 60.2) */

/** `titel` kommt schon übersetzt (tx beim Aufrufer). */
function Karte({ titel, children, innenRef, weg }: { titel: string; children: ReactNode; innenRef: RefObject<HTMLElement | null>; weg: boolean }) {
  return (
    <article className="hd9-k" ref={innenRef}>
      <h3 className="hd9-kt">{titel}</h3>
      <div className={kl("hd9-bild", weg && "weg")} aria-hidden="true">{children}</div>
    </article>
  );
}
const Haken = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
    <path d="m2.5 6.3 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
/** Kandidatin oder Kandidat: immer das Personen-Zeichen, kein Foto. */
const Person = () => (
  <span className="hd9-person">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9.2" r="4" /><path d="M4 22c0-4.6 3.6-7.4 8-7.4s8 2.8 8 7.4z" /></svg>
  </span>
);
const Blatt = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6" /></svg>;
const Zeilen = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 10h16M4 14h11M4 18h8" /></svg>;
const Logo = ({ name }: { name: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <span className="hd9-logo"><img src={`/logos/werkzeuge/${name}.svg`} alt="" /></span>
);

/* ------------------------------------------------------------------ 1 · Stellen für dich */
// Wie „Sie sehen, wer für Ihre Stelle sucht“: oben die Stelle (anonym, mit deinem Honorar), darunter blasser eine zweite.
// 0 Stelle · 1–4 die Felder kommen dazu · 5 Knopf bereit · 6 drücken · 7 übernommen, Unterlagen da (stehen lassen) · 8 blasser
const TAKT_1 = [900, 700, 700, 700, 1000, 900, 900, 2800, 500] as const;
const STELLE_FELDER: [string, string][] = [["Jahresgehalt", "90.000 €"], ["Dein Anteil", "15 % vom Jahresgehalt"], ["Fällig", "wenn eingestellt wird"], ["Rechnung und Inkasso", "übernimmt Matchunt"]];
export function Stellen() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_1, 7);
  const fest = s >= 7;
  return (
    <Karte titel={tx("Stellen für dich")} innenRef={ref} weg={s === 8}>
      <div className="hd9-app">
        <div className="hd9-jobkopf">
          <span>
            <strong className="hd9-titel">{tx("Leitung Controlling")}</strong>
            <small>{fest ? tx("Festanstellung · Hybrid · übernommen") : tx("Festanstellung · Hybrid · Firma anonym")}</small>
          </span>
          <span className="hd9-honorar"><small>{tx("Dein Honorar")}</small><b>{tx("13.500 €")}</b></span>
        </div>
        <dl className="hd9-felder">
          {STELLE_FELDER.map(([n, w], i) => (
            <div key={n}>
              <dt>{tx(n)}</dt>
              <dd className={kl("hd9-ein", s >= i + 1 && "an")}>{tx(w)}</dd>
            </div>
          ))}
        </dl>
        <p className={kl("hd9-hinweis hd9-ein", fest && "an")}>
          <b>{tx("Für dich bereit:")}</b> {tx("Briefing, Anzeige ohne Firmennamen, Entwürfe für die erste Nachricht, Gesprächsleitfaden")}
        </p>
        <span className={kl("hd9-knopf", s >= 5 && !fest && "bereit", s === 6 && "druck", fest && "fest")}>{fest ? tx("Suche übernommen") : tx("Suche übernehmen")}</span>
      </div>
      <div className="hd9-app hd9-ruhig">
        <div className="hd9-jobkopf">
          <span><strong className="hd9-titel">{tx("Vertriebsleitung")}</strong><small>{tx("Festanstellung · Vor Ort · Firma anonym")}</small></span>
          <span className="hd9-honorar"><small>{tx("Dein Honorar")}</small><b>{tx("12.000 €")}</b></span>
        </div>
      </div>
    </Karte>
  );
}

/* ------------------------------------------------------------------ 2 · Deine Kandidatenakte */
// Wie „Aufnahme aus Ihrer Anzeige“: Lebenslauf hochladen und LinkedIn-Profiltext einfügen, die Felder füllen sich.
// 0 leer · 1 Lebenslauf wird ausgelesen · 2–4 Felder aus dem Lebenslauf · 5 Profiltext eingefügt · 6 Hinweis, Knopf (stehen) · 7 blasser
const TAKT_2 = [900, 1100, 750, 750, 750, 1100, 2800, 500] as const;
const REITER = ["Profil", "Lebenslauf", "Gespräch", "Einschätzung", "Termine"];
const AKTE: [string, string, string, number][] = [
  ["Aktuelle Rolle", "Leiterin Controlling", "aus dem Lebenslauf", 2],
  ["Branche", "Maschinenbau", "aus dem Lebenslauf", 3],
  ["Ausbildung", "Betriebswirtschaft", "aus dem Lebenslauf", 4],
  ["Kenntnisse", "SAP, Konzernabschluss", "aus dem Profiltext", 5],
];
export function Akte() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_2, 6);
  const lebenslauf = s >= 4 ? "fertig" : s >= 1 ? "an" : null;
  return (
    <Karte titel={tx("Deine Kandidatenakte")} innenRef={ref} weg={s === 7}>
      <div className="hd9-app">
        <div className="hd9-etappen">{REITER.map((e, i) => <span key={e} className={kl(i === 0 && "da")}>{tx(e)}</span>)}</div>
        <strong className="hd9-titel">{tx("Kandidatin 1")}</strong>
        <div className="hd9-quellen">
          <span className={kl("hd9-quelle", lebenslauf)}>
            <Blatt />
            <span>
              <b>{s >= 1 ? tx("Lebenslauf.pdf") : tx("Lebenslauf hochladen")}</b>
              <small>{s >= 4 ? tx("ausgelesen") : s >= 1 ? tx("wird ausgelesen …") : tx("PDF oder Word")}</small>
            </span>
          </span>
          <span className={kl("hd9-quelle", s >= 5 && "fertig")}>
            <Zeilen />
            <span>
              <b>{tx("LinkedIn-Profiltext")}</b>
              <small>{s >= 5 ? tx("eingefügt und ausgelesen") : tx("einfügen")}</small>
            </span>
          </span>
        </div>
        <p className={kl("hd9-hinweis hd9-oben hd9-ein", s >= 6 && "an")}>{tx("Aus Lebenslauf und Profiltext übernommen")} · <b>{tx("bitte prüfen")}</b></p>
        <dl className="hd9-felder">
          {AKTE.map(([n, w, quelle, ab]) => (
            <div key={n}>
              <dt>{tx(n)} <span className={kl("hd9-ein", s >= ab && "an")}>· {tx(quelle)}</span></dt>
              <dd className={kl("hd9-ein", s >= ab && "an")}>{tx(w)}</dd>
            </div>
          ))}
          <div>
            <dt>{tx("Wechselgrund")}</dt>
            <dd className="hd9-fehlt">{s >= 6 ? tx("fürs Gespräch") : tx("fehlt noch")}</dd>
          </div>
        </dl>
        <span className={kl("hd9-knopf", s >= 6 && "bereit")}>{tx("Gespräch vorbereiten")}</span>
      </div>
    </Karte>
  );
}

/* ------------------------------------------------------------------ 3 · Das geführte Gespräch */
// Wie „Vom Angebot zur Unterschrift“: Fragen aus dem Gesprächsleitfaden bekommen nacheinander ihren Haken, die Notizen wachsen.
// 0 bereit · 1–4 je eine Frage dran, dann abgehakt · 5 alles abgehakt, Knopf (stehen lassen) · 6 blasser
const TAKT_3 = [900, 1200, 1200, 1200, 1200, 2800, 500] as const;
const FRAGEN = ["Heutige Rolle und Team", "Grund für einen Wechsel", "Gehaltswunsch", "Kündigungsfrist"];
export function Gespraech() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_3, 5);
  const fertig = s >= 5;
  return (
    <Karte titel={tx("Das geführte Gespräch")} innenRef={ref} weg={s === 6}>
      <div className="hd9-app">
        <div className="hd9-jobkopf hd9-mitte">
          <span className="hd9-wer"><Person /><span><strong className="hd9-titel">{tx("Kandidatin 1")}</strong><small>{tx("Leitung Controlling")}</small></span></span>
          <em className="hd9-stand wechsel" key={fertig ? "fertig" : s > 0 ? "laeuft" : "bereit"}>{fertig ? tx("Notizen gespeichert") : s > 0 ? tx("Im Gespräch") : tx("Bereit")}</em>
        </div>
        <small className="hd9-oben">{tx("Fragen aus dem Gesprächsleitfaden")}</small>
        <ol className="hd9-staende">
          {FRAGEN.map((f, i) => (
            <li key={f} className={kl(s >= i + 2 && "ok", s === i + 1 && "dran")}><i><Haken /></i>{tx(f)}</li>
          ))}
        </ol>
        <div className="hd9-block">
          <small>{tx("Notizen")}</small>
          <u className={kl("hd9-ein", s >= 2 && "an")} />
          <u className={kl("hd9-ein", s >= 3 && "an")} style={{ width: "78%" }} />
          <u className={kl("hd9-ein", s >= 4 && "an")} style={{ width: "56%" }} />
        </div>
        <span className={kl("hd9-knopf", fertig && "bereit")}>{tx("Einschätzung schreiben")}</span>
      </div>
    </Karte>
  );
}

/* ------------------------------------------------------------------ 4 · Deine Termine */
// Wie „Interviews mit Terminvorschlag“: Die Terminseite zeigt freie Zeiten aus deinem Outlook-Kalender; die Kandidatin
// wählt, der Termin steht im Kalender, mit Teams-Link.
// 0 Zeiten · 1 gewählt · 2 bereit · 3 drücken · 4 Termin steht, Eintrag im Kalender (stehen lassen) · 5 blasser
const TAKT_4 = [1000, 1100, 1000, 900, 2800, 500] as const;
const ZEITEN = [["Di", "10:00"], ["Mi", "14:30"], ["Do", "09:00"]];
export function Termine() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_4, 4);
  const gewaehlt = s >= 1;
  const fest = s >= 4;
  return (
    <Karte titel={tx("Deine Termine")} innenRef={ref} weg={s === 5}>
      <div className="hd9-app">
        <div className="hd9-jobkopf hd9-mitte">
          <span className="hd9-wer"><Person /><span><strong className="hd9-titel">{tx("Terminseite · Kandidatin 1")}</strong><small>{tx("Freie Zeiten aus deinem Outlook-Kalender")}</small></span></span>
        </div>
        <div className="hd9-termine">
          {ZEITEN.map(([tag, zeit], i) => (
            <div key={tag} className={kl(gewaehlt && i === 1 && "wahl", fest && i !== 1 && "blass")}>
              <b>{tx(tag)}</b><span>{tx("{z} Uhr", { z: zeit })}</span>
              {i === 1 && <i className={kl("hd9-ein", fest && "an")}><Haken /></i>}
            </div>
          ))}
        </div>
        <span className={kl("hd9-knopf", gewaehlt && "bereit", s === 3 && "druck", fest && "fest")}>{fest ? tx("Termin steht") : tx("Termin bestätigen")}</span>
      </div>
      <div className="hd9-app">
        <div className="hd9-kal">
          <Logo name="outlook" />
          <span><b>{tx("Outlook-Kalender")}</b><small>{tx("Belegte Zeiten bietet die Terminseite nicht an.")}</small></span>
        </div>
        <div className={kl("hd9-eintrag hd9-ein", fest && "an")}>
          <span><b>{tx("Gespräch mit Kandidatin 1")}</b><small>{tx("Mi, 14:30 Uhr · Teams-Link ist im Termin")}</small></span>
          <Logo name="teams" />
        </div>
      </div>
    </Karte>
  );
}

/* ------------------------------------------------------------------ 5 · Heute zu tun */
// Aufgaben für heute, jede mit ihrem Knopf; nacheinander gedrückt und abgehakt, der Balken oben füllt sich.
// 0 offen · 1 drücken · 2 erledigt · 3 drücken · 4 erledigt · 5 drücken · 6 erledigt (stehen lassen) · 7 blasser
const TAKT_5 = [1000, 700, 1000, 700, 1000, 700, 2800, 500] as const;
const AUFGABEN: [string, string, string][] = [
  ["Erste Nachricht an Kandidatin 3", "Entwurf liegt bereit", "Senden"],
  ["Gespräch mit Kandidatin 1", "14:30 Uhr · Teams", "Öffnen"],
  ["Einschätzung zu Kandidat 2", "Vertriebsleitung", "Schreiben"],
  ["Lebenslauf von Kandidat 4 prüfen", "ausgelesen, bitte prüfen", "Prüfen"],
  ["Briefing zur neuen Suche lesen", "Leitung Controlling", "Lesen"],
];
export function Heute() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_5, 6);
  const erledigt = Math.floor(Math.min(s, 6) / 2);
  const gedrueckt = s % 2 === 1 && s < 7 ? (s - 1) / 2 : -1;
  return (
    <Karte titel={tx("Heute zu tun")} innenRef={ref} weg={s === 7}>
      <div className="hd9-app">
        <div className="hd9-jobkopf">
          <span><strong className="hd9-titel">{tx("Aufgaben für heute")}</strong><small>{tx("Aus deinen Suchen")}</small></span>
        </div>
        <div className="hd9-weg">{AUFGABEN.map(([a], i) => <i key={a} className={kl(i < erledigt && "an")} />)}</div>
        <ul className="hd9-aufgaben">
          {AUFGABEN.map(([a, wo, knopf], i) => (
            <li key={a} className={kl(i < erledigt && "ok", i === gedrueckt && "druck")}>
              <i><Haken /></i>
              <span><b>{tx(a)}</b><small>{tx(wo)}</small></span>
              <em>{i < erledigt ? tx("Erledigt") : tx(knopf)}</em>
            </li>
          ))}
        </ul>
      </div>
    </Karte>
  );
}

/* ------------------------------------------------------------------ Galerie (wie 60.8) */

const KARTEN = [
  { name: "Stellen für dich", karte: <Stellen /> },
  { name: "Deine Kandidatenakte", karte: <Akte /> },
  { name: "Das geführte Gespräch", karte: <Gespraech /> },
  { name: "Deine Termine", karte: <Termine /> },
  { name: "Heute zu tun", karte: <Heute /> },
];

const Pfeil = ({ zurueck }: { zurueck?: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" style={zurueck ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function Buero() {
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
  // verkleinert, wenn sie auf mindestens 70 % passt.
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
      an = zoom >= 0.7;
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

  // Ziehen mit der Maus wie Wischen am Handy. Erst ab 5 px Bewegung gilt es als Ziehen, damit Klicks normal gehen.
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
    <section className="hd9">
      <div className="mu-wrap">
        <h2 className="mu-h2 hd9-h2">{tx("Dein Büro ist eingerichtet.")}</h2>
        <p className="hd9-unter">{tx("Stellen, Kandidaten, Gespräche, Termine und Verdienst an einem Ort.")}</p>
        <div className="hd9-knoepfe">
          <a className="mu-knopf" href={BEWERBEN_URL}>{tx("Als Headhunter bewerben")}</a>
          <a className="mu-knopf hd9-zweit" href={HH_ANMELDEN_URL}>{tx("Anmelden")}</a>
        </div>
      </div>
      <div ref={bahn} className="hd9-bahn" style={haft ? { height: haft.hoehe } : undefined}>
      <div ref={kleber} className={kl("hd9-kleber", haft && "an", haft?.handy && "handy")}
        style={haft ? ({ "--hd9-oben": `${haft.oben}px`, "--hd9-zoom": haft.zoom, "--hd9-kh": `${haft.kh}px` } as CSSProperties) : undefined}>
      <div ref={flaeche} className={kl("hd9-flaeche", zieht && "zieht")} tabIndex={0} role="region" aria-label={tx("Dein Büro in fünf Karten, seitlich blättern")}
        onPointerDown={runter} onPointerMove={bewegen} onPointerUp={loslassen} onPointerCancel={loslassen} onKeyDown={taste}
        onClickCapture={(e) => { if (geradeGezogen.current) { e.preventDefault(); e.stopPropagation(); } }}>
        {KARTEN.map((k) => (
          <div key={k.name} className="hd9-platz">{k.karte}</div>
        ))}
      </div>
      <div ref={steuer} className="mu-wrap hd9-steuer">
        <div className="hd9-punkte">
          {KARTEN.map((k, i) => (
            <button key={k.name} type="button" className={kl(i === da && "da")} aria-label={tx("Karte {n} von {g}: {name}", { n: i + 1, g: N, name: tx(k.name) })} aria-current={i === da ? "true" : undefined} onClick={() => geh(i)} />
          ))}
        </div>
        <div className="hd9-pfeile">
          <button type="button" aria-label={tx("Vorherige Karte")} disabled={da === 0} onClick={() => schritt(-1)}><Pfeil zurueck /></button>
          <button type="button" aria-label={tx("Nächste Karte")} disabled={da === N - 1} onClick={() => schritt(1)}><Pfeil /></button>
        </div>
      </div>
      </div>
      </div>
      <div className="mu-wrap"><p className="mu-klein hd9-note">{tx("Beispiel, keine echten Daten.")}</p></div>
    </section>
  );
}
