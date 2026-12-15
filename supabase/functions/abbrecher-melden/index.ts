import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { fail, json, preflight } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { isServiceRole } from '../_shared/admin-auth.ts';
import { getPublicAppUrl } from '../_shared/app-url.ts';
import { teamsMelden } from '../_shared/teams.ts';

/**
 * abbrecher-melden — alle 5 Minuten per Cron (01.12.2026).
 * Trägt neue Abbrecher als „erkannt“ ein (Datenbank-Funktion abbrecher_neu_erkennen) und meldet
 * die mit Kontakt in Teams. Schickt KEINE Mail an Abbrecher; das geht nur von Hand im Admin.
 */
const CRON_TOKEN_NAME = 'abbrecher-melden';

const SCHRITT: Record<string, string> = {
  start: 'Start', code: 'Code', stelle: 'Stelle', kontakt: 'Kontakt', paket: 'Paket', anfragen: 'Anfragen',
};
const QUELLE: Record<string, string> = {
  linkedin: 'LinkedIn', google: 'Google', empfehlung: 'Empfehlung', nachricht: 'Nachricht/Mail',
  veranstaltung: 'Veranstaltung', ki: 'KI-Assistent', kampagne: 'Kampagne', persoenlich: 'persönlichen Link', direkt: 'direkt',
};

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const db = serviceClient();
    if (!isServiceRole(req)) {
      const token = req.headers.get('x-cron-token');
      if (!token || token.length < 32) return fail('not_allowed', 'Nicht erlaubt.');
      const { data: ok, error } = await db.rpc('cron_token_valid', { _name: CRON_TOKEN_NAME, _token: token });
      if (error || ok !== true) return fail('not_allowed', 'Nicht erlaubt.');
    }

    const { data, error } = await db.rpc('abbrecher_neu_erkennen');
    if (error) throw error;
    const neu = (data ?? []) as Array<{ id: string; firma: string | null; titel: string | null; schritt: string; quelle: string; kontakt: boolean; telefon: boolean; ist_test: boolean }>;

    let gemeldet = 0;
    for (const a of neu) {
      if (!a.kontakt || a.ist_test) continue;
      const ok = await teamsMelden(
        'Abbrecher in der Aufnahme',
        [
          [a.firma ?? 'Firma unbekannt', a.titel].filter(Boolean).join(' · '),
          `aufgehört bei „${SCHRITT[a.schritt] ?? a.schritt}“ · über ${QUELLE[a.quelle] ?? a.quelle}${a.telefon ? ' · Telefon vorhanden' : ''}`,
        ],
        { label: 'Im Admin öffnen', url: `${getPublicAppUrl()}/admin/intakes/${a.id}` },
      );
      if (ok) gemeldet += 1;
    }
    return json({ ok: true, erkannt: neu.length, gemeldet });
  } catch (e) {
    console.error('[abbrecher-melden]', e);
    return fail('internal_error', 'Abbrecher konnten nicht geprüft werden.');
  }
});
