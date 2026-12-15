import { useSyncExternalStore } from 'react';

/**
 * Steht der Cookie-Hinweis gerade offen? Der Rundgang wartet so lange: Der Hinweis liegt unten
 * über der Seite, und das Licht des Rundgangs fiel sonst auf ihn statt auf das Ziel dahinter
 * (Marko 17.11.: „hier stimmt was nicht“ bei „Ihre Stelle steht schon hier“).
 */
let open = false;
const listeners = new Set<() => void>();

export function setCookieBannerOpen(value: boolean) {
  if (open === value) return;
  open = value;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function useCookieBannerOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open, () => false);
}

/**
 * „Cookie-Einstellungen“ im Fuß der Website (30.11.2026): Der Hinweis öffnet sich auch nach einer Zustimmung
 * wieder, gleich mit den Einstellungen, damit sich die Wahl jederzeit ändern lässt (Widerruf so einfach wie Zustimmung).
 */
const ANFRAGE = 'matchunt:cookie-einstellungen';

export function oeffneCookieEinstellungen() {
  window.dispatchEvent(new Event(ANFRAGE));
}

export function aufCookieEinstellungen(fn: () => void): () => void {
  window.addEventListener(ANFRAGE, fn);
  return () => window.removeEventListener(ANFRAGE, fn);
}
