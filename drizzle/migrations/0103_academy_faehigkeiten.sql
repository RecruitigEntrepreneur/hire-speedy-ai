-- ============================================================================
-- Akademie W22: Deine 12 Fähigkeiten · 10.12.2026
--
-- Je Fähigkeit eine Stufe mit klarer Regel (keine Prozent, kein Punktwert):
--   offen      → nichts dazu gemacht
--   geübt      → Abfrage zum passenden Thema oder Training dazu gemacht
--   angewandt  → passendes Stück eingereicht, Training zweimal mit allen Punkten
--                oder Modul-Test des passenden Moduls bestanden
--   bestätigt  → die Trainerin hat die Fähigkeit mit einem Beleg bestätigt
-- Bestätigen dürfen nur Menschen, und zwar nur die Trainerin der Gruppe der Person. Die KI nie.
-- Die Eintrittskarte zur Prüfung (W8, 20261210180200) liest genau diese Bestätigungen.
--
-- Die Zuordnung Beleg → Fähigkeit steht als Daten in academy__fk_zuordnung() unten und gleichlautend
-- (mit Begründung) in src/academy/features/faehigkeiten/zuordnung.ts. Beide müssen gleich bleiben.
--
-- Setzt voraus: 20261022120000 (Abfragen, Modul-Tests), 20261210130000 (Gruppen),
-- 20261210160100 (academy_submissions), 20261210160200 (academy_training_sessions).
-- ============================================================================

CREATE TABLE public.academy_skill_confirmations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL,
  faehigkeit      SMALLINT NOT NULL CHECK (faehigkeit BETWEEN 1 AND 12),
  beleg_art       TEXT NOT NULL CHECK (beleg_art IN ('abgabe', 'training', 'abfrage')),
  beleg_id        UUID NOT NULL,
  bestaetigt_von  UUID NOT NULL,
  bestaetigt_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  notiz           TEXT CHECK (notiz IS NULL OR char_length(notiz) <= 2000),
  UNIQUE (user_id, faehigkeit),
  CHECK (bestaetigt_von <> user_id)
);
CREATE INDEX idx_academy_skill_confirmations_von ON public.academy_skill_confirmations(bestaetigt_von);

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (intern)
-- ---------------------------------------------------------------------------

-- Ist p_trainerin Trainerin in einer Gruppe, in der p_user Mitglied ist? (auch frühere Gruppen)
CREATE OR REPLACE FUNCTION public.academy__trainerin_von(p_trainerin UUID, p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_trainerin IS NOT NULL AND p_user IS NOT NULL AND p_trainerin <> p_user AND EXISTS (
    SELECT 1 FROM public.academy_group_members t
    JOIN public.academy_group_members p ON p.group_id = t.group_id
    WHERE t.user_id = p_trainerin AND t.rolle = 'trainerin' AND p.user_id = p_user
  );
$$;

-- Für die Richtlinie: bin ich (auth.uid()) Trainerin dieser Person?
CREATE OR REPLACE FUNCTION public.academy__fk_bin_trainerin_von(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.academy__trainerin_von(auth.uid(), p_user); $$;

-- Name der Trainerin der aktuellen Gruppe einer Person (für „wartet auf Lea“).
CREATE OR REPLACE FUNCTION public.academy__trainerin_name(p_user UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT nullif(p.display_name, '')
  FROM public.academy_group_members t
  LEFT JOIN public.academy_profiles p ON p.user_id = t.user_id
  WHERE t.group_id = public.academy__gruppe_von(p_user) AND t.rolle = 'trainerin' AND t.user_id <> p_user
  ORDER BY t.joined_at
  LIMIT 1;
$$;

-- Zuordnung Beleg → Fähigkeit (gleich wie faehigkeiten/zuordnung.ts, dort mit Begründung).
--   art:        abfrage (Thema „Modul.Thema“) · modultest (Modul) · abgabe (Stück des Übungsmandats) ·
--               training (training_key ohne Stufe, z. B. „erstanruf“ für erstanruf-1 … erstanruf-3)
--   stufe:      geuebt (reicht für „geübt“) · angewandt (reicht für „angewandt“ und taugt als Beleg)
-- Module zählen nach ihrer Reihenfolge im Kurs „ausbildung“ (Modul 1 = Etappe 0 im Zielbild).
CREATE OR REPLACE FUNCTION public.academy__fk_zuordnung()
RETURNS TABLE (faehigkeit SMALLINT, stufe TEXT, art TEXT, schluessel TEXT)
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT z.f::smallint, z.s, z.a, z.k FROM (VALUES
    (1,  'geuebt', 'abfrage', '2.1'),    (1,  'angewandt', 'abgabe', '1'),
    (2,  'geuebt', 'abfrage', '3.1'),    (2,  'angewandt', 'abgabe', '2'),
    (3,  'geuebt', 'abfrage', '3.2'),    (3,  'angewandt', 'abgabe', '3'),
    (4,  'geuebt', 'abfrage', '4.1'),    (4,  'angewandt', 'abgabe', '4'),
    (5,  'geuebt', 'training', 'erstanruf'), (5, 'geuebt', 'abfrage', '4.3'), (5, 'angewandt', 'training', 'erstanruf'),
    (6,  'geuebt', 'abfrage', '5.1'),    (6,  'angewandt', 'abgabe', '5'),
    (7,  'geuebt', 'abfrage', '6.1'),    (7,  'angewandt', 'modultest', '6'),
    (8,  'geuebt', 'abfrage', '6.2'),    (8,  'angewandt', 'abgabe', '6'),
    (9,  'geuebt', 'abfrage', '6.3'),    (9,  'angewandt', 'modultest', '6'),
    (10, 'geuebt', 'training', 'gehaltsfrage'), (10, 'geuebt', 'abfrage', '7.2'),
    (10, 'angewandt', 'training', 'gehaltsfrage'), (10, 'angewandt', 'modultest', '7'),
    (11, 'geuebt', 'training', 'gegenangebot'), (11, 'geuebt', 'abfrage', '7.3'),
    (11, 'angewandt', 'abgabe', '7'),    (11, 'angewandt', 'training', 'gegenangebot'),
    (12, 'geuebt', 'abfrage', '8.1'),    (12, 'angewandt', 'modultest', '8')
  ) AS z(f, s, a, k);
$$;

-- Passt ein training_key zum Schlüssel der Zuordnung? („erstanruf“ passt zu „erstanruf-2“)
CREATE OR REPLACE FUNCTION public.academy__fk_training_passt(p_key TEXT, p_schluessel TEXT)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$ SELECT p_key = p_schluessel OR p_key LIKE p_schluessel || '-%'; $$;

-- Ein Trainingsversuch „mit allen Punkten“: das Gespräch ist regulär zu Ende („_ende“ = fertig), kein
-- Pflichtpunkt ist „nicht erfüllt“ und mindestens einer ist „erfüllt“. „Kam nicht vor“ zählt nicht dagegen,
-- wie im Trainingsraum (W4). Schlüssel mit „_“ sind Zusatzangaben (Dauer, Ende).
CREATE OR REPLACE FUNCTION public.academy__fk_alle_punkte(p_pflichtpunkte JSONB)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT coalesce(p_pflichtpunkte ->> '_ende', 'fertig') = 'fertig'
     AND EXISTS (
       SELECT 1 FROM jsonb_each(p_pflichtpunkte) e
       WHERE left(e.key, 1) <> '_' AND e.value ->> 'status' = 'erfuellt'
     )
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_each(p_pflichtpunkte) e
       WHERE left(e.key, 1) <> '_' AND coalesce(e.value ->> 'status', '') NOT IN ('erfuellt', 'kam_nicht_vor')
     );
$$;

-- Alle Quellen je Fähigkeit mit Stand aus echten Daten.
--   erfuellt: die Quelle trägt ihre Stufe · beleg_id: bester Beleg (oder NULL) · ziel_id: Thema/Modul für Links
--   anzahl:   Abfragen/Tests: abgeschlossene Versuche · Training „geuebt“: Versuche, „angewandt“: Versuche mit allen Punkten
--   status:   bei Abgaben der Status des Stücks
CREATE OR REPLACE FUNCTION public.academy__fk_quellen(p_user UUID)
RETURNS TABLE (faehigkeit SMALLINT, stufe TEXT, art TEXT, schluessel TEXT, erfuellt BOOLEAN, beleg_id UUID, ziel_id UUID, anzahl INTEGER, status TEXT)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH z AS (SELECT * FROM public.academy__fk_zuordnung()),
  kurs AS (SELECT id FROM public.academy_courses WHERE slug = 'ausbildung' LIMIT 1),
  thema AS (
    SELECT m.sort_order || '.' || l.sort_order AS k, l.id AS lesson_id, m.id AS module_id, m.sort_order::text AS modul
    FROM public.academy_lessons l
    JOIN public.academy_modules m ON m.id = l.module_id
    WHERE m.course_id = (SELECT id FROM kurs)
  )
  SELECT z.faehigkeit, z.stufe, z.art, z.schluessel, x.erfuellt, x.beleg_id, x.ziel_id, x.anzahl, x.status
  FROM z
  CROSS JOIN LATERAL (
    -- Abfrage zu einem Thema: gemacht, sobald ein Versuch abgeschlossen ist
    SELECT count(a.id) > 0 AS erfuellt,
           (array_agg(a.id ORDER BY a.passed DESC NULLS LAST, a.finished_at DESC))[1] AS beleg_id,
           t.lesson_id AS ziel_id, count(a.id)::int AS anzahl, NULL::text AS status
    FROM (SELECT * FROM thema WHERE thema.k = z.schluessel LIMIT 1) t
    LEFT JOIN public.academy_quiz_attempts a
      ON a.user_id = p_user AND a.kind = 'topic' AND a.lesson_id = t.lesson_id AND a.finished_at IS NOT NULL
    WHERE z.art = 'abfrage'
    GROUP BY t.lesson_id
    UNION ALL
    -- Modul-Test: angewandt, sobald bestanden
    SELECT bool_or(a.passed IS TRUE) IS TRUE,
           (array_agg(a.id ORDER BY a.finished_at DESC) FILTER (WHERE a.passed IS TRUE))[1],
           m.id, count(a.id)::int, NULL::text
    FROM (SELECT mm.id FROM public.academy_modules mm
          WHERE mm.course_id = (SELECT id FROM kurs) AND mm.sort_order::text = z.schluessel LIMIT 1) m
    LEFT JOIN public.academy_quiz_attempts a
      ON a.user_id = p_user AND a.kind = 'module' AND a.module_id = m.id AND a.finished_at IS NOT NULL
    WHERE z.art = 'modultest'
    GROUP BY m.id
    UNION ALL
    -- Stück des Übungsmandats: angewandt, sobald eingereicht
    SELECT s.status IN ('eingereicht', 'angenommen'), s.id, NULL::uuid, CASE WHEN s.id IS NULL THEN 0 ELSE 1 END, s.status
    FROM (SELECT 1) eins
    LEFT JOIN public.academy_submissions s ON s.user_id = p_user AND s.stueck::text = z.schluessel
    WHERE z.art = 'abgabe'
    UNION ALL
    -- Training: geübt ab dem ersten abgeschlossenen Versuch, angewandt ab zwei Versuchen mit allen Punkten
    SELECT CASE WHEN z.stufe = 'geuebt' THEN count(t.id) > 0
                ELSE count(t.id) FILTER (WHERE public.academy__fk_alle_punkte(t.pflichtpunkte)) >= 2 END,
           coalesce((array_agg(t.id ORDER BY t.created_at DESC) FILTER (WHERE public.academy__fk_alle_punkte(t.pflichtpunkte)))[1],
                    (array_agg(t.id ORDER BY t.created_at DESC))[1]),
           NULL::uuid,
           CASE WHEN z.stufe = 'geuebt' THEN count(t.id)::int
                ELSE (count(t.id) FILTER (WHERE public.academy__fk_alle_punkte(t.pflichtpunkte)))::int END,
           NULL::text
    FROM public.academy_training_sessions t
    WHERE z.art = 'training' AND t.user_id = p_user AND t.abgeschlossen_at IS NOT NULL
      AND public.academy__fk_training_passt(t.training_key, z.schluessel)
    -- ohne GROUP BY liefert die Zählung immer genau eine Zeile; HAVING lässt sie nur für Trainings stehen
    HAVING z.art = 'training'
  ) x;
$$;

-- Stand aller 12 Fähigkeiten einer Person (für sie selbst und für ihre Trainerin).
CREATE OR REPLACE FUNCTION public.academy__faehigkeiten(p_user UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH q AS (SELECT * FROM public.academy__fk_quellen(p_user)),
  b AS (
    SELECT c.*, nullif(p.display_name, '') AS von_name
    FROM public.academy_skill_confirmations c
    LEFT JOIN public.academy_profiles p ON p.user_id = c.bestaetigt_von
    WHERE c.user_id = p_user
  ),
  f AS (
    SELECT n.nr,
      CASE
        WHEN EXISTS (SELECT 1 FROM b WHERE b.faehigkeit = n.nr) THEN 'bestaetigt'
        WHEN EXISTS (SELECT 1 FROM q WHERE q.faehigkeit = n.nr AND q.stufe = 'angewandt' AND q.erfuellt) THEN 'angewandt'
        WHEN EXISTS (SELECT 1 FROM q WHERE q.faehigkeit = n.nr AND q.stufe = 'geuebt' AND q.erfuellt) THEN 'geuebt'
        ELSE 'offen'
      END AS stufe
    FROM generate_series(1, 12) AS n(nr)
  )
  SELECT jsonb_build_object(
    'trainerin', public.academy__trainerin_name(p_user),
    'bestaetigt', (SELECT count(*) FROM b),
    'faehigkeiten', (
      SELECT jsonb_agg(jsonb_build_object(
        'nr', f.nr,
        'stufe', f.stufe,
        'bestaetigung', (
          SELECT jsonb_build_object('beleg_art', b.beleg_art, 'beleg_id', b.beleg_id, 'von', b.von_name,
                                    'at', b.bestaetigt_at, 'notiz', b.notiz)
          FROM b WHERE b.faehigkeit = f.nr
        ),
        'quellen', (
          SELECT coalesce(jsonb_agg(jsonb_build_object(
            'stufe', q.stufe, 'art', q.art, 'schluessel', q.schluessel, 'erfuellt', coalesce(q.erfuellt, false),
            'beleg_id', q.beleg_id, 'ziel_id', q.ziel_id, 'anzahl', coalesce(q.anzahl, 0), 'status', q.status
          ) ORDER BY (q.stufe = 'geuebt'), q.art, q.schluessel), '[]'::jsonb)
          FROM q WHERE q.faehigkeit = f.nr
        )
      ) ORDER BY f.nr)
      FROM f
    )
  );
$$;

ALTER TABLE public.academy_skill_confirmations ENABLE ROW LEVEL SECURITY;

-- Lesen: die Person selbst, ihre Trainerin, Admin. Geschrieben wird nur über die Funktionen unten.
CREATE POLICY "academy_skill_confirmations_select" ON public.academy_skill_confirmations FOR SELECT TO authenticated USING (
  user_id = (select auth.uid())
  OR public.academy__fk_bin_trainerin_von(user_id)
  OR has_role((select auth.uid()), 'admin'::app_role)
);

-- Supabase gibt neuen Tabellen alle Rechte: erst alles weg, dann gezielt.
REVOKE ALL ON public.academy_skill_confirmations FROM anon, authenticated;
GRANT ALL ON public.academy_skill_confirmations TO service_role;
GRANT SELECT ON public.academy_skill_confirmations TO authenticated;

-- ---------------------------------------------------------------------------
-- Öffentliche Funktionen
-- ---------------------------------------------------------------------------

-- Meine 12 Fähigkeiten: Stufe und Quellen je Fähigkeit, Trainerin, Zahl der Bestätigungen.
CREATE OR REPLACE FUNCTION public.academy_meine_faehigkeiten()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  RETURN public.academy__faehigkeiten(auth.uid());
END;
$$;

-- Für die Trainerin (Ansicht W10): die 12 Fähigkeiten einer Person aus ihrer Gruppe.
CREATE OR REPLACE FUNCTION public.academy_faehigkeiten_von(p_user UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__trainerin_von(auth.uid(), p_user) THEN
    RAISE EXCEPTION 'Das sieht nur die Trainerin der Gruppe.';
  END IF;
  RETURN public.academy__faehigkeiten(p_user);
END;
$$;

-- Bestätigen: nur die Trainerin der Gruppe der Person, nur mit einem echten Beleg dieser Person,
-- der laut Zuordnung zu dieser Fähigkeit passt. Die KI bestätigt nie (AI Act Anhang III Nr. 3).
--   abgabe:   eingereichtes oder angenommenes Stück, das der Fähigkeit als „angewandt“ zugeordnet ist
--   training: abgeschlossener Versuch des zugeordneten Trainings (die Trainerin urteilt selbst)
--   abfrage:  bestandener Modul-Test des zugeordneten Moduls
CREATE OR REPLACE FUNCTION public.academy_faehigkeit_bestaetigen(p_user UUID, p_nr INTEGER, p_beleg_art TEXT, p_beleg_id UUID, p_notiz TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ok BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__trainerin_von(v_uid, p_user) THEN
    RAISE EXCEPTION 'Bestätigen darf nur die Trainerin der Gruppe.';
  END IF;
  IF p_nr IS NULL OR p_nr NOT BETWEEN 1 AND 12 THEN RAISE EXCEPTION 'Diese Fähigkeit gibt es nicht.'; END IF;
  IF p_notiz IS NOT NULL AND char_length(p_notiz) > 2000 THEN RAISE EXCEPTION 'Die Notiz ist zu lang (höchstens 2.000 Zeichen).'; END IF;

  IF p_beleg_art = 'abgabe' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.academy_submissions s
      JOIN public.academy__fk_zuordnung() z ON z.faehigkeit = p_nr AND z.art = 'abgabe' AND z.stufe = 'angewandt' AND z.schluessel = s.stueck::text
      WHERE s.id = p_beleg_id AND s.user_id = p_user AND s.status IN ('eingereicht', 'angenommen')
    ) INTO v_ok;
  ELSIF p_beleg_art = 'training' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.academy_training_sessions t
      JOIN public.academy__fk_zuordnung() z ON z.faehigkeit = p_nr AND z.art = 'training'
       AND public.academy__fk_training_passt(t.training_key, z.schluessel)
      WHERE t.id = p_beleg_id AND t.user_id = p_user AND t.abgeschlossen_at IS NOT NULL
    ) INTO v_ok;
  ELSIF p_beleg_art = 'abfrage' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.academy_quiz_attempts a
      JOIN public.academy_modules m ON m.id = a.module_id
      JOIN public.academy_courses c ON c.id = m.course_id AND c.slug = 'ausbildung'
      JOIN public.academy__fk_zuordnung() z ON z.faehigkeit = p_nr AND z.art = 'modultest' AND z.schluessel = m.sort_order::text
      WHERE a.id = p_beleg_id AND a.user_id = p_user AND a.kind = 'module' AND a.passed IS TRUE
    ) INTO v_ok;
  ELSE
    RAISE EXCEPTION 'Diese Art von Beleg gibt es nicht.';
  END IF;

  IF NOT v_ok THEN RAISE EXCEPTION 'Dieser Beleg passt nicht zu dieser Fähigkeit.'; END IF;

  INSERT INTO public.academy_skill_confirmations (user_id, faehigkeit, beleg_art, beleg_id, bestaetigt_von, notiz)
  VALUES (p_user, p_nr, p_beleg_art, p_beleg_id, v_uid, nullif(btrim(coalesce(p_notiz, '')), ''))
  ON CONFLICT (user_id, faehigkeit) DO UPDATE
    SET beleg_art = excluded.beleg_art, beleg_id = excluded.beleg_id, bestaetigt_von = excluded.bestaetigt_von,
        bestaetigt_at = now(), notiz = excluded.notiz;

  RETURN public.academy__faehigkeiten(p_user);
END;
$$;

-- Bestätigung zurücknehmen (nur die Trainerin der Gruppe).
CREATE OR REPLACE FUNCTION public.academy_faehigkeit_zuruecknehmen(p_user UUID, p_nr INTEGER)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__trainerin_von(auth.uid(), p_user) THEN
    RAISE EXCEPTION 'Zurücknehmen darf nur die Trainerin der Gruppe.';
  END IF;
  DELETE FROM public.academy_skill_confirmations WHERE user_id = p_user AND faehigkeit = p_nr;
  IF NOT FOUND THEN RAISE EXCEPTION 'Diese Fähigkeit ist nicht bestätigt.'; END IF;
  RETURN public.academy__faehigkeiten(p_user);
END;
$$;

-- Rechte: Helfer intern, Wrapper für die Richtlinie ausführbar, öffentliche Funktionen nur für Angemeldete.
REVOKE ALL ON FUNCTION public.academy__trainerin_von(UUID, UUID)        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__trainerin_name(UUID)             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__fk_zuordnung()                   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__fk_training_passt(TEXT, TEXT)    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__fk_alle_punkte(JSONB)            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__fk_quellen(UUID)                 FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__faehigkeiten(UUID)               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__fk_bin_trainerin_von(UUID)       FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy__fk_bin_trainerin_von(UUID)    TO authenticated;
REVOKE ALL ON FUNCTION public.academy_meine_faehigkeiten()                                        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_faehigkeiten_von(UUID)                                      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_faehigkeit_bestaetigen(UUID, INTEGER, TEXT, UUID, TEXT)     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_faehigkeit_zuruecknehmen(UUID, INTEGER)                     FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_meine_faehigkeiten()                                     TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_faehigkeiten_von(UUID)                                   TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_faehigkeit_bestaetigen(UUID, INTEGER, TEXT, UUID, TEXT)  TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_faehigkeit_zuruecknehmen(UUID, INTEGER)                  TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_faehigkeit_zuruecknehmen(UUID, INTEGER);
-- DROP FUNCTION IF EXISTS public.academy_faehigkeit_bestaetigen(UUID, INTEGER, TEXT, UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_faehigkeiten_von(UUID);
-- DROP FUNCTION IF EXISTS public.academy_meine_faehigkeiten();
-- DROP TABLE IF EXISTS public.academy_skill_confirmations;
-- DROP FUNCTION IF EXISTS public.academy__faehigkeiten(UUID);
-- DROP FUNCTION IF EXISTS public.academy__fk_quellen(UUID);
-- DROP FUNCTION IF EXISTS public.academy__fk_alle_punkte(JSONB);
-- DROP FUNCTION IF EXISTS public.academy__fk_training_passt(TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.academy__fk_zuordnung();
-- DROP FUNCTION IF EXISTS public.academy__fk_bin_trainerin_von(UUID);
-- DROP FUNCTION IF EXISTS public.academy__trainerin_name(UUID);
-- DROP FUNCTION IF EXISTS public.academy__trainerin_von(UUID, UUID);
