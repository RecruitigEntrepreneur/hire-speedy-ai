-- Technik und Tests (Etappe F, 01.12.2026)
-- ki_aufrufe: Messung der KI-Aufrufe unserer Functions (nur Zahlen: Zweck, Modell, Dauer, Tokens, Erfolg –
--   nie Eingaben oder Antworten, also nie Kandidatendaten). Geschrieben von _shared/ai.ts (Service-Rolle).
-- nutzung_fehler_status: Bearbeitungsstand je Fehler (Fingerabdruck aus PostHog).
-- nutzung_tests: A/B-Tests der Website (Fassungen über PostHog-Feature-Flags, Ziel aus unseren benannten Klicks).

CREATE TABLE IF NOT EXISTS public.ki_aufrufe (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  zweck       text NOT NULL CHECK (length(zweck) <= 60),
  modell      text CHECK (modell IS NULL OR length(modell) <= 80),
  anbieter    text CHECK (anbieter IS NULL OR length(anbieter) <= 20),
  dauer_ms    integer CHECK (dauer_ms IS NULL OR dauer_ms >= 0),
  tokens_ein  integer,
  tokens_aus  integer,
  ok          boolean NOT NULL,
  fehler      text CHECK (fehler IS NULL OR length(fehler) <= 200),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ki_aufrufe_zeit_idx ON public.ki_aufrufe (created_at DESC);

CREATE TABLE IF NOT EXISTS public.nutzung_fehler_status (
  fingerabdruck text PRIMARY KEY CHECK (length(fingerabdruck) <= 200),
  status        text NOT NULL CHECK (status IN ('neu', 'in_arbeit', 'erledigt', 'ignoriert')),
  notiz         text CHECK (notiz IS NULL OR length(notiz) <= 500),
  geaendert_von uuid,
  geaendert_am  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nutzung_tests (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  flag       text NOT NULL UNIQUE CHECK (flag ~ '^[a-z0-9_-]{3,60}$'),
  ziel       text NOT NULL CHECK (ziel ~ '^[a-z_]{2,40}$'),
  fassungen  jsonb NOT NULL DEFAULT '[{"key":"control","name":"A (bisher)"},{"key":"test","name":"B (neu)"}]'::jsonb,
  status     text NOT NULL DEFAULT 'entwurf' CHECK (status IN ('entwurf', 'laeuft', 'beendet')),
  start      timestamptz,
  ende       timestamptz,
  notiz      text CHECK (notiz IS NULL OR length(notiz) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON TABLE public.ki_aufrufe TO service_role;
GRANT ALL ON TABLE public.nutzung_fehler_status TO service_role;
GRANT ALL ON TABLE public.nutzung_tests TO service_role;
GRANT SELECT ON TABLE public.ki_aufrufe TO authenticated;
GRANT SELECT ON TABLE public.nutzung_fehler_status TO authenticated;
GRANT SELECT ON TABLE public.nutzung_tests TO authenticated;

ALTER TABLE public.ki_aufrufe ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutzung_fehler_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutzung_tests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins lesen KI-Aufrufe" ON public.ki_aufrufe;
CREATE POLICY "Admins lesen KI-Aufrufe" ON public.ki_aufrufe FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins lesen Fehlerstatus" ON public.nutzung_fehler_status;
CREATE POLICY "Admins lesen Fehlerstatus" ON public.nutzung_fehler_status FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins lesen Tests" ON public.nutzung_tests;
CREATE POLICY "Admins lesen Tests" ON public.nutzung_tests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- KI-Aufrufe je Zweck.
CREATE OR REPLACE FUNCTION public.admin_ki_aufrufe(p_tage int DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT coalesce(jsonb_agg(x ORDER BY (x->>'aufrufe')::int DESC), '[]'::jsonb) INTO v FROM (
    SELECT jsonb_build_object('zweck', k.zweck, 'aufrufe', count(*), 'fehler', count(*) FILTER (WHERE NOT k.ok),
             'dauer_ms', round(avg(k.dauer_ms)), 'tokens_ein', sum(k.tokens_ein), 'tokens_aus', sum(k.tokens_aus),
             'modell', mode() WITHIN GROUP (ORDER BY k.modell), 'zuletzt', max(k.created_at)) AS x
      FROM public.ki_aufrufe k
     WHERE k.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_tage, 30), 365)))
     GROUP BY k.zweck) s;
  RETURN v;
END $$;

-- Fehlerstatus.
CREATE OR REPLACE FUNCTION public.admin_fehler_status(p_fingerabdruecke text[] DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT coalesce(jsonb_object_agg(f.fingerabdruck, jsonb_build_object('status', f.status, 'notiz', f.notiz)), '{}'::jsonb) INTO v
    FROM public.nutzung_fehler_status f
   WHERE p_fingerabdruecke IS NULL OR f.fingerabdruck = ANY(p_fingerabdruecke);
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_fehler_setzen(p_fingerabdruck text, p_status text, p_notiz text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_status NOT IN ('neu', 'in_arbeit', 'erledigt', 'ignoriert') THEN RAISE EXCEPTION 'Unbekannter Status'; END IF;
  INSERT INTO public.nutzung_fehler_status (fingerabdruck, status, notiz, geaendert_von, geaendert_am)
  VALUES (left(p_fingerabdruck, 200), p_status, nullif(left(coalesce(p_notiz, ''), 500), ''), auth.uid(), now())
  ON CONFLICT (fingerabdruck) DO UPDATE SET status = EXCLUDED.status, notiz = coalesce(EXCLUDED.notiz, public.nutzung_fehler_status.notiz),
    geaendert_von = EXCLUDED.geaendert_von, geaendert_am = now();
END $$;

-- Tests.
CREATE OR REPLACE FUNCTION public.admin_tests()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC), '[]'::jsonb) INTO v FROM public.nutzung_tests t;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_test_speichern(p_id uuid, p_name text, p_flag text, p_ziel text, p_fassungen jsonb, p_status text, p_notiz text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_status NOT IN ('entwurf', 'laeuft', 'beendet') THEN RAISE EXCEPTION 'Unbekannter Status'; END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.nutzung_tests (name, flag, ziel, fassungen, status, notiz, start)
    VALUES (p_name, lower(p_flag), p_ziel, coalesce(p_fassungen, '[{"key":"control","name":"A (bisher)"},{"key":"test","name":"B (neu)"}]'::jsonb),
            p_status, p_notiz, CASE WHEN p_status = 'laeuft' THEN now() END)
    RETURNING id INTO v;
  ELSE
    UPDATE public.nutzung_tests SET name = p_name, ziel = p_ziel, fassungen = coalesce(p_fassungen, fassungen), notiz = p_notiz,
           start = CASE WHEN p_status = 'laeuft' AND start IS NULL THEN now() ELSE start END,
           ende = CASE WHEN p_status = 'beendet' AND ende IS NULL THEN now() ELSE ende END,
           status = p_status
     WHERE id = p_id RETURNING id INTO v;
  END IF;
  RETURN v;
END $$;

-- Website: welche Tests gerade laufen (nur Flag-Namen; die Fassung bestimmt PostHog).
CREATE OR REPLACE FUNCTION public.nutzung_tests_aktiv()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT coalesce(jsonb_agg(t.flag), '[]'::jsonb) FROM public.nutzung_tests t WHERE t.status = 'laeuft' $$;

-- Grundwerte der Schalter um „Texte in Aufzeichnungen sichtbar“ ergänzen.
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
       'konsole',   jsonb_build_object('an', false)),
    'wochenbericht', jsonb_build_object('an', false, 'empfaenger', '[]'::jsonb, 'wochentag', 1, 'stunde', 8),
    'alarme', jsonb_build_array(
       jsonb_build_object('art', 'abbruch_aufnahme', 'an', true, 'schwelle', 70),
       jsonb_build_object('art', 'besuche_einbruch', 'an', true, 'schwelle', 50),
       jsonb_build_object('art', 'neuer_fehler', 'an', true, 'schwelle', 5)))
$$;

REVOKE ALL ON FUNCTION public.admin_ki_aufrufe(int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_fehler_status(text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_fehler_setzen(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_tests() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_test_speichern(uuid, text, text, text, jsonb, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_ki_aufrufe(int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_fehler_status(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_fehler_setzen(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_tests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_test_speichern(uuid, text, text, text, jsonb, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nutzung_tests_aktiv() TO anon, authenticated;

-- KI-Messung nach 180 Tagen löschen.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('ki-aufrufe-aufraeumen') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ki-aufrufe-aufraeumen');
    PERFORM cron.schedule('ki-aufrufe-aufraeumen', '50 3 * * *', $job$DELETE FROM public.ki_aufrufe WHERE created_at < now() - interval '180 days'$job$);
  END IF;
END;
$$;
