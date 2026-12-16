// Die Akademie hat eine einzige öffentliche Seite: die Akademie-Seite der Matchunt-Website unter /akademie
// (13.12.2026, Marko: „die Akademie soll eine Seite bekommen, nicht mehrere“; 15.12.2026: Seite „Akademie C“ geht live).
// Die App läuft auf akademie.<domain>, die Website auf <domain>. Die Adresse der Seite ergibt sich daraus:
// akademie.matchunt.ai → https://matchunt.ai/akademie, lokal akademie.localhost:8131 → http://localhost:8131/akademie.
// Überschreibbar mit VITE_WEBSITE_AKADEMIE. Ohne akademie.-Adresse (z. B. Dev-Port 8081) zeigt die App ihre eigene Startseite.
import { AKADEMIE_PFAD, istAkademiePfad } from '@/akademiePfad';

function ausDemHost(): string | null {
  if (typeof window === 'undefined') return null;
  const { protocol, hostname, port } = window.location;
  // Live läuft die App unter <domain>/akademie/… (src/akademiePfad.ts): die Seite liegt auf derselben Adresse.
  if (istAkademiePfad(window.location.pathname)) return `${window.location.origin}${AKADEMIE_PFAD}`;
  if (!hostname.startsWith('akademie.')) return null;
  return `${protocol}//${hostname.slice('akademie.'.length)}${port ? `:${port}` : ''}/akademie`;
}
const ausEinstellung = (import.meta.env.VITE_WEBSITE_AKADEMIE as string | undefined)?.trim();
export const WEBSITE_AKADEMIE: string | null = ausEinstellung || ausDemHost();
/** Die Website selbst (Impressum, Datenschutz, AGB): dieselbe Adresse wie die Akademie-Seite, sonst matchunt.ai. */
export const WEBSITE: string = WEBSITE_AKADEMIE ? WEBSITE_AKADEMIE.replace(/\/akademie\/?$/, '') : 'https://matchunt.ai';
