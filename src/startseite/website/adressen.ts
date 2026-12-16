// Adressen der Website-Seiten in der App (vom Übernahme-Skript geschrieben, im Labor zeigen sie auf /w und /seiten/h).
export const SEITEN = {
  "start": "/",
  "ablauf": "/#ablauf",
  "honorar": "/#honorar",
  "headhunter": "/headhunter",
  "karriere": "/karriere",
  "akademie": "/akademie",
  "anmelden": "/auth",
  "anmeldenUnternehmen": "/anmelden",
  "anmeldenHeadhunter": "/recruiter/login"
};

/** Akademie-App (15.12.2026): läuft auf akademie.<domain> derselben App (src/main.tsx). Aus dem Host abgeleitet,
 *  damit die Knöpfe live, in der Vorschau und lokal (akademie.localhost) stimmen. */
const ORT = typeof window !== 'undefined' ? window.location : null;
export const AKADEMIE_APP = ORT
  ? `${ORT.protocol}//akademie.${ORT.hostname.replace(/^www\./, '')}${ORT.port ? `:${ORT.port}` : ''}`
  : 'https://akademie.matchunt.ai';
/** Anmeldung der Akademie: nach dem Anmelden direkt auf den Lernweg. */
// 16.12.2026: ohne „next“, die Akademie bringt jeden an seine Stelle (Bewerbung, Zusage oder Lernweg).
export const AKADEMIE_ANMELDEN = `${AKADEMIE_APP}/auth`;

/** Kontakt im Fuß – dieselben Angaben wie im Impressum. */
export const KONTAKT = { email: "info@bluewater-bridge.de", telefon: "+49 89 380 30 73 0", telefonLink: "tel:+498938030730" };
