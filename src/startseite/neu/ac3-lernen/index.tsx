// Akademie C, „Was du lernst“ (15.12.2026): Fusion aus „Was du lernst“ (ab2) und dem Kartenstapel (hd12).
// Die acht Module bleiben, neu steht daneben ein gebautes Bild aus dem Kartenstapel. Der Stapel selbst entfällt.
// ⚠ Es gibt sechs Bilder für acht Module: Modul 6 und 7 zeigen ein Bild doppelt (Profil, Lektion), bis eigene da sind.
import AkademieBLernen from "../ab2-lernen";
import { BILDER } from "../hd12-akademie/Akademie";

const B = BILDER;
const JE_MODUL = [B.BildLektion, B.BildProfil, B.BildSuche, B.BildAnsprache, B.BildTest, B.BildProfil, B.BildLektion, B.BildZertifikat];

export default function AkademieCLernen() {
  return <AkademieBLernen bilder={JE_MODUL} />;
}
