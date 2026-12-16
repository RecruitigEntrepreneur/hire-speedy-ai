// Funnel der Akademie: vom Knopf der Akademie-Seite bis zum ersten Lerntag (16.12.2026).
// Migration 20261216120000_academy_funnel.sql. Bildschirme in features/buchung/.
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from './gruppe';

/** Marko, 16.12.2026: „ohne Gespräch buchen Option erstmal“. Auf true: der Eignungscheck endet wieder mit dem Termin (W12). */
export const GESPRAECH = false;

export type PaketKey = 'tempo' | 'live' | 'mentor';
/** Reihenfolge immer günstig → teuer (Marko, 15.12.2026). Preise wie auf der Akademie-Seite. */
/** Eignungscheck als klickbares Gespräch (Marko, 16.12.2026). false = die alte Fassung mit drei Aufgaben. */
export const CHECK_GESPRAECH = true;

// Inhalte im Wortlaut der Akademie-Seite (src/startseite/neu/ac7-pakete, von Marko am 15.12.2026 freigegeben).
export const PAKETE: { key: PaketKey; name: string; preis: number; satz: string; davor?: string; zeilen: string[] }[] = [
  { key: 'tempo', name: 'Im eigenen Tempo', preis: 1790, satz: 'Die ganze Ausbildung, wann du willst.',
    zeilen: ['Die ganze Ausbildung: 8 Module, 24 Themen', 'Üben mit der KI', 'Eine Übungsstelle, vom Briefing bis zur Vorstellung', 'Zulassungsprüfung'] },
  { key: 'live', name: 'Mit Live-Runden', preis: 2590, satz: 'Ein Mensch sagt dir, was gut war.', davor: 'Im eigenen Tempo',
    zeilen: ['Live-Runden mit der Trainerin', 'Rückmeldung auf deine Arbeiten', 'Deine Lerngruppe'] },
  { key: 'mentor', name: 'Mit eigenem Mentor', preis: 2990, satz: 'Ein Headhunter von Matchunt an deiner Seite.', davor: 'Mit Live-Runden',
    zeilen: ['Dein persönlicher Mentor, 90 Tage lang', 'Melde dich, wann immer etwas ist', 'Er schaut über deine ersten Vorstellungen', 'Seine eigenen Vorlagen und Tipps aus der Praxis'] },
];
/** Die Knöpfe der Akademie-Seite schicken ?paket=allein | gruppe | mentor. */
export const paketAusLink = (x: string | null): PaketKey | null =>
  x === 'allein' ? 'tempo' : x === 'gruppe' ? 'live' : istPaket(x) ? x : null;
export const istPaket = (x: unknown): x is PaketKey => PAKETE.some((p) => p.key === x);
export const paketVon = (key: PaketKey | null | undefined) => PAKETE.find((p) => p.key === key) ?? null;
export const euro = (betrag: number) => `${new Intl.NumberFormat('de-DE').format(betrag)}\u00a0€`;

/** ◆ Platzhalter, die sichtbar bleiben, bis Marko sie freigibt. */
export const OFFEN = {
  antwortFrist: '[Frist]',
  leser: '[Name]',
  rueckzahlungFrist: '[Frist]',
  rueckzahlungBedingung: '[Volle Bedingung im Wortlaut. Der Rechtstext ist noch offen.]',
  zahlart: '[Zahlarten geplant: PayPal, Raten und Rechnung über Klarna, Lastschrift, Karte. Der Zahlungsanbieter ist noch nicht angeschlossen.]',
  agb: '[AGB der Akademie und Widerruf: Text offen]',
  mentor: '[Mentor: Name, meldet sich bis Frist]',
  rechnung: '[Rechnung per E-Mail: noch nicht gebaut] An:',
  codeDauer: 'eine Stunde',
};

// Paket vor dem Konto: im Gerät merken, nach dem Code am Konto speichern.
const MERKER = 'ak-paket';
export const paketMerken = (key: PaketKey) => { try { localStorage.setItem(MERKER, key); } catch { /* privates Fenster */ } };
export const paketGemerkt = (): PaketKey | null => {
  try { const x = localStorage.getItem(MERKER); return istPaket(x) ? x : null; } catch { return null; }
};
export const paketVergessen = () => { try { localStorage.removeItem(MERKER); } catch { /* privates Fenster */ } };

export interface FunnelStand {
  paket: PaketKey | null;
  rueckzahlung_gelesen: boolean;
  bewerbung: 'entwurf' | 'eingereicht' | 'gespraech_gebucht' | 'zugesagt' | 'noch_nicht' | null;
  bestellung: { paket: PaketKey; preis_cent: number; bestellt_at: string; zahlung: 'offen' | 'bezahlt'; gutschein?: boolean } | null;
  mitglied: boolean;
}

export const FUNNEL_KEY = ['academy', 'funnel'] as const;
/** `nachsehen`: alle 30 Sekunden neu holen, damit der Hinweis für Wartende von selbst umspringt, sobald entschieden ist. */
export function useFunnelStand(nachsehen = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...FUNNEL_KEY, user?.id],
    enabled: !!user,
    refetchInterval: nachsehen ? 30_000 : false,
    queryFn: async () => unwrap<FunnelStand>(await db.rpc('academy_funnel_stand')),
  });
}

// Sperre für Wartende (Marko, 16.12.2026: „man sieht alles, aber kann erstmal nichts klicken, solange nicht
// bestätigt ist“, Wireframe A „Band oben“). Wer weder gebucht hat noch in einer Gruppe ist, sieht Lernweg und Menü
// blass und ohne Klick; oben steht ein Band mit dem Stand. Frei wird die Akademie mit der Buchung, nicht schon mit
// der Zusage, sonst wäre der bezahlte Kurs ohne Buchung offen. Auf false: alles offen wie vorher.
// ◆ Die Sperre sitzt in der Oberfläche. Die Datenbank gibt Lektionen weiter an jeden Angemeldeten heraus.
export const SPERRE = true;
export const istGesperrt = (s: FunnelStand | null | undefined) => SPERRE && !!s && !s.bestellung && !s.mitglied;
/** Seiten des Funnels: hier arbeitet auch, wer noch wartet. Alles andere ist für Wartende nur der Lernweg, blass. */
const FUNNEL_SEITEN = ['/bewerbung', '/paket', '/platz', '/rueckzahlung', '/buchen', '/gebucht', '/weiter', '/einstieg', '/auth'];
export const istFunnelSeite = (pfad: string) => FUNNEL_SEITEN.some((p) => pfad === p || pfad.startsWith(`${p}/`));

/** Das Band für Wartende: ein Satz zum Stand, ein Knopf zum nächsten Schritt. */
export function bandVon(s: FunnelStand): { text: string; knopf: string; ziel: string; stark?: boolean } {
  // Ablauf seit 16.12.2026 (Marko: „wieso soll ich jetzt das Paket wählen, wenn ich schon im Dashboard bin“):
  // Paket gleich nach dem Check, nach der Zusage nur noch bezahlen. Erst das Geld öffnet die Akademie.
  const p = paketVon(s.paket);
  if (s.bewerbung === 'zugesagt') {
    return p
      ? { text: `Du bist dabei. ${p.name}, ${euro(p.preis)}.`, knopf: gutscheinGemerkt() ? 'Gutschein einlösen' : 'Jetzt bezahlen', ziel: bezahlZiel(s), stark: true }
      : { text: 'Du bist dabei. Wähl noch dein Paket, dann kannst du bezahlen.', knopf: 'Paket wählen', ziel: '/paket', stark: true };
  }
  if (s.bewerbung === 'noch_nicht') return { text: 'Diesmal noch nicht. Die Begründung liest du auf deiner Seite.', knopf: 'Begründung lesen', ziel: '/platz' };
  if (s.bewerbung === 'eingereicht' || s.bewerbung === 'gespraech_gebucht') {
    if (!p) return { text: 'Dein Check ist bei uns. Wähl noch dein Paket. Bezahlt wird erst nach unserer Zusage.', knopf: 'Paket wählen', ziel: '/paket', stark: true };
    return { text: `Dein Check wird geprüft. Du bekommst Bescheid bis ${OFFEN.antwortFrist}. Bis dahin kannst du dich hier umsehen.`, knopf: 'Stand ansehen', ziel: '/platz' };
  }
  return { text: 'Mach zuerst den Eignungscheck. Danach lesen wir deinen Weg und geben dir Bescheid.', knopf: 'Zum Eignungscheck', ziel: '/bewerbung', stark: true };
}

export const paketWaehlen = async (paket: PaketKey) => unwrap<{ paket: PaketKey }>(await db.rpc('academy_paket_waehlen', { p_paket: paket }));
export const rueckzahlungGelesen = async () => unwrap<{ rueckzahlung_gelesen: boolean }>(await db.rpc('academy_rueckzahlung_gelesen'));
export const buchen = async (a: { name: string; strasse: string; plz: string; ort: string }) =>
  unwrap<{ gebucht: boolean }>(await db.rpc('academy_buchen', { p_name: a.name, p_strasse: a.strasse, p_plz: a.plz, p_ort: a.ort }));

// Gutschein (16.12.2026, Migration 20261216130000_academy_gutscheine.sql): ersetzt nur das Geld, Check und Zusage bleiben.
// Der Admin verschickt einen Link (/einstieg?code=…). Der Code wird im Gerät gemerkt und auf „Bezahlen“ vorgetragen.
const GS_MERKER = 'ak-gutschein';
/** Wohin „Bezahlen“ führt. Mit Gutschein ohne die Seite „Rückzahlung“: wer nichts zahlt, bekommt nichts zurück (Marko, 16.12.2026). */
export const bezahlZiel = (s: FunnelStand) => (s.rueckzahlung_gelesen || gutscheinGemerkt() ? '/buchen' : '/rueckzahlung');
export const gutscheinAusLink = (x: string | null): string | null => {
  const c = (x ?? '').trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{4,30}[A-Z0-9]$/.test(c) ? c : null;
};
export const gutscheinMerken = (code: string) => { try { localStorage.setItem(GS_MERKER, code); } catch { /* privates Fenster */ } };
export const gutscheinGemerkt = (): string | null => { try { return gutscheinAusLink(localStorage.getItem(GS_MERKER)); } catch { return null; } };
export const gutscheinVergessen = () => { try { localStorage.removeItem(GS_MERKER); } catch { /* privates Fenster */ } };
export const gutscheinPruefen = async (code: string) =>
  unwrap<{ ok: boolean; code?: string; grund?: string }>(await db.rpc('academy_gutschein_pruefen', { p_code: code }));
export const buchenMitGutschein = async (code: string) =>
  unwrap<{ gebucht: boolean }>(await db.rpc('academy_buchen_mit_gutschein', { p_code: code }));

/** Wohin „Anmelden“ führt: an die eigene Stelle im Funnel. */
export function zielVon(s: FunnelStand): string {
  if (s.bestellung || s.mitglied) return '/dashboard';
  if (s.bewerbung === 'zugesagt' || s.bewerbung === 'noch_nicht') return '/platz';
  // Wer wartet, kommt in die Akademie: sichtbar, aber gesperrt (SPERRE). Ohne Sperre wie vorher auf die Seite „Platz“.
  if (s.bewerbung === 'eingereicht' || s.bewerbung === 'gespraech_gebucht') return !s.paket ? '/paket' : SPERRE ? '/dashboard' : '/platz';
  return '/bewerbung';
}

// Konto mit Code statt Passwort. Der Code kommt per E-Mail (Supabase „E-Mail-OTP“).
// Anmeldung per Code über die eigene Funktion academy-login (16.12.2026): eigener Code, eigene Mail, eigener Absender.
// Vorher verschickte Supabase die Mail selbst; live kam darin nur ein Link.
type LoginFehler = Error & { grund?: string };
async function akademieLogin<T>(body: Record<string, unknown>): Promise<{ data: T | null; error: LoginFehler | null }> {
  try {
    const { data, error } = await supabase.functions.invoke('academy-login', { body });
    if (!error) return { data: data as T, error: null };
    const fehler: LoginFehler = new Error('Das hat gerade nicht geklappt. Versuch es noch einmal.');
    const antwort = (error as { context?: unknown }).context;
    if (antwort instanceof Response) {
      const detail = await antwort.clone().json().catch(() => null) as { message?: unknown; reason?: unknown } | null;
      if (typeof detail?.message === 'string') fehler.message = detail.message;
      if (typeof detail?.reason === 'string') fehler.grund = detail.reason;
    }
    return { data: null, error: fehler };
  } catch {
    return { data: null, error: new Error('Das hat gerade nicht geklappt. Versuch es noch einmal.') };
  }
}
/** `name` gesetzt = neuer Interessent (Konto wird angelegt). Ohne `name` = Anmelden: es wird kein Konto angelegt. */
export async function codeSenden(email: string, name?: string) {
  const { data, error } = await akademieLogin<{ sent: boolean; unbekannt?: boolean }>({ action: 'code', email, ...(name ? { name } : {}) });
  return { error, unbekannt: !!data?.unbekannt };
}
export async function codePruefen(email: string, code: string) {
  const { data, error } = await akademieLogin<{ access_token: string; refresh_token: string }>({ action: 'verify', email, code });
  if (error || !data?.access_token) return { error: error ?? new Error('Das hat gerade nicht geklappt. Versuch es noch einmal.') };
  const sitzung = await supabase.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
  return { error: sitzung.error ? new Error('Das hat gerade nicht geklappt. Versuch es noch einmal.') as LoginFehler : null };
}
