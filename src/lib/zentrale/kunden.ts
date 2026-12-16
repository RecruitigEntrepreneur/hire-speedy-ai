import { supabase } from '@/integrations/supabase/client';
import { herkunftName } from '@/lib/herkunft';

/**
 * Admin › Kunden › Übersicht (09.12.2026): eine Zeile je Firma mit ihrem Stand.
 * Quelle: admin_nutzung_kunden (Migration 20261130180000, ohne Admins, Tests nur auf Wunsch)
 * und der Stand des Rahmenvertrags aus client_framework_agreements.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

export type VertragStand = 'aktiv' | 'wartet_auf_uns' | 'verschickt' | 'keiner';
export interface KundeZeile {
  id: string; name: string; vertrag: VertragStand; vertragSeit: string | null;
  stellen: number; stellenOhneVorstellung: number; ungesehen: number; aeltestesUngesehen: string | null;
  zuletzt: string | null; personen: number; besetzt: boolean;
}
export interface StelleZeile { jobId: string; titel: string; kundeId: string; liveSeit: string | null; headhunter: number; vorstellungen: number; interviews: number }
export interface KundenStand { kunden: KundeZeile[]; stellen: StelleZeile[] }

interface RohKunde {
  kunde_id: string; name: string | null; vertrag_at: string | null; offene_stellen: number | null; ungesehen: number | null;
  aeltestes_ungesehen_at: string | null; zuletzt_tag: string | null; personen: number | null; einstellung_at: string | null;
}
interface RohStelle { job_id: string; titel: string; kunde_id: string; live_seit: string | null; ich_suche: number; eingereicht: number; interviews: number }

export async function ladeKunden(mitTests: boolean): Promise<KundenStand> {
  const [werte, vertraege] = await Promise.all([
    rpc('admin_nutzung_kunden', { p_tage: 30, p_mit_test: mitTests }),
    supabase.from('client_framework_agreements').select('organization_id, client_user_id, status, customer_signed_at, countersigned_at, envelope_sent_at').limit(2000),
  ]);
  if (werte.error) throw new Error(werte.error.message);
  if (vertraege.error) throw new Error(vertraege.error.message);
  const roh = werte.data as { kunden: RohKunde[]; stellen: RohStelle[] };

  // Bester Vertragsstand je Firma oder Person: aktiv > wartet auf uns > verschickt.
  const rang: Record<VertragStand, number> = { keiner: 0, verschickt: 1, wartet_auf_uns: 2, aktiv: 3 };
  const stand = new Map<string, VertragStand>();
  for (const v of vertraege.data ?? []) {
    const s: VertragStand = v.status === 'active' || v.countersigned_at ? 'aktiv' : v.status === 'customer_signed' ? 'wartet_auf_uns' : v.status === 'sent' ? 'verschickt' : 'keiner';
    for (const id of [v.organization_id, v.client_user_id]) {
      if (id && rang[s] > rang[stand.get(id) ?? 'keiner']) stand.set(id, s);
    }
  }

  const stellen: StelleZeile[] = (roh.stellen ?? []).map((s) => ({
    jobId: s.job_id, titel: s.titel, kundeId: s.kunde_id, liveSeit: s.live_seit, headhunter: Number(s.ich_suche ?? 0), vorstellungen: Number(s.eingereicht ?? 0), interviews: Number(s.interviews ?? 0),
  }));
  const kunden: KundeZeile[] = (roh.kunden ?? []).map((k) => ({
    id: k.kunde_id,
    name: k.name?.trim() || 'Ohne Firmenname',
    vertrag: k.vertrag_at ? 'aktiv' : stand.get(k.kunde_id) ?? 'keiner',
    vertragSeit: k.vertrag_at,
    stellen: k.offene_stellen ?? 0,
    stellenOhneVorstellung: stellen.filter((s) => s.kundeId === k.kunde_id && s.vorstellungen === 0).length,
    ungesehen: k.ungesehen ?? 0,
    aeltestesUngesehen: k.aeltestes_ungesehen_at,
    zuletzt: k.zuletzt_tag,
    personen: k.personen ?? 0,
    besetzt: !!k.einstellung_at,
  }));
  return { kunden, stellen };
}

export const tageSeit = (isoZeit: string | null) => (isoZeit ? Math.max(0, Math.floor((Date.now() - Date.parse(isoZeit)) / 86_400_000)) : null);

/** Nächster Schritt: eine Regel aus dem Stand, dringendes zuerst. Kleinere Zahl = dringender. */
export function naechsterSchritt(k: KundeZeile): { text: string; rang: number; knopf?: { label: string; href: string } } {
  const still = tageSeit(k.zuletzt);
  if (k.vertrag === 'wartet_auf_uns') return { text: 'Rahmenvertrag gegenzeichnen', rang: 1, knopf: { label: 'Gegenzeichnen', href: `/admin/kunden/${k.id}?gegenzeichnen=1` } };
  if (k.ungesehen > 0) return { text: `An ${k.ungesehen} ungesehene ${k.ungesehen === 1 ? 'Vorstellung' : 'Vorstellungen'} erinnern`, rang: 2 };
  if (k.vertrag === 'verschickt') return { text: 'Vertrag nachfassen', rang: 3 };
  if (k.stellenOhneVorstellung > 0) return { text: `${k.stellenOhneVorstellung} ${k.stellenOhneVorstellung === 1 ? 'Stelle' : 'Stellen'} ohne Vorstellung: Headhunter ansprechen`, rang: 4 };
  if (k.vertrag === 'aktiv' && k.stellen === 0) return { text: 'Nach der nächsten Stelle fragen', rang: 5 };
  if (k.vertrag === 'keiner') return { text: 'Rahmenvertrag anbieten', rang: 6 };
  if (still != null && still > 30) return { text: 'Lange still: nachfassen', rang: 7 };
  return { text: 'Läuft', rang: 9 };
}

/**
 * Zusatz für die Kundenliste (12.12.2026): Herkunft (erster Aufnahme-Link), Besetzungen und
 * Matchunt-Umsatz je Firma. Gleiche Regel wie die Kennzahlen: ohne Storno, ohne Ersatzbesetzungen.
 * Zuordnung über die Stelle: Firmen-ID, sonst Konto des Kunden.
 */
export interface KundeZusatz { herkunft: string | null; besetzungen: number; umsatzCents: number }

export async function ladeKundenZusatz(): Promise<Map<string, KundeZusatz>> {
  const [entwuerfe, links, besetzungen] = await Promise.all([
    supabase.from('intake_drafts').select('organization_id, matched_organization_id, client_user_id, matched_client_user_id, owner_user_id, herkunft, link_id, created_at').order('created_at', { ascending: true }).limit(3000),
    supabase.from('intake_links').select('id, label, link_type').limit(2000),
    supabase.from('placements').select('submission_id, matchunt_cents, platform_fee, placement_state, replaces_placement_id').neq('placement_state', 'cancelled').is('replaces_placement_id', null).limit(2000),
  ]);
  const zusatz = new Map<string, KundeZusatz>();
  const hole = (id: string) => { const z = zusatz.get(id) ?? { herkunft: null, besetzungen: 0, umsatzCents: 0 }; zusatz.set(id, z); return z; };

  // Gleiche Reihenfolge wie die Akte (nutzung_aufnahme_quelle): Angabe des Kunden, sonst Art des Links.
  const linkName = new Map(((links.data ?? []) as { id: string; label: string | null; link_type: string | null }[]).map((l) => [l.id, l.link_type === 'personal' ? 'Persönlicher Link' : l.link_type === 'campaign' ? `Kampagne „${l.label ?? ''}“` : `Link „${l.label ?? 'öffentlich'}“`]));
  type Entwurf = { organization_id: string | null; matched_organization_id: string | null; client_user_id: string | null; matched_client_user_id: string | null; owner_user_id: string | null; herkunft: string | null; link_id: string | null };
  for (const d of (entwuerfe.data ?? []) as Entwurf[]) {
    const name = herkunftName(d.herkunft) ?? (d.link_id ? linkName.get(d.link_id) ?? 'Aufnahme-Link' : 'Direkt');
    for (const id of [d.organization_id, d.matched_organization_id, d.client_user_id, d.matched_client_user_id, d.owner_user_id]) if (id && !hole(id).herkunft) hole(id).herkunft = name;
  }

  const p = (besetzungen.data ?? []) as { submission_id: string | null; matchunt_cents: number | null; platform_fee: number | null }[];
  const subIds = [...new Set(p.map((x) => x.submission_id).filter(Boolean))] as string[];
  if (subIds.length) {
    const { data: subs } = await supabase.from('submissions').select('id, job_id').in('id', subIds);
    const jobIds = [...new Set(((subs ?? []) as { job_id: string }[]).map((s) => s.job_id))];
    const { data: jobs } = jobIds.length ? await supabase.from('jobs').select('id, organization_id, client_id').in('id', jobIds) : { data: [] };
    const jobVon = new Map(((subs ?? []) as { id: string; job_id: string }[]).map((s) => [s.id, s.job_id]));
    const kundeVon = new Map(((jobs ?? []) as { id: string; organization_id: string | null; client_id: string | null }[]).map((j) => [j.id, [j.organization_id, j.client_id].filter(Boolean) as string[]]));
    for (const x of p) {
      const ids = kundeVon.get(jobVon.get(x.submission_id ?? '') ?? '') ?? [];
      const cents = x.matchunt_cents ?? Math.round((x.platform_fee ?? 0) * 100);
      for (const id of ids) { const z = hole(id); z.besetzungen += 1; z.umsatzCents += cents; }
    }
  }
  return zusatz;
}

/** Knopf zum nächsten Schritt (12.12.2026): jeder Schritt führt dorthin, wo er erledigt wird. */
export function schrittKnopf(k: KundeZeile, rang: number): { label: string; href: string } | null {
  const akte = `/admin/kunden/${k.id}`;
  switch (rang) {
    case 1: return { label: 'Gegenzeichnen', href: `${akte}?gegenzeichnen=1` };
    case 2: return { label: 'Erinnern', href: `${akte}?nachricht=1` };
    case 3: return { label: 'Nachfassen', href: `${akte}?nachricht=1` };
    case 4: return { label: 'Stellen ansehen', href: `${akte}?reiter=stellen` };
    case 5: return { label: 'Nach Stelle fragen', href: `${akte}?nachricht=1` };
    case 6: return { label: 'Aufnahme-Link anlegen', href: `/admin/intake-links?neu=1&firma=${encodeURIComponent(k.name)}` };
    case 7: return { label: 'Nachfassen', href: `${akte}?nachricht=1` };
    default: return null;
  }
}
