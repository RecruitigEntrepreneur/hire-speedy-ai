// Aufgaben-Mail (04.12.2026): woher die Aufgaben je Rolle kommen.
//
//   Kunde       wie seine Seite „Aufgaben“ (clientTasksOf, gleiche Regeln wie im Dashboard)
//   Headhunter  nur, was nicht schon eine eigene Mail auslöst:
//               – Glocke: Zusage nicht bestätigt, Kandidat abgesagt, Stelle besetzt/geschlossen
//               – System-Aufgaben (recruiter_tasks.source = 'system'): „Hat X angefangen?“, Nachfassen …
//               – nach Zeit, Regeln wie useUnifiedTaskInbox: Nachgespräch fällig, Kunde ohne Eindruck
//                 nach 2 Werktagen, Kunde reagiert 5 Tage nicht, Angebotsfrist vorbei, Zusage 24 Std.
//                 unbestätigt, Kandidat antwortet nicht, Gegenwunsch 2 Tage beim Kunden
//   Admin       alles Ungelesene in seiner Glocke (außer Arten, die schon eigens gemailt werden)
//
// Schlüssel mit Präfix der Rolle (k:, h:, a:): eine Aufgabe geht je Person höchstens einmal raus.

// deno-lint-ignore-file no-explicit-any
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { tr, type Lang } from './i18n.ts';
import { clientTasksOf, type ClientTask } from './client-tasks.ts';
import { hinweisZiel } from './hinweis-ziel.ts';
import type { MailTask } from './aufgaben-mail-view.ts';

const DAY_MS = 86_400_000;
type T4 = { de: string; en: string; sv: string; nb: string };
const t4 = (de: string, en: string, sv: string, nb: string): T4 => ({ de, en, sv, nb });

// ---------------------------------------------------------------------------
// Kunde
// ---------------------------------------------------------------------------

const CLIENT_ACTION: Partial<Record<ClientTask['kind'], T4>> = {
  review: t4('Kandidat ansehen', 'View candidate', 'Visa kandidat', 'Se kandidat'),
  feedback: t4('Feedback geben', 'Give feedback', 'Ge feedback', 'Gi tilbakemelding'),
  decide_unsure: t4('Entscheiden', 'Decide', 'Bestäm', 'Bestem'),
  make_offer: t4('Angebot machen', 'Make an offer', 'Lämna erbjudande', 'Gi tilbud'),
  counter: t4('Gegenwunsch ansehen', 'View counter-offer', 'Visa motbud', 'Se motbud'),
  alternative: t4('Termin wählen', 'Choose a time', 'Välj tid', 'Velg tid'),
  recruiter_question: t4('Antworten', 'Reply', 'Svara', 'Svar'),
  docusign_sign: t4('Unterschreiben', 'Sign', 'Signera', 'Signer'),
  invoice: t4('Rechnung ansehen', 'View invoice', 'Visa faktura', 'Se faktura'),
  confirm_start: t4('Antritt bestätigen', 'Confirm start', 'Bekräfta start', 'Bekreft oppstart'),
};

/** Link wie taskHref im Frontend (src/lib/clientTasksApi.ts). */
export const clientTaskLink = (x: Pick<ClientTask, 'key' | 'submissionId'>) =>
  x.submissionId ? `/dashboard/candidates/${x.submissionId}?aufgabe=${encodeURIComponent(x.key)}` : `/dashboard/aufgaben?aufgabe=${encodeURIComponent(x.key)}`;

export function clientTaskToMail(x: ClientTask, lang: Lang | null): MailTask {
  const c = x.context;
  const forJob = x.jobTitle ? tr(lang, t4('für: {job}', 'for: {job}', 'för: {job}', 'for: {job}'), { job: x.jobTitle }) : null;
  return {
    key: `k:${x.key}`,
    title: x.title,
    detail: [x.who, x.jobTitle].filter(Boolean).join(' · ') || x.detail || null,
    link: clientTaskLink(x),
    urgent: !!x.urgent,
    at: x.since,
    action: CLIENT_ACTION[x.kind] ? tr(lang, CLIENT_ACTION[x.kind]!) : null,
    card: {
      heading: x.who || null,
      sub: [forJob, x.waitingWho && x.urgent ? tr(lang, t4('{who} wartet', '{who} is waiting', '{who} väntar', '{who} venter'), { who: x.waitingWho }) : null].filter(Boolean).join(' · ') || x.detail || null,
      facts: (c?.line ?? []).slice(0, 5),
      chip: c?.chip ?? null,
      quote: c?.quote ?? null,
    },
  };
}

export async function clientMailTasks(db: SupabaseClient, userId: string, lang: Lang | null, now: number): Promise<MailTask[]> {
  const { tasks } = await clientTasksOf(db, userId, lang, now);
  return tasks.map((x) => clientTaskToMail(x, lang));
}

/** Nur-Lese-Zugang (Viewer) bekommt keine Aufgaben-Mail: er kann nichts davon erledigen. */
export async function isOnlyViewer(db: SupabaseClient, userId: string): Promise<boolean> {
  const [{ data: owned }, { data: members }] = await Promise.all([
    db.from('organizations').select('id').eq('owner_id', userId).limit(1),
    db.from('organization_members').select('role').eq('user_id', userId).eq('status', 'active'),
  ]);
  if (((owned ?? []) as any[]).length) return false;
  const roles = ((members ?? []) as any[]).map((m) => String(m.role));
  return roles.length > 0 && roles.every((r) => r === 'viewer');
}

// ---------------------------------------------------------------------------
// Headhunter
// ---------------------------------------------------------------------------

/** Glocken-Arten, die eine Aufgabe sind und bisher keine eigene Mail auslösen. */
export const RECRUITER_BELL = ['offer_not_confirmed', 'candidate_rejected', 'job_closed', 'job_filled'];
const OPEN_SUB = ['submitted', 'pending', 'in_review'];
const CLOSED_SUB = new Set(['hired', 'placed', 'rejected', 'withdrawn', 'client_rejected', 'expired']);
const CLOSED_JOB = new Set(['filled', 'closed', 'archived', 'cancelled']);
export const STALLED_AFTER_DAYS = 5;
export const FEEDBACK_AFTER_WORKDAYS = 2;
const COUNTER_AFTER_DAYS = 2;

const H = {
  stalled: t4('Kunde meldet sich seit {n} Tagen nicht', 'Client silent for {n} days', 'Kunden har varit tyst i {n} dagar', 'Kunden har vært stille i {n} dager'),
  debrief: t4('Nachgespräch mit {first} führen', 'Debrief {first}', 'Håll eftersamtal med {first}', 'Ta etterpraten med {first}'),
  clientFeedback: t4('Kunde hat nach dem Interview nichts gesagt', 'No feedback from the client after the interview', 'Kunden har inte sagt något efter intervjun', 'Kunden har ikke sagt noe etter intervjuet'),
  offerUnconfirmed: t4('{first} hat die Zusage nicht bestätigt', '{first} has not confirmed the acceptance', '{first} har inte bekräftat sitt ja', '{first} har ikke bekreftet ja-svaret'),
  offerExpired: t4('Angebotsfrist für {first} abgelaufen', 'Offer deadline for {first} has passed', 'Svarsfristen för {first} har gått ut', 'Svarfristen for {first} har gått ut'),
  offerNoAnswer: t4('{first} hat auf das Angebot nicht geantwortet', '{first} has not answered the offer', '{first} har inte svarat på erbjudandet', '{first} har ikke svart på tilbudet'),
  counter: t4('Gegenwunsch liegt seit {n} Tagen beim Kunden', 'Counter-offer with the client for {n} days', 'Motbudet har legat hos kunden i {n} dagar', 'Motbudet har ligget hos kunden i {n} dager'),
  aDebrief: t4('Nachgespräch eintragen', 'Add debrief', 'Lägg in eftersamtal', 'Legg inn etterprat'),
  aNudge: t4('Nachhaken', 'Follow up', 'Följ upp', 'Følg opp'),
  aOffer: t4('Angebot öffnen', 'Open offer', 'Öppna erbjudande', 'Åpne tilbud'),
  aOpen: t4('Öffnen', 'Open', 'Öppna', 'Åpne'),
  candidate: t4('Kandidat', 'Candidate', 'Kandidat', 'Kandidat'),
};

const firstOf = (name: string | null | undefined, lang: Lang | null) => String(name ?? '').trim().split(/\s+/)[0] || tr(lang, H.candidate);
const isWorkday = (d: Date) => d.getUTCDay() !== 0 && d.getUTCDay() !== 6;

/** Werktage zwischen zwei Zeitpunkten (Kalendertage in UTC, ohne den ersten Tag), wie workdaysBetween im Frontend. */
export function workdaysBetween(a: number, b: number): number {
  if (b <= a) return 0;
  const d = new Date(Date.UTC(new Date(a).getUTCFullYear(), new Date(a).getUTCMonth(), new Date(a).getUTCDate()));
  const end = Date.UTC(new Date(b).getUTCFullYear(), new Date(b).getUTCMonth(), new Date(b).getUTCDate());
  let n = 0;
  while (d.getTime() < end) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isWorkday(d)) n += 1;
  }
  return n;
}

/** Hat der Kunde nach dem Interview einen Eindruck gegeben (interviews.feedback mit recommendation)? */
export function hasClientFeedback(raw: unknown): boolean {
  if (!raw) return false;
  try {
    const v = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return !!(v && typeof v === 'object' && (v as any).recommendation);
  } catch {
    return false;
  }
}

const candidateLink = (candidateId: string | null | undefined, submissionId: string | null | undefined, extra = '') =>
  candidateId ? `/recruiter/candidates/${candidateId}?vorgang=${submissionId ?? ''}${extra}` : submissionId ? `/recruiter/submissions/${submissionId}` : '/recruiter';

async function inIds(db: SupabaseClient, table: string, cols: string, col: string, ids: (string | null | undefined)[]): Promise<any[]> {
  const list = [...new Set(ids.filter(Boolean))] as string[];
  const out: any[] = [];
  for (let i = 0; i < list.length; i += 200) {
    const { data } = await db.from(table).select(cols).in(col, list.slice(i, i + 200));
    out.push(...((data ?? []) as any[]));
  }
  return out;
}

export interface RecruiterInput {
  now: number;
  subs: any[]; jobs: any[]; cands: any[]; interviews: any[]; myFeedback: string[]; nach: string[];
  offers: any[]; offeredSubs: string[]; nudges: any[]; tasks: any[]; bell: any[];
}

/** Reine Ableitung (testbar): Aufgaben des Headhunters für die Mail. */
export function deriveRecruiterMailTasks(i: RecruiterInput, lang: Lang | null): MailTask[] {
  const out: MailTask[] = [];
  const job = new Map(i.jobs.map((j) => [j.id, j]));
  const cand = new Map(i.cands.map((c) => [c.id, c]));
  const sub = new Map(i.subs.map((s) => [s.id, s]));
  const offered = new Set(i.offeredSubs);
  const jobClosed = (s: any) => CLOSED_JOB.has(String(job.get(s?.job_id)?.status ?? ''));
  const jobPaused = (s: any) => {
    const j = job.get(s?.job_id);
    return !!j && (j.status === 'paused' || (!!j.pause_until && Date.parse(j.pause_until) > i.now));
  };
  const detail = (s: any) => [cand.get(s?.candidate_id)?.full_name, job.get(s?.job_id)?.title].filter(Boolean).join(' · ') || null;
  const nudgedSince = (subId: string, sinceIso: string, intent?: string) =>
    i.nudges.some((l) => l.related_submission_id === subId && l.created_at >= sinceIso && (!intent || l.metadata?.intent === intent));

  // Kunde reagiert nicht (ab 5 Tagen, nicht bei ruhender oder geschlossener Stelle, nicht wenn schon nachgehakt)
  for (const s of i.subs) {
    if (!OPEN_SUB.includes(String(s.status)) || jobClosed(s) || jobPaused(s)) continue;
    let anchor = s.status === 'in_review' ? s.updated_at || s.submitted_at : s.submitted_at;
    const pauseUntil = job.get(s.job_id)?.pause_until;
    if (pauseUntil && Date.parse(pauseUntil) <= i.now && (!anchor || anchor < pauseUntil)) anchor = pauseUntil;
    if (!anchor) continue;
    const days = Math.floor((i.now - Date.parse(anchor)) / DAY_MS);
    if (days < STALLED_AFTER_DAYS || nudgedSince(s.id, anchor)) continue;
    out.push({ key: `h:stalled:${s.id}:${String(anchor).slice(0, 10)}`, title: tr(lang, H.stalled, { n: days }), detail: detail(s), link: candidateLink(s.candidate_id, s.id), urgent: false, at: anchor, action: tr(lang, H.aNudge) });
  }

  // Jüngstes gelaufenes Interview je Einreichung: Nachgespräch und Eindruck des Kunden
  const ivEnd = (iv: any) => Date.parse(iv.scheduled_at) + (iv.duration_minutes ?? 60) * 60_000;
  const latest = new Map<string, any>();
  for (const iv of i.interviews) {
    if (!iv.scheduled_at || ivEnd(iv) > i.now || i.now - ivEnd(iv) > 60 * DAY_MS) continue;
    const cur = latest.get(iv.submission_id);
    if (!cur || cur.scheduled_at < iv.scheduled_at) latest.set(iv.submission_id, iv);
  }
  const debriefed = new Set([...i.myFeedback, ...i.nach]);
  for (const iv of latest.values()) {
    const s = sub.get(iv.submission_id);
    if (!s || CLOSED_SUB.has(String(s.status)) || CLOSED_SUB.has(String(s.stage)) || jobClosed(s) || offered.has(s.id)) continue;
    const endIso = new Date(ivEnd(iv)).toISOString();
    const first = firstOf(cand.get(s.candidate_id)?.full_name, lang);
    if (!debriefed.has(iv.id)) {
      out.push({ key: `h:debrief:${iv.id}`, title: tr(lang, H.debrief, { first }), detail: detail(s), link: candidateLink(s.candidate_id, s.id, '&nachgespraech=1'), urgent: false, at: endIso, action: tr(lang, H.aDebrief) });
    }
    if (!hasClientFeedback(iv.feedback) && !jobPaused(s) && workdaysBetween(ivEnd(iv), i.now) >= FEEDBACK_AFTER_WORKDAYS && !nudgedSince(s.id, endIso, 'interview_feedback')) {
      out.push({ key: `h:kfeedback:${iv.id}`, title: tr(lang, H.clientFeedback), detail: detail(s), link: candidateLink(s.candidate_id, s.id), urgent: false, at: endIso, action: tr(lang, H.aNudge) });
    }
  }

  // Angebote beim Headhunter, die nach Zeit eine Handlung brauchen
  for (const o of i.offers) {
    const s = sub.get(o.submission_id) ?? { id: o.submission_id, candidate_id: o.candidate_id, job_id: o.job_id };
    const first = firstOf(cand.get(s.candidate_id)?.full_name, lang);
    const link = candidateLink(s.candidate_id, s.id, '&angebot=1');
    const resp = typeof o.candidate_response === 'string' ? (() => { try { return JSON.parse(o.candidate_response); } catch { return null; } })() : o.candidate_response;
    if (o.status === 'accept_reported') {
      const at = o.accept_reported_at ? Date.parse(o.accept_reported_at) : null;
      if (at && i.now - at >= DAY_MS) out.push({ key: `h:offer-unconfirmed:${o.id}`, title: tr(lang, H.offerUnconfirmed, { first }), detail: detail(s), link, urgent: true, at: o.accept_reported_at, action: tr(lang, H.aOffer) });
      continue;
    }
    if (o.status === 'countered') {
      const at = o.counter_offer_at ? Date.parse(o.counter_offer_at) : null;
      const days = at ? Math.floor((i.now - at) / DAY_MS) : 0;
      if (at && days >= COUNTER_AFTER_DAYS) out.push({ key: `h:counter:${o.id}:${String(o.counter_offer_at).slice(0, 10)}`, title: tr(lang, H.counter, { n: days }), detail: detail(s), link, urgent: false, at: o.counter_offer_at, action: tr(lang, H.aNudge) });
      continue;
    }
    if (!['with_recruiter', 'considering'].includes(String(o.status))) continue;
    if (o.callback_requested_at && !o.callback_done_at) continue; // Rückruf: eigene Mail
    const due = o.response_due ? Date.parse(`${o.response_due}T23:59:59+01:00`) : null;
    if (due !== null && i.now > due) {
      if (!resp?.extension_asked) out.push({ key: `h:offer-expired:${o.id}`, title: tr(lang, H.offerExpired, { first }), detail: detail(s), link, urgent: true, at: new Date(due).toISOString(), action: tr(lang, H.aOffer) });
      continue;
    }
    if (resp?.way === 'not_confirmed') continue; // kommt über die Glocke
    const reminder = o.candidate_reminder_due_at ? Date.parse(o.candidate_reminder_due_at) : null;
    if (reminder !== null && reminder <= i.now) out.push({ key: `h:offer-noanswer:${o.id}`, title: tr(lang, H.offerNoAnswer, { first }), detail: detail(s), link, urgent: true, at: o.candidate_reminder_due_at, action: tr(lang, H.aOffer) });
  }

  // System-Aufgaben („Hat X angefangen?“, Nachfassen auf Bitte des Kunden …)
  for (const r of i.tasks) {
    if (r.due_at && Date.parse(r.due_at) > i.now) continue;
    out.push({ key: `h:task:${r.id}`, title: String(r.title ?? ''), detail: r.description ? String(r.description) : detail(sub.get(r.submission_id)), link: candidateLink(r.candidate_id, r.submission_id), urgent: r.priority === 'high' || r.priority === 'urgent', at: r.due_at ?? r.created_at, action: tr(lang, H.aOpen) });
  }

  // Glocke: Zusage nicht bestätigt, Absage mitteilen, Stelle besetzt/geschlossen
  const openJobs = new Set(i.subs.filter((s) => OPEN_SUB.includes(String(s.status))).map((s) => s.job_id));
  // „Stelle besetzt“ (Besetzung) und „Stelle geschlossen“ (Trigger auf jobs) kommen zur selben Stelle oft beide: eine Zeile je Stelle
  const jobSeen = new Set<string>();
  for (const n of i.bell) {
    if ((n.type === 'job_closed' || n.type === 'job_filled') && !(n.related_type === 'job' && openJobs.has(n.related_id))) continue;
    if (n.type === 'job_closed' || n.type === 'job_filled') {
      if (jobSeen.has(n.related_id)) continue;
      jobSeen.add(n.related_id);
    }
    const ziel = hinweisZiel(n, 'recruiter');
    const link = !ziel ? '/recruiter' : 'pfad' in ziel ? ziel.pfad : candidateLink(sub.get(ziel.vorgang)?.candidate_id, ziel.vorgang);
    out.push({ key: `h:n:${n.id}`, title: String(n.title ?? ''), detail: n.message ? String(n.message) : null, link, urgent: n.type === 'offer_not_confirmed', at: n.created_at, action: tr(lang, H.aOpen) });
  }
  return out;
}

export async function recruiterMailTasks(db: SupabaseClient, userId: string, lang: Lang | null, now: number, sinceIso: string): Promise<MailTask[]> {
  const nowIso = new Date(now).toISOString();
  const [subsR, ivR, fbR, nachR, offR, offAllR, tasksR, bellR] = await Promise.all([
    db.from('submissions').select('id, candidate_id, job_id, status, stage, submitted_at, updated_at').eq('recruiter_id', userId)
      .not('status', 'in', '("rejected","withdrawn","client_rejected","expired")').limit(2000),
    db.from('interviews').select('id, submission_id, scheduled_at, duration_minutes, status, feedback, submissions!inner(recruiter_id)')
      .eq('submissions.recruiter_id', userId).in('status', ['scheduled', 'confirmed', 'completed']).not('scheduled_at', 'is', null)
      .lt('scheduled_at', nowIso).gte('scheduled_at', new Date(now - 60 * DAY_MS).toISOString()),
    db.from('interview_feedback').select('interview_id').eq('evaluator_id', userId),
    db.from('interview_nachgespraeche').select('interview_id').eq('recruiter_id', userId),
    db.from('offers').select('id, submission_id, candidate_id, job_id, status, response_due, candidate_response, accept_reported_at, counter_offer_at, candidate_reminder_due_at, callback_requested_at, callback_done_at')
      .eq('recruiter_id', userId).in('status', ['with_recruiter', 'considering', 'accept_reported', 'countered']),
    db.from('offers').select('submission_id').eq('recruiter_id', userId),
    // source gibt es erst mit 20261204120000; ohne die Spalte liefert die Abfrage einen Fehler und es gibt keine System-Aufgaben
    db.from('recruiter_tasks').select('id, title, description, submission_id, candidate_id, due_at, created_at, priority').eq('recruiter_id', userId)
      .eq('status', 'pending').eq('source', 'system').not('submission_id', 'is', null),
    db.from('notifications').select('id, type, title, message, related_type, related_id, created_at').eq('user_id', userId)
      .eq('is_read', false).in('type', RECRUITER_BELL).gte('created_at', sinceIso),
  ]);
  const subs = (subsR.data ?? []) as any[];
  const offers = (offR.data ?? []) as any[];
  const subIds = subs.map((s) => s.id);
  const [jobs, cands, nudges] = await Promise.all([
    inIds(db, 'jobs', 'id, title, status, pause_until, closed_at', 'id', [...subs.map((s) => s.job_id), ...offers.map((o) => o.job_id)]),
    inIds(db, 'candidates', 'id, full_name', 'id', [...subs.map((s) => s.candidate_id), ...offers.map((o) => o.candidate_id)]),
    inIds(db, 'candidate_activity_log', 'related_submission_id, created_at, metadata', 'related_submission_id', subIds)
      .then((rows) => rows.filter((l) => l?.metadata?.kind === 'client_nudge')),
  ]);
  return deriveRecruiterMailTasks({
    now, subs, jobs, cands, nudges, offers,
    interviews: (ivR.data ?? []) as any[],
    myFeedback: ((fbR.data ?? []) as any[]).map((r) => r.interview_id),
    nach: ((nachR.data ?? []) as any[]).map((r) => r.interview_id),
    offeredSubs: ((offAllR.data ?? []) as any[]).map((r) => r.submission_id),
    tasks: tasksR.error ? [] : ((tasksR.data ?? []) as any[]),
    bell: (bellR.data ?? []) as any[],
  }, lang);
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

/** Diese Admin-Hinweise kommen schon als eigene Mail. */
export const ADMIN_BELL_SKIP = ['engagement_requested_admin', 'contract_case', 'client_access_held', 'client_access_failed', 'framework_conflict'];

export function adminBellToMail(n: any): MailTask {
  const ziel = hinweisZiel(n, 'admin');
  return {
    key: `a:n:${n.id}`,
    title: String(n.title ?? ''),
    detail: n.message ? String(n.message) : null,
    link: ziel && 'pfad' in ziel ? ziel.pfad : '/admin',
    urgent: false,
    at: n.created_at,
    action: null,
  };
}

export async function adminMailTasks(db: SupabaseClient, userId: string, sinceIso: string): Promise<MailTask[]> {
  const { data } = await db.from('notifications').select('id, type, title, message, related_type, related_id, created_at')
    .eq('user_id', userId).eq('is_read', false).gte('created_at', sinceIso).order('created_at', { ascending: true }).limit(200);
  return ((data ?? []) as any[]).filter((n) => !ADMIN_BELL_SKIP.includes(String(n.type))).map(adminBellToMail);
}
