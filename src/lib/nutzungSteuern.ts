import { supabase } from '@/integrations/supabase/client';

/**
 * Nutzung & Verhalten › Steuern (Etappe I, 01.12.2026): Werkzeuge an/aus, Wochenbericht, Alarme, Notizen.
 * Gespeichert in public.nutzung_schalter / public.nutzung_notizen; nur Admins.
 */

export interface Werkzeug { an: boolean; kennung?: string | null; google_ads?: string | null; meta_pixel?: string | null }
export type WerkzeugName = 'clarity' | 'ga4' | 'linkedin' | 'werbung' | 'umfragen' | 'chat' | 'plattform' | 'mails' | 'ohne_einwilligung' | 'texte_sichtbar' | 'konsole' | 'faden';
export interface Alarm { art: 'abbruch_aufnahme' | 'besuche_einbruch' | 'neuer_fehler'; an: boolean; schwelle: number }
export interface Schalter {
  werkzeuge: Record<WerkzeugName, Werkzeug>;
  wochenbericht: { an: boolean; empfaenger: string[]; wochentag: number; stunde: number };
  alarme: Alarm[];
}
export interface Notiz { id: string; datum: string; text: string; von: string | null }

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

export async function ladeSchalter(): Promise<Schalter> {
  const { data, error } = await rpc('admin_nutzung_schalter');
  if (error) throw new Error(error.message);
  return data as Schalter;
}

export async function setzeSchalter<K extends keyof Schalter>(schluessel: K, wert: Schalter[K]) {
  const { error } = await rpc('admin_nutzung_schalter_setzen', { p_schluessel: schluessel, p_wert: wert });
  if (error) throw new Error(error.message);
}

export async function ladeNotizen(tage = 365): Promise<Notiz[]> {
  const { data, error } = await rpc('admin_nutzung_notizen', { p_tage: tage });
  if (error) throw new Error(error.message);
  return (data ?? []) as Notiz[];
}

export async function notizAnlegen(datum: string, text: string) {
  const { error } = await rpc('admin_nutzung_notiz', { p_datum: datum, p_text: text });
  if (error) throw new Error(error.message);
}

export async function notizLoeschen(id: string) {
  const { error } = await rpc('admin_nutzung_notiz', { p_datum: null, p_text: null, p_loeschen: id });
  if (error) throw new Error(error.message);
}

export async function testberichtSenden(): Promise<number> {
  const { data, error } = await supabase.functions.invoke('nutzung-bericht', { body: { art: 'woche' } });
  if (error) throw new Error('Der Bericht konnte nicht gesendet werden (Function „nutzung-bericht“ noch nicht ausgerollt?).');
  return Number(data?.gesendet ?? 0);
}

/** Dieses Gerät als „intern“ markiert? (Website zählt es dann nicht mit.) */
export function geraetIntern(): boolean {
  try { return localStorage.getItem('mu_intern') === '1'; } catch { return false; }
}
export function setzeGeraetIntern(intern: boolean) {
  try { localStorage.setItem('mu_intern', intern ? '1' : 'aus'); } catch { /* kein Speicher */ }
}

export const WERKZEUG_TEXT: Record<WerkzeugName, { name: string; was: string; braucht: string; kennung?: string }> = {
  umfragen: { name: 'Umfragen', was: '„Wie haben Sie von uns erfahren?“ (Website) und „Was hat gefehlt?“ (Aufnahme)', braucht: 'Einwilligung „Seite verbessern“, Datenschutztext' },
  chat: { name: 'Chat auf der Website', was: 'Knopf unten rechts, Nachrichten im Reiter „Chat“ und in Teams', braucht: 'Einwilligung „Seite verbessern“, Datenschutztext' },
  clarity: { name: 'Microsoft Clarity', was: 'Heatmaps und Aufzeichnungen ohne Seitenbegrenzung', braucht: 'Einwilligung „Seite verbessern“, US-Anbieter, Anwalt', kennung: 'Projekt-ID' },
  ga4: { name: 'Google Analytics 4', was: 'Vergleich und Anbindung an Google Ads', braucht: 'Einwilligung „Statistik“, US-Anbieter, Anwalt', kennung: 'Mess-ID (G-…)' },
  linkedin: { name: 'LinkedIn Insight Tag', was: 'Branchen, Jobtitel, Firmengrößen der Besucher als Anteile', braucht: 'Einwilligung „Marketing“, Anwalt', kennung: 'Partner-ID' },
  werbung: { name: 'Werbe-Messung', was: 'Google Ads und Meta lernen, welche Anzeigen zu Anfragen führen', braucht: 'Einwilligung „Marketing“, Anwalt' },
  plattform: { name: 'Plattform-Messung', was: 'Klickwege und Aufzeichnungen von Kunden und Headhuntern', braucht: 'App-Einwilligung, Anwalt' },
  mails: { name: 'Mail-Wirkung', was: 'Öffnungen und Klicks unserer Mails', braucht: 'Einwilligung in der App, Anwalt' },
  ohne_einwilligung: { name: 'Zählen ohne Einwilligung', was: 'Grobe Zählung aller Besuche ohne Cookies', braucht: 'erst nach Freigabe durch den Anwalt' },
  texte_sichtbar: { name: 'Texte in Aufzeichnungen sichtbar', was: 'Website-Texte in Aufzeichnungen lesbar (Eingaben bleiben geschwärzt; Aufnahme und Plattform immer geschwärzt)', braucht: 'geänderter Datenschutztext' },
  faden: { name: 'Faden Website → Anfrage', was: 'Website-Besuche und spätere Anfrage gehören zusammen (Kanal bis zum Umsatz, Besuche vor dem ersten Kontakt)', braucht: 'Einwilligung „Statistik“, geänderter Datenschutztext („getrennte Kennungen“ fällt weg)' },
  konsole: { name: 'Konsole und Netzwerk in Aufzeichnungen', was: 'Technische Meldungen und Anfragen der Website in der Aufzeichnung (ohne Inhalte)', braucht: 'nur Website' },
};

export const ALARM_TEXT: Record<Alarm['art'], { name: string; einheit: string }> = {
  abbruch_aufnahme: { name: 'Abbruch in der Aufnahme über', einheit: '% in 7 Tagen' },
  besuche_einbruch: { name: 'Besucher fallen unter', einheit: '% der Vorwoche' },
  neuer_fehler: { name: 'Neuer Fehler mit mindestens', einheit: 'Fällen seit gestern' },
};
