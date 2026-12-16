-- ============================================================================
-- Akademie W14 · Dein Start: Ziel, Woche, Kalender (10.12.2026)
--
-- Eine Zeile je Person: Suchbereich, wo sie Leute beim Vornamen kennt (Freitext) und die
-- Lernblöcke der Woche. Vorbilder (AKADEMIE_UX_KNIFFE.md L1, Erkenntnis 2): Wenn-dann-Plan beim
-- Start („Wann lernst du?“), Wochenziel mit Reserve statt Serie. Es gibt keine Serie, die reißt.
-- Gespeichert wird automatisch aus der Seite /start (features/start).
-- ============================================================================

-- Lernblöcke: [{"tag": 1..7 (1 = Montag), "von": "19:00", "bis": "21:00"}, …]
CREATE OR REPLACE FUNCTION public.academy__plan_bloecke_ok(p JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE
SET search_path = public
AS $$
DECLARE
  b JSONB;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'array' OR jsonb_array_length(p) > 21 THEN RETURN false; END IF;
  FOR b IN SELECT * FROM jsonb_array_elements(p) LOOP
    IF jsonb_typeof(b) <> 'object' THEN RETURN false; END IF;
    IF jsonb_typeof(b -> 'tag') <> 'number' OR (b ->> 'tag') NOT IN ('1', '2', '3', '4', '5', '6', '7') THEN RETURN false; END IF;
    IF coalesce(b ->> 'von', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN RETURN false; END IF;
    IF coalesce(b ->> 'bis', '') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$' THEN RETURN false; END IF;
    IF (b ->> 'von') >= (b ->> 'bis') THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END;
$$;

CREATE TABLE public.academy_plans (
  user_id    UUID PRIMARY KEY DEFAULT auth.uid(),
  bereich    TEXT CHECK (bereich IN ('Finance', 'IT', 'Sales', 'Engineering', 'HR', 'Operations', 'Legal', 'Healthcare', 'Executive')),
  netzwerk   TEXT NOT NULL DEFAULT '' CHECK (char_length(netzwerk) <= 1000),
  bloecke    JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (public.academy__plan_bloecke_ok(bloecke)),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_academy_plans_updated_at BEFORE UPDATE ON public.academy_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Nur die eigene Zeile. Die Gruppe sieht „netzwerk“ erst in der ersten Reflexion; dafür kommt
-- später eine eigene Funktion (W7 Gruppe), die nur dieses Feld und nur für die eigene Gruppe gibt.
ALTER TABLE public.academy_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_plans_own" ON public.academy_plans
  FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

GRANT ALL ON public.academy_plans TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_plans TO authenticated;
REVOKE ALL ON FUNCTION public.academy__plan_bloecke_ok(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy__plan_bloecke_ok(JSONB) TO authenticated, service_role;

-- Zurücknehmen:
-- DROP TABLE IF EXISTS public.academy_plans;
-- DROP FUNCTION IF EXISTS public.academy__plan_bloecke_ok(JSONB);
