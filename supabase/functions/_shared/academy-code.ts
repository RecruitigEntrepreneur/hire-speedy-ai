import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { checkLimits, type LimitRule } from './intake-limits.ts';
import { sendIntakeMail, layout, esc } from './intake-mail.ts';
import { isPlausibleEmail, maskEmail } from './domain.ts';
import { must, dbError } from './recruiter-onboarding-service.ts';
import { CODE_LENGTH, CODE_PATTERN, storeCode, redeemCode, type SessionDeps } from './login-code.ts';

/**
 * Anmeldung der Akademie per Code (16.12.2026, Marko: „fixe das, dass wir live direkt richtig testen können“).
 *
 * Bisher verschickte Supabase selbst die Mail (signInWithOtp). Live kam darin nur ein Link, auf Englisch, vom
 * Standard-Absender. Jetzt läuft die Akademie über denselben Kern wie Kunden und Headhunter (login-code.ts): eigener
 * sechsstelliger Code, eigene Mail über den bestätigten Absender, Sitzung nach der Prüfung.
 *
 * Zwei Wege wie auf der Seite:
 *   mit Name  („Akademie starten“)  → gibt es zur Adresse kein Konto, wird ein Akademie-Konto angelegt
 *                                     (account_type=academy: der Trigger handle_new_user vergibt keine Plattform-Rolle)
 *   ohne Name („Anmelden“)          → es wird nie ein Konto angelegt; unbekannte Adresse meldet `unbekannt`
 * Ein bestehendes Konto (auch Kunde oder Headhunter) bleibt unverändert und bekommt nur den Code.
 * Eigener Schlüssel: ein Akademie-Code öffnet weder die Kunden- noch die Headhunter-Anmeldung.
 */

export const ACADEMY_CODE_KEY = 'academy_code';

const sendRules = (email: string, ip: string | null): LimitRule[] => [
  { zweck: 'akademie-code-senden', scope: 'email', key: email, limit: 4,  windowSeconds: 15 * 60 },
  { zweck: 'akademie-code-senden', scope: 'ip',    key: ip,    limit: 20, windowSeconds: 15 * 60 },
];
const verifyRules = (email: string, ip: string | null): LimitRule[] => [
  { zweck: 'akademie-code-eingabe', scope: 'email', key: email, limit: 30  },
  { zweck: 'akademie-code-eingabe', scope: 'ip',    key: ip,    limit: 100 },
];

const liveDeps = (): SessionDeps => ({ fetch: (input, init) => globalThis.fetch(input, init), env: key => Deno.env.get(key) });
const exactIlike = (value: string) => value.replace(/[\\%_]/g, m => `\\${m}`);
const alreadyRegistered = (error: { code?: string; message?: string }) =>
  error.code === 'email_exists' || /already|exists|registered/i.test(error.message ?? '');

function adresse(roh: unknown): string {
  const email = String(roh ?? '').trim().toLowerCase();
  must(isPlausibleEmail(email), 'Das sieht nicht nach einer E-Mail-Adresse aus.');
  return email;
}

/** Konto zur Adresse über das Profil, ohne etwas anzulegen. (generateLink würde ein fehlendes Konto anlegen.) */
async function findKonto(db: SupabaseClient, email: string): Promise<{ id: string; name: string } | null> {
  const { data, error } = await db.from('profiles').select('user_id,full_name').ilike('email', exactIlike(email)).limit(1).maybeSingle();
  dbError(error);
  return data ? { id: data.user_id as string, name: String(data.full_name ?? '').trim() } : null;
}

export async function sendAcademyCode(db: SupabaseClient, body: { email?: unknown; name?: unknown; ip: string | null }) {
  const email = adresse(body.email);
  const name = String(body.name ?? '').trim().slice(0, 120);
  const limit = await checkLimits(db, sendRules(email, body.ip));
  if (!limit.allowed) {
    const uhr = limit.retryAt?.toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
    must(false, uhr
      ? `Gerade wurden mehrere Codes angefordert. Ein neuer Code ist ab ${uhr} Uhr möglich. Ein schon erhaltener Code gilt weiter.`
      : 'Gerade wurden mehrere Codes angefordert. Versuch es in einigen Minuten noch einmal.', 'rate_limited');
  }

  let konto = await findKonto(db, email);
  if (!konto) {
    if (!name) return { sent: false, unbekannt: true };
    const created = await db.auth.admin.createUser({ email, email_confirm: false, user_metadata: { full_name: name, account_type: 'academy' } });
    if (created.data?.user) konto = { id: created.data.user.id, name };
    else {
      if (created.error && !alreadyRegistered(created.error)) console.error('[academy-code] Konto nicht angelegt', created.error.status ?? '');
      must(created.error && alreadyRegistered(created.error), 'Das hat gerade nicht geklappt. Versuch es gleich noch einmal.', 'upstream_error');
      // Konto ohne Profil: nachschlagen (es gibt das Konto, generateLink legt hier nichts an).
      const link = await db.auth.admin.generateLink({ type: 'magiclink', email });
      must(!link.error && link.data?.user, 'Das hat gerade nicht geklappt. Versuch es gleich noch einmal.', 'upstream_error');
      konto = { id: link.data.user.id, name };
    }
  }

  const code = await storeCode(db, konto.id, email, ACADEMY_CODE_KEY);
  must(code, 'Der Code konnte nicht erzeugt werden. Versuch es gleich noch einmal.', 'upstream_error');
  const vorname = (konto.name || name).split(/\s+/)[0] ?? '';
  const result = await sendIntakeMail(db, {
    to: email,
    subject: `${code} ist dein Code für die Matchunt Akademie`,
    template: 'academy_login_code',
    html: layout({
      preheader: `Dein Code: ${code}`,
      heading: 'Dein Code für die Akademie',
      body: `<p style="margin:0 0 16px 0;">Hallo${vorname ? ' ' + esc(vorname) : ''},</p>
        <p style="margin:0 0 20px 0;">mit diesem Code geht es weiter in die Matchunt Akademie:</p>
        <div style="font-size:34px;font-weight:700;letter-spacing:10px;padding:18px 0;color:#111827;">${esc(code)}</div>
        <p style="margin:12px 0 0 0;">Der Code gilt eine Stunde. Danach holst du dir auf der Seite einfach einen neuen.</p>`,
      footnote: 'Du hast keinen Code angefordert? Dann ignorier diese Nachricht. Gib den Code nicht weiter.',
    }),
    meta: { user_id: konto.id },
  });
  must(result.sent, 'Der Code konnte nicht verschickt werden. Versuch es gleich noch einmal.', 'upstream_error');
  return { sent: true, masked_email: maskEmail(email), code_length: CODE_LENGTH };
}

const FALSCH = 'Der Code stimmt nicht oder ist abgelaufen. Schau noch einmal nach oder lass dir einen neuen schicken.';

export async function verifyAcademyCode(db: SupabaseClient, body: { email?: unknown; code?: unknown; ip: string | null }, deps: SessionDeps = liveDeps()) {
  const email = adresse(body.email);
  const code = String(body.code ?? '').replace(/\s+/g, '');
  must(CODE_PATTERN.test(code), 'Gib bitte den sechsstelligen Code aus der E-Mail ein.');
  must(deps.env('SUPABASE_URL') && deps.env('SUPABASE_ANON_KEY'), 'Die Anmeldung ist noch nicht eingerichtet.', 'not_deployed');
  const limit = await checkLimits(db, verifyRules(email, body.ip));
  must(limit.allowed, 'Zu viele Versuche. Warte einen Moment und lass dir dann einen neuen Code schicken.', 'rate_limited');
  // Ohne Konto gibt es nichts zu prüfen (und generateLink in redeemCode würde eines anlegen).
  must(await findKonto(db, email), FALSCH);
  const result = await redeemCode(db, email, code, ACADEMY_CODE_KEY, deps);
  if (result.ok) return result.session;
  must(result.failure !== 'exhausted', 'Zu oft falsch eingegeben. Lass dir bitte einen neuen Code schicken.');
  must(result.failure !== 'wrong', FALSCH);
  must(false, 'Das hat gerade nicht geklappt. Lass dir bitte einen neuen Code schicken.', 'upstream_error');
}
