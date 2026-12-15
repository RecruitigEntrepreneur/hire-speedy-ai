-- ============================================================================
-- Akademie W25: Nach dem Abschluss – Wartung und Netzwerk · 10.12.2026
--
-- Wartung: 15 Fallfragen, etwa 20 Minuten, beliebig oft. Version 1 zieht die Fragen aus den bestehenden
--   Abfragen zu Recht und Dokumentation (Themen 8.1, 8.2, 3.3, 5.3 des Kurses „ausbildung“), mit derselben
--   Prüf-Technik wie die Modul-Tests: Antworten werden gespeichert, ausgewertet wird erst beim Abschließen,
--   Lösung und Begründung kommen erst danach. Bestanden setzt die Wartung des Abschlusses für den Zyklus
--   (academy_credentials.wartung_bestanden_at).
--   ◆ Eigene Fragen zu neuen Regeln (z. B. Entgelttransparenz) folgen; Grenze 80 % nach Entscheidung.
-- Netzwerk: regionale Gruppen (Beitreten, Verlassen) und „Stell deinen Fall vor“ ohne Namen.
--   Nur sichtbar und nutzbar mit aktivem Abschluss (nicht abgelaufen, nicht widerrufen).
--   Wer einen Fall oder eine Antwort geschrieben hat, sieht niemand außer Admin.
--
-- Setzt voraus: 20261022120000 (Fragen, Lösungen, Auswertung), 20261210180300 (academy_credentials).
-- ============================================================================

CREATE TABLE public.academy_wartung_versuche (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL,
  credential_id  UUID NOT NULL REFERENCES public.academy_credentials(id) ON DELETE RESTRICT,
  zyklus         INTEGER NOT NULL,
  question_ids   UUID[] NOT NULL,
  answers        JSONB NOT NULL DEFAULT '{}'::jsonb,
  results        JSONB NOT NULL DEFAULT '{}'::jsonb,
  total          INTEGER NOT NULL,
  pass_pct       INTEGER NOT NULL DEFAULT 80,
  score          INTEGER,
  passed         BOOLEAN,
  started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at    TIMESTAMPTZ
);
CREATE INDEX idx_academy_wartung_versuche_user ON public.academy_wartung_versuche(user_id, started_at DESC);

CREATE TABLE public.academy_alumni_gruppen (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schluessel  TEXT NOT NULL UNIQUE CHECK (schluessel ~ '^[a-z0-9-]{2,40}$'),
  name        TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_alumni_mitglieder (
  gruppe_id       UUID NOT NULL REFERENCES public.academy_alumni_gruppen(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL,
  beigetreten_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (gruppe_id, user_id)
);

CREATE TABLE public.academy_alumni_faelle (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  autor_id    UUID NOT NULL,
  titel       TEXT NOT NULL CHECK (char_length(titel) BETWEEN 3 AND 120),
  text        TEXT NOT NULL CHECK (char_length(text) BETWEEN 20 AND 4000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_alumni_antworten (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fall_id     UUID NOT NULL REFERENCES public.academy_alumni_faelle(id) ON DELETE CASCADE,
  autor_id    UUID NOT NULL,
  text        TEXT NOT NULL CHECK (char_length(text) BETWEEN 2 AND 2000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_alumni_antworten_fall ON public.academy_alumni_antworten(fall_id, created_at);

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen
-- ---------------------------------------------------------------------------

-- Aktiver Abschluss einer Person (nicht abgelaufen, nicht widerrufen; „Wartung fällig“ zählt als aktiv).
CREATE OR REPLACE FUNCTION public.academy__ab_aktiver_abschluss(p_user UUID)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id FROM public.academy_credentials c
  WHERE c.user_id = p_user AND c.status = 'aktiv' AND c.valid_until >= (now() AT TIME ZONE 'Europe/Berlin')::date
  ORDER BY c.ausgestellt_at DESC LIMIT 1;
$$;

-- Für Richtlinien: habe ich (auth.uid()) einen aktiven Abschluss?
CREATE OR REPLACE FUNCTION public.academy_hat_aktiven_abschluss()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.academy__ab_aktiver_abschluss(auth.uid()) IS NOT NULL; $$;

-- Themen, aus denen die Wartung Fragen zieht („Modul.Thema“ im Kurs „ausbildung“):
-- 8.1 Die Regeln, die dich schützen · 8.2 Kundenschutz und Fairness · 3.3 Quellen und Datenschutz-Regeln ·
-- 5.3 Harte Fakten und Zustimmung (Erfassung noch am selben Tag in Matchunt).
CREATE OR REPLACE FUNCTION public.academy__ab_wartung_themen()
RETURNS SETOF TEXT
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$ SELECT unnest(ARRAY['8.1', '8.2', '3.3', '5.3']); $$;

CREATE OR REPLACE FUNCTION public.academy__ab_versuch_json(p_id UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'attempt_id', w.id,
    'total', w.total,
    'answers', w.answers,
    'questions', (
      SELECT coalesce(jsonb_agg(public.academy__public_question(q) ORDER BY t.ord), '[]'::jsonb)
      FROM unnest(w.question_ids) WITH ORDINALITY AS t(qid, ord)
      JOIN public.academy_questions q ON q.id = t.qid
    )
  )
  FROM public.academy_wartung_versuche w WHERE w.id = p_id;
$$;

ALTER TABLE public.academy_wartung_versuche  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_alumni_gruppen    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_alumni_mitglieder ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_alumni_faelle     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_alumni_antworten  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_wartung_versuche_select" ON public.academy_wartung_versuche FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_alumni_gruppen_select" ON public.academy_alumni_gruppen FOR SELECT TO authenticated USING (
  public.academy_hat_aktiven_abschluss() OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_alumni_gruppen_admin" ON public.academy_alumni_gruppen FOR ALL TO authenticated
  USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
CREATE POLICY "academy_alumni_mitglieder_select" ON public.academy_alumni_mitglieder FOR SELECT TO authenticated USING (
  (user_id = (select auth.uid()) AND public.academy_hat_aktiven_abschluss()) OR has_role((select auth.uid()), 'admin'::app_role)
);
-- Fälle und Antworten: lesen nur mit aktivem Abschluss; die Spalte autor_id ist für Angemeldete gar nicht lesbar.
CREATE POLICY "academy_alumni_faelle_select" ON public.academy_alumni_faelle FOR SELECT TO authenticated USING (
  public.academy_hat_aktiven_abschluss() OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_alumni_antworten_select" ON public.academy_alumni_antworten FOR SELECT TO authenticated USING (
  public.academy_hat_aktiven_abschluss() OR has_role((select auth.uid()), 'admin'::app_role)
);

REVOKE ALL ON public.academy_wartung_versuche, public.academy_alumni_gruppen, public.academy_alumni_mitglieder,
  public.academy_alumni_faelle, public.academy_alumni_antworten FROM anon, authenticated;
GRANT ALL ON public.academy_wartung_versuche, public.academy_alumni_gruppen, public.academy_alumni_mitglieder,
  public.academy_alumni_faelle, public.academy_alumni_antworten TO service_role;
GRANT SELECT ON public.academy_wartung_versuche, public.academy_alumni_mitglieder TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_alumni_gruppen TO authenticated;
GRANT SELECT (id, titel, text, created_at) ON public.academy_alumni_faelle TO authenticated;
GRANT SELECT (id, fall_id, text, created_at) ON public.academy_alumni_antworten TO authenticated;

-- ---------------------------------------------------------------------------
-- Öffentliche Funktionen
-- ---------------------------------------------------------------------------

-- Alles für /abschluss in einem Aufruf. Ohne Abschluss: {"nachweis": null}.
CREATE OR REPLACE FUNCTION public.academy_mein_abschluss()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  c public.academy_credentials;
  v_aktiv BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO c FROM public.academy_credentials x WHERE x.user_id = v_uid ORDER BY x.ausgestellt_at DESC LIMIT 1;
  IF c.id IS NULL THEN RETURN jsonb_build_object('nachweis', NULL); END IF;
  v_aktiv := public.academy__ab_aktiver_abschluss(v_uid) IS NOT NULL;
  RETURN jsonb_build_object(
    'nachweis', public.academy__nw_json(c),
    'aktiv', v_aktiv,
    'wartung', jsonb_build_object(
      'zyklus', extract(year FROM c.wartung_faellig_ab)::int,
      'bestanden_at', c.wartung_bestanden_at,
      'offen', (SELECT w.id FROM public.academy_wartung_versuche w
                WHERE w.user_id = v_uid AND w.finished_at IS NULL AND w.started_at > now() - interval '3 hours'
                ORDER BY w.started_at DESC LIMIT 1),
      'letzter', (SELECT jsonb_build_object('score', w.score, 'total', w.total, 'passed', w.passed, 'finished_at', w.finished_at)
                  FROM public.academy_wartung_versuche w WHERE w.user_id = v_uid AND w.finished_at IS NOT NULL
                  ORDER BY w.finished_at DESC LIMIT 1)
    ),
    'gruppen', CASE WHEN v_aktiv THEN (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name,
        'mitglieder', (SELECT count(*) FROM public.academy_alumni_mitglieder m WHERE m.gruppe_id = g.id),
        'ich', EXISTS (SELECT 1 FROM public.academy_alumni_mitglieder m WHERE m.gruppe_id = g.id AND m.user_id = v_uid)
      ) ORDER BY g.sort_order, g.name), '[]'::jsonb)
      FROM public.academy_alumni_gruppen g
    ) ELSE '[]'::jsonb END,
    'faelle', CASE WHEN v_aktiv THEN (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', f.id, 'titel', f.titel, 'text', f.text, 'created_at', f.created_at, 'meins', f.autor_id = v_uid,
        'antworten', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'text', a.text, 'created_at', a.created_at,
                        'meins', a.autor_id = v_uid) ORDER BY a.created_at), '[]'::jsonb)
                      FROM public.academy_alumni_antworten a WHERE a.fall_id = f.id)
      ) ORDER BY f.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM public.academy_alumni_faelle ORDER BY created_at DESC LIMIT 30) f
    ) ELSE '[]'::jsonb END
  );
END;
$$;

-- Wartung starten oder offenen Versuch fortsetzen (15 Fragen ohne Lösung).
CREATE OR REPLACE FUNCTION public.academy_wartung_starten()
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cred public.academy_credentials;
  v_offen UUID;
  v_letzte UUID[];
  v_ids UUID[];
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO v_cred FROM public.academy_credentials c WHERE c.id = public.academy__ab_aktiver_abschluss(v_uid);
  IF v_cred.id IS NULL THEN RAISE EXCEPTION 'Die Wartung gibt es nur mit aktivem Abschluss.'; END IF;

  SELECT w.id INTO v_offen FROM public.academy_wartung_versuche w
  WHERE w.user_id = v_uid AND w.finished_at IS NULL AND w.started_at > now() - interval '3 hours'
  ORDER BY w.started_at DESC LIMIT 1;
  IF v_offen IS NOT NULL THEN RETURN public.academy__ab_versuch_json(v_offen); END IF;

  SELECT w.question_ids INTO v_letzte FROM public.academy_wartung_versuche w
  WHERE w.user_id = v_uid ORDER BY w.started_at DESC LIMIT 1;

  -- Neue Fragen bevorzugen: was im letzten Versuch drankam, kommt zuletzt (wie beim Modul-Test).
  SELECT array_agg(id) INTO v_ids FROM (
    SELECT q.id FROM public.academy_questions q
    JOIN public.academy_lessons l ON l.id = q.lesson_id
    JOIN public.academy_modules m ON m.id = l.module_id
    JOIN public.academy_courses k ON k.id = m.course_id AND k.slug = 'ausbildung'
    WHERE q.active
      AND (m.sort_order || '.' || l.sort_order) IN (SELECT public.academy__ab_wartung_themen())
      AND EXISTS (SELECT 1 FROM public.academy_question_keys x WHERE x.question_id = q.id)
    ORDER BY (q.id = ANY (coalesce(v_letzte, '{}'))), random()
    LIMIT 15
  ) s;
  IF v_ids IS NULL THEN RAISE EXCEPTION 'Für die Wartung gibt es noch keine Fragen.'; END IF;

  INSERT INTO public.academy_wartung_versuche (user_id, credential_id, zyklus, question_ids, total)
  VALUES (v_uid, v_cred.id, extract(year FROM v_cred.wartung_faellig_ab)::int, v_ids, array_length(v_ids, 1))
  RETURNING id INTO v_id;
  RETURN public.academy__ab_versuch_json(v_id);
END;
$$;

-- Antwort speichern (ohne Rückmeldung; die Lösung kommt erst nach dem Abschließen).
CREATE OR REPLACE FUNCTION public.academy_wartung_antworten(p_attempt UUID, p_question UUID, p_answer JSONB)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w public.academy_wartung_versuche;
  v_answered INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO w FROM public.academy_wartung_versuche x WHERE x.id = p_attempt FOR UPDATE;
  IF w.id IS NULL OR w.user_id <> auth.uid() THEN RAISE EXCEPTION 'Versuch nicht gefunden.'; END IF;
  IF w.finished_at IS NOT NULL THEN RAISE EXCEPTION 'Dieser Versuch ist schon abgeschlossen.'; END IF;
  IF NOT (p_question = ANY (w.question_ids)) THEN RAISE EXCEPTION 'Frage gehört nicht zu diesem Versuch.'; END IF;
  IF pg_column_size(p_answer) > 4000 THEN RAISE EXCEPTION 'Die Antwort ist zu groß.'; END IF;
  UPDATE public.academy_wartung_versuche SET answers = answers || jsonb_build_object(p_question::text, p_answer) WHERE id = w.id;
  SELECT count(*) INTO v_answered FROM jsonb_object_keys((SELECT answers FROM public.academy_wartung_versuche WHERE id = w.id));
  RETURN jsonb_build_object('saved', true, 'answered', v_answered, 'total', w.total);
END;
$$;

-- Abschließen: auswerten (unbeantwortet = falsch), bei Bestehen die Wartung setzen, Lösungen zurückgeben.
CREATE OR REPLACE FUNCTION public.academy_wartung_abschliessen(p_attempt UUID)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w public.academy_wartung_versuche;
  v_results JSONB := '{}'::jsonb;
  v_score INTEGER := 0;
  r RECORD;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO w FROM public.academy_wartung_versuche x WHERE x.id = p_attempt FOR UPDATE;
  IF w.id IS NULL OR w.user_id <> auth.uid() THEN RAISE EXCEPTION 'Versuch nicht gefunden.'; END IF;

  IF w.finished_at IS NULL THEN
    FOR r IN
      SELECT q.id, q.type, k.correct FROM unnest(w.question_ids) qid
      JOIN public.academy_questions q ON q.id = qid
      JOIN public.academy_question_keys k ON k.question_id = q.id
    LOOP
      IF public.academy__answer_correct(r.type, r.correct, w.answers -> r.id::text) THEN
        v_results := v_results || jsonb_build_object(r.id::text, true);
        v_score := v_score + 1;
      ELSE
        v_results := v_results || jsonb_build_object(r.id::text, false);
      END IF;
    END LOOP;
    UPDATE public.academy_wartung_versuche
       SET results = v_results, score = v_score, passed = (v_score * 100) >= (w.pass_pct * w.total), finished_at = now()
     WHERE id = w.id
    RETURNING * INTO w;
    IF w.passed THEN
      UPDATE public.academy_credentials SET wartung_bestanden_at = now()
       WHERE id = w.credential_id AND wartung_bestanden_at IS NULL;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'attempt_id', w.id, 'score', w.score, 'total', w.total, 'pass_pct', w.pass_pct, 'passed', w.passed,
    'review', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'question_id', q.id, 'type', q.type, 'case_text', q.case_text, 'prompt', q.prompt, 'options', q.options,
        'your_answer', w.answers -> q.id::text, 'correct_answer', k.correct,
        'correct', coalesce((w.results ->> q.id::text)::boolean, false), 'explanation', k.explanation
      ) ORDER BY t.ord), '[]'::jsonb)
      FROM unnest(w.question_ids) WITH ORDINALITY AS t(qid, ord)
      JOIN public.academy_questions q ON q.id = t.qid
      JOIN public.academy_question_keys k ON k.question_id = q.id
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_alumni_beitreten(p_gruppe UUID)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy_hat_aktiven_abschluss() THEN RAISE EXCEPTION 'Das Netzwerk ist für Absolventen mit aktivem Abschluss.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_alumni_gruppen g WHERE g.id = p_gruppe) THEN RAISE EXCEPTION 'Diese Gruppe gibt es nicht.'; END IF;
  INSERT INTO public.academy_alumni_mitglieder (gruppe_id, user_id) VALUES (p_gruppe, auth.uid()) ON CONFLICT DO NOTHING;
  RETURN public.academy_mein_abschluss();
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_alumni_verlassen(p_gruppe UUID)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  DELETE FROM public.academy_alumni_mitglieder WHERE gruppe_id = p_gruppe AND user_id = auth.uid();
  RETURN public.academy_mein_abschluss();
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_alumni_fall_posten(p_titel TEXT, p_text TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_titel TEXT := btrim(coalesce(p_titel, ''));
  v_text TEXT := btrim(coalesce(p_text, ''));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy_hat_aktiven_abschluss() THEN RAISE EXCEPTION 'Das Netzwerk ist für Absolventen mit aktivem Abschluss.'; END IF;
  IF char_length(v_titel) < 3 OR char_length(v_titel) > 120 THEN RAISE EXCEPTION 'Gib deinem Fall eine kurze Überschrift.'; END IF;
  IF char_length(v_text) < 20 THEN RAISE EXCEPTION 'Beschreib deinen Fall in ein paar Sätzen.'; END IF;
  IF char_length(v_text) > 4000 THEN RAISE EXCEPTION 'Der Text ist zu lang (höchstens 4.000 Zeichen).'; END IF;
  INSERT INTO public.academy_alumni_faelle (autor_id, titel, text) VALUES (auth.uid(), v_titel, v_text);
  RETURN public.academy_mein_abschluss();
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_alumni_antworten(p_fall UUID, p_text TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_text TEXT := btrim(coalesce(p_text, ''));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy_hat_aktiven_abschluss() THEN RAISE EXCEPTION 'Das Netzwerk ist für Absolventen mit aktivem Abschluss.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_alumni_faelle f WHERE f.id = p_fall) THEN RAISE EXCEPTION 'Diesen Fall gibt es nicht.'; END IF;
  IF char_length(v_text) < 2 OR char_length(v_text) > 2000 THEN RAISE EXCEPTION 'Die Antwort ist leer oder zu lang (höchstens 2.000 Zeichen).'; END IF;
  INSERT INTO public.academy_alumni_antworten (fall_id, autor_id, text) VALUES (p_fall, auth.uid(), v_text);
  RETURN public.academy_mein_abschluss();
END;
$$;

REVOKE ALL ON FUNCTION public.academy__ab_aktiver_abschluss(UUID)       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__ab_wartung_themen()              FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__ab_versuch_json(UUID)            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_hat_aktiven_abschluss()           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_mein_abschluss()                  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_wartung_starten()                 FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_wartung_antworten(UUID, UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_wartung_abschliessen(UUID)        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_alumni_beitreten(UUID)            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_alumni_verlassen(UUID)            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_alumni_fall_posten(TEXT, TEXT)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_alumni_antworten(UUID, TEXT)      FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_hat_aktiven_abschluss()        TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_mein_abschluss()               TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_wartung_starten()              TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_wartung_antworten(UUID, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_wartung_abschliessen(UUID)     TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_alumni_beitreten(UUID)         TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_alumni_verlassen(UUID)         TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_alumni_fall_posten(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_alumni_antworten(UUID, TEXT)   TO authenticated;

-- Regionale Gruppen (Inhalt, kein Testdatum). ◆ Städte nach Entscheidung.
INSERT INTO public.academy_alumni_gruppen (schluessel, name, sort_order) VALUES
  ('hannover', 'Hannover', 10),
  ('hamburg', 'Hamburg', 20),
  ('muenchen', 'München', 30);

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_alumni_antworten(UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_alumni_fall_posten(TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_alumni_verlassen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_alumni_beitreten(UUID);
-- DROP FUNCTION IF EXISTS public.academy_wartung_abschliessen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_wartung_antworten(UUID, UUID, JSONB);
-- DROP FUNCTION IF EXISTS public.academy_wartung_starten();
-- DROP FUNCTION IF EXISTS public.academy_mein_abschluss();
-- DROP TABLE IF EXISTS public.academy_alumni_antworten, public.academy_alumni_faelle, public.academy_alumni_mitglieder,
--   public.academy_alumni_gruppen, public.academy_wartung_versuche CASCADE;
-- DROP FUNCTION IF EXISTS public.academy__ab_versuch_json(UUID);
-- DROP FUNCTION IF EXISTS public.academy__ab_wartung_themen();
-- DROP FUNCTION IF EXISTS public.academy_hat_aktiven_abschluss();
-- DROP FUNCTION IF EXISTS public.academy__ab_aktiver_abschluss(UUID);
