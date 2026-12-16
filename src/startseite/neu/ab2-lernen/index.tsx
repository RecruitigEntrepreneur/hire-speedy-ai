// Akademie B, Sektion 2 „Was du lernst“ (15.12.2026). Links die acht Module als Liste, rechts das gewählte Modul als
// gebaute Karte (kein Bild aus der App): Fortschritt in acht Strichen, drei Themen, unten der Modul-Test.
// Die Liste läuft von selbst weiter, bis jemand ein Modul anklickt.
// ✔ Titel und Themen wörtlich aus der Akademie (App: scripts/akademie/inhalte/modul-1..8.json)
// ✔ 8 Module, 24 Themen, 144 Fragen; Modul-Test bestanden ab 80 %
// Die Texte sind noch nicht übersetzt.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./ab2.css";

const MODULE: [string, string[]][] = [
  ["Das Spielfeld", ["So verdienen Headhunter Geld – und warum die meisten scheitern", "So funktioniert Matchunt: Niemand sieht mehr, als er muss", "Dein Arbeitstag als Headhunter"]],
  ["Die Stelle verstehen", ["Das Briefing lesen wie ein Profi", "Das Wechselargument", "Rückfragen und Kalibrieren"]],
  ["Markt kartieren und finden", ["Die Marktkarte: 30 Zielfirmen", "Suchen 2026: Boolean, X-Ray, KI-Suche", "Die unterschätzten Quellen und die Datenschutz-Regeln"]],
  ["Ansprechen", ["Die Nachricht, die beantwortet wird", "Drei Kontakte, zwei Kanäle, zehn Tage", "Der erste Anruf: 60 Sekunden, die erlaubt sind"]],
  ["Das Kandidatengespräch", ["Warum wechseln, warum jetzt", "Können prüfen statt glauben", "Die harten Fakten und die Zustimmung"]],
  ["Vorstellen, das überzeugt", ["Wann du einreichst – und wann nicht", "Die Einschätzung schreiben", "KI richtig nutzen und prüfen"]],
  ["Begleiten bis zum ersten Arbeitstag", ["Kundengespräche vorbereiten und nachfassen", "Angebot, Verhandlung, Gegenangebot", "Die lange Kündigungszeit und Continuity"]],
  ["Sauber und selbstständig arbeiten", ["Die Regeln, die dich schützen", "Kundenschutz und Fairness auf Matchunt", "Selbstständig starten"]],
];
const TAKT_MS = 3800;

/** bilder (wahlweise, Akademie C): ein gebautes Bild je Modul, steht dann als dritte Spalte neben der Karte. */
export default function AkademieBLernen({ bilder }: { bilder?: (() => ReactNode)[] } = {}) {
  const ref = useRef<HTMLElement>(null);
  const [an, setAn] = useState(0);
  const [fest, setFest] = useState(false);
  const [imBild, setImBild] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const b = new IntersectionObserver(([e]) => setImBild(e.isIntersecting), { threshold: 0.3 });
    b.observe(el);
    return () => b.disconnect();
  }, []);
  useEffect(() => {
    if (!imBild || fest || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAn((n) => (n + 1) % MODULE.length), TAKT_MS);
    return () => clearInterval(t);
  }, [imBild, fest]);
  const [titel, themen] = MODULE[an];
  const Foto = bilder?.[an];

  return (
    <section ref={ref} className="ab2" aria-labelledby="ab2-titel">
      <div className="mu-wrap">
        <div className="ab2-kopf">
          <h2 id="ab2-titel" className="mu-h2">Acht Module. Vom Briefing bis zum ersten Arbeitstag.</h2>
          <p className="mu-text">Du lernst genau die Arbeit, die du auf Matchunt machst. Jedes Modul endet mit einem Test.</p>
        </div>

        <div className={bilder ? "ab2-raster ab2-drei" : "ab2-raster"}>
          <ol className="ab2-liste">
            {MODULE.map(([t], i) => (
              <li key={t} data-an={i === an}>
                <button type="button" aria-pressed={i === an} onClick={() => { setFest(true); setAn(i); }}>
                  <span className="ab2-nr" aria-hidden="true">{i + 1}</span>
                  <span><span className="ab2-nur-leser">Modul {i + 1}: </span>{t}</span>
                </button>
              </li>
            ))}
          </ol>

          <div className="ab2-karte" aria-live="polite">
            <div className="ab2-striche" aria-hidden="true">
              {MODULE.map(([t], i) => <i key={t} data-voll={i <= an} />)}
            </div>
            <div key={an} className="ab2-inhalt">
              <p className="ab2-dach">Modul {an + 1} von {MODULE.length}</p>
              <h3 className="ab2-titel">{titel}</h3>
              <ol className="ab2-themen">
                {themen.map((t, i) => (
                  <li key={t} style={{ "--i": i } as CSSProperties}>
                    <span className="ab2-thema-nr" aria-hidden="true">{an + 1}.{i + 1}</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
              <div className="ab2-test">
                <span className="ab2-test-wort"><b>Modul-Test</b><span>bestanden ab 80 %</span></span>
                <span className="ab2-balken" aria-hidden="true"><i /></span>
              </div>
            </div>
          </div>
          {Foto && <div key={an} className="ab2-foto hd12-bild" aria-hidden="true"><Foto /></div>}
        </div>

        <dl className="ab2-zahlen">
          <div><dt>Module</dt><dd>8</dd></div>
          <div><dt>Themen</dt><dd>24</dd></div>
          <div><dt>Fragen</dt><dd>144</dd></div>
        </dl>
      </div>
    </section>
  );
}
