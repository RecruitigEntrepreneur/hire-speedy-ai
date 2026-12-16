// Akademie B, Sektion 4 „So kommst du rein“ (15.12.2026, Marko: „anmelden, Paket wählen, dann ins Akademie-Dashboard,
// wo man freigeschaltet wird, und dann Zugriff auf die Inhalte“). Vier Schritte auf einer Linie, jeder mit einem
// kleinen gebauten Bild (kein Foto aus der App): Feld, drei Pakete, Stand der Freischaltung, Dashboard mit Modulen.
// Bewegung (die eine): beim Sichtbarwerden zieht sich die Linie von links nach rechts, die Schritte folgen ihr;
// im dritten Bild wechselt der Stand einmal von „In Prüfung“ zu „Freigeschaltet“. Bei „weniger Bewegung“ steht alles.
// ⚠ Was bei der Freischaltung geprüft wird und wie lange sie dauert, ist offen. Deshalb steht hier keine Frist.
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import "./ab4.css";

const SCHRITTE: { titel: string; satz: string; bild: "feld" | "pakete" | "stand" | "module" }[] = [
  { titel: "Anmelden", satz: "Mit deiner E-Mail-Adresse.", bild: "feld" },
  { titel: "Paket wählen", satz: "Du siehst vorher, was drin ist.", bild: "pakete" },
  { titel: "Wir schalten dich frei", satz: "Wir sehen uns deine Angaben an.", bild: "stand" },
  { titel: "Dein Dashboard", satz: "Alle Inhalte, in deinem Tempo.", bild: "module" },
];

function Bild({ art }: { art: (typeof SCHRITTE)[number]["bild"] }) {
  if (art === "feld") return <div className="ab4-bild"><span className="ab4-feld">name@firma.de<i /></span><span className="ab4-mini-knopf">Weiter</span></div>;
  if (art === "pakete") return <div className="ab4-bild ab4-drei"><i /><i data-an="true" /><i /></div>;
  if (art === "stand") return <div className="ab4-bild"><span className="ab4-stand"><span className="ab4-vor">In Prüfung</span><span className="ab4-nach">Freigeschaltet</span></span></div>;
  return <div className="ab4-bild ab4-zeilen"><i style={{ "--b": "100%" } as CSSProperties} /><i style={{ "--b": "62%" } as CSSProperties} /><i style={{ "--b": "0%" } as CSSProperties} /></div>;
}

/** rechts (wahlweise, Akademie C): steht statt des Knopfs neben der Überschrift, z. B. das kleine Formular. */
export default function AkademieBWeg({ rechts }: { rechts?: ReactNode } = {}) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.da = "nein";
    const b = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.da = "ja"; b.disconnect(); } }, { threshold: 0.35 });
    b.observe(el);
    return () => { b.disconnect(); delete el.dataset.da; };
  }, []);

  return (
    <section ref={ref} className="ab4" aria-labelledby="ab4-titel">
      <div className="mu-wrap">
        <div className="ab4-kopf">
          <h2 id="ab4-titel" className="mu-h2">So kommst du rein.</h2>
          {rechts ?? <a className="mu-knopf" href={AKADEMIE_START}>Akademie starten</a>}
        </div>
        <ol className="ab4-weg">
          {SCHRITTE.map((s, i) => (
            <li key={s.titel} style={{ "--i": i } as CSSProperties}>
              <span className="ab4-nr" aria-hidden="true">{i + 1}</span>
              <Bild art={s.bild} />
              <h3>{s.titel}</h3>
              <p>{s.satz}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
