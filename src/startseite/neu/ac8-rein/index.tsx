// Akademie C, „So kommst du rein“ (15.12.2026): Fusion aus „So kommst du rein“ (ab4) und dem Formular aus
// „Der Eignungscheck beginnt hier“ (ak35). Das kleine Formular ist jetzt Schritt 1 und steht neben der Überschrift.
// Kein Datum, keine Platzzahl, kein „Eignungscheck“ mehr: der Weg ist anmelden → Paket → Freischaltung → Dashboard.
// ◆ Die App muss branche und stunden aus der Adresse noch übernehmen (wie in ak35).
import { useState, type FormEvent } from "react";
import { AKADEMIE_START } from "../ak-gemeinsam";
import AkademieBWeg from "../ab4-weg";
import { BEREICHE } from "../hd5-bereiche/Bereiche";
import { Zeichen } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import "./ac8.css";

// 15.12.2026 (Marko: „die Icons der Branchen … klickbar wie bei Airbnb“): statt Textfeld die zehn Bereiche als Kacheln.
const KURZ = ["Technik", "Vertrieb", "Finanzen", "IT", "Medizin", "Einkauf", "Personal", "Recht", "Marketing", "Führung"];

const STUNDEN = [{ wert: "unter-8", text: "unter 8" }, { wert: "8-10", text: "8–10" }, { wert: "mehr-als-10", text: "mehr als 10" }];

function Formular() {
  const [branche, setBranche] = useState("");
  const [stunden, setStunden] = useState("");
  const [fehler, setFehler] = useState<{ branche?: boolean; stunden?: boolean }>({});
  const weiter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const b = branche;
    const f = { branche: !b, stunden: !stunden };
    setFehler(f);
    if (f.branche || f.stunden) return;
    const trenner = AKADEMIE_START.includes("?") ? "&" : "?";
    window.location.assign(`${AKADEMIE_START}${trenner}branche=${encodeURIComponent(b)}&stunden=${encodeURIComponent(stunden)}`);
  };
  return (
    <form className="ac8-karte" noValidate onSubmit={weiter} aria-labelledby="ac8-schritt">
      <p id="ac8-schritt" className="ac8-schritt"><b>Anmelden</b> · Schritt 1 von 4</p>
      <fieldset className="ac8-feld">
        <legend>In welchem Bereich kennst du dich aus?</legend>
        <div className="ac8-bereiche">
          {BEREICHE.map((x, i) => (
            <label key={x.name} title={x.name}>
              <input type="radio" name="branche" value={x.name} checked={branche === x.name}
                onChange={() => { setBranche(x.name); if (fehler.branche) setFehler({ ...fehler, branche: false }); }} />
              <span><Zeichen art={x.z} an neu={branche === x.name ? 1 : 0} /><b>{KURZ[i]}</b><i className="ac8-leser">{x.name}</i></span>
            </label>
          ))}
        </div>
        {fehler.branche && <em className="ac8-fehler">Wähle einen Bereich.</em>}
      </fieldset>
      <fieldset className="ac8-feld">
        <legend>Wie viele Stunden pro Woche hast du?</legend>
        <div className="ac8-wahl">
          {STUNDEN.map((s) => (
            <label key={s.wert}>
              <input type="radio" name="stunden" value={s.wert} checked={stunden === s.wert}
                onChange={() => { setStunden(s.wert); if (fehler.stunden) setFehler({ ...fehler, stunden: false }); }} />
              <span>{s.text}</span>
            </label>
          ))}
        </div>
        {fehler.stunden && <em className="ac8-fehler">Wähle eine Angabe.</em>}
        {!fehler.stunden && stunden === "unter-8" && <p className="ac8-hinweis">Plane 8–10 Stunden pro Woche ein.</p>}
      </fieldset>
      <button type="submit" className="mu-knopf ac8-weiter">Weiter zur Anmeldung</button>
      <p className="ac8-klein">Weiter geht es in der Akademie-App.</p>
    </form>
  );
}

export default function AkademieCRein() {
  return <AkademieBWeg rechts={<Formular />} />;
}
