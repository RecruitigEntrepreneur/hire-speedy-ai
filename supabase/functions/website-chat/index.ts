import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { fail, json, preflight } from '../_shared/http.ts';
import { serviceClient } from '../_shared/intake-core.ts';
import { requireAdmin } from '../_shared/admin-auth.ts';
import { hashKey } from '../_shared/tokens.ts';
import { sendIntakeMail, layout, esc } from '../_shared/intake-mail.ts';
import { getPublicAppUrl } from '../_shared/app-url.ts';
import { teamsMelden } from '../_shared/teams.ts';

/**
 * website-chat — Chat auf der Website (Etappe D, 01.12.2026). Ohne Login.
 * Besucher: „senden“ und „lesen“ mit einer Zufallskennung aus ihrem Browser (kein Name nötig).
 * Admin: „antworten“; hat der Besucher eine E-Mail hinterlassen, geht die Antwort zusätzlich per Mail raus.
 * Teams erfährt nur, DASS geschrieben wurde (keine Inhalte). Chats werden nach 180 Tagen gelöscht.
 */
const KENNUNG = /^[A-Za-z0-9_-]{24,64}$/;
const gueltigeMail = (e: string) => /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(e);

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const db = serviceClient();
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? '');

    // ------------------------------------------------------------- Admin: antworten
    if (action === 'antworten') {
      const admin = await requireAdmin(req, db);
      if (!admin.ok || !admin.userId) return fail('not_allowed', admin.message ?? 'Nur für Admins.');
      const chatId = String(body?.chat_id ?? '');
      const text = String(body?.text ?? '').trim().slice(0, 2000);
      if (!/^[0-9a-f-]{36}$/i.test(chatId) || !text) return fail('invalid_request', 'Text fehlt.');
      const { data: chat } = await db.from('website_chats').select('id, email, name, sprache').eq('id', chatId).maybeSingle();
      if (!chat) return fail('not_found', 'Chat nicht gefunden.');
      await db.from('website_chat_nachrichten').insert({ chat_id: chatId, von: 'team', text, von_user: admin.userId });
      await db.from('website_chats').update({ letzte_at: new Date().toISOString() }).eq('id', chatId);
      let gemailt = false;
      if (chat.email && gueltigeMail(chat.email)) {
        const r = await sendIntakeMail(db, {
          to: chat.email,
          subject: 'Antwort von Matchunt auf Ihre Nachricht',
          template: 'website_chat_antwort',
          replyTo: admin.email ?? undefined,
          html: layout({
            lang: 'de',
            preheader: text.slice(0, 90),
            heading: 'Antwort auf Ihre Nachricht',
            body: `<p style="margin:0 0 16px 0;">${chat.name ? `Guten Tag ${esc(chat.name)},` : 'Guten Tag,'}</p>`
              + text.split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px 0;">${esc(p).replace(/\n/g, '<br>')}</p>`).join(''),
            cta: { label: 'Zur Website', url: getPublicAppUrl() },
            footnote: 'Sie können einfach auf diese Mail antworten.',
          }),
          meta: { chat_id: chatId },
        });
        gemailt = r.sent;
      }
      return json({ ok: true, gemailt });
    }

    // ------------------------------------------------------------- Besucher
    const kennung = String(body?.kennung ?? '');
    if (!KENNUNG.test(kennung)) return fail('invalid_request', 'Ungültige Kennung.');
    const kennungHash = await hashKey(kennung);

    if (action === 'lesen') {
      const { data: chat } = await db.from('website_chats').select('id').eq('kennung_hash', kennungHash).maybeSingle();
      if (!chat) return json({ nachrichten: [] });
      const { data } = await db.from('website_chat_nachrichten').select('von, text, created_at')
        .eq('chat_id', chat.id).order('created_at', { ascending: true }).limit(100);
      return json({ nachrichten: (data ?? []).map((m) => ({ von: m.von, text: m.text, zeit: m.created_at })) });
    }

    if (action === 'senden') {
      const text = String(body?.text ?? '').trim().slice(0, 2000);
      if (!text) return fail('invalid_request', 'Bitte eine Nachricht eingeben.');
      const email = String(body?.email ?? '').trim().slice(0, 200);
      const name = String(body?.name ?? '').trim().slice(0, 120) || null;
      const seite = String(body?.seite ?? '').replace(/[?#].*$/, '').slice(0, 200) || null;
      const sprache = String(body?.sprache ?? '').slice(0, 8) || null;

      let { data: chat } = await db.from('website_chats').select('id, letzte_at, email').eq('kennung_hash', kennungHash).maybeSingle();
      if (chat) {
        const { count } = await db.from('website_chat_nachrichten').select('id', { count: 'exact', head: true })
          .eq('chat_id', chat.id).eq('von', 'besucher').gte('created_at', new Date(Date.now() - 3_600_000).toISOString());
        if ((count ?? 0) >= 20) return fail('rate_limited', 'Bitte etwas später wieder schreiben.');
      } else {
        const { data: neu, error } = await db.from('website_chats').insert({
          kennung_hash: kennungHash, name, email: email && gueltigeMail(email) ? email : null, seite, sprache,
        }).select('id, letzte_at, email').single();
        if (error) throw error;
        chat = neu;
      }
      const ruhig = Date.now() - new Date(chat!.letzte_at).getTime() > 30 * 60_000;
      await db.from('website_chat_nachrichten').insert({ chat_id: chat!.id, von: 'besucher', text });
      await db.from('website_chats').update({
        letzte_at: new Date().toISOString(), status: 'offen',
        ...(email && gueltigeMail(email) && !chat!.email ? { email } : {}),
        ...(name ? { name } : {}),
      }).eq('id', chat!.id);
      const { count: alle } = await db.from('website_chat_nachrichten').select('id', { count: 'exact', head: true }).eq('chat_id', chat!.id);
      if ((alle ?? 0) <= 1 || ruhig) {
        await teamsMelden('Neue Nachricht im Website-Chat', [seite ? `auf „${seite}“` : 'auf der Website'],
          { label: 'Im Admin antworten', url: `${getPublicAppUrl()}/admin/website?reiter=chat` });
      }
      return json({ ok: true });
    }

    return fail('invalid_request', 'Unbekannte Aktion.');
  } catch (e) {
    console.error('[website-chat]', e);
    return fail('internal_error', 'Die Nachricht konnte nicht gesendet werden.');
  }
});
