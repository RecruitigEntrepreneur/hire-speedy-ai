-- ============================================================================
-- Akademie W4: Trainingsraum (Rollenspiel) · 10.12.2026
--
-- Ein Versuch je Zeile: welches Training, welche Stufe, der Gesprächsverlauf und die Pflichtpunkte
-- (erfüllt / nicht erfüllt / kam nicht vor) nach festen Regeln. Kein Punktwert, keine Freischaltung:
-- ob ein Training für die Eintrittskarte zählt, bestätigt die Trainerin.
--
-- Lesen:     nur eigene Versuche. Geteilte Versuche („Mit Lernpartner teilen“) lesen auch der
--            Lernpartner und die Trainerin.
-- Schreiben: eigene Versuche direkt (es gelten keine Regeln, die der Browser umgehen könnte).
-- Keine Aufnahmen, keine Auswertung von Stimme oder Stimmung.
-- ============================================================================

CREATE TABLE public.academy_training_sessions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL DEFAULT auth.uid(),
  training_key      TEXT NOT NULL CHECK (training_key ~ '^[a-z0-9-]{1,40}$'),
  stufe             SMALLINT NOT NULL DEFAULT 1 CHECK (stufe BETWEEN 1 AND 3),
  verlauf           JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(verlauf) = 'array'),
  pflichtpunkte     JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(pflichtpunkte) = 'object'),
  geteilt           BOOLEAN NOT NULL DEFAULT false,
  abgeschlossen_at  TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT academy_training_sessions_groesse CHECK (pg_column_size(verlauf) + pg_column_size(pflichtpunkte) <= 100000)
);
CREATE INDEX idx_academy_training_sessions_user ON public.academy_training_sessions(user_id, training_key, created_at DESC);

-- Lernpartner prüfen (nur gegen auth.uid(); für die Richtlinie ausführbar)
CREATE OR REPLACE FUNCTION public.academy__tr_ist_lernpartner(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.academy_group_members m
    WHERE (m.user_id = p_user AND m.partner_user_id = auth.uid())
       OR (m.user_id = auth.uid() AND m.partner_user_id = p_user)
  );
$$;

ALTER TABLE public.academy_training_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_training_sessions_own" ON public.academy_training_sessions FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "academy_training_sessions_geteilt" ON public.academy_training_sessions FOR SELECT TO authenticated USING (
  geteilt AND (public.academy_betreue_ich(user_id) OR public.academy__tr_ist_lernpartner(user_id))
);

GRANT ALL ON public.academy_training_sessions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_training_sessions TO authenticated;

REVOKE ALL ON FUNCTION public.academy__tr_ist_lernpartner(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy__tr_ist_lernpartner(UUID) TO authenticated;

-- Zurücknehmen:
-- DROP TABLE IF EXISTS public.academy_training_sessions;
-- DROP FUNCTION IF EXISTS public.academy__tr_ist_lernpartner(UUID);
