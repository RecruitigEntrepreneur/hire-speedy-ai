// deno-lint-ignore-file no-explicit-any
/**
 * termin-seite – öffentliche Terminseite des Headhunters (21.10.2026).
 *
 * Kandidaten (ohne Konto) sehen auf matchunt.ai/t/<slug>/<stelle> die Stelle
 * anonym und nur Zeiten, die im verbundenen Outlook des Headhunters frei sind;
 * sie buchen ein Erstgespräch, optional mit Lebenslauf, und können über den
 * Link aus der Mail verschieben oder absagen.
 *
 * Aktionen (body.action):
 *   seite       { slug, stelle? }                 → Headhunter, Steckbrief, freie Zeiten
 *   lebenslauf  { slug, datei?, text?, name, typ } → liest Kontakt aus, merkt die Datei vor
 *   buchen      { slug, stelle?, start, mode, first_name, last_name, email, phone?, linkedin_url?, note?, consent, upload_id?, website }
 *   einladung   { token }                         → persönliche Einladung: Anrede, Gesprächsart, freie Zeiten
 *   buchen      { einladung, start, mode, consent, email?, phone? } → Termin direkt beim Kandidaten aus der Akte
 *   termin      { token }                         → gebuchter Termin + andere freie Zeiten
 *   verschieben { token, start }
 *   absagen     { token, grund? }
 *
 * Lebenslauf anfragen (05.11.2026):
 *   lebenslauf  { einladung | anfrage, datei, name, typ } → merkt die Datei vor, wie mit slug
 *   anfrage     { token }                                  → Seite /t/lebenslauf/<token>: Anrede, Stand
 *   lebenslauf_senden { einladung | anfrage, upload_id?, linkedin_url?, consent } → nachreichen ohne Buchung
 *
 * Öffentlich (verify_jwt = false). Alles läuft mit Service-Role; geprüft wird
 * hier: aktive Terminseite, laufende Suche, Ratenbegrenzung, Bot-Falle, freie Zeit.
 */
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { clientIp, fail, json, preflight } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { checkLimits, LIMITS } from '../_shared/intake-limits.ts';
import { generateToken, hashToken } from '../_shared/tokens.ts';
import { getPublicAppUrl } from '../_shared/app-url.ts';
import { createMatchuntMeeting } from '../_shared/msgraph-calendar.ts';
import {
  calBusy, calCreate, calDelete, hubConfig, TOOL_NAME, toolOfCalendar, userCalendar, zoomCreateMeeting, zoomDeleteMeeting, zoomToken,
  type CalProvider, type UserCalendar, type VideoTool,
} from '../_shared/calendar-hub.ts';
import type { Interval } from '../_shared/interview-availability.ts';
import { buildIcs } from '../_shared/interview-ics.ts';
import { sendInterviewMail } from '../_shared/interview-mailer.ts';
import {
  einstellungenAus, freieZeiten, initialen, nachTagen, passtZurStelle, pruefeBuchung, steckbrief, terminText, zeitNochFrei,
  type Gespraechsart, type TerminEinstellungen,
} from '../_shared/termin-seite.ts';
import { headhunterAbgesagt, headhunterNeu, kandidatAbgesagt, kandidatBestaetigt } from '../_shared/termin-mails.ts';
import { pdfToText, PdfTextError } from '../_shared/pdf-text.ts';
import { buildCvSystemPrompt, buildCvUserPrompt, CV_TOOL, prepareCvText, splitContactHeader, validateCv } from '../_shared/cv-extraction.ts';
import { aiChat } from '../_shared/ai.ts';
import { normLang, tr, type Lang } from '../_shared/i18n.ts';
import { candidateLanguage, recruiterLanguage } from '../_shared/recipient-language.ts';
import { viaMatchunt, withLang } from '../_shared/mail-i18n.ts';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
const imHintergrund = (p: Promise<unknown>) => {
  const sicher = p.catch((e) => console.error('termin-seite hintergrund', e instanceof Error ? e.message : e));
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(sicher);
};

const FROM_EMAIL = () => Deno.env.get('INTERVIEW_FROM_EMAIL') ?? 'termine@matchunt.ai';
const MAX_DATEI = 10 * 1024 * 1024;

class Fehler extends Error {
  constructor(public grund: Parameters<typeof fail>[0], meldung: string, public extra?: Record<string, unknown>) { super(meldung); }
}
function muss(bedingung: unknown, grund: Parameters<typeof fail>[0], meldung: string): asserts bedingung {
  if (!bedingung) throw new Fehler(grund, meldung);
}

interface Seite {
  recruiter_id: string; slug: string; active: boolean; e: TerminEinstellungen;
  name: string; vorname: string; titel: string | null; linkedin: string | null; email: string | null;
}

async function ladeSeite(db: SupabaseClient, slug: unknown): Promise<Seite> {
  const s = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  muss(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s), 'not_found', 'Diese Terminseite gibt es nicht.');
  const { data: page } = await db.from('recruiter_booking_pages').select('*').eq('slug', s).maybeSingle();
  muss(page, 'not_found', 'Diese Terminseite gibt es nicht.');
  const { data: prof } = await db.from('profiles').select('full_name, role_title, linkedin_url, email').eq('user_id', page.recruiter_id).maybeSingle();
  const name = (prof?.full_name ?? '').trim() || 'Dein Headhunter';
  return {
    recruiter_id: page.recruiter_id, slug: page.slug, active: !!page.active, e: einstellungenAus(page),
    name, vorname: name.split(/\s+/)[0], titel: prof?.role_title && prof.role_title !== 'Talent Acquisition Manager' ? prof.role_title : null,
    linkedin: prof?.linkedin_url ? `https://www.${String(prof.linkedin_url).replace(/^https?:\/\//, '').replace(/^www\./, '')}` : null,
    email: prof?.email ?? null,
  };
}

interface Stelle { job: Record<string, any>; offen: boolean; teil: string }

/** Die Stelle zum Link-Teil, nur unter den Stellen, die der Headhunter sucht oder gesucht hat. */
async function ladeStelle(db: SupabaseClient, seite: Seite, teil: unknown): Promise<Stelle | null> {
  const t = typeof teil === 'string' ? teil.trim().toLowerCase() : '';
  if (!t) return null;
  const { data: akt } = await db.from('recruiter_job_activations').select('job_id, status').eq('recruiter_id', seite.recruiter_id).in('status', ['active', 'paused']);
  const kandidaten = (akt ?? []).filter((a: any) => passtZurStelle(a.job_id, t));
  if (!kandidaten.length) return null;
  const { data: jobs } = await db.from('jobs').select('*').in('id', kandidaten.map((a: any) => a.job_id));
  // Eindeutig über den ganzen Link-Teil (Titel + ID-Anfang); sonst der erste Treffer.
  const job = (jobs ?? []).find((j: any) => jobTeil(j) === t) ?? (jobs ?? [])[0];
  if (!job) return null;
  const treffer = kandidaten.find((a: any) => a.job_id === job.id)!;
  const pausiert = !!job.paused_at && (!job.pause_until || Date.parse(job.pause_until) > Date.now());
  return { job, teil: t, offen: treffer.status === 'active' && job.status === 'published' && !pausiert };
}

async function gehaltZeigen(db: SupabaseClient, recruiterId: string, jobId: string): Promise<boolean> {
  const { data } = await db.from('job_linkedin_posts').select('show_salary').eq('recruiter_id', recruiterId).eq('job_id', jobId)
    .in('status', ['posted', 'manual']).order('posted_at', { ascending: false }).limit(1);
  return data?.[0]?.show_salary ?? true;
}

interface KalenderStand { cal: UserCalendar | null; busy: Interval[]; test?: boolean }

/**
 * Kalender des Headhunters (Outlook oder Google): Zugang und belegte Zeiten.
 * Ohne Kalender (26.11.2026, Marko: „Variante B“): keine belegten Zeiten, die Seite zeigt
 * seine Buchungszeiten minus gebuchte Matchunt-Gespräche; Doppelbelegung ist möglich,
 * darauf weist die Einstellung beim Freischalten hin.
 * null = Kalender verbunden, aber gerade nicht lesbar.
 */
async function kalender(db: SupabaseClient, recruiterId: string, fromMs: number, toMs: number, prefer?: CalProvider | null): Promise<KalenderStand | null> {
  // Nur für lokale Tests (TERMIN_TEST_KALENDER=1): morgen 10–11 Uhr belegt, kein echter Kalender. In Lovable nie setzen.
  if (Deno.env.get('TERMIN_TEST_KALENDER') === '1') {
    const morgen = new Date(Date.now() + 86400000);
    const zehn = Date.parse(`${morgen.toISOString().slice(0, 10)}T08:00:00Z`);
    return { cal: null, busy: [{ start: zehn, end: zehn + 3600000 }], test: true };
  }
  const cal = await userCalendar(db, hubConfig(), recruiterId, prefer);
  // Kein (oder abgelaufener) Kalender: nur die eigenen Buchungszeiten
  if (!cal?.accountEmail) return { cal: null, busy: [] };
  const adresse = cal.accountEmail;
  const busy = await calBusy(cal, [adresse], fromMs, toMs).then((r) => r[adresse] ?? null).catch(() => null);
  return busy ? { cal, busy } : null;
}

async function gebuchteZeiten(db: SupabaseClient, recruiterId: string, fromMs: number, toMs: number, ohne?: string): Promise<Interval[]> {
  const { data } = await db.from('recruiter_bookings').select('id, starts_at, ends_at').eq('recruiter_id', recruiterId).eq('status', 'booked')
    .gte('ends_at', new Date(fromMs).toISOString()).lte('starts_at', new Date(toMs).toISOString());
  return (data ?? []).filter((b: any) => b.id !== ohne).map((b: any) => ({ start: Date.parse(b.starts_at), end: Date.parse(b.ends_at) }));
}

async function zeitenFuer(db: SupabaseClient, seite: Seite, ohne?: string): Promise<{ verbunden: boolean; ohneKalender?: boolean; tage: { tag: string; zeiten: string[] }[] }> {
  const jetzt = Date.now();
  const bis = jetzt + seite.e.rules.horizonDays * 86400000;
  const k = await kalender(db, seite.recruiter_id, jetzt, bis);
  if (!k) return { verbunden: false, tage: [] };
  const gebucht = await gebuchteZeiten(db, seite.recruiter_id, jetzt, bis, ohne);
  // ohneKalender: Der Kandidat liest dann nicht „belegte Zeiten aus dem Kalender sind ausgeblendet“
  return { verbunden: true, ohneKalender: !k.cal && !k.test, tage: nachTagen(freieZeiten(seite.e, jetzt, k.busy, gebucht)) };
}

const headhunterOeffentlich = (s: Seite) => ({ name: s.name, initialen: initialen(s.name), titel: s.titel, linkedin: s.linkedin });

// ---------------------------------------------------------------------------

async function seiteZeigen(db: SupabaseClient, body: any) {
  const seite = await ladeSeite(db, body.slug);
  const stelle = await ladeStelle(db, seite, body.stelle);
  const sb = stelle ? steckbrief(stelle.job, await gehaltZeigen(db, seite.recruiter_id, stelle.job.id), normLang(body.lang)) : null;
  const buchbar = seite.active && (!body.stelle || stelle?.offen === true);
  const z = buchbar ? await zeitenFuer(db, seite) : { verbunden: true, tage: [] };
  return json({
    headhunter: headhunterOeffentlich(seite),
    stelle: sb,
    stelle_gefunden: !body.stelle || !!stelle,
    offen: buchbar,
    pausiert: !seite.active,
    kalender: z.verbunden,
    ohne_kalender: !!z.ohneKalender,
    dauer: seite.e.dauer,
    arten: seite.e.arten,
    werkzeug: seite.e.videoTool,
    tage: z.tage,
  });
}

function zerlegeName(voll: string): { first_name: string; last_name: string } {
  const teile = voll.trim().split(/\s+/).filter(Boolean);
  if (teile.length < 2) return { first_name: teile[0] ?? '', last_name: '' };
  return { first_name: teile.slice(0, -1).join(' '), last_name: teile[teile.length - 1] };
}

// ---------------------------------------------------------------------------
// Persönliche Einladung (01.11.2026): der Headhunter wählt, was er anbietet
// ---------------------------------------------------------------------------

async function ladeEinladung(db: SupabaseClient, token: unknown) {
  muss(typeof token === 'string' && token.length >= 20, 'not_found', 'Diese Einladung gibt es nicht.');
  const { data: inv } = await db.from('candidate_invites').select('*').eq('token_hash', await hashToken(token)).maybeSingle();
  muss(inv, 'not_found', 'Diese Einladung gibt es nicht.');
  const { data: page } = await db.from('recruiter_booking_pages').select('slug').eq('recruiter_id', inv.recruiter_id).maybeSingle();
  muss(page, 'not_found', 'Diese Einladung gibt es nicht.');
  const { data: kand } = await db.from('candidates').select('id, full_name, email, phone').eq('id', inv.candidate_id).maybeSingle();
  muss(kand, 'not_found', 'Diese Einladung gibt es nicht.');
  return { inv, kand, seite: await ladeSeite(db, page.slug) };
}

const einladungStand = (inv: any): 'offen' | 'gebucht' | 'abgelaufen' | 'zurueckgezogen' =>
  inv.booked_at ? 'gebucht' : inv.revoked_at ? 'zurueckgezogen' : Date.parse(inv.expires_at) <= Date.now() ? 'abgelaufen' : 'offen';

/** m•••@gmail.com: Wer den Link weitergibt, gibt nicht die Adresse mit weiter. */
const maskiert = (email: string | null) => {
  const [lokal, domain] = String(email ?? '').split('@');
  return lokal && domain ? `${lokal[0]}•••@${domain}` : null;
};

async function einladungZeigen(db: SupabaseClient, body: any) {
  const { inv, kand, seite } = await ladeEinladung(db, body.token);
  const stand = einladungStand(inv);
  if (stand === 'offen') {
    const jetzt = new Date().toISOString();
    await db.from('candidate_invites').update({ opened_at: inv.opened_at ?? jetzt, last_opened_at: jetzt }).eq('id', inv.id);
  }
  const buchbar = stand === 'offen' && seite.active;
  const z = buchbar ? await zeitenFuer(db, seite) : { verbunden: true, tage: [] };
  return json({
    stand, offen: buchbar, pausiert: !seite.active, kalender: z.verbunden, tage: z.tage, dauer: seite.e.dauer, arten: inv.arten, werkzeug: seite.e.videoTool,
    headhunter: headhunterOeffentlich(seite), vorname: zerlegeName(kand.full_name ?? '').first_name,
    email_maskiert: maskiert(kand.email), telefon_bekannt: (String(kand.phone ?? '').match(/\d/g) ?? []).length >= 6,
    lebenslauf: await lebenslaufStand(db, kand.id),
    termin: stand === 'gebucht' && inv.booking_id ? await terminKurz(db, inv.booking_id) : null,
  });
}

// ---------------------------------------------------------------------------
// Lebenslauf anfragen (05.11.2026)
// ---------------------------------------------------------------------------

async function hatLebenslauf(db: SupabaseClient, candidateId: string): Promise<boolean> {
  const { data } = await db.from('candidate_documents').select('id').eq('candidate_id', candidateId).eq('document_type', 'cv').eq('is_current', true).limit(1);
  return !!data?.length;
}

async function offeneAnfrage(db: SupabaseClient, candidateId: string) {
  const { data } = await db.from('cv_requests').select('*').eq('candidate_id', candidateId)
    .is('fulfilled_at', null).is('revoked_at', null).order('created_at', { ascending: false }).limit(1);
  return (data?.[0] ?? null) as any;
}

/** 'angefragt': Der Headhunter bittet darum, und es liegt noch keiner vor. Sonst null, die Seite bleibt kurz. */
async function lebenslaufStand(db: SupabaseClient, candidateId: string): Promise<'angefragt' | null> {
  if (!(await offeneAnfrage(db, candidateId))) return null;
  return (await hatLebenslauf(db, candidateId)) ? null : 'angefragt';
}

async function terminKurz(db: SupabaseClient, bookingId: string) {
  const { data } = await db.from('recruiter_bookings').select('starts_at, mode, status').eq('id', bookingId).maybeSingle();
  return data && data.status === 'booked' ? { start: data.starts_at as string, mode: data.mode as Gespraechsart } : null;
}

async function ladeAnfrage(db: SupabaseClient, token: unknown) {
  muss(typeof token === 'string' && token.length >= 20, 'not_found', 'Diese Anfrage gibt es nicht.');
  const { data: req } = await db.from('cv_requests').select('*').eq('token_hash', await hashToken(token)).maybeSingle();
  muss(req, 'not_found', 'Diese Anfrage gibt es nicht.');
  const { data: kand } = await db.from('candidates').select('id, full_name, linkedin_url').eq('id', req.candidate_id).maybeSingle();
  muss(kand, 'not_found', 'Diese Anfrage gibt es nicht.');
  return { req, kand };
}

const anfrageStand = (req: any): 'offen' | 'erledigt' | 'abgelaufen' | 'zurueckgezogen' =>
  req.fulfilled_at ? 'erledigt' : req.revoked_at ? 'zurueckgezogen' : req.expires_at && Date.parse(req.expires_at) <= Date.now() ? 'abgelaufen' : 'offen';

/** Headhunter für die Anfrage-Seite: geht auch ohne eigene Terminseite. */
async function headhunterVon(db: SupabaseClient, recruiterId: string) {
  const { data: prof } = await db.from('profiles').select('full_name, role_title, linkedin_url').eq('user_id', recruiterId).maybeSingle();
  const name = (prof?.full_name ?? '').trim() || 'Dein Headhunter';
  return {
    name, initialen: initialen(name), titel: prof?.role_title && prof.role_title !== 'Talent Acquisition Manager' ? prof.role_title : null,
    linkedin: prof?.linkedin_url ? `https://www.${String(prof.linkedin_url).replace(/^https?:\/\//, '').replace(/^www\./, '')}` : null,
  };
}

async function anfrageZeigen(db: SupabaseClient, body: any) {
  const { req, kand } = await ladeAnfrage(db, body.token);
  return json({ stand: anfrageStand(req), headhunter: await headhunterVon(db, req.recruiter_id), vorname: zerlegeName(kand.full_name ?? '').first_name });
}

/** Lebenslauf oder LinkedIn ist da: Anfrage erledigt, Meldung an den Headhunter, Akte füllt sich im Hintergrund. */
async function lebenslaufEingegangen(db: SupabaseClient, o: { recruiterId: string; candidateId: string; name: string; upload: { id: string; raw_text: string | null; hints: any } | null; linkedin: string | null; vorbefuellen?: boolean }) {
  const offen = await offeneAnfrage(db, o.candidateId);
  const jetzt = new Date().toISOString();
  if (offen) {
    await db.from('cv_requests').update(o.upload ? { fulfilled_at: jetzt, upload_id: o.upload.id } : { linkedin_at: jetzt }).eq('id', offen.id);
  }
  if (!o.upload && !o.linkedin) return;
  await db.from('notifications').insert({
    user_id: o.recruiterId, type: 'cv_received',
    title: o.upload ? `${o.name} hat den Lebenslauf hochgeladen` : `${o.name} hat das LinkedIn-Profil angegeben`,
    message: !o.upload ? 'Für das Einreichen fehlt noch der Lebenslauf.'
      : o.upload.raw_text ? 'Ausgelesen, Werdegang und leere Felder werden in der Akte ergänzt.'
      : 'Die Datei liegt in der Akte. Auslesen hat nicht geklappt, die Angaben ergänzt du selbst.',
    related_type: 'candidate', related_id: o.candidateId,
  });
  if (o.vorbefuellen !== false && o.upload?.raw_text) imHintergrund(akteVorbefuellen(db, o.candidateId, o.upload.raw_text, o.upload.hints));
}

const linkedinPruefen = (wert: unknown): string | null => {
  let l = typeof wert === 'string' ? wert.trim().slice(0, 300) : '';
  if (!l) return null;
  l = l.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  muss(/^([a-z]{2}\.)?linkedin\.com\/in\/[^\s/]+/i.test(l), 'invalid_request', 'Bitte gib dein LinkedIn-Profil als linkedin.com/in/… an.');
  return `https://www.${l.replace(/^[a-z]{2}\./i, '')}`;
};

/** Nachreichen ohne Buchung: über den Einladungslink (Termin steht schon) oder den Anfrage-Link. */
async function lebenslaufSenden(db: SupabaseClient, body: any) {
  muss(body.consent === true, 'invalid_request', 'Bitte bestätige das Einverständnis.');
  let recruiterId: string; let candidateId: string; let name: string; let bookingId: string | null = null; let linkedinAlt: string | null = null;
  if (body.einladung) {
    const { inv, kand } = await ladeEinladung(db, body.einladung);
    muss(['offen', 'gebucht'].includes(einladungStand(inv)), 'not_allowed', 'Diese Einladung gilt nicht mehr.');
    recruiterId = inv.recruiter_id; candidateId = kand.id; name = kand.full_name ?? 'Der Kandidat'; bookingId = inv.booking_id ?? null;
    const { data: c } = await db.from('candidates').select('linkedin_url').eq('id', kand.id).maybeSingle();
    linkedinAlt = c?.linkedin_url ?? null;
  } else {
    const { req, kand } = await ladeAnfrage(db, body.anfrage);
    muss(anfrageStand(req) === 'offen', 'not_allowed', 'Diese Anfrage gilt nicht mehr.');
    recruiterId = req.recruiter_id; candidateId = kand.id; name = kand.full_name ?? 'Der Kandidat'; linkedinAlt = kand.linkedin_url ?? null;
  }
  const linkedin = linkedinPruefen(body.linkedin_url);
  const uploadId = typeof body.upload_id === 'string' ? body.upload_id : null;
  muss(uploadId || linkedin, 'invalid_request', 'Bitte lade deinen Lebenslauf hoch oder gib dein LinkedIn-Profil an.');
  const up = uploadId ? await lebenslaufAnhaengen(db, recruiterId, candidateId, uploadId, bookingId) : null;
  muss(!uploadId || up, 'invalid_request', 'Der Lebenslauf konnte nicht übernommen werden. Bitte lade ihn noch einmal hoch.');
  if (linkedin && !linkedinAlt) await db.from('candidates').update({ linkedin_url: linkedin }).eq('id', candidateId);
  await lebenslaufEingegangen(db, { recruiterId, candidateId, name, upload: up ? { id: uploadId!, raw_text: up.raw_text, hints: up.hints } : null, linkedin });
  await db.from('consents').insert({
    subject_id: candidateId, subject_type: 'candidate', consent_type: 'candidate_data_processing', granted: true,
    granted_at: new Date().toISOString(), scope: candidateId, version: 'lebenslauf-2026-11',
  }).then(() => undefined, () => undefined);
  return json({ ok: true, lebenslauf: !!up, linkedin: !!linkedin });
}

/** Für wen wird hochgeladen: Terminseite (slug), persönliche Einladung oder Lebenslauf-Anfrage. */
async function uploadRecruiter(db: SupabaseClient, body: any): Promise<string> {
  if (body.einladung) {
    const { inv } = await ladeEinladung(db, body.einladung);
    const stand = einladungStand(inv);
    muss(stand === 'offen' || stand === 'gebucht', 'not_allowed', 'Diese Einladung gilt nicht mehr.');
    return inv.recruiter_id;
  }
  if (body.anfrage) {
    const { req } = await ladeAnfrage(db, body.anfrage);
    muss(anfrageStand(req) === 'offen', 'not_allowed', 'Diese Anfrage gilt nicht mehr.');
    return req.recruiter_id;
  }
  const seite = await ladeSeite(db, body.slug);
  muss(seite.active, 'not_allowed', 'Diese Terminseite nimmt gerade keine Buchungen an.');
  return seite.recruiter_id;
}

async function lebenslaufLesen(db: SupabaseClient, body: any) {
  const recruiterId = await uploadRecruiter(db, body);
  const name = typeof body.name === 'string' ? body.name.slice(0, 160) : 'lebenslauf';
  const typ = typeof body.typ === 'string' ? body.typ.slice(0, 120) : '';
  let bytes: Uint8Array | null = null;
  if (typeof body.datei === 'string' && body.datei) {
    const b64 = body.datei.replace(/^data:[^;]+;base64,/, '');
    muss(b64.length < MAX_DATEI * 1.4, 'invalid_request', 'Die Datei ist größer als 10 MB.');
    bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    muss(bytes.length <= MAX_DATEI, 'invalid_request', 'Die Datei ist größer als 10 MB.');
  }
  const istPdf = !!bytes && String.fromCharCode(...bytes.subarray(0, 4)) === '%PDF';
  let roh = typeof body.text === 'string' ? body.text.slice(0, 40000) : '';
  let hinweise: Record<string, unknown> = {};
  if (!roh.trim() && istPdf && bytes) {
    // Lesen ist Zusatz (05.11.2026): Klappt es nicht, kommt die Datei trotzdem an, nur ohne Vorbefüllen.
    try {
      const r = await pdfToText(bytes, { contactHeader: true });
      const kopf = splitContactHeader(r.text);
      roh = kopf.text.slice(0, 40000);
      hinweise = kopf.hints as Record<string, unknown>;
    } catch (e) {
      if (!(e instanceof PdfTextError)) throw e;
      console.error('termin-seite lebenslauf lesen', e.message);
    }
  }
  muss(bytes || roh.trim(), 'invalid_request', 'Bitte lade einen Lebenslauf als PDF oder Word hoch.');
  muss(istPdf || /word|officedocument|msword/.test(typ) || /\.(docx?|pdf)$/i.test(name), 'invalid_request', 'Bitte lade den Lebenslauf als PDF oder Word hoch.');
  const kontakt = roh.trim().length >= 40 ? prepareCvText(roh, hinweise as any).contact : null;
  let pfad = '';
  if (bytes) {
    pfad = `${recruiterId}/termin-${crypto.randomUUID()}-${name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80)}`;
    const { error } = await db.storage.from('cv-documents').upload(pfad, bytes, { contentType: istPdf ? 'application/pdf' : (typ || 'application/octet-stream') });
    muss(!error, 'internal_error', 'Der Lebenslauf konnte nicht gespeichert werden.');
  }
  const { data: up, error } = await db.from('booking_cv_uploads').insert({
    recruiter_id: recruiterId, path: pfad, file_name: name, file_size: bytes?.length ?? null,
    mime_type: istPdf ? 'application/pdf' : typ || null, raw_text: roh || null, hints: kontakt ?? {},
  }).select('id').single();
  muss(!error && up, 'internal_error', 'Der Lebenslauf konnte nicht gespeichert werden.');
  const n = kontakt?.full_name ? zerlegeName(kontakt.full_name) : { first_name: '', last_name: '' };
  return json({
    upload_id: up.id,
    gelesen: !!kontakt,
    felder: { ...n, email: kontakt?.email ?? '', phone: kontakt?.phone ?? '', linkedin_url: kontakt?.linkedin_url ?? '' },
  });
}

/** Kandidat im Talent Pool des Headhunters: gleiche E-Mail wird ergänzt statt doppelt angelegt. */
async function kandidatAnlegen(db: SupabaseClient, recruiterId: string, b: { first_name: string; last_name: string; email: string; phone: string | null; linkedin_url: string | null }, herkunft: string): Promise<{ id: string; neu: boolean }> {
  const { data: alt } = await db.from('candidates').select('id, phone, linkedin_url').eq('recruiter_id', recruiterId).ilike('email', b.email).limit(1);
  if (alt?.[0]) {
    const ergaenzen: Record<string, unknown> = {};
    if (!alt[0].phone && b.phone) ergaenzen.phone = b.phone;
    if (!alt[0].linkedin_url && b.linkedin_url) ergaenzen.linkedin_url = b.linkedin_url;
    if (Object.keys(ergaenzen).length) await db.from('candidates').update(ergaenzen).eq('id', alt[0].id);
    return { id: alt[0].id, neu: false };
  }
  const { data, error } = await db.from('candidates').insert({
    recruiter_id: recruiterId, full_name: `${b.first_name} ${b.last_name}`.trim(), email: b.email,
    phone: b.phone, linkedin_url: b.linkedin_url, import_source: herkunft,
  }).select('id').single();
  if (error || !data) throw new Fehler('internal_error', 'Der Termin konnte nicht gebucht werden.');
  return { id: data.id, neu: true };
}

async function lebenslaufAnhaengen(db: SupabaseClient, recruiterId: string, candidateId: string, uploadId: string, bookingId: string | null) {
  const { data: up } = await db.from('booking_cv_uploads').select('*').eq('id', uploadId).eq('recruiter_id', recruiterId).is('used_by', null).maybeSingle();
  if (!up) return null;
  // Ohne Buchung (nachgereicht) merkt sich die Anfrage die Datei; doppelt anhängen geht nicht.
  const { data: schon } = await db.from('cv_requests').select('id').eq('upload_id', uploadId).limit(1);
  if (schon?.length) return null;
  if (bookingId) await db.from('booking_cv_uploads').update({ used_by: bookingId }).eq('id', uploadId);
  if (up.path) {
    const { data: { publicUrl } } = db.storage.from('cv-documents').getPublicUrl(up.path);
    await db.from('candidate_documents').update({ is_current: false }).eq('candidate_id', candidateId).eq('document_type', 'cv');
    const { data: alt } = await db.from('candidate_documents').select('version').eq('candidate_id', candidateId).eq('document_type', 'cv').order('version', { ascending: false }).limit(1);
    await db.from('candidate_documents').insert({
      candidate_id: candidateId, document_type: 'cv', version: (alt?.[0]?.version ?? 0) + 1, file_name: up.file_name, file_url: publicUrl,
      file_size: up.file_size, mime_type: up.mime_type, is_current: true, uploaded_by: recruiterId, notes: bookingId ? 'Beim Buchen über die Terminseite hochgeladen' : 'Vom Kandidaten über den Link hochgeladen',
    });
    await db.from('candidates').update({ cv_url: publicUrl }).eq('id', candidateId);
  }
  return up as { raw_text: string | null; hints: any };
}

/** Akte aus dem Lebenslauf vorbefüllen (im Hintergrund; nur leere Felder, nichts überschreiben). */
async function akteVorbefuellen(db: SupabaseClient, candidateId: string, roh: string, hinweise: any) {
  if (!roh || roh.trim().length < 40) return;
  const prepared = prepareCvText(roh, hinweise ?? {});
  const result = await aiChat({ zweck: 'Lebenslauf lesen (Terminseite)', system: buildCvSystemPrompt(), user: buildCvUserPrompt(prepared.redacted, ''), tool: CV_TOOL, temperature: 0 });
  const now = new Date();
  const cv = validateCv(result.toolArguments, prepared, '', `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`);
  const { data: c } = await db.from('candidates').select('job_title, company, experience_years, city, cv_ai_summary').eq('id', candidateId).maybeSingle();
  const wert = (k: string) => (cv.fields as any)[k]?.value ?? null;
  const update: Record<string, unknown> = { cv_raw_text: roh, cv_parsed_at: now.toISOString(), cv_parser_version: cv.version };
  if (!c?.job_title && wert('job_title')) update.job_title = wert('job_title');
  if (!c?.company && wert('company')) update.company = wert('company');
  if (c?.experience_years == null && typeof wert('experience_years') === 'number') update.experience_years = wert('experience_years');
  if (!c?.city && cv.contact.city) update.city = cv.contact.city;
  if (!c?.cv_ai_summary && cv.suggestions.summary) { update.cv_ai_summary = cv.suggestions.summary; update.cv_ai_bullets = cv.suggestions.highlights.length ? cv.suggestions.highlights : null; }
  await db.from('candidates').update(update).eq('id', candidateId);
  const { count } = await db.from('candidate_experiences').select('id', { count: 'exact', head: true }).eq('candidate_id', candidateId);
  if (!count && cv.stations.length) {
    const monat = (ym: string | null) => (ym ? `${ym}-01` : null);
    await db.from('candidate_experiences').insert(cv.stations.map((s, i) => ({
      candidate_id: candidateId, company_name: s.company_name || null, job_title: s.job_title || null, location: s.location || null,
      start_date: monat(s.start), end_date: s.is_current ? null : monat(s.end), is_current: s.is_current, description: s.description || null, sort_order: i,
    })));
  }
  const { count: ausb } = await db.from('candidate_educations').select('id', { count: 'exact', head: true }).eq('candidate_id', candidateId);
  if (!ausb && cv.educations.length) {
    await db.from('candidate_educations').insert(cv.educations.map((e, i) => ({
      candidate_id: candidateId, institution: e.institution, degree: e.degree || null, field_of_study: e.field_of_study || null,
      graduation_year: e.graduation_year, grade: e.grade || null, sort_order: i,
    })));
  }
  const { count: sk } = await db.from('candidate_skills').select('id', { count: 'exact', head: true }).eq('candidate_id', candidateId);
  if (!sk && cv.skills.length) await db.from('candidate_skills').insert(cv.skills.slice(0, 30).map((s) => ({ candidate_id: candidateId, skill_name: s.name, years_experience: s.years })));
  const { count: sp } = await db.from('candidate_languages').select('id', { count: 'exact', head: true }).eq('candidate_id', candidateId);
  if (!sp && cv.languages.length) await db.from('candidate_languages').insert(cv.languages.map((l) => ({ candidate_id: candidateId, language: l.language, proficiency: l.level || null })));
}

function icsFuer(o: { bookingId: string; sequence: number; method: 'REQUEST' | 'CANCEL'; startIso: string; dauer: number; seite: Seite; stelle: string | null; mode: Gespraechsart; tool?: VideoTool; joinUrl: string | null; email: string; name: string; verwaltenUrl: string; lang?: Lang | null }) {
  // Kalendertext in der Sprache des Kandidaten (ohne Angabe Deutsch wie bisher)
  const verwaltenUrl = withLang(o.verwaltenUrl, o.lang);
  return buildIcs({
    method: o.method, uid: `termin-${o.bookingId}@matchunt.ai`, sequence: o.sequence, startIso: o.startIso, durationMinutes: o.dauer, lang: o.lang,
    summary: `${tr(o.lang, { de: 'Gespräch mit {name}', en: 'Call with {name}', sv: 'Samtal med {name}', nb: 'Samtale med {name}' }, { name: o.seite.name })}${o.stelle ? ` · ${o.stelle}` : ''}`,
    description: `${o.mode === 'teams'
      ? `${TOOL_NAME[o.tool ?? 'teams']}: ${o.joinUrl ?? tr(o.lang, { de: 'Link folgt per Mail', en: 'Link to follow by email', sv: 'Länken kommer via mejl', nb: 'Lenken kommer på e-post' })}`
      : tr(o.lang, { de: '{name} ruft dich an.', en: '{name} will call you.', sv: '{name} ringer dig.', nb: '{name} ringer deg.' }, { name: o.seite.vorname })}\n${tr(o.lang, { de: 'Verschieben oder absagen', en: 'Reschedule or cancel', sv: 'Flytta eller avboka', nb: 'Flytt eller avlys' })}: ${verwaltenUrl}`,
    location: o.mode === 'teams' ? TOOL_NAME[o.tool ?? 'teams'] : tr(o.lang, { de: 'Telefon', en: 'Phone', sv: 'Telefon', nb: 'Telefon' }), url: verwaltenUrl,
    organizerEmail: FROM_EMAIL(), organizerName: `${o.seite.name} über Matchunt`, attendeeEmail: o.email, attendeeName: o.name,
  });
}

/** Sprache des Kandidaten: die Sprache, in der er die Seite offen hat, sonst die seines Headhunters. */
const kandidatSprache = async (db: SupabaseClient, body: any, recruiterId: string): Promise<Lang> =>
  normLang(body?.lang) ?? await candidateLanguage(db, recruiterId);

interface Ereignis { eventId: string | null; joinUrl: string | null; zoomMeetingId: string | null; calendarProvider: CalProvider | null }

/**
 * Termin im Kalender des Headhunters und der Link zum Gespräch:
 * Teams am Outlook-Termin, Meet am Google-Termin, Zoom als eigene Besprechung.
 * Ein Teil darf scheitern; was entstanden ist, kommt zurück.
 */
async function ereignisAnlegen(db: SupabaseClient, recruiterId: string, k: KalenderStand, o: { bookingId: string; startMs: number; endMs: number; name: string; stelle: string | null; mode: Gespraechsart; tool: VideoTool; phone: string | null; akteUrl: string; herkunft: string }): Promise<Ereignis> {
  const video = o.mode === 'teams';
  if (k.test) return { eventId: null, joinUrl: video ? `https://example.test/${o.tool}-test-matchunt` : null, zoomMeetingId: null, calendarProvider: null }; // Testkalender
  const cal = k.cal;
  const subject = `Erstgespräch ${o.name}${o.stelle ? ` · ${o.stelle}` : ''} (Matchunt)`;
  const out: Ereignis = { eventId: null, joinUrl: null, zoomMeetingId: null, calendarProvider: null };
  const amTermin = video && !!cal && toolOfCalendar(cal.provider) === o.tool;
  if (video && !amTermin) {
    try {
      if (o.tool === 'zoom') {
        const zt = await zoomToken(db, hubConfig(), recruiterId);
        if (zt) {
          const z = await zoomCreateMeeting(zt, { topic: subject, startMs: o.startMs, endMs: o.endMs });
          out.joinUrl = z.joinUrl; out.zoomMeetingId = z.meetingId;
        }
      } else if (o.tool === 'teams') {
        // Teams ohne Outlook (Google oder gar kein Kalender): Besprechung über das Matchunt-Konto
        const cfg = hubConfig().ms;
        const m = cfg ? await createMatchuntMeeting(cfg, subject, o.startMs, o.endMs) : null;
        if (m) out.joinUrl = m.joinUrl;
      }
    } catch (e) {
      console.error('termin-seite link', o.tool, e instanceof Error ? e.message : e);
    }
  }
  // Ohne Kalender: kein Termin bei ihm, er bekommt die Kalenderdatei per Mail (kalenderDateiFuerHH)
  if (!cal) return out;
  const wie = o.mode === 'phone' ? `Telefon: ${o.phone ?? ''} · du rufst an` : `${TOOL_NAME[o.tool]}${out.joinUrl ? `: <a href="${out.joinUrl}">${out.joinUrl}</a>` : ''}`;
  try {
    const ev = await calCreate(cal, {
      subject,
      bodyHtml: `<p>${wie}</p><p>Akte: <a href="${o.akteUrl}">${o.akteUrl}</a></p><p>Gebucht über ${o.herkunft === 'linkedin_beitrag' ? 'deinen LinkedIn-Beitrag' : 'deine Terminseite'}.</p>`,
      startMs: o.startMs, endMs: o.endMs, attendees: [], key: `termin-${o.bookingId}-${o.startMs}`,
      withMeeting: amTermin, location: o.mode === 'phone' ? `Telefon ${o.phone ?? ''}` : amTermin ? undefined : (out.joinUrl ?? TOOL_NAME[o.tool]),
    });
    out.eventId = ev.eventId;
    out.calendarProvider = cal.provider;
    if (amTermin) out.joinUrl = ev.joinUrl;
  } catch (e) {
    console.error('termin-seite kalender', cal.provider, e instanceof Error ? e.message : e);
  }
  return out;
}

/**
 * Kalenderdatei für den Headhunter, wenn der Termin nicht in seinem Kalender steht
 * (kein Kalender verbunden oder Eintrag gescheitert). Eigene UID, damit Verschieben
 * und Absagen denselben Eintrag bei ihm ändern.
 */
function kalenderDateiFuerHH(o: { bookingId: string; method: 'REQUEST' | 'CANCEL'; startIso: string; dauer: number; name: string; stelle: string | null; mode: Gespraechsart; tool: VideoTool; joinUrl: string | null; phone: string | null; akteUrl: string; hhEmail: string; hhName: string; lang?: Lang | null }) {
  const wie = o.mode === 'teams'
    ? `${TOOL_NAME[o.tool]}: ${o.joinUrl ?? tr(o.lang, { de: 'kein Link entstanden, bitte selbst schicken', en: 'no link created, please send your own', sv: 'ingen länk skapades, skicka din egen', nb: 'ingen lenke ble opprettet, send din egen' })}`
    : tr(o.lang, { de: 'Telefon: {p} · du rufst an', en: 'Phone: {p} · you call', sv: 'Telefon: {p} · du ringer', nb: 'Telefon: {p} · du ringer' }, { p: o.phone ?? '' });
  return {
    method: o.method,
    content: buildIcs({
      method: o.method, uid: `termin-hh-${o.bookingId}@matchunt.ai`, sequence: Math.floor(Date.now() / 1000), startIso: o.startIso, durationMinutes: o.dauer, lang: o.lang,
      summary: `${tr(o.lang, { de: 'Erstgespräch', en: 'Intro call', sv: 'Första samtal', nb: 'Første samtale' })} ${o.name}${o.stelle ? ` · ${o.stelle}` : ''}`,
      description: `${wie}\n${tr(o.lang, { de: 'Akte', en: 'Profile', sv: 'Profil', nb: 'Profil' })}: ${o.akteUrl}`,
      location: o.mode === 'teams' ? (o.joinUrl ?? TOOL_NAME[o.tool]) : `${tr(o.lang, { de: 'Telefon', en: 'Phone', sv: 'Telefon', nb: 'Telefon' })} ${o.phone ?? ''}`.trim(),
      url: o.joinUrl ?? undefined,
      organizerEmail: FROM_EMAIL(), organizerName: 'Matchunt', attendeeEmail: o.hhEmail, attendeeName: o.hhName,
    }),
  };
}

/** Termin und Zoom-Besprechung einer Buchung entfernen (Verschieben, Absagen). */
async function ereignisEntfernen(db: SupabaseClient, t: any, cal?: UserCalendar | null) {
  const provider = (t.calendar_provider as CalProvider | null) ?? 'microsoft';
  if (t.outlook_event_id) {
    const c = cal && cal.provider === provider ? cal : await userCalendar(db, hubConfig(), t.recruiter_id, provider);
    if (c && c.provider === provider) await calDelete(c, t.outlook_event_id).catch((e) => console.error('termin-seite kalender löschen', e));
  }
  if (t.zoom_meeting_id) {
    const zt = await zoomToken(db, hubConfig(), t.recruiter_id);
    if (zt) await zoomDeleteMeeting(zt, t.zoom_meeting_id).catch((e) => console.error('termin-seite zoom löschen', e));
  }
}

async function buchen(db: SupabaseClient, body: any, ip: string | null) {
  const einl = body.einladung ? await ladeEinladung(db, body.einladung) : null;
  if (einl) {
    const stand = einladungStand(einl.inv);
    muss(stand !== 'gebucht', 'not_allowed', 'Du hast schon einen Termin. Verschieben oder absagen kannst du über den Link in der Bestätigungsmail.');
    muss(stand === 'offen', 'not_allowed', 'Diese Einladung gilt nicht mehr. Frag bitte kurz nach einem neuen Link.');
  }
  const seite = einl ? einl.seite : await ladeSeite(db, body.slug);
  muss(seite.active, 'not_allowed', 'Diese Terminseite nimmt gerade keine Buchungen an.');
  // Einladung: Name, E-Mail und Telefon kommen aus der Akte, angeboten wird nur, was der Headhunter gewählt hat.
  const aktePhone = einl && (String(einl.kand.phone ?? '').match(/\d/g) ?? []).length >= 6 ? einl.kand.phone : '';
  const p = einl
    ? pruefeBuchung({ ...body, ...zerlegeName(einl.kand.full_name ?? ''), email: einl.kand.email || body.email, phone: body.phone || aktePhone }, { ...seite.e, arten: einl.inv.arten }, { nameAusAkte: true, lang: normLang(body.lang) })
    : pruefeBuchung(body, seite.e, { lang: normLang(body.lang) });
  if (!p.ok) {
    if (p.bot) return json({ ok: true, termin: null }); // Bots bekommen kein Signal
    throw new Fehler('invalid_request', p.meldung, { feld: p.feld });
  }
  const b = p.buchung;
  const grenze = await checkLimits(db, LIMITS.terminBuchen(ip, b.email));
  muss(grenze.allowed, 'rate_limited', 'Du hast heute schon mehrere Termine gebucht. Versuch es morgen wieder.');
  const stelle = einl ? null : await ladeStelle(db, seite, body.stelle);
  if (!einl && body.stelle) muss(stelle?.offen, 'not_allowed', 'Diese Stelle ist gerade nicht offen.');
  const startMs = Date.parse(b.start);
  const endMs = startMs + seite.e.dauer * 60000;
  const k = await kalender(db, seite.recruiter_id, startMs - 86400000, endMs + 86400000);
  muss(k, 'conflict', 'Die Terminseite ist gerade nicht erreichbar. Versuch es gleich noch einmal.');
  const gebucht = await gebuchteZeiten(db, seite.recruiter_id, startMs - 86400000, endMs + 86400000);
  if (!zeitNochFrei(seite.e, Date.now(), k.busy, gebucht, b.start)) {
    const z = await zeitenFuer(db, seite);
    throw new Fehler('conflict', 'Diese Zeit wurde eben vergeben.', { tage: z.tage });
  }
  const herkunft = stelle ? 'linkedin_beitrag' : 'terminseite';
  const token = generateToken();
  const { data: post } = stelle
    ? await db.from('job_linkedin_posts').select('id').eq('recruiter_id', seite.recruiter_id).eq('job_id', stelle.job.id).in('status', ['posted', 'manual']).order('posted_at', { ascending: false }).limit(1)
    : { data: null };
  const { data: row, error } = await db.from('recruiter_bookings').insert({
    recruiter_id: seite.recruiter_id, job_id: stelle?.job.id ?? null, starts_at: b.start, ends_at: new Date(endMs).toISOString(),
    mode: b.mode, first_name: b.first_name, last_name: b.last_name, email: b.email, phone: b.phone, linkedin_url: b.linkedin_url,
    note: b.note, source: herkunft, post_id: post?.[0]?.id ?? null, manage_token_hash: await hashToken(token),
  }).select('id').single();
  if (error?.code === '23505') {
    const z = await zeitenFuer(db, seite);
    throw new Fehler('conflict', 'Diese Zeit wurde eben vergeben.', { tage: z.tage });
  }
  muss(!error && row, 'internal_error', 'Der Termin konnte nicht gebucht werden.');

  const app = getPublicAppUrl();
  const kandidat = einl ? { id: einl.kand.id as string, neu: false } : await kandidatAnlegen(db, seite.recruiter_id, b, herkunft);
  if (einl) {
    const ergaenzen: Record<string, unknown> = {};
    if (!einl.kand.email) ergaenzen.email = b.email;
    if (!aktePhone && b.phone) ergaenzen.phone = b.phone;
    if (b.linkedin_url) {
      const { data: c } = await db.from('candidates').select('linkedin_url').eq('id', einl.kand.id).maybeSingle();
      if (!c?.linkedin_url) ergaenzen.linkedin_url = b.linkedin_url;
    }
    if (Object.keys(ergaenzen).length) await db.from('candidates').update(ergaenzen).eq('id', einl.kand.id);
    await db.from('candidate_invites').update({ booking_id: row.id, booked_at: new Date().toISOString() })
      .eq('candidate_id', einl.kand.id).is('booked_at', null).is('revoked_at', null);
  }
  const akteUrl = `${app}/recruiter/candidates/${kandidat.id}`;
  const verwaltenUrl = `${app}/t/termin/${token}`;
  const upload = b.upload_id ? await lebenslaufAnhaengen(db, seite.recruiter_id, kandidat.id, b.upload_id, row.id) : null;
  const name = `${b.first_name} ${b.last_name}`.trim();
  const stellenTitel = stelle?.job.title ?? null;

  const tool: VideoTool = seite.e.videoTool;
  const ev = await ereignisAnlegen(db, seite.recruiter_id, k, { bookingId: row.id, startMs, endMs, name, stelle: stellenTitel, mode: b.mode, tool, phone: b.phone, akteUrl, herkunft });
  const joinUrl = ev.joinUrl;
  const eventId = ev.eventId;
  const basis = { candidate_id: kandidat.id, outlook_event_id: eventId, join_url: joinUrl };
  const { error: neuErr } = await db.from('recruiter_bookings').update({
    ...basis, ...(b.mode === 'teams' ? { video_tool: tool } : {}), calendar_provider: ev.calendarProvider, zoom_meeting_id: ev.zoomMeetingId,
  }).eq('id', row.id);
  // Migration 20261126100000 noch nicht live: ohne die neuen Spalten speichern
  if (neuErr) await db.from('recruiter_bookings').update(basis).eq('id', row.id);

  // Mit der Einladung angefragt: Lebenslauf oder LinkedIn erledigen die Anfrage, sonst Link zum Nachreichen in der Mail.
  if (einl && (upload || b.linkedin_url)) await lebenslaufEingegangen(db, { recruiterId: seite.recruiter_id, candidateId: kandidat.id, name, upload: upload && b.upload_id ? { id: b.upload_id, raw_text: upload.raw_text, hints: upload.hints } : null, linkedin: upload ? null : b.linkedin_url, vorbefuellen: false });
  const nachreichen = einl && !upload && (await lebenslaufStand(db, kandidat.id)) === 'angefragt' ? `${app}/t/einladung/${body.einladung}` : null;
  const kLang = await kandidatSprache(db, body, seite.recruiter_id);
  const hhLang = await recruiterLanguage(db, seite.recruiter_id);
  const anKandidat = kandidatBestaetigt({ vorname: b.first_name, hhName: seite.name, stelle: stellenTitel, startIso: b.start, dauer: seite.e.dauer, mode: b.mode, tool, joinUrl, verwaltenUrl, mitLebenslauf: !!upload, lebenslaufUrl: nachreichen, lang: kLang });
  await sendInterviewMail({
    fromEmail: FROM_EMAIL(), fromName: viaMatchunt(seite.name, kLang), to: b.email, subject: anKandidat.subject, html: anKandidat.html, text: anKandidat.text,
    replyTo: seite.email ?? undefined,
    ics: { method: 'REQUEST', content: icsFuer({ bookingId: row.id, sequence: 0, method: 'REQUEST', startIso: b.start, dauer: seite.e.dauer, seite, stelle: stellenTitel, mode: b.mode, tool, joinUrl, email: b.email, name, verwaltenUrl, lang: kLang }) },
  }).catch((e) => console.error('termin-seite mail kandidat', e));
  if (seite.email) {
    const anHH = headhunterNeu({
      hhVorname: seite.vorname, kandidat: { name, email: b.email, phone: b.phone, linkedin: b.linkedin_url, note: b.note }, stelle: stellenTitel,
      startIso: b.start, dauer: seite.e.dauer, mode: b.mode, tool, joinUrl, imOutlook: !!eventId, kalenderName: ev.calendarProvider === 'google' ? 'Google Kalender' : 'Outlook', akteUrl, herkunft, lebenslauf: !!upload, lang: hhLang,
    });
    // Ohne Termin in seinem Kalender: Kalenderdatei an die Mail (26.11.2026)
    const hhIcs = eventId ? undefined : kalenderDateiFuerHH({ bookingId: row.id, method: 'REQUEST', startIso: b.start, dauer: seite.e.dauer, name, stelle: stellenTitel, mode: b.mode, tool, joinUrl, phone: b.phone, akteUrl, hhEmail: seite.email, hhName: seite.name, lang: hhLang });
    await sendInterviewMail({ fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: seite.email, subject: anHH.subject, html: anHH.html, text: anHH.text, replyTo: b.email, ...(hhIcs ? { ics: hhIcs } : {}) })
      .catch((e) => console.error('termin-seite mail headhunter', e));
  }
  await db.from('notifications').insert({
    user_id: seite.recruiter_id, type: 'booking_created', title: `Neuer Termin: ${name}`,
    message: `${terminText(new Date(startMs).toISOString())}${stellenTitel ? ` · ${stellenTitel}` : ''}${herkunft === 'linkedin_beitrag' ? ' · über LinkedIn' : ''}`,
    related_type: 'candidate', related_id: kandidat.id,
  });
  await db.from('consents').insert({
    subject_id: kandidat.id, subject_type: 'candidate', consent_type: 'candidate_data_processing', granted: true,
    granted_at: new Date().toISOString(), scope: row.id, version: 'terminseite-2026-10',
  }).then(() => undefined, () => undefined);
  if (upload?.raw_text) imHintergrund(akteVorbefuellen(db, kandidat.id, upload.raw_text, upload.hints));

  return json({ ok: true, termin: { start: b.start, ende: new Date(endMs).toISOString(), mode: b.mode, werkzeug: tool, join_url: joinUrl, headhunter: seite.name }, verwalten_url: verwaltenUrl });
}

async function ladeTermin(db: SupabaseClient, token: unknown) {
  muss(typeof token === 'string' && token.length >= 20, 'not_found', 'Diesen Termin gibt es nicht.');
  const { data: t } = await db.from('recruiter_bookings').select('*').eq('manage_token_hash', await hashToken(token)).maybeSingle();
  muss(t, 'not_found', 'Diesen Termin gibt es nicht.');
  const { data: page } = await db.from('recruiter_booking_pages').select('slug').eq('recruiter_id', t.recruiter_id).maybeSingle();
  muss(page, 'not_found', 'Diesen Termin gibt es nicht.');
  const seite = await ladeSeite(db, page.slug);
  const { data: job } = t.job_id ? await db.from('jobs').select('id, title').eq('id', t.job_id).maybeSingle() : { data: null };
  return { t, seite, stelle: (job as any)?.title ?? null };
}

async function terminZeigen(db: SupabaseClient, body: any) {
  const { t, seite, stelle } = await ladeTermin(db, body.token);
  const vorbei = Date.parse(t.starts_at) < Date.now();
  const z = t.status === 'booked' && !vorbei ? await zeitenFuer(db, seite, t.id) : { verbunden: true, tage: [] };
  return json({
    status: vorbei && t.status === 'booked' ? 'vorbei' : t.status, start: t.starts_at, ende: t.ends_at, mode: t.mode, werkzeug: t.video_tool ?? 'teams', join_url: t.join_url,
    vorname: t.first_name, headhunter: headhunterOeffentlich(seite), stelle, dauer: seite.e.dauer, tage: z.tage,
  });
}

async function verschieben(db: SupabaseClient, body: any) {
  const { t, seite, stelle } = await ladeTermin(db, body.token);
  muss(t.status === 'booked' && Date.parse(t.starts_at) > Date.now(), 'not_allowed', 'Dieser Termin lässt sich nicht mehr verschieben.');
  const start = typeof body.start === 'string' ? new Date(Date.parse(body.start)).toISOString() : '';
  muss(start && Date.parse(start) > Date.now(), 'invalid_request', 'Bitte wähle eine neue Zeit.');
  const startMs = Date.parse(start);
  const endMs = startMs + seite.e.dauer * 60000;
  const k = await kalender(db, seite.recruiter_id, startMs - 86400000, endMs + 86400000);
  muss(k, 'conflict', 'Die Terminseite ist gerade nicht erreichbar. Versuch es gleich noch einmal.');
  // Der eigene alte Termin steht schon im Outlook: beim Verschieben auf eine überlappende Zeit nicht als belegt zählen.
  const alt = { start: Date.parse(t.starts_at), end: Date.parse(t.ends_at) };
  const busy = k.busy.filter((x) => !(x.start === alt.start && x.end === alt.end));
  const gebucht = await gebuchteZeiten(db, seite.recruiter_id, startMs - 86400000, endMs + 86400000, t.id);
  muss(zeitNochFrei(seite.e, Date.now(), busy, gebucht, start), 'conflict', 'Diese Zeit wurde eben vergeben.');
  const app = getPublicAppUrl();
  const akteUrl = t.candidate_id ? `${app}/recruiter/candidates/${t.candidate_id}` : `${app}/recruiter/interviews`;
  const name = `${t.first_name} ${t.last_name}`;
  await ereignisEntfernen(db, t, k.cal);
  const tool: VideoTool = (t.video_tool as VideoTool | null) ?? 'teams';
  const ev = await ereignisAnlegen(db, seite.recruiter_id, k, { bookingId: t.id, startMs, endMs, name, stelle, mode: t.mode, tool, phone: t.phone, akteUrl, herkunft: t.source });
  const joinUrl = ev.joinUrl;
  const eventId = ev.eventId;
  const zeit = { starts_at: start, ends_at: new Date(endMs).toISOString(), outlook_event_id: eventId, join_url: joinUrl };
  let { error } = await db.from('recruiter_bookings').update({ ...zeit, calendar_provider: ev.calendarProvider, zoom_meeting_id: ev.zoomMeetingId }).eq('id', t.id);
  if (error && /calendar_provider|zoom_meeting_id/.test(error.message)) ({ error } = await db.from('recruiter_bookings').update(zeit).eq('id', t.id));
  muss(!error, error?.code === '23505' ? 'conflict' : 'internal_error', error?.code === '23505' ? 'Diese Zeit wurde eben vergeben.' : 'Der Termin konnte nicht verschoben werden.');
  const verwaltenUrl = `${app}/t/termin/${body.token}`;
  const kLang = await kandidatSprache(db, body, seite.recruiter_id);
  const anKandidat = kandidatBestaetigt({ vorname: t.first_name, hhName: seite.name, stelle, startIso: start, dauer: seite.e.dauer, mode: t.mode, tool, joinUrl, verwaltenUrl, mitLebenslauf: false, verschoben: true, lang: kLang });
  await sendInterviewMail({
    fromEmail: FROM_EMAIL(), fromName: viaMatchunt(seite.name, kLang), to: t.email, subject: anKandidat.subject, html: anKandidat.html, text: anKandidat.text, replyTo: seite.email ?? undefined,
    ics: { method: 'REQUEST', content: icsFuer({ bookingId: t.id, sequence: Math.floor(Date.now() / 1000), method: 'REQUEST', startIso: start, dauer: seite.e.dauer, seite, stelle, mode: t.mode, tool, joinUrl, email: t.email, name, verwaltenUrl, lang: kLang }) },
  }).catch((e) => console.error('termin-seite mail kandidat', e));
  if (seite.email) {
    const anHH = headhunterNeu({
      hhVorname: seite.vorname, kandidat: { name, email: t.email, phone: t.phone, linkedin: t.linkedin_url, note: null }, stelle, startIso: start, dauer: seite.e.dauer,
      mode: t.mode, tool, joinUrl, imOutlook: !!eventId, kalenderName: ev.calendarProvider === 'google' ? 'Google Kalender' : 'Outlook', akteUrl, herkunft: t.source, lebenslauf: false, verschoben: { vonIso: t.starts_at },
      lang: await recruiterLanguage(db, seite.recruiter_id),
    });
    const hhIcs = eventId ? undefined : kalenderDateiFuerHH({ bookingId: t.id, method: 'REQUEST', startIso: start, dauer: seite.e.dauer, name, stelle, mode: t.mode, tool, joinUrl, phone: t.phone, akteUrl, hhEmail: seite.email, hhName: seite.name, lang: await recruiterLanguage(db, seite.recruiter_id) });
    await sendInterviewMail({ fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: seite.email, subject: anHH.subject, html: anHH.html, text: anHH.text, replyTo: t.email, ...(hhIcs ? { ics: hhIcs } : {}) }).catch(() => undefined);
  }
  await db.from('notifications').insert({ user_id: seite.recruiter_id, type: 'booking_moved', title: `Verschoben: ${name}`, message: `von ${terminText(t.starts_at)} auf ${terminText(start)}`, related_type: 'candidate', related_id: t.candidate_id });
  return json({ ok: true, start, join_url: joinUrl });
}

async function absagen(db: SupabaseClient, body: any) {
  const { t, seite, stelle } = await ladeTermin(db, body.token);
  muss(t.status === 'booked' && Date.parse(t.starts_at) > Date.now(), 'not_allowed', 'Dieser Termin lässt sich nicht mehr absagen.');
  const grund = typeof body.grund === 'string' ? body.grund.trim().slice(0, 500) || null : null;
  await db.from('recruiter_bookings').update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancelled_by: 'candidate', cancel_reason: grund }).eq('id', t.id);
  await ereignisEntfernen(db, t);
  const app = getPublicAppUrl();
  const { data: job } = t.job_id ? await db.from('jobs').select('id, title').eq('id', t.job_id).maybeSingle() : { data: null };
  const neu = `${app}/t/${seite.slug}${job ? `/${jobTeil(job)}` : ''}`;
  const name = `${t.first_name} ${t.last_name}`;
  const kLang = await kandidatSprache(db, body, seite.recruiter_id);
  const anKandidat = kandidatAbgesagt({ vorname: t.first_name, hhName: seite.name, startIso: t.starts_at, dauer: seite.e.dauer, neuBuchenUrl: seite.active ? neu : null, lang: kLang });
  await sendInterviewMail({
    fromEmail: FROM_EMAIL(), fromName: viaMatchunt(seite.name, kLang), to: t.email, subject: anKandidat.subject, html: anKandidat.html, text: anKandidat.text,
    ics: { method: 'CANCEL', content: icsFuer({ bookingId: t.id, sequence: Math.floor(Date.now() / 1000), method: 'CANCEL', startIso: t.starts_at, dauer: seite.e.dauer, seite, stelle, mode: t.mode, tool: (t.video_tool as VideoTool | null) ?? 'teams', joinUrl: t.join_url, email: t.email, name, verwaltenUrl: `${app}/t/termin/${body.token}`, lang: kLang }) },
  }).catch(() => undefined);
  if (seite.email) {
    const hhLang = await recruiterLanguage(db, seite.recruiter_id);
    const akte = t.candidate_id ? `${app}/recruiter/candidates/${t.candidate_id}` : `${app}/recruiter/interviews`;
    const anHH = headhunterAbgesagt({ hhVorname: seite.vorname, kandidat: name, stelle, startIso: t.starts_at, dauer: seite.e.dauer, grund, akteUrl: akte, lang: hhLang });
    // Stand der Termin nur per Kalenderdatei bei ihm: Absage als Kalenderdatei, damit er verschwindet
    const hhIcs = t.outlook_event_id ? undefined : kalenderDateiFuerHH({ bookingId: t.id, method: 'CANCEL', startIso: t.starts_at, dauer: seite.e.dauer, name, stelle, mode: t.mode, tool: (t.video_tool as VideoTool | null) ?? 'teams', joinUrl: t.join_url, phone: t.phone, akteUrl: akte, hhEmail: seite.email, hhName: seite.name, lang: hhLang });
    await sendInterviewMail({ fromEmail: FROM_EMAIL(), fromName: 'Matchunt', to: seite.email, subject: anHH.subject, html: anHH.html, text: anHH.text, ...(hhIcs ? { ics: hhIcs } : {}) }).catch(() => undefined);
  }
  await db.from('notifications').insert({ user_id: seite.recruiter_id, type: 'booking_cancelled', title: `Abgesagt: ${name}`, message: `${terminText(t.starts_at)} ist wieder frei · ${grund ? `„${grund}“` : 'ohne Grund'}`, related_type: 'candidate', related_id: t.candidate_id });
  return json({ ok: true });
}

/** Derselbe Stellen-Teil wie im Frontend (src/lib/linkedinBeitrag.ts › jobSlug). */
function jobTeil(job: { id: string; title: string }) {
  const basis = String(job.title).replace(/\s*\((?:m\/w\/d|w\/m\/d|m\/f\/d|d\/m\/w|all genders?)\)\s*/i, ' ').replace(/\s+/g, ' ').trim().split(/\s[–-]\s/)[0]
    .toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `${basis || 'stelle'}-${job.id.replace(/-/g, '').slice(0, 6)}`;
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return fail('invalid_request', 'Nur POST.');
  const db = serviceClient();
  const ip = clientIp(req);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? '');
    const topf = action === 'lebenslauf' ? LIMITS.terminLebenslauf(ip) : ['termin', 'verschieben', 'absagen'].includes(action) ? LIMITS.terminVerwalten(ip) : LIMITS.terminSeite(ip);
    const grenze = await checkLimits(db, topf);
    if (!grenze.allowed) return fail('rate_limited', 'Zu viele Anfragen. Versuch es in ein paar Minuten wieder.');
    switch (action) {
      case 'seite': return await seiteZeigen(db, body);
      case 'einladung': return await einladungZeigen(db, body);
      case 'lebenslauf': return await lebenslaufLesen(db, body);
      case 'anfrage': return await anfrageZeigen(db, body);
      case 'lebenslauf_senden': return await lebenslaufSenden(db, body);
      case 'buchen': return await buchen(db, body, ip);
      case 'termin': return await terminZeigen(db, body);
      case 'verschieben': return await verschieben(db, body);
      case 'absagen': return await absagen(db, body);
      default: return fail('invalid_request', 'Unbekannte Aktion.');
    }
  } catch (e) {
    if (e instanceof Fehler) return fail(e.grund, e.message, e.extra);
    if (e instanceof PdfTextError) return fail('upstream_error', 'Der Lebenslauf konnte nicht gelesen werden. Du kannst trotzdem buchen.');
    console.error('termin-seite', e instanceof Error ? e.message : e);
    return fail('internal_error', 'Das hat gerade nicht geklappt. Versuch es gleich noch einmal.');
  }
});
