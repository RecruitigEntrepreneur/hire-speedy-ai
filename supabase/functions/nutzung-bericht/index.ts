import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { fail, json, preflight } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { isServiceRole, requireAdmin } from '../_shared/admin-auth.ts';
import { sendIntakeMail, layout, esc } from '../_shared/intake-mail.ts';
import { getPublicAppUrl } from '../_shared/app-url.ts';
import { HOST_FILTER, KEY, OHNE_INTERN, hogql } from '../_shared/posthog.ts';
import { teamsMelden } from '../_shared/teams.ts';

/**
 * nutzung-bericht — Wochenbericht (montags) und Alarme (täglich) per Mail, Etappe I (01.12.2026).
 * Auslöser: Cron mit x-cron-token oder ein Admin („Testbericht an mich“).
 * Nur Summen, keine Namen von Besuchern. Empfänger und Alarme: Nutzung & Verhalten › Steuern.
 */
const CRON_TOKEN_NAME = 'nutzung-bericht';
const W = `AND properties.bereich = 'website' ${HOST_FILTER} ${OHNE_INTERN}`;

type Schalter = {
  wochenbericht?: { an?: boolean; empfaenger?: string[] };
  alarme?: { art: string; an: boolean; schwelle: number }[];
};
type Eigene = {
  anfragen: number; aufnahmen: number; abbrecher: number; abbrecher_offen: number; zurueckgeholt: number;
  abbruch_schritte: Record<string, number>; notizen: { datum: string; text: string }[]; schalter: Schalter;
};

const SCHRITT: Record<string, string> = { start: 'Start', code: 'Code', stelle: 'Stelle', kontakt: 'Kontakt', paket: 'Paket', anfragen: 'Anfragen' };
const KANAL: Record<string, string> = { Direct: 'Direkt', 'Organic Search': 'Google & Co.', 'Organic Social': 'Soziale Netze', AI: 'KI-Assistent', Referral: 'andere Seiten', Email: 'E-Mail', 'Kampagnen-Link': 'Kampagnen-Links' };
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const gueltig = (e: unknown) => typeof e === 'string' && /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(e);

async function phZahlen() {
  if (!KEY) return null;
  try {
    const [besuche, kanaele, demo, langsam, fehler] = await Promise.all([
      hogql(`SELECT uniqIf(distinct_id, timestamp >= now() - INTERVAL 7 DAY), uniqIf(distinct_id, timestamp < now() - INTERVAL 7 DAY)
               FROM events WHERE event = '$pageview' AND timestamp >= now() - INTERVAL 14 DAY ${W}`),
      hogql(`SELECT session.$channel_type AS k, uniq($session_id) AS s FROM events
              WHERE event = '$pageview' AND timestamp >= now() - INTERVAL 7 DAY ${W} GROUP BY k ORDER BY s DESC LIMIT 3`),
      hogql(`SELECT uniq($session_id) FROM events WHERE event = 'ziel_klick' AND properties.ziel = 'demo_gebucht'
              AND timestamp >= now() - INTERVAL 7 DAY ${W}`).catch(() => [[0]]),
      hogql(`SELECT properties.$pathname AS p, properties.$device_type AS g, quantile(0.75)(toFloat(properties.$web_vitals_LCP_value)) AS lcp
               FROM events WHERE event = '$web_vitals' AND timestamp >= now() - INTERVAL 7 DAY ${W}
              GROUP BY p, g HAVING lcp > 4000 ORDER BY lcp DESC LIMIT 1`).catch(() => [] as unknown[][]),
      hogql(`SELECT properties.$exception_types AS t, properties.$pathname AS p, count() AS c, min(timestamp) AS erst
               FROM events WHERE event = '$exception' AND timestamp >= now() - INTERVAL 7 DAY ${HOST_FILTER}
              GROUP BY t, p ORDER BY c DESC LIMIT 5`).catch(() => [] as unknown[][]),
    ]);
    const gesamt = kanaele.reduce((s, r) => s + n(r[1]), 0);
    return {
      besucher: n(besuche[0]?.[0]), vorwoche: n(besuche[0]?.[1]),
      topKanal: kanaele[0] ? { name: KANAL[String(kanaele[0][0])] ?? String(kanaele[0][0]), anteil: gesamt ? n(kanaele[0][1]) / gesamt : 0 } : null,
      demo: n(demo[0]?.[0]),
      langsam: langsam[0] ? { pfad: String(langsam[0][0]), geraet: String(langsam[0][1]), lcp: n(langsam[0][2]) } : null,
      fehler: fehler.map((r) => ({ art: String(r[0] ?? 'Fehler'), pfad: String(r[1] ?? ''), anzahl: n(r[2]), erst: String(r[3] ?? '') })),
    };
  } catch (e) {
    console.warn('[nutzung-bericht] PostHog nicht erreichbar:', e instanceof Error ? e.message : e);
    return null;
  }
}

function auffaellig(e: Eigene, ph: Awaited<ReturnType<typeof phZahlen>>): string[] {
  const z: string[] = [];
  if (ph?.topKanal && ph.topKanal.anteil > 0) z.push(`${ph.topKanal.name} brachte ${Math.round(ph.topKanal.anteil * 100)} % der Besuche.`);
  const schritte = Object.entries(e.abbruch_schritte ?? {}).sort((a, b) => b[1] - a[1]);
  if (schritte[0] && e.abbrecher > 0) z.push(`Aufnahme: ${schritte[0][1]} von ${e.abbrecher} Abbrechern hören bei „${SCHRITT[schritte[0][0]] ?? schritte[0][0]}“ auf.`);
  if (ph?.langsam) z.push(`„${ph.langsam.pfad}“ lädt ${ph.langsam.geraet === 'Mobile' ? 'am Handy' : ''} langsam (${(ph.langsam.lcp / 1000).toFixed(1).replace('.', ',')} s).`);
  if (ph?.fehler?.length) z.push(`${ph.fehler.reduce((s, f) => s + f.anzahl, 0)} technische Fehler, am häufigsten auf „${ph.fehler[0].pfad || 'unbekannt'}“.`);
  for (const no of e.notizen ?? []) z.push(`Notiz ${no.datum.slice(8, 10)}.${no.datum.slice(5, 7)}.: ${no.text}`);
  return z;
}

function kachel(wert: string, name: string) {
  return `<td style="padding:6px;text-align:center;background:#f4f4f2;border-radius:6px;"><div style="font-size:18px;font-weight:600;color:#111;">${esc(wert)}</div><div style="font-size:11px;color:#555;">${esc(name)}</div></td>`;
}

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const db = serviceClient();
    const body = await req.json().catch(() => ({}));
    let art = String(body?.art ?? 'woche');
    let nurAn: string | null = null;

    if (!isServiceRole(req)) {
      const token = req.headers.get('x-cron-token');
      if (token && token.length >= 32) {
        const { data: ok, error } = await db.rpc('cron_token_valid', { _name: CRON_TOKEN_NAME, _token: token });
        if (error || ok !== true) return fail('not_allowed', 'Nicht erlaubt.');
      } else {
        const admin = await requireAdmin(req, db);
        if (!admin.ok || !admin.email) return fail('not_allowed', admin.message ?? 'Nur für Admins.');
        art = 'woche';
        nurAn = admin.email;
      }
    }

    const bis = new Date();
    const von = new Date(bis.getTime() - 7 * 86_400_000);
    const { data: eigeneRoh, error } = await db.rpc('nutzung_bericht_eigene', { p_von: von.toISOString(), p_bis: bis.toISOString() });
    if (error) throw error;
    const eigene = eigeneRoh as Eigene;
    const schalter = eigene.schalter ?? {};
    const empfaenger = nurAn ? [nurAn] : (schalter.wochenbericht?.empfaenger ?? []).filter(gueltig);

    // ------------------------------------------------------------------ Alarme
    if (art === 'alarme') {
      const ph = await phZahlen();
      const meldungen: string[] = [];
      for (const a of schalter.alarme ?? []) {
        if (!a.an) continue;
        if (a.art === 'abbruch_aufnahme' && eigene.aufnahmen >= 5 && (eigene.abbrecher / eigene.aufnahmen) * 100 >= a.schwelle) {
          meldungen.push(`Aufnahme: ${Math.round((eigene.abbrecher / eigene.aufnahmen) * 100)} % Abbruch in 7 Tagen (Grenze ${a.schwelle} %).`);
        }
        if (a.art === 'besuche_einbruch' && ph && ph.vorwoche >= 20 && (ph.besucher / ph.vorwoche) * 100 < a.schwelle) {
          meldungen.push(`Besucher: ${ph.besucher} statt ${ph.vorwoche} in der Vorwoche (unter ${a.schwelle} %).`);
        }
        if (a.art === 'neuer_fehler' && ph) {
          const gestern = Date.now() - 86_400_000;
          for (const f of ph.fehler) {
            if (f.anzahl >= a.schwelle && new Date(f.erst).getTime() >= gestern) meldungen.push(`Neuer Fehler auf „${f.pfad}“: ${f.anzahl}× seit gestern.`);
          }
        }
      }
      if (meldungen.length === 0) return json({ ok: true, alarme: 0 });
      await teamsMelden('Matchunt · Alarm', meldungen, { label: 'Im Admin öffnen', url: `${getPublicAppUrl()}/admin/nutzung` });
      for (const an of empfaenger) {
        await sendIntakeMail(db, {
          to: an, subject: 'Matchunt · Alarm aus Nutzung & Verhalten', template: 'nutzung_alarm',
          html: layout({ lang: 'de', preheader: meldungen[0], heading: 'Alarm', body: meldungen.map((m) => `<p style="margin:0 0 10px 0;">${esc(m)}</p>`).join(''),
            cta: { label: 'Im Admin öffnen', url: `${getPublicAppUrl()}/admin/nutzung` } }),
        });
      }
      return json({ ok: true, alarme: meldungen.length });
    }

    // ------------------------------------------------------------- Wochenbericht
    if (!nurAn && !schalter.wochenbericht?.an) return json({ ok: true, uebersprungen: 'aus' });
    if (empfaenger.length === 0) return json({ ok: true, uebersprungen: 'keine Empfänger' });
    const ph = await phZahlen();
    const kw = Math.ceil((((bis.getTime() - Date.UTC(bis.getUTCFullYear(), 0, 1)) / 86_400_000) + new Date(Date.UTC(bis.getUTCFullYear(), 0, 1)).getUTCDay() + 1) / 7);
    const aenderung = ph && ph.vorwoche ? ` · ${ph.besucher >= ph.vorwoche ? '+' : ''}${Math.round(((ph.besucher - ph.vorwoche) / ph.vorwoche) * 100)} %` : '';
    const punkte = auffaellig(eigene, ph);
    const html = layout({
      lang: 'de',
      preheader: `${ph?.besucher ?? '–'} Besucher, ${eigene.anfragen} Anfragen, ${eigene.abbrecher} Abbrecher`,
      heading: `Eure Woche ${kw}`,
      body: `
        <table role="presentation" style="width:100%;border-spacing:6px;margin:0 0 14px 0;"><tr>
          ${kachel(ph ? String(ph.besucher) : '–', `Besucher${aenderung}`)}
          ${kachel(ph ? String(ph.demo) : '–', 'Demo gebucht')}
          ${kachel(String(eigene.anfragen), 'Anfragen')}
          ${kachel(String(eigene.abbrecher), `Abbrecher · ${eigene.zurueckgeholt} zurück`)}
        </tr></table>
        ${punkte.length ? `<p style="margin:0 0 6px 0;font-weight:600;">Was auffällt</p><ul style="margin:0 0 14px 18px;padding:0;">${punkte.map((p) => `<li style="margin:0 0 4px 0;">${esc(p)}</li>`).join('')}</ul>` : ''}
        <p style="margin:0 0 6px 0;font-weight:600;">Offen für euch</p>
        <p style="margin:0 0 14px 0;">${eigene.abbrecher_offen} Abbrecher mit Kontakt noch nicht bearbeitet.</p>
        ${ph ? '' : '<p style="margin:0;color:#555;">Website-Zahlen fehlen: PostHog ist nicht verbunden.</p>'}`,
      cta: { label: 'Im Admin öffnen', url: `${getPublicAppUrl()}/admin/website` },
      footnote: 'Nur Summen, keine Namen von Besuchern. Empfänger und Uhrzeit: Nutzung & Verhalten › Steuern.',
    });
    let gesendet = 0;
    for (const an of empfaenger) {
      const r = await sendIntakeMail(db, { to: an, subject: `Matchunt · Woche ${kw}`, html, template: 'nutzung_wochenbericht' });
      if (r.sent) gesendet += 1;
    }
    return json({ ok: true, gesendet });
  } catch (e) {
    console.error('[nutzung-bericht]', e);
    return fail('internal_error', 'Bericht konnte nicht erstellt werden.');
  }
});
