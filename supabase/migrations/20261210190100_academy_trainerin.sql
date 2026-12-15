-- ============================================================================
-- Akademie W10: Ansicht der Trainerin · 10.12.2026
--
-- Was die Trainerin für ihre Gruppe braucht: eine Übersicht (Name alphabetisch, Etappe, Abgaben,
-- Trainings, zuletzt aktiv), drei Signale (Abgaben warten, Fähigkeiten bestätigen, nicht aktiv),
-- kleine Direktnachrichten an einzelne Personen und die Bedienung der Bewerbungen (W12).
--
-- Regeln:
--   · Die Trainerin wird je Gruppe geprüft (Mitglied mit Rolle „trainerin“ genau dieser Gruppe),
--     nicht global. Bewerbungen haben noch keine Gruppe: dort gilt wie in W12 academy__ist_trainerin.
--   · Keine Rangfolge: Personen nur nach Name. Signale lösen Angebote aus (Nachricht), keine Sperren.
--   · Über die Prüfung entscheidet die Trainerin nie (das tun zwei Prüfende über /pruefen).
--   · Entfernbar: Die Übersicht fragt jede Quelle nur ab, wenn ihre Tabelle existiert
--     (to_regclass, dann EXECUTE). Fehlt eine Funktion samt Migration, läuft sie ohne diese Spalte weiter.
--
-- Setzt voraus: 20261210130000 (Gruppen). Nutzt, wenn vorhanden: Abfragen und Modul-Tests (Kurs),
-- Notizen, Video-Stand, Übungsmandat (W5), Training (W4), Gruppe (W7), Gruppenfrage (W16),
-- Lernpartner (W21), Fähigkeiten (W22), Eignung (W12).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Direktnachrichten der Trainerin an eine Person ihrer Gruppe
--    Die Person sieht sie als Karte auf dem Lernweg. Niemand sonst sieht sie.
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_direktnachrichten (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID NOT NULL REFERENCES public.academy_groups(id) ON DELETE CASCADE,
  von         UUID NOT NULL,
  an          UUID NOT NULL,
  text        TEXT NOT NULL CHECK (char_length(btrim(text)) BETWEEN 1 AND 2000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  gelesen_at  TIMESTAMPTZ,
  CHECK (von <> an)
);
CREATE INDEX idx_academy_direktnachrichten_an ON public.academy_direktnachrichten(an, created_at DESC);
CREATE INDEX idx_academy_direktnachrichten_von ON public.academy_direktnachrichten(von, group_id, created_at DESC);

ALTER TABLE public.academy_direktnachrichten ENABLE ROW LEVEL SECURITY;
-- Lesen: Empfänger die eigenen, Absenderin die gesendeten. Schreiben nur über die Funktionen unten.
CREATE POLICY "academy_direktnachrichten_select" ON public.academy_direktnachrichten
  FOR SELECT TO authenticated USING (an = (select auth.uid()) OR von = (select auth.uid()));

-- Supabase gibt neuen Tabellen alle Rechte: erst alles weg, dann gezielt.
REVOKE ALL ON public.academy_direktnachrichten FROM anon, authenticated;
GRANT ALL ON public.academy_direktnachrichten TO service_role;
GRANT SELECT ON public.academy_direktnachrichten TO authenticated;

-- ----------------------------------------------------------------------------
-- 2) Interne Helfer (für authenticated gesperrt, nur in SECURITY-DEFINER-Funktionen)
-- ----------------------------------------------------------------------------

-- Ist p_user Trainerin genau dieser Gruppe?
CREATE OR REPLACE FUNCTION public.academy__tw_ist_trainerin(p_user UUID, p_group UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_user IS NOT NULL AND p_group IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.academy_group_members m
    WHERE m.group_id = p_group AND m.user_id = p_user AND m.rolle = 'trainerin'
  );
$$;

-- Ist p_trainerin Trainerin einer Gruppe, in der p_user teilnimmt?
CREATE OR REPLACE FUNCTION public.academy__tw_trainerin_von(p_trainerin UUID, p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_trainerin IS NOT NULL AND p_user IS NOT NULL AND p_trainerin <> p_user AND EXISTS (
    SELECT 1 FROM public.academy_group_members t
    JOIN public.academy_group_members p ON p.group_id = t.group_id AND p.rolle = 'teilnehmer'
    WHERE t.user_id = p_trainerin AND t.rolle = 'trainerin' AND p.user_id = p_user
  );
$$;

-- Woche der Gruppe (Kalender in Berlin): NULL ohne Startdatum, 0 vor dem Start.
CREATE OR REPLACE FUNCTION public.academy__tw_woche(p_starts_on DATE)
RETURNS INTEGER
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_starts_on IS NULL THEN NULL
    WHEN (now() AT TIME ZONE 'Europe/Berlin')::date < p_starts_on THEN 0
    ELSE ((now() AT TIME ZONE 'Europe/Berlin')::date - p_starts_on) / 7 + 1
  END;
$$;

-- Anzeigename (nur der Name, keine weiteren Personendaten): Profil, sonst der Name aus der Anmeldung
CREATE OR REPLACE FUNCTION public.academy__tw_name(p_user UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT nullif(btrim(p.display_name), '') FROM public.academy_profiles p WHERE p.user_id = p_user),
    (SELECT nullif(btrim(u.raw_user_meta_data ->> 'full_name'), '') FROM auth.users u WHERE u.id = p_user),
    'ohne Namen'
  );
$$;

-- ----------------------------------------------------------------------------
-- 3) Meine Gruppen als Trainerin (für die Auswahl oben)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_trainerin_gruppen()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  RETURN jsonb_build_object(
    'name', (SELECT nullif(btrim(p.display_name), '') FROM public.academy_profiles p WHERE p.user_id = v_uid),
    'gruppen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'starts_on', g.starts_on, 'ends_on', g.ends_on, 'status', g.status,
        'woche', public.academy__tw_woche(g.starts_on),
        'teilnehmende', (SELECT count(*) FROM public.academy_group_members x WHERE x.group_id = g.id AND x.rolle = 'teilnehmer')
      ) ORDER BY CASE g.status WHEN 'laeuft' THEN 0 WHEN 'geplant' THEN 1 ELSE 2 END, g.starts_on DESC NULLS LAST, g.name)
      FROM public.academy_groups g
      JOIN public.academy_group_members m ON m.group_id = g.id AND m.user_id = v_uid AND m.rolle = 'trainerin'
    ), '[]'::jsonb)
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4) Übersicht einer Gruppe (nur die Trainerin dieser Gruppe)
--    Je Teilnehmende: Etappe (bestandene Modul-Tests im Kurs „ausbildung“; Modul 1 = Etappe 0),
--    eingereichte Stücke, Trainings (abgeschlossen, bestätigt), Fähigkeiten (angewandt, bestätigt),
--    zuletzt aktiv. Dazu die Zahlen der drei Signale. Keine Rangfolge: Ausgabe nach Name.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_trainerin_uebersicht(p_group UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       UUID := auth.uid();
  v_g         public.academy_groups%ROWTYPE;
  v_woche     INTEGER;
  v_ids       UUID[];
  v_heute     DATE := (now() AT TIME ZONE 'Europe/Berlin')::date;
  v_schwelle  CONSTANT INTEGER := 7;   -- Tage ohne Aktivität bis zum Signal „nicht aktiv“
  v_akt       JSONB := '{}'::jsonb;    -- user_id → letzter Zeitstempel
  v_mod       JSONB := '{}'::jsonb;    -- user_id → bestandene Modul-Tests
  v_mod_n     INTEGER;                 -- Module im Kurs „ausbildung“ (NULL: Quelle fehlt)
  v_abg       JSONB := '{}'::jsonb;    -- user_id → Stücke eingereicht oder angenommen
  v_trv       JSONB := '{}'::jsonb;    -- user_id → abgeschlossene Trainings
  v_trb       JSONB := '{}'::jsonb;    -- user_id → bestätigte Fähigkeiten mit Training als Beleg
  v_fkb       JSONB := '{}'::jsonb;    -- user_id → bestätigte Fähigkeiten
  v_fko       JSONB := '{}'::jsonb;    -- user_id → Fähigkeiten „angewandt“, noch nicht bestätigt
  v_hat_abg   BOOLEAN := to_regclass('public.academy_submissions') IS NOT NULL;
  v_hat_tr    BOOLEAN := to_regclass('public.academy_training_sessions') IS NOT NULL;
  v_hat_fk    BOOLEAN := to_regclass('public.academy_skill_confirmations') IS NOT NULL
                         AND to_regprocedure('public.academy__faehigkeiten(uuid)') IS NOT NULL;
  v_warten    INTEGER := 0;
  v_aelteste  TIMESTAMPTZ;
  v_n         INTEGER;
  v_u         UUID;
  q           RECORD;
  r           RECORD;
  v_leute     JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__tw_ist_trainerin(v_uid, p_group) THEN
    RAISE EXCEPTION 'Das sieht nur die Trainerin dieser Gruppe.';
  END IF;

  SELECT * INTO v_g FROM public.academy_groups WHERE id = p_group;
  v_woche := public.academy__tw_woche(v_g.starts_on);
  SELECT coalesce(array_agg(m.user_id), '{}') INTO v_ids
  FROM public.academy_group_members m WHERE m.group_id = p_group AND m.rolle = 'teilnehmer';

  -- Zuletzt aktiv: größter Zeitstempel über alle vorhandenen Quellen
  FOR q IN SELECT * FROM (VALUES
      ('academy_quiz_attempts',          'user_id',     'coalesce(finished_at, started_at)'),
      ('academy_lesson_progress',        'user_id',     'updated_at'),
      ('academy_review_items',           'user_id',     'last_answered_at'),
      ('academy_notes',                  'user_id',     'updated_at'),
      ('academy_video_progress',         'user_id',     'updated_at'),
      -- Status „zurück“/„angenommen“ setzt die Trainerin: dann zählt nur das Einreichen der Person
      ('academy_submissions',            'user_id',     'CASE WHEN status IN (''zurueck'', ''angenommen'') THEN coalesce(eingereicht_at, created_at) ELSE updated_at END'),
      ('academy_submission_comments',    'autor_id',    'created_at'),
      ('academy_training_sessions',      'user_id',     'coalesce(abgeschlossen_at, created_at)'),
      ('academy_posts',                  'autor_id',    'created_at'),
      ('academy_reflection_answers',     'user_id',     'updated_at'),
      ('academy_prompt_answers',         'user_id',     'created_at'),
      ('academy_peer_reviews',           'reviewer_id', 'created_at')
    ) AS s(tab, spalte, zeit)
  LOOP
    CONTINUE WHEN to_regclass('public.' || q.tab) IS NULL;
    BEGIN
      FOR r IN EXECUTE format('SELECT %1$I AS u, max(%2$s) AS t FROM public.%3$I WHERE %1$I = ANY($1) GROUP BY 1',
                              q.spalte, q.zeit, q.tab) USING v_ids
      LOOP
        IF r.t IS NOT NULL AND (v_akt ->> r.u::text IS NULL OR (v_akt ->> r.u::text)::timestamptz < r.t) THEN
          v_akt := v_akt || jsonb_build_object(r.u::text, r.t);
        END IF;
      END LOOP;
    EXCEPTION WHEN undefined_table OR undefined_column OR undefined_function THEN NULL;
    END;
  END LOOP;

  -- Etappe: bestandene Modul-Tests im Kurs „ausbildung“
  IF to_regclass('public.academy_quiz_attempts') IS NOT NULL AND to_regclass('public.academy_modules') IS NOT NULL
     AND to_regclass('public.academy_courses') IS NOT NULL THEN
    BEGIN
      EXECUTE $q$SELECT count(*)::int FROM public.academy_modules m
                 JOIN public.academy_courses c ON c.id = m.course_id WHERE c.slug = 'ausbildung'$q$ INTO v_mod_n;
      FOR r IN EXECUTE $q$SELECT a.user_id AS u, count(DISTINCT a.module_id)::int AS n
                 FROM public.academy_quiz_attempts a
                 JOIN public.academy_modules m ON m.id = a.module_id
                 JOIN public.academy_courses c ON c.id = m.course_id AND c.slug = 'ausbildung'
                 WHERE a.kind = 'module' AND a.passed IS TRUE AND a.user_id = ANY($1)
                 GROUP BY 1$q$ USING v_ids
      LOOP
        v_mod := v_mod || jsonb_build_object(r.u::text, r.n);
      END LOOP;
    EXCEPTION WHEN undefined_table OR undefined_column THEN v_mod_n := NULL;
    END;
  END IF;

  -- Abgaben (W5): eingereichte Stücke je Person; wartend = eingereicht, seitdem ohne Rückmeldung der Trainerin
  IF v_hat_abg THEN
    BEGIN
      FOR r IN EXECUTE $q$SELECT s.user_id AS u, count(*) FILTER (WHERE s.status IN ('eingereicht', 'angenommen'))::int AS n
                 FROM public.academy_submissions s WHERE s.user_id = ANY($1) GROUP BY 1$q$ USING v_ids
      LOOP
        v_abg := v_abg || jsonb_build_object(r.u::text, r.n);
      END LOOP;
      IF to_regclass('public.academy_submission_comments') IS NOT NULL THEN
        EXECUTE $q$SELECT count(*)::int, min(s.eingereicht_at) FROM public.academy_submissions s
                   WHERE s.user_id = ANY($1) AND s.status = 'eingereicht'
                     AND NOT EXISTS (SELECT 1 FROM public.academy_submission_comments c
                                     WHERE c.submission_id = s.id AND c.rolle = 'trainerin'
                                       AND c.created_at >= coalesce(s.eingereicht_at, s.created_at))$q$
          INTO v_warten, v_aelteste USING v_ids;
      ELSE
        EXECUTE $q$SELECT count(*)::int, min(s.eingereicht_at) FROM public.academy_submissions s
                   WHERE s.user_id = ANY($1) AND s.status = 'eingereicht'$q$
          INTO v_warten, v_aelteste USING v_ids;
      END IF;
    EXCEPTION WHEN undefined_table OR undefined_column THEN v_hat_abg := false; v_warten := 0; v_aelteste := NULL;
    END;
  END IF;

  -- Trainings (W4): abgeschlossene Versuche (die Inhalte sieht die Trainerin nur, wenn geteilt)
  IF v_hat_tr THEN
    BEGIN
      FOR r IN EXECUTE $q$SELECT t.user_id AS u, count(*)::int AS n FROM public.academy_training_sessions t
                 WHERE t.user_id = ANY($1) AND t.abgeschlossen_at IS NOT NULL GROUP BY 1$q$ USING v_ids
      LOOP
        v_trv := v_trv || jsonb_build_object(r.u::text, r.n);
      END LOOP;
    EXCEPTION WHEN undefined_table OR undefined_column THEN v_hat_tr := false;
    END;
  END IF;

  -- Bestätigungen (W22): alle und die mit einem Training als Beleg
  IF to_regclass('public.academy_skill_confirmations') IS NOT NULL THEN
    BEGIN
      FOR r IN EXECUTE $q$SELECT c.user_id AS u, count(*)::int AS n, (count(*) FILTER (WHERE c.beleg_art = 'training'))::int AS t
                 FROM public.academy_skill_confirmations c WHERE c.user_id = ANY($1) GROUP BY 1$q$ USING v_ids
      LOOP
        v_fkb := v_fkb || jsonb_build_object(r.u::text, r.n);
        v_trb := v_trb || jsonb_build_object(r.u::text, r.t);
      END LOOP;
    EXCEPTION WHEN undefined_table OR undefined_column THEN v_hat_fk := false;
    END;
  END IF;

  -- Fähigkeiten auf Stufe „angewandt“: haben einen Beleg und warten auf die Bestätigung
  IF v_hat_fk THEN
    FOREACH v_u IN ARRAY v_ids LOOP
      BEGIN
        EXECUTE $q$SELECT count(*)::int FROM jsonb_array_elements(public.academy__faehigkeiten($1) -> 'faehigkeiten') e
                   WHERE e ->> 'stufe' = 'angewandt'$q$ INTO v_n USING v_u;
        v_fko := v_fko || jsonb_build_object(v_u::text, coalesce(v_n, 0));
      EXCEPTION WHEN undefined_table OR undefined_column OR undefined_function THEN
        v_hat_fk := false;
        EXIT;
      END;
    END LOOP;
  END IF;

  -- Personen nach Name, mit Tagen seit der letzten Aktivität (ohne Aktivität: seit Beitritt bzw. Start)
  WITH l AS (
    SELECT m.user_id, m.joined_at,
           public.academy__tw_name(m.user_id) AS name,
           (v_akt ->> m.user_id::text)::timestamptz AS zuletzt
    FROM public.academy_group_members m
    WHERE m.group_id = p_group AND m.rolle = 'teilnehmer'
  ), l2 AS (
    SELECT l.*,
           v_heute - (coalesce(l.zuletzt, greatest(l.joined_at, (v_g.starts_on::timestamp AT TIME ZONE 'Europe/Berlin')))
                      AT TIME ZONE 'Europe/Berlin')::date AS tage
    FROM l
  ), l3 AS (
    SELECT l2.*,
           (v_g.status <> 'beendet'
            AND (coalesce(v_woche, 0) >= 1 OR (v_g.starts_on IS NULL AND v_g.status = 'laeuft'))
            AND l2.tage >= v_schwelle) AS nicht_aktiv
    FROM l2
  )
  SELECT jsonb_build_object(
    'leute', coalesce(jsonb_agg(jsonb_build_object(
      'user_id', l3.user_id,
      'name', l3.name,
      'module_bestanden', CASE WHEN v_mod_n IS NULL THEN NULL ELSE coalesce((v_mod ->> l3.user_id::text)::int, 0) END,
      'abgaben_eingereicht', CASE WHEN v_hat_abg THEN coalesce((v_abg ->> l3.user_id::text)::int, 0) END,
      'trainings_versuche', CASE WHEN v_hat_tr THEN coalesce((v_trv ->> l3.user_id::text)::int, 0) END,
      'trainings_bestaetigt', CASE WHEN v_hat_fk THEN coalesce((v_trb ->> l3.user_id::text)::int, 0) END,
      'faehigkeiten_bestaetigt', CASE WHEN v_hat_fk THEN coalesce((v_fkb ->> l3.user_id::text)::int, 0) END,
      'faehigkeiten_offen', CASE WHEN v_hat_fk THEN coalesce((v_fko ->> l3.user_id::text)::int, 0) END,
      'zuletzt_aktiv', l3.zuletzt,
      'tage_inaktiv', l3.tage,
      'nicht_aktiv', l3.nicht_aktiv
    ) ORDER BY lower(l3.name), l3.user_id), '[]'::jsonb),
    'nicht_aktiv', count(*) FILTER (WHERE l3.nicht_aktiv),
    'nicht_aktiv_tage', min(l3.tage) FILTER (WHERE l3.nicht_aktiv)
  ) INTO v_leute
  FROM l3;

  RETURN jsonb_build_object(
    'gruppe', jsonb_build_object('id', v_g.id, 'name', v_g.name, 'starts_on', v_g.starts_on, 'status', v_g.status, 'woche', v_woche),
    'quellen', jsonb_build_object('etappen', v_mod_n IS NOT NULL, 'abgaben', v_hat_abg, 'trainings', v_hat_tr, 'faehigkeiten', v_hat_fk),
    'module_gesamt', v_mod_n,
    'stuecke_gesamt', 7,
    'schwelle_tage', v_schwelle,
    'leute', v_leute -> 'leute',
    'kacheln', jsonb_build_object(
      'abgaben_warten', CASE WHEN v_hat_abg THEN v_warten END,
      'aelteste_tage', CASE WHEN v_aelteste IS NULL THEN NULL ELSE v_heute - (v_aelteste AT TIME ZONE 'Europe/Berlin')::date END,
      'faehigkeiten_offen', CASE WHEN v_hat_fk THEN (SELECT coalesce(sum(value::int), 0) FROM jsonb_each_text(v_fko)) END,
      'nicht_aktiv', (v_leute ->> 'nicht_aktiv')::int,
      'nicht_aktiv_tage', (v_leute ->> 'nicht_aktiv_tage')::int
    )
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5) Abgaben der Gruppe lesen (W5), je Gruppe geprüft. Rückmeldung und Status setzen die
--    Funktionen des Übungsmandats (academy_uebungsmandat_kommentieren, …_status_setzen).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_trainerin_abgaben(p_group UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_res JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__tw_ist_trainerin(v_uid, p_group) THEN
    RAISE EXCEPTION 'Das sieht nur die Trainerin dieser Gruppe.';
  END IF;
  IF to_regclass('public.academy_submissions') IS NULL OR to_regclass('public.academy_submission_comments') IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  EXECUTE $q$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'user_id', s.user_id, 'name', public.academy__tw_name(s.user_id),
      'stueck', s.stueck, 'version', s.version, 'status', s.status, 'sichtbarkeit', s.sichtbarkeit,
      'eingereicht_at', s.eingereicht_at, 'updated_at', s.updated_at,
      'rueckmeldung_at', (SELECT max(c.created_at) FROM public.academy_submission_comments c
                          WHERE c.submission_id = s.id AND c.rolle = 'trainerin')
    ) ORDER BY s.eingereicht_at NULLS LAST, s.id), '[]'::jsonb)
    FROM public.academy_submissions s
    JOIN public.academy_group_members m ON m.user_id = s.user_id AND m.group_id = $1 AND m.rolle = 'teilnehmer'
    WHERE s.status <> 'entwurf'
  $q$ INTO v_res USING p_group;
  RETURN v_res;
END;
$$;

-- Ein Stück mit Inhalt und Rückmeldungen (nur für die Trainerin einer Gruppe dieser Person).
CREATE OR REPLACE FUNCTION public.academy_trainerin_abgabe(p_submission UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_s   RECORD;
  v_kom JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF to_regclass('public.academy_submissions') IS NULL OR to_regclass('public.academy_submission_comments') IS NULL THEN
    RAISE EXCEPTION 'Das Übungsmandat ist nicht eingerichtet.';
  END IF;
  EXECUTE 'SELECT id, user_id, stueck, version, status, sichtbarkeit, eingereicht_at, inhalt FROM public.academy_submissions WHERE id = $1'
    INTO v_s USING p_submission;
  IF v_s.id IS NULL OR NOT public.academy__tw_trainerin_von(v_uid, v_s.user_id) THEN
    RAISE EXCEPTION 'Dieses Stück sieht nur die Trainerin der Gruppe.';
  END IF;
  IF v_s.status = 'entwurf' THEN RAISE EXCEPTION 'Dieses Stück ist gerade ein Entwurf.'; END IF;
  EXECUTE $q$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'rolle', c.rolle, 'text', c.text, 'created_at', c.created_at,
      'autor', coalesce(nullif(btrim(p.display_name), ''), CASE c.rolle WHEN 'trainerin' THEN 'Trainerin' ELSE 'Lernpartner' END)
    ) ORDER BY c.created_at), '[]'::jsonb)
    FROM public.academy_submission_comments c
    LEFT JOIN public.academy_profiles p ON p.user_id = c.autor_id
    WHERE c.submission_id = $1
  $q$ INTO v_kom USING p_submission;
  RETURN jsonb_build_object(
    'id', v_s.id, 'user_id', v_s.user_id, 'name', public.academy__tw_name(v_s.user_id), 'stueck', v_s.stueck,
    'version', v_s.version, 'status', v_s.status, 'sichtbarkeit', v_s.sichtbarkeit, 'eingereicht_at', v_s.eingereicht_at,
    'inhalt', v_s.inhalt, 'kommentare', v_kom
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 6) Direktnachrichten: senden (nur an Personen der eigenen Gruppe), lesen, als gelesen markieren
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_direktnachricht_senden(p_group UUID, p_an UUID, p_text TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_text TEXT := btrim(coalesce(p_text, ''));
  v_id   UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__tw_ist_trainerin(v_uid, p_group) THEN
    RAISE EXCEPTION 'Nachrichten schreibt nur die Trainerin dieser Gruppe.';
  END IF;
  IF p_an IS NULL OR p_an = v_uid OR NOT EXISTS (
    SELECT 1 FROM public.academy_group_members m WHERE m.group_id = p_group AND m.user_id = p_an AND m.rolle = 'teilnehmer'
  ) THEN
    RAISE EXCEPTION 'Diese Person ist nicht in deiner Gruppe.';
  END IF;
  IF char_length(v_text) = 0 THEN RAISE EXCEPTION 'Die Nachricht ist leer.'; END IF;
  IF char_length(v_text) > 2000 THEN RAISE EXCEPTION 'Die Nachricht ist zu lang (höchstens 2.000 Zeichen).'; END IF;
  -- Bremse gegen Versehen (Doppelklick, Schleife): höchstens 30 Nachrichten in 24 Stunden
  IF (SELECT count(*) FROM public.academy_direktnachrichten d WHERE d.von = v_uid AND d.created_at > now() - interval '24 hours') >= 30 THEN
    RAISE EXCEPTION 'Für heute sind es genug Nachrichten. Morgen geht es weiter.';
  END IF;

  INSERT INTO public.academy_direktnachrichten (group_id, von, an, text)
  VALUES (p_group, v_uid, p_an, v_text)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Ungelesene Nachrichten an mich (für die Karte auf dem Lernweg), mit Namen der Absenderin.
CREATE OR REPLACE FUNCTION public.academy_meine_direktnachrichten()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('id', x.id, 'text', x.text, 'created_at', x.created_at, 'von', x.von_name) ORDER BY x.created_at DESC)
    FROM (
      SELECT d.id, d.text, d.created_at, public.academy__tw_name(d.von) AS von_name
      FROM public.academy_direktnachrichten d
      WHERE d.an = v_uid AND d.gelesen_at IS NULL
      ORDER BY d.created_at DESC
      LIMIT 5
    ) x
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_direktnachricht_gelesen(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  UPDATE public.academy_direktnachrichten SET gelesen_at = now()
  WHERE id = p_id AND an = auth.uid() AND gelesen_at IS NULL;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7) Bewerbungen (W12): Liste, „Termin bestätigt“, Gesprächstermine anlegen und löschen.
--    Entschieden wird über academy_bewerbung_entscheiden (Migration der Eignung), immer mit Begründung.
--    Bewerbende haben noch keine Gruppe; darum gilt hier die Rolle Trainerin wie in W12.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_trainerin_bewerbungen()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_bew JSONB;
  v_ter JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__ist_trainerin(v_uid) THEN RAISE EXCEPTION 'Das sieht nur eine Trainerin.'; END IF;
  IF to_regclass('public.academy_applications') IS NULL OR to_regclass('public.academy_interview_slots') IS NULL THEN
    RETURN jsonb_build_object('bewerbungen', '[]'::jsonb, 'termine', '[]'::jsonb, 'gruppen', '[]'::jsonb);
  END IF;

  -- Offene (eingereicht, Termin bestätigt) und in den letzten 30 Tagen entschiedene
  EXECUTE $q$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'user_id', a.user_id, 'name', public.academy__tw_name(a.user_id), 'status', a.status,
      'angaben', a.angaben, 'aufgaben', a.aufgaben,
      'termin', CASE WHEN s.id IS NULL THEN NULL ELSE jsonb_build_object('id', s.id, 'starts_at', s.starts_at, 'dauer_min', s.dauer_min) END,
      'gruppe', CASE WHEN g.id IS NULL THEN NULL ELSE jsonb_build_object('id', g.id, 'name', g.name) END,
      'begruendung', a.begruendung, 'entschieden_at', a.entschieden_at,
      'entschieden_von', CASE WHEN a.entschieden_von IS NULL THEN NULL ELSE public.academy__tw_name(a.entschieden_von) END,
      'angenommen_at', a.angenommen_at, 'updated_at', a.updated_at, 'eigene', a.user_id = $1
    ) ORDER BY (a.status IN ('zugesagt', 'noch_nicht')), s.starts_at NULLS LAST, a.entschieden_at DESC NULLS LAST, a.updated_at), '[]'::jsonb)
    FROM public.academy_applications a
    LEFT JOIN public.academy_interview_slots s ON s.id = a.slot_id
    LEFT JOIN public.academy_groups g ON g.id = a.group_id
    WHERE a.status IN ('eingereicht', 'gespraech_gebucht')
       OR (a.status IN ('zugesagt', 'noch_nicht') AND a.entschieden_at > now() - interval '30 days')
  $q$ INTO v_bew USING v_uid;

  -- Termine ab gestern für die nächsten 90 Tage, mit Namen der Person bei gebuchten
  EXECUTE $q$
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'starts_at', s.starts_at, 'dauer_min', s.dauer_min,
      'gebucht', s.gebucht_von IS NOT NULL,
      'name', CASE WHEN s.gebucht_von IS NULL THEN NULL ELSE public.academy__tw_name(s.gebucht_von) END
    ) ORDER BY s.starts_at), '[]'::jsonb)
    FROM public.academy_interview_slots s
    WHERE s.starts_at > now() - interval '1 day' AND s.starts_at < now() + interval '90 days'
  $q$ INTO v_ter;

  RETURN jsonb_build_object(
    'bewerbungen', v_bew,
    'termine', v_ter,
    'gruppen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'starts_on', g.starts_on, 'max_size', g.max_size,
        'teilnehmende', (SELECT count(*) FROM public.academy_group_members m WHERE m.group_id = g.id AND m.rolle = 'teilnehmer'),
        'meine', public.academy__tw_ist_trainerin(v_uid, g.id)
      ) ORDER BY g.starts_on NULLS LAST, g.name)
      FROM public.academy_groups g WHERE g.status <> 'beendet'
    ), '[]'::jsonb)
  );
END;
$$;

-- „Termin bestätigt“: die Trainerin hat der Person den Termin zugesagt (◆ Teams-Link per Mail folgt später).
CREATE OR REPLACE FUNCTION public.academy_bewerbung_termin_bestaetigen(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_app RECORD;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__ist_trainerin(v_uid) THEN RAISE EXCEPTION 'Das darf nur eine Trainerin.'; END IF;
  SELECT a.id, a.user_id, a.status, a.slot_id INTO v_app FROM public.academy_applications a WHERE a.id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Diese Bewerbung gibt es nicht.'; END IF;
  IF v_app.user_id = v_uid THEN RAISE EXCEPTION 'Über die eigene Bewerbung entscheidet jemand anderes.'; END IF;
  IF v_app.status = 'gespraech_gebucht' THEN RETURN jsonb_build_object('id', v_app.id, 'status', v_app.status); END IF;
  IF v_app.status <> 'eingereicht' THEN RAISE EXCEPTION 'Das geht nur bei eingereichten Bewerbungen.'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.academy_interview_slots s WHERE s.id = v_app.slot_id AND s.gebucht_von = v_app.user_id
  ) THEN
    RAISE EXCEPTION 'Die Person hat keinen Termin gebucht.';
  END IF;
  UPDATE public.academy_applications SET status = 'gespraech_gebucht' WHERE id = v_app.id;
  RETURN jsonb_build_object('id', v_app.id, 'status', 'gespraech_gebucht');
END;
$$;

-- Freien Gesprächstermin anlegen (Datum und Uhrzeit in deutscher Zeit).
CREATE OR REPLACE FUNCTION public.academy_gespraech_termin_anlegen(p_tag DATE, p_zeit TIME, p_dauer INTEGER DEFAULT 15)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID := auth.uid();
  v_start TIMESTAMPTZ;
  v_id    UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__ist_trainerin(v_uid) THEN RAISE EXCEPTION 'Termine legt nur eine Trainerin an.'; END IF;
  IF p_tag IS NULL OR p_zeit IS NULL THEN RAISE EXCEPTION 'Bitte Datum und Uhrzeit angeben.'; END IF;
  IF p_dauer IS NULL OR p_dauer NOT BETWEEN 5 AND 120 THEN RAISE EXCEPTION 'Die Dauer liegt zwischen 5 und 120 Minuten.'; END IF;
  v_start := (p_tag + p_zeit) AT TIME ZONE 'Europe/Berlin';
  IF v_start <= now() + interval '1 hour' THEN RAISE EXCEPTION 'Der Termin muss mindestens eine Stunde später liegen.'; END IF;
  IF v_start > now() + interval '180 days' THEN RAISE EXCEPTION 'Termine gehen höchstens ein halbes Jahr im Voraus.'; END IF;
  IF EXISTS (SELECT 1 FROM public.academy_interview_slots s WHERE s.starts_at = v_start) THEN
    RAISE EXCEPTION 'Zu dieser Zeit gibt es schon einen Termin.';
  END IF;
  INSERT INTO public.academy_interview_slots (starts_at, dauer_min) VALUES (v_start, p_dauer) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Freien Gesprächstermin löschen. Gebuchte bleiben (die Person hat sich darauf eingestellt).
CREATE OR REPLACE FUNCTION public.academy_gespraech_termin_loeschen(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_geb UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__ist_trainerin(v_uid) THEN RAISE EXCEPTION 'Termine löscht nur eine Trainerin.'; END IF;
  SELECT s.gebucht_von INTO v_geb FROM public.academy_interview_slots s WHERE s.id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Diesen Termin gibt es nicht mehr.'; END IF;
  IF v_geb IS NOT NULL THEN RAISE EXCEPTION 'Dieser Termin ist gebucht. Sprich zuerst mit der Person.'; END IF;
  DELETE FROM public.academy_interview_slots WHERE id = p_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- Rechte: Helfer intern, öffentliche Funktionen nur für Angemeldete
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.academy__tw_ist_trainerin(UUID, UUID)   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__tw_trainerin_von(UUID, UUID)   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__tw_woche(DATE)                 FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__tw_name(UUID)                  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.academy_trainerin_gruppen()                         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_trainerin_uebersicht(UUID)                  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_trainerin_abgaben(UUID)                     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_trainerin_abgabe(UUID)                      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_direktnachricht_senden(UUID, UUID, TEXT)    FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_meine_direktnachrichten()                   FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_direktnachricht_gelesen(UUID)               FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_trainerin_bewerbungen()                     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_bewerbung_termin_bestaetigen(UUID)          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gespraech_termin_anlegen(DATE, TIME, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gespraech_termin_loeschen(UUID)             FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_trainerin_gruppen()                      TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_trainerin_uebersicht(UUID)               TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_trainerin_abgaben(UUID)                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_trainerin_abgabe(UUID)                   TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_direktnachricht_senden(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_meine_direktnachrichten()                TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_direktnachricht_gelesen(UUID)            TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_trainerin_bewerbungen()                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_bewerbung_termin_bestaetigen(UUID)       TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gespraech_termin_anlegen(DATE, TIME, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gespraech_termin_loeschen(UUID)          TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_gespraech_termin_loeschen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_gespraech_termin_anlegen(DATE, TIME, INTEGER);
-- DROP FUNCTION IF EXISTS public.academy_bewerbung_termin_bestaetigen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_trainerin_bewerbungen();
-- DROP FUNCTION IF EXISTS public.academy_direktnachricht_gelesen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_meine_direktnachrichten();
-- DROP FUNCTION IF EXISTS public.academy_direktnachricht_senden(UUID, UUID, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_trainerin_abgabe(UUID);
-- DROP FUNCTION IF EXISTS public.academy_trainerin_abgaben(UUID);
-- DROP FUNCTION IF EXISTS public.academy_trainerin_uebersicht(UUID);
-- DROP FUNCTION IF EXISTS public.academy_trainerin_gruppen();
-- DROP FUNCTION IF EXISTS public.academy__tw_name(UUID);
-- DROP FUNCTION IF EXISTS public.academy__tw_woche(DATE);
-- DROP FUNCTION IF EXISTS public.academy__tw_trainerin_von(UUID, UUID);
-- DROP FUNCTION IF EXISTS public.academy__tw_ist_trainerin(UUID, UUID);
-- DROP TABLE IF EXISTS public.academy_direktnachrichten;
