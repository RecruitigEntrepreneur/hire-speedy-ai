// Akademie C, „Nach dem Abschluss“ (15.12.2026): Fusion aus „Die ersten 90 Tage“ (ak23) und
// „Selbstständig werden, Schritt für Schritt“ (ak21). Links Überschrift und die fünf Schritte in die
// Selbstständigkeit (kompakt), rechts der Zeitstrahl bis zum ersten Honorar. Zeitstrahl-Stil aus ak23.css.
// ◆ Mentor und Mittwochsrunde sind noch nicht entschieden (wie in ak23). ◆ Steuer-Angaben von Steuerberatung prüfen.
// ✔ „Keine Steuer- oder Rechtsberatung.“ und der Rücklage-Hinweis bleiben stehen.
import { useLayoutEffect, useRef } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import "../ak23-erste-90-tage/ak23.css";
import "./ac6.css";

const SCHRITTE: [string, string, string][] = [
  ["Gewerbe anmelden", "Online beim Gewerbeamt, meist ohne besondere Erlaubnis.", "Vorlage"],
  ["Steuer klären", "Fragebogen beim Finanzamt. Kleinunternehmerregelung bis 25.000 € Umsatz im Vorjahr möglich.", "Erklärt"],
  ["Gründungszuschuss", "Wenn du Arbeitslosengeld bekommst. Die Agentur entscheidet nach Ermessen.", "Unterlagen"],
  ["Versicherung und Rente", "Als Selbstständige versicherst du dich selbst. Frag früh nach dem Beitrag.", "Erklärt"],
  ["Partnervertrag mit Matchunt", "Ein Vertrag für alle Stellen. Rechnung und Inkasso übernimmt Matchunt.", "Matchunt"],
];
const HALTE: [string, string][] = [
  ["Woche 1", "Erste Stelle aus deiner Branche übernehmen. Briefing, Anzeige und Gesprächsleitfaden sind fertig."],
  ["Woche 2–4", "Marktkarte, Ansprache, erste Gespräche. Der Mentor liest mit."],
  ["Woche 4–8", "Erste Vorstellung beim Kunden. Ohne Namen, bis die Kandidatin zustimmt."],
  ["Danach", "Zusage und Unterschrift. Das Honorar ist fällig, wenn die Kandidatin anfängt, oft nach drei Monaten Kündigungsfrist."],
];

export default function AkademieCDanach() {
  const ref = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.linie = "an";
    const halte = Array.from(el.querySelectorAll<HTMLElement>(".ak23-halt"));
    let bild = 0;
    const mess = () => {
      bild = 0;
      const marke = window.innerHeight * 0.62;
      halte.forEach((h) => {
        const r = h.getBoundingClientRect();
        h.style.setProperty("--fuell", Math.max(0, Math.min(1, (marke - (r.top + 14)) / r.height)).toFixed(3));
        h.dataset.an = String(marke >= r.top + 14);
      });
    };
    const an = () => { if (!bild) bild = requestAnimationFrame(mess); };
    mess();
    window.addEventListener("scroll", an, { passive: true });
    window.addEventListener("resize", an);
    return () => { window.removeEventListener("scroll", an); window.removeEventListener("resize", an); cancelAnimationFrame(bild); };
  }, []);

  return (
    <section className="ak23 ac6" aria-labelledby="ac6-titel">
      <div className="mu-wrap">
        <div className="ac6-kopf">
          <h2 id="ac6-titel" className="mu-h2">Nach dem Abschluss <span className="mu-leise">bist du nicht allein.</span></h2>
          <p className="mu-text">Erst wirst du selbstständig, dann übernimmst du deine erste Stelle. Bei beidem gehen wir mit.</p>
        </div>

        <div className="ac6-raster">
          <div className="ac6-spalte">
            <p className="ac6-dach">Erst: selbstständig werden</p>
            <ol className="ac6-schritte">
              {SCHRITTE.map(([t, s, h], i) => (
                <li key={t}>
                  <span className="ac6-nr" aria-hidden="true">{i + 1}</span>
                  <span className="ac6-inhalt"><b>{t}</b><span>{s}</span></span>
                  <span className="ac6-hilfe">{h}</span>
                </li>
              ))}
            </ol>
            <p className="mu-klein ac6-hinweis">Rechte Spalte: so hilft Matchunt. Keine Steuer- oder Rechtsberatung. Im Zweifel fragst du deine Steuerberatung.</p>
          </div>

          <div className="ac6-spalte">
            <p className="ac6-dach">Dann: die ersten 90 Tage</p>
            <ol ref={ref} className="ak23-zeit">
              {HALTE.map(([wann, was], i) => {
                const [kopf, ...rest] = was.split(/(?<=\.) /);
                return (
                  <li key={wann} className="ak23-halt" data-letzter={i === HALTE.length - 1}>
                    <span className="ak23-strecke" aria-hidden="true"><i /></span>
                    <span className="ak23-punkt" aria-hidden="true"><i /></span>
                    <p className="ak23-wann">{wann}</p>
                    <p className="ak23-was"><b>{kopf}</b> {rest.join(" ")}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        <div className="ac6-fuss">
          <p className="ak23-ruecklage">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
            <span>Plane für die ersten Monate eine Rücklage ein. Wie schnell es geht, kann dir niemand zusagen.</span>
          </p>
          <a className="mu-knopf" href={AKADEMIE_START}>Akademie starten</a>
        </div>
      </div>
    </section>
  );
}
