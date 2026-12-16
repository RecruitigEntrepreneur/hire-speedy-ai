// Gemeinsame Werte der Akademie-Sektionen ak1–ak15 (Akademie-Startseite, 10.12.2026).
// Adresse der Akademie-App: seit 13.12.2026 aus website/adressen.ts (im Labor die lokale App, sonst Produktion).
import { AKADEMIE_APP } from "@/startseite/website/adressen";
export { AKADEMIE_APP };
/** Erste offene Lektion (Etappe 0) und Eignungscheck: beides führt bis zur Klärung in die App. */
// 16.12.2026: neuer Eingang des Funnels (Name, E-Mail, Code). „?von=seite“ bleibt, damit „&paket=…“ der Paket-Knöpfe passt.
export const AKADEMIE_START = `${AKADEMIE_APP}/einstieg?von=seite`;
/** Platzhalter, die sichtbar bleiben, bis Marko sie freigibt. */
export const OFFEN = { datum: "[Datum]", anzahl: "[n]", name: "[Name]", telefon: "[Telefon]", monat: "[Monat 2027]" };
