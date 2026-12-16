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

import { HOST_FILTER, HOSTS, KEY, PROJEKT, api, gemerkt, hogql, OHNE_INTERN, speicher } from '../_shared/posthog.ts';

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

const BEREICHE = ['website', 'aufnahme', 'plattform'] as const;

/** Filter aus dem Admin (Land, Stadt, Kanal, Gerät, Bereich) – nur geprüfte Werte, sie landen in HogQL. */
function filterAus(b: Record<string, unknown> | null | undefined): { sql: string; schluessel: string } {
  const teile: string[] = [];
  const land = String(b?.land ?? '').toUpperCase();
  if (/^[A-Z]{2}$/.test(land)) teile.push(`AND properties.$geoip_country_code = '${land}'`);
  const kanal = String(b?.kanal ?? '');
  if (/^[A-Za-zÄÖÜäöüß -]{2,40}$/.test(kanal)) teile.push(`AND session.$channel_type = '${kanal}'`);
  const geraet = String(b?.geraet ?? '');
  if (['Desktop', 'Mobile', 'Tablet'].includes(geraet)) teile.push(`AND properties.$device_type = '${geraet}'`);
  const bereich = String(b?.bereich ?? '');
  const bereiche = (BEREICHE as readonly string[]).includes(bereich) ? [bereich] : ['website', 'aufnahme', 'plattform'];
  teile.push(`AND properties.bereich IN (${bereiche.map((x) => `'${x}'`).join(', ')})`);
  // Stadt (16.12.2026): Name so, wie PostHog ihn liefert (englisch, z. B. „Munich“, „Halle (Saale)“); ohne Anführungszeichen und Backslash.
  const stadt = String(b?.stadt ?? '').trim();
  const mitStadt = /^[\p{L}\p{M}\p{N} .()-]{1,60}$/u.test(stadt);
  if (mitStadt) teile.push(`AND properties.$geoip_city_name = '${stadt}'`);
  return { sql: `${teile.join(' ')} ${HOST_FILTER} ${OHNE_INTERN}`, schluessel: `${land}|${kanal}|${geraet}|${bereich}|${mitStadt ? stadt : ''}` };
}

// PostHog-Umfrage „Wie haben Sie von uns erfahren? (Website)“, angelegt am 01.12.2026.
const UMFRAGE_ID = Deno.env.get('POSTHOG_UMFRAGE_ERFAHREN') || '01a232c5-60bf-0000-a167-3d4a21f29bc6';
const UMFRAGE_FRAGE = '615ea04a-a3f7-47a2-a1e6-4dcb86035adb';

const zahl = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const oderNull = (v: unknown) => { const n = Number(v); return v === null || v === undefined || !Number.isFinite(n) ? null : n; };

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
      const f = filterAus(body);
      const daten = await gemerkt(`seiten:${tage}:${f.schluessel}`, 10, async () => {
        const [seiten, tiefe, ausgaenge, sitzungen, vitals] = await Promise.all([
          hogql(`
            SELECT cutQueryString(properties.$current_url) AS url, any(properties.bereich) AS bereich,
                   countIf(event = '$pageview') AS besuche, uniqIf(distinct_id, event = '$pageview') AS besucher,
                   countIf(event = '$rageclick') AS wut, countIf(event = '$dead_click') AS leer
              FROM events
             WHERE timestamp >= now() - INTERVAL ${tage} DAY
               AND event IN ('$pageview', '$rageclick', '$dead_click')
               ${f.sql}
             GROUP BY url ORDER BY besuche DESC LIMIT 300`),
          hogql(`
            SELECT properties.$prev_pageview_pathname AS pfad, count() AS n,
                   round(avg(toFloat(properties.$prev_pageview_max_scroll_percentage)) * 100, 1) AS scroll,
                   round(avg(toFloat(properties.$prev_pageview_duration)), 1) AS sekunden
              FROM events
             WHERE timestamp >= now() - INTERVAL ${tage} DAY
               AND event IN ('$pageview', '$pageleave')
               AND properties.$prev_pageview_pathname IS NOT NULL
               ${f.sql}
             GROUP BY pfad LIMIT 300`),
          // Abbruch: Sitzungen, deren letzte Seite diese war – gleiche Grundmenge wie „sitzungen“ (nur unsere Adressen).
          hogql(`
            SELECT url, count() AS n FROM (
              SELECT properties.$session_id AS sitzung, argMax(cutQueryString(properties.$current_url), timestamp) AS url
                FROM events
               WHERE timestamp >= now() - INTERVAL ${tage} DAY
                 AND event = '$pageview'
                 AND properties.$session_id IS NOT NULL
                 ${f.sql}
               GROUP BY sitzung)
             GROUP BY url LIMIT 300`).catch(() => [] as unknown[][]),
          hogql(`
            SELECT cutQueryString(properties.$current_url) AS url, uniq(properties.$session_id) AS n
              FROM events
             WHERE timestamp >= now() - INTERVAL ${tage} DAY
               AND event = '$pageview'
               AND properties.$session_id IS NOT NULL
               ${f.sql}
             GROUP BY url LIMIT 300`).catch(() => [] as unknown[][]),
          // Ladezeit nach Google-Maß (75. Perzentil): LCP in ms, INP in ms, CLS ohne Einheit.
          hogql(`
            SELECT cutQueryString(properties.$current_url) AS url,
                   quantile(0.75)(toFloat(properties.$web_vitals_LCP_value)) AS lcp,
                   quantile(0.75)(toFloat(properties.$web_vitals_INP_value)) AS inp,
                   quantile(0.75)(toFloat(properties.$web_vitals_CLS_value)) AS cls,
                   count() AS n
              FROM events
             WHERE timestamp >= now() - INTERVAL ${tage} DAY
               AND event = '$web_vitals'
               ${f.sql}
             GROUP BY url LIMIT 300`).catch(() => [] as unknown[][]),
        ]);
        return { seiten, tiefe, ausgaenge, sitzungen, vitals };
      });
      const tiefeJe = new Map(daten.tiefe.map((r) => [String(r[0]), { scroll: Number(r[2]), sekunden: Number(r[3]) }]));
      const ausgangJe = new Map(daten.ausgaenge.map((r) => [String(r[0]), Number(r[1])]));
      const sitzungJe = new Map(daten.sitzungen.map((r) => [String(r[0]), Number(r[1])]));
      const vitalsJe = new Map(daten.vitals.map((r) => [String(r[0]), { lcp: oderNull(r[1]), inp: oderNull(r[2]), cls: oderNull(r[3]), n: zahl(r[4]) }]));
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
          ladezeit: vitalsJe.get(url) ?? null,
        };
      });
      return json({ verbunden: true, zeilen });
    }

    // ---------------------------------------------------------------- herkunft
    // Woher Besucher kommen (Website & Besucher › Besucher): Kennzahlen, Kanäle, Länder, Städte, Geräte,
    // Sprache, Zeiten, Einstiegsseiten, benannte Klicks je Kanal und ein einfacher Trichter.
    if (action === 'herkunft') {
      const tage = ganzeZahl(body?.tage, 30, 1, 365);
      const f = filterAus({ ...body, bereich: body?.bereich ?? 'website' });
      const W = `timestamp >= now() - INTERVAL ${tage} DAY ${f.sql}`;
      const daten = await gemerkt(`herkunft:${tage}:${f.schluessel}`, 10, async () => {
        const [kopf, kanaele, laender, staedte, regionen, geraete, sprachen, zeiten, einstieg, ziele, trichter, wieder, erfahren] = await Promise.all([
          hogql(`SELECT uniq(distinct_id), uniq(sid), avg(d), avg(b) FROM (
                   SELECT distinct_id, $session_id AS sid, any(session.$session_duration) AS d, any(toFloat(session.$is_bounce)) AS b
                     FROM events WHERE event = '$pageview' AND ${W} GROUP BY distinct_id, sid)`).catch(() =>
            hogql(`SELECT uniq(distinct_id), uniq($session_id), null, null FROM events WHERE event = '$pageview' AND ${W}`)),
          hogql(`SELECT session.$channel_type AS k, uniq($session_id) AS n FROM events WHERE event = '$pageview' AND ${W} GROUP BY k ORDER BY n DESC LIMIT 20`),
          hogql(`SELECT properties.$geoip_country_code AS c, any(properties.$geoip_country_name), uniq($session_id) AS n FROM events WHERE event = '$pageview' AND ${W} GROUP BY c ORDER BY n DESC LIMIT 30`),
          // Städte (16.12.2026): je Besuch einmal Ort, Dauer und Ziele, dann je Stadt und Land zusammengezählt.
          hogql(`SELECT s, any(r), l, count() AS n, uniq(did), avg(d), sum(anfr), sum(demo) FROM (
                   SELECT $session_id AS sid, anyIf(properties.$geoip_city_name, event = '$pageview') AS s,
                          anyIf(properties.$geoip_subdivision_1_name, event = '$pageview') AS r,
                          anyIf(properties.$geoip_country_code, event = '$pageview') AS l,
                          any(distinct_id) AS did, any(session.$session_duration) AS d,
                          max(if(event = 'ziel_klick' AND properties.ziel = 'stelle_anfragen', 1, 0)) AS anfr,
                          max(if(event = 'ziel_klick' AND properties.ziel IN ('demo_buchen', 'demo_gebucht'), 1, 0)) AS demo
                     FROM events WHERE event IN ('$pageview', 'ziel_klick') AND ${W} AND $session_id IS NOT NULL
                    GROUP BY sid)
                  WHERE s IS NOT NULL AND s != ''
                  GROUP BY s, l ORDER BY n DESC LIMIT 200`).catch(() =>
            hogql(`SELECT properties.$geoip_city_name AS s, any(properties.$geoip_subdivision_1_name), any(properties.$geoip_country_code), uniq($session_id) AS n FROM events WHERE event = '$pageview' AND ${W} AND properties.$geoip_city_name IS NOT NULL GROUP BY s ORDER BY n DESC LIMIT 15`)),
          hogql(`SELECT properties.$geoip_country_code AS l, properties.$geoip_subdivision_1_name AS r, uniq($session_id) AS n FROM events WHERE event = '$pageview' AND ${W} AND properties.$geoip_subdivision_1_name IS NOT NULL GROUP BY l, r ORDER BY n DESC LIMIT 100`).catch(() => [] as unknown[][]),
          hogql(`SELECT properties.$device_type AS g, uniq($session_id) AS n FROM events WHERE event = '$pageview' AND ${W} GROUP BY g ORDER BY n DESC`),
          hogql(`SELECT properties.$browser_language_prefix AS l, uniq($session_id) AS n FROM events WHERE event = '$pageview' AND ${W} GROUP BY l ORDER BY n DESC LIMIT 8`),
          hogql(`SELECT toDayOfWeek(timestamp) AS t, toHour(timestamp) AS h, uniq($session_id) FROM events WHERE event = '$pageview' AND ${W} GROUP BY t, h`),
          hogql(`SELECT session.$entry_pathname AS p, uniq($session_id) AS n FROM events WHERE event = '$pageview' AND ${W} GROUP BY p ORDER BY n DESC LIMIT 10`),
          hogql(`SELECT properties.ziel AS z, session.$channel_type AS k, uniq($session_id) FROM events WHERE event = 'ziel_klick' AND ${W} GROUP BY z, k`).catch(() => [] as unknown[][]),
          hogql(`SELECT uniqIf($session_id, event = '$pageview'),
                        uniqIf($session_id, event = '$pageview' AND properties.$pathname NOT IN ('/', '')),
                        uniqIf($session_id, event = 'ziel_klick' AND properties.ziel IN ('demo_buchen', 'demo_gebucht')),
                        uniqIf($session_id, event = 'ziel_klick' AND properties.ziel = 'stelle_anfragen')
                   FROM events WHERE event IN ('$pageview', 'ziel_klick') AND ${W}`).catch(() => [] as unknown[][]),
          hogql(`SELECT uniqIf(distinct_id, c > 1) / greatest(uniq(distinct_id), 1) FROM (
                   SELECT distinct_id, uniq($session_id) AS c FROM events WHERE event = '$pageview' AND ${W} GROUP BY distinct_id)`).catch(() => [] as unknown[][]),
          // Umfrage „Wie haben Sie von uns erfahren?“ (PostHog-Umfrage, nur mit Schalter „Umfragen“).
          hogql(`SELECT coalesce(properties.\`$survey_response_${UMFRAGE_FRAGE}\`, properties.$survey_response) AS a, uniq(distinct_id)
                   FROM events WHERE event = 'survey sent' AND properties.$survey_id = '${UMFRAGE_ID}'
                    AND timestamp >= now() - INTERVAL ${tage} DAY ${HOST_FILTER} ${OHNE_INTERN} GROUP BY a ORDER BY 2 DESC`).catch(() => [] as unknown[][]),
        ]);
        return { kopf, kanaele, laender, staedte, regionen, geraete, sprachen, zeiten, einstieg, ziele, trichter, wieder, erfahren };
      });
      const k = daten.kopf[0] ?? [];
      const t = daten.trichter[0] ?? [];
      return json({
        verbunden: true,
        kennzahlen: {
          besucher: zahl(k[0]), besuche: zahl(k[1]), dauer_sekunden: oderNull(k[2]),
          nur_eine_seite: oderNull(k[3]), wiederkehrer: oderNull(daten.wieder[0]?.[0]),
        },
        kanaele: daten.kanaele.map((r) => ({ kanal: String(r[0] ?? 'Unbekannt'), besuche: zahl(r[1]) })),
        laender: daten.laender.map((r) => ({ code: String(r[0] ?? ''), name: String(r[1] ?? r[0] ?? 'Unbekannt'), besuche: zahl(r[2]) })),
        // Ältere Antwortform (Ausweich-Abfrage) hat nur vier Spalten; dann fehlen Besucher, Dauer und Ziele.
        staedte: daten.staedte.map((r) => r.length > 4
          ? { stadt: String(r[0]), region: r[1] ? String(r[1]) : null, land: String(r[2] ?? ''), besuche: zahl(r[3]),
              besucher: zahl(r[4]), dauer_sekunden: oderNull(r[5]), anfragen: zahl(r[6]), demo: zahl(r[7]) }
          : { stadt: String(r[0]), region: r[1] ? String(r[1]) : null, land: String(r[2] ?? ''), besuche: zahl(r[3]) }),
        regionen: daten.regionen.map((r) => ({ land: String(r[0] ?? ''), region: String(r[1] ?? ''), besuche: zahl(r[2]) })),
        geraete: daten.geraete.map((r) => ({ geraet: String(r[0] ?? 'Unbekannt'), besuche: zahl(r[1]) })),
        sprachen: daten.sprachen.map((r) => ({ sprache: String(r[0] ?? '?'), besuche: zahl(r[1]) })),
        zeiten: daten.zeiten.map((r) => ({ tag: zahl(r[0]), stunde: zahl(r[1]), besuche: zahl(r[2]) })),
        einstieg: daten.einstieg.map((r) => ({ pfad: String(r[0] ?? '/'), besuche: zahl(r[1]) })),
        ziele: daten.ziele.map((r) => ({ ziel: String(r[0] ?? ''), kanal: String(r[1] ?? 'Unbekannt'), besuche: zahl(r[2]) })),
        trichter: { besuche: zahl(t[0]), weiter: zahl(t[1]), demo: zahl(t[2]), anfragen: zahl(t[3]) },
        wie_erfahren: daten.erfahren.map((r) => ({ antwort: String(r[0] ?? '?'), anzahl: zahl(r[1]) })),
      });
    }

    // ----------------------------------------------------------------- quellen
    // Suche & LinkedIn und Werbung (Etappe E): je Besuch Kanal, Herkunftsseite, Einstieg, Kampagne, Ziele;
    // zusammengefasst nach Google, LinkedIn, KI-Assistenten und Kampagnen.
    if (action === 'quellen') {
      const tage = ganzeZahl(body?.tage, 30, 1, 365);
      const W = `timestamp >= now() - INTERVAL ${tage} DAY AND properties.bereich = 'website' ${HOST_FILTER} ${OHNE_INTERN}`;
      const zeilen = await gemerkt(`quellen:${tage}`, 10, () => hogql(`
        SELECT sid, any(k), any(r), any(p), any(us), any(uc), any(qu), max(demo), max(anfr) FROM (
          SELECT $session_id AS sid, session.$channel_type AS k, session.$entry_referring_domain AS r,
                 session.$entry_pathname AS p, session.$entry_utm_source AS us, session.$entry_utm_campaign AS uc,
                 extractURLParameter(session.$entry_current_url, 'quelle') AS qu,
                 if(event = 'ziel_klick' AND properties.ziel IN ('demo_gebucht', 'demo_buchen'), 1, 0) AS demo,
                 if(event = 'ziel_klick' AND properties.ziel = 'stelle_anfragen', 1, 0) AS anfr
            FROM events WHERE event IN ('$pageview', 'ziel_klick') AND ${W})
         GROUP BY sid LIMIT 20000`));
      type Gruppe = { besuche: number; demo: number; anfragen: number };
      const add = (m: Map<string, Gruppe>, k: string, demo: number, anfr: number) => {
        const g = m.get(k) ?? { besuche: 0, demo: 0, anfragen: 0 };
        g.besuche += 1; g.demo += demo; g.anfragen += anfr; m.set(k, g);
      };
      const google = new Map<string, Gruppe>(), linkedin = new Map<string, Gruppe>(), ki = new Map<string, Gruppe>(), kampagnen = new Map<string, Gruppe>();
      const KI = /(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google|copilot\.microsoft|claude\.ai|you\.com|poe\.com|deepseek)/i;
      const summe = { google: 0, linkedin: 0, ki: 0 };
      for (const r of zeilen) {
        const kanal = String(r[1] ?? ''); const ref = String(r[2] ?? ''); const pfad = String(r[3] ?? '/');
        const us = String(r[4] ?? ''); const uc = String(r[5] ?? ''); const qu = String(r[6] ?? '');
        const demo = zahl(r[7]); const anfr = zahl(r[8]);
        if (/google|bing|duckduckgo|ecosia/i.test(ref) && !/mail\.google/i.test(ref) || kanal === 'Organic Search') { add(google, pfad, demo, anfr); summe.google += 1; }
        if (/linkedin|lnkd\.in/i.test(ref) || /linkedin/i.test(us) || /linkedin/i.test(qu)) { add(linkedin, uc || qu || '(ohne Kennung)', demo, anfr); summe.linkedin += 1; }
        if (KI.test(ref) || kanal === 'AI') { add(ki, ref.replace(/^www\./, '') || 'KI-Assistent', demo, anfr); summe.ki += 1; }
        if (uc || qu) add(kampagnen, uc || qu, demo, anfr);
      }
      const liste = (m: Map<string, Gruppe>) => [...m.entries()].map(([name, g]) => ({ name, ...g })).sort((a, b) => b.besuche - a.besuche).slice(0, 30);
      // Search Console / LinkedIn-Seite: erst nach dem Verbinden in PostHog (Data warehouse), Tabellennamen als Secret.
      const gscTabelle = (Deno.env.get('POSTHOG_GSC_TABELLE') ?? '').trim();
      let suchbegriffe: unknown[] | null = null;
      if (/^[a-z0-9_]{3,80}$/i.test(gscTabelle)) {
        suchbegriffe = await gemerkt(`gsc:${tage}`, 60, () => hogql(`
          SELECT query, sum(impressions) AS e, sum(clicks) AS k, avg(position) AS pos, any(page)
            FROM ${gscTabelle} WHERE date >= today() - ${tage} GROUP BY query ORDER BY e DESC LIMIT 50`))
          .then((rows) => rows.map((x) => ({ begriff: String(x[0]), einblendungen: zahl(x[1]), klicks: zahl(x[2]), position: oderNull(x[3]), seite: x[4] ? String(x[4]) : null })))
          .catch(() => null);
      }
      return json({
        verbunden: true, summe, besuche_gesamt: zeilen.length,
        google: liste(google), linkedin: liste(linkedin), ki: liste(ki), kampagnen: liste(kampagnen),
        suchbegriffe, gsc_verbunden: suchbegriffe !== null,
      });
    }

    // ------------------------------------------------------------------ fehler
    // Technik › Fehler (Etappe F): JavaScript-Fehler aus Website und Aufnahme (und Plattform mit App-Einwilligung).
    if (action === 'fehler') {
      const tage = ganzeZahl(body?.tage, 30, 1, 90);
      const zeilen = await gemerkt(`fehler:${tage}`, 5, () => hogql(`
        SELECT properties.$exception_fingerprint AS fp, any(properties.$exception_types), any(properties.$exception_values),
               any(properties.$pathname), any(properties.bereich), count() AS n, uniq($session_id), any(properties.$browser),
               min(timestamp), max(timestamp), arraySlice(groupUniqArray($session_id), 1, 3)
          FROM events WHERE event = '$exception' AND timestamp >= now() - INTERVAL ${tage} DAY ${HOST_FILTER} ${OHNE_INTERN}
         GROUP BY fp ORDER BY n DESC LIMIT 100`));
      const text = (v: unknown) => {
        if (Array.isArray(v)) return v.map(String).join(', ');
        const s = String(v ?? '');
        try { const j = JSON.parse(s); return Array.isArray(j) ? j.map(String).join(', ') : s; } catch { return s; }
      };
      return json({
        verbunden: true,
        fehler: zeilen.map((r) => ({
          fingerabdruck: String(r[0] ?? ''), art: text(r[1]).slice(0, 80), meldung: text(r[2]).slice(0, 240),
          pfad: String(r[3] ?? ''), bereich: String(r[4] ?? ''), anzahl: zahl(r[5]), besuche: zahl(r[6]), browser: String(r[7] ?? ''),
          erst: String(r[8] ?? ''), zuletzt: String(r[9] ?? ''), sitzungen: Array.isArray(r[10]) ? (r[10] as unknown[]).map(String) : [],
        })),
      });
    }

    // ------------------------------------------------------------------- tests
    // Website › Tests (Etappe F): je Fassung Besuche und erreichte Ziele, dazu die Sicherheit (Zwei-Anteile-Test).
    if (action === 'tests') {
      const tests = (Array.isArray(body?.tests) ? body.tests : []).slice(0, 10)
        .filter((t: { flag?: string; ziel?: string }) => /^[a-z0-9_-]{3,60}$/.test(String(t?.flag)) && /^[a-z_]{2,40}$/.test(String(t?.ziel)));
      const ergebnisse = await Promise.all(tests.map(async (t: { flag: string; ziel: string }) => {
        const rows = await hogql(`
          SELECT properties.\`$feature/${t.flag}\` AS v, uniq($session_id),
                 uniqIf($session_id, event = 'ziel_klick' AND properties.ziel = '${t.ziel}')
            FROM events WHERE timestamp >= now() - INTERVAL 90 DAY AND properties.\`$feature/${t.flag}\` IS NOT NULL
             ${HOST_FILTER} ${OHNE_INTERN}
           GROUP BY v`).catch(() => [] as unknown[][]);
        const fassungen = rows.map((r) => ({ fassung: String(r[0]), besuche: zahl(r[1]), ziele: zahl(r[2]) }));
        // Sicherheit, dass die beste Fassung wirklich besser ist als die schwächste (normal genähert).
        let sicherheit: number | null = null;
        if (fassungen.length >= 2) {
          const s2 = [...fassungen].sort((a, b) => b.ziele / Math.max(1, b.besuche) - a.ziele / Math.max(1, a.besuche));
          const [a, b] = [s2[0], s2[s2.length - 1]];
          const p1 = a.ziele / Math.max(1, a.besuche), p2 = b.ziele / Math.max(1, b.besuche);
          const p = (a.ziele + b.ziele) / Math.max(1, a.besuche + b.besuche);
          const se = Math.sqrt(p * (1 - p) * (1 / Math.max(1, a.besuche) + 1 / Math.max(1, b.besuche)));
          if (se > 0) {
            const z = (p1 - p2) / se;
            const phi = (x: number) => 0.5 * (1 + Math.sign(x) * Math.sqrt(1 - Math.exp(-2 * x * x / Math.PI)));
            sicherheit = Math.round(phi(z) * 1000) / 10;
          }
        }
        return { flag: t.flag, fassungen, sicherheit };
      }));
      return json({ verbunden: true, ergebnisse });
    }

    // ---------------------------------------------------------- person_besuche
    // Faden (Etappe H): Website-Besuche einer Kennung vor und um die Anfrage (nur mit Schalter „Faden“ gespeichert).
    if (action === 'person_besuche') {
      const kennung = String(body?.kennung ?? '');
      if (!/^[A-Za-z0-9_-]{8,100}$/.test(kennung)) return fail('invalid_request', 'Ungültige Kennung.');
      const zeilen = await hogql(`
        SELECT $session_id, min(timestamp) AS t, any(session.$channel_type), any(session.$entry_referring_domain),
               uniqIf(properties.$pathname, event = '$pageview'), arraySlice(groupUniqArrayIf(properties.$pathname, event = '$pageview'), 1, 6),
               any(properties.bereich)
          FROM events WHERE distinct_id = '${kennung}' AND timestamp >= now() - INTERVAL 365 DAY ${HOST_FILTER}
         GROUP BY $session_id ORDER BY t ASC LIMIT 30`);
      return json({
        verbunden: true,
        besuche: zeilen.map((r) => ({
          sitzung: String(r[0] ?? ''),
          zeit: String(r[1] ?? ''), kanal: String(r[2] ?? ''), herkunft: String(r[3] ?? ''), seiten: zahl(r[4]),
          pfade: Array.isArray(r[5]) ? (r[5] as unknown[]).map(String) : [], bereich: String(r[6] ?? ''),
        })),
      });
    }

    // --------------------------------------------------------------- verbrauch
    // Steuern › Verbrauch und Kosten: Nutzung dieses Monats gegen die Freimengen (ohne Abrechnungs-Schnittstelle).
    if (action === 'verbrauch') {
      const daten = await gemerkt('verbrauch', 30, async () => {
        const [ev, rec, extra, intern] = await Promise.all([
          hogql(`SELECT count() FROM events WHERE timestamp >= toStartOfMonth(now())`),
          hogql(`SELECT uniq(session_id) FROM session_replay_events WHERE start_time >= toStartOfMonth(now())`).catch(() => [[0]]),
          hogql(`SELECT countIf(event = 'survey sent'), countIf(event = '$exception') FROM events WHERE timestamp >= toStartOfMonth(now())`),
          hogql(`SELECT uniqIf(distinct_id, toString(properties.intern) = 'true') FROM events WHERE timestamp >= now() - INTERVAL 30 DAY`),
        ]);
        return { ereignisse: zahl(ev[0]?.[0]), aufzeichnungen: zahl(rec[0]?.[0]), umfragen: zahl(extra[0]?.[0]), fehler: zahl(extra[0]?.[1]), intern_geraete: zahl(intern[0]?.[0]) };
      });
      return json({ verbunden: true, ...daten, frei: { ereignisse: 1_000_000, aufzeichnungen: 5_000, umfragen: 1_500, fehler: 100_000 } });
    }

    // -------------------------------------------------------------------- live
    if (action === 'live') {
      const daten = await gemerkt('live', 0.5, () => hogql(`
        SELECT properties.bereich AS b, uniq($session_id) FROM events
         WHERE timestamp >= now() - INTERVAL 5 MINUTE ${HOST_FILTER} ${OHNE_INTERN}
         GROUP BY b`));
      const je = Object.fromEntries(daten.map((r) => [String(r[0] ?? 'unbekannt'), zahl(r[1])]));
      return json({ verbunden: true, gesamt: Object.values(je).reduce((a, b) => a + b, 0), je });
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
      // Filter aus dem Admin (Land, Kanal, Gerät, Bereich): passende Sitzungen per HogQL, dann deren Aufzeichnungen.
      const gefiltert = Boolean(body?.land || body?.kanal || body?.geraet || body?.bereich);
      const f = filterAus(body);
      const daten = await gemerkt(`rec:${url}:${nurAbbrecher}:${tage}:${f.schluessel}`, 5, async () => {
        const q = new URLSearchParams({ date_from: `-${tage}d`, limit: '30', order: 'start_time', order_direction: 'DESC' });
        q.set('having_predicates', JSON.stringify([{ type: 'recording', key: 'duration', value: 5, operator: 'gt' }]));
        if (gefiltert && !url) {
          const ids = (await hogql(`
            SELECT $session_id, max(timestamp) AS t FROM events
             WHERE event = '$pageview' AND timestamp >= now() - INTERVAL ${tage} DAY ${f.sql}
             GROUP BY $session_id ORDER BY t DESC LIMIT 50`)).map((r) => String(r[0]));
          if (!ids.length) return { results: [] };
          q.set('session_ids', JSON.stringify(ids));
        } else if (url && nurAbbrecher) {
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
