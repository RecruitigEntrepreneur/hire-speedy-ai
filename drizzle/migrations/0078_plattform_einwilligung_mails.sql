-- Plattform (Etappe G, 01.12.2026): App-Einwilligung je Nutzer (Kunden, Headhunter) und Auswertung der
-- Mail-Wirkung aus email_events (Resend meldet Öffnen und Klicks per Webhook, siehe _shared/email-stats.ts).
-- Die Plattform-Messung läuft nur mit Einwilligung UND Schalter „Plattform-Messung“ (Steuern).
-- Leitplanke bleibt: Nutzungsdaten fließen nicht in Liga, Partnerstatus oder Honorar.

-- Nachweis-Tabelle: Ort „plattform“ zulassen.
ALTER TABLE public.usage_consents DROP CONSTRAINT IF EXISTS usage_consents_ort_check;
ALTER TABLE public.usage_consents ADD CONSTRAINT usage_consents_ort_check CHECK (ort IN ('website', 'aufnahme', 'plattform'));

CREATE TABLE IF NOT EXISTS public.app_einwilligungen (
  user_id        uuid PRIMARY KEY,
  fassung        integer NOT NULL DEFAULT 1,
  statistik      boolean NOT NULL DEFAULT false,
  verbessern     boolean NOT NULL DEFAULT false,
  mails          boolean NOT NULL DEFAULT false,
  aktualisiert_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON TABLE public.app_einwilligungen TO service_role;
GRANT SELECT ON TABLE public.app_einwilligungen TO authenticated;

ALTER TABLE public.app_einwilligungen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Eigene App-Einwilligung lesen" ON public.app_einwilligungen;
CREATE POLICY "Eigene App-Einwilligung lesen" ON public.app_einwilligungen
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.meine_app_einwilligung()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object('fassung', a.fassung, 'statistik', a.statistik, 'verbessern', a.verbessern, 'mails', a.mails, 'zeit', a.aktualisiert_at)
    FROM public.app_einwilligungen a WHERE a.user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.app_einwilligung_speichern(p_statistik boolean, p_verbessern boolean, p_mails boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Nicht angemeldet'; END IF;
  INSERT INTO public.app_einwilligungen (user_id, fassung, statistik, verbessern, mails, aktualisiert_at)
  VALUES (auth.uid(), 1, coalesce(p_statistik, false), coalesce(p_verbessern, false), coalesce(p_mails, false), now())
  ON CONFLICT (user_id) DO UPDATE SET statistik = EXCLUDED.statistik, verbessern = EXCLUDED.verbessern, mails = EXCLUDED.mails, aktualisiert_at = now();
  -- Nachweis wie auf der Website (ohne Namen): Einwilligungs-ID = gekürzte Nutzer-ID.
  INSERT INTO public.usage_consents (einwilligung_id, fassung, statistik, verbessern, marketing, aktion, ort, sprache)
  VALUES (upper(substr(replace(auth.uid()::text, '-', ''), 1, 4) || '-' || substr(replace(auth.uid()::text, '-', ''), 5, 4)), 1,
          coalesce(p_statistik, false), coalesce(p_verbessern, false), NULL,
          CASE WHEN coalesce(p_statistik, false) AND coalesce(p_verbessern, false) THEN 'alle'
               WHEN NOT coalesce(p_statistik, false) AND NOT coalesce(p_verbessern, false) THEN 'keine' ELSE 'auswahl' END,
          'plattform', NULL);
END $$;

REVOKE ALL ON FUNCTION public.meine_app_einwilligung() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_einwilligung_speichern(boolean, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meine_app_einwilligung() TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_einwilligung_speichern(boolean, boolean, boolean) TO authenticated;

-- Admin: Anteile der App-Einwilligung.
CREATE OR REPLACE FUNCTION public.admin_app_einwilligungen()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT jsonb_build_object('gefragt', count(*), 'statistik', count(*) FILTER (WHERE statistik),
           'verbessern', count(*) FILTER (WHERE verbessern), 'mails', count(*) FILTER (WHERE mails)) INTO v
    FROM public.app_einwilligungen;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.admin_app_einwilligungen() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_app_einwilligungen() TO authenticated;

-- Admin: Mail-Wirkung je Mailart aus email_events (Öffnen/Klicken kommen vom Resend-Webhook in metadata.events).
CREATE OR REPLACE FUNCTION public.admin_mail_wirkung(p_tage int DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  WITH m AS (
    SELECT e.template_name AS art, e.created_at, e.status,
           coalesce(e.metadata->'events', '[]'::jsonb) AS ev
      FROM public.email_events e
     WHERE e.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_tage, 30), 365)))
  ), je AS (
    SELECT m.art,
           count(*) AS gesendet,
           count(*) FILTER (WHERE m.ev @> '[{"type":"opened"}]') AS geoeffnet,
           count(*) FILTER (WHERE m.ev @> '[{"type":"clicked"}]') AS geklickt,
           count(*) FILTER (WHERE m.ev @> '[{"type":"bounced"}]' OR m.status IN ('failed', 'bounced')) AS fehler,
           round(avg((SELECT extract(epoch FROM (min((x->>'at')::timestamptz) - m.created_at)) / 3600
                        FROM jsonb_array_elements(m.ev) x WHERE x->>'type' = 'opened'))::numeric, 1) AS stunden_bis_offen
      FROM m GROUP BY m.art
  )
  SELECT coalesce(jsonb_agg(to_jsonb(je) ORDER BY je.gesendet DESC), '[]'::jsonb) INTO v FROM je;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.admin_mail_wirkung(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_mail_wirkung(int) TO authenticated;
