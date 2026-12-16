// Zeitangaben der Prüfung, immer in deutscher Zeit (Europe/Berlin).
// Die Uhr im Browser zeigt nur an; Frist und Zeitstempel kommen vom Server.
import { useEffect, useState } from 'react';

const TZ = 'Europe/Berlin';

/** „12. Mai“ */
export const tagMonat = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', timeZone: TZ });
/** „12. Mai 2027“ */
export const tagMonatJahr = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
/** „14:32“ */
export const uhr = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
/** „Mittwoch, 13. Januar, 10:00“ */
export function terminText(iso: string) {
  const d = new Date(iso);
  const tag = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
  return `${tag}, ${uhr(iso)}`;
}
/** „Mi., 13. Jan., 10:00“ für Knöpfe */
export function terminKurz(iso: string) {
  const d = new Date(iso);
  const tag = d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
  return `${tag}, ${uhr(iso)}`;
}
/** „06/2029“ */
export const monatJahr = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { month: '2-digit', year: 'numeric', timeZone: TZ });

/** „noch 51 Std. 20 Min.“ – minutengenau, ohne Sekunden */
export function restText(ms: number) {
  if (ms <= 0) return 'Frist abgelaufen';
  const min = Math.floor(ms / 60_000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `noch ${h} Std. ${m} Min.` : `noch ${m} Min.`;
}

/** Jetzt nach Serverzeit (Abstand zur Browser-Uhr einmal gemessen), aktualisiert alle 30 Sekunden. */
export function useServerJetzt(serverJetzt: string | undefined) {
  const [abstand, setAbstand] = useState(0);
  const [, setTakt] = useState(0);
  useEffect(() => {
    if (serverJetzt) setAbstand(new Date(serverJetzt).getTime() - Date.now());
  }, [serverJetzt]);
  useEffect(() => {
    const t = window.setInterval(() => setTakt((x) => x + 1), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return Date.now() + abstand;
}
