-- ============================================================================
-- Akademie W17 · Frag die Akademie (10.12.2026)
--
-- Version 1 ohne Sprachmodell: Die Antwort sind die drei passendsten Absätze aus den Lektionen
-- und Vorlagen, gefunden mit deutscher Volltextsuche. Bewertet nichts, schaltet nichts frei
-- (AKADEMIE_UX_KNIFFE.md Erkenntnis 7, EU AI Act Anhang III Nr. 3). Während eines offenen
-- Modultests lehnt der Server ab.
--
-- Hier liegt auch die Absatz-Tabelle, die W18 (Suche, Migration …150400) mitbenutzt.
-- Reihenfolge beim Zurücknehmen: erst …150400 (Suche), dann diese Datei.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Absätze der Lektionen und Vorlagen (wird aus academy_lessons gebaut)
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_lesson_absaetze (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lesson_id  UUID NOT NULL REFERENCES public.academy_lessons(id) ON DELETE CASCADE,
  art        TEXT NOT NULL CHECK (art IN ('lektion', 'vorlage')),
  pos        INTEGER NOT NULL,
  abschnitt  TEXT,                -- Zwischenüberschrift („## …“), unter der der Absatz steht
  text       TEXT NOT NULL,       -- ohne **, Listenpunkte behalten „- “
  tsv        TSVECTOR GENERATED ALWAYS AS (
               setweight(to_tsvector('german', coalesce(abschnitt, '')), 'B')
               || setweight(to_tsvector('german', text), 'A')
             ) STORED,
  UNIQUE (lesson_id, art, pos)
);
CREATE INDEX idx_academy_lesson_absaetze_tsv ON public.academy_lesson_absaetze USING GIN (tsv);

ALTER TABLE public.academy_lesson_absaetze ENABLE ROW LEVEL SECURITY;
-- Lesen wie die Lektionen selbst: angemeldet und nur aus veröffentlichten Kursen
CREATE POLICY "academy_lesson_absaetze_read_published" ON public.academy_lesson_absaetze
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.academy_lessons l
    JOIN public.academy_modules m ON m.id = l.module_id
    JOIN public.academy_courses c ON c.id = m.course_id
    WHERE l.id = academy_lesson_absaetze.lesson_id AND c.published = true
  ));
CREATE POLICY "academy_lesson_absaetze_admin_all" ON public.academy_lesson_absaetze
  FOR ALL TO authenticated USING (has_role((select auth.uid()), 'admin'::app_role));
GRANT ALL ON public.academy_lesson_absaetze TO service_role;
GRANT SELECT ON public.academy_lesson_absaetze TO authenticated;

-- Zerlegt Lesetext und Vorlage in Absätze. Leerzeile oder „## “ beendet einen Absatz; endet ein
-- Absatz mit „:“, gehört die folgende Liste noch dazu.
CREATE OR REPLACE FUNCTION public.academy__absaetze_aufbauen(p_lesson UUID DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  l RECORD;
  v_art TEXT;
  v_txt TEXT;
  zeile TEXT;
  v_abschnitt TEXT;
  v_puffer TEXT[];
  v_pos INTEGER;
  v_n INTEGER := 0;
BEGIN
  DELETE FROM public.academy_lesson_absaetze WHERE p_lesson IS NULL OR lesson_id = p_lesson;
  FOR l IN SELECT id, body, vorlage_body FROM public.academy_lessons WHERE p_lesson IS NULL OR id = p_lesson LOOP
    FOREACH v_art IN ARRAY ARRAY['lektion', 'vorlage'] LOOP
      v_txt := CASE v_art WHEN 'lektion' THEN l.body ELSE l.vorlage_body END;
      CONTINUE WHEN coalesce(btrim(v_txt), '') = '';
      v_abschnitt := NULL;
      v_puffer := '{}';
      v_pos := 0;
      -- eine leere Zeile am Ende sorgt dafür, dass der letzte Absatz auch gespeichert wird
      FOR zeile IN SELECT regexp_split_to_table(replace(v_txt, E'\r', '') || E'\n', E'\n') LOOP
        zeile := btrim(zeile);
        IF zeile = '' OR zeile LIKE '## %' THEN
          IF zeile = '' AND cardinality(v_puffer) > 0 AND right(v_puffer[cardinality(v_puffer)], 1) = ':' THEN
            CONTINUE;
          END IF;
          IF cardinality(v_puffer) > 0 THEN
            v_pos := v_pos + 1;
            INSERT INTO public.academy_lesson_absaetze (lesson_id, art, pos, abschnitt, text)
            VALUES (l.id, v_art, v_pos, v_abschnitt, replace(array_to_string(v_puffer, E'\n'), '**', ''));
            v_n := v_n + 1;
            v_puffer := '{}';
          END IF;
          IF zeile LIKE '## %' THEN v_abschnitt := btrim(substr(zeile, 4)); END IF;
        ELSE
          v_puffer := v_puffer || zeile;
        END IF;
      END LOOP;
      IF cardinality(v_puffer) > 0 THEN
        v_pos := v_pos + 1;
        INSERT INTO public.academy_lesson_absaetze (lesson_id, art, pos, abschnitt, text)
        VALUES (l.id, v_art, v_pos, v_abschnitt, replace(array_to_string(v_puffer, E'\n'), '**', ''));
        v_n := v_n + 1;
      END IF;
    END LOOP;
  END LOOP;
  RETURN v_n;
END;
$$;

-- Ändert sich ein Lesetext oder eine Vorlage, werden ihre Absätze neu gebaut.
CREATE OR REPLACE FUNCTION public.academy__absaetze_nach_aenderung()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.academy__absaetze_aufbauen(NEW.id);
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_academy_lessons_absaetze
  AFTER INSERT OR UPDATE OF body, vorlage_body ON public.academy_lessons
  FOR EACH ROW EXECUTE FUNCTION public.academy__absaetze_nach_aenderung();

-- Alles neu aufbauen (Admin), z. B. nach einem Import, der den Trigger umgangen hat.
CREATE OR REPLACE FUNCTION public.academy_absaetze_neu_aufbauen()
RETURNS INTEGER
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  RETURN public.academy__absaetze_aufbauen(NULL);
END;
$$;

-- ----------------------------------------------------------------------------
-- 2) Wenige Synonyme, die die deutsche Volltextsuche nicht kennt
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_suchwort_synonyme (
  wort     TEXT PRIMARY KEY,
  synonyme TEXT[] NOT NULL
);
ALTER TABLE public.academy_suchwort_synonyme ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_suchwort_synonyme_read" ON public.academy_suchwort_synonyme
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "academy_suchwort_synonyme_admin_all" ON public.academy_suchwort_synonyme
  FOR ALL TO authenticated USING (has_role((select auth.uid()), 'admin'::app_role))
  WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
GRANT ALL ON public.academy_suchwort_synonyme TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_suchwort_synonyme TO authenticated;

INSERT INTO public.academy_suchwort_synonyme (wort, synonyme) VALUES
  ('Kundenname',      ARRAY['Firmenname', 'Name des Kunden']),
  ('Firmenname',      ARRAY['Kundenname', 'Name des Kunden']),
  ('Erstanruf',       ARRAY['erster Anruf', 'erste Anruf']),
  ('Kündigungszeit',  ARRAY['Kündigungsfrist']),
  ('Kündigungsfrist', ARRAY['Kündigungszeit']),
  ('Provision',       ARRAY['Honorar']),
  ('CV',              ARRAY['Lebenslauf']);

-- Suchbegriffe: je Wort eine tsquery (mit Synonymen als ODER). p_prefix = true für die Suche
-- beim Tippen („Kündig“ findet „Kündigungsfrist“).
CREATE OR REPLACE FUNCTION public.academy__such_terme(p_text TEXT, p_prefix BOOLEAN DEFAULT false)
RETURNS tsquery[]
LANGUAGE plpgsql STABLE
SET search_path = public
AS $$
DECLARE
  w TEXT;
  q tsquery;
  s TEXT;
  v_out tsquery[] := '{}';
BEGIN
  FOR w IN
    SELECT x FROM (
      SELECT x, min(n) AS n
      FROM regexp_split_to_table(left(coalesce(p_text, ''), 300), '[^[:alnum:]äöüßÄÖÜ]+') WITH ORDINALITY AS t(x, n)
      WHERE char_length(x) >= 2
      GROUP BY x
    ) y ORDER BY n LIMIT 12
  LOOP
    q := to_tsquery('german', w || CASE WHEN p_prefix THEN ':*' ELSE '' END);
    CONTINUE WHEN numnode(q) = 0;
    FOR s IN
      SELECT unnest(y.synonyme) FROM public.academy_suchwort_synonyme y
      WHERE to_tsquery('german', y.wort)::text = to_tsquery('german', w)::text
    LOOP
      q := q || phraseto_tsquery('german', s);
    END LOOP;
    v_out := v_out || q;
  END LOOP;
  RETURN v_out;
END;
$$;

-- Hat die Person gerade einen Modultest offen?
CREATE OR REPLACE FUNCTION public.academy__modultest_offen(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.academy_quiz_attempts a
    WHERE a.user_id = p_user AND a.kind = 'module' AND a.finished_at IS NULL
  );
$$;

-- ----------------------------------------------------------------------------
-- 3) Frag die Akademie: die drei besten Absätze mit Quelle
-- ----------------------------------------------------------------------------
-- Gewichtung: Je seltener ein gefundenes Wort in allen Absätzen ist, desto mehr zählt es
-- (so schlägt „Kundenname“ das häufige „darf“). Danach ts_rank.
CREATE OR REPLACE FUNCTION public.academy_frag(p_frage TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_frage TEXT := btrim(left(coalesce(p_frage, ''), 500));
  v_terme tsquery[];
  v_oder tsquery;
  v_alle NUMERIC;
  i INTEGER;
  v_absaetze JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF public.academy__modultest_offen(v_uid) THEN
    RAISE EXCEPTION 'Während des Modultests ist die Hilfe aus.' USING HINT = 'modultest';
  END IF;
  IF char_length(v_frage) < 3 THEN RAISE EXCEPTION 'Schreib deine Frage in ein paar Worten.'; END IF;

  v_terme := public.academy__such_terme(v_frage, false);
  IF cardinality(v_terme) = 0 THEN
    RETURN jsonb_build_object('frage', v_frage, 'absaetze', '[]'::jsonb, 'ki', false);
  END IF;
  v_oder := v_terme[1];
  FOR i IN 2..cardinality(v_terme) LOOP v_oder := v_oder || v_terme[i]; END LOOP;

  SELECT count(*) INTO v_alle FROM public.academy_lesson_absaetze;

  WITH terme AS (
    SELECT t.q, (SELECT count(*) FROM public.academy_lesson_absaetze a WHERE a.tsv @@ t.q) AS df
    FROM unnest(v_terme) AS t(q)
  ),
  kandidaten AS (
    SELECT a.id, a.lesson_id, a.art, a.abschnitt, a.text, a.pos,
           (SELECT coalesce(sum(ln((v_alle + 1) / (t.df + 0.5))), 0) FROM terme t WHERE a.tsv @@ t.q) AS gewicht,
           ts_rank(a.tsv, v_oder) AS rang
    FROM public.academy_lesson_absaetze a
    WHERE a.tsv @@ v_oder
  ),
  beste AS (
    SELECT k.* FROM kandidaten k ORDER BY k.gewicht DESC, k.rang DESC, k.pos LIMIT 3
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', b.id,
           'lesson_id', b.lesson_id,
           'nummer', m.sort_order || '.' || l.sort_order,
           'lektion', l.title,
           'art', b.art,
           'vorlage', CASE WHEN b.art = 'vorlage' THEN l.vorlage_title END,
           'abschnitt', b.abschnitt,
           'text', b.text,
           'gesperrt', NOT public.academy__module_unlocked(v_uid, l.module_id)
         ) ORDER BY b.gewicht DESC, b.rang DESC, b.pos), '[]'::jsonb)
  INTO v_absaetze
  FROM beste b
  JOIN public.academy_lessons l ON l.id = b.lesson_id
  JOIN public.academy_modules m ON m.id = l.module_id
  JOIN public.academy_courses c ON c.id = m.course_id AND c.published;

  -- KI-Stelle (später, ◆ erst nach Entscheidung): Eine Edge Function „academy-frag-ki“ bekommt
  -- NUR diese Absätze und die Frage und formuliert daraus eine kurze Antwort. Pflicht: jede Aussage
  -- mit Quelle (Lektions-ID aus den Absätzen), Kennzeichnung „von KI formuliert“, keine Bewertung,
  -- keine Freischaltung, im Modultest aus. Dann hier 'ki' = true und das Feld 'antwort' ergänzen.
  RETURN jsonb_build_object('frage', v_frage, 'absaetze', v_absaetze, 'ki', false);
END;
$$;

-- „Hilf mir üben“: eine passende Fallfrage aus der Abfrage der Lektion, OHNE Lösung
-- (academy__public_question). Geprüft wird die Antwort nur in der Abfrage selbst.
CREATE OR REPLACE FUNCTION public.academy_frag_ueben(p_lesson UUID, p_frage TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lesson public.academy_lessons;
  v_terme tsquery[];
  v_oder tsquery;
  i INTEGER;
  q public.academy_questions;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF public.academy__modultest_offen(v_uid) THEN
    RAISE EXCEPTION 'Während des Modultests ist die Hilfe aus.' USING HINT = 'modultest';
  END IF;
  SELECT * INTO v_lesson FROM public.academy_lessons WHERE id = p_lesson;
  IF v_lesson.id IS NULL THEN RAISE EXCEPTION 'Thema nicht gefunden.'; END IF;
  IF NOT public.academy__module_unlocked(v_uid, v_lesson.module_id) THEN
    RAISE EXCEPTION 'Dieses Modul ist noch gesperrt.';
  END IF;

  v_terme := public.academy__such_terme(p_frage, false);
  IF cardinality(v_terme) > 0 THEN
    v_oder := v_terme[1];
    FOR i IN 2..cardinality(v_terme) LOOP v_oder := v_oder || v_terme[i]; END LOOP;
  END IF;

  SELECT * INTO q FROM public.academy_questions x
  WHERE x.lesson_id = v_lesson.id AND x.active
    AND EXISTS (SELECT 1 FROM public.academy_question_keys k WHERE k.question_id = x.id)
  ORDER BY
    (v_oder IS NOT NULL AND to_tsvector('german', coalesce(x.case_text, '') || ' ' || x.prompt) @@ v_oder) DESC,
    (x.case_text IS NOT NULL) DESC,
    random()
  LIMIT 1;
  IF q.id IS NULL THEN RAISE EXCEPTION 'Für dieses Thema gibt es noch keine Fragen.'; END IF;

  RETURN public.academy__public_question(q) || jsonb_build_object('lesson_id', v_lesson.id, 'lektion', v_lesson.title);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4) Daumen hoch / runter
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_frag_feedback (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL DEFAULT auth.uid(),
  frage       TEXT NOT NULL CHECK (char_length(frage) BETWEEN 1 AND 500),
  absatz_ids  BIGINT[] NOT NULL DEFAULT '{}',
  hilfreich   BOOLEAN NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_frag_feedback_created ON public.academy_frag_feedback(created_at DESC);

ALTER TABLE public.academy_frag_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_frag_feedback_own" ON public.academy_frag_feedback
  FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "academy_frag_feedback_admin_select" ON public.academy_frag_feedback
  FOR SELECT TO authenticated USING (has_role((select auth.uid()), 'admin'::app_role));
GRANT ALL ON public.academy_frag_feedback TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_frag_feedback TO authenticated;

-- ----------------------------------------------------------------------------
-- Rechte und erstes Befüllen
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.academy__absaetze_aufbauen(UUID)          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__absaetze_nach_aenderung()        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__such_terme(TEXT, BOOLEAN)        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__modultest_offen(UUID)            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_absaetze_neu_aufbauen()           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_frag(TEXT)                        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_frag_ueben(UUID, TEXT)            FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_absaetze_neu_aufbauen()        TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_frag(TEXT)                     TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_frag_ueben(UUID, TEXT)         TO authenticated;

SELECT public.academy__absaetze_aufbauen(NULL);

-- Zurücknehmen (vorher …150400_academy_suche zurücknehmen):
-- DROP FUNCTION IF EXISTS public.academy_frag_ueben(UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_frag(TEXT);
-- DROP TABLE IF EXISTS public.academy_frag_feedback;
-- DROP FUNCTION IF EXISTS public.academy__modultest_offen(UUID);
-- DROP FUNCTION IF EXISTS public.academy__such_terme(TEXT, BOOLEAN);
-- DROP TABLE IF EXISTS public.academy_suchwort_synonyme;
-- DROP FUNCTION IF EXISTS public.academy_absaetze_neu_aufbauen();
-- DROP TRIGGER IF EXISTS trg_academy_lessons_absaetze ON public.academy_lessons;
-- DROP FUNCTION IF EXISTS public.academy__absaetze_nach_aenderung();
-- DROP FUNCTION IF EXISTS public.academy__absaetze_aufbauen(UUID);
-- DROP TABLE IF EXISTS public.academy_lesson_absaetze;
