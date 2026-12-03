// HD8: die fünf kleinen Fenster an den Knoten (Fassung der Bilder aus Sektion 18.1 für Headhunter). Karte, Kopf,
// Wechsel und Bewegungen wie dort; jede Bewegung startet, wenn die Linie den Knoten erreicht (data-da an der Station),
// läuft einmal und bleibt stehen. Reines CSS (hd8-bilder.css). Beispielwerte, keine echten Daten.
import type { CSSProperties, ReactNode } from "react";
// Grundstile zuerst (wie in 18.1: s18.css vor s181.css), damit die Fenster-Regeln sie überschreiben
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd8.css";
import "./hd8-bilder.css";

const STELLE = "Leitung Controlling";
const Haken = () => <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="m2.5 6.3 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Person = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9.2" r="4" /><path d="M4 22c0-4.6 3.6-7.4 8-7.4s8 2.8 8 7.4z" /></svg>;
/** Zwei Texte an derselben Stelle: der erste weicht zum Zeitpunkt t (Sekunden) dem zweiten. */
const Wechsel = ({ von, zu, t, klasse }: { von: ReactNode; zu: ReactNode; t: number; klasse?: string }) => (
  <span className={`hd8-v-wechsel ${klasse ?? ""}`} style={{ "--t": `${t}s` } as CSSProperties}><span>{von}</span><span>{zu}</span></span>
);
/** Zeitpunkt (Sekunden), zu dem ein Baustein mit .hd8-v-auf einrückt. */
const ab = (t: number, n = 0) => ({ "--t": `${t}s`, "--n": n }) as CSSProperties;

// 1 · Du wählst eine Stelle: anonym (Aufgabe, Branche, Region, Gehalt, kein Firmenname), dazu dein Honorar.
const FAKTEN = ["Maschinenbau", "Süddeutschland", "90.000 € Jahresgehalt"];
function BildStelle() {
  const tx = useTx();
  return (
    <div className="hd8-b hd8-v hd8-v-1">
      <div className="hd8-v-karte">
        <span className="hd8-v-kopf"><b>{tx(STELLE)}</b><em className="hd8-stand hd8-v-leise">{tx("Anonym")}</em></span>
        <span className="hd8-v-fakten">{FAKTEN.map((f, i) => <span key={f} className="hd8-v-auf" style={ab(0.5 + i * 0.3)}>{tx(f)}</span>)}</span>
        <span className="hd8-v-honorar hd8-v-auf" style={ab(1.5)}>
          <span><small>{tx("Dein Honorar (Beispiel)")}</small><b>{tx("13.500\u00A0€")}</b></span>
        </span>
        <Wechsel klasse="hd8-v-breit" t={2.4}
          von={<span className="hd8-knopf">{tx("Suche übernehmen")}</span>}
          zu={<span className="hd8-knopf hd8-v-uebernommen"><Haken />{tx("Suche übernommen")}</span>} />
      </div>
    </div>
  );
}

// 2 · Du sprichst mit der Kandidatin: der Gesprächsleitfaden, Frage für Frage abgehakt.
const FRAGEN = ["Warum jetzt ein Wechsel?", "Was reizt an der Aufgabe?", "Welches Gehalt passt?", "Wann ist ein Start möglich?"];
function BildGespraech() {
  const tx = useTx();
  return (
    <div className="hd8-b hd8-v hd8-v-2">
      <div className="hd8-v-karte">
        <span className="hd8-v-kopf"><b>{tx("Gesprächsleitfaden")}</b><Wechsel t={3.4} von={<em className="hd8-stand hd8-v-leise">{tx("Im Gespräch")}</em>} zu={<em className="hd8-stand">{tx("Fertig")}</em>} /></span>
        <ul className="hd8-v-fragen">
          {FRAGEN.map((f, i) => <li key={f} className="hd8-v-auf" style={ab(0.4 + i * 0.2, i)}><i className="hd8-v-haken"><Haken /></i>{tx(f)}</li>)}
        </ul>
      </div>
    </div>
  );
}

// 3 · Du stellst sie vor: die Vorstellung, wie die Firma sie sieht – ohne Namen, vorgestellt von dir.
function BildVorstellung() {
  const tx = useTx();
  return (
    <div className="hd8-b hd8-v hd8-v-3">
      <div className="hd8-v-karte">
        <span className="hd8-v-kopf"><b>{tx(STELLE)}</b><Wechsel t={2.1} von={<em className="hd8-stand hd8-v-leise">{tx("Entwurf")}</em>} zu={<em className="hd8-stand">{tx("Vorgestellt")}</em>} /></span>
        <span className="hd8-v-reihe hd8-v-auf" style={ab(0.5)}>
          <span className="hd8-v-kreis">{tx("K{n}", { n: 1 })}</span>
          <span className="hd8-v-wer"><b>{tx("Kandidatin 1")}</b><small>{tx("Leiterin Controlling, Maschinenbau")}</small></span>
        </span>
        <span className="hd8-v-von hd8-v-auf" style={ab(1.1)}>
          <span className="hd8-v-ich"><Person /></span>
          <span>{tx("Vorgestellt von:")} <b>{tx("Du")}</b></span>
        </span>
      </div>
    </div>
  );
}

// 4 · Sie gibt ihren Namen frei: die Anfrage, wie die Kandidatin sie sieht; sie tippt auf „Freigeben“.
function BildFreigabe() {
  const tx = useTx();
  return (
    <div className="hd8-b hd8-v hd8-v-4">
      <div className="hd8-v-karte">
        <span className="hd8-v-kopf"><b>{tx(STELLE)}</b><Wechsel t={2.3} von={<em className="hd8-stand hd8-v-leise">{tx("Angefragt")}</em>} zu={<em className="hd8-stand hd8-v-voll hd8-v-haken-text"><Haken />{tx("Freigegeben")}</em>} /></span>
        <span className="hd8-marke hd8-v-auf" style={ab(0.5)}>{tx("Anfrage an die Kandidatin")}</span>
        <b className="hd8-v-frage hd8-v-auf" style={ab(0.7)}>{tx("Name für die Firma freigeben?")}</b>
        <span className="hd8-v-wahl hd8-v-auf" style={ab(1)}>
          <span className="hd8-v-nein">{tx("Später")}</span>
          <span className="hd8-v-ja">{tx("Freigeben")}</span>
        </span>
      </div>
    </div>
  );
}

// 5 · Die Firma stellt ein: der Vertrag wird unterschrieben, die Karte wird „Eingestellt“, dein Honorar ist fällig.
function BildEinstellung() {
  const tx = useTx();
  return (
    <div className="hd8-b hd8-v hd8-v-5">
      <div className="hd8-v-karte">
        <span className="hd8-v-kopf"><b>{tx(STELLE)}</b><Wechsel t={2.4} von={<em className="hd8-stand hd8-v-leise">{tx("Angebot angenommen")}</em>} zu={<em className="hd8-stand hd8-v-voll">{tx("Eingestellt")}</em>} /></span>
        <span className="hd8-marke">{tx("Arbeitsvertrag")}</span>
        <svg className="hd8-v-sign" viewBox="0 0 180 44" fill="none"><path pathLength={100} d="M6 30c10-18 18-22 20-12s-6 18-2 16 12-22 18-20 0 18 6 16 10-14 16-12 2 10 8 8 12-8 22-6 20 4 40-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span className="hd8-v-honorar hd8-v-auf" style={ab(2.9)}>
          <span><small>{tx("Dein Honorar, Beispiel")}</small><b>{tx("13.500\u00A0€")}</b></span>
          <em className="hd8-stand">{tx("fällig")}</em>
        </span>
      </div>
    </div>
  );
}

export const BILDER = [<BildStelle key="1" />, <BildGespraech key="2" />, <BildVorstellung key="3" />, <BildFreigabe key="4" />, <BildEinstellung key="5" />];
