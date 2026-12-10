// Die vier Zeichen der vier Schritte, selbst gezeichnet. Jedes baut sich Strich für Strich auf, wie mit Tinte.
// Benutzt von Sektion 6 (groß, in einer Reihe) und Sektion 7 (klein, im Satz).
import { useState, type CSSProperties } from "react";
import "./s06.css";

export type ZeichenArt = "stelle" | "suche" | "kennen" | "einstellen" | "gespraech" | "profil" | "termin"
  // Bereiche der Headhunter-Seite (03.12.2026)
  | "zahnrad" | "kurve" | "muenze" | "bildschirm" | "paket" | "megafon" | "krone" | "bank"
  // Bereiche der Plattform-Galerie (10.12.2026): Medizin und Pharma, Recht und Compliance
  | "kreuz" | "waage";

// w = eigene Strichstärke (wahlweise; ohne Angabe die übliche)
type Teil = { d: string; b: number; dauer: number; w?: number } | { punkt: [number, number, number]; b: number };

// Feld 96 × 96. b = Beginn in ms, dauer = Zeichendauer in ms.
const FORMEN: Record<ZeichenArt, Teil[]> = {
  // Ein Blatt mit zwei Zeilen: die Anzeige.
  stelle: [
    { d: "M54 13H25V83H72V31Z", b: 0, dauer: 800 },
    { d: "M37 47H60", b: 700, dauer: 260 },
    { d: "M37 63H52", b: 900, dauer: 220 },
  ],
  // Eine Lupe, in der jemand gefunden ist.
  suche: [
    { d: "M59 59A25 25 0 1 1 59.5 58.5", b: 0, dauer: 700 },
    { d: "M60 60L82 82", b: 640, dauer: 280 },
    { punkt: [41, 41, 6], b: 900 },
  ],
  // Zwei Personen einander gegenüber.
  kennen: [
    { punkt: [28, 30, 10], b: 0 },
    { d: "M13 80C13 64 18 54 28 54S43 64 43 80", b: 180, dauer: 420 },
    { punkt: [68, 30, 10], b: 520 },
    { d: "M53 80C53 64 58 54 68 54S83 64 83 80", b: 700, dauer: 420 },
  ],
  // Für den Kunden-Einstieg (23.11.2026): eine Sprechblase mit drei Punkten – das Gespräch des Headhunters.
  gespraech: [
    { d: "M22 22H74Q84 22 84 32V58Q84 68 74 68H46L28 82V68H22Q12 68 12 58V32Q12 22 22 22Z", b: 0, dauer: 900 },
    { punkt: [34, 45, 5], b: 820 },
    { punkt: [48, 45, 5], b: 920 },
    { punkt: [62, 45, 5], b: 1020 },
  ],
  // Eine Karte mit Person und zwei Zeilen – die Vorstellung.
  profil: [
    { d: "M16 20H80V76H16Z", b: 0, dauer: 820 },
    { punkt: [36, 40, 7], b: 680 },
    { d: "M25 64C25 56 30 52 36 52S47 56 47 64", b: 780, dauer: 300 },
    { d: "M57 40H70", b: 960, dauer: 200 },
    { d: "M57 56H67", b: 1060, dauer: 180 },
  ],
  // Ein Kalenderblatt mit Haken – der Interview-Termin.
  termin: [
    { d: "M16 26H80V80H16Z", b: 0, dauer: 820 },
    { d: "M16 42H80", b: 680, dauer: 260 },
    { d: "M34 16V32", b: 820, dauer: 160 },
    { d: "M62 16V32", b: 900, dauer: 160 },
    { d: "M36 61L45 70L61 53", b: 1040, dauer: 320 },
  ],
  // Eine Unterschrift auf der Linie.
  einstellen: [
    { d: "M12 62C16 44 22 16 30 16C38 16 30 62 38 62C45 62 44 40 51 40C57 40 53 58 60 58C66 58 66 46 72 46C77 46 78 52 84 48", b: 0, dauer: 900 },
    { d: "M14 80H82", b: 860, dauer: 300 },
  ],
  // ── Bereiche (03.12.2026): Technik, Vertrieb, Finanzen, IT, Einkauf und Logistik, Marketing, Geschäftsführung
  // Zwei Zahnräder, die ineinandergreifen (10.12.2026, Marko: Variante 2 statt Kreis mit Strahlen, der wie eine Sonne
  // aussah). Feinerer Strich, sonst laufen die Zähne in Kachelgröße zusammen.
  zahnrad: [
    { d: "M35.5 34.5L36.2 27.3A27 27 0 0 1 43.8 27.3L44.5 34.5A20 20 0 0 1 50.6 37L56.2 32.4A27 27 0 0 1 61.6 37.8L57 43.4A20 20 0 0 1 59.5 49.5L66.7 50.2A27 27 0 0 1 66.7 57.8L59.5 58.5A20 20 0 0 1 57 64.6L61.6 70.2A27 27 0 0 1 56.2 75.6L50.6 71A20 20 0 0 1 44.5 73.5L43.8 80.7A27 27 0 0 1 36.2 80.7L35.5 73.5A20 20 0 0 1 29.4 71L23.8 75.6A27 27 0 0 1 18.4 70.2L23 64.6A20 20 0 0 1 20.5 58.5L13.3 57.8A27 27 0 0 1 13.3 50.2L20.5 49.5A20 20 0 0 1 23 43.4L18.4 37.8A27 27 0 0 1 23.8 32.4L29.4 37A20 20 0 0 1 35.5 34.5Z", b: 0, dauer: 900, w: 6 },
    { d: "M47 54A7 7 0 1 1 46.9 53.6", b: 820, dauer: 280, w: 6 },
    { d: "M72.6 14.8L75.5 11A16 16 0 0 1 80.3 13.7L78.4 18.2A11.5 11.5 0 0 1 81 22.6L85.8 23.2A16 16 0 0 1 85.8 28.8L81 29.4A11.5 11.5 0 0 1 78.4 33.8L80.3 38.3A16 16 0 0 1 75.5 41L72.6 37.2A11.5 11.5 0 0 1 67.4 37.2L64.5 41A16 16 0 0 1 59.7 38.3L61.6 33.8A11.5 11.5 0 0 1 59 29.4L54.2 28.8A16 16 0 0 1 54.2 23.2L59 22.6A11.5 11.5 0 0 1 61.6 18.2L59.7 13.7A16 16 0 0 1 64.5 11L67.4 14.8A11.5 11.5 0 0 1 72.6 14.8Z", b: 900, dauer: 700, w: 6 },
  ],
  // Medizin und Pharma (10.12.2026): ein Kreuz als Umriss.
  kreuz: [
    { d: "M38 14H58V38H82V58H58V82H38V58H14V38H38Z", b: 0, dauer: 1000 },
  ],
  // Recht und Compliance (10.12.2026): eine Waage mit Säule, Balken und zwei Schalen.
  waage: [
    { d: "M48 20V80", b: 0, dauer: 380 },
    { d: "M32 80H64", b: 320, dauer: 220 },
    { d: "M18 32H78", b: 480, dauer: 380 },
    { d: "M24 32L13 58M24 32L35 58", b: 820, dauer: 260 },
    { d: "M10 58H38A14 11 0 0 1 10 58Z", b: 1020, dauer: 300 },
    { d: "M72 32L61 58M72 32L83 58", b: 1120, dauer: 260 },
    { d: "M58 58H86A14 11 0 0 1 58 58Z", b: 1320, dauer: 300 },
    { punkt: [48, 18, 5], b: 1450 },
  ],
  // Eine Kurve, die steigt, mit Pfeilspitze.
  kurve: [
    { d: "M14 72L38 50L54 62L82 28", b: 0, dauer: 800 },
    { d: "M64 28H82V46", b: 760, dauer: 300 },
  ],
  // Eine Münze mit feinem Euro-Zeichen (Vorschlag A, 03.12.2026).
  muenze: [
    { d: "M84 48A36 36 0 1 1 83.9 47.4", b: 0, dauer: 800, w: 7 },
    { d: "M60 37A13.5 13.5 0 1 0 60 59", b: 720, dauer: 340, w: 5 },
    { d: "M33 44.5H51", b: 1000, dauer: 170, w: 5 },
    { d: "M33 51.5H49", b: 1100, dauer: 170, w: 5 },
  ],
  // Eine Bank: Giebel, vier Säulen, Sockel (Finanzen, 03.12.2026).
  bank: [
    { d: "M14 38L48 16L82 38Z", b: 0, dauer: 560 },
    { d: "M26 48V68", b: 480, dauer: 200 },
    { d: "M41 48V68", b: 600, dauer: 200 },
    { d: "M55 48V68", b: 720, dauer: 200 },
    { d: "M70 48V68", b: 840, dauer: 200 },
    { d: "M14 80H82", b: 1020, dauer: 280 },
  ],
  // Ein Bildschirm mit spitzen Klammern.
  bildschirm: [
    { d: "M14 20H82V66H14Z", b: 0, dauer: 800 },
    { d: "M48 66V82", b: 720, dauer: 150 },
    { d: "M36 82H60", b: 820, dauer: 170 },
    { d: "M40 34L30 43L40 52", b: 940, dauer: 220 },
    { d: "M56 34L66 43L56 52", b: 1080, dauer: 220 },
  ],
  // Ein Paket.
  paket: [
    { d: "M48 14L80 30V66L48 82L16 66V30Z", b: 0, dauer: 900 },
    { d: "M16 30L48 46L80 30", b: 820, dauer: 300 },
    { d: "M48 46V82", b: 1040, dauer: 220 },
  ],
  // Ein Megafon mit Schallbogen.
  megafon: [
    { d: "M16 40H32L64 22V74L32 56H16Z", b: 0, dauer: 900 },
    { d: "M74 36Q84 48 74 60", b: 860, dauer: 280 },
  ],
  // Eine Krone.
  krone: [
    { d: "M16 66L22 30L40 50L48 24L56 50L74 30L80 66Z", b: 0, dauer: 950 },
    { d: "M18 80H78", b: 900, dauer: 280 },
  ],
};

/** Ein Zeichen. `an` = darf sich zeichnen, `verzug` = Wartezeit davor in ms, `neu` = Zähler von außen: jede
 *  Erhöhung zeichnet neu. Mit `selbst` zeichnet es sich beim Überfahren von allein neu. */
export function Zeichen({ art, an = true, verzug = 0, neu = 0, selbst = false, className = "" }: { art: ZeichenArt; an?: boolean; verzug?: number; neu?: number; selbst?: boolean; className?: string }) {
  const [eigen, setEigen] = useState(0);
  const runde = neu + eigen;
  return (
    <span
      className={`s06-z ${className}`}
      data-an={an}
      style={{ "--s06-v": `${runde ? 0 : verzug}ms` } as CSSProperties}
      onPointerEnter={selbst && an ? () => setEigen((n) => n + 1) : undefined}
      aria-hidden="true"
    >
      <svg key={runde} viewBox="0 0 96 96" focusable="false">
        {FORMEN[art].map((t, i) =>
          "d" in t ? (
            <path key={i} className="s06-zug" d={t.d} pathLength={1} style={{ "--b": `${t.b}ms`, "--d": `${t.dauer}ms`, ...(t.w ? { strokeWidth: t.w } : null) } as CSSProperties} />
          ) : (
            <circle key={i} className="s06-tupf" cx={t.punkt[0]} cy={t.punkt[1]} r={t.punkt[2]} style={{ "--b": `${t.b}ms` } as CSSProperties} />
          ),
        )}
      </svg>
    </span>
  );
}
