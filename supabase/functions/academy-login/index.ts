import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { preflight, json, fail, clientIp } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { must, WorkflowError } from '../_shared/recruiter-onboarding-service.ts';
import { sendAcademyCode, verifyAcademyCode } from '../_shared/academy-code.ts';

/**
 * academy-login — Anmeldung der Akademie per Code (<domain>/akademie/einstieg und /akademie/auth).
 * Ohne Sitzung: Code anfordern (`code`, mit `name` wird bei Bedarf ein Akademie-Konto angelegt) und Code prüfen
 * (`verify`, gibt die Sitzung zurück). Logik, Grenzen und Mail: _shared/academy-code.ts.
 */
serve(async req => {
  const pre = preflight(req); if (pre) return pre;
  try {
    must(req.method === 'POST', 'Bitte POST verwenden.');
    const body = await req.json().catch(() => ({}));
    const db = serviceClient();
    if (body.action === 'code') return json(await sendAcademyCode(db, { email: body.email, name: body.name, ip: clientIp(req) }));
    if (body.action === 'verify') return json(await verifyAcademyCode(db, { email: body.email, code: body.code, ip: clientIp(req) }));
    must(false, 'Unbekannte Aktion.');
  } catch (e) {
    if (e instanceof WorkflowError) return fail(e.reason, e.message);
    console.error('[academy-login] Fehler', e instanceof Error ? e.name : 'unknown');
    return fail('upstream_error', 'Das hat gerade nicht geklappt. Versuch es gleich noch einmal.');
  }
});
