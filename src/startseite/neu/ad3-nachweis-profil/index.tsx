// Akademie C, „Abschluss und Profil“, Fassung C (15.12.2026): das ganze Beispiel-Profil als Bühne, der Eintrag hervorgehoben.
import { AKADEMIE_START } from "../ak-gemeinsam";
import { Nachweis, Profil } from "../ad-nachweis/Teile";
import "./ad3.css";

export default function NachweisProfil() {
  return (
    <section className="ad ad3" aria-labelledby="ad3-h">
      <div className="mu-wrap ad3-raster">
        <div className="ad3-links">
          <h2 id="ad3-h" className="mu-h2">So sieht dein Profil <span className="mu-leise">danach aus.</span></h2>
          <p className="mu-text">Nach der bestandenen Prüfung bekommst du deinen Nachweis. Mit einem Klick steht er in deinem Profil, und jeder kann ihn prüfen.</p>
          <a className="mu-knopf" href={AKADEMIE_START}>Akademie starten</a>
          <div className="ad3-karte"><Nachweis schraeg /></div>
        </div>
        <div className="ad3-rechts"><Profil ganz /></div>
      </div>
    </section>
  );
}
