// Neue Sektion HD4 „Einmal unterschreiben, die Stellen kommen“ (Für Headhunter, 02.12.2026): Fassung von
// Sektion 67 „Einmal unterschreiben“ (src/matchunt/s67-einmal) mit Inhalten für Headhunter. Aufbau, Raster der
// Bühne, Leitungen, Lichtpunkte und Ablauf (Blatt liegt bereit → unterschrieben → gilt für alle) sind unverändert;
// Stile in hd4.css mit Vorsatz hd4-. Geändert: Überschrift „Einmal unterschreiben. Die Stellen kommen zu dir.“,
// Satz darunter, Knopf „Als Headhunter bewerben“ (BEWERBEN_URL), das Blatt heißt „Headhunter-Vertrag“, und ringsum
// stehen statt der Headhunter sechs Firmen ohne Namen, nur mit Branche (Beispiele), mit einem Gebäude-Zeichen.
// Offene Prüfpunkte:
// - Branchen sind Beispiele. „Maschinenbau“, „Elektrotechnik“ und „Medizintechnik“ sind bei 15 px breiter als der
//   Platz in der Karte (188 px wie in 67); deshalb „Anlagenbau“, „Elektronik“, „Lebensmittel“. „180 Mitarbeitende“
//   weggelassen (keine Zahl außer den bestätigten). Sichtbar als Beispiel gekennzeichnet sind sie nur im Text des
//   Schaubilds für Screenreader; falls eine sichtbare Kennzeichnung gewünscht ist, mit Marko klären.
// - Der Titel auf dem Blatt nutzt die volle Blattbreite (in 67: 78 %), sonst passt „Headhunter-“ nicht in die Zeile.
import { useEffect, useState, type CSSProperties } from "react";
import { BEWERBEN_URL, useSichtbar } from "@/startseite/nachbau/basis";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd4.css";

// Raster der Bühne wie in 67: 1120 × 360, Mitte bei (560, 180). Karten 188 × 64, Lage = Mittelpunkt.
const KARTEN: [number, number][] = [[94, 180], [316, 62], [316, 298], [804, 62], [804, 298], [1026, 180]];
// Firmen ohne Namen, nur die Branche (Beispiele); Reihenfolge wie KARTEN
const FIRMEN = ["Anlagenbau", "Elektronik", "Logistik", "Lebensmittel", "Handel", "Software"];
const weg = ([x, y]: [number, number]) => {
  const r = x < 560 ? x + 94 : x - 94, m = (r + 560) / 2;
  return `M560 180C${m} 180 ${m} ${y} ${r} ${y}`;
};
const ZUG = "M4 15C10 3 17 2 18 9C19 17 11 20 10 14C9 8 22 6 27 12C30 16 33 8 37 10C41 12 43 6 48 8C53 10 58 5 66 4";
// Gebäude mit Fenstern (Fenster als Aussparung, evenodd), gefüllt wie das Personen-Zeichen in 67
const GEBAEUDE = "M4 20.5V5.300L13 3V20.500Z M6 7.500H7.800V9.300H6Z M9.200 7.500H11V9.300H9.200Z M6 11H7.800V12.800H6Z M9.200 11H11V12.800H9.200Z M6 14.500H7.800V16.300H6Z M9.200 14.500H11V16.300H9.200Z M14.500 20.500V9.500H20V20.500Z M16.300 12H18.200V13.800H16.300Z M16.300 15.500H18.200V17.300H16.300Z";

export function Einmal() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLDivElement>(0.4);
  const [stufe, setStufe] = useState(0); // 0 = Blatt liegt bereit, 1 = unterschrieben, 2 = gilt für alle

  useEffect(() => {
    if (!da) return;
    const ruhe = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const uhren = ruhe
      ? [setTimeout(() => setStufe(2), 0)]
      : [setTimeout(() => setStufe(1), 500), setTimeout(() => setStufe(2), 1700)];
    return () => uhren.forEach(clearTimeout);
  }, [da]);

  return (
    <section className="hd4 mu-feld">
      <div className="mu-wrap hd4-kopf">
        <h2 className="mu-h2">{tx("Einmal unterschreiben.")} <span>{tx("Die Stellen kommen zu dir.")}</span></h2>
        <p className="mu-text">{tx("Ein Vertrag mit Matchunt, und du suchst für Firmen in deinen Bereichen. Ohne Pitch, ohne Einzelvertrag.")}</p>
        <a className="mu-knopf" href={BEWERBEN_URL}>{tx("Als Headhunter bewerben")}</a>
      </div>

      <div className="mu-wrap">
        <div
          ref={ref}
          className="hd4-buehne"
          data-hd4-stufe={stufe}
          role="img"
          aria-label={tx("Schaubild: Ein unterschriebener Headhunter-Vertrag in der Mitte ist mit sechs Firmen verbunden, zum Beispiel aus Anlagenbau, Elektronik, Logistik, Lebensmittel, Handel und Software. Ihre Stellen kommen zu dir.")}
        >
          <svg className="hd4-linien" viewBox="0 0 1120 360" fill="none" aria-hidden="true">
            {KARTEN.map((k, i) => <path key={i} d={weg(k)} className="hd4-grund" />)}
            {KARTEN.map((k, i) => <path key={i} d={weg(k)} pathLength={100} className="hd4-hell" style={{ "--d": `${i * 0.08}s` } as CSSProperties} />)}
            <g className="hd4-lichter">
              {KARTEN.map((k, i) => (
                <circle key={i} r="4.500">
                  <animateMotion dur={`${3.2 + (i % 3) * 0.6}s`} begin={`${i * 0.45}s`} repeatCount="indefinite" path={weg(k)} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.4 0 0.2 1" />
                </circle>
              ))}
            </g>
          </svg>

          <div className="hd4-blatt">
            <b>{tx("Headhunter-Vertrag")}</b>
            <i /><i /><i />
            <svg viewBox="0 0 70 22" aria-hidden="true"><path d={ZUG} pathLength={100} /></svg>
            <u />
          </div>

          <ul className="hd4-karten">
            {KARTEN.map(([x, y], i) => (
              <li key={i} style={{ "--x": `${(x / 11.2).toFixed(3)}%`, "--y": `${(y / 3.6).toFixed(3)}%`, "--d": `${0.55 + i * 0.08}s`, "--z": Math.floor(i / 2) } as CSSProperties}>
                <i aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path fillRule="evenodd" d={GEBAEUDE} /></svg>
                </i>
                <span>{tx(FIRMEN[i])}</span>
                <svg className="hd4-haken" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.500 8.300 3 3 6-6.600" /></svg>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
