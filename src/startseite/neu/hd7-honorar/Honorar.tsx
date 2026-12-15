// Neue Sektion HD7 „15 % vom Jahresgehalt. Für dich.“ (Für Headhunter, 02.12.2026): Fassung von Sektion 68 „Beleg“
// mit Inhalten für Headhunter. Aufbau, Maße und Bewegung wie 68: links die Aussage mit Knopf, rechts ein großer Beleg
// im vollen blauen Feld und zwei kleine Karten darunter. Beide Hälften steigen auf, sobald sie im Bild sind; die Linie
// im Beleg läuft durch die vier Schritte, erst beim letzten („Einstellung“) ist das Honorar fällig. Klassen mit
// eigenem Präfix hd7-.
// Prüfpunkte:
// - P7: 15 % vom Jahresgehalt mit dem Recruiter-Vertrag abgleichen (Bezugsgröße Jahresgehalt, Fälligkeit bei Einstellung).
// - Auszahlungszeitpunkt an den Headhunter ist offen; die Sektion sagt nur „fällig, wenn eingestellt wird“.
// - 13.500 € bei 90.000 € Jahresgehalt ist ein Beispiel und als solches gekennzeichnet.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BEWERBEN_URL } from "@/startseite/nachbau/basis";
import { useTx } from "@/startseite/website/uebersetzen";
import { useSeitenSprache } from "@/startseite/website/kontext";
import { sprache } from "@/startseite/website/sprachen";
import "./hd7.css";

const SCHRITTE: { name: string; satz: string }[] = [
  { name: "Stelle wählen", satz: "anonym, mit Briefing" },
  { name: "Kandidatin vorstellen", satz: "mit ihrer Freigabe" },
  { name: "Gespräch", satz: "die Firma lernt sie kennen" },
  { name: "Einstellung", satz: "Honorar fällig" },
];
const ENDE = SCHRITTE.length - 1;

// Regler (Fassung HD18, 03.12.2026, Marko: „einen Regler, den er bewegen kann, und die Zahl passt sich an“):
// Jahresgehalt der Stelle von 50.000 bis 200.000 € in 5.000er-Schritten, das Honorar ist 15 % davon.
const SATZ = 0.15, VON = 50000, BIS = 200000, SCHRITT = 5000, START = 90000;
/** Betrag in der Schreibweise der Sprache: de „13.500 €“, en „€13,500“, sv/nb „13 500 €“. */
function euro(n: number, basis: string) {
  const zahl = Math.round(n).toLocaleString(basis === "en" ? "en-GB" : basis === "sv" ? "sv-SE" : basis === "nb" ? "nb-NO" : "de-DE");
  return basis === "en" ? `€${zahl}` : `${zahl}\u00A0€`;
}

export function Honorar({ regler = false }: { regler?: boolean } = {}) {
  const tx = useTx();
  const basis = sprache(useSeitenSprache()).basis;
  const [gehalt, setGehalt] = useState(START);
  const ref = useRef<HTMLElement>(null);
  const [da, setDa] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const b = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setDa(true); b.disconnect(); } }, { threshold: 0.2 });
    b.observe(el);
    return () => b.disconnect();
  }, []);

  return (
    <section className="hd7" ref={ref} data-da={da}>
      <div className="mu-wrap hd7-innen">
        <div className="hd7-links hd7-steig">
          <h2 className="mu-h2">{tx("15\u00A0% vom Jahresgehalt. Für dich.")}</h2>
          <p className="mu-text mu-leise">{tx("Dein Honorar, wenn deine Kandidatin eingestellt wird. Rechnung und Inkasso übernimmt Matchunt.")}</p>
          <a className="mu-knopf" href={BEWERBEN_URL}>{tx("Als Headhunter bewerben")}</a>
        </div>

        <div className="hd7-karten hd7-steig">
          <div className="hd7-beleg mu-feld">
            <div>
              <p className="hd7-wort">{tx("Dein Honorar")}</p>
              <p className="hd7-gross" aria-live={regler ? "polite" : undefined}>{regler ? euro(gehalt * SATZ, basis) : tx("13.500\u00A0€")}</p>
              {regler ? (
                <div className="hd7-regler">
                  <label htmlFor="hd7-gehalt"><span>{tx("Jahresgehalt der Stelle")}</span><b>{euro(gehalt, basis)}</b></label>
                  <input id="hd7-gehalt" type="range" min={VON} max={BIS} step={SCHRITT} value={gehalt} onChange={(e) => setGehalt(Number(e.target.value))}
                    style={{ "--hd7-f": (gehalt - VON) / (BIS - VON) } as CSSProperties} />
                  <p className="hd7-regler-rand"><span>{euro(VON, basis)}</span><span>{tx("Regler bewegen")}</span><span>{euro(BIS, basis)}</span></p>
                </div>
              ) : <p className="hd7-unter">{tx("bei 90.000\u00A0€ Jahresgehalt (Beispiel)")}</p>}
            </div>
            <ol className="hd7-weg" aria-label={tx("Wann dein Honorar fällig wird")}>
              {SCHRITTE.map((s, i) => (
                <li key={s.name} data-ende={i === ENDE} style={{ "--hd7-i": i } as CSSProperties}>
                  <i className="hd7-punkt" aria-hidden="true" />
                  <b>{tx(s.name)}</b>
                  <span>{tx(s.satz)}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="hd7-klein mu-karte">
            <strong>{tx("15\u00A0%")}</strong>
            <b>{tx("vom Jahresgehalt, für dich")}</b>
            <span>{tx("Fällig mit der Einstellung.")}</span>
          </div>
          <div className="hd7-klein mu-karte">
            <strong>0</strong>
            <b>{tx("Rechnungen, die du schreibst")}</b>
            <span>{tx("Die Firma hat einen Rahmenvertrag mit Matchunt.")}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
