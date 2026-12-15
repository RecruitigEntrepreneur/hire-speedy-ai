// Herkunft weitergeben, ohne etwas im Browser zu speichern (Stufe 1, ohne Einwilligung):
// Kam der Besucher über einen Kampagnen-Link (?quelle=…), wandert die Quelle in der Adresse mit –
// zu den eigenen Seiten und in die App (/start, Anmelden). Die App bekommt dazu die Sprache (?lang=).

const ist = (host: string) => host === "matchunt.ai" || host.endsWith(".matchunt.ai");

export function mitHerkunft(ziel: string): string {
  if (typeof window === "undefined" || !ziel || ziel.startsWith("#") || ziel.startsWith("mailto:") || ziel.startsWith("tel:")) return ziel;
  let u: URL;
  try { u = new URL(ziel, window.location.href); } catch { return ziel; }
  const app = ist(u.hostname);
  const eigen = u.origin === window.location.origin;
  if (!app && !eigen) return ziel; // fremde Seiten bekommen nichts mit
  const quelle = new URLSearchParams(window.location.search).get("quelle");
  if (quelle && !u.searchParams.has("quelle")) u.searchParams.set("quelle", quelle);
  const code = document.querySelector<HTMLElement>("[data-mu-sprache]")?.dataset.muSprache;
  if (app && code && !u.searchParams.has("lang")) u.searchParams.set("lang", code);
  return eigen ? `${u.pathname}${u.search}${u.hash}` : u.toString();
}

// Onboarding in neuem Tab (03.12.2026, Marko: „wenn man die CTA klickt und ins Onboarding starten soll, als neuer Tab,
// so dass wir die Website offen behalten“): Kunden-Aufnahme /start/… und Headhunter-Bewerbung /recruiter/onboarding.
// Anmelden und alle übrigen Links bleiben im selben Tab.
export function istOnboarding(ziel: string): boolean {
  if (typeof window === "undefined" || !ziel) return false;
  let u: URL;
  try { u = new URL(ziel, window.location.href); } catch { return false; }
  if (u.origin !== window.location.origin && !ist(u.hostname)) return false;
  return u.pathname === "/start" || u.pathname.startsWith("/start/") || u.pathname.startsWith("/recruiter/onboarding");
}

/** Für Weiterleitungen per Skript (Suchfeld, Aufnahme-Fenster): Onboarding in neuem Tab, sonst wie bisher im selben.
 *  Blockt der Browser das neue Fenster, geht es im selben Tab weiter. */
export function oeffne(ziel: string): void {
  const url = mitHerkunft(ziel);
  if (istOnboarding(url)) {
    const tab = window.open(url, "_blank");
    if (tab) { tab.opener = null; return; }
  }
  window.location.href = url;
}
