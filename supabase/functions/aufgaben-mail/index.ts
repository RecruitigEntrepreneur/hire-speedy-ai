// Aufgaben-Mail (04.12.2026, Marko): alle 15 Minuten (pg_cron) bekommt jeder Kunde, Headhunter und Admin
// eine Mail, wenn seit dem letzten Lauf neue Aufgaben für ihn entstanden sind – mehrere in einer Mail.
// Jede Aufgabe höchstens einmal (task_mail_log). Wer neu dazukommt, bekommt das schon Offene nicht
// nachgeschickt (task_mail_users). Abstellen: task_mail_settings.enabled = false (Einstellungen).
//
//   Cron:   POST mit x-cron-token (private.cron_token_for('aufgaben-mail'))
//   Admin:  POST mit Anmeldung, { mode: 'dry' }        → was jetzt rausginge, ohne zu senden oder zu merken
//           POST mit Anmeldung, { mode: 'test', audience } → Beispiel-Mail an sich selbst
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { fail, json, preflight } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { authUser, interviewFailure } from '../_shared/interview-service.ts';
import { sendIntakeMail } from '../_shared/intake-mail.ts';
import { getPublicAppUrl } from '../_shared/app-url.ts';
import { languageOfUser } from '../_shared/recipient-language.ts';
import { planMail, renderTaskMail, type Audience, type MailTask } from '../_shared/aufgaben-mail-view.ts';
import { adminMailTasks, clientMailTasks, isOnlyViewer, recruiterMailTasks } from '../_shared/aufgaben-mail-quellen.ts';

const CRON_TOKEN_NAME = 'aufgaben-mail';
const DAY_MS = 86_400_000;
const AUDIENCE_OF: Record<string, Audience> = { client: 'client', recruiter: 'recruiter', admin: 'admin' };

interface RunResult { users: number; mailed: number; tasksMailed: number; seeded: number; errors: string[]; dry?: unknown[] }

async function profileOf(db: SupabaseClient, userId: string): Promise<{ email: string | null; first: string | null }> {
  const { data } = await db.from('profiles').select('email, full_name').eq('user_id', userId).maybeSingle();
  let email = (data as any)?.email ?? null;
  if (!email) {
    const { data: u } = await db.auth.admin.getUserById(userId);
    email = u?.user?.email ?? null;
  }
  const first = String((data as any)?.full_name ?? '').trim().split(/\s+/)[0] || null;
  return { email, first };
}

async function knownKeys(db: SupabaseClient, userId: string): Promise<Set<string>> {
  const { data } = await db.from('task_mail_log').select('task_key').eq('user_id', userId).limit(5000);
  return new Set(((data ?? []) as any[]).map((r) => String(r.task_key)));
}

async function remember(db: SupabaseClient, userId: string, audience: Audience, tasks: MailTask[], mailed: boolean) {
  if (!tasks.length) return;
  const nowIso = new Date().toISOString();
  const rows = tasks.map((x) => ({ user_id: userId, task_key: x.key, audience, title: x.title.slice(0, 200), mailed_at: mailed ? nowIso : null, silent: !mailed }));
  const { error } = await db.from('task_mail_log').upsert(rows, { onConflict: 'user_id,task_key', ignoreDuplicates: true });
  if (error) throw new Error(`task_mail_log: ${error.message}`);
}

async function tasksFor(db: SupabaseClient, audience: Audience, userId: string, lang: any, now: number, sinceIso: string): Promise<MailTask[]> {
  if (audience === 'client') return (await isOnlyViewer(db, userId)) ? [] : clientMailTasks(db, userId, lang, now);
  if (audience === 'recruiter') return recruiterMailTasks(db, userId, lang, now, sinceIso);
  return adminMailTasks(db, userId, sinceIso);
}

async function run(db: SupabaseClient, opts: { dry: boolean; onlyUser: string | null }): Promise<RunResult> {
  const now = Date.now();
  const appUrl = getPublicAppUrl();
  const out: RunResult = { users: 0, mailed: 0, tasksMailed: 0, seeded: 0, errors: [], dry: opts.dry ? [] : undefined };

  let rolesQ = db.from('user_roles').select('user_id, role');
  if (opts.onlyUser) rolesQ = rolesQ.eq('user_id', opts.onlyUser);
  const [{ data: roles, error: rErr }, { data: started }, { data: off }] = await Promise.all([
    rolesQ,
    db.from('task_mail_users').select('user_id, audience, started_at'),
    db.from('task_mail_settings').select('user_id').eq('enabled', false),
  ]);
  if (rErr) throw new Error(`user_roles: ${rErr.message}`);
  const startedAt = new Map(((started ?? []) as any[]).map((r) => [`${r.user_id}:${r.audience}`, String(r.started_at)]));
  const disabled = new Set(((off ?? []) as any[]).map((r) => String(r.user_id)));
  const jobs = ((roles ?? []) as any[])
    .filter((r) => AUDIENCE_OF[String(r.role)])
    .map((r) => ({ userId: String(r.user_id), audience: AUDIENCE_OF[String(r.role)] }));

  const work = async ({ userId, audience }: { userId: string; audience: Audience }) => {
    out.users += 1;
    try {
      const since = startedAt.get(`${userId}:${audience}`) ?? null;
      const begun = !!since;
      // Glocke: nur seit Beginn (höchstens 14 Tage zurück); beim ersten Lauf die letzten 3 Tage still merken
      const sinceIso = new Date(Math.max(since ? Date.parse(since) : now - 3 * DAY_MS, now - 14 * DAY_MS)).toISOString();
      const lang = await languageOfUser(db, userId);
      const [tasks, known] = await Promise.all([tasksFor(db, audience, userId, lang, now, sinceIso), knownKeys(db, userId)]);
      const plan = planMail(known, begun, !disabled.has(userId), tasks);
      if (opts.dry) {
        (out.dry as unknown[]).push({ userId, audience, begun, open: tasks.length, wouldSeed: plan.seed.length, wouldSend: plan.send.map((x) => x.title) });
        return;
      }
      if (!begun) {
        const { error } = await db.from('task_mail_users').upsert({ user_id: userId, audience, started_at: new Date(now).toISOString() }, { onConflict: 'user_id,audience', ignoreDuplicates: true });
        if (error) throw new Error(`task_mail_users: ${error.message}`);
      }
      if (plan.seed.length) { await remember(db, userId, audience, plan.seed, false); out.seeded += plan.seed.length; }
      if (!plan.send.length) return;
      const who = await profileOf(db, userId);
      if (!who.email) { out.errors.push(`${userId}: keine E-Mail`); return; }
      const mail = renderTaskMail({ audience, lang, firstName: who.first, tasks: plan.send, appUrl, logoUrl: `${appUrl}/favicon-96x96.png` });
      const keys = plan.send.map((x) => x.key).sort().join('|');
      const res = await sendIntakeMail(db, {
        to: who.email, subject: mail.subject, html: mail.html, template: `task_mail_${audience}`,
        meta: { user_id: userId, audience, task_keys: plan.send.map((x) => x.key) },
        idempotencyKey: `aufgaben-${userId}-${await hash(keys)}`,
      });
      if (!res.sent) { out.errors.push(`${userId}: ${res.error ?? 'nicht gesendet'}`); return; }
      await remember(db, userId, audience, plan.send, true);
      out.mailed += 1;
      out.tasksMailed += plan.send.length;
    } catch (e) {
      out.errors.push(`${userId}/${audience}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  // Vier gleichzeitig: Kunden-Aufgaben brauchen je Person mehrere Abfragen
  const queue = [...jobs];
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
    while (queue.length) await work(queue.shift()!);
  }));

  if (!opts.dry && !opts.onlyUser) {
    await db.from('task_mail_log').delete().lt('seen_at', new Date(now - 180 * DAY_MS).toISOString());
  }
  return out;
}

async function hash(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const SAMPLE: Record<Audience, MailTask[]> = {
  client: [
    { key: 'k:beispiel-1', title: 'Neuen Kandidaten prüfen', detail: 'PR-2C3D4E · Senior Controller', link: '/dashboard/aufgaben', urgent: false, at: '2026-12-04T08:00:00Z', action: 'Kandidat ansehen',
      card: { heading: 'PR-2C3D4E', sub: 'für: Senior Controller (m/w/d)', facts: ['Senior', '8 Jahre', '70–80 Tsd.'], chip: { text: 'im Budget', tone: 'good' }, quote: { by: 'Ihr Headhunter', text: 'Will mehr Verantwortung, kennt Konzernreporting aus der Praxis.' } } },
    { key: 'k:beispiel-2', title: 'Feedback zum Interview geben', detail: 'Alex Beispiel · Senior Controller', link: '/dashboard/aufgaben', urgent: true, at: '2026-12-03T14:00:00Z', action: 'Feedback geben' },
  ],
  recruiter: [
    { key: 'h:beispiel-1', title: 'Nachgespräch mit Alex führen', detail: 'Alex Beispiel · Senior Controller', link: '/recruiter', urgent: false, at: '2026-12-04T08:00:00Z', action: 'Nachgespräch eintragen' },
  ],
  admin: [
    { key: 'a:beispiel-1', title: 'Rechnung prüfen und freigeben', detail: 'Beispiel GmbH · Frist in 10 Werktagen', link: '/admin/besetzungen?reiter=rechnungen', urgent: false, at: '2026-12-04T08:00:00Z' },
    { key: 'a:beispiel-2', title: 'Neue Jobaufnahme', detail: 'Muster AG · Head of Finance', link: '/admin', urgent: false, at: '2026-12-04T09:00:00Z' },
  ],
};

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    if (req.method !== 'POST') return fail('invalid_request', 'Bitte POST verwenden.');
    const db = serviceClient();
    const token = req.headers.get('x-cron-token');
    if (token) {
      const { data: valid, error } = await db.rpc('cron_token_valid', { _name: CRON_TOKEN_NAME, _token: token });
      if (error || valid !== true) return fail('not_allowed', 'Schlüssel ungültig.');
      return json(await run(db, { dry: false, onlyUser: null }));
    }

    // Von Hand nur für Admins: Probelauf ohne Versand oder Beispiel-Mail an sich selbst
    const user = await authUser(req);
    const { data: isAdmin } = await db.rpc('has_role', { _user_id: user.id, _role: 'admin' });
    if (isAdmin !== true) return fail('not_allowed', 'Nur für Admins.');
    const body = await req.json().catch(() => ({}));
    if (body?.mode === 'test') {
      const audience: Audience = AUDIENCE_OF[String(body?.audience)] ?? 'client';
      const appUrl = getPublicAppUrl();
      const who = await profileOf(db, user.id);
      if (!who.email) return fail('invalid_request', 'Für dein Konto ist keine E-Mail hinterlegt.');
      const mail = renderTaskMail({ audience, lang: await languageOfUser(db, user.id), firstName: who.first, tasks: SAMPLE[audience], appUrl, logoUrl: `${appUrl}/favicon-96x96.png` });
      const res = await sendIntakeMail(db, { to: who.email, subject: `[Test] ${mail.subject}`, html: mail.html, template: `task_mail_test_${audience}`, meta: { user_id: user.id, test: true } });
      return json({ sent: res.sent, to: who.email, error: res.error ?? null });
    }
    const onlyUser = typeof body?.userId === 'string' && /^[0-9a-f-]{36}$/i.test(body.userId) ? body.userId : null;
    return json(await run(db, { dry: true, onlyUser }));
  } catch (e) {
    return interviewFailure(e);
  }
});
