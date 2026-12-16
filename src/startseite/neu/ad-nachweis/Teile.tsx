// Gemeinsame Bausteine der drei Fassungen „Abschluss und Profil“ (ad1, ad2, ad3), 15.12.2026.
// Der Nachweis folgt der echten Karte der Akademie-App (features/nachweis/NachweisKarte.tsx), Wortlaut von dort.
// ⚠ Beispiel: Name, Firma, Jahr 2027. Nummer und Datum bleiben Platzhalter in eckigen Klammern.
// ⚠ Das Profil ist ein eigener, neutraler Nachbau, kein Logo und kein Aussehen eines Netzwerks.
// Nie „zertifiziert“ oder „anerkannt“. Matchunt steht nur beim Abschluss, nie als Arbeitgeber.
import { MatchuntLogo } from "@/startseite/seite/Logo";
import "./ad.css";

export const ABSCHLUSS = "Matchunt Akademie · Abschluss 2027";

export function Nachweis({ schraeg }: { schraeg?: boolean }) {
  return (
    <div className={schraeg ? "ad-karte ad-schraeg" : "ad-karte"}>
      <p className="ad-karte-kopf"><MatchuntLogo size={24} />Matchunt Akademie</p>
      <p className="ad-karte-titel">Abschluss 2027</p>
      <p className="ad-karte-name">Anna Weber <span className="ad-bsp">Beispiel</span></p>
      <p className="ad-karte-klein">Nr. [Nummer] · ausgestellt am [Datum]</p>
      <p className="ad-karte-klein">Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</p>
    </div>
  );
}

export function Eintrag({ hell }: { hell?: boolean }) {
  return (
    <div className={hell ? "ad-eintrag ad-eintrag-an" : "ad-eintrag"}>
      <span className="ad-eintrag-logo" aria-hidden="true"><MatchuntLogo size={26} /></span>
      <div>
        <p className="ad-eintrag-titel">{ABSCHLUSS}</p>
        <p className="ad-eintrag-zeile">Matchunt · Ausgestellt: [Monat Jahr]</p>
        <p className="ad-eintrag-zeile">Nachweis-Nr. [Nummer]</p>
        <span className="ad-eintrag-knopf">Nachweis anzeigen</span>
      </div>
    </div>
  );
}

export function Profil({ ganz }: { ganz?: boolean }) {
  return (
    <div className="ad-profil" role="img" aria-label="Beispiel: So steht der Abschluss in einem Berufsprofil unter Lizenzen und Zertifikate.">
      {ganz && (
        <>
          <div className="ad-profil-band" />
          <div className="ad-profil-kopf">
            <span className="ad-profil-bild">AW</span>
            <div>
              <p className="ad-profil-name">Anna Weber <span className="ad-bsp">Beispiel</span></p>
              <p className="ad-profil-zeile">Headhunterin für Vertrieb · selbstständig</p>
            </div>
          </div>
          <p className="ad-profil-h">Berufserfahrung</p>
          <div className="ad-eintrag">
            <span className="ad-eintrag-logo ad-eintrag-leer" aria-hidden="true">W</span>
            <div>
              <p className="ad-eintrag-titel">Inhaberin</p>
              <p className="ad-eintrag-zeile">Weber Personalberatung (Beispiel) · Selbstständig</p>
            </div>
          </div>
        </>
      )}
      <p className="ad-profil-h">Lizenzen und Zertifikate</p>
      <Eintrag hell={ganz} />
    </div>
  );
}
