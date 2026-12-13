// Die Akademie hat eine einzige öffentliche Seite: die Akademie-Seite der Matchunt-Website (13.12.2026, Marko:
// „die Akademie soll eine Seite bekommen, nicht mehrere“). Die App selbst zeigt keine eigene Startseite mehr.
// Lokal die Seite im Website-Labor, sonst die Website. Überschreibbar mit VITE_WEBSITE_AKADEMIE.
// ◆ Produktions-Adresse vor dem Livegang bestätigen.
export const WEBSITE_AKADEMIE: string =
  (import.meta.env.VITE_WEBSITE_AKADEMIE as string | undefined)
  ?? (typeof window !== 'undefined' && window.location.hostname.endsWith('localhost')
    ? 'http://localhost:3100/w/de?seite=hz'
    : 'https://matchunt.ai/akademie');
