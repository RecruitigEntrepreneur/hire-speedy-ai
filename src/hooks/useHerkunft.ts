import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { HerkunftDaten, LinkKurz } from '@/lib/herkunft';

/**
 * Herkunft der Anfragen für den Admin (24.11.2026).
 *
 * Die Spalten herkunft/herkunft_von/quelle kommen mit der Migration 20261124120000. Solange sie live noch
 * fehlen, liefern diese Abfragen einfach nichts – die bestehenden Admin-Seiten dürfen daran nicht scheitern.
 * Deshalb eigene, kleine Abfragen statt die Spalten in bestehende Listen zu hängen.
 */

/** Herkunft je Aufnahme-ID; leer, wenn die Spalten (noch) fehlen. */
export function useHerkunftFuer(ids: string[]) {
  const schluessel = [...ids].sort().join(',');
  return useQuery({
    queryKey: ['herkunft-fuer', schluessel],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('intake_drafts')
        .select('id, herkunft, herkunft_von, quelle')
        .in('id', ids);
      if (error) return {} as Record<string, HerkunftDaten>;
      return Object.fromEntries(((data ?? []) as unknown as (HerkunftDaten & { id: string })[]).map((r) => [r.id, r]));
    },
    staleTime: 60_000,
  });
}

/** Aufnahme-Links (Name, Art, Kampagne) je ID. */
export function useLinksKurz(ids: string[]) {
  const eindeutig = [...new Set(ids.filter(Boolean))].sort();
  return useQuery({
    queryKey: ['links-kurz', eindeutig.join(',')],
    enabled: eindeutig.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('intake_links')
        .select('id, label, link_type, campaign_key, source')
        .in('id', eindeutig);
      if (error) return {} as Record<string, LinkKurz>;
      return Object.fromEntries(((data ?? []) as LinkKurz[]).map((l) => [l.id, l]));
    },
    staleTime: 5 * 60_000,
  });
}

/** Erste eingereichte (sonst erste) Aufnahme eines Kunden mit Herkunft und Link.
 *  Zuordnung über das Konto, ersatzweise über die E-Mail-Adresse der Aufnahme. */
export function useKundenHerkunft(clientUserId: string | null | undefined, email?: string | null) {
  const mail = (email ?? '').trim().toLowerCase();
  const mailFilter = mail && !/[,()]/.test(mail) ? `,contact_email.ilike.${mail}` : '';
  return useQuery({
    queryKey: ['kunden-herkunft', clientUserId, mail],
    enabled: !!clientUserId,
    queryFn: async () => {
      const { data: entwuerfe } = await supabase
        .from('intake_drafts')
        .select('id, link_id, created_at, submitted_at, company_industry, company_size')
        .or(`client_user_id.eq.${clientUserId},matched_client_user_id.eq.${clientUserId}${mailFilter}`)
        .order('created_at', { ascending: true })
        .limit(20);
      const liste = (entwuerfe ?? []) as { id: string; link_id: string | null; created_at: string; submitted_at: string | null; company_industry: string | null; company_size: string | null }[];
      const erster = liste.find((d) => d.submitted_at) ?? liste[0];
      if (!erster) return null;
      const [herkunft, link] = await Promise.all([
        supabase.from('intake_drafts').select('herkunft, herkunft_von, quelle').eq('id', erster.id).maybeSingle(),
        erster.link_id
          ? supabase.from('intake_links').select('id, label, link_type, campaign_key, source').eq('id', erster.link_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      return {
        entwurf: erster,
        herkunft: (herkunft.error ? null : herkunft.data) as HerkunftDaten | null,
        link: (link.data ?? null) as LinkKurz | null,
      };
    },
    staleTime: 60_000,
  });
}

export interface WebsiteZeile {
  id: string;
  link_id: string | null;
  company_name: string | null;
  company_industry: string | null;
  company_size: string | null;
  contact_email: string | null;
  language: string | null;
  created_at: string;
  submitted_at: string | null;
  accepted_at: string | null;
  job_id: string | null;
  herkunft: string | null;
  herkunft_von: string | null;
  quelle: string | null;
}

const BASIS = 'id, link_id, company_name, company_industry, company_size, contact_email, language, created_at, submitted_at, accepted_at, job_id';

/** Alle Aufnahmen eines Zeitraums für den Bereich „Website & Besucher“ – mit Stand der Stelle. */
export function useWebsiteDaten(tage: number) {
  return useQuery({
    queryKey: ['website-daten', tage],
    queryFn: async () => {
      const seit = new Date(Date.now() - tage * 86_400_000).toISOString();
      let spaltenFehlen = false;
      let res = await supabase.from('intake_drafts').select(`${BASIS}, herkunft, herkunft_von, quelle`)
        .gte('created_at', seit).order('created_at', { ascending: false }).limit(1000);
      if (res.error) {
        spaltenFehlen = true;
        res = await supabase.from('intake_drafts').select(BASIS)
          .gte('created_at', seit).order('created_at', { ascending: false }).limit(1000) as typeof res;
      }
      if (res.error) throw res.error;
      const zeilen = ((res.data ?? []) as unknown as Partial<WebsiteZeile>[]).map((z) => ({
        herkunft: null, herkunft_von: null, quelle: null, ...z,
      })) as WebsiteZeile[];

      const jobIds = [...new Set(zeilen.map((z) => z.job_id).filter(Boolean))] as string[];
      const stand: Record<string, string> = {};
      if (jobIds.length) {
        const { data } = await supabase.from('jobs').select('id, status').in('id', jobIds);
        (data ?? []).forEach((j: { id: string; status: string | null }) => { stand[j.id] = j.status ?? ''; });
      }

      const linkIds = [...new Set(zeilen.map((z) => z.link_id).filter(Boolean))] as string[];
      let links: Record<string, LinkKurz> = {};
      if (linkIds.length) {
        const { data } = await supabase.from('intake_links').select('id, label, link_type, campaign_key, source').in('id', linkIds);
        links = Object.fromEntries(((data ?? []) as LinkKurz[]).map((l) => [l.id, l]));
      }
      return { zeilen, stand, links, spaltenFehlen };
    },
    staleTime: 60_000,
  });
}

export interface KampagnenLink extends LinkKurz {
  created_at: string;
  revoked_at: string | null;
  begonnen: number;
  eingereicht: number;
}

/** Kampagnen-Links (Aufnahme-Links der Art „Kampagne“) mit Zahl der Aufnahmen. */
export function useKampagnenLinks() {
  return useQuery({
    queryKey: ['kampagnen-links'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('intake_links')
        .select('id, label, link_type, campaign_key, source, created_at, revoked_at')
        .eq('link_type', 'campaign')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      const links = (data ?? []) as (LinkKurz & { created_at: string; revoked_at: string | null })[];
      if (!links.length) return [] as KampagnenLink[];
      const { data: entwuerfe } = await supabase
        .from('intake_drafts')
        .select('link_id, submitted_at, contact_email')
        .in('link_id', links.map((l) => l.id))
        .limit(5000);
      const zahl = (id: string, nur: 'alle' | 'eingereicht') =>
        (entwuerfe ?? []).filter((e: { link_id: string | null; submitted_at: string | null; contact_email: string | null }) =>
          e.link_id === id && (nur === 'eingereicht' ? !!e.submitted_at : !!e.contact_email)).length;
      return links.map((l) => ({ ...l, begonnen: zahl(l.id, 'alle'), eingereicht: zahl(l.id, 'eingereicht') }));
    },
    staleTime: 60_000,
  });
}
