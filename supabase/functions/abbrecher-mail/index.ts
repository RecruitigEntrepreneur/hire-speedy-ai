import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { fail, json, preflight } from '../_shared/http.ts';
import { serviceClient, issueDraftToken } from '../_shared/intake-core.ts';
import { requireAdmin } from '../_shared/admin-auth.ts';
import { sendIntakeMail, layout, esc } from '../_shared/intake-mail.ts';
import { intakeResumeUrl } from '../_shared/app-url.ts';

/**
 * abbrecher-mail — Mail an einen Abbrecher, NUR auf Knopfdruck im Admin (01.12.2026).
 * Marko: Wir rufen oft vorher an, deshalb nie automatisch.
 * Der Text kommt bearbeitet aus dem Admin; „{link}“ wird zum Knopf mit frischem Zugang (14 Tage).
 * Antworten gehen an den Admin, der sendet. Danach Vermerk „Mail gesendet“ im Verlauf.
 */
serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const db = serviceClient();
    const admin = await requireAdmin(req, db);
    if (!admin.ok || !admin.userId) return fail('not_allowed', admin.message ?? 'Nur für Admins.');

    const body = await req.json().catch(() => ({}));
    const draftId = String(body?.draft_id ?? '');
    const betreff = String(body?.betreff ?? '').trim().slice(0, 200);
    const text = String(body?.text ?? '').trim().slice(0, 6000);
    if (!/^[0-9a-f-]{36}$/i.test(draftId) || !betreff || !text) return fail('invalid_request', 'Betreff und Text fehlen.');

    const { data: d, error } = await db.from('intake_drafts')
      .select('id, contact_email, contact_name, review_state, link_id, title, built')
      .eq('id', draftId).maybeSingle();
    if (error || !d) return fail('not_found', 'Aufnahme nicht gefunden.');
    if (!['not_submitted', 'changes_requested'].includes(d.review_state)) {
      return fail('conflict', 'Diese Aufnahme ist schon abgeschickt.');
    }
    let empfaenger = d.contact_email as string | null;
    let name = d.contact_name as string | null;
    if (!empfaenger && d.link_id) {
      const { data: l } = await db.from('intake_links').select('prefill').eq('id', d.link_id).maybeSingle();
      empfaenger = (l?.prefill as Record<string, string> | null)?.contact_email ?? null;
      name ??= (l?.prefill as Record<string, string> | null)?.contact_name ?? null;
    }
    if (!empfaenger) return fail('invalid_request', 'Keine E-Mail-Adresse bekannt.');

    const issued = await issueDraftToken(db, { draftId, origin: 'admin', recipientEmail: empfaenger, recipientName: name, createdBy: admin.userId, note: 'Abbrecher zurückholen', days: 14 });
    if ('error' in issued) return fail('internal_error', 'Zugang konnte nicht erstellt werden.');
    const url = intakeResumeUrl(issued.token);

    // Absätze aus dem Text; „{link}“ markiert die Stelle des Knopfs (sonst Knopf am Ende).
    const [vor, nach] = text.includes('{link}') ? text.split('{link}', 2) : [text, ''];
    const absaetze = (t: string) => t.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
      .map((p) => `<p style="margin:0 0 16px 0;">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

    const html = layout({
      lang: 'de',
      preheader: betreff,
      heading: betreff,
      body: absaetze(vor),
      cta: { label: 'Anfrage fortsetzen', url },
      after: absaetze(nach),
      footnote: 'Der Link ist 14 Tage gültig. Sie möchten keine weiteren Nachrichten zu dieser Anfrage? Antworten Sie kurz auf diese Mail.',
    });

    const sent = await sendIntakeMail(db, {
      to: empfaenger,
      subject: betreff,
      html,
      template: 'abbrecher_zurueckholen',
      replyTo: admin.email ?? undefined,
      meta: { draft_id: draftId, von: admin.userId },
    });

    await db.from('intake_followups').insert({
      draft_id: draftId, art: 'mail', status: 'mail_gesendet', text: betreff, von: admin.userId,
    });

    return json({ ok: true, gesendet: sent.sent, fehler: sent.error ?? null });
  } catch (e) {
    console.error('[abbrecher-mail]', e);
    return fail('internal_error', 'Mail konnte nicht gesendet werden.');
  }
});
