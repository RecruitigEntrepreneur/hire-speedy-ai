-- Nutzung & Verhalten: Einwilligung für Website und Aufnahme (01.12.2026)
--
-- Jede Wahl im Einwilligungs-Fenster wird ohne Namen und ohne IP gespeichert: zufällige
-- Einwilligungs-ID (steht auch im Cookie mu_einwilligung), Fassung des Textes, Zwecke, Ort,
-- Sprache, Zeit. Das ist der Nachweis nach Art. 7 Abs. 1 DSGVO und die Grundlage für
-- „Website & Besucher › Einwilligungen“. Schreiben darf jeder Besucher (auch ohne Anmeldung),
-- nur über die Funktion; lesen nur Admins.

CREATE TABLE IF NOT EXISTS public.usage_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  einwilligung_id text NOT NULL CHECK (char_length(einwilligung_id) BETWEEN 4 AND 16),
  fassung integer NOT NULL CHECK (fassung BETWEEN 1 AND 1000),
  statistik boolean NOT NULL,
  verbessern boolean NOT NULL,
  aktion text NOT NULL CHECK (aktion IN ('alle', 'keine', 'auswahl')),
  ort text NOT NULL CHECK (ort IN ('website', 'aufnahme')),
  sprache text CHECK (sprache IS NULL OR char_length(sprache) <= 8),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usage_consents_created_idx ON public.usage_consents (created_at);
CREATE INDEX IF NOT EXISTS usage_consents_id_idx ON public.usage_consents (einwilligung_id, created_at);

GRANT ALL ON public.usage_consents TO service_role;
GRANT SELECT ON public.usage_consents TO authenticated;
ALTER TABLE public.usage_consents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins lesen Einwilligungen" ON public.usage_consents;
CREATE POLICY "Admins lesen Einwilligungen" ON public.usage_consents
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Speichern einer Wahl. Doppelklicks (gleiche Wahl binnen 5 Sekunden) und mehr als 30 Wahlen
-- je ID und Tag werden still verworfen.
CREATE OR REPLACE FUNCTION public.nutzung_einwilligung_speichern(
  p_id text, p_fassung integer, p_statistik boolean, p_verbessern boolean,
  p_aktion text, p_ort text, p_sprache text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_id IS NULL OR p_id !~ '^[A-Z0-9-]{4,16}$' OR p_aktion NOT IN ('alle', 'keine', 'auswahl')
     OR p_ort NOT IN ('website', 'aufnahme') OR p_fassung IS NULL OR p_fassung NOT BETWEEN 1 AND 1000 THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.usage_consents c
              WHERE c.einwilligung_id = p_id AND c.created_at > now() - interval '5 seconds'
                AND c.statistik = coalesce(p_statistik, false) AND c.verbessern = coalesce(p_verbessern, false)) THEN
    RETURN;
  END IF;
  IF (SELECT count(*) FROM public.usage_consents c
       WHERE c.einwilligung_id = p_id AND c.created_at > now() - interval '1 day') >= 30 THEN
    RETURN;
  END IF;
  INSERT INTO public.usage_consents (einwilligung_id, fassung, statistik, verbessern, aktion, ort, sprache)
  VALUES (p_id, p_fassung, coalesce(p_statistik, false), coalesce(p_verbessern, false), p_aktion, p_ort,
          nullif(left(coalesce(p_sprache, ''), 8), ''));
END $$;

-- Auswertung: je Einwilligungs-ID zählt die letzte Wahl im Zeitraum.
CREATE OR REPLACE FUNCTION public.admin_nutzung_einwilligungen(p_tage integer DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_von timestamptz := now() - make_interval(days => greatest(coalesce(p_tage, 30), 1));
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  WITH letzte AS (
    SELECT DISTINCT ON (c.einwilligung_id) c.*
      FROM public.usage_consents c
     WHERE c.created_at >= v_von
     ORDER BY c.einwilligung_id, c.created_at DESC
  ),
  anteil AS (
    SELECT l.ort,
           count(*) AS n,
           count(*) FILTER (WHERE l.statistik) AS statistik,
           count(*) FILTER (WHERE l.verbessern) AS verbessern
      FROM letzte l GROUP BY l.ort
  )
  SELECT jsonb_build_object(
    'gefragt', (SELECT count(*) FROM letzte),
    'alle', (SELECT count(*) FROM letzte WHERE aktion = 'alle'),
    'keine', (SELECT count(*) FROM letzte WHERE aktion = 'keine'),
    'auswahl', (SELECT count(*) FROM letzte WHERE aktion = 'auswahl'),
    'statistik', (SELECT count(*) FROM letzte WHERE statistik),
    'verbessern', (SELECT count(*) FROM letzte WHERE verbessern),
    'je_ort', coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.ort DESC) FROM anteil a), '[]'::jsonb),
    'je_sprache', coalesce((
      SELECT jsonb_agg(jsonb_build_object('sprache', s.sprache, 'n', s.n, 'verbessern', s.verbessern, 'fassung', s.fassung)
                       ORDER BY s.n DESC)
        FROM (SELECT coalesce(l.sprache, '?') AS sprache, count(*) AS n,
                     count(*) FILTER (WHERE l.verbessern) AS verbessern, max(l.fassung) AS fassung
                FROM letzte l GROUP BY coalesce(l.sprache, '?')) s), '[]'::jsonb)
  ) INTO v;
  RETURN v;
END $$;

REVOKE ALL ON FUNCTION public.nutzung_einwilligung_speichern(text, integer, boolean, boolean, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nutzung_einwilligung_speichern(text, integer, boolean, boolean, text, text, text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_nutzung_einwilligungen(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_nutzung_einwilligungen(integer) TO authenticated;
