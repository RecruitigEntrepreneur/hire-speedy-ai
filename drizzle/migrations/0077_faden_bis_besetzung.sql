-- Faden bis zur Besetzung (Etappe H, 01.12.2026)
-- Aus unseren eigenen Daten: Demo gebucht (demo_bookings, Outlook), Aufnahme, Anfrage, Vertrag (DocuSign),
-- Besetzung, Umsatz (Rechnungen) – je Kanal der Anfrage (Herkunft/?quelle=/Link).
-- Optional (Schalter „Faden“): PostHog-Kennung der Website am Entwurf (ph_kennung), damit Website-Besuche vor dem
-- ersten Kontakt in der Zeitleiste erscheinen. Nur mit Einwilligung „Statistik“ gesetzt.

ALTER TABLE public.intake_drafts ADD COLUMN IF NOT EXISTS ph_kennung text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'intake_drafts_ph_kennung_laenge') THEN
    ALTER TABLE public.intake_drafts ADD CONSTRAINT intake_drafts_ph_kennung_laenge CHECK (ph_kennung IS NULL OR length(ph_kennung) <= 100);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_faden(p_tage int DEFAULT 90)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_von timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_tage, 90), 730)));
  v_demos int := 0;
  v_demo_dauer numeric;
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;

  -- Demo-Termine nur, wenn die Tabelle da ist (Demo-Termine kamen mit Auftrag 69–72).
  IF to_regclass('public.demo_bookings') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.demo_bookings b WHERE b.status = ''booked'' AND b.created_at >= $1 AND NOT public.nutzung_ist_testtext(b.company) AND NOT public.nutzung_ist_testtext(b.email)'
      INTO v_demos USING v_von;
    EXECUTE 'SELECT avg(extract(epoch FROM (d.created_at - b.created_at)) / 86400) FROM public.demo_bookings b
               JOIN public.intake_drafts d ON lower(d.contact_email) = lower(b.email) AND d.created_at > b.created_at
              WHERE b.status = ''booked'' AND b.created_at >= $1'
      INTO v_demo_dauer USING v_von;
  END IF;

  WITH d AS (
    SELECT x.*, public.nutzung_aufnahme_quelle(x) AS kanal
      FROM public.intake_drafts x
     WHERE x.created_at >= v_von AND NOT public.nutzung_aufnahme_test(x)
  ), vertrag AS (
    SELECT f.origin_draft_id AS draft_id, min(f.customer_signed_at) AS signed_at
      FROM public.client_framework_agreements f
     WHERE f.origin_draft_id IN (SELECT id FROM d) AND f.customer_signed_at IS NOT NULL
     GROUP BY f.origin_draft_id
  ), besetzt AS (
    SELECT d.id AS draft_id, min(p.created_at) AS besetzt_at, count(p.id) AS anzahl
      FROM d JOIN public.submissions s ON s.job_id = d.job_id JOIN public.placements p ON p.submission_id = s.id
     WHERE d.job_id IS NOT NULL
     GROUP BY d.id
  ), umsatz AS (
    SELECT d.id AS draft_id, sum(coalesce(i.amount_cents, round(i.amount * 100)))::bigint AS cents
      FROM d JOIN public.invoices i ON i.job_id = d.job_id
     WHERE d.job_id IS NOT NULL AND coalesce(i.status, '') NOT IN ('cancelled', 'void', 'storniert', 'draft')
     GROUP BY d.id
  ), je AS (
    SELECT d.kanal,
           count(*) AS aufnahmen,
           count(*) FILTER (WHERE d.submitted_at IS NOT NULL) AS anfragen,
           count(v.draft_id) AS vertraege,
           count(b.draft_id) AS besetzt,
           coalesce(sum(u.cents), 0) AS umsatz_cents
      FROM d LEFT JOIN vertrag v ON v.draft_id = d.id LEFT JOIN besetzt b ON b.draft_id = d.id LEFT JOIN umsatz u ON u.draft_id = d.id
     GROUP BY d.kanal
  )
  SELECT jsonb_build_object(
    'stufen', jsonb_build_object(
      'demo', v_demos,
      'aufnahmen', (SELECT count(*) FROM d),
      'anfragen', (SELECT count(*) FROM d WHERE d.submitted_at IS NOT NULL),
      'vertraege', (SELECT count(*) FROM vertrag),
      'besetzt', (SELECT count(*) FROM besetzt),
      'umsatz_cents', (SELECT coalesce(sum(u.cents), 0) FROM umsatz u)),
    'dauer_tage', jsonb_build_object(
      'demo_aufnahme', round(v_demo_dauer, 1),
      'aufnahme_anfrage', (SELECT round(avg(extract(epoch FROM (d.submitted_at - d.created_at)) / 86400)::numeric, 1) FROM d WHERE d.submitted_at IS NOT NULL),
      'anfrage_vertrag', (SELECT round(avg(extract(epoch FROM (v.signed_at - d.submitted_at)) / 86400)::numeric, 1) FROM d JOIN vertrag v ON v.draft_id = d.id WHERE d.submitted_at IS NOT NULL),
      'vertrag_besetzt', (SELECT round(avg(extract(epoch FROM (b.besetzt_at - v.signed_at)) / 86400)::numeric, 1) FROM vertrag v JOIN besetzt b ON b.draft_id = v.draft_id)),
    'je_kanal', (SELECT coalesce(jsonb_agg(jsonb_build_object('kanal', je.kanal, 'aufnahmen', je.aufnahmen, 'anfragen', je.anfragen,
                   'vertraege', je.vertraege, 'besetzt', je.besetzt, 'umsatz_cents', je.umsatz_cents) ORDER BY je.umsatz_cents DESC, je.anfragen DESC), '[]'::jsonb) FROM je),
    'mit_kennung', (SELECT count(*) FROM d WHERE d.ph_kennung IS NOT NULL)
  ) INTO v;
  RETURN v;
END $$;

REVOKE ALL ON FUNCTION public.admin_faden(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_faden(int) TO authenticated;

-- PostHog-Kennung je Aufnahme für die Zeitleiste (Website-Besuche vor dem ersten Kontakt).
CREATE OR REPLACE FUNCTION public.admin_faden_kennungen(p_drafts uuid[])
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT coalesce(jsonb_object_agg(d.id, d.ph_kennung), '{}'::jsonb) INTO v
    FROM public.intake_drafts d WHERE d.id = ANY(p_drafts) AND d.ph_kennung IS NOT NULL;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.admin_faden_kennungen(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_faden_kennungen(uuid[]) TO authenticated;

-- Grundwerte der Schalter um „Faden“ ergänzen.
CREATE OR REPLACE FUNCTION public.nutzung_schalter_standard()
RETURNS jsonb LANGUAGE sql IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'werkzeuge', jsonb_build_object(
       'clarity',   jsonb_build_object('an', false, 'kennung', null),
       'ga4',       jsonb_build_object('an', false, 'kennung', null),
       'linkedin',  jsonb_build_object('an', false, 'kennung', null),
       'werbung',   jsonb_build_object('an', false, 'google_ads', null, 'meta_pixel', null),
       'umfragen',  jsonb_build_object('an', false),
       'chat',      jsonb_build_object('an', false),
       'plattform', jsonb_build_object('an', false),
       'mails',     jsonb_build_object('an', false),
       'ohne_einwilligung', jsonb_build_object('an', false),
       'texte_sichtbar', jsonb_build_object('an', false),
       'konsole',   jsonb_build_object('an', false),
       'faden',     jsonb_build_object('an', false)),
    'wochenbericht', jsonb_build_object('an', false, 'empfaenger', '[]'::jsonb, 'wochentag', 1, 'stunde', 8),
    'alarme', jsonb_build_array(
       jsonb_build_object('art', 'abbruch_aufnahme', 'an', true, 'schwelle', 70),
       jsonb_build_object('art', 'besuche_einbruch', 'an', true, 'schwelle', 50),
       jsonb_build_object('art', 'neuer_fehler', 'an', true, 'schwelle', 5)))
$$;

-- Weg einer Anfrage: eigene Meilensteine (Demo, Aufnahme, Anfrage, Vertrag, Besetzung, Rechnung) + PostHog-Kennung.
CREATE OR REPLACE FUNCTION public.admin_faden_weg(p_draft uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  d public.intake_drafts;
  v_demo timestamptz;
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  -- Ohne Auswahl: die letzten abgeschickten Anfragen für die Auswahlliste.
  IF p_draft IS NULL THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'firma', x.company_name, 'titel', coalesce(x.built->>'title', x.title), 'zeit', x.submitted_at)
             ORDER BY x.submitted_at DESC), '[]'::jsonb) INTO v
      FROM (SELECT * FROM public.intake_drafts WHERE submitted_at IS NOT NULL ORDER BY submitted_at DESC LIMIT 30) x;
    RETURN jsonb_build_object('auswahl', v);
  END IF;
  SELECT * INTO d FROM public.intake_drafts WHERE id = p_draft;
  IF d.id IS NULL THEN RETURN NULL; END IF;
  IF to_regclass('public.demo_bookings') IS NOT NULL AND d.contact_email IS NOT NULL THEN
    EXECUTE 'SELECT min(b.created_at) FROM public.demo_bookings b WHERE lower(b.email) = lower($1) AND b.status = ''booked''' INTO v_demo USING d.contact_email;
  END IF;
  SELECT jsonb_build_object(
    'firma', d.company_name, 'titel', coalesce(d.built->>'title', d.title), 'kanal', public.nutzung_aufnahme_quelle(d), 'ph_kennung', d.ph_kennung,
    'schritte', (SELECT coalesce(jsonb_agg(s ORDER BY (s->>'zeit')), '[]'::jsonb) FROM (
        SELECT jsonb_build_object('zeit', v_demo, 'was', 'Demo gebucht') AS s WHERE v_demo IS NOT NULL
        UNION ALL SELECT jsonb_build_object('zeit', d.created_at, 'was', 'Aufnahme begonnen')
        UNION ALL SELECT jsonb_build_object('zeit', d.submitted_at, 'was', 'Anfrage abgeschickt') WHERE d.submitted_at IS NOT NULL
        UNION ALL SELECT jsonb_build_object('zeit', min(f.customer_signed_at), 'was', 'Vertrag unterschrieben')
                    FROM public.client_framework_agreements f WHERE f.origin_draft_id = d.id AND f.customer_signed_at IS NOT NULL HAVING min(f.customer_signed_at) IS NOT NULL
        UNION ALL SELECT jsonb_build_object('zeit', p.created_at, 'was', 'Besetzt')
                    FROM public.submissions s JOIN public.placements p ON p.submission_id = s.id WHERE d.job_id IS NOT NULL AND s.job_id = d.job_id
        UNION ALL SELECT jsonb_build_object('zeit', coalesce(i.issued_at, i.created_at), 'was', 'Rechnung', 'cents', coalesce(i.amount_cents, round(i.amount * 100)))
                    FROM public.invoices i WHERE d.job_id IS NOT NULL AND i.job_id = d.job_id AND coalesce(i.status, '') NOT IN ('cancelled', 'void', 'storniert', 'draft')
      ) t)
  ) INTO v;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.admin_faden_weg(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_faden_weg(uuid) TO authenticated;

-- Für die Function intake-draft: ist der Schalter „Faden“ an?
CREATE OR REPLACE FUNCTION public.nutzung_faden_an()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT coalesce((public.nutzung_schalter_alle()->'werkzeuge'->'faden'->>'an')::boolean, false) $$;
REVOKE ALL ON FUNCTION public.nutzung_faden_an() FROM PUBLIC, anon, authenticated;
