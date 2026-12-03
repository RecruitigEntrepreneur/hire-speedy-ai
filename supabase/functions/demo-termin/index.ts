// deno-lint-ignore-file no-explicit-any
/**
 * demo-termin – Demo buchen auf der Website (30.11.2026, Marko: „In meinen Outlook-Kalender“).
 *
 * Die Sektion „Sehen Sie Matchunt mit Ihrer Stelle.“ zeigt nur Zeiten, die im verbundenen
 * Kalender des Gastgebers (Admin › Demo-Termine) frei sind. Beim Buchen entsteht der Termin
 * mit Teams-Link (bei Google: Meet) in seinem Kalender, die Firma steht als Teilnehmerin
 * darin und bekommt die Einladung aus dem Kalender. Die Buchung steht im Admin.
 *
 * Aktionen (body.action):
 *   zeiten  {}                                                    → { verbunden, dauer, tage: [{ tag, zeiten: [iso] }] }
 *   buchen  { start, name, firma, email, telefon?, stelle?, website, lang? }
 *           { art: 'headhunter', start, name, email, fach, website, lang? }   (03.12.2026: Website-Sektion HD14, ohne
 *           Firma, mit Fachgebiet; Bestätigung in der Du-Form. Gespeichert mit company = „Headhunter“, job_title = Fach.)
 *   GET ?ics=<id>&s=<signatur>                        Kalenderdatei für „Zum Kalender hinzufügen“ in der Bestätigung
 *   absagen { id, benachrichtigen, nachricht? }       nur Admin → Termin raus aus dem Kalender, auf Wunsch Mail an die Firma
 *   abgleich {}                                       nur Admin → Demos, die im Kalender gelöscht wurden, gelten als abgesagt
 *
 * Löscht der Gastgeber eine Demo direkt in Outlook, ist die Zeit auf der Website wieder frei: Maßgeblich ist der
 * Kalender; die Buchung selbst sperrt nur die ersten Minuten, bis der Termin im Kalender steht (30.11.2026).
 *
 * Öffentlich (verify_jwt = false). Alles läuft mit Service-Role; geprüft wird hier:
 * Buchung an, Kalender lesbar, Zeit noch frei, Ratenbegrenzung, Bot-Falle.
 */
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { clientIp, fail, json, preflight, type FailureReason } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { checkLimits, LIMITS } from '../_shared/intake-limits.ts';
import { calBusy, calCreate, calDelete, calEvents, hubConfig, userCalendar, type CalProvider, type UserCalendar } from '../_shared/calendar-hub.ts';
import { requireAdmin } from '../_shared/admin-auth.ts';
import {
  isSlotStillFree, normalizeRules, scheduleSlots, type Interval, type InterviewHoursRules, type SlotQuery,
} from '../_shared/interview-availability.ts';
import { DEMO_STANDARD } from '../_shared/demo-termin.ts';
import { berlinDateKey } from '../_shared/interview-time.ts';
import { base64Utf8, sendInterviewMail } from '../_shared/interview-mailer.ts';
import { getPublicAppUrl } from '../_shared/app-url.ts';
import { normLang } from '../_shared/i18n.ts';
import { demoAbsage, demoGastgeber, demoIcsDatei, demoKunde, demoTerminHtml, type DemoDaten } from '../_shared/demo-mails.ts';

/** Startzeiten im Halbstundentakt, damit die Auswahl auf der Website übersichtlich bleibt. */
const SCHRITT = 30;
const TAG = 86400000;
/** So lange sperrt eine neue Buchung ihre Zeit selbst; danach zählt nur noch der Kalender. */
const ANLAUF = 15 * 60000;
const FROM_EMAIL = () => Deno.env.get('INTERVIEW_FROM_EMAIL') ?? 'termine@matchunt.ai';
/** Antworten auf die Bestätigung (verschieben, absagen, Fragen) landen hier. */
const ANTWORT = () => Deno.env.get('DEMO_REPLY_TO') ?? 'kontakt@matchunt.ai';
/** Markiert ein Gespräch mit einem Headhunter (Sektion HD14) in demo_bookings.company – ohne neue Spalte. */
const HH_FIRMA = 'Headhunter';

// „Zum Kalender hinzufügen“ (03.12.2026): Link auf diese Function mit Buchungs-Id und Signatur, damit niemand fremde
// Termine abrufen kann. Schlüssel: DEMO_LINK_SECRET, sonst der Service-Schlüssel der Functions.
const LINK_SCHLUESSEL = () => Deno.env.get('DEMO_LINK_SECRET') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
async function signatur(id: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(LINK_SCHLUESSEL()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`demo-ics:${id}`)));
  return [...sig.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function gleich(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
async function kalenderLink(id: string): Promise<string | null> {
  const basis = Deno.env.get('SUPABASE_URL');
  if (!basis || !LINK_SCHLUESSEL()) return null;
  return `${basis.replace(/\/$/, '')}/functions/v1/demo-termin?ics=${encodeURIComponent(id)}&s=${await signatur(id)}`;
}

class Fehler extends Error {
  constructor(public grund: FailureReason, message: string, public extra?: Record<string, unknown>) { super(message); }
}
function muss(bedingung: unknown, grund: FailureReason, meldung: string, extra?: Record<string, unknown>): asserts bedingung {
  if (!bedingung) throw new Fehler(grund, meldung, extra);
}

interface Einstellung { host: string; rules: InterviewHoursRules; dauer: number }

async function einstellung(db: SupabaseClient): Promise<Einstellung | null> {
  const { data } = await db.from('demo_settings').select('host_user_id, active, rules, duration_minutes').eq('id', 1).maybeSingle();
  if (!data?.active || !data.host_user_id) return null;
  const rules = data.rules && Object.keys(data.rules).length ? normalizeRules(data.rules) : DEMO_STANDARD;
  return { host: data.host_user_id, rules, dauer: Number(data.duration_minutes) || 20 };
}

/** Kalender des Gastgebers mit belegten Zeiten; null = nicht verbunden oder gerade nicht lesbar. */
async function kalender(db: SupabaseClient, host: string, fromMs: number, toMs: number): Promise<{ cal: UserCalendar; busy: Interval[] } | null> {
  const cal = await userCalendar(db, hubConfig(), host);
  if (!cal?.accountEmail) return null;
  const adresse = cal.accountEmail;
  const busy = await calBusy(cal, [adresse], fromMs, toMs).then((r) => r[adresse] ?? null).catch(() => null);
  return busy ? { cal, busy } : null;
}

/**
 * Buchungen, die ihre Zeit selbst sperren: nur solche, deren Termin noch nicht sicher im Kalender steht (gerade
 * gebucht oder ohne Kalendertermin). Alle anderen sperrt der Kalender; löscht der Gastgeber sie dort, wird die Zeit frei.
 */
async function gebucht(db: SupabaseClient, fromMs: number, toMs: number): Promise<Interval[]> {
  const anlauf = new Date(Date.now() - ANLAUF).toISOString();
  const { data } = await db.from('demo_bookings').select('starts_at, ends_at').eq('status', 'booked')
    .gte('ends_at', new Date(fromMs).toISOString()).lte('starts_at', new Date(toMs).toISOString())
    .or(`calendar_event_id.is.null,created_at.gte.${anlauf}`);
  return (data ?? []).map((b: any) => ({ start: Date.parse(b.starts_at), end: Date.parse(b.ends_at) }));
}

function anfrage(e: Einstellung, nowMs: number, busy: Interval[], belegt: Interval[]): SlotQuery {
  return {
    rules: e.rules, durationMinutes: e.dauer, fromMs: nowMs, toMs: nowMs + e.rules.horizonDays * TAG, nowMs,
    participants: [{ key: 'gastgeber', name: 'Matchunt', required: true, busy, booked: belegt }],
    stepMinutes: SCHRITT,
  };
}

async function freieTage(db: SupabaseClient, e: Einstellung) {
  const jetzt = Date.now();
  const bis = jetzt + e.rules.horizonDays * TAG;
  const k = await kalender(db, e.host, jetzt, bis);
  if (!k) return null;
  const starts = scheduleSlots(anfrage(e, jetzt, k.busy, await gebucht(db, jetzt, bis))).filter((s) => s.status === 'all').map((s) => s.start);
  const tage = new Map<string, string[]>();
  for (const s of starts) {
    const tag = berlinDateKey(Date.parse(s));
    tage.set(tag, [...(tage.get(tag) ?? []), s]);
  }
  return [...tage.entries()].map(([tag, zeiten]) => ({ tag, zeiten }));
}

async function zeiten(db: SupabaseClient) {
  const e = await einstellung(db);
  if (!e) return json({ verbunden: false, dauer: 20, tage: [] });
  const tage = await freieTage(db, e);
  return json({ verbunden: !!tage, dauer: e.dauer, tage: tage ?? [] });
}

// ---------------------------------------------------------------------------

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

async function buchen(db: SupabaseClient, body: any, ip: string | null) {
  // Bot-Falle: Das Feld „website“ ist auf der Seite unsichtbar. Bots bekommen kein Signal.
  if (text(body.website, 200)) return json({ ok: true, termin: null });
  const hh = body.art === 'headhunter';
  const name = text(body.name, 120);
  const firma = hh ? HH_FIRMA : text(body.firma, 160);
  const email = text(body.email, 200).toLowerCase();
  const telefon = hh ? null : text(body.telefon, 40) || null;
  const fach = hh ? text(body.fach, 160) || null : null;
  const stelle = hh ? fach : text(body.stelle, 160) || null;
  const lang = normLang(body.lang) ?? 'de';
  muss(name.length >= 2, 'invalid_request', hh ? 'Bitte deinen Namen eintragen.' : 'Bitte Ihren Namen eintragen.', { feld: 'name' });
  if (hh) muss(fach, 'invalid_request', 'Bitte dein Fachgebiet eintragen.', { feld: 'fach' });
  else muss(firma.length >= 1, 'invalid_request', 'Bitte Ihre Firma eintragen.', { feld: 'firma' });
  muss(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'invalid_request', 'Bitte eine gültige E-Mail eintragen.', { feld: 'email' });
  const startMs = Date.parse(String(body.start ?? ''));
  muss(Number.isFinite(startMs), 'invalid_request', 'Bitte eine Zeit wählen.', { feld: 'start' });

  const grenze = await checkLimits(db, LIMITS.demoBuchen(ip, email));
  muss(grenze.allowed, 'rate_limited', 'Sie haben heute schon mehrere Demos gebucht. Schreiben Sie uns gern direkt.');

  const e = await einstellung(db);
  muss(e, 'not_allowed', 'Die Demo-Buchung ist gerade nicht möglich.');
  const startIso = new Date(startMs).toISOString();
  const endMs = startMs + e.dauer * 60000;
  const k = await kalender(db, e.host, startMs - TAG, endMs + TAG);
  muss(k, 'conflict', 'Die Buchung ist gerade nicht erreichbar. Versuchen Sie es gleich noch einmal.');
  const vergeben = async () => { throw new Fehler('conflict', 'Diese Zeit wurde eben vergeben.', { tage: (await freieTage(db, e)) ?? [] }); };
  if (!isSlotStillFree(anfrage(e, Date.now(), k.busy, await gebucht(db, startMs - TAG, endMs + TAG)), startIso)) await vergeben();

  const eintragen = () => db.from('demo_bookings').insert({
    starts_at: startIso, ends_at: new Date(endMs).toISOString(), name, company: firma, email, phone: telefon, job_title: stelle, lang, host_user_id: e.host,
  }).select('id').single();
  let { data: row, error } = await eintragen();
  if (error?.code === '23505') {
    // Zur selben Zeit steht noch eine alte Buchung, deren Termin im Kalender gelöscht wurde (der Kalender sagt oben
    // „frei“): Sie gilt als abgesagt, dann neu eintragen.
    const { data: alt } = await db.from('demo_bookings').update({ status: 'cancelled' })
      .eq('starts_at', startIso).eq('status', 'booked').not('calendar_event_id', 'is', null)
      .lt('created_at', new Date(Date.now() - ANLAUF).toISOString()).select('id');
    if (alt?.length) ({ data: row, error } = await eintragen());
  }
  if (error?.code === '23505') await vergeben();
  muss(!error && row, 'internal_error', 'Die Demo konnte nicht gebucht werden.');

  // Termin nur im Kalender des Gastgebers (ohne Teilnehmer): Die Firma bekommt unten eine eigene Bestätigung von
  // Matchunt mit Kalenderdatei, sonst käme zusätzlich die nackte Outlook-Einladung (30.11.2026, Marko: Fassung A).
  const { data: prof } = await db.from('profiles').select('full_name, email').eq('user_id', e.host).maybeSingle();
  const gastgeber = String(prof?.full_name ?? '').trim() || 'Matchunt';
  const adminUrl = `${getPublicAppUrl()}/admin/demo-termine`;
  const daten: DemoDaten = {
    name, firma, email, telefon, stelle, startIso, dauer: e.dauer, joinUrl: null, gastgeber,
    art: hh ? 'headhunter' : 'kunde', fach, kalenderUrl: await kalenderLink(row.id), antwortAn: ANTWORT(),
  };
  let ev: { eventId: string; joinUrl: string | null };
  try {
    ev = await calCreate(k.cal, {
      // Beginnt immer mit „Matchunt-Demo“: daran erkennt der Abgleich unten die Termine im Kalender.
      subject: hh ? `Matchunt-Demo · Headhunter · ${name}` : `Matchunt-Demo · ${firma} · ${name}`,
      bodyHtml: demoTerminHtml(daten, adminUrl),
      startMs, endMs, attendees: [], key: `demo-${row.id}`, withMeeting: true,
    });
  } catch (err) {
    console.error('demo-termin kalender', k.cal.provider, err instanceof Error ? err.message : err);
    await db.from('demo_bookings').update({ status: 'cancelled' }).eq('id', row.id);
    throw new Fehler('upstream_error', 'Der Termin konnte gerade nicht angelegt werden. Versuchen Sie es gleich noch einmal.');
  }
  await db.from('demo_bookings').update({ calendar_provider: k.cal.provider, calendar_event_id: ev.eventId, join_url: ev.joinUrl }).eq('id', row.id);
  daten.joinUrl = ev.joinUrl;

  // Bestätigung an die Firma (Sie) bzw. den Headhunter (Du), mit Kalenderdatei als gewöhnlichem Anhang (keine
  // Besprechungsanfrage, siehe demoIcsDatei) und „Zum Kalender hinzufügen“ über den signierten Link (Variante A)
  const an = demoKunde(daten, lang);
  await sendInterviewMail({
    fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: email, replyTo: ANTWORT(),
    subject: an.subject, html: an.html, text: an.text,
    attachments: [{ filename: 'matchunt-demo.ics', contentBase64: base64Utf8(demoIcsDatei(daten, lang, `demo-${row.id}@matchunt.ai`)), contentType: 'application/ics' }],
  }).then((r) => { if (!r.sent) console.error('demo-termin mail firma', r.error); }, (err) => console.error('demo-termin mail firma', err));

  // Benachrichtigung an den Gastgeber: Mail und Glocke
  const hostEmail = k.cal.accountEmail ?? (prof?.email ? String(prof.email) : null);
  if (hostEmail) {
    const anIhn = demoGastgeber(daten, adminUrl);
    await sendInterviewMail({ fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: hostEmail, replyTo: email, subject: anIhn.subject, html: anIhn.html, text: anIhn.text })
      .then((r) => { if (!r.sent) console.error('demo-termin mail gastgeber', r.error); }, (err) => console.error('demo-termin mail gastgeber', err));
  }
  await db.from('notifications').insert({
    user_id: e.host, type: 'demo_booked', title: hh ? `Neues Gespräch: Headhunter ${name}` : `Neue Demo: ${firma}`,
    message: hh ? `${fach ?? ''}` : `${name}${stelle ? ` · ${stelle}` : ''}`, related_type: 'demo_booking', related_id: row.id,
  }).then(() => undefined, () => undefined);

  return json({ ok: true, termin: { start: startIso, ende: new Date(endMs).toISOString(), join_url: ev.joinUrl, kalender: k.cal.provider } });
}

// ---------------------------------------------------------------------------
// Admin: absagen und mit dem Kalender abgleichen
// ---------------------------------------------------------------------------

async function nurAdmin(db: SupabaseClient, req: Request) {
  const a = await requireAdmin(req, db);
  muss(a.ok, 'not_allowed', a.message ?? 'Keine Berechtigung.');
}

/** Website-Adresse mit der Demo-Sektion in der Sprache der Firma. */
function buchenUrl(lang: string | null | undefined): string {
  const slug = lang === 'en' ? 'en' : lang === 'sv' ? 'sv' : lang === 'nb' ? 'no' : 'de';
  return `${getPublicAppUrl()}/w/${slug}#demo`;
}

const nichtMehrDa = (err: unknown) => [404, 410].includes(Number((err as { status?: number })?.status));

async function absagen(db: SupabaseClient, req: Request, body: any) {
  await nurAdmin(db, req);
  const id = text(body.id, 60);
  muss(id, 'invalid_request', 'Welche Demo?');
  const { data: b } = await db.from('demo_bookings')
    .select('id, starts_at, ends_at, status, name, company, email, phone, job_title, lang, host_user_id, calendar_provider, calendar_event_id, join_url')
    .eq('id', id).maybeSingle();
  muss(b, 'not_found', 'Diese Demo gibt es nicht.');
  if (b.status !== 'booked') return json({ ok: true, kalender: true, mail: false });
  await db.from('demo_bookings').update({ status: 'cancelled' }).eq('id', id).eq('status', 'booked');

  // Termin aus dem Kalender des Gastgebers entfernen (ohne Teilnehmer, darum löschen statt absagen)
  let kalender = true;
  if (b.calendar_event_id && b.host_user_id) {
    const cal = await userCalendar(db, hubConfig(), b.host_user_id, (b.calendar_provider as CalProvider | null) ?? undefined);
    if (!cal) kalender = false;
    else {
      try {
        await calDelete(cal, b.calendar_event_id);
      } catch (err) {
        if (!nichtMehrDa(err)) {
          kalender = false;
          console.error('demo-termin absagen kalender', err instanceof Error ? err.message : err);
        }
      }
    }
  }

  let mail = false;
  if (body.benachrichtigen === true) {
    const nachricht = typeof body.nachricht === 'string' ? body.nachricht.trim().slice(0, 1000) : '';
    const { data: prof } = await db.from('profiles').select('full_name').eq('user_id', b.host_user_id).maybeSingle();
    const daten: DemoDaten = {
      name: b.name, firma: b.company, email: b.email, telefon: b.phone, stelle: b.job_title, startIso: b.starts_at,
      dauer: Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000), joinUrl: b.join_url,
      gastgeber: String(prof?.full_name ?? '').trim() || 'Matchunt',
      art: b.company === HH_FIRMA ? 'headhunter' : 'kunde', fach: b.company === HH_FIRMA ? b.job_title : null,
    };
    const lang = normLang(b.lang) ?? 'de';
    const an = demoAbsage(daten, lang, nachricht || null, daten.art === 'headhunter' ? `${getPublicAppUrl()}/headhunter` : buchenUrl(lang));
    const r = await sendInterviewMail({ fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: b.email, replyTo: ANTWORT(), subject: an.subject, html: an.html, text: an.text })
      .catch((err) => ({ sent: false, error: err instanceof Error ? err.message : String(err) }));
    mail = !!r.sent;
    if (!r.sent) console.error('demo-termin mail absage', r.error);
  }
  return json({ ok: true, kalender, mail });
}

/** Kommende Demos, deren Termin im Kalender nicht mehr steht (dort gelöscht), als abgesagt markieren. */
async function abgleich(db: SupabaseClient, req: Request) {
  await nurAdmin(db, req);
  const jetzt = Date.now();
  const { data } = await db.from('demo_bookings').select('id, starts_at, ends_at, host_user_id, calendar_provider, calendar_event_id')
    .eq('status', 'booked').gte('ends_at', new Date(jetzt).toISOString()).not('calendar_event_id', 'is', null)
    .lt('created_at', new Date(jetzt - ANLAUF).toISOString()).order('starts_at').limit(100);
  const liste = (data ?? []) as Array<{ id: string; starts_at: string; ends_at: string; host_user_id: string | null; calendar_provider: string | null; calendar_event_id: string }>;
  let entfernt = 0;
  const jeGastgeber = new Map<string, typeof liste>();
  for (const b of liste) if (b.host_user_id) jeGastgeber.set(b.host_user_id, [...(jeGastgeber.get(b.host_user_id) ?? []), b]);
  for (const [host, buchungen] of jeGastgeber) {
    const cal = await userCalendar(db, hubConfig(), host);
    if (!cal) continue;
    const eigene = buchungen.filter((b) => !b.calendar_provider || b.calendar_provider === cal.provider);
    if (!eigene.length) continue;
    const von = Math.min(...eigene.map((b) => Date.parse(b.starts_at)));
    const bis = Math.max(...eigene.map((b) => Date.parse(b.ends_at)));
    // Nur wenn der Kalender sicher gelesen wurde; bei Fehlern bleibt alles, wie es ist.
    const termine = await calEvents(cal, von - 60000, bis + 60000).catch((err) => {
      console.error('demo-termin abgleich', err instanceof Error ? err.message : err);
      return null;
    });
    if (!termine) continue;
    // Noch da: gleiche Kennung, oder zur selben Zeit ein Termin „Matchunt-Demo …“ (falls der Kalender die Kennung
    // geändert hat). Nur was beides nicht hat, gilt als im Kalender gelöscht.
    const ids = new Set(termine.map((t) => t.id));
    const demoZeiten = termine.filter((t) => t.subject.startsWith('Matchunt-Demo')).map((t) => t.startMs);
    const steht = (b: { starts_at: string; calendar_event_id: string }) =>
      ids.has(b.calendar_event_id) || demoZeiten.some((ms) => Math.abs(ms - Date.parse(b.starts_at)) < 60000);
    const weg = eigene.filter((b) => !steht(b)).map((b) => b.id);
    if (!weg.length) continue;
    await db.from('demo_bookings').update({ status: 'cancelled' }).in('id', weg).eq('status', 'booked');
    entfernt += weg.length;
  }
  return json({ ok: true, entfernt });
}

/** „Zum Kalender hinzufügen“: liefert die Kalenderdatei einer gebuchten Demo (Link aus der Bestätigung, signiert). */
async function kalenderDatei(db: SupabaseClient, url: URL): Promise<Response> {
  const nicht = () => new Response('Diesen Termin gibt es nicht (mehr).', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const id = (url.searchParams.get('ics') ?? '').slice(0, 60);
  const s = url.searchParams.get('s') ?? '';
  if (!id || !s || !LINK_SCHLUESSEL() || !gleich(s, await signatur(id))) return nicht();
  const { data: b } = await db.from('demo_bookings')
    .select('id, starts_at, ends_at, status, name, company, email, phone, job_title, lang, host_user_id, join_url')
    .eq('id', id).maybeSingle();
  if (!b || b.status !== 'booked') return nicht();
  const { data: prof } = await db.from('profiles').select('full_name').eq('user_id', b.host_user_id).maybeSingle();
  const hh = b.company === HH_FIRMA;
  const daten: DemoDaten = {
    name: b.name, firma: b.company, email: b.email, telefon: b.phone, stelle: b.job_title, startIso: b.starts_at,
    dauer: Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000), joinUrl: b.join_url,
    gastgeber: String(prof?.full_name ?? '').trim() || 'Matchunt', art: hh ? 'headhunter' : 'kunde', fach: hh ? b.job_title : null,
  };
  const ics = demoIcsDatei(daten, normLang(b.lang) ?? 'de', `demo-${b.id}@matchunt.ai`);
  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${hh ? 'matchunt-gespraech' : 'matchunt-demo'}.ics"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  // Link aus der Bestätigung: Kalenderdatei (GET, ohne Anmeldung, nur mit gültiger Signatur)
  if (req.method === 'GET' && new URL(req.url).searchParams.has('ics')) {
    const db = serviceClient();
    const grenze = await checkLimits(db, LIMITS.demoSeite(clientIp(req)));
    if (!grenze.allowed) return new Response('Zu viele Anfragen.', { status: 429 });
    return await kalenderDatei(db, new URL(req.url)).catch((err) => {
      console.error('demo-termin ics', err instanceof Error ? err.message : err);
      return new Response('Das hat gerade nicht geklappt.', { status: 500 });
    });
  }
  if (req.method !== 'POST') return fail('invalid_request', 'Nur POST.');
  const db = serviceClient();
  const ip = clientIp(req);
  try {
    const body = await req.json().catch(() => ({}));
    const grenze = await checkLimits(db, LIMITS.demoSeite(ip));
    if (!grenze.allowed) return fail('rate_limited', 'Zu viele Anfragen. Versuchen Sie es in ein paar Minuten wieder.');
    switch (String(body?.action ?? '')) {
      case 'zeiten': return await zeiten(db);
      case 'buchen': return await buchen(db, body, ip);
      case 'absagen': return await absagen(db, req, body);
      case 'abgleich': return await abgleich(db, req);
      default: return fail('invalid_request', 'Unbekannte Aktion.');
    }
  } catch (e) {
    if (e instanceof Fehler) return fail(e.grund, e.message, e.extra);
    console.error('demo-termin', e instanceof Error ? e.message : e);
    return fail('internal_error', 'Das hat gerade nicht geklappt. Versuchen Sie es gleich noch einmal.');
  }
});
