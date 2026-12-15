// Neue Sektion HD13 „Fragen, die Headhunter uns stellen.“ (Für Headhunter, 02.12.2026): Fassung von Sektion 80
// „Häufige Fragen“ mit Inhalten für Headhunter. Aufbau, Abstände und Bewegung wie Sektion 80: links die große
// Überschrift (klebt beim Scrollen), rechts Zeilen mit Trennlinien, die aufklappen (der Pfeil dreht sich, die offene
// Zeile bekommt eine Fläche). Alle Klassen mit hd13- statt s80-, damit nichts mit dem Vorbild zusammenstößt.
// Antworten nur aus den bestätigten Fakten (15 % vom Jahresgehalt, Rechnung und Inkasso, Kundenschutz 12 Monate,
// Dubletten-Prüfung, bis zu 10 Suchen zum Start, zusätzlicher Kanal für Agenturen).
// Offene Prüfpunkte:
// - Frage 6 „Warum höchstens 10 Suchen gleichzeitig?“: Regelwerk Plätze und Stufen (P4) – gilt die 10 beim Start
//   für alle, und wie viele Plätze kommen dazu? Bis das feststeht, keine weiteren Zahlen nennen.
// - Frage 4: Kundenschutz 12 Monate ab Einreichung? Gilt er auch, wenn die Firma die Person ablehnt?
// - Frage 1: Kommen wirklich alle Stellen von Firmen mit Rahmenvertrag (auch zum Start)?
import { useState } from "react";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd13.css";

// Frage und Antwort sind die deutschen Schlüssel für tx(); die Antwort zum Honorar mit festem Leerzeichen vor „%“.
const FRAGEN: { f: string; a: string }[] = [
  { f: "Muss ich Kunden mitbringen?", a: "Nein. Die Stellen kommen von Firmen, die mit Matchunt einen Rahmenvertrag haben." },
  { f: "Was verdiene ich?", a: "15 % vom Jahresgehalt deiner Kandidatin, wenn sie eingestellt wird. Der Betrag steht an jeder Stelle in Euro, bevor du übernimmst." },
  { f: "Wer schreibt die Rechnung?", a: "Matchunt. Rechnung und Inkasso übernehmen wir." },
  { f: "Bleiben meine Kandidaten meine?", a: "Ja. Matchunt spricht deine Kandidaten nie an. Du nutzt Matchunt wie dein eigenes CRM." },
  { f: "Was, wenn ein Kollege dieselbe Person einreicht?", a: "Wer zuerst einreicht, behält. Matchunt prüft Dubletten, bevor die Firma etwas sieht." },
  { f: "Warum höchstens 10 Suchen gleichzeitig?", a: "Firmen zahlen für Passung, nicht für Masse. Wer passend einreicht, bekommt mehr Plätze." },
  { f: "Kann ich als Agentur mitmachen?", a: "Ja. Matchunt ist ein zusätzlicher Kanal, kein Ersatz für euer Geschäft." },
];

export function FragenHeadhunter() {
  const tx = useTx();
  const [auf, setAuf] = useState(0);
  return (
    <section className="hd13">
      <div className="mu-wrap hd13-innen">
        <div className="hd13-kopf">
          <h2 className="mu-h2">{tx("Fragen, die Headhunter uns stellen.")}</h2>
          <p className="mu-text mu-leise">{tx("Zu Stellen, Honorar und Kundenschutz.")}</p>
        </div>
        <div className="hd13-liste">
          {FRAGEN.map((x, i) => {
            const offen = auf === i;
            return (
              <div key={x.f} className="hd13-frage" data-auf={offen}>
                <h3>
                  <button type="button" id={`hd13-f-${i}`} aria-expanded={offen} aria-controls={`hd13-a-${i}`} onClick={() => setAuf(offen ? -1 : i)}>
                    <span>{tx(x.f)}</span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" /></svg>
                  </button>
                </h3>
                <div className="hd13-antwort" id={`hd13-a-${i}`} role="region" aria-labelledby={`hd13-f-${i}`} {...((!offen) ? { inert: '' } : {})}>
                  <div><p>{tx(x.a)}</p></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
