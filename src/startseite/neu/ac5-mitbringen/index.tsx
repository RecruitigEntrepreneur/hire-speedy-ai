// Akademie C, „Was du mitbringst“ (15.12.2026): Fusion aus „Was du brauchst“ (ak24) und „Neben dem Job oder ganz“ (ak22).
// Oben die zwei Spalten (du bringst mit / Matchunt stellt), darunter eine Karte: nebenberuflich oder hauptberuflich.
// Stil aus ak24.css und ak22.css; beide alten Sektionen bleiben unverändert.
// ◆ „8–10 Stunden pro Woche“ ist ein Erfahrungswert. ◆ Angaben zu Arbeitgeber, Gründungszuschuss und AZAV vor dem
//   Livegang von Steuerberatung/Anwalt prüfen lassen (wie in ak22).
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import "../ak-blau.css";
import "../ak24-ausstattung/ak24.css";
import "../ak22-zwei-wege-selbststaendig/ak22.css";
import "./ac5.css";

const ik = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{d}</svg>
);
const MIT: { text: string; bild: ReactNode }[] = [
  { text: "Laptop und Telefon", bild: ik(<><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></>) },
  { text: "Ein gepflegtes LinkedIn-Profil", bild: ik(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M5.8 16.2c.6-1.4 1.8-2.1 3.2-2.1s2.6.7 3.2 2.1" /><path d="M15 10h3M15 13.5h2.5" /></>) },
  { text: "Leute deiner Branche", bild: ik(<><circle cx="9" cy="8.5" r="3" /><path d="M3.5 20c0-3.1 2.5-5.5 5.5-5.5s5.5 2.4 5.5 5.5" /><path d="M16 5.6a3 3 0 0 1 0 5.8" /><path d="M17.5 14.8c1.8.7 3 2.5 3 4.6" /></>) },
  { text: "8–10 Stunden pro Woche", bild: ik(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>) },
];
const STELLT: { text: string; bild: ReactNode }[] = [
  { text: "Stellen von Unternehmen, fertig gebrieft", bild: ik(<><path d="M9 3h6v3H9z" /><path d="M9 4.5H6V21h12V4.5h-3" /><path d="m9 13.5 2 2 4-4" /></>) },
  { text: "Kandidatenakte und Gesprächsleitfaden", bild: ik(<><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /><path d="M8 13h8" /></>) },
  { text: "Vertrag, Rechnung und Inkasso", bild: ik(<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h3" /></>) },
  { text: "Schutz: dein Kandidat bleibt deiner", bild: ik(<><path d="M12 3l7.5 3v5.6c0 4.4-3.2 8.2-7.5 9.4-4.3-1.2-7.5-5-7.5-9.4V6z" /><path d="m9 12 2 2 4-4" /></>) },
];
const WEGE: { titel: string; unter: string; zeilen: [string, string][] }[] = [
  { titel: "Nebenberuflich", unter: "Die meisten fangen so an.", zeilen: [
    ["Zeit", "8–10 Std. pro Woche"], ["Arbeitgeber", "Nebentätigkeit anzeigen, keine Kolleginnen abwerben"],
    ["Einkommen", "Dein Gehalt läuft weiter"], ["Wechsel", "Wenn die ersten Stellen laufen"] ] },
  { titel: "Hauptberuflich", unter: "Mit Gründungszuschuss, wenn du Arbeitslosengeld bekommst.", zeilen: [
    ["Zeit", "Mindestens 15 Std. pro Woche"], ["Voraussetzung", "Noch mindestens 150 Tage Anspruch"],
    ["Nachweis", "Tragfähigkeit von einer fachkundigen Stelle"], ["Von uns", "Zahlen der Plattform und Abschluss für deinen Plan"] ] },
];

function Spalte({ titel, zeilen, blau, versatz }: { titel: string; zeilen: { text: string; bild: ReactNode }[]; blau?: boolean; versatz: number }) {
  return (
    <div className={blau ? "ak24-spalte ak24-blau ak-blau" : "ak24-spalte ak24-grau"}>
      <h3 className="ak24-titel">{titel}</h3>
      <ul className="ak24-liste">
        {zeilen.map((z, i) => (
          <li key={z.text} style={{ "--ak24-i": versatz + i } as CSSProperties}><span className="ak24-zeichen">{z.bild}</span><span>{z.text}</span></li>
        ))}
      </ul>
    </div>
  );
}

export default function AkademieCMitbringen() {
  const ref = useRef<HTMLDivElement>(null);
  const [weg, setWeg] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.da = "nein";
    const b = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.da = "ja"; b.disconnect(); } }, { rootMargin: "0px 0px -15% 0px" });
    b.observe(el);
    return () => { b.disconnect(); delete el.dataset.da; };
  }, []);
  const w = WEGE[weg];

  return (
    <section className="ak24 ac5" aria-labelledby="ac5-h">
      <div className="mu-wrap">
        <h2 id="ac5-h" className="mu-h2 ak24-h2">Laptop, Telefon, deine Branche. <span className="mu-leise">Den Rest stellt Matchunt.</span></h2>
        <div ref={ref} className="ak24-spalten">
          <Spalte titel="Du bringst mit" zeilen={MIT} versatz={0} />
          <Spalte titel="Matchunt stellt" zeilen={STELLT} versatz={MIT.length + 1} blau />
        </div>

        <div className="ac5-zeit">
          <div className="ac5-links">
            <h3 className="ac5-h3">Neben dem Job anfangen. <span className="mu-leise">Oder ganz.</span></h3>
            <div className="ac5-schalter" role="group" aria-label="Wie du anfängst">
              {WEGE.map((x, i) => <button key={x.titel} type="button" aria-pressed={weg === i} onClick={() => setWeg(i)}>{x.titel}</button>)}
            </div>
            <p className="ac5-unter" aria-live="polite">{w.unter}</p>
          </div>
          <dl className="ak22-zeilen ac5-zeilen" key={weg}>
            {w.zeilen.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>

        <div className="ak22-fuss">
          <p className="ak22-klein">Die Förderung über einen Bildungsgutschein setzt eine AZAV-Zulassung der Akademie voraus.</p>
          <a className="mu-knopf" href={AKADEMIE_START}>Akademie starten</a>
        </div>
      </div>
    </section>
  );
}
