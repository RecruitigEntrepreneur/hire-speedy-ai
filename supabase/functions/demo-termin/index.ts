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
 *
 * Öffentlich (verify_jwt = false). Alles läuft mit Service-Role; geprüft wird hier:
 * Buchung an, Kalender lesbar, Zeit noch frei, Ratenbegrenzung, Bot-Falle.
 */
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { clientIp, fail, json, preflight, type FailureReason } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { checkLimits, LIMITS } from '../_shared/intake-limits.ts';
import { calBusy, calCreate, hubConfig, userCalendar, type UserCalendar } from '../_shared/calendar-hub.ts';
import {
  isSlotStillFree, normalizeRules, scheduleSlots, type Interval, type InterviewHoursRules, type SlotQuery,
} from '../_shared/interview-availability.ts';
import { DEMO_STANDARD } from '../_shared/demo-termin.ts';
import { berlinDateKey } from '../_shared/interview-time.ts';
import { buildIcs } from '../_shared/interview-ics.ts';
import { sendInterviewMail } from '../_shared/interview-mailer.ts';
import { getPublicAppUrl } from '../_shared/app-url.ts';
import { normLang } from '../_shared/i18n.ts';
import { demoGastgeber, demoIcsTexte, demoKunde, demoTerminHtml, type DemoDaten } from '../_shared/demo-mails.ts';

/** Startzeiten im Halbstundentakt, damit die Auswahl auf der Website übersichtlich bleibt. */
const SCHRITT = 30;
const TAG = 86400000;
const FROM_EMAIL = () => Deno.env.get('INTERVIEW_FROM_EMAIL') ?? 'termine@matchunt.ai';
/** Antworten auf die Bestätigung (verschieben, absagen, Fragen) landen hier. */
const ANTWORT = () => Deno.env.get('DEMO_REPLY_TO') ?? 'kontakt@matchunt.ai';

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

async function gebucht(db: SupabaseClient, fromMs: number, toMs: number): Promise<Interval[]> {
  const { data } = await db.from('demo_bookings').select('starts_at, ends_at').eq('status', 'booked')
    .gte('ends_at', new Date(fromMs).toISOString()).lte('starts_at', new Date(toMs).toISOString());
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
  const name = text(body.name, 120);
  const firma = text(body.firma, 160);
  const email = text(body.email, 200).toLowerCase();
  const telefon = text(body.telefon, 40) || null;
  const stelle = text(body.stelle, 160) || null;
  const lang = normLang(body.lang) ?? 'de';
  muss(name.length >= 2, 'invalid_request', 'Bitte Ihren Namen eintragen.', { feld: 'name' });
  muss(firma.length >= 1, 'invalid_request', 'Bitte Ihre Firma eintragen.', { feld: 'firma' });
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

  const { data: row, error } = await db.from('demo_bookings').insert({
    starts_at: startIso, ends_at: new Date(endMs).toISOString(), name, company: firma, email, phone: telefon, job_title: stelle, lang, host_user_id: e.host,
  }).select('id').single();
  if (error?.code === '23505') await vergeben();
  muss(!error && row, 'internal_error', 'Die Demo konnte nicht gebucht werden.');

  // Termin nur im Kalender des Gastgebers (ohne Teilnehmer): Die Firma bekommt unten eine eigene Bestätigung von
  // Matchunt mit Kalenderdatei, sonst käme zusätzlich die nackte Outlook-Einladung (30.11.2026, Marko: Fassung A).
  const { data: prof } = await db.from('profiles').select('full_name, email').eq('user_id', e.host).maybeSingle();
  const gastgeber = String(prof?.full_name ?? '').trim() || 'Matchunt';
  const adminUrl = `${getPublicAppUrl()}/admin/demo-termine`;
  const daten: DemoDaten = { name, firma, email, telefon, stelle, startIso, dauer: e.dauer, joinUrl: null, gastgeber };
  let ev: { eventId: string; joinUrl: string | null };
  try {
    ev = await calCreate(k.cal, {
      subject: `Matchunt-Demo · ${firma} · ${name}`,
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

  // Bestätigung an die Firma, mit Kalenderdatei
  const an = demoKunde(daten, lang);
  const ics = demoIcsTexte(daten, lang);
  await sendInterviewMail({
    fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: email, replyTo: ANTWORT(),
    subject: an.subject, html: an.html, text: an.text,
    ics: { method: 'REQUEST', content: buildIcs({
      method: 'REQUEST', uid: `demo-${row.id}@matchunt.ai`, sequence: 0, startIso, durationMinutes: e.dauer, lang,
      summary: ics.summary, description: ics.description, location: 'Microsoft Teams', url: ev.joinUrl ?? undefined,
      organizerEmail: FROM_EMAIL(), organizerName: `${gastgeber} · Matchunt`, attendeeEmail: email, attendeeName: name,
    }) },
  }).then((r) => { if (!r.sent) console.error('demo-termin mail firma', r.error); }, (err) => console.error('demo-termin mail firma', err));

  // Benachrichtigung an den Gastgeber: Mail und Glocke
  const hostEmail = k.cal.accountEmail ?? (prof?.email ? String(prof.email) : null);
  if (hostEmail) {
    const anIhn = demoGastgeber(daten, adminUrl);
    await sendInterviewMail({ fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: hostEmail, replyTo: email, subject: anIhn.subject, html: anIhn.html, text: anIhn.text })
      .then((r) => { if (!r.sent) console.error('demo-termin mail gastgeber', r.error); }, (err) => console.error('demo-termin mail gastgeber', err));
  }
  await db.from('notifications').insert({
    user_id: e.host, type: 'demo_booked', title: `Neue Demo: ${firma}`,
    message: `${name}${stelle ? ` · ${stelle}` : ''}`, related_type: 'demo_booking', related_id: row.id,
  }).then(() => undefined, () => undefined);

  return json({ ok: true, termin: { start: startIso, ende: new Date(endMs).toISOString(), join_url: ev.joinUrl, kalender: k.cal.provider } });
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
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
      default: return fail('invalid_request', 'Unbekannte Aktion.');
    }
  } catch (e) {
    if (e instanceof Fehler) return fail(e.grund, e.message, e.extra);
    console.error('demo-termin', e instanceof Error ? e.message : e);
    return fail('internal_error', 'Das hat gerade nicht geklappt. Versuchen Sie es gleich noch einmal.');
  }
});
