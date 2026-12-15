import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { preflight, json, fail, clientIp, userAgent } from '../_shared/http.ts';
import { hashKey } from '../_shared/tokens.ts';
import { checkLimits, LIMITS } from '../_shared/intake-limits.ts';
import { normalizeDomain, isFreemailAddress, isPlausibleEmail } from '../_shared/domain.ts';
import {
  serviceClient, resolveDraft, touchDraft, logEvent, publicDraft, contractState, publicLink,
  publicPackages, inDays, DRAFT_DAYS, TOKEN_DAYS,
} from '../_shared/intake-core.ts';
import { callLanguage, rememberDraftLanguage, rowLanguage, withIntakeLang } from '../_shared/intake-language.ts';
import { applyOps, OPS_FELDER, type Op } from '../_shared/aufnahme-ops.ts';
import { ichVon, mitarbeitInfo, opsAusBody, rolleVon, werEintragen } from '../_shared/aufnahme-mitarbeit.ts';

/**
 * intake-draft — Laden und Autosave der Aufnahme. Ohne Login, per Entwurfs-Token.
 *
 * Anders als der bestehende Dashboard-Pfad meldet diese Function einen
 * Speicherfehler ausdruecklich zurueck. src/lib/intakeCapture.ts:56 faengt eine
 * fehlende Spalte ab und laesst den Insert still ohne die erweiterten Felder
 * durchlaufen — der Kunde sieht "Entwurf gespeichert" und findet beim
 * Fortsetzen ein leeres Briefing. Ein Gast hat kein Dashboard, in das er
 * ausweichen koennte; hier darf nichts still verschwinden.
 */

/** Nur diese Felder duerfen aus dem Browser gesetzt werden. Alles rund um
 *  Zustaende, Zuordnung, Freigabe und Vertrag ist ausgeschlossen. */
const CONTENT_FIELDS = [
  'built', 'answers', 'dyn', 'freelance', 'flexibility',
  'reveal_setup', 'intake_payload', 'skill_requirements',
] as const;

const TEXT_FIELDS = [
  'title',
  'contact_name', 'contact_email', 'contact_phone', 'contact_role',
  'company_name', 'company_legal_name', 'company_website',
  'company_street', 'company_postal_code', 'company_city', 'company_country',
  'company_vat_id', 'company_registration_number', 'company_size', 'company_industry',
  'billing_email',
] as const;

/** Herkunft der Anfrage (24.11.2026): Antwort auf „Wie sind Sie auf uns gekommen?“. */
const HERKUNFT = ['linkedin', 'google', 'empfehlung', 'nachricht', 'veranstaltung', 'ki', 'sonstiges'] as const;

/** Kampagnen-Quelle aus dem Website-Link: nur Kennungs-Zeichen, kurz. */
const quelleSauber = (raw: unknown) =>
  typeof raw === 'string' ? raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 80) || null : null;

/** Grobe Obergrenze gegen aufgeblaehte Payloads. 512 KB reichen fuer jedes
 *  reale Briefing um ein Vielfaches. */
const MAX_PAYLOAD_BYTES = 512 * 1024;

type DraftRowLike = Record<string, any>;

serve(withIntakeLang(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const body = await req.json().catch(() => ({}));
    const action = body?.action === 'patch' ? 'patch'
      : body?.action === 'recheck_company' ? 'recheck_company'
      : body?.action === 'grund' ? 'grund'
      : body?.action === 'kennung' ? 'kennung'
      : 'get';

    const supabase = serviceClient();
    const ip = clientIp(req);
    const ipHash = ip ? await hashKey(ip) : null;

    const found = await resolveDraft(supabase, body?.draft_token);
    if (!found.ok) return fail(found.reason!, found.message!);
    const draft = found.draft!;
    const tokenId = found.token?.id ?? null;

    // Ein abgeschlossener Vorgang wird nicht mehr bearbeitet.
    const locked = ['pending_admin', 'accepted', 'rejected'].includes(draft.review_state);

    // ---- Faden (01.12.2026) --------------------------------------------------
    // PostHog-Kennung der Website am Entwurf, nur wenn der Schalter „Faden“ an ist (Einwilligung prüft der Browser).
    if (action === 'kennung') {
      const kennung = String(body?.kennung ?? '');
      if (/^[A-Za-z0-9_-]{8,100}$/.test(kennung) && !draft.ph_kennung) {
        const { data: an } = await supabase.rpc('nutzung_faden_an');
        if (an === true) await supabase.from('intake_drafts').update({ ph_kennung: kennung }).eq('id', draft.id);
      }
      return json({ ok: true });
    }

    // ---- „Was hat gefehlt?“ (01.12.2026) -----------------------------------
    // Freiwillige Antwort beim Verlassen; erscheint im Admin beim Abbrecher. Zählt nicht als Aktivität.
    if (action === 'grund') {
      const GRUENDE = ['intern_klaeren', 'kosten_unklar', 'zu_viele_fragen', 'spaeter', 'anderes'];
      const grund = String(body?.grund ?? '');
      const text = String(body?.text ?? '').trim().slice(0, 300);
      if (!locked && GRUENDE.includes(grund)) {
        await supabase.from('intake_drafts')
          .update({ abbruch_grund: text ? `${grund}: ${text}` : grund, abbruch_grund_at: new Date().toISOString() })
          .eq('id', draft.id);
      }
      return json({ ok: true });
    }

    // ---- Begleitdaten (Link + Konditionen) --------------------------------
    let link: Record<string, any> | null = null;
    if (draft.link_id) {
      const { data } = await supabase.from('intake_links').select('*').eq('id', draft.link_id).maybeSingle();
      link = data ?? null;
    }
    // Sprache am Entwurf: was der Kunde im Menü gewählt hat (jeder Aufruf trägt
    // sie mit), sonst einmalig die des Links. Schreibt nur bei einer Änderung.
    await rememberDraftLanguage(supabase, draft, callLanguage(body) ?? (rowLanguage(draft) ? null : rowLanguage(link)));
    let ownerName: string | null = null;
    if (link?.owner_user_id) {
      const { data } = await supabase.from('profiles').select('full_name').eq('user_id', link.owner_user_id).maybeSingle();
      ownerName = data?.full_name ?? null;
    }
    // Uebersicht der drei Pakete fuer den Seitenkopf. Die Auswahl kommt
    // spaeter (intake-packages) -- die Transparenz gilt ab jetzt.
    const packages = await publicPackages(supabase);

    if (action === 'get') {
      await touchDraft(supabase, draft.id, {}, tokenId);
      return json({
        draft: publicDraft(draft, await contractState(supabase, draft.id)),
        link: link ? publicLink(link, ownerName) : null,
        packages,
        locked,
        mitarbeit: await mitarbeitInfo(supabase, draft, found.token),
      });
    }

    // ---- Firma neu pruefen ------------------------------------------------
    // Der Kunde hat fehlende Firmenangaben ergaenzt (Aufnahme, Schritt
    // "Pruefen und beauftragen"). Die Pruefung laeuft hier SYNCHRON, damit die
    // Seite sofort weiss, ob es weitergeht -- vorher lief sie nur einmal still
    // nach der E-Mail-Bestaetigung, und ein Befund erreichte den Kunden nie
    // (Live-Test 24.09.2026: Vertrag angehalten, Kunde ohne Ausweg).
    if (action === 'recheck_company') {
      if (locked) {
        return fail('conflict', 'Ihre Anfrage liegt bereits bei uns und kann nicht mehr geändert werden.');
      }
      const limit = await checkLimits(supabase, LIMITS.draftPatch(draft.id));
      if (!limit.allowed) return fail('rate_limited', 'Zu viele Versuche. Bitte kurz warten.');

      let ergebnis: Record<string, unknown> = {};
      try {
        const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/verify-company`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''}`,
          },
          body: JSON.stringify({ draft_id: draft.id }),
        });
        ergebnis = await res.json().catch(() => ({}));
      } catch (e) {
        console.warn('[intake-draft] verify-company:', e instanceof Error ? e.message : e);
      }
      const { data: fresh } = await supabase.from('intake_drafts').select('*').eq('id', draft.id).single();
      return json({
        draft: publicDraft(fresh ?? draft, await contractState(supabase, draft.id)),
        link: link ? publicLink(link, ownerName) : null,
        packages,
        locked: false,
        company: {
          state: (fresh ?? draft).company_state,
          critical_fields: Array.isArray(ergebnis.critical_fields) ? ergebnis.critical_fields : [],
        },
      });
    }

    // ---- Autosave ---------------------------------------------------------
    if (locked) {
      return fail('conflict',
        draft.review_state === 'pending_admin'
          ? 'Ihre Anfrage liegt bereits bei uns und kann nicht mehr geändert werden.'
          : 'Dieser Vorgang ist abgeschlossen.');
    }

    const limit = await checkLimits(supabase, LIMITS.draftPatch(draft.id));
    if (!limit.allowed) {
      return fail('rate_limited', 'Zu viele Speichervorgänge. Bitte kurz warten.');
    }

    const patchIn = { ...((body?.patch ?? {}) as Record<string, unknown>) };
    const ops: Op[] | null = opsAusBody(body?.ops);
    if (JSON.stringify(patchIn).length + JSON.stringify(ops ?? []).length > MAX_PAYLOAD_BYTES) {
      return fail('invalid_request', 'Die Aufnahme ist zu groß. Bitte kürzen Sie die Freitexte.');
    }

    // Eingeladene Kollegin (Rolle „beschreiben“): erst nach ihrer Bestätigung, und nur die Stelle.
    const ich = ichVon(draft, found.token);
    if (rolleVon(found.token) === 'beschreiben') {
      if (!ich.bestaetigt) return fail('not_allowed', 'Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse.');
      for (const k of Object.keys(patchIn)) {
        if (!(CONTENT_FIELDS as readonly string[]).includes(k) && k !== 'title' && k !== 'completeness') delete patchIn[k];
      }
    }
    // Mit Änderungen je Antwort kommen die großen Felder nicht mehr als Block.
    if (ops) for (const f of OPS_FELDER) delete patchIn[f];

    const update: Record<string, unknown> = {};

    for (const field of CONTENT_FIELDS) {
      if (field in patchIn) update[field] = patchIn[field] ?? null;
    }
    for (const field of TEXT_FIELDS) {
      if (field in patchIn) {
        const raw = patchIn[field];
        update[field] = typeof raw === 'string' ? raw.trim().slice(0, 300) || null : null;
      }
    }
    if ('contract_type' in patchIn) {
      update.contract_type = patchIn.contract_type === 'freelance' ? 'freelance' : 'full-time';
    }
    // Herkunft: nur bekannte Antworten; „Von wem?“ nur bei Empfehlung. Die Quelle aus dem
    // Website-Link zählt nur beim ersten Mal (erste Quelle gewinnt), damit ein späterer Link sie nicht überschreibt.
    if ('herkunft' in patchIn) {
      const h = patchIn.herkunft;
      update.herkunft = typeof h === 'string' && (HERKUNFT as readonly string[]).includes(h) ? h : null;
      if (update.herkunft !== 'empfehlung') update.herkunft_von = null;
    }
    if ('herkunft_von' in patchIn && (update.herkunft ?? draft.herkunft) === 'empfehlung') {
      const v = patchIn.herkunft_von;
      update.herkunft_von = typeof v === 'string' ? v.trim().slice(0, 120) || null : null;
    }
    if ('quelle' in patchIn && !draft.quelle) {
      const q = quelleSauber(patchIn.quelle);
      if (q) update.quelle = q;
    }
    if ('completeness' in patchIn) {
      const value = Number(patchIn.completeness);
      update.completeness = Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;
    }

    // Domain wird immer serverseitig abgeleitet, nie uebernommen: der Browser
    // ist im Gast-Fall vollstaendig unter der Kontrolle des Aufrufers.
    const emailForDomain = (update.contact_email as string) ?? draft.contact_email;
    const siteForDomain = (update.company_website as string) ?? draft.company_website;
    if ('contact_email' in update || 'company_website' in update) {
      const domain =
        normalizeDomain(siteForDomain) ??
        (emailForDomain && !isFreemailAddress(emailForDomain)
          ? normalizeDomain(String(emailForDomain).split('@').pop())
          : null);
      update.company_domain = domain;
      update.is_freemail = isFreemailAddress(emailForDomain);
    }

    // ---- Zustandsachsen fortschreiben -------------------------------------
    const nextEmail = (update.contact_email as string) ?? draft.contact_email;
    const nextName = (update.contact_name as string) ?? draft.contact_name;
    const hasContact = Boolean(nextName && nextEmail && isPlausibleEmail(nextEmail));

    // Aendert sich die Adresse nach der Verifizierung, faellt die Verifizierung
    // zurueck. Sonst waere die gepruefte Adresse nachtraeglich austauschbar.
    const emailChanged =
      'contact_email' in update &&
      String(update.contact_email ?? '').toLowerCase() !== String(draft.contact_email ?? '').toLowerCase();

    if (draft.identity_state === 'email_verified' && emailChanged) {
      update.identity_state = hasContact ? 'contact_provided' : 'anonymous';
      // Ein bereits bestaetigtes Konditionsangebot haengt an der geprueften
      // Adresse und wird ebenfalls zurueckgesetzt.
      if (draft.commercial_state === 'confirmed') update.commercial_state = 'presented';
    } else if (draft.identity_state === 'anonymous' && hasContact) {
      update.identity_state = 'contact_provided';
    }

    const hasTitle = Boolean(
      ((update.built as any)?.title ?? (draft.built as any)?.title ?? update.title ?? draft.title),
    );
    if (hasTitle && draft.capture_state === 'started') update.capture_state = 'in_progress';

    if (Object.keys(update).length === 0 && !(ops && ops.length)) {
      await touchDraft(supabase, draft.id, {}, tokenId);
      return json({
        draft: publicDraft(draft, await contractState(supabase, draft.id)), link: link ? publicLink(link, ownerName) : null, packages, locked: false,
        mitarbeit: await mitarbeitInfo(supabase, draft, found.token),
      });
    }

    // ---- Schreiben --------------------------------------------------------
    // Ohne Änderungen je Antwort wie bisher. Mit ihnen: in den AKTUELLEN Stand einsetzen
    // und nur schreiben, wenn niemand dazwischen gespeichert hat (sonst neu lesen, bis zu 5x).
    let saved: DraftRowLike | null = null;
    let error: { message: string } | null = null;
    let aktuell: DraftRowLike = draft;
    for (let versuch = 0; versuch < 5; versuch++) {
      if (versuch > 0) {
        const { data } = await supabase.from('intake_drafts').select('*').eq('id', draft.id).single();
        if (!data) break;
        aktuell = data;
      }
      const schreiben: Record<string, unknown> = { ...update };
      if (ops && ops.length) {
        const felder = [...new Set(ops.map((o) => o.feld))];
        const stand = applyOps(Object.fromEntries(OPS_FELDER.map((f) => [f, aktuell[f] ?? null])), ops);
        for (const f of felder) schreiben[f] = stand[f];
        schreiben.dyn = werEintragen(schreiben.dyn ?? aktuell.dyn, ops, ich);
        const titel = (stand.built as Record<string, unknown> | null)?.title;
        if (typeof titel === 'string' && !('title' in schreiben)) schreiben.title = titel.trim().slice(0, 300) || null;
        if ((titel || aktuell.title) && aktuell.capture_state === 'started') schreiben.capture_state = 'in_progress';
      }
      let q = supabase
        .from('intake_drafts')
        .update({
          ...schreiben,
          last_activity_at: new Date().toISOString(),
          purge_after: inDays(DRAFT_DAYS),
        })
        .eq('id', draft.id);
      if (ops && ops.length) q = q.eq('updated_at', aktuell.updated_at);
      const res = await q.select('*').maybeSingle();
      error = res.error;
      saved = res.data;
      if (saved || error || !(ops && ops.length)) break;
    }

    if (!error && tokenId) {
      await supabase
        .from('intake_draft_tokens')
        .update({ expires_at: inDays(TOKEN_DAYS) })
        .eq('id', tokenId)
        .is('revoked_at', null);
    }

    if (error || !saved) {
      // Ausdruecklich melden statt still schlucken.
      console.error('[intake-draft] Speichern fehlgeschlagen:', error?.message);
      return fail('internal_error',
        'Ihre Eingaben konnten gerade nicht gespeichert werden. Bitte versuchen Sie es erneut.');
    }

    // Ereignisse: einmalig, an den Zustandsuebergaengen.
    if (draft.capture_state === 'started' && saved.capture_state === 'in_progress') {
      await logEvent(supabase, {
        type: 'first_value', linkId: draft.link_id, draftId: draft.id,
        anonymousId: draft.anonymous_id, ipHash,
      });
    }
    if (draft.identity_state === 'anonymous' && saved.identity_state === 'contact_provided') {
      await logEvent(supabase, {
        type: 'contact_provided', linkId: draft.link_id, draftId: draft.id,
        anonymousId: draft.anonymous_id, ipHash,
        meta: { is_freemail: saved.is_freemail === true },
      });
    }

    return json({
      draft: publicDraft(saved, await contractState(supabase, saved.id)),
      link: link ? publicLink(link, ownerName) : null,
      packages,
      locked: false,
      mitarbeit: await mitarbeitInfo(supabase, saved, found.token),
    });
  } catch (e) {
    console.error('[intake-draft]', e);
    return fail('internal_error', 'Unerwarteter Fehler.');
  }
}));
