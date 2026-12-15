// Akademie B, Sektion 5 „Fragen und Abschluss“ (15.12.2026). Fünf Fragen zum Aufklappen (Form und Stil von AK15,
// dessen CSS hier mitbenutzt wird), darunter der Abschluss mit einem Knopf.
// Nur Antworten, die belegt sind:
// ✔ Kunden gewinnen: Die Stellen kommen über Matchunt.
// ✔ Inhalt: 8 Module, 24 Themen, Modul-Test ab 80 % (aus der Akademie-App)
// ✔ Zugriff: anmelden, Paket wählen, Freischaltung, Dashboard (Marko, 14.12.2026)
// ⚠ Kosten: Preise der Pakete offen, deshalb Platzhalter in eckigen Klammern
// ✔ Verdienst: keine Vorhersage
import type { MouseEvent } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import "../ak15-fragen/ak15.css";
import "./ab5.css";

const FRAGEN: [string, string][] = [
  ["Muss ich Kunden gewinnen?", "Nein. Die Stellen kommen über Matchunt. Du verkaufst nicht, du suchst."],
  ["Was lerne ich?", "Acht Module mit 24 Themen, vom Briefing bis zum ersten Arbeitstag der Kandidatin. Jedes Modul endet mit einem Test, bestanden ab 80 %."],
  ["Wann habe ich Zugriff auf die Inhalte?", "Du meldest dich an und wählst dein Paket. Sobald wir dich freigeschaltet haben, findest du alle Inhalte in deinem Dashboard."],
  ["Was kostet es?", "Das hängt vom Paket ab. [Preise offen]"],
  ["Wie viel verdiene ich danach?", "Das können wir nicht vorhersagen. Bei jeder Stelle siehst du vorher, was du verdienst, wenn du sie besetzt."],
];

const markieren = (e: MouseEvent<HTMLElement>) => {
  const d = e.currentTarget.parentElement;
  if (d) d.dataset.rein = "";
};

export default function AkademieBFragen() {
  return (
    <section className="ak15 ab5" aria-labelledby="ab5-titel">
      <div className="mu-wrap ak15-innen">
        <h2 id="ab5-titel" className="mu-h2">Was du vorher wissen willst</h2>
        <ul className="ak15-liste">
          {FRAGEN.map(([f, a], i) => (
            <li key={f}>
              <details open={i === 0}>
                <summary onClick={markieren}>
                  <h3>{f}</h3>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>
                </summary>
                <div className="ak15-antwort"><p>{a}</p></div>
              </details>
            </li>
          ))}
        </ul>
        <div className="ab5-schluss">
          <p className="mu-h1 ab5-satz">Fang <span className="ab5-farbwort">heute</span> an.</p>
          <a className="mu-knopf" href={AKADEMIE_START}>Akademie starten</a>
        </div>
      </div>
    </section>
  );
}
