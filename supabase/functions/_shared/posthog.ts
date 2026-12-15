/**
 * Gemeinsamer PostHog-Zugang für die Functions (nutzung-posthog, nutzung-bericht), 01.12.2026.
 * Secret POSTHOG_PERSONAL_API_KEY; optional POSTHOG_PROJECT_ID, POSTHOG_HOST, POSTHOG_HOSTS.
 */
export const HOST = (Deno.env.get('POSTHOG_HOST') ?? 'https://eu.posthog.com').replace(/\/$/, '');
export const KEY = Deno.env.get('POSTHOG_PERSONAL_API_KEY') ?? '';
export const PROJEKT = Deno.env.get('POSTHOG_PROJECT_ID') || '376600';
export const HOSTS = (Deno.env.get('POSTHOG_HOSTS') || 'matchunt.ai,www.matchunt.ai')
  .split(',').map((h) => h.trim()).filter((h) => /^[a-z0-9.-]+(:[0-9]+)?$/i.test(h));
export const HOST_FILTER = HOSTS.length ? `AND properties.$host IN (${HOSTS.map((h) => `'${h}'`).join(', ')})` : '';

export const speicher = new Map<string, { bis: number; wert: unknown }>();
export async function gemerkt<T>(schluessel: string, minuten: number, holen: () => Promise<T>): Promise<T> {
  const da = speicher.get(schluessel);
  if (da && da.bis > Date.now()) return da.wert as T;
  const wert = await holen();
  speicher.set(schluessel, { bis: Date.now() + minuten * 60_000, wert });
  if (speicher.size > 300) speicher.delete(speicher.keys().next().value as string);
  return wert;
}

export async function api(pfad: string, init: RequestInit = {}): Promise<Response> {
  const antwort = await fetch(`${HOST}/api/projects/${PROJEKT}${pfad}`, {
    ...init,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!antwort.ok && antwort.status !== 202) {
    const text = await antwort.text().catch(() => '');
    throw new Error(`PostHog ${antwort.status}: ${text.slice(0, 200)}`);
  }
  return antwort;
}

export async function hogql(query: string): Promise<unknown[][]> {
  const antwort = await api('/query/', {
    method: 'POST',
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query }, name: 'matchunt_nutzung', refresh: 'blocking' }),
  });
  const daten = await antwort.json();
  return (daten?.results ?? []) as unknown[][];
}


// Eigene Besuche (Admin-Geräte tragen „intern“) zählen nie mit.
export const OHNE_INTERN = `AND (properties.intern IS NULL OR toString(properties.intern) != 'true')`;
