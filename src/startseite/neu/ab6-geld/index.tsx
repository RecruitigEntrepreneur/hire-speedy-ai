// Akademie B, Sektion „Geld“ (15.12.2026, Marko: „188 und 190 und 187 kombinieren zu einer Sektion“).
// Eine Sektion aus drei: oben der Zeitstrahl (aus AK29/187), darunter links der blaue Regler (aus AK30/188) und
// rechts der Beleg (aus AK32/190). Neu ist die Verbindung: der Regler treibt alles – das Honorar steht am Ende des
// Zeitstrahls und als erste Zeile auf dem Beleg, die Summe rechnet mit.
// Stil von Regler und Beleg kommt aus ak30.css und ak32.css (beide Sektionen bleiben unverändert).
// Status der Aussagen:
// ✔ 15 % vom Jahresgehalt, Rechnung je Stelle, nie ein Jahreseinkommen
// ◆ Beispielgehälter je Branche sind Annahmen (wie AK30)
// Preis im Beleg: 2.990 € = Weg „Mit eigenem Mentor“ aus der Paket-Sektion ac7 (15.12., von Marko freigegeben).
//   Ändern sich dort die Preise, hier mitziehen.
// ⚠ Frist „[12 Monaten]“ bleibt sichtbarer Platzhalter. Zeitstrahl ohne Wochenangaben (Dauer nicht entschieden).
// ✔ „Ein Einkommen kann dir niemand zusagen.“ bleibt immer stehen.
// Kein Grün (Markos Regel): die Rückzahlungs-Zeile steht in der Akzentfarbe.
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import "../ak-blau.css";
import "../ak30-rechne-selbst/ak30.css";
import "../ak32-rueckzahlung-beleg/ak32.css";
import "./ab6.css";

const PREIS = 2990; // Weg „Mit eigenem Mentor“ aus ac7 (15.12., Markos OK). Die Rückzahlung gilt für alle drei Wege.
const FRIST = "[12 Monaten]";
const SATZ = 0.15, VON = 60000, BIS = 180000, SCHRITT = 5000;
const BRANCHEN: { name: string; gehalt: number }[] = [
  { name: "Vertrieb", gehalt: 85000 }, { name: "IT", gehalt: 90000 }, { name: "Finance", gehalt: 75000 }, { name: "Technik", gehalt: 80000 },
];
const START = 1;
const HALTE = ["Anmelden und Paket wählen", "Akademie: acht Module", "Erste Suche übernommen", "Start der Kandidatin"];
const euro = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} €`;

function useEinmal<T extends HTMLElement>(rand: string) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.da = "nein";
    const b = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.da = "ja"; b.disconnect(); } }, { rootMargin: rand });
    b.observe(el);
    return () => { b.disconnect(); delete el.dataset.da; };
  }, [rand]);
  return ref;
}

export default function AkademieBGeld() {
  const ref = useEinmal<HTMLElement>("0px 0px -15% 0px");
  const beleg = useEinmal<HTMLDivElement>("0px 0px -20% 0px");
  const [branche, setBranche] = useState(START);
  const [gehalt, setGehalt] = useState(BRANCHEN[START].gehalt);
  const [zug, setZug] = useState(0);
  const wahl = (i: number) => { setBranche(i); setGehalt(BRANCHEN[i].gehalt); setZug((z) => z + 1); };
  const honorar = gehalt * SATZ;

  return (
    <section ref={ref} className="ak30 ak32 ab6" aria-labelledby="ab6-h">
      <div className="mu-wrap">
        <h2 id="ab6-h" className="mu-h2 ab6-h2">Vom ersten Tag <span className="mu-leise">bis zum ersten Honorar.</span></h2>

        <ol className="ab6-weg" aria-label="Vier Halte bis zum ersten Honorar">
          {HALTE.map((h, i) => (
            <li key={h} style={{ "--i": i } as CSSProperties}>
              <span className="ab6-punkt" aria-hidden="true" />
              <b>{h}</b>
              {i === HALTE.length - 1 && (
                <span className="ab6-geld"><strong key={zug}>{euro(honorar)}</strong><small>dein Honorar, oft nach drei Monaten Kündigungsfrist</small></span>
              )}
            </li>
          ))}
        </ol>

        <div className="ab6-raster">
          <div className="ak30-karte ak-blau ak30-steig">
            <h3 className="mu-h2 ak30-h2">Rechne selbst.</h3>
            <fieldset className="ak30-branchen">
              <legend>Branche</legend>
              <div className="ak30-wahl">
                {BRANCHEN.map((b, i) => (
                  <label key={b.name}>
                    <input type="radio" name="ab6-branche" value={b.name} checked={branche === i} onChange={() => wahl(i)} />
                    <span>{b.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="ak30-regler">
              <div className="ak30-regler-kopf">
                <label htmlFor="ab6-gehalt">Jahresgehalt der Stelle</label>
                <output htmlFor="ab6-gehalt" className="ak30-wert">{euro(gehalt)}</output>
              </div>
              <input id="ab6-gehalt" type="range" min={VON} max={BIS} step={SCHRITT} value={gehalt} aria-valuetext={euro(gehalt)}
                onChange={(e) => { setGehalt(Number(e.target.value)); setZug((z) => z + 1); }}
                style={{ "--ak30-f": (gehalt - VON) / (BIS - VON) } as CSSProperties} />
              <p className="ak30-rand" aria-hidden="true"><span>{euro(VON)}</span><span>{euro(BIS)}</span></p>
              <p className="ak30-hinweis">Beispielgehalt für {BRANCHEN[branche].name}. Jede Stelle ist anders.</p>
            </div>
            <div className="ak30-ergebnis">
              <span>Dein Honorar je Stelle</span>
              <p className="ak30-gross" aria-live="polite"><span key={zug} className="ak30-zahl">{euro(honorar)}</span></p>
              <span className="ak30-satz">15&nbsp;% vom Jahresgehalt, fällig bei Einstellung</span>
            </div>
          </div>

          <div ref={beleg} className="ak32-buehne ab6-buehne">
            <span className="ak32-schlitz" aria-hidden="true" />
            <div className="ak32-fenster">
              <div className="ak32-schatten">
                <div className="ak32-beleg" role="group" aria-label="Beleg: deine erste Stelle">
                  <p className="ak32-kopf"><b>Matchunt Akademie</b><span>Deine erste Stelle</span></p>
                  <dl className="ak32-posten">
                    <div className="ak32-zeile"><dt>Honorar, 15&nbsp;% von {euro(gehalt)}</dt><dd>{euro(honorar)}</dd></div>
                    <div className="ak32-zeile"><dt>Ausbildung mit eigenem Mentor</dt><dd>−&nbsp;{euro(PREIS)}</dd></div>
                    <div className="ak32-zeile ak32-zurueck"><dt>zurück mit deiner ersten Besetzung</dt><dd>+&nbsp;{euro(PREIS)}</dd></div>
                    <div className="ak32-zeile ak32-summe"><dt>Bleibt dir</dt><dd>{euro(honorar)}</dd></div>
                  </dl>
                  <p className="ak32-bedingung">
                    Bedingung: erste Stelle über Matchunt besetzt, innerhalb von {FRIST} nach dem Abschluss. 14&nbsp;Tage Widerrufsrecht.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="ab6-fuss">
          <p>Ein Einkommen kann dir niemand zusagen. Das erste Honorar kommt oft erst nach drei Monaten.</p>
          <a className="mu-knopf" href={AKADEMIE_START}>Akademie starten</a>
        </div>
      </div>
    </section>
  );
}
