-- ============================================================================
-- Akademie: Wiederholen nach 2, 7 und 21 Tagen und Notizen je Thema (10.12.2026)
--
-- Vorbilder (AKADEMIE_ZIELBILD.md Abschnitt 4, AKADEMIE_UX_KNIFFE.md):
--   * Abruffragen kommen nach 2, 7 und 21 Tagen wieder; „Für heute erledigt“ statt endloser Schleife.
--   * Trailhead: Wiederholen ohne Folgen für die Wertung.
--   * Masterplan: markierte Textstelle wird zur Notiz.
-- Wertung, Freischaltung und Modul-Tests bleiben unverändert. Wiederholungen zählen für nichts.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Wiederholungen
-- step 1 = fällig 2 Tage nach dem ersten Beantworten, 2 = nach weiteren 7, 3 = nach weiteren 21, 4 = fertig.
-- Falsch beantwortet: zurück auf Stufe 1, fällig am nächsten Tag.
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_review_items (
  user_id          UUID NOT NULL,
  question_id      UUID NOT NULL REFERENCES public.academy_questions(id) ON DELETE CASCADE,
  step             SMALLINT NOT NULL DEFAULT 1 CHECK (step BETWEEN 1 AND 4),
  due_at           TIMESTAMPTZ,
  last_answered_at TIMESTAMPTZ,
  last_correct     BOOLEAN,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, question_id)
);
CREATE INDEX idx_academy_review_due ON public.academy_review_items(user_id, due_at) WHERE step < 4;

ALTER TABLE public.academy_review_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_review_select_own" ON public.academy_review_items
  FOR SELECT USING (user_id = (select auth.uid()));
CREATE POLICY "academy_review_admin_all" ON public.academy_review_items
  FOR ALL USING (has_role((select auth.uid()), 'admin'::app_role));
GRANT ALL ON public.academy_review_items TO service_role;
GRANT SELECT ON public.academy_review_items TO authenticated;

-- Jede in einer Abfrage (kind = 'topic') neu beantwortete Frage kommt in die Wiederholung.
CREATE OR REPLACE FUNCTION public.academy__enqueue_reviews()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.kind <> 'topic' THEN RETURN NEW; END IF;
  INSERT INTO public.academy_review_items (user_id, question_id, step, due_at)
  SELECT NEW.user_id, k::uuid, 1, now() + interval '2 days'
  FROM jsonb_object_keys(NEW.results) k
  WHERE NOT (coalesce(OLD.results, '{}'::jsonb) ? k)
  ON CONFLICT (user_id, question_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_academy_enqueue_reviews
  AFTER UPDATE OF results ON public.academy_quiz_attempts
  FOR EACH ROW EXECUTE FUNCTION public.academy__enqueue_reviews();

-- Heute fällige Wiederholungen: höchstens p_limit Fragen, ohne Lösung.
CREATE OR REPLACE FUNCTION public.academy_review_today(p_limit INTEGER DEFAULT 5)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  RETURN jsonb_build_object(
    'due_count', (SELECT count(*) FROM public.academy_review_items r
                  WHERE r.user_id = v_uid AND r.step < 4 AND r.due_at <= now()),
    'next_due_at', (SELECT min(r.due_at) FROM public.academy_review_items r
                    WHERE r.user_id = v_uid AND r.step < 4 AND r.due_at > now()),
    'questions', (
      SELECT coalesce(jsonb_agg(x.q ORDER BY x.due_at), '[]'::jsonb) FROM (
        SELECT r.due_at,
               public.academy__public_question(q)
                 || jsonb_build_object('lesson_title', l.title,
                                       'learned_days_ago', greatest(0, extract(day FROM now() - r.created_at)::int),
                                       'step', r.step) AS q
        FROM public.academy_review_items r
        JOIN public.academy_questions q ON q.id = r.question_id AND q.active
        JOIN public.academy_lessons l ON l.id = q.lesson_id
        WHERE r.user_id = v_uid AND r.step < 4 AND r.due_at <= now()
        ORDER BY r.due_at
        LIMIT greatest(1, least(coalesce(p_limit, 5), 20))
      ) x
    )
  );
END;
$$;

-- Eine Wiederholung beantworten: Rückmeldung mit Begründung, nächste Stufe planen.
CREATE OR REPLACE FUNCTION public.academy_review_answer(p_question UUID, p_answer JSONB)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  r public.academy_review_items;
  q public.academy_questions;
  k public.academy_question_keys;
  v_ok BOOLEAN;
  v_step SMALLINT;
  v_due TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO r FROM public.academy_review_items
  WHERE user_id = v_uid AND question_id = p_question FOR UPDATE;
  IF r.question_id IS NULL OR r.step >= 4 OR r.due_at > now() THEN
    RAISE EXCEPTION 'Diese Frage ist gerade nicht zum Wiederholen fällig.';
  END IF;

  SELECT * INTO q FROM public.academy_questions WHERE id = p_question;
  SELECT * INTO k FROM public.academy_question_keys WHERE question_id = p_question;
  v_ok := public.academy__answer_correct(q.type, k.correct, p_answer);

  IF v_ok THEN
    v_step := r.step + 1;
    v_due := CASE v_step WHEN 2 THEN now() + interval '7 days'
                         WHEN 3 THEN now() + interval '21 days'
                         ELSE NULL END;
  ELSE
    v_step := 1;
    v_due := now() + interval '1 day';
  END IF;

  UPDATE public.academy_review_items
  SET step = v_step, due_at = v_due, last_answered_at = now(), last_correct = v_ok
  WHERE user_id = v_uid AND question_id = p_question;

  RETURN jsonb_build_object(
    'correct', v_ok,
    'correct_answer', k.correct,
    'explanation', k.explanation,
    'step', v_step,
    'next_due_at', v_due
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2) Notizen je Thema (eigene, privat)
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_notes (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL DEFAULT auth.uid(),
  lesson_id  UUID NOT NULL REFERENCES public.academy_lessons(id) ON DELETE CASCADE,
  quote      TEXT,
  body       TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT academy_notes_len CHECK (char_length(coalesce(quote, '')) <= 2000 AND char_length(body) <= 4000)
);
CREATE INDEX idx_academy_notes_user_lesson ON public.academy_notes(user_id, lesson_id);
CREATE TRIGGER trg_academy_notes_updated_at BEFORE UPDATE ON public.academy_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.academy_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_notes_own" ON public.academy_notes
  FOR ALL USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
GRANT ALL ON public.academy_notes TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_notes TO authenticated;

-- ----------------------------------------------------------------------------
-- Rechte
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.academy__enqueue_reviews()                 FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_review_today(INTEGER)              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_review_answer(UUID, JSONB)         FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_review_today(INTEGER)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_review_answer(UUID, JSONB)      TO authenticated;
