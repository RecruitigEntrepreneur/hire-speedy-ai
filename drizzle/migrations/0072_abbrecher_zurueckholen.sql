-- lovable-cron-fallback-reviewed: Time-based 15-minute inactivity detection for abandoned intake drafts requires periodic polling; keeping user-specified 5-minute cadence per deployment-only migration.
-- Abbrecher zurückholen (Etappe B, 01.12.2026)
--
-- Abbrecher = jeder, der eine Aufnahme startet und nicht abschickt (auch ohne E-Mail).
-- Erkannt, wenn 15 Minuten nichts mehr passiert ist. Offene Rückfragen zählen mit.
-- Was wir tun (Anruf, Mail, Status, Notiz), steht je Entwurf in intake_followups.
-- Mails gehen nie automatisch raus: nur die Function abbrecher-mail auf Knopfdruck.
-- Die Function abbrecher-melden (Cron alle 5 Minuten) trägt neue Abbrecher als „erkannt“ ein
-- und meldet die mit Kontakt in Teams, wenn ein Teams-Webhook hinterlegt ist.

CREATE TABLE IF NOT EXISTS public.intake_followups (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id   uuid NOT NULL REFERENCES public.intake_drafts(id) ON DELETE CASCADE,
  art        text NOT NULL CHECK (art IN ('erkannt', 'angerufen', 'mail', 'status', 'notiz')),
  status     text CHECK (status IS NULL OR status IN ('neu', 'angerufen', 'mail_gesendet', 'zurueckgeholt', 'kein_interesse', 'spaeter')),
  text       text CHECK (text IS NULL OR length(text) <= 4000),
  von        uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS intake_followups_draft_idx ON public.intake_followups (draft_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS intake_followups_erkannt_einmal ON public.intake_followups (draft_id) WHERE art = 'erkannt';

-- Schreiben nur über die Funktionen unten bzw. die Function abbrecher-mail (Service-Rolle).
GRANT ALL ON TABLE public.intake_followups TO service_role;
GRANT SELECT ON TABLE public.intake_followups TO authenticated;

ALTER TABLE public.intake_followups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins lesen Abbrecher-Vermerke" ON public.intake_followups;
CREATE POLICY "Admins lesen Abbrecher-Vermerke" ON public.intake_followups
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Ist ein Entwurf ein Abbrecher?
CREATE OR REPLACE FUNCTION public.abbrecher_ist(d public.intake_drafts)
RETURNS boolean LANGUAGE sql STABLE SET search_path = public
AS $$
  SELECT d.review_state IN ('not_submitted', 'changes_requested')
     AND coalesce(d.last_activity_at, d.created_at) < now() - interval '15 minutes'
$$;

-- Kontakt eines Abbrechers: aus dem Entwurf, sonst aus dem persönlichen Link.
CREATE OR REPLACE FUNCTION public.abbrecher_kontakt(d public.intake_drafts)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'firma',   coalesce(nullif(d.company_name, ''), l.prefill->>'company_name', l.label),
    'name',    coalesce(nullif(d.contact_name, ''), l.prefill->>'contact_name'),
    'email',   coalesce(nullif(d.contact_email, ''), l.prefill->>'contact_email'),
    'telefon', coalesce(nullif(d.contact_phone, ''), l.prefill->>'contact_phone'),
    'aus_link', d.contact_email IS NULL AND l.link_type = 'personal',
    'link_art', l.link_type
  )
  FROM (SELECT 1) x
  LEFT JOIN public.intake_links l ON l.id = d.link_id
$$;

REVOKE ALL ON FUNCTION public.abbrecher_kontakt(public.intake_drafts) FROM PUBLIC, anon, authenticated;

-- Fortschritt 0–100 nach Schritt.
CREATE OR REPLACE FUNCTION public.abbrecher_fortschritt(p_schritt text)
RETURNS int LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE p_schritt WHEN 'start' THEN 0 WHEN 'code' THEN 10 WHEN 'stelle' THEN 25
                        WHEN 'kontakt' THEN 50 WHEN 'paket' THEN 80 WHEN 'anfragen' THEN 95 ELSE 0 END
$$;

-- Liste für Jobaufnahmen › Abbrecher.
CREATE OR REPLACE FUNCTION public.admin_abbrecher_liste(p_tage int DEFAULT 90)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  WITH a AS (
    SELECT d.*, public.nutzung_aufnahme_schritt(d) AS schritt, public.nutzung_aufnahme_quelle(d) AS quelle_art,
           public.abbrecher_kontakt(d) AS kontakt, public.nutzung_aufnahme_test(d) AS ist_test
      FROM public.intake_drafts d
     WHERE public.abbrecher_ist(d)
       AND d.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_tage, 90), 730)))
  ), letzte AS (
    SELECT DISTINCT ON (f.draft_id) f.draft_id, f.status, f.created_at
      FROM public.intake_followups f
     WHERE f.status IS NOT NULL AND f.draft_id IN (SELECT id FROM a)
     ORDER BY f.draft_id, f.created_at DESC
  ), aktionen AS (
    SELECT f.draft_id,
           max(f.created_at) FILTER (WHERE f.art = 'angerufen') AS angerufen_at,
           max(f.created_at) FILTER (WHERE f.art = 'mail') AS mail_at,
           count(*) FILTER (WHERE f.art <> 'erkannt') AS anzahl
      FROM public.intake_followups f
     WHERE f.draft_id IN (SELECT id FROM a)
     GROUP BY f.draft_id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id,
           'titel', coalesce(a.built->>'title', a.title),
           'firma', a.kontakt->>'firma',
           'name', a.kontakt->>'name',
           'email', a.kontakt->>'email',
           'telefon', a.kontakt->>'telefon',
           'aus_link', (a.kontakt->>'aus_link')::boolean,
           'link_art', a.kontakt->>'link_art',
           'schritt', CASE WHEN a.review_state = 'changes_requested' THEN 'rueckfrage' ELSE a.schritt END,
           'fortschritt', public.abbrecher_fortschritt(a.schritt),
           'quelle', a.quelle_art,
           'zuletzt', coalesce(a.last_activity_at, a.created_at),
           'begonnen', a.created_at,
           'status', coalesce(l.status, 'neu'),
           'angerufen_at', ak.angerufen_at,
           'mail_at', ak.mail_at,
           'bearbeitet', coalesce(ak.anzahl, 0) > 0,
           'ist_test', a.ist_test
         ) ORDER BY coalesce(a.last_activity_at, a.created_at) DESC), '[]'::jsonb)
    INTO v
    FROM a
    LEFT JOIN letzte l ON l.draft_id = a.id
    LEFT JOIN aktionen ak ON ak.draft_id = a.id;
  RETURN v;
END $$;

-- Zahl für die Seitenleiste: neue Abbrecher mit Kontakt, die noch niemand bearbeitet hat.
CREATE OR REPLACE FUNCTION public.admin_abbrecher_zahl()
RETURNS int LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RETURN 0; END IF;
  SELECT count(*) INTO v
    FROM public.intake_drafts d
   WHERE public.abbrecher_ist(d)
     AND d.created_at >= now() - interval '90 days'
     AND NOT public.nutzung_aufnahme_test(d)
     AND (public.abbrecher_kontakt(d)->>'email' IS NOT NULL OR public.abbrecher_kontakt(d)->>'telefon' IS NOT NULL)
     AND NOT EXISTS (SELECT 1 FROM public.intake_followups f WHERE f.draft_id = d.id AND f.art <> 'erkannt');
  RETURN coalesce(v, 0);
END $$;

-- Verlauf eines Abbrechers.
CREATE OR REPLACE FUNCTION public.admin_abbrecher_verlauf(p_draft uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', f.id, 'art', f.art, 'status', f.status, 'text', f.text, 'zeit', f.created_at,
           'von', (SELECT coalesce(p.full_name, p.email) FROM public.profiles p WHERE p.id = f.von)
         ) ORDER BY f.created_at DESC), '[]'::jsonb)
    INTO v
    FROM public.intake_followups f
   WHERE f.draft_id = p_draft;
  RETURN v;
END $$;

-- Vermerk eintragen (Anruf, Status, Notiz). Mails trägt die Function abbrecher-mail ein.
CREATE OR REPLACE FUNCTION public.admin_abbrecher_vermerk(p_draft uuid, p_art text, p_status text DEFAULT NULL, p_text text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_art NOT IN ('angerufen', 'status', 'notiz') THEN RAISE EXCEPTION 'Unbekannte Art'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.intake_drafts WHERE id = p_draft) THEN RAISE EXCEPTION 'Aufnahme nicht gefunden'; END IF;
  INSERT INTO public.intake_followups (draft_id, art, status, text, von)
  VALUES (p_draft, p_art,
          CASE WHEN p_art = 'angerufen' THEN coalesce(p_status, 'angerufen') ELSE p_status END,
          nullif(left(coalesce(p_text, ''), 4000), ''), auth.uid())
  RETURNING id INTO v;
  RETURN v;
END $$;

-- Für die Function abbrecher-melden: neue Abbrecher eintragen und zurückgeben (nur Service-Rolle).
CREATE OR REPLACE FUNCTION public.abbrecher_neu_erkennen()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE v jsonb;
BEGIN
  WITH neu AS (
    INSERT INTO public.intake_followups (draft_id, art)
    SELECT d.id, 'erkannt'
      FROM public.intake_drafts d
     WHERE public.abbrecher_ist(d)
       AND d.created_at >= now() - interval '3 days'
       AND NOT EXISTS (SELECT 1 FROM public.intake_followups f WHERE f.draft_id = d.id AND f.art = 'erkannt')
    ON CONFLICT DO NOTHING
    RETURNING draft_id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id,
           'firma', public.abbrecher_kontakt(d)->>'firma',
           'titel', coalesce(d.built->>'title', d.title),
           'schritt', public.nutzung_aufnahme_schritt(d),
           'quelle', public.nutzung_aufnahme_quelle(d),
           'kontakt', (public.abbrecher_kontakt(d)->>'email' IS NOT NULL OR public.abbrecher_kontakt(d)->>'telefon' IS NOT NULL),
           'telefon', public.abbrecher_kontakt(d)->>'telefon' IS NOT NULL,
           'ist_test', public.nutzung_aufnahme_test(d)
         )), '[]'::jsonb)
    INTO v
    FROM neu JOIN public.intake_drafts d ON d.id = neu.draft_id;
  RETURN v;
END $$;

REVOKE ALL ON FUNCTION public.abbrecher_neu_erkennen() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_abbrecher_liste(int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_abbrecher_zahl() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_abbrecher_verlauf(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_abbrecher_vermerk(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_abbrecher_liste(int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_abbrecher_zahl() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_abbrecher_verlauf(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_abbrecher_vermerk(uuid, text, text, text) TO authenticated;

-- Alle 5 Minuten neue Abbrecher erkennen und (falls eingerichtet) in Teams melden.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    PERFORM cron.unschedule('abbrecher-melden') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'abbrecher-melden');
    PERFORM cron.schedule('abbrecher-melden', '*/5 * * * *', $job$
      SELECT net.http_post(
        url := 'https://dngycrrhbnwdohbftpzq.supabase.co/functions/v1/abbrecher-melden',
        headers := jsonb_build_object('Content-Type', 'application/json',
                                      'x-cron-token', private.cron_token_for('abbrecher-melden')),
        body := '{}'::jsonb);
    $job$);
  END IF;
END;
$$;
