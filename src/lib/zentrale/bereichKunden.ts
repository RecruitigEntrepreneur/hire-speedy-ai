import { supabase } from '@/integrations/supabase/client';
import { ladeAbbrecherZahl } from '@/lib/abbrecher';

/**
 * Admin › Kunden › Übersicht (10.12.2026): je bisheriger Kunden-Seite die wichtigsten Zahlen.
 * Nur Zählungen (head: true), nichts wird geändert. Fällt eine Zählung aus, steht dort „–“ statt 0.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tab = (name: string) => (supabase.from as any)(name);
type Z = number | null;

async function zahl(q: PromiseLike<{ count: number | null; error: unknown }>): Promise<Z> {
  try { const r = await q; return r.error ? null : r.count ?? 0; } catch { return null; }
}
async function erstes(q: PromiseLike<{ data: unknown; error: unknown }>, feld: string): Promise<string | null> {
  try { const r = await q; if (r.error) return null; const z = (r.data as Record<string, string>[] | null)?.[0]; return z?.[feld] ?? null; } catch { return null; }
}

export interface KundenBereich {
  konten: Z; gesperrt: Z; aktiveStellen: Z;
  firmenOffen: Z; firmenSeit: string | null;
  aufnahmenPruefen: Z; aufnahmenNeu7: Z; abbrecher: Z;
  linksAktiv: Z;
  stellen: Z; veroeffentlicht: Z; entwuerfe: Z; stellenPruefen: Z;
  demoKommend: Z; demoNaechster: string | null;
  ruhendeStellen: Z;
  akquiseFirmen: Z;
  /** Kunden-Weg (12.12.2026): begonnene Aufnahmen, abgeschickte Anfragen, Besetzungen gesamt */
  aufnahmenBegonnen: Z; anfragen: Z; besetzungen: Z;
}

export async function ladeKundenBereich(): Promise<KundenBereich> {
  const jetzt = new Date().toISOString();
  const vor7 = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const kopf = { count: 'exact' as const, head: true };
  const [
    konten, gesperrt, aktiveStellen, firmenOffen, firmenSeit, aufnahmenPruefen, aufnahmenNeu7, abbrecher,
    linksAktiv, stellen, veroeffentlicht, entwuerfe, stellenPruefen, demoKommend, demoNaechster, ruhendeStellen, akquiseFirmen,
    aufnahmenBegonnen, anfragen, besetzungen,
  ] = await Promise.all([
    zahl(tab('user_roles').select('id', kopf).eq('role', 'client')),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'client').eq('status', 'suspended')),
    zahl(tab('jobs').select('id', kopf).eq('status', 'published').is('paused_at', null)),
    zahl(tab('client_companies').select('id', kopf).or('status.eq.pending,pending_change.not.is.null')),
    erstes(tab('client_companies').select('requested_at').or('status.eq.pending,pending_change.not.is.null').order('requested_at', { ascending: true }).limit(1), 'requested_at'),
    zahl(tab('intake_drafts').select('id', kopf).eq('review_state', 'pending_admin')),
    zahl(tab('intake_drafts').select('id', kopf).gte('created_at', vor7)),
    ladeAbbrecherZahl().catch(() => null),
    zahl(tab('intake_links').select('id', kopf).is('revoked_at', null).or(`expires_at.is.null,expires_at.gt.${jetzt}`)),
    zahl(tab('jobs').select('id', kopf)),
    zahl(tab('jobs').select('id', kopf).eq('status', 'published')),
    zahl(tab('jobs').select('id', kopf).eq('status', 'draft')),
    zahl(tab('jobs').select('id', kopf).in('status', ['pending_approval', 'pending_client_terms'])),
    zahl(tab('demo_bookings').select('id', kopf).eq('status', 'booked').gte('starts_at', jetzt)),
    erstes(tab('demo_bookings').select('starts_at').eq('status', 'booked').gte('starts_at', jetzt).order('starts_at', { ascending: true }).limit(1), 'starts_at'),
    zahl(tab('jobs').select('id', kopf).not('cooperation_paused_at', 'is', null)),
    zahl(tab('outreach_companies').select('id', kopf)),
    zahl(tab('intake_drafts').select('id', kopf)),
    zahl(tab('intake_drafts').select('id', kopf).not('submitted_at', 'is', null)),
    zahl(tab('placements').select('id', kopf)),
  ]);
  return {
    konten, gesperrt, aktiveStellen, firmenOffen, firmenSeit, aufnahmenPruefen, aufnahmenNeu7, abbrecher: abbrecher as Z,
    linksAktiv, stellen, veroeffentlicht, entwuerfe, stellenPruefen, demoKommend, demoNaechster, ruhendeStellen, akquiseFirmen,
    aufnahmenBegonnen, anfragen, besetzungen,
  };
}
