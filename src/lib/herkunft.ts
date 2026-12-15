/**
 * Herkunft der Anfragen (24.11.2026) – Stufe 1 der Website-Messung, ohne Einwilligung:
 * Antwort auf „Wie sind Sie auf uns gekommen?“ (intake_drafts.herkunft, herkunft_von),
 * Kampagnen-Quelle aus dem Website-Link (intake_drafts.quelle) und der Aufnahme-Link selbst
 * (intake_links: Art, Name, Kampagnen-Kennung, Quelle). Admin-Texte sind deutsch.
 */

export const HERKUNFT_WERTE = ['linkedin', 'google', 'empfehlung', 'nachricht', 'veranstaltung', 'ki', 'sonstiges'] as const;
export type HerkunftWert = (typeof HERKUNFT_WERTE)[number];

export const HERKUNFT_NAME: Record<HerkunftWert, string> = {
  linkedin: 'LinkedIn',
  google: 'Google',
  empfehlung: 'Empfehlung',
  nachricht: 'Persönliche Nachricht / Mail',
  veranstaltung: 'Messe / Veranstaltung',
  ki: 'KI-Assistent',
  sonstiges: 'Sonstiges',
};

export const herkunftName = (wert: string | null | undefined) =>
  wert && (HERKUNFT_WERTE as readonly string[]).includes(wert) ? HERKUNFT_NAME[wert as HerkunftWert] : null;

export interface HerkunftDaten {
  herkunft: string | null;
  herkunft_von: string | null;
  quelle: string | null;
}

export interface LinkKurz {
  id: string;
  label: string;
  link_type: 'personal' | 'campaign' | 'public' | string;
  campaign_key: string | null;
  source: string | null;
}

const LINK_ART: Record<string, string> = { personal: 'persönlicher Link', campaign: 'Kampagne', public: 'öffentlicher Link' };

/** Ein Satz für die Liste: „LinkedIn · Quelle linkedin-ads-nov“, „Empfehlung (von Max)“, „Kampagne „Messe Herbst““. */
export function herkunftText(h: HerkunftDaten | null | undefined, link?: LinkKurz | null): string | null {
  const teile: string[] = [];
  const name = herkunftName(h?.herkunft);
  if (name) teile.push(h?.herkunft === 'empfehlung' && h?.herkunft_von ? `${name} (von ${h.herkunft_von})` : name);
  if (h?.quelle) teile.push(`Quelle ${h.quelle}`);
  if (link?.link_type === 'campaign') teile.push(`Kampagne „${link.campaign_key || link.label}“`);
  return teile.length ? teile.join(' · ') : null;
}

export const linkArt = (link: LinkKurz | null | undefined) => (link ? LINK_ART[link.link_type] ?? link.link_type : null);
