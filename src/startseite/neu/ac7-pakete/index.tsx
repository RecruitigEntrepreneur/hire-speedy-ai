// Akademie C, Sektion 7 „Wähl deine Begleitung“ (15.12.2026, Fassung 3). Neue Fassung neben ab3 (dort bleiben die Platzhalter).
// Drei Wege, jede Karte baut auf der davor auf; „Mit Mentor“ ist die Empfehlung. Rückzahlung gilt für alle drei Wege.
// Von Marko am 15.12. so freigegeben („passt, hau das rein“): Namen, Preise 1.790 / 2.590 / 2.990 € (geändert am 15.12. nach Markos OK), lockere Mentor-Karte
//   ohne abgezählte Gespräche und Termine. Der Headhunter spricht nicht mit dem Kunden, also keine Zeile dazu.
// ⚠ Offen: „Melde dich, wann immer etwas ist“ ist ein offenes Versprechen, die Regel mit den Mentoren fehlt.
// ⚠ Offen: Im Zielbild (21.10.) haben alle Absolventen Gruppe und Mentor; hier sind beide bezahlte Extras.
// ⚠ Die Akademie-App kann das noch nicht (Paket am Konto, Live-Runden je Paket, Mentor-Zuordnung).
// ⚠ Vor dem Livegang rechtlich prüfen: Zulassung für den bezahlten Kurs, Zahlung in Teilbeträgen, Wortlaut und Frist der Rückzahlung, Widerruf.
import { useEffect, useRef } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import "../ab3-pakete/ab3.css";
import "./ac7.css";

type Weg = { k: string; name: string; satz: string; preis: string; davor?: string; zeilen: string[]; top?: boolean };

const WEGE: Weg[] = [
  { k: "allein", name: "Im eigenen Tempo", satz: "Die ganze Ausbildung, wann du willst.", preis: "1.790 €",
    zeilen: ["Die ganze Ausbildung: 8 Module, 24 Themen", "Üben mit der KI", "Eine Übungsstelle, vom Briefing bis zur Vorstellung", "Zulassungsprüfung"] },
  { k: "gruppe", name: "Mit Live-Runden", satz: "Ein Mensch sagt dir, was gut war.", preis: "2.590 €", davor: "Im eigenen Tempo",
    zeilen: ["Live-Runden mit der Trainerin", "Rückmeldung auf deine Arbeiten", "Deine Lerngruppe"] },
  { k: "mentor", name: "Mit eigenem Mentor", satz: "Ein Headhunter von Matchunt an deiner Seite.", preis: "2.990 €", davor: "Mit Live-Runden", top: true,
    zeilen: ["Dein persönlicher Mentor, 90 Tage lang", "Melde dich, wann immer etwas ist", "Er schaut über deine ersten Vorstellungen", "Seine eigenen Vorlagen und Tipps aus der Praxis"] },
];

export default function AkademieCPakete() {
  // Handy (15.12., Marko): Reihenfolge bleibt günstig → teuer, die Reihe steht beim Öffnen aber schon auf der Mentor-Karte.
  const reihe = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const r = reihe.current;
    if (r && r.scrollWidth > r.clientWidth) r.scrollLeft = r.scrollWidth;
  }, []);
  return (
    <section id="pakete" className="ab3 ac7" aria-labelledby="ac7-titel">
      <div className="mu-wrap">
        <div className="ab3-kopf">
          <h2 id="ac7-titel" className="mu-h2">Werde Headhunter. <span className="ac7-farbwort">So, wie es zu dir passt.</span></h2>
          <p className="mu-text">Such dir aus, wie eng wir dich begleiten.</p>
        </div>
        <ul ref={reihe} className="ab3-reihe ac7-reihe">
          {WEGE.map((w) => (
            <li key={w.k} className={`ab3-karte ac7-karte${w.top ? " ac7-top" : ""}`}>
              {w.top && <span className="ac7-marke">Unsere Empfehlung</span>}
              <h3 className="ab3-name ac7-name">{w.name}</h3>
              <p className="ac7-satz">{w.satz}</p>
              <ul className="ab3-inhalt ac7-inhalt">
                {w.davor && <li className="ac7-davor">Alles aus „{w.davor}“, dazu:</li>}
                {w.zeilen.map((z) => <li key={z}>{z}</li>)}
              </ul>
              <p className="ab3-preis ac7-preis">{w.preis}</p>
              <a className={w.top ? "mu-knopf ab3-knopf" : "mu-knopf ab3-knopf ac7-knopf-rand"} href={`${AKADEMIE_START}&paket=${w.k}`}>{w.name} starten</a>
            </li>
          ))}
        </ul>
        <div className="ac7-band">
          <p className="ac7-band-titel">Dein Geld zurück bei deiner ersten Einstellung.</p>
          <p className="ac7-band-satz">Das gilt für alle drei Wege.</p>
        </div>
        <p className="ac7-zeile">Und wenn du die Prüfung nicht bestehst? Dann wiederholst du sie. Das kostet nichts extra.</p>
      </div>
    </section>
  );
}
