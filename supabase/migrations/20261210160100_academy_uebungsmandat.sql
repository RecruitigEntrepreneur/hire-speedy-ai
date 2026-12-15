-- ============================================================================
-- Akademie W5: Übungsmandat · 10.12.2026
--
-- Ein erfundener Fall („Leitung Vertrieb, Krüger Antriebe GmbH“) zieht sich durch die Ausbildung.
-- Jede Person bearbeitet sieben Stücke (1 Suchstrategie … 7 Übergabeplan), je Stück eine Zeile.
-- Rückmeldungen schreiben die Trainerin oder (später, W21) der Lernpartner.
--
-- Lesen:     eigene Stücke · eingereichte Stücke mit Sichtbarkeit „gruppe“ für die eigene Gruppe ·
--            die Trainerin liest alles.
-- Schreiben: nur über die Funktionen unten. Status, Fassung und Zeitpunkt kommen nie vom Browser.
-- Regeln und KI geben nur Hinweise; Einreichen hängt an keiner automatischen Prüfung.
--
-- Hinweis: academy__gleiche_gruppe() ist für „authenticated“ gesperrt (REVOKE in 20261210130000).
-- Darum prüfen die Richtlinien hier über einen eigenen Wrapper mit SECURITY DEFINER.
-- ============================================================================

CREATE TABLE public.academy_submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL DEFAULT auth.uid(),
  stueck          SMALLINT NOT NULL CHECK (stueck BETWEEN 1 AND 7),
  inhalt          JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(inhalt) = 'object'),
  status          TEXT NOT NULL DEFAULT 'entwurf' CHECK (status IN ('entwurf', 'eingereicht', 'zurueck', 'angenommen')),
  sichtbarkeit    TEXT NOT NULL DEFAULT 'trainerin' CHECK (sichtbarkeit IN ('gruppe', 'trainerin')),
  version         INTEGER NOT NULL DEFAULT 1,
  eingereicht_at  TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, stueck),
  CONSTRAINT academy_submissions_groesse CHECK (pg_column_size(inhalt) <= 200000)
);

CREATE TABLE public.academy_submission_comments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id  UUID NOT NULL REFERENCES public.academy_submissions(id) ON DELETE CASCADE,
  autor_id       UUID NOT NULL DEFAULT auth.uid(),
  rolle          TEXT NOT NULL CHECK (rolle IN ('trainerin', 'lernpartner')),
  text           TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 4000),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_submission_comments_sub ON public.academy_submission_comments(submission_id, created_at);

CREATE TRIGGER trg_academy_submissions_updated_at BEFORE UPDATE ON public.academy_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen für die Richtlinien (prüfen nur gegen auth.uid())
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy__um_gleiche_gruppe(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.academy__gleiche_gruppe(auth.uid(), p_user); $$;

CREATE OR REPLACE FUNCTION public.academy__um_ist_lernpartner(p_user UUID)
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

-- Ein Inhalt gilt als leer, wenn kein Text und kein gesetztes Häkchen darin steht.
CREATE OR REPLACE FUNCTION public.academy__um_inhalt_leer(p_inhalt JSONB)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT p_inhalt IS NULL OR NOT (
    jsonb_path_exists(p_inhalt, '$.** ? (@.type() == "string" && @ like_regex "\\S")')
    OR jsonb_path_exists(p_inhalt, '$.** ? (@.type() == "boolean" && @ == true)')
  );
$$;

ALTER TABLE public.academy_submissions         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_submission_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_submissions_select" ON public.academy_submissions FOR SELECT TO authenticated USING (
  user_id = (select auth.uid())
  OR public.academy_betreue_ich(user_id)
  OR (status <> 'entwurf' AND sichtbarkeit = 'gruppe' AND public.academy__um_gleiche_gruppe(user_id))
);

-- Rückmeldungen sieht, wer das Stück sehen darf (die Unterabfrage läuft selbst unter RLS).
CREATE POLICY "academy_submission_comments_select" ON public.academy_submission_comments FOR SELECT TO authenticated USING (
  autor_id = (select auth.uid())
  OR EXISTS (SELECT 1 FROM public.academy_submissions s WHERE s.id = submission_id)
);

GRANT ALL ON public.academy_submissions, public.academy_submission_comments TO service_role;
GRANT SELECT ON public.academy_submissions, public.academy_submission_comments TO authenticated;

-- ---------------------------------------------------------------------------
-- Alles zum eigenen Übungsmandat in einem Aufruf: Stücke und Rückmeldungen mit Namen
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_uebungsmandat()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  RETURN jsonb_build_object(
    'stuecke', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'stueck', s.stueck, 'inhalt', s.inhalt, 'status', s.status, 'sichtbarkeit', s.sichtbarkeit,
        'version', s.version, 'eingereicht_at', s.eingereicht_at, 'updated_at', s.updated_at
      ) ORDER BY s.stueck)
      FROM public.academy_submissions s WHERE s.user_id = v_uid
    ), '[]'::jsonb),
    'kommentare', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', c.id, 'stueck', s.stueck, 'rolle', c.rolle, 'text', c.text, 'created_at', c.created_at,
        'autor', coalesce(nullif(p.display_name, ''), CASE c.rolle WHEN 'trainerin' THEN 'Trainerin' ELSE 'Lernpartner' END)
      ) ORDER BY c.created_at)
      FROM public.academy_submission_comments c
      JOIN public.academy_submissions s ON s.id = c.submission_id
      LEFT JOIN public.academy_profiles p ON p.user_id = c.autor_id
      WHERE s.user_id = v_uid
    ), '[]'::jsonb)
  );
END;
$$;

-- Entwurf speichern (legt das Stück beim ersten Mal an). Eingereichte Stücke bleiben unverändert.
CREATE OR REPLACE FUNCTION public.academy_uebungsmandat_speichern(p_stueck INTEGER, p_inhalt JSONB, p_sichtbarkeit TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_alt public.academy_submissions;
  v_neu public.academy_submissions;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF p_stueck IS NULL OR p_stueck NOT BETWEEN 1 AND 7 THEN RAISE EXCEPTION 'Dieses Stück gibt es nicht.'; END IF;
  IF p_inhalt IS NULL OR jsonb_typeof(p_inhalt) <> 'object' THEN RAISE EXCEPTION 'Der Inhalt hat das falsche Format.'; END IF;
  IF pg_column_size(p_inhalt) > 200000 THEN RAISE EXCEPTION 'Der Text ist zu lang zum Speichern.'; END IF;
  IF p_sichtbarkeit IS NOT NULL AND p_sichtbarkeit NOT IN ('gruppe', 'trainerin') THEN RAISE EXCEPTION 'Diese Sichtbarkeit gibt es nicht.'; END IF;

  SELECT * INTO v_alt FROM public.academy_submissions WHERE user_id = v_uid AND stueck = p_stueck FOR UPDATE;
  IF FOUND AND v_alt.status IN ('eingereicht', 'angenommen') THEN
    RAISE EXCEPTION 'Dieses Stück ist eingereicht. Wähle „Weiter bearbeiten“, um es zu ändern.';
  END IF;

  INSERT INTO public.academy_submissions (user_id, stueck, inhalt, sichtbarkeit)
  VALUES (v_uid, p_stueck, p_inhalt, coalesce(p_sichtbarkeit, 'trainerin'))
  ON CONFLICT (user_id, stueck) DO UPDATE
    SET inhalt = excluded.inhalt,
        sichtbarkeit = coalesce(p_sichtbarkeit, academy_submissions.sichtbarkeit),
        status = 'entwurf'
  RETURNING * INTO v_neu;

  RETURN jsonb_build_object('status', v_neu.status, 'sichtbarkeit', v_neu.sichtbarkeit, 'version', v_neu.version, 'updated_at', v_neu.updated_at);
END;
$$;

-- Einreichen: Status „eingereicht“, Zeitpunkt vom Server, bei erneutem Einreichen neue Fassung.
CREATE OR REPLACE FUNCTION public.academy_uebungsmandat_einreichen(p_stueck INTEGER, p_sichtbarkeit TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_alt public.academy_submissions;
  v_neu public.academy_submissions;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF p_sichtbarkeit IS NULL OR p_sichtbarkeit NOT IN ('gruppe', 'trainerin') THEN RAISE EXCEPTION 'Bitte wähle, wer das Stück sehen darf.'; END IF;
  SELECT * INTO v_alt FROM public.academy_submissions WHERE user_id = v_uid AND stueck = p_stueck FOR UPDATE;
  IF NOT FOUND OR public.academy__um_inhalt_leer(v_alt.inhalt) THEN RAISE EXCEPTION 'Das Stück ist noch leer.'; END IF;
  IF v_alt.status IN ('eingereicht', 'angenommen') THEN RAISE EXCEPTION 'Dieses Stück ist schon eingereicht.'; END IF;

  UPDATE public.academy_submissions
     SET status = 'eingereicht',
         sichtbarkeit = p_sichtbarkeit,
         version = CASE WHEN eingereicht_at IS NULL THEN version ELSE version + 1 END,
         eingereicht_at = now()
   WHERE id = v_alt.id
  RETURNING * INTO v_neu;

  RETURN jsonb_build_object('status', v_neu.status, 'sichtbarkeit', v_neu.sichtbarkeit, 'version', v_neu.version,
                            'eingereicht_at', v_neu.eingereicht_at, 'updated_at', v_neu.updated_at);
END;
$$;

-- Eingereichtes Stück wieder öffnen (neue Fassung beginnen). Angenommene Stücke bleiben zu.
CREATE OR REPLACE FUNCTION public.academy_uebungsmandat_bearbeiten(p_stueck INTEGER)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_neu public.academy_submissions;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  UPDATE public.academy_submissions SET status = 'entwurf'
   WHERE user_id = v_uid AND stueck = p_stueck AND status = 'eingereicht'
  RETURNING * INTO v_neu;
  IF NOT FOUND THEN RAISE EXCEPTION 'Dieses Stück lässt sich gerade nicht öffnen.'; END IF;
  RETURN jsonb_build_object('status', v_neu.status, 'version', v_neu.version, 'updated_at', v_neu.updated_at);
END;
$$;

-- Rückmeldung schreiben: Trainerin immer (nicht zu Entwürfen), Lernpartner nur bei Sichtbarkeit „gruppe“.
CREATE OR REPLACE FUNCTION public.academy_uebungsmandat_kommentieren(p_submission UUID, p_text TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_sub public.academy_submissions;
  v_rolle TEXT;
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF p_text IS NULL OR char_length(btrim(p_text)) = 0 THEN RAISE EXCEPTION 'Die Rückmeldung ist leer.'; END IF;
  IF char_length(p_text) > 4000 THEN RAISE EXCEPTION 'Die Rückmeldung ist zu lang (höchstens 4.000 Zeichen).'; END IF;
  SELECT * INTO v_sub FROM public.academy_submissions WHERE id = p_submission;
  IF NOT FOUND OR v_sub.status = 'entwurf' THEN RAISE EXCEPTION 'Zu diesem Stück gibt es noch nichts Eingereichtes.'; END IF;
  IF v_sub.user_id = v_uid THEN RAISE EXCEPTION 'Zum eigenen Stück schreibst du keine Rückmeldung.'; END IF;

  IF public.academy__betreut(v_uid, v_sub.user_id) THEN
    v_rolle := 'trainerin';
  ELSIF v_sub.sichtbarkeit = 'gruppe' AND public.academy__um_ist_lernpartner(v_sub.user_id) THEN
    v_rolle := 'lernpartner';
  ELSE
    RAISE EXCEPTION 'Rückmeldungen schreiben nur die Trainerin und der Lernpartner.';
  END IF;

  INSERT INTO public.academy_submission_comments (submission_id, autor_id, rolle, text)
  VALUES (v_sub.id, v_uid, v_rolle, btrim(p_text))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Status nach der Durchsicht (nur Trainerin; für die Ansicht der Trainerin, W10).
CREATE OR REPLACE FUNCTION public.academy_uebungsmandat_status_setzen(p_submission UUID, p_status TEXT)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.academy_submissions s WHERE s.id = p_submission AND public.academy__betreut(auth.uid(), s.user_id)) THEN
    RAISE EXCEPTION 'Das darf nur die Trainerin dieser Person.';
  END IF;
  IF p_status NOT IN ('zurueck', 'angenommen') THEN RAISE EXCEPTION 'Diesen Status gibt es hier nicht.'; END IF;
  UPDATE public.academy_submissions SET status = p_status WHERE id = p_submission AND status = 'eingereicht';
  IF NOT FOUND THEN RAISE EXCEPTION 'Das Stück ist nicht eingereicht.'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.academy__um_gleiche_gruppe(UUID)                       FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy__um_ist_lernpartner(UUID)                      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy__um_inhalt_leer(JSONB)                         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_uebungsmandat()                                FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_uebungsmandat_speichern(INTEGER, JSONB, TEXT)  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_uebungsmandat_einreichen(INTEGER, TEXT)        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_uebungsmandat_bearbeiten(INTEGER)              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_uebungsmandat_kommentieren(UUID, TEXT)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_uebungsmandat_status_setzen(UUID, TEXT)        FROM PUBLIC, anon;
-- Die Richtlinien laufen mit den Rechten der angemeldeten Person: die Wrapper müssen ausführbar sein.
GRANT EXECUTE ON FUNCTION public.academy__um_gleiche_gruppe(UUID)                    TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy__um_ist_lernpartner(UUID)                   TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy__um_inhalt_leer(JSONB)                      TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_uebungsmandat()                             TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_uebungsmandat_speichern(INTEGER, JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_uebungsmandat_einreichen(INTEGER, TEXT)     TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_uebungsmandat_bearbeiten(INTEGER)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_uebungsmandat_kommentieren(UUID, TEXT)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_uebungsmandat_status_setzen(UUID, TEXT)     TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_uebungsmandat_status_setzen(UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_uebungsmandat_kommentieren(UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_uebungsmandat_bearbeiten(INTEGER);
-- DROP FUNCTION IF EXISTS public.academy_uebungsmandat_einreichen(INTEGER, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_uebungsmandat_speichern(INTEGER, JSONB, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_uebungsmandat();
-- DROP TABLE IF EXISTS public.academy_submission_comments;
-- DROP TABLE IF EXISTS public.academy_submissions;
-- DROP FUNCTION IF EXISTS public.academy__um_inhalt_leer(JSONB);
-- DROP FUNCTION IF EXISTS public.academy__um_ist_lernpartner(UUID);
-- DROP FUNCTION IF EXISTS public.academy__um_gleiche_gruppe(UUID);
