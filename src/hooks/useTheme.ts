import { useState, useEffect, useCallback } from 'react';

type Theme = 'dark' | 'light';

const STORAGE_KEY = 'matchunt-theme';
const SYNC_EVENT = 'matchunt:theme';
/** Merker: hell/dunkel wurde wirklich gewählt (Knopf oder Einstellungen), nicht nur als Standard einer Seite gespeichert. */
export const WAHL_KEY = 'matchunt-theme-gewaehlt';

/**
 * Hell oder dunkel beim Öffnen (03.12.2026, Marko: „einfach hell Standard“ – Luca sah die Kunden-Aufnahme dunkel,
 * weil sein Dashboard vorher den eigenen Standard „dunkel“ gespeichert hatte): Es zählt nur eine echte Wahl; sonst
 * gilt der Standard der Seite – seit „immer alle hell starten“ (03.12.2026) überall hell.
 */
export function startTheme(standard: Theme, gespeichert: string | null, gewaehlt: boolean): Theme {
  return gewaehlt && (gespeichert === 'light' || gespeichert === 'dark') ? gespeichert : standard;
}

const lies = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const merke = () => { try { localStorage.setItem(WAHL_KEY, '1'); } catch { /* privates Fenster: dann nur für diese Seite */ } };

/**
 * `standard`: gilt nur, solange niemand selbst gewählt hat. Die Einstiege von außen
 * (Kunden-Aufnahme, Anmeldung, Headhunter-Onboarding) starten hell (26.11.2026);
 * die Wahl wird gespeichert und gilt danach überall. Seit 03.12.2026 zählt dafür nur eine
 * echte Wahl (WAHL_KEY), nicht der Standard, den eine andere Seite beim Öffnen gespeichert hat.
 * Ebenfalls seit 03.12.2026 (Marko: „immer alle hell starten und dunkel, wer es eingestellt hat oder selbst
 * umstellt“): Standard ist überall hell – Dashboards von Kunden und Headhuntern und der Admin eingeschlossen.
 */
export function useTheme(standard: Theme = 'light') {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window === 'undefined') return standard;
    return startTheme(standard, lies(STORAGE_KEY), lies(WAHL_KEY) === '1');
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* privates Fenster: dann nur für diese Seite */ }
    // Knopf oben und Einstellungen › Darstellung zeigen immer dasselbe (15.11.2026)
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: theme }));
  }, [theme]);

  useEffect(() => {
    const sync = (e: Event) => {
      const t = (e as CustomEvent<Theme>).detail;
      setThemeState((prev) => (prev === t ? prev : t));
    };
    window.addEventListener(SYNC_EVENT, sync);
    return () => window.removeEventListener(SYNC_EVENT, sync);
  }, []);

  // Nur hier wird gewählt: Knopf oben und Einstellungen › Darstellung. Die Wahl gilt danach überall.
  const setTheme = useCallback((t: Theme) => { merke(); setThemeState(t); }, []);
  const toggleTheme = useCallback(() => {
    merke();
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, setTheme, toggleTheme };
}
