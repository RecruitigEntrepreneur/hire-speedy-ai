import { supabase } from '@/integrations/supabase/client';
import { ladeZeitleiste, type Zeitleiste } from '@/lib/nutzung';
import { naechsterSchritt, type KundeZeile, type VertragStand } from '@/lib/zentrale/kunden';

/**
 * Admin › Kunden › Akte (10.12.2026): alles zu einer Firma auf einer Seite.
 * Quelle: admin_kunde_akte (Migration 20261216150100_kundenakte) für Aufnahmen, Stellen, Verträge,
 * Rechnungen, Personen und Notizen; Kopf und Verlauf aus admin_nutzung_zeitleiste.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const notizen = () => (supabase.from as any)('admin_kunden_notizen');

export type StelleZustand = 'live' | 'pausiert' | 'ruht' | 'wartet' | 'entwurf' | 'besetzt' | 'geschlossen';
export interface AkteAufnahme {
  id: string; titel: string | null; vertragsart: string | null; zustand: string; schritt: string; quelle: string | null;
  begonnen: string; zuletzt: string | null; abgeschickt: string | null; angenommen: string | null; abgelehnt: string | null;
  ablehngrund: string | null; paket: string | null; vollstaendig: number | null; job_id: string | null; kontakt: string | null;
}
export interface AkteStelle {
  id: string; titel: string; status: string; zustand: StelleZustand; angelegt: string; live_seit: string | null;
  pausiert_seit: string | null; pausiert_bis: string | null; pause_grund: string | null; geschlossen_am: string | null; ort: string | null;
  gehalt_von: number | null; gehalt_bis: number | null;
  headhunter: number; vorstellungen: number; ungesehen: number; interviews: number; besetzungen: number;
}
export interface AkteVertrag {
  id: string; nummer: string | null; status: string; version: number | null; paket: string | null; angelegt: string;
  verschickt: string | null; unterschrieben: string | null; unterzeichner: string | null; gegengezeichnet: string | null;
  gegenzeichner: string | null; abgelehnt: string | null; laeuft_ab: string | null; beendet: string | null; hat_dokument: boolean;
}
export interface AkteRechnung {
  id: string; nummer: string | null; art: string | null; status: string; betrag_cents: number | null; bezahlt_cents: number;
  ausgestellt: string | null; faellig: string | null; verschickt: string | null; bezahlt_am: string | null; mahnstufe: number;
  storniert: string | null; stelle: string | null;
}
export interface AktePerson {
  user_id: string; name: string | null; email: string | null; telefon: string | null; funktion: string | null; inhaber: boolean;
  rolle: string | null; gesperrt: boolean; dabei_seit: string | null; zuletzt: string | null; notiz: string | null;
}
export interface AkteNotiz { id: string; text: string; am: string; von: string | null }
export interface Akte {
  id: string; ist_firma: boolean; name: string | null; domain: string | null; angelegt: string | null; ist_test: boolean; paket: string | null;
  aufnahmen: AkteAufnahme[]; stellen: AkteStelle[]; vertraege: AkteVertrag[]; rechnungen: AkteRechnung[]; personen: AktePerson[]; notizen: AkteNotiz[];
}
export interface AkteStand { akte: Akte; verlauf: Zeitleiste }

export async function ladeAkte(id: string): Promise<AkteStand> {
  const [a, verlauf] = await Promise.all([rpc('admin_kunde_akte', { p_id: id }), ladeZeitleiste('kunde', id)]);
  if (a.error) throw new Error(a.error.message);
  return { akte: a.data as Akte, verlauf };
}

export async function schreibeNotiz(kundeId: string, text: string) {
  const { data: nutzer } = await supabase.auth.getUser();
  const { error } = await notizen().insert({ kunde_id: kundeId, text: text.trim(), angelegt_von: nutzer.user?.id ?? null });
  if (error) throw new Error(error.message);
}
export async function loescheNotiz(id: string) {
  const { error } = await notizen().delete().eq('id', id);
  if (error) throw new Error(error.message);
}
export async function pausiereStellen(kundeId: string, grund: string): Promise<number> {
  const r = await rpc('admin_kunde_stellen_pausieren', { p_id: kundeId, p_grund: grund });
  if (r.error) throw new Error(r.error.message);
  return Number(r.data ?? 0);
}
export async function setzeStellenFort(kundeId: string, grund: string): Promise<number> {
  const r = await rpc('admin_kunde_stellen_fortsetzen', { p_id: kundeId, p_grund: grund });
  if (r.error) throw new Error(r.error.message);
  return Number(r.data ?? 0);
}

// ---------------------------------------------------------------------------
// Ableitungen
// ---------------------------------------------------------------------------

export const PAKET: Record<string, string> = { core: 'Core', continuity_90: 'Continuity 90', continuity_180: 'Continuity 180' };
export const paketName = (key: string | null) => (key ? PAKET[key] ?? key : null);

const ENDE = ['declined', 'expired', 'voided', 'superseded', 'terminated'];
export function vertragStand(vertraege: AkteVertrag[]): VertragStand {
  const laufend = vertraege.filter((v) => !ENDE.includes(v.status));
  if (laufend.some((v) => v.status === 'active' || v.gegengezeichnet)) return 'aktiv';
  if (laufend.some((v) => v.status === 'customer_signed')) return 'wartet_auf_uns';
  if (laufend.some((v) => v.status === 'sent')) return 'verschickt';
  return 'keiner';
}

/** Dieselbe Zeile wie in der Kundenliste, damit „Jetzt dran“ auf beiden Seiten dieselbe Regel nutzt. */
export function alsZeile({ akte, verlauf }: AkteStand): KundeZeile {
  const k = verlauf.kopf ?? {};
  const live = akte.stellen.filter((s) => s.zustand === 'live');
  return {
    id: akte.id,
    name: akte.name?.trim() || 'Ohne Firmenname',
    vertrag: vertragStand(akte.vertraege),
    vertragSeit: k.vertrag_at ?? null,
    stellen: live.length,
    stellenOhneVorstellung: live.filter((s) => s.vorstellungen === 0).length,
    ungesehen: k.ungesehen ?? 0,
    aeltestesUngesehen: k.aeltestes_ungesehen_at ?? null,
    zuletzt: k.zuletzt_tag ?? null,
    personen: akte.personen.length,
    besetzt: !!k.einstellung_at,
  };
}

export type SchrittArt = 'gegenzeichnen' | 'erinnern' | 'vertrag_nachfassen' | 'stellen' | 'stelle_fragen' | 'vertrag_anbieten' | 'nachfassen' | 'laeuft';
const ART: Record<number, SchrittArt> = { 1: 'gegenzeichnen', 2: 'erinnern', 3: 'vertrag_nachfassen', 4: 'stellen', 5: 'stelle_fragen', 6: 'vertrag_anbieten', 7: 'nachfassen', 9: 'laeuft' };
export function jetztDran(stand: AkteStand): { text: string; art: SchrittArt; knopf: string | null } {
  const s = naechsterSchritt(alsZeile(stand));
  // Keine Stelle live, aber welche pausiert: erst die Pause klären, nicht nach einer neuen Stelle fragen.
  const pausiert = stand.akte.stellen.filter((x) => x.zustand === 'pausiert' || x.zustand === 'ruht').length;
  if (s.rang === 5 && pausiert > 0) {
    return { text: `${pausiert} ${pausiert === 1 ? 'Stelle ist' : 'Stellen sind'} pausiert: klären, ob es weitergeht`, art: 'stellen', knopf: 'Stellen ansehen' };
  }
  const art = ART[s.rang] ?? 'laeuft';
  const knopf: Record<SchrittArt, string | null> = {
    gegenzeichnen: 'Gegenzeichnen', erinnern: 'Kunden erinnern', vertrag_nachfassen: 'Vertrag nachfassen', stellen: 'Stellen ansehen',
    stelle_fragen: 'Nach Stelle fragen', vertrag_anbieten: 'Aufnahme-Link anlegen', nachfassen: 'Nachfassen', laeuft: null,
  };
  return { text: s.text, art, knopf: knopf[art] };
}

export interface Etappe { name: string; am: string | null; erreicht: boolean }
export function etappen({ akte, verlauf }: AkteStand): Etappe[] {
  const k = verlauf.kopf ?? {};
  const aufnahme = akte.aufnahmen.map((a) => a.abgeschickt).filter(Boolean).sort()[0] ?? null;
  const vorstellung = verlauf.ereignisse.filter((e) => e.text.startsWith('Einreichung zu')).map((e) => e.zeit).sort()[0] ?? null;
  const hatVorstellung = akte.stellen.some((s) => s.vorstellungen > 0);
  const roh: [string, string | null, boolean][] = [
    ['Aufnahme', aufnahme, !!aufnahme || akte.stellen.length > 0],
    ['Vertrag', k.vertrag_at ?? null, !!k.vertrag_at],
    ['Stelle live', k.stelle_live_at ?? null, !!k.stelle_live_at],
    ['Vorstellung', vorstellung, hatVorstellung],
    ['Interview', k.interview_at ?? null, !!k.interview_at],
    ['Besetzung', k.einstellung_at ?? null, !!k.einstellung_at],
  ];
  return roh.map(([name, am, erreicht]) => ({ name, am, erreicht }));
}

/** Entwurf für die Nachricht an den Kunden. Verschickt wird nichts: der Text geht in das eigene E-Mail-Programm. */
export function nachrichtEntwurf(art: SchrittArt, stand: AkteStand): { an: string | null; anrede: string; betreff: string; text: string } {
  const p = stand.akte.personen.find((x) => x.inhaber && x.email) ?? stand.akte.personen.find((x) => x.email) ?? null;
  const vorname = p?.name?.trim().split(/\s+/)[0];
  const anrede = vorname ? `Hallo ${vorname},` : 'Guten Tag,';
  const n = stand.verlauf.kopf?.ungesehen ?? 0;
  const firma = stand.akte.name ?? 'Ihre Firma';
  const texte: Partial<Record<SchrittArt, { betreff: string; text: string }>> = {
    erinnern: {
      betreff: n === 1 ? 'Eine Vorstellung wartet auf Ihre Rückmeldung' : `${n} Vorstellungen warten auf Ihre Rückmeldung`,
      text: `in Ihrem Matchunt-Konto ${n === 1 ? 'liegt eine Vorstellung' : `liegen ${n} Vorstellungen`}, die noch nicht geöffnet ${n === 1 ? 'wurde' : 'wurden'}. Gute Kandidaten sind oft nur wenige Tage verfügbar. Ein kurzer Blick genügt: Interview anfragen oder absagen.`,
    },
    vertrag_nachfassen: {
      betreff: 'Ihr Rahmenvertrag mit Matchunt',
      text: 'der Rahmenvertrag liegt zur Unterschrift bei Ihnen. Sobald er unterschrieben ist, geben wir Ihre Stelle für unsere Headhunter frei. Gibt es noch offene Fragen zum Vertrag?',
    },
    stelle_fragen: {
      betreff: 'Welche Stelle besetzen wir als Nächstes?',
      text: `aktuell ist für ${firma} keine Stelle bei uns offen. Steht bei Ihnen eine Besetzung an? Die Aufnahme dauert etwa zehn Minuten, danach suchen unsere Headhunter sofort.`,
    },
    nachfassen: {
      betreff: 'Kurze Rückfrage von Matchunt',
      text: 'wir haben länger nichts voneinander gehört. Wie ist der Stand bei Ihren offenen Stellen, und können wir etwas für Sie tun?',
    },
  };
  const t = texte[art] ?? texte.nachfassen!;
  return { an: p?.email ?? null, anrede, betreff: t.betreff, text: `${anrede}\n\n${t.text}\n\nViele Grüße` };
}
