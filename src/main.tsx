// Feedback-Lasche: Fehler, Klickpfad und Netzwerk ab dem ersten Skript mitschreiben.
// Muss vor allem anderen stehen (supabase-js merkt sich fetch beim Anlegen).
import "./lib/feedback/install";
import { createRoot } from "react-dom/client";
import { Suspense, lazy } from "react";
import "./index.css";
import { i18nReady, i18nTeile } from "./i18n";
import "./i18n/profileSync";
import { istWebsitePfad } from "./websitePfade";

// Host-/Port-basierter App-Split: akademie.* (Prod) oder Dev-Port :8081 -> AcademyApp,
// sonst Matchunt. Beide teilen Supabase, Typen & i18n. Lazy geladen -> getrennte Bundles.
const App = lazy(() => import("./App.tsx"));
const AcademyApp = lazy(() => import("./academy/AcademyApp.tsx"));
// Die login-freie Jobaufnahme bekommt ein eigenes Bundle: sie wird kalt aus
// einer E-Mail geöffnet, oft mobil, und hat mit Dashboard, Admin und Academy
// nichts zu tun. App.tsx importiert alle ~90 Seiten eager (> 2 MB gebaut).
const IntakeApp = lazy(() => import("./IntakeApp.tsx"));
// Die öffentliche Website (/, /headhunter, /karriere, Rechtstexte) ebenso: eigenes, leichtes Bündel.
const WebsiteApp = lazy(() => import("./WebsiteApp.tsx"));

// Hell oder dunkel schon vor dem ersten Zeichnen (kein Aufblitzen). Wie useTheme/startTheme: Es zählt nur eine echte
// Wahl; sonst starten die Einstiege von außen hell (Kunden-Aufnahme, Kunden-Anmeldung, Headhunter-Onboarding).
const themeSpeicher = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const themeGewaehlt = themeSpeicher('matchunt-theme-gewaehlt') === '1';
const hellerEinstieg = isGuestIntakePath() || window.location.pathname === '/anmelden' || window.location.pathname.startsWith('/recruiter/onboarding');
if (themeGewaehlt ? themeSpeicher('matchunt-theme') === 'light' : hellerEinstieg) {
  document.documentElement.classList.add('light');
}

function isAcademyHost(): boolean {
  const { hostname, port } = window.location;
  // Produktion: akademie.matchunt.* -> Akademie.
  if (hostname.startsWith("akademie.")) return true;
  // Dev: die Akademie läuft auf einem eigenen Port (npm run dev:academy -> :8081).
  if (port === "8081") return true;
  return false;
}

/** Der Aufnahme-Link läuft auf der kanonischen Domain, aber in eigenem Bundle. */
function isGuestIntakePath(): boolean {
  const path = window.location.pathname;
  return path.startsWith("/start/") || path.startsWith("/aufnahme/");
}

const website = !isAcademyHost() && istWebsitePfad(window.location.pathname);
const Root = isAcademyHost() ? AcademyApp : isGuestIntakePath() ? IntakeApp : website ? WebsiteApp : App;

// Erst starten, wenn die Texte der gewählten Sprache da sind (siehe i18n/index.ts). Die Website hat ihre
// eigenen Texte und braucht aus der App nur den Cookie-Hinweis.
void (website ? i18nTeile(["privacy"]) : i18nReady()).then(() => {
  createRoot(document.getElementById("root")!).render(
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <Root />
    </Suspense>,
  );
});
