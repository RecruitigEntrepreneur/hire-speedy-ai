import { supabase } from '@/integrations/supabase/client';

/**
 * Abbrecher zurückholen (Etappe B, 01.12.2026).
 * Abbrecher = jeder, der eine Aufnahme startet und nicht abschickt (auch ohne E-Mail).
 * Mails gehen nie automatisch raus, nur über „Mail vorbereiten“ → „Senden“.
 */

export type AbbrecherStatus = 'neu' | 'angerufen' | 'mail_gesendet' | 'zurueckgeholt' | 'kein_interesse' | 'spaeter';

export interface Abbrecher {
  id: string;
  titel: string | null;
  firma: string | null;
  name: string | null;
  email: string | null;
  telefon: string | null;
  aus_link: boolean;
  link_art: string | null;
  schritt: string;
  fortschritt: number;
  quelle: string;
  zuletzt: string;
  begonnen: string;
  status: AbbrecherStatus;
  angerufen_at: string | null;
  mail_at: string | null;
  bearbeitet: boolean;
  ist_test: boolean;
}

export interface Vermerk {
  id: string;
  art: 'erkannt' | 'angerufen' | 'mail' | 'status' | 'notiz';
  status: AbbrecherStatus | null;
  text: string | null;
  zeit: string;
  von: string | null;
}

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

export async function ladeAbbrecher(tage = 90): Promise<Abbrecher[]> {
  const { data, error } = await rpc('admin_abbrecher_liste', { p_tage: tage });
  if (error) throw new Error(error.message);
  return (data ?? []) as Abbrecher[];
}

export async function ladeAbbrecherZahl(): Promise<number> {
  const { data, error } = await rpc('admin_abbrecher_zahl');
  if (error) return 0;
  return Number(data ?? 0);
}

export async function ladeVerlauf(draftId: string): Promise<Vermerk[]> {
  const { data, error } = await rpc('admin_abbrecher_verlauf', { p_draft: draftId });
  if (error) throw new Error(error.message);
  return (data ?? []) as Vermerk[];
}

export async function vermerken(draftId: string, art: 'angerufen' | 'status' | 'notiz', status?: AbbrecherStatus | null, text?: string) {
  const { error } = await rpc('admin_abbrecher_vermerk', { p_draft: draftId, p_art: art, p_status: status ?? null, p_text: text ?? null });
  if (error) throw new Error(error.message);
}

export async function mailSenden(draftId: string, betreff: string, text: string): Promise<{ gesendet: boolean; fehler: string | null }> {
  const { data, error } = await supabase.functions.invoke('abbrecher-mail', { body: { draft_id: draftId, betreff, text } });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const inhalt = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    throw new Error(inhalt?.message ?? 'Die Mail konnte nicht gesendet werden (Function „abbrecher-mail“ noch nicht ausgerollt?).');
  }
  return { gesendet: Boolean(data?.gesendet), fehler: data?.fehler ?? null };
}

/** Freiwillige Antwort auf „Was hat gefehlt?“ (Aufnahme, 01.12.2026). */
export async function ladeGrund(draftId: string): Promise<string | null> {
  const { data, error } = await rpc('abbrecher_grund', { p_draft: draftId });
  if (error) return null;
  return (data as string | null) ?? null;
}

export const GRUND_NAME: Record<string, string> = {
  intern_klaeren: 'Muss erst intern klären', kosten_unklar: 'Kosten unklar', zu_viele_fragen: 'Zu viele Fragen',
  spaeter: 'Macht später weiter', anderes: 'Anderes',
};

export const SCHRITT_NAME: Record<string, string> = {
  start: 'Start', code: 'Code', stelle: 'Stelle', kontakt: 'Kontakt', paket: 'Paket', anfragen: 'Anfragen', rueckfrage: 'Rückfrage offen',
};

export const SCHRITTE_REIHE = ['start', 'stelle', 'kontakt', 'paket', 'anfragen'] as const;

export const STATUS_NAME: Record<AbbrecherStatus, string> = {
  neu: 'neu', angerufen: 'angerufen', mail_gesendet: 'Mail gesendet', zurueckgeholt: 'zurückgeholt',
  kein_interesse: 'kein Interesse', spaeter: 'später',
};

export const QUELLE_KURZ: Record<string, string> = {
  linkedin: 'LinkedIn', google: 'Google', empfehlung: 'Empfehlung', nachricht: 'Nachricht', veranstaltung: 'Veranstaltung',
  ki: 'KI-Assistent', kampagne: 'Kampagne', persoenlich: 'Link', direkt: 'Website', sonstiges: 'Sonstiges',
};

/** Was in der Spalte „Bearbeitet“ steht. */
export function bearbeitetText(a: Pick<Abbrecher, 'status' | 'angerufen_at' | 'mail_at' | 'bearbeitet'>): string {
  if (a.status === 'zurueckgeholt' || a.status === 'kein_interesse' || a.status === 'spaeter') return STATUS_NAME[a.status];
  const teile: string[] = [];
  if (a.angerufen_at) teile.push('angerufen');
  if (a.mail_at) teile.push('Mail');
  return teile.length ? teile.join(' · ') : a.bearbeitet ? 'Notiz' : 'noch nicht';
}

export interface Vorlage { schluessel: string; name: string; betreff: string; text: string }

/** Drei Vorlagen; „{link}“ wird zum Knopf „Anfrage fortsetzen“. Entwurf, Anwalt prüft mit. */
export function vorlagen(a: { name: string | null; titel: string | null; schritt: string }, absender: string): Vorlage[] {
  const anrede = a.name ? `Guten Tag ${a.name},` : 'Guten Tag,';
  const stelle = a.titel ? `„${a.titel}“` : null;
  const fuer = stelle ? ` für ${stelle}` : '';
  const fehlt = a.schritt === 'paket' ? 'es fehlt nur noch die Wahl des Pakets'
    : a.schritt === 'kontakt' ? 'es fehlen nur noch Ihre Kontaktangaben'
    : a.schritt === 'stelle' ? 'es fehlen noch ein paar Angaben zur Stelle'
    : 'Sie können jederzeit dort weitermachen, wo Sie aufgehört haben';
  return [
    {
      schluessel: 'nach_anruf', name: 'Nach Anruf',
      betreff: stelle ? `Ihre Anfrage für ${stelle}` : 'Ihre Anfrage bei Matchunt',
      text: `${anrede}\n\ndanke für das Gespräch eben. Ihre Anfrage${fuer} ist fast fertig, ${fehlt}. Über diesen Link geht es genau dort weiter:\n\n{link}\n\nViele Grüße\n${absender}`,
    },
    {
      schluessel: 'nicht_erreicht', name: 'Nicht erreicht',
      betreff: `Kurze Rückfrage zu Ihrer Anfrage${fuer}`,
      text: `${anrede}\n\nich habe Sie eben telefonisch nicht erreicht. Sie hatten bei Matchunt eine Anfrage${fuer} begonnen, ${fehlt}. Wenn Fragen offen sind, rufe ich gern zu einer Zeit an, die Ihnen passt. Weiter geht es hier:\n\n{link}\n\nViele Grüße\n${absender}`,
    },
    {
      schluessel: 'fast_fertig', name: 'Fast fertig',
      betreff: `Ihre Anfrage${fuer} ist gespeichert`,
      text: `${anrede}\n\nIhre Angaben${stelle ? ` zu ${stelle}` : ''} sind gespeichert, ${fehlt}. Matchunt arbeitet erfolgsbasiert. Wenn Sie vorher etwas intern klären möchten, schicke ich Ihnen gern eine kurze Übersicht.\n\n{link}\n\nViele Grüße\n${absender}`,
    },
  ];
}
