/**
 * Wo die Akademie-App läuft (16.12.2026, Marko: „die Adresse der Akademie kann doch matchunt.ai/akademie sein“).
 * Zwei Wege, derselbe Code:
 *   1. Pfad:    <domain>/akademie/…        (live; braucht keine eigene Adresse und teilt die Anmeldung mit der Plattform)
 *   2. Adresse: akademie.<domain>/…        (lokale Testadressen wie akademie.localhost, oder Dev-Port 8081)
 * `<domain>/akademie` selbst (ohne etwas dahinter) bleibt die Akademie-Seite der Website.
 * Klein halten: main.tsx importiert diese Datei direkt.
 */
export const AKADEMIE_PFAD = '/akademie';

const ort = () => (typeof window === 'undefined' ? null : window.location);

/** Eigene Adresse (akademie.*) oder Dev-Port: die App liegt auf „/“. */
export function istAkademieHost(): boolean {
  const o = ort();
  return !!o && (o.hostname.startsWith('akademie.') || o.port === '8081');
}

/** Pfad unter /akademie/, z. B. /akademie/einstieg. Nicht /akademie und nicht /akademie/ (das ist die Website-Seite). */
export function istAkademiePfad(pfad: string): boolean {
  return pfad.startsWith(`${AKADEMIE_PFAD}/`) && pfad.replace(/\/+$/, '').length > AKADEMIE_PFAD.length;
}

/** Grundadresse für den Router und für normale Links: '' auf der eigenen Adresse, sonst '/akademie'. */
export const akademieBasis = (): string => (istAkademieHost() ? '' : AKADEMIE_PFAD);
