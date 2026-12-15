-- ============================================================================
-- Akademie W15 · Video-Lektion mit Kapiteln und Transkript (10.12.2026)
--
-- Vorbilder (AKADEMIE_UX_KNIFFE.md L2): Kapitel, mitlaufende Mitschrift, Notiz mit Zeitmarke,
-- Untertitel für alle Videos (WCAG 1.2.2), „Weiterschauen ab …“.
-- Produktiv kommen die Videos aus Mux oder Bunny Stream (HLS) mit WebVTT-Untertiteln;
-- video_url zeigt dann auf die Wiedergabe-Adresse, video_captions_url auf die .vtt-Datei.
-- ============================================================================

-- 1) Kapitel, Transkript und Untertitel je Lektion
--    video_chapters:   [{"sek": 0, "titel": "Was erlaubt ist"}, …]   (aufsteigend)
--    video_transcript: [{"sek": 0, "text": "…"}, …]                   (aufsteigend)
ALTER TABLE public.academy_lessons
  ADD COLUMN IF NOT EXISTS video_chapters     JSONB,
  ADD COLUMN IF NOT EXISTS video_transcript   JSONB,
  ADD COLUMN IF NOT EXISTS video_captions_url TEXT;

ALTER TABLE public.academy_lessons
  ADD CONSTRAINT academy_lessons_video_chapters_chk   CHECK (video_chapters   IS NULL OR jsonb_typeof(video_chapters)   = 'array'),
  ADD CONSTRAINT academy_lessons_video_transcript_chk CHECK (video_transcript IS NULL OR jsonb_typeof(video_transcript) = 'array');

-- 2) Notizen mit Zeitmarke (null = Notiz ohne Videostelle, wie bisher)
ALTER TABLE public.academy_notes
  ADD COLUMN IF NOT EXISTS sekunde INTEGER;
ALTER TABLE public.academy_notes
  ADD CONSTRAINT academy_notes_sekunde_chk CHECK (sekunde IS NULL OR sekunde BETWEEN 0 AND 86400);

-- 3) Wo die Person im Video steht. max_sekunden steigt nur (wie weit sie schon geschaut hat).
CREATE TABLE public.academy_video_progress (
  user_id      UUID NOT NULL DEFAULT auth.uid(),
  lesson_id    UUID NOT NULL REFERENCES public.academy_lessons(id) ON DELETE CASCADE,
  sekunden     INTEGER NOT NULL DEFAULT 0 CHECK (sekunden BETWEEN 0 AND 86400),
  max_sekunden INTEGER NOT NULL DEFAULT 0 CHECK (max_sekunden BETWEEN 0 AND 86400),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE OR REPLACE FUNCTION public.academy__video_max_steigt()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.max_sekunden := greatest(OLD.max_sekunden, NEW.max_sekunden, NEW.sekunden);
  ELSE
    NEW.max_sekunden := greatest(NEW.max_sekunden, NEW.sekunden);
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_academy_video_max_steigt BEFORE INSERT OR UPDATE ON public.academy_video_progress
  FOR EACH ROW EXECUTE FUNCTION public.academy__video_max_steigt();

ALTER TABLE public.academy_video_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_video_progress_select_own" ON public.academy_video_progress
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "academy_video_progress_admin_all" ON public.academy_video_progress
  FOR ALL TO authenticated USING (has_role((select auth.uid()), 'admin'::app_role));

GRANT ALL ON public.academy_video_progress TO service_role;
GRANT SELECT ON public.academy_video_progress TO authenticated;

-- Stand merken (geschrieben wird nur hierüber)
CREATE OR REPLACE FUNCTION public.academy_video_merken(p_lesson UUID, p_sekunden INTEGER)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_sek INTEGER := least(greatest(coalesce(p_sekunden, 0), 0), 86400);
  r public.academy_video_progress;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_lessons l WHERE l.id = p_lesson AND l.video_url IS NOT NULL) THEN
    RAISE EXCEPTION 'Zu diesem Thema gibt es kein Video.';
  END IF;
  INSERT INTO public.academy_video_progress (user_id, lesson_id, sekunden, max_sekunden)
  VALUES (v_uid, p_lesson, v_sek, v_sek)
  ON CONFLICT (user_id, lesson_id) DO UPDATE SET sekunden = EXCLUDED.sekunden, max_sekunden = EXCLUDED.max_sekunden
  RETURNING * INTO r;
  RETURN jsonb_build_object('sekunden', r.sekunden, 'max_sekunden', r.max_sekunden);
END;
$$;

REVOKE ALL ON FUNCTION public.academy__video_max_steigt()                FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_video_merken(UUID, INTEGER)        FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_video_merken(UUID, INTEGER)     TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_video_merken(UUID, INTEGER);
-- DROP TABLE IF EXISTS public.academy_video_progress;
-- DROP FUNCTION IF EXISTS public.academy__video_max_steigt();
-- ALTER TABLE public.academy_notes DROP CONSTRAINT IF EXISTS academy_notes_sekunde_chk, DROP COLUMN IF EXISTS sekunde;
-- ALTER TABLE public.academy_lessons
--   DROP CONSTRAINT IF EXISTS academy_lessons_video_chapters_chk,
--   DROP CONSTRAINT IF EXISTS academy_lessons_video_transcript_chk,
--   DROP COLUMN IF EXISTS video_chapters, DROP COLUMN IF EXISTS video_transcript, DROP COLUMN IF EXISTS video_captions_url;
