// Neue Sektion HD2 „Wer schon sucht“ (Für Headhunter, 02.12.2026): Fassung von Sektion 9.2 „Logos“
// (matchunt/s09-2-logos) mit Inhalten für Headhunter. Aufbau, Linien, Eck-Marken, Abstände und das ruhige Aufhellen
// Platz für Platz unverändert, Präfix hd2- statt s09-/s092-. Statt acht Firmenlogos stehen in derselben flachen Reihe
// acht Headhunter: rundes Foto, Name, Fachgebiet – je einer aus jedem der acht Bereiche.
// OFFEN (Prüfpunkte):
// - Fotos sind KI-Beispielgesichter (matchunt/fotos.ts), Namen Platzhalter („Headhunter 1“ …). Vor dem Livegang echte
//   Headhunter mit Zustimmung zu Name und Foto einsetzen oder bewusst so lassen; die Zeile „Beispiele …“ sagt das.
// - Fotos einfarbig wie die Logos der Vorlage, beim Zeigen mit der Maus in Farbe. Falls lieber immer in Farbe: in
//   hd2.css den Filter von .hd2-foto entfernen.
/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import { useTx } from "@/startseite/website/uebersetzen";
import { hhFoto } from "@/startseite/matchunt/fotos";
import "./hd2.css";

type Platz = { name: string; fach: string; foto?: string | null; logo?: string };

// Erster Platz: KMB Partners, echte Agentur. Danny Kostic-Bagci (Managing Partner) hat das Logo am 02.12.2026 per
// Mail für die Website geschickt (Vektordatei KMB-Logo-V1.ai, hier als SVG). Fachgebiete laut kmb-partners.com.
const KMB: Platz = { name: "KMB Partners", fach: "IT, Life Science, Engineering", logo: "/logos/headhunter/kmb-partners.svg" };
// Dahinter sieben Beispiele, je einer pro übrigem Bereich (IT deckt KMB ab), keine echten Personen.
const BEREICHE = ["Technik und Produktion", "Vertrieb", "Finanzen", "Einkauf und Logistik", "Personal", "Marketing", "Geschäftsführung"];
const HEADHUNTER: Platz[] = [KMB, ...BEREICHE.map((fach, i) => ({ name: `Headhunter ${i + 1}`, fach, foto: hhFoto(i) }))];

export function Leiste() {
  const tx = useTx();
  return (
    <section className="hd2">
      <div className="mu-wrap">
        <div className="hd2-kopf">
          <h2 className="mu-h2">{tx("Diese Headhunter suchen schon über Matchunt.")}</h2>
          <p className="mu-text mu-leise">{tx("Selbstständige und kleine Agenturen, in allen acht Bereichen.")}</p>
        </div>
        <div className="hd2-reihe">
          <i className="hd2-eck" data-wo="ol" aria-hidden="true" />
          <i className="hd2-eck" data-wo="or" aria-hidden="true" />
          <i className="hd2-eck" data-wo="ul" aria-hidden="true" />
          <i className="hd2-eck" data-wo="ur" aria-hidden="true" />
          <ul className="hd2-liste">
            {HEADHUNTER.map((h, i) => (
              <li key={h.name} className="hd2-platz" style={{ "--hd2-i": i } as CSSProperties}>
                {h.logo ? (
                  <span className="hd2-person">
                    <img className="hd2-logo" src={h.logo} alt={h.name} loading="lazy" />
                    <span className="hd2-fach">{tx(h.fach)}</span>
                  </span>
                ) : (
                  <span className="hd2-person">
                    {h.foto ? <img className="hd2-foto" src={h.foto} alt="" loading="lazy" /> : <i className="hd2-foto" aria-hidden="true" />}
                    <span className="hd2-name">{tx(h.name)}</span>
                    <span className="hd2-fach">{tx(h.fach)}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
        <p className="mu-klein hd2-note">{tx("KMB Partners mit Freigabe. Die übrigen sind Beispiele, Namen und Fotos erst nach Freigabe.")}</p>
      </div>
    </section>
  );
}
