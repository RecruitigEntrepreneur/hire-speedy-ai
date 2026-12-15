-- ============================================================================
-- Akademie W16: Frage an die Gruppe · 10.12.2026
--
-- Die Trainerin stellt zu einem Thema eine Frage an ihre Gruppe. Etwa ein Drittel der Teilnehmenden
-- (mindestens drei) bekommt sie, zufällig; wer bisher seltener dran war, kommt zuerst.
-- Wer dran ist, sieht die Frage im Thema nach dem Lesetext. Die Antworten der anderen erscheinen
-- erst nach der eigenen und immer ohne Namen. Das zählt als Teilnahme, nicht als Note.
--
-- Lesen:     eigene Zuteilungen und eigene Antworten direkt; alles andere nur über die Funktionen.
--            Fremde Antworten verlassen die Datenbank nie mit user_id.
-- Schreiben: nur über die Funktionen unten.
-- ◆ Später: Auswahl automatisch per geplanter Funktion (pg_cron oder Edge Function), wenn die Gruppe
--   ein Thema erreicht. Heute stellt die Trainerin die Frage selbst.
-- ============================================================================

CREATE TABLE public.academy_prompts (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id       UUID NOT NULL REFERENCES public.academy_groups(id) ON DELETE CASCADE,
  lesson_id      UUID NOT NULL REFERENCES public.academy_lessons(id) ON DELETE CASCADE,
  frage          TEXT NOT NULL CHECK (char_length(frage) BETWEEN 5 AND 400),
  einordnung     TEXT CHECK (char_length(einordnung) <= 1000),
  einordnung_at  TIMESTAMPTZ,
  created_by     UUID NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_prompts_group_lesson ON public.academy_prompts(group_id, lesson_id);

CREATE TABLE public.academy_prompt_assignments (
  prompt_id   UUID NOT NULL REFERENCES public.academy_prompts(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (prompt_id, user_id)
);
CREATE INDEX idx_academy_prompt_assignments_user ON public.academy_prompt_assignments(user_id);

CREATE TABLE public.academy_prompt_answers (
  prompt_id   UUID NOT NULL REFERENCES public.academy_prompts(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL,
  text        TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 800),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (prompt_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Helfer
-- ---------------------------------------------------------------------------
-- Ist die angemeldete Person Trainerin der Gruppe dieser Frage? (für die Richtlinie der Zuteilungen)
CREATE OR REPLACE FUNCTION public.academy_gf_trainerin_der_frage(p_prompt UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.academy_prompts q
                 WHERE q.id = p_prompt AND public.academy__gr_ist_trainerin_von(auth.uid(), q.group_id));
$$;

CREATE OR REPLACE FUNCTION public.academy_gf_mir_zugeteilt(p_prompt UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.academy_prompt_assignments s WHERE s.prompt_id = p_prompt AND s.user_id = auth.uid());
$$;

-- Vorname der Trainerin einer Gruppe (für „Lea ordnet ein: …“)
CREATE OR REPLACE FUNCTION public.academy__gf_trainerin_name(p_group UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT split_part(nullif(btrim(p.display_name), ''), ' ', 1)
  FROM public.academy_group_members m
  JOIN public.academy_profiles p ON p.user_id = m.user_id
  WHERE m.group_id = p_group AND m.rolle = 'trainerin'
  ORDER BY m.joined_at
  LIMIT 1;
$$;

-- Eine Frage aus Sicht einer ausgewählten Person. Fremde Antworten und die Einordnung erst nach der
-- eigenen Antwort, ohne Namen, in einer festen, nicht zeitlichen Reihenfolge.
CREATE OR REPLACE FUNCTION public.academy__gf_eintrag(p_prompt UUID, p_user UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', q.id,
    'frage', q.frage,
    'created_at', q.created_at,
    'mit', (SELECT count(*) - 1 FROM public.academy_prompt_assignments s WHERE s.prompt_id = q.id),
    'meine', mine.text,
    'antworten', CASE WHEN mine.text IS NULL THEN NULL ELSE coalesce((
      SELECT jsonb_agg(a.text ORDER BY md5(q.id::text || a.user_id::text))
      FROM public.academy_prompt_answers a WHERE a.prompt_id = q.id AND a.user_id <> p_user
    ), '[]'::jsonb) END,
    'einordnung', CASE WHEN mine.text IS NULL THEN NULL ELSE q.einordnung END
  )
  FROM public.academy_prompts q
  LEFT JOIN LATERAL (SELECT a.text FROM public.academy_prompt_answers a WHERE a.prompt_id = q.id AND a.user_id = p_user) mine ON true
  WHERE q.id = p_prompt;
$$;

ALTER TABLE public.academy_prompts             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_prompt_assignments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_prompt_answers      ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_prompts_select" ON public.academy_prompts FOR SELECT TO authenticated
  USING (public.academy_gr_trainerin_von(group_id) OR public.academy_gf_mir_zugeteilt(id));
CREATE POLICY "academy_prompt_assignments_select" ON public.academy_prompt_assignments FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.academy_gf_trainerin_der_frage(prompt_id));
-- Antworten direkt nur die eigenen. Die der anderen gibt es nur namenlos über academy_gruppenfrage_thema().
CREATE POLICY "academy_prompt_answers_select" ON public.academy_prompt_answers FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

REVOKE ALL ON public.academy_prompts, public.academy_prompt_assignments, public.academy_prompt_answers FROM anon, authenticated;
-- Die Einordnung ist erst nach der eigenen Antwort sichtbar: die Spalte bleibt für direkte Abfragen gesperrt.
GRANT SELECT (id, group_id, lesson_id, frage, created_at) ON public.academy_prompts TO authenticated;
GRANT SELECT ON public.academy_prompt_assignments, public.academy_prompt_answers TO authenticated;
GRANT ALL ON public.academy_prompts, public.academy_prompt_assignments, public.academy_prompt_answers TO service_role;

-- ---------------------------------------------------------------------------
-- Frage stellen (Trainerin)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gruppenfrage_stellen(p_group UUID, p_lesson UUID, p_frage TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_frage TEXT := btrim(coalesce(p_frage, ''));
  v_n INTEGER;
  v_k INTEGER;
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__gr_ist_trainerin_von(v_uid, p_group) THEN RAISE EXCEPTION 'Fragen an die Gruppe stellt nur die Trainerin.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_lessons WHERE id = p_lesson) THEN RAISE EXCEPTION 'Dieses Thema gibt es nicht.'; END IF;
  IF char_length(v_frage) < 5 THEN RAISE EXCEPTION 'Die Frage ist zu kurz.'; END IF;
  IF char_length(v_frage) > 400 THEN RAISE EXCEPTION 'Die Frage ist zu lang (höchstens 400 Zeichen).'; END IF;

  SELECT count(*) INTO v_n FROM public.academy_group_members WHERE group_id = p_group AND rolle = 'teilnehmer';
  IF v_n = 0 THEN RAISE EXCEPTION 'In der Gruppe ist noch niemand.'; END IF;
  -- Etwa ein Drittel, mindestens drei; in kleinen Gruppen alle.
  v_k := least(v_n, greatest(3, round(v_n / 3.0)::int));

  INSERT INTO public.academy_prompts (group_id, lesson_id, frage, created_by)
  VALUES (p_group, p_lesson, v_frage, v_uid)
  RETURNING id INTO v_id;

  -- Zufällig, aber wer in dieser Gruppe bisher seltener dran war, kommt zuerst.
  INSERT INTO public.academy_prompt_assignments (prompt_id, user_id)
  SELECT v_id, m.user_id
  FROM public.academy_group_members m
  WHERE m.group_id = p_group AND m.rolle = 'teilnehmer'
  ORDER BY (SELECT count(*) FROM public.academy_prompt_assignments s
            JOIN public.academy_prompts q ON q.id = s.prompt_id
            WHERE q.group_id = p_group AND s.user_id = m.user_id AND q.id <> v_id), random()
  LIMIT v_k;

  RETURN jsonb_build_object('id', v_id, 'ausgewaehlt', v_k, 'teilnehmende', v_n);
END;
$$;

-- ---------------------------------------------------------------------------
-- Alles zu einem Thema: für Ausgewählte ihre Fragen, für die Trainerin die Fragen ihrer Gruppe
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gruppenfrage_thema(p_lesson UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_gid := public.academy__gruppe_von(v_uid);
  IF v_gid IS NULL THEN RETURN NULL; END IF;

  IF public.academy__gr_ist_trainerin_von(v_uid, v_gid) THEN
    RETURN (
      SELECT jsonb_build_object(
        'rolle', 'trainerin',
        'trainerin', public.academy__gf_trainerin_name(v_gid),
        'gruppe', jsonb_build_object(
          'id', g.id, 'name', g.name,
          'teilnehmende', (SELECT count(*) FROM public.academy_group_members m WHERE m.group_id = g.id AND m.rolle = 'teilnehmer')
        ),
        'fragen', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', q.id, 'frage', q.frage, 'created_at', q.created_at, 'einordnung', q.einordnung,
            'ausgewaehlt', (SELECT count(*) FROM public.academy_prompt_assignments s WHERE s.prompt_id = q.id),
            -- Auch die Trainerin sieht die Antworten ohne Namen; gezählt wird nur, wie viele geantwortet haben.
            'antworten', coalesce((
              SELECT jsonb_agg(a.text ORDER BY md5(q.id::text || a.user_id::text))
              FROM public.academy_prompt_answers a WHERE a.prompt_id = q.id
            ), '[]'::jsonb)
          ) ORDER BY q.created_at DESC)
          FROM public.academy_prompts q WHERE q.group_id = g.id AND q.lesson_id = p_lesson
        ), '[]'::jsonb)
      )
      FROM public.academy_groups g WHERE g.id = v_gid
    );
  END IF;

  RETURN jsonb_build_object(
    'rolle', 'teilnehmer',
    'trainerin', public.academy__gf_trainerin_name(v_gid),
    'gruppe', NULL,
    'fragen', coalesce((
      SELECT jsonb_agg(public.academy__gf_eintrag(q.id, v_uid) ORDER BY q.created_at DESC)
      FROM public.academy_prompts q
      JOIN public.academy_prompt_assignments s ON s.prompt_id = q.id AND s.user_id = v_uid
      WHERE q.lesson_id = p_lesson
    ), '[]'::jsonb)
  );
END;
$$;

-- Antworten (einmal; danach erscheinen die Antworten der anderen)
CREATE OR REPLACE FUNCTION public.academy_gruppenfrage_antworten(p_prompt UUID, p_text TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_text TEXT := btrim(coalesce(p_text, ''));
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_prompt_assignments WHERE prompt_id = p_prompt AND user_id = v_uid) THEN
    RAISE EXCEPTION 'Diese Frage ist nicht an dich gestellt.';
  END IF;
  IF v_text = '' THEN RAISE EXCEPTION 'Die Antwort ist leer.'; END IF;
  IF char_length(v_text) > 800 THEN RAISE EXCEPTION 'Die Antwort ist zu lang (höchstens 800 Zeichen).'; END IF;
  INSERT INTO public.academy_prompt_answers (prompt_id, user_id, text) VALUES (p_prompt, v_uid, v_text)
  ON CONFLICT (prompt_id, user_id) DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Du hast schon geantwortet.'; END IF;
  RETURN public.academy__gf_eintrag(p_prompt, v_uid);
END;
$$;

-- Einordnen (Trainerin). Leerer Text nimmt die Einordnung zurück.
CREATE OR REPLACE FUNCTION public.academy_gruppenfrage_einordnen(p_prompt UUID, p_text TEXT)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gid UUID;
  v_text TEXT := nullif(btrim(coalesce(p_text, '')), '');
BEGIN
  SELECT group_id INTO v_gid FROM public.academy_prompts WHERE id = p_prompt;
  IF v_gid IS NULL THEN RAISE EXCEPTION 'Diese Frage gibt es nicht.'; END IF;
  IF NOT public.academy__gr_ist_trainerin_von(auth.uid(), v_gid) THEN RAISE EXCEPTION 'Einordnen darf nur die Trainerin der Gruppe.'; END IF;
  IF char_length(coalesce(v_text, '')) > 1000 THEN RAISE EXCEPTION 'Die Einordnung ist zu lang (höchstens 1.000 Zeichen).'; END IF;
  UPDATE public.academy_prompts SET einordnung = v_text, einordnung_at = CASE WHEN v_text IS NULL THEN NULL ELSE now() END
  WHERE id = p_prompt;
END;
$$;

-- Offene Fragen an mich (für die Karte auf dem Lernweg), nur in Modulen, die schon offen sind.
CREATE OR REPLACE FUNCTION public.academy_gruppenfrage_offen()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', q.id, 'lesson_id', q.lesson_id, 'frage', q.frage,
      'modul', mo.sort_order, 'thema', l.sort_order, 'titel', l.title
    ) ORDER BY q.created_at)
    FROM public.academy_prompts q
    JOIN public.academy_prompt_assignments s ON s.prompt_id = q.id AND s.user_id = v_uid
    JOIN public.academy_lessons l ON l.id = q.lesson_id
    JOIN public.academy_modules mo ON mo.id = l.module_id
    WHERE NOT EXISTS (SELECT 1 FROM public.academy_prompt_answers a WHERE a.prompt_id = q.id AND a.user_id = v_uid)
      AND public.academy__module_unlocked(v_uid, mo.id)
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.academy__gf_trainerin_name(UUID)               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__gf_eintrag(UUID, UUID)                FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_gf_trainerin_der_frage(UUID)           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gf_mir_zugeteilt(UUID)                 FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppenfrage_stellen(UUID, UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppenfrage_thema(UUID)               FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppenfrage_antworten(UUID, TEXT)     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppenfrage_einordnen(UUID, TEXT)     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppenfrage_offen()                   FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_gf_trainerin_der_frage(UUID)        TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gf_mir_zugeteilt(UUID)              TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppenfrage_stellen(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppenfrage_thema(UUID)            TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppenfrage_antworten(UUID, TEXT)  TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppenfrage_einordnen(UUID, TEXT)  TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppenfrage_offen()                TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_gruppenfrage_offen();
-- DROP FUNCTION IF EXISTS public.academy_gruppenfrage_einordnen(UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_gruppenfrage_antworten(UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_gruppenfrage_thema(UUID);
-- DROP FUNCTION IF EXISTS public.academy_gruppenfrage_stellen(UUID, UUID, TEXT);
-- DROP TABLE IF EXISTS public.academy_prompt_answers, public.academy_prompt_assignments, public.academy_prompts CASCADE;
-- DROP FUNCTION IF EXISTS public.academy__gf_eintrag(UUID, UUID), public.academy__gf_trainerin_name(UUID),
--   public.academy_gf_mir_zugeteilt(UUID), public.academy_gf_trainerin_der_frage(UUID);
