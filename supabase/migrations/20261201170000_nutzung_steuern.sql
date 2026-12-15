-- Nutzung & Verhalten › Steuern (Etappe I, 01.12.2026)
--
-- nutzung_schalter: Werkzeuge an/aus (Clarity, Google Analytics, LinkedIn-Tag, Werbe-Messung, Umfragen,
--   Chat, Plattform-Messung) samt öffentlicher Kennungen; Wochenbericht und Alarme.
--   Die Website liest nur, was eingeschaltet ist (nutzung_werkzeuge_oeffentlich), sonst nichts.
-- nutzung_notizen: Notizen im Verlauf („03.12. LinkedIn-Beitrag“), erklären Ausschläge.

CREATE TABLE IF NOT EXISTS public.nutzung_schalter (
  schluessel   text PRIMARY KEY CHECK (schluessel ~ '^[a-z_]{2,40}$'),
  wert         jsonb NOT NULL DEFAULT '{}'::jsonb,
  geaendert_von uuid,
  geaendert_am timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nutzung_notizen (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  datum      date NOT NULL,
  text       text NOT NULL CHECK (length(text) BETWEEN 1 AND 300),
  von        uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS nutzung_notizen_datum_idx ON public.nutzung_notizen (datum DESC);

GRANT ALL ON TABLE public.nutzung_schalter TO service_role;
GRANT ALL ON TABLE public.nutzung_notizen TO service_role;
GRANT SELECT ON TABLE public.nutzung_schalter TO authenticated;
GRANT SELECT ON TABLE public.nutzung_notizen TO authenticated;

ALTER TABLE public.nutzung_schalter ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutzung_notizen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins lesen Schalter" ON public.nutzung_schalter;
CREATE POLICY "Admins lesen Schalter" ON public.nutzung_schalter
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins lesen Notizen" ON public.nutzung_notizen;
CREATE POLICY "Admins lesen Notizen" ON public.nutzung_notizen
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Grundwerte (keine Daten in Migrationen): stehen in dieser Funktion; gespeicherte Werte gehen vor.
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
       'ohne_einwilligung', jsonb_build_object('an', false)),
    'wochenbericht', jsonb_build_object('an', false, 'empfaenger', '[]'::jsonb, 'wochentag', 1, 'stunde', 8),
    'alarme', jsonb_build_array(
       jsonb_build_object('art', 'abbruch_aufnahme', 'an', true, 'schwelle', 70),
       jsonb_build_object('art', 'besuche_einbruch', 'an', true, 'schwelle', 50),
       jsonb_build_object('art', 'neuer_fehler', 'an', true, 'schwelle', 5)))
$$;

-- Alle Schalter: Grundwerte, darüber die gespeicherten (Werkzeuge je Werkzeug zusammengeführt).
CREATE OR REPLACE FUNCTION public.nutzung_schalter_alle()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH std AS (SELECT public.nutzung_schalter_standard() AS w),
       gesp AS (SELECT coalesce(jsonb_object_agg(s.schluessel, s.wert), '{}'::jsonb) AS w FROM public.nutzung_schalter s)
  SELECT (std.w || gesp.w) || jsonb_build_object('werkzeuge', (std.w->'werkzeuge') || coalesce(gesp.w->'werkzeuge', '{}'::jsonb))
    FROM std, gesp
$$;

REVOKE ALL ON FUNCTION public.nutzung_schalter_alle() FROM PUBLIC, anon, authenticated;

-- Admin: Schalter lesen und setzen.
CREATE OR REPLACE FUNCTION public.admin_nutzung_schalter()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  v := public.nutzung_schalter_alle();
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_nutzung_schalter_setzen(p_schluessel text, p_wert jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_schluessel NOT IN ('werkzeuge', 'wochenbericht', 'alarme') THEN RAISE EXCEPTION 'Unbekannter Schalter'; END IF;
  IF p_wert IS NULL OR length(p_wert::text) > 8000 THEN RAISE EXCEPTION 'Ungültiger Wert'; END IF;
  INSERT INTO public.nutzung_schalter (schluessel, wert, geaendert_von, geaendert_am)
  VALUES (p_schluessel, p_wert, auth.uid(), now())
  ON CONFLICT (schluessel) DO UPDATE SET wert = EXCLUDED.wert, geaendert_von = EXCLUDED.geaendert_von, geaendert_am = now();
END $$;

-- Öffentlich (Website, Aufnahme): nur eingeschaltete Werkzeuge und ihre öffentlichen Kennungen.
CREATE OR REPLACE FUNCTION public.nutzung_werkzeuge_oeffentlich()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT coalesce((
    SELECT jsonb_object_agg(e.key, CASE
             WHEN e.key = 'werbung' THEN jsonb_build_object('google_ads', e.value->'google_ads', 'meta_pixel', e.value->'meta_pixel')
             WHEN e.value ? 'kennung' THEN jsonb_build_object('kennung', e.value->'kennung')
             ELSE '{}'::jsonb END)
      FROM jsonb_each(public.nutzung_schalter_alle()->'werkzeuge') e
     WHERE coalesce((e.value->>'an')::boolean, false)
  ), '{}'::jsonb)
$$;

-- Notizen.
CREATE OR REPLACE FUNCTION public.admin_nutzung_notizen(p_tage int DEFAULT 365)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'datum', n.datum, 'text', n.text,
           'von', (SELECT coalesce(p.full_name, p.email) FROM public.profiles p WHERE p.id = n.von)) ORDER BY n.datum DESC, n.created_at DESC), '[]'::jsonb)
    INTO v
    FROM public.nutzung_notizen n
   WHERE n.datum >= current_date - greatest(1, least(coalesce(p_tage, 365), 3650));
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_nutzung_notiz(p_datum date, p_text text, p_loeschen uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_loeschen IS NOT NULL THEN
    DELETE FROM public.nutzung_notizen WHERE id = p_loeschen;
    RETURN p_loeschen;
  END IF;
  IF p_datum IS NULL OR coalesce(trim(p_text), '') = '' THEN RAISE EXCEPTION 'Datum und Text fehlen'; END IF;
  INSERT INTO public.nutzung_notizen (datum, text, von) VALUES (p_datum, left(trim(p_text), 300), auth.uid()) RETURNING id INTO v;
  RETURN v;
END $$;

-- Für den Wochenbericht (Service-Rolle): Zahlen aus unseren eigenen Daten.
CREATE OR REPLACE FUNCTION public.nutzung_bericht_eigene(p_von timestamptz, p_bis timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'anfragen', (SELECT count(*) FROM public.intake_drafts d WHERE d.submitted_at >= p_von AND d.submitted_at < p_bis AND NOT public.nutzung_aufnahme_test(d)),
    'aufnahmen', (SELECT count(*) FROM public.intake_drafts d WHERE d.created_at >= p_von AND d.created_at < p_bis AND NOT public.nutzung_aufnahme_test(d)),
    'abbrecher', (SELECT count(*) FROM public.intake_drafts d WHERE public.abbrecher_ist(d) AND d.created_at >= p_von AND d.created_at < p_bis AND NOT public.nutzung_aufnahme_test(d)),
    'abbrecher_offen', (SELECT count(*) FROM public.intake_drafts d WHERE public.abbrecher_ist(d) AND d.created_at >= now() - interval '90 days' AND NOT public.nutzung_aufnahme_test(d)
                          AND (public.abbrecher_kontakt(d)->>'email' IS NOT NULL OR public.abbrecher_kontakt(d)->>'telefon' IS NOT NULL)
                          AND NOT EXISTS (SELECT 1 FROM public.intake_followups f WHERE f.draft_id = d.id AND f.art <> 'erkannt')),
    'zurueckgeholt', (SELECT count(DISTINCT f.draft_id) FROM public.intake_followups f WHERE f.status = 'zurueckgeholt' AND f.created_at >= p_von AND f.created_at < p_bis),
    'abbruch_schritte', (SELECT coalesce(jsonb_object_agg(x.schritt, x.n), '{}'::jsonb) FROM (
        SELECT public.nutzung_aufnahme_schritt(d) AS schritt, count(*) AS n FROM public.intake_drafts d
         WHERE public.abbrecher_ist(d) AND d.created_at >= p_von AND d.created_at < p_bis AND NOT public.nutzung_aufnahme_test(d)
         GROUP BY 1) x),
    'notizen', (SELECT coalesce(jsonb_agg(jsonb_build_object('datum', n.datum, 'text', n.text) ORDER BY n.datum), '[]'::jsonb)
                  FROM public.nutzung_notizen n WHERE n.datum >= p_von::date AND n.datum < p_bis::date),
    'schalter', public.nutzung_schalter_alle()
  )
$$;

REVOKE ALL ON FUNCTION public.nutzung_bericht_eigene(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_nutzung_schalter() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_schalter_setzen(text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_notizen(int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_notiz(date, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_nutzung_schalter() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_nutzung_schalter_setzen(text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_nutzung_notizen(int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_nutzung_notiz(date, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nutzung_werkzeuge_oeffentlich() TO anon, authenticated;

-- Wochenbericht montags 7:00 UTC (8:00 Winterzeit), Alarme täglich 7:30 UTC.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    PERFORM cron.unschedule('nutzung-wochenbericht') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nutzung-wochenbericht');
    PERFORM cron.schedule('nutzung-wochenbericht', '0 7 * * 1', $job$
      SELECT net.http_post(
        url := 'https://dngycrrhbnwdohbftpzq.supabase.co/functions/v1/nutzung-bericht',
        headers := jsonb_build_object('Content-Type', 'application/json',
                                      'x-cron-token', private.cron_token_for('nutzung-bericht')),
        body := '{"art":"woche"}'::jsonb);
    $job$);
    PERFORM cron.unschedule('nutzung-alarme') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nutzung-alarme');
    PERFORM cron.schedule('nutzung-alarme', '30 7 * * *', $job$
      SELECT net.http_post(
        url := 'https://dngycrrhbnwdohbftpzq.supabase.co/functions/v1/nutzung-bericht',
        headers := jsonb_build_object('Content-Type', 'application/json',
                                      'x-cron-token', private.cron_token_for('nutzung-bericht')),
        body := '{"art":"alarme"}'::jsonb);
    $job$);
  END IF;
END;
$$;
