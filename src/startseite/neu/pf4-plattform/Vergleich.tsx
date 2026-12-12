// Vergleichs-Karte in Plattform 60.4 (30.11.2026, Marko: Variante B). Sie steht statt der Karten „Interviews mit
// Terminvorschlag“ und „Die passende Person liest keine Anzeigen.“ links neben den Werkzeugen. Drei Spalten (Marko:
// „wieso keine 3 Spalten?“): Jobbörsen | Headhunter und Agenturen (einzeln beauftragt, mit Personalberatungen) |
// Matchunt. Zugeklappt die fünf stärksten Punkte, mit dem Umschalter alle 19, sortiert nach Stärke (Chat vom 30.11.).
// Quellen: Cubia 2023 (8 % / 53 %), BDU Personalberatung 2023 (Ø 27 %), GVP Barometer 2025 (79 % unpassend).
// VOR DEM LIVEGANG PRÜFEN (stehen hier schon, weil Marko erst alles sammeln will):
//   14 „Kein Kandidat doppelt“ im Live-Test bestätigen · 15 „Angebot und Vertrag“: DocuSign noch Demo ·
//   16 „Ihr Team“: Einladen nicht überall live · 12 „Rechnung“: Kundenrechnung teils von Hand.
// Texte noch nicht übersetzt (en/sv/nb folgen, wenn die Zeilen feststehen); tx() gibt bis dahin Deutsch zurück.
// 10.12.2026 (Marko): Logo im Kopf der Matchunt-Spalte, Gesichter bei „Viele geprüfte Headhunter“ (KI-Beispielgesichter
// aus fotos.ts, keine echten Headhunter) und zugeklappt 7 statt 5 Punkte, damit die Karte nicht leer endet.
// Danach: Gesichter und „+“, Spaltenkopf größer, Linien in der Matchunt-Spalte blau getönt, „–“ heller.
// 12.12.2026 (Marko): vier statt fünf Gesichter, auf dem Handy wirkte die Reihe gequetscht.
import { useState } from "react";
import { kl } from "@/startseite/nachbau/rampTakt";
import { useTx } from "@/startseite/website/uebersetzen";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { hhFoto } from "@/startseite/matchunt/fotos";

/** was: Zeile · jb: Jobbörsen · hh: Headhunter und Agenturen · wir: Matchunt · gesichter: Fotos vor dem Text */
type Zeile = { was: string; jb: string; hh: string; wir: string; gesichter?: boolean };

const STARK: Zeile[] = [
  { was: "Wer sucht für Sie", jb: "Niemand, Sie sortieren Bewerbungen", hh: "Ein Headhunter oder Berater", wir: "Viele geprüfte Headhunter", gesichter: true },
  { was: "Honorar bei Einstellung", jb: "–", hh: "Ø 27 %²", wir: "20 %" },
  { was: "Kosten vorab", jb: "Anzeigenpreis", hh: "Oft Retainer oder Anzahlung", wir: "Keine" },
  { was: "Wen Sie erreichen", jb: "Die 8 %, die suchen¹", hh: "Ein Netzwerk", wir: "Die 53 %, die offen wären¹" },
  { was: "Vorschläge", jb: "Bewerbungsflut", hh: "Oft ungefragte Profile³", wir: "Interview vor jedem Vorschlag" },
  // 10.12.2026: aus „Was wir Ihnen abnehmen“ nach oben, die Karte hatte unten Platz
  { was: "Qualität der Headhunter", jb: "–", hh: "Selbst einschätzen", wir: "Geprüft vor dem Start" },
  { was: "Verträge", jb: "Je Anzeige oder Abo", hh: "Je Suche ein Auftrag", wir: "Ein Rahmenvertrag für alle Stellen" },
];

const GRUPPEN: { titel: string; zeilen: Zeile[] }[] = [
  {
    titel: "Was wir Ihnen abnehmen",
    zeilen: [
      { was: "Gesprächsnotizen", jb: "Nur die Bewerbung", hh: "Je nach Anbieter", wir: "Zu jedem Kandidaten" },
      { was: "Vertrauliche Suche", jb: "Anzeige öffentlich", hh: "Teilweise", wir: "Firmenname erst bei Übernahme der Suche" },
      { was: "Termine", jb: "Selbst vereinbaren", hh: "Per Mail und Telefon", wir: "Aus Ihrem Kalender, mit Teams-Link" },
      { was: "Feedback", jb: "Absage per Mail", hh: "Per Mail und Telefon", wir: "Ein Klick, direkt beim Headhunter" },
      { was: "Rechnung", jb: "Je Anzeige", hh: "Je Anbieter eine", wir: "Eine von Matchunt, erst bei Einstellung" },
    ],
  },
  {
    titel: "Außerdem",
    zeilen: [
      { was: "Stelle ausschreiben", jb: "Anzeige selbst schreiben", hh: "Briefing-Termin", wir: "Aus Ihrer Anzeige, ohne Konto" },
      { was: "Kein Kandidat doppelt", jb: "–", hh: "Bei mehreren Beauftragten ungeregelt", wir: "Wer zuerst vorschlägt, zählt" },
      { was: "Angebot und Vertrag", jb: "Selbst", hh: "Selbst", wir: "Über Matchunt verschicken und unterschreiben lassen" },
      { was: "Ihr Team entscheidet mit", jb: "Je nach Portal", hh: "–", wir: "Kollegen einladen, gemeinsam bewerten" },
      { was: "KI", jb: "Je nach Portal", hh: "–", wir: "Bereitet vor, bewertet keine Kandidaten" },
      { was: "Standort und Daten", jb: "Deutschland", hh: "Deutschland", wir: "Deutschland, Daten in Europa, DSGVO-konform" },
      { was: "Wenn die Person geht", jb: "–", hh: "Je nach Vertrag", wir: "Grundpaket: nichts · mit Continuity: neue Suche" },
    ],
  },
];

export function Vergleich() {
  const tx = useTx();
  const [alle, setAlle] = useState(false);
  const zeile = (z: Zeile) => (
    <tr key={z.was}>
      <th scope="row">{tx(z.was)}</th>
      <td className={kl("pf4-vgl-jb", z.jb === "–" && "leer")}><span className="pf4-vgl-klein">{tx("Jobbörsen")}: </span>{tx(z.jb)}</td>
      <td className={kl("pf4-vgl-hh", z.hh === "–" && "leer")}><span className="pf4-vgl-klein">{tx("Headhunter und Agenturen")}: </span>{tx(z.hh)}</td>
      <td className="pf4-vgl-wir">
        {z.gesichter && (
          <span className="pf4-vgl-gesichter" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => {
              const f = hhFoto(i);
              return f ? <img key={i} src={f} alt="" loading="lazy" /> : <i key={i} />;
            })}
            {/* ohne Zahl: die Website nennt keine Anzahl geprüfter Headhunter */}
            <b>+</b>
          </span>
        )}
        {tx(z.wir)}
      </td>
    </tr>
  );
  return (
    <article className={kl("s602-k pf4-vgl", alle && "offen")} aria-labelledby="pf4-vgl-titel">
      <div className="pf4-vgl-kopf">
        <h3 className="s602-kt" id="pf4-vgl-titel">{tx("Was Sie bei Matchunt bekommen.")}</h3>
        <div className="pf4-vgl-schalter" role="group" aria-label={tx("Umfang des Vergleichs")}>
          <button type="button" aria-pressed={!alle} onClick={() => setAlle(false)}>
            {/* Handy: zugeklappt nur die ersten 5, damit die Galerie-Karten nicht alle länger werden (10.12.2026) */}
            <span className="pf4-vgl-n7">{tx("Die 7 wichtigsten")}</span><span className="pf4-vgl-n5">{tx("Die 5 wichtigsten")}</span>
          </button>
          <button type="button" aria-pressed={alle} onClick={() => setAlle(true)}>{tx("Alle 19")}</button>
        </div>
      </div>
      <table className="pf4-vgl-tabelle">
        <thead>
          <tr>
            <td />
            <th scope="col" className="pf4-vgl-jb">{tx("Jobbörsen")}</th>
            <th scope="col" className="pf4-vgl-hh">{tx("Headhunter und Agenturen")}</th>
            <th scope="col" className="pf4-vgl-wir"><span className="pf4-vgl-marke"><MatchuntLogo size={24} />Matchunt</span></th>
          </tr>
        </thead>
        <tbody>{STARK.map(zeile)}</tbody>
        {alle && GRUPPEN.map((g) => (
          <tbody key={g.titel} className="pf4-vgl-mehr">
            <tr className="pf4-vgl-gruppe"><th colSpan={4} scope="colgroup">{tx(g.titel)}</th></tr>
            {g.zeilen.map(zeile)}
          </tbody>
        ))}
      </table>
      {/* 30.11.2026 (Marko): Zusatzsatz und großer Knopf unten entfernt, damit darunter „Feedback und Vertrag“ passt.
          Umschalten nur noch oben. */}
      <p className="pf4-vgl-quelle">
        {tx("Jobbörsen wie StepStone oder Indeed. Headhunter und Agenturen: einzeln beauftragt.")}{" "}
        ¹ Cubia 2023 · ² BDU 2023 · ³ GVP 2025
      </p>
    </article>
  );
}
