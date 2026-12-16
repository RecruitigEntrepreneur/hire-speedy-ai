// Akademie C, „Für wen“ (15.12.2026): Fusion aus der Verwandlung (ak19) und „Deine Bereiche“ (hd19).
// Oben wählst du einen der zehn Bereiche (mit Zeichen), darunter wird die Profilkarte zur ersten Suche.
// Stil der Karten aus ak19.css, Bereiche und Zeichen aus hd5/s06. Beide alten Sektionen bleiben unverändert.
// ◆ Rollen, Branchen und Gehälter je Bereich sind Beispiele (Annahmen), keine Marktdaten. Hinweis steht darunter.
// ✔ 15 % vom Jahresgehalt. ✔ „Wie viele Stellen du besetzt, kann dir niemand zusagen.“ bleibt stehen.
import { useLayoutEffect, useRef, useState } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import { BEREICHE } from "../hd5-bereiche/Bereiche";
import { Zeichen } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import "../ak19-verwandlung/ak19.css";
import "./ac2.css";

const BEISPIEL: { heute: string; branche: string; gehalt: number }[] = [
  { heute: "Konstruktionsleiter, Maschinenbau", branche: "Sondermaschinenbau", gehalt: 95000 },
  { heute: "Vertriebsleiterin, Maschinenbau", branche: "Antriebstechnik", gehalt: 90000 },
  { heute: "Controllerin, Industrie", branche: "Automobilzulieferer", gehalt: 85000 },
  { heute: "IT-Leiter, Softwarehaus", branche: "Industriesoftware", gehalt: 110000 },
  { heute: "Apothekerin, Klinik", branche: "Krankenhausapotheke", gehalt: 80000 },
  { heute: "Einkaufsleiter, Handel", branche: "Konsumgüter", gehalt: 90000 },
  { heute: "Personalleiterin, Dienstleistung", branche: "Logistik", gehalt: 85000 },
  { heute: "Syndikusanwalt, Versicherung", branche: "Finanzdienstleistung", gehalt: 105000 },
  { heute: "Marketingleiterin, Konsumgüter", branche: "Markenartikel", gehalt: 90000 },
  { heute: "Werkleiter, Industrie", branche: "Metallverarbeitung", gehalt: 120000 },
];
const euro = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} €`;

export default function AkademieCFuerWen() {
  const ref = useRef<HTMLElement>(null);
  const [wahl, setWahl] = useState(1);
  const b = BEREICHE[wahl], p = BEISPIEL[wahl];

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.da = "nein";
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.da = "ja"; o.disconnect(); } }, { threshold: 0.3 });
    o.observe(el);
    return () => { o.disconnect(); delete el.dataset.da; };
  }, []);

  return (
    <section ref={ref} className="ak19 ac2" aria-labelledby="ac2-titel">
      <div className="mu-wrap ak19-innen">
        <h2 id="ac2-titel" className="mu-h1 ak19-titel">Aus Branchenkennern <span className="mu-leise">werden Headhunter.</span></h2>
        <p className="mu-text ac2-satz">Such dort, wo du dich auskennst. Wähl deinen Bereich.</p>

        <div className="ac2-wahl" role="group" aria-label="Dein Bereich">
          {BEREICHE.map((x, i) => (
            <button key={x.name} type="button" aria-pressed={wahl === i} onClick={() => setWahl(i)}>
              <Zeichen art={x.z} an neu={wahl === i ? 1 : 0} />
              <span>{x.name}</span>
            </button>
          ))}
        </div>

        <div className="ak19-paar" key={wahl} aria-live="polite">
          <span className="ak19-geist" aria-hidden="true" />
          <article className="ak19-karte ak19-heute">
            <p className="ak19-marke">Heute</p>
            <span className="ac2-zeichen" aria-hidden="true"><Zeichen art={b.z} an /></span>
            <h3 className="ak19-gross">{p.heute}</h3>
            <p className="ak19-leise">Kennt die Leute dieser Branche beim Vornamen.</p>
          </article>

          <div className="ak19-weg" aria-hidden="true">
            <span className="ak19-wort">Akademie · acht Module</span>
            <span className="ak19-linie"><i /><b /></span>
          </div>
          <p className="ak19-unsichtbar">Nach der Akademie:</p>

          <article className="ak19-karte ak19-suche">
            <p className="ak19-marke ak19-marke-blau">Suche übernommen</p>
            <h3 className="ak19-gross">{b.stellen[0]}</h3>
            <p className="ak19-leise">{p.branche}</p>
            <div className="ak19-honorar">
              <span>Dein Honorar</span>
              <b>{euro(p.gehalt * 0.15)}</b>
              <small>15 % von {euro(p.gehalt)} Jahresgehalt</small>
            </div>
          </article>
        </div>

        <div className="ak19-wege">
          <a className="mu-knopf" href={AKADEMIE_START}>Akademie starten</a>
          <a className="mu-link ak19-link" href="#pakete">Pakete ansehen</a>
        </div>
        <p className="mu-klein ak19-note">Beispiel, keine echten Daten. Wie viele Stellen du besetzt, kann dir niemand zusagen.</p>
      </div>
    </section>
  );
}
