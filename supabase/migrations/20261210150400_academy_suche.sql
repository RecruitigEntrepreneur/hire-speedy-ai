-- ============================================================================
-- Akademie W18 · Suche über alles (10.12.2026)
--
-- Eine Suche über Lektionen, Vorlagen und die eigenen Notizen, deutsche Volltextsuche mit
-- Vorsilben-Treffern beim Tippen. Nutzt die Absatz-Tabelle und die Suchbegriffe aus W17
-- (Migration 20261210150300_academy_fragen.sql) und muss vor ihr zurückgenommen werden.
-- Treffer im Ausschnitt sind mit chr(2) … chr(3) markiert; die Oberfläche macht daraus <mark>.
-- ============================================================================

-- Absatz für den Ausschnitt glätten: Listenpunkte als „ · “ in einer Zeile
CREATE OR REPLACE FUNCTION public.academy__such_ausschnitt_text(p TEXT)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $f$
  SELECT regexp_replace(regexp_replace(coalesce(p, ''), '^- ', ''), '\n(- )?', ' · ', 'g');
$f$;

CREATE OR REPLACE FUNCTION public.academy_suche(p_q TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_terme tsquery[];
  v_q tsquery;
  i INTEGER;
  v_hl TEXT := format('StartSel=%s, StopSel=%s, MaxWords=24, MinWords=10, ShortWord=2, MaxFragments=1', chr(2), chr(3));
  v_hl_titel TEXT := format('StartSel=%s, StopSel=%s, HighlightAll=true', chr(2), chr(3));
  v_lektionen JSONB;
  v_vorlagen JSONB;
  v_notizen JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_terme := public.academy__such_terme(p_q, true);
  IF cardinality(v_terme) = 0 THEN
    RETURN jsonb_build_object('lektionen', '[]'::jsonb, 'vorlagen', '[]'::jsonb, 'notizen', '[]'::jsonb);
  END IF;
  v_q := v_terme[1];
  FOR i IN 2..cardinality(v_terme) LOOP v_q := v_q && v_terme[i]; END LOOP;

  -- Lektionen: Titel oder ein Absatz des Lesetexts passt; Ausschnitt aus dem besten Absatz
  WITH treffer AS (
    SELECT a.lesson_id, a.text, ts_rank(a.tsv, v_q) AS rang,
           count(*) OVER (PARTITION BY a.lesson_id) AS stellen,
           row_number() OVER (PARTITION BY a.lesson_id ORDER BY ts_rank(a.tsv, v_q) DESC, a.pos) AS nr
    FROM public.academy_lesson_absaetze a
    WHERE a.art = 'lektion' AND a.tsv @@ v_q
  ),
  liste AS (
    SELECT l.id, l.title, l.module_id, l.learning_goal, m.sort_order AS m_nr, l.sort_order AS l_nr,
           (to_tsvector('german', l.title) @@ v_q) AS im_titel,
           t.text, coalesce(t.rang, 0) AS rang, coalesce(t.stellen, 0) AS stellen
    FROM public.academy_lessons l
    JOIN public.academy_modules m ON m.id = l.module_id
    JOIN public.academy_courses c ON c.id = m.course_id AND c.published
    LEFT JOIN treffer t ON t.lesson_id = l.id AND t.nr = 1
    WHERE t.lesson_id IS NOT NULL OR to_tsvector('german', l.title) @@ v_q
    ORDER BY (to_tsvector('german', l.title) @@ v_q) DESC, coalesce(t.rang, 0) DESC, m.sort_order, l.sort_order
    LIMIT 6
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'lesson_id', x.id,
           'nummer', x.m_nr || '.' || x.l_nr,
           'titel', ts_headline('german', x.title, v_q, v_hl_titel),
           'ausschnitt', ts_headline('german',
              public.academy__such_ausschnitt_text(coalesce(x.text, x.learning_goal)), v_q, v_hl),
           'stellen', x.stellen,
           'gesperrt', NOT public.academy__module_unlocked(v_uid, x.module_id)
         ) ORDER BY x.im_titel DESC, x.rang DESC, x.m_nr, x.l_nr), '[]'::jsonb)
  INTO v_lektionen FROM liste x;

  -- Vorlagen: Titel der Vorlage oder ein Absatz der Vorlage passt
  WITH treffer AS (
    SELECT a.lesson_id, a.text, ts_rank(a.tsv, v_q) AS rang,
           row_number() OVER (PARTITION BY a.lesson_id ORDER BY ts_rank(a.tsv, v_q) DESC, a.pos) AS nr
    FROM public.academy_lesson_absaetze a
    WHERE a.art = 'vorlage' AND a.tsv @@ v_q
  ),
  liste AS (
    SELECT l.id, l.vorlage_title, l.module_id, m.sort_order AS m_nr, l.sort_order AS l_nr,
           (to_tsvector('german', coalesce(l.vorlage_title, '')) @@ v_q) AS im_titel,
           t.text, coalesce(t.rang, 0) AS rang
    FROM public.academy_lessons l
    JOIN public.academy_modules m ON m.id = l.module_id
    JOIN public.academy_courses c ON c.id = m.course_id AND c.published
    LEFT JOIN treffer t ON t.lesson_id = l.id AND t.nr = 1
    WHERE l.vorlage_body IS NOT NULL
      AND (t.lesson_id IS NOT NULL OR to_tsvector('german', coalesce(l.vorlage_title, '')) @@ v_q)
    ORDER BY (to_tsvector('german', coalesce(l.vorlage_title, '')) @@ v_q) DESC, coalesce(t.rang, 0) DESC, m.sort_order, l.sort_order
    LIMIT 4
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'lesson_id', x.id,
           'nummer', x.m_nr || '.' || x.l_nr,
           'titel', ts_headline('german', coalesce(x.vorlage_title, 'Vorlage'), v_q, v_hl_titel),
           'ausschnitt', CASE WHEN x.text IS NULL THEN '' ELSE ts_headline('german',
              public.academy__such_ausschnitt_text(x.text), v_q, v_hl) END,
           'gesperrt', NOT public.academy__module_unlocked(v_uid, x.module_id)
         ) ORDER BY x.im_titel DESC, x.rang DESC, x.m_nr, x.l_nr), '[]'::jsonb)
  INTO v_vorlagen FROM liste x;

  -- Deine Notizen: nur die eigenen
  WITH liste AS (
    SELECT n.id, n.lesson_id, n.quote, n.body, n.created_at, l.title, m.sort_order AS m_nr, l.sort_order AS l_nr
    FROM public.academy_notes n
    JOIN public.academy_lessons l ON l.id = n.lesson_id
    JOIN public.academy_modules m ON m.id = l.module_id
    WHERE n.user_id = v_uid
      AND to_tsvector('german', coalesce(n.quote, '') || ' ' || n.body) @@ v_q
    ORDER BY n.created_at DESC
    LIMIT 5
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', x.id,
           'lesson_id', x.lesson_id,
           'nummer', x.m_nr || '.' || x.l_nr,
           'lektion', x.title,
           'ausschnitt', ts_headline('german', concat_ws(' – ', nullif(x.quote, ''), nullif(x.body, '')), v_q, v_hl)
         ) ORDER BY x.created_at DESC), '[]'::jsonb)
  INTO v_notizen FROM liste x;

  RETURN jsonb_build_object('lektionen', v_lektionen, 'vorlagen', v_vorlagen, 'notizen', v_notizen);
END;
$$;

REVOKE ALL ON FUNCTION public.academy__such_ausschnitt_text(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_suche(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_suche(TEXT) TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_suche(TEXT);
-- DROP FUNCTION IF EXISTS public.academy__such_ausschnitt_text(TEXT);
