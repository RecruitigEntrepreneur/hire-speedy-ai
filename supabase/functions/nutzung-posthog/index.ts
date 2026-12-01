import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { preflight, json, fail } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { requireAdmin } from '../_shared/admin-auth.ts';

/**
 * nutzung-posthog — Seiten, Heatmaps und Aufzeichnungen aus PostHog (EU) für „Nutzung & Verhalten“.
 *
 * Nur für Admins. Der persönliche PostHog-Schlüssel (nur lesend; zum Löschen mit Schreibrecht) liegt
 * ausschließlich hier als Secret: POSTHOG_PERSONAL_API_KEY. Optional: POSTHOG_PROJECT_ID (Standard 376600,
 * Projekt „Matchunt“ in PostHog EU), POSTHOG_HOST (Standard https://eu.posthog.com), POSTHOG_HOSTS (Adressen,
 * deren Daten zählen; Standard matchunt.ai – lokale Testklicks bleiben draußen).
 * Ohne Schlüssel antwortet die Function mit { verbunden: false }.
 *
 * Alles, was PostHog bekommt, ist schon im Browser bereinigt (src/lib/posthog.ts): keine Tokens in
 * Adressen, Texte und Eingaben geschwärzt, kein identify. Erfasst werden nur Website und Aufnahme.
 *
 * Im Gratis-Tarif erlaubt PostHog für Aufzeichnungen 12 Abrufe je Minute und 60 je Stunde; deshalb
 * ein kleiner Zwischenspeicher je Instanz.
 */

const HOST = (Deno.env.get('POSTHOG_HOST') ?? 'https://eu.posthog.com').replace(/\/$/, '');
const KEY = Deno.env.get('POSTHOG_PERSONAL_API_KEY') ?? '';
const PROJEKT = Deno.env.get('POSTHOG_PROJECT_ID') || '376600';
const HOSTS = (Deno.env.get('POSTHOG_HOSTS') || 'matchunt.ai,www.matchunt.ai')
  .split(',').map((h) => h.trim()).filter((h) => /^[a-z0-9.-]+(:[0-9]+)?$/i.test(h));
const HOST_FILTER = HOSTS.length ? `AND properties.$host IN (${HOSTS.map((h) => `'${h}'`).join(', ')})` : '';

const speicher = new Map<string, { bis: number; wert: unknown }>();
async function gemerkt<T>(schluessel: string, minuten: number, holen: () => Promise<T>): Promise<T> {
  const da = speicher.get(schluessel);
  if (da && da.bis > Date.now()) return da.wert as T;
  const wert = await holen();
  speicher.set(schluessel, { bis: Date.now() + minuten * 60_000, wert });
  if (speicher.size > 300) speicher.delete(speicher.keys().next().value as string);
  return wert;
}

async function api(pfad: string, init: RequestInit = {}): Promise<Response> {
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

async function hogql(query: string): Promise<unknown[][]> {
  const antwort = await api('/query/', {
    method: 'POST',
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query }, name: 'matchunt_nutzung', refresh: 'blocking' }),
  });
  const daten = await antwort.json();
  return (daten?.results ?? []) as unknown[][];
}

const ganzeZahl = (v: unknown, standard: number, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : standard;
};

/** Nur Adressen unserer eigenen Seiten, ohne Anführungszeichen (sie landen in HogQL). */
const sichereAdresse = (v: unknown) => {
  const s = String(v ?? '').trim();
  if (!/^https?:\/\/[^\s'"\\]+$/.test(s) || s.length > 300) return null;
  return s;
};

const TYPEN = ['click', 'rageclick', 'mousemove', 'scrolldepth'] as const;

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const admin = await requireAdmin(req, serviceClient());
    if (!admin.ok) return fail('not_allowed', admin.message ?? 'Keine Berechtigung.');

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? 'status');
    if (!KEY || !PROJEKT) return json({ verbunden: false });

    // ------------------------------------------------------------------ status
    if (action === 'status') return json({ verbunden: true });

    // ------------------------------------------------------------------ seiten
    if (action === 'seiten') {
      const tage = ganzeZahl(body?.tage, 30, 1, 365);
      const daten = await gemerkt(`seiten:${tage}`, 10, async () => {
        const [seiten, tiefe, ausgaenge, sitzungen] = await Promise.all([
          hogql(`
            SELECT cutQueryString(properties.$current_url) AS url, any(properties.bereich) AS bereich,
                   countIf(event = '$pageview') AS besuche, uniqIf(distinct_id, event = '$pageview') AS besucher,
                   countIf(event = '$rageclick') AS wut, countIf(event = '$dead_click') AS leer
              FROM events
             WHERE timestamp >= now() - INTERVAL ${tage} DAY
               AND event IN ('$pageview', '$rageclick', '$dead_click')
               AND properties.bereich IN ('website', 'aufnahme')
               ${HOST_FILTER}
             GROUP BY url ORDER BY besuche DESC LIMIT 300`),
          hogql(`
            SELECT properties.$prev_pageview_pathname AS pfad, count() AS n,
                   round(avg(toFloat(properties.$prev_pageview_max_scroll_percentage)) * 100, 1) AS scroll,
                   round(avg(toFloat(properties.$prev_pageview_duration)), 1) AS sekunden
              FROM events
             WHERE timestamp >= now() - INTERVAL ${tage} DAY
               AND event IN ('$pageview', '$pageleave')
               AND properties.bereich IN ('website', 'aufnahme')
               AND properties.$prev_pageview_pathname IS NOT NULL
               ${HOST_FILTER}
             GROUP BY pfad LIMIT 300`),
          // Abbruch: Sitzungen, deren letzte Seite diese war – gleiche Grundmenge wie „sitzungen“ (nur unsere Adressen).
          hogql(`
            SELECT url, count() AS n FROM (
              SELECT properties.$session_id AS sitzung, argMax(cutQueryString(properties.$current_url), timestamp) AS url
                FROM events
               WHERE timestamp >= now() - INTERVAL ${tage} DAY
                 AND event = '$pageview'
                 AND properties.bereich IN ('website', 'aufnahme')
                 AND properties.$session_id IS NOT NULL
                 ${HOST_FILTER}
               GROUP BY sitzung)
             GROUP BY url LIMIT 300`).catch(() => [] as unknown[][]),
          hogql(`
            SELECT cutQueryString(properties.$current_url) AS url, uniq(properties.$session_id) AS n
              FROM events
             WHERE timestamp >= now() - INTERVAL ${tage} DAY
               AND event = '$pageview'
               AND properties.bereich IN ('website', 'aufnahme')
               AND properties.$session_id IS NOT NULL
               ${HOST_FILTER}
             GROUP BY url LIMIT 300`).catch(() => [] as unknown[][]),
        ]);
        return { seiten, tiefe, ausgaenge, sitzungen };
      });
      const tiefeJe = new Map(daten.tiefe.map((r) => [String(r[0]), { scroll: Number(r[2]), sekunden: Number(r[3]) }]));
      const ausgangJe = new Map(daten.ausgaenge.map((r) => [String(r[0]), Number(r[1])]));
      const sitzungJe = new Map(daten.sitzungen.map((r) => [String(r[0]), Number(r[1])]));
      const zeilen = daten.seiten.map((r) => {
        const url = String(r[0]);
        let pfad = url;
        try { pfad = new URL(url).pathname; } catch { /* bleibt */ }
        const t = tiefeJe.get(pfad);
        return {
          url, pfad, bereich: String(r[1] ?? ''), besuche: Number(r[2]), besucher: Number(r[3]),
          wut: Number(r[4]), leer: Number(r[5]),
          scroll_pct: t && Number.isFinite(t.scroll) ? t.scroll : null,
          aktiv_sekunden: t && Number.isFinite(t.sekunden) ? t.sekunden : null,
          // Ohne Sitzungszahl kein Anteil (sonst wären Zähler und Nenner verschieden gezählt).
          sitzungen: sitzungJe.get(url) ?? null,
          ausgaenge: sitzungJe.has(url) ? (ausgangJe.get(url) ?? 0) : null,
        };
      });
      return json({ verbunden: true, zeilen });
    }

    // ----------------------------------------------------------------- heatmap
    if (action === 'heatmap') {
      const url = sichereAdresse(body?.url);
      const typ = TYPEN.includes(body?.typ) ? body.typ as typeof TYPEN[number] : 'click';
      if (!url) return fail('invalid_request', 'Unbekannte Seite.');
      const tage = ganzeZahl(body?.tage, 30, 1, 90);
      const breiteMin = ganzeZahl(body?.breite_min, 0, 0, 5000);
      const breiteMax = ganzeZahl(body?.breite_max, 5000, 1, 5000);
      const daten = await gemerkt(`heat:${url}:${typ}:${tage}:${breiteMin}:${breiteMax}`, 10, async () => {
        const q = new URLSearchParams({
          type: typ, url_exact: url, date_from: `-${tage}d`, aggregation: 'total_count', limit: '0',
          viewport_width_min: String(breiteMin), viewport_width_max: String(breiteMax),
        });
        return (await api(`/heatmaps/?${q}`)).json();
      });
      return json({ verbunden: true, ...daten });
    }

    // ---------------------------------------------------------- aufzeichnungen
    if (action === 'aufzeichnungen') {
      const url = body?.url ? sichereAdresse(body.url) : null;
      const nurAbbrecher = Boolean(body?.nur_abbrecher);
      const tage = ganzeZahl(body?.tage, 30, 1, 90);
      const daten = await gemerkt(`rec:${url}:${nurAbbrecher}:${tage}`, 5, async () => {
        const q = new URLSearchParams({ date_from: `-${tage}d`, limit: '30', order: 'start_time', order_direction: 'DESC' });
        q.set('having_predicates', JSON.stringify([{ type: 'recording', key: 'duration', value: 5, operator: 'gt' }]));
        if (url && nurAbbrecher) {
          let pfad = url;
          try { pfad = new URL(url).pathname; } catch { /* bleibt */ }
          const ids = (await hogql(`
            SELECT session_id FROM sessions
             WHERE $start_timestamp >= now() - INTERVAL ${tage} DAY AND $exit_pathname = '${pfad.replace(/'/g, '')}'
             ORDER BY $start_timestamp DESC LIMIT 50`)).map((r) => String(r[0]));
          if (!ids.length) return { results: [] };
          q.set('session_ids', JSON.stringify(ids));
        } else if (url) {
          q.set('properties', JSON.stringify([{ type: 'recording', key: 'visited_page', value: url, operator: 'exact' }]));
        }
        return (await api(`/session_recordings/?${q}`)).json();
      });
      // Nur Aufzeichnungen unserer echten Adressen (lokale Testklicks bleiben draußen, wie bei „seiten“).
      const echt = (u: unknown) => {
        if (!HOSTS.length) return true;
        try { return HOSTS.includes(new URL(String(u ?? '')).host); } catch { return false; }
      };
      const zeilen = ((daten as { results?: Record<string, unknown>[] }).results ?? []).filter((r) => echt(r.start_url)).map((r) => ({
        id: r.id, start: r.start_time, dauer: r.recording_duration, aktiv: r.active_seconds,
        start_url: r.start_url, klicks: r.click_count, fehler: r.console_error_count,
      }));
      return json({ verbunden: true, zeilen });
    }

    // ---------------------------------------------------------------- abspielen
    if (action === 'abspielen') {
      const id = String(body?.id ?? '');
      if (!/^[A-Za-z0-9-]{8,80}$/.test(id)) return fail('invalid_request', 'Unbekannte Aufzeichnung.');
      const text = await gemerkt(`snap:${id}`, 30, async () => {
        const quellen = await (await api(`/session_recordings/${id}/snapshots/`)).json();
        const blobs = ((quellen?.sources ?? []) as { source: string; blob_key?: string }[])
          .filter((s) => s.source === 'blob_v2' && s.blob_key != null)
          .map((s) => Number(s.blob_key)).filter(Number.isFinite).sort((a, b) => a - b);
        if (!blobs.length) return '';
        const teile: string[] = [];
        // Höchstens 20 Blöcke je Abruf (Grenze für persönliche Schlüssel).
        for (let von = blobs[0]; von <= blobs[blobs.length - 1]; von += 20) {
          const bis = Math.min(von + 19, blobs[blobs.length - 1]);
          const q = new URLSearchParams({ source: 'blob_v2', start_blob_key: String(von), end_blob_key: String(bis) });
          teile.push(await (await api(`/session_recordings/${id}/snapshots/?${q}`)).text());
        }
        return teile.join('\n');
      });
      return json({ verbunden: true, jsonl: text });
    }

    // ------------------------------------------------------------------ löschen
    if (action === 'loeschen') {
      const id = String(body?.id ?? '');
      if (!/^[A-Za-z0-9-]{8,80}$/.test(id)) return fail('invalid_request', 'Unbekannte Aufzeichnung.');
      await api(`/session_recordings/${id}/`, { method: 'DELETE' });
      speicher.clear();
      return json({ verbunden: true, geloescht: true });
    }

    return fail('invalid_request', 'Unbekannte Aktion.');
  } catch (e) {
    console.error('[nutzung-posthog]', e instanceof Error ? e.message : e);
    return json({ verbunden: true, fehler: 'PostHog hat nicht geantwortet. Später noch einmal versuchen.' }, 502);
  }
});
