-- ============================================================================
-- Akademie W21: Feedback für den Lernpartner · 10.12.2026
--
-- Schritt 1 „Erst eichen“: zwei erfundene Musterbeispiele nach einer Rubrik bewerten (ja / nein /
-- kam nicht vor) und mit der Einschätzung der Trainerin vergleichen. Einmal pro Person.
-- Schritt 2: das eingereichte Stück des Lernpartners (nur Sichtbarkeit „gruppe“) nach der Rubrik
-- seiner Fähigkeit bewerten, dazu „Was ist stark? Was würdest du ändern?“. Ohne Note.
-- Der Freitext erscheint zusätzlich als Rückmeldung beim Stück im Übungsmandat (rolle 'lernpartner').
-- Ändert nichts an Freischaltung oder Prüfung.
--
-- Lesen:     Musterbeispiele ohne Referenz; Referenz und Abweichungen erst nach der eigenen Eichung
--            (nur über academy_eichung()). Reviews: die Autorin des Stücks, die eigene Person;
--            fremde Reviews desselben Stücks erst nach dem eigenen.
-- Schreiben: nur über die Funktionen unten.
-- Baut auf 20261210130000_academy_gruppen.sql und 20261210160100_academy_uebungsmandat.sql auf.
-- ============================================================================

CREATE TABLE public.academy_calibration (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nr          SMALLINT NOT NULL UNIQUE,
  stueck      SMALLINT NOT NULL CHECK (stueck BETWEEN 1 AND 7),   -- Form des Inhalts wie im Übungsmandat
  titel       TEXT NOT NULL,
  hinweis     TEXT NOT NULL,
  inhalt      JSONB NOT NULL CHECK (jsonb_typeof(inhalt) = 'object'),
  punkte      JSONB NOT NULL CHECK (jsonb_typeof(punkte) = 'array'),     -- [{key, text}]
  referenz    JSONB NOT NULL CHECK (jsonb_typeof(referenz) = 'object'),  -- {key: {wert, begruendung}}
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_calibration_answers (
  user_id     UUID PRIMARY KEY,
  antworten   JSONB NOT NULL CHECK (jsonb_typeof(antworten) = 'object'),
  treffer     SMALLINT NOT NULL,
  gesamt      SMALLINT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_peer_reviews (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id  UUID NOT NULL REFERENCES public.academy_submissions(id) ON DELETE CASCADE,
  version        INTEGER NOT NULL,
  reviewer_id    UUID NOT NULL,
  rubrik         JSONB NOT NULL CHECK (jsonb_typeof(rubrik) = 'array'),   -- [{punkt, wert}]
  staerke        TEXT NOT NULL CHECK (char_length(staerke) BETWEEN 1 AND 1500),
  aenderung      TEXT NOT NULL CHECK (char_length(aenderung) BETWEEN 1 AND 1500),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (submission_id, reviewer_id, version)
);
CREATE INDEX idx_academy_peer_reviews_reviewer ON public.academy_peer_reviews(reviewer_id);

-- ---------------------------------------------------------------------------
-- Die zwei Musterbeispiele (erfunden) mit der Referenz-Rubrik der Akademie.
-- {trainerin} wird durch den Vornamen der eigenen Trainerin ersetzt (sonst „Deine Trainerin“).
-- ---------------------------------------------------------------------------
INSERT INTO public.academy_calibration (nr, stueck, titel, hinweis, inhalt, punkte, referenz) VALUES
(1, 1, 'Suchstrategie zur Leitung Vertrieb', 'Musterbeispiel der Akademie, erfunden',
 $j${
   "muss": ["Führt heute ein Vertriebsteam mit mindestens fünf Personen",
            "Verkauft seit Jahren an Maschinenbau-Kunden mit Rahmenverträgen",
            "Technische Ausbildung oder Studium",
            "Verhandlungssicheres Englisch",
            "Reisebereitschaft, etwa 30 % der Zeit",
            "Kenntnisse in SAP"],
   "kann": ["Erfahrung mit Servoantrieben", "Wohnt im Raum Stuttgart"],
   "gehalt": {"von": "120.000", "bis": "140.000", "quelle": ""},
   "gruende": ["Gesamtleitung statt Teilleitung im Konzern",
               "Familienunternehmen mit kurzen Wegen",
               "Das Geschäft mit Servoantrieben selbst aufbauen"],
   "rueckfragen": ["Wie frei ist die Leitung bei Preisen und Rabatten?",
                   "Ist SAP ein Muss oder in drei Monaten lernbar?"]
 }$j$::jsonb,
 $j$[
   {"key": "a1", "text": "Höchstens fünf Muss-Kriterien"},
   {"key": "a2", "text": "Gehaltsband begründet"},
   {"key": "a3", "text": "Drei Wechselgründe"},
   {"key": "a4", "text": "Präzise Rückfragen an den Kunden"},
   {"key": "a5", "text": "Keine gesperrte Firma"}
 ]$j$::jsonb,
 $j${
   "a1": {"wert": "nein", "begruendung": "{trainerin} zählt sechs Muss-Kriterien als nicht erfüllt. SAP gehört zu den Kann-Kriterien."},
   "a2": {"wert": "nein", "begruendung": "{trainerin} zählt ein Band ohne Quelle als nicht erfüllt."},
   "a3": {"wert": "ja", "begruendung": "Alle drei Gründe passen zu dieser Stelle."},
   "a4": {"wert": "ja", "begruendung": "Beide Fragen klären etwas, das im Briefing offen ist."},
   "a5": {"wert": "kam_nicht_vor", "begruendung": "Eine Suchstrategie nennt keine Firmen. Der Punkt kam nicht vor."}
 }$j$::jsonb),
(2, 4, 'Erste Nachricht an Herrn Brandt', 'Musterbeispiel der Akademie, erfunden',
 $j${
   "kontakte": [{"tag": "1", "kanal": "Netzwerk-Nachricht",
     "text": "Guten Tag Herr Brandt, Ihr Beitrag über den Umstieg auf Servoantriebe ist mir hängen geblieben. Ich suche für einen Hersteller von Antriebstechnik eine Leitung Vertrieb. Darf ich Ihnen in zehn Minuten erzählen, worum es geht? Passt Ihnen Dienstag oder Donnerstag nach 18 Uhr?"}]
 }$j$::jsonb,
 $j$[
   {"key": "b1", "text": "Erste Nachricht unter 400 Zeichen"},
   {"key": "b2", "text": "Persönlicher Grund"},
   {"key": "b3", "text": "Kein Kundenname"},
   {"key": "b4", "text": "Datenschutz-Hinweis"},
   {"key": "b5", "text": "Drei Kontakte in höchstens zehn Tagen"}
 ]$j$::jsonb,
 $j${
   "b1": {"wert": "ja", "begruendung": "Die Nachricht hat 275 Zeichen."},
   "b2": {"wert": "ja", "begruendung": "Der Beitrag über Servoantriebe passt nur zu ihm."},
   "b3": {"wert": "ja", "begruendung": "„Ein Hersteller von Antriebstechnik“ verrät den Kunden nicht."},
   "b4": {"wert": "nein", "begruendung": "{trainerin} zählt eine Nachricht ohne Hinweis, woher die Daten stammen, als nicht erfüllt."},
   "b5": {"wert": "kam_nicht_vor", "begruendung": "Hier geht es nur um die erste Nachricht. Die Folge kam nicht vor."}
 }$j$::jsonb);

-- ---------------------------------------------------------------------------
-- Helfer
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_lp_review_gegeben(p_submission UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.academy_peer_reviews r WHERE r.submission_id = p_submission AND r.reviewer_id = auth.uid());
$$;

-- Vorname der Trainerin in der eigenen Gruppe (NULL, wenn es keine gibt)
CREATE OR REPLACE FUNCTION public.academy__lp_trainerin_name(p_user UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT split_part(nullif(btrim(p.display_name), ''), ' ', 1)
  FROM public.academy_group_members m
  JOIN public.academy_profiles p ON p.user_id = m.user_id
  WHERE m.group_id = public.academy__gruppe_von(p_user) AND m.rolle = 'trainerin'
  ORDER BY m.joined_at
  LIMIT 1;
$$;

-- Ergebnis einer Eichung: Treffer und je Abweichung Punkt, eigene Wahl, Referenz und Begründung.
CREATE OR REPLACE FUNCTION public.academy__lp_ergebnis(p_antworten JSONB, p_name TEXT)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH punkte AS (
    SELECT c.nr, e.ord, e.p->>'key' AS key, e.p->>'text' AS text,
           c.referenz->(e.p->>'key')->>'wert' AS referenz,
           replace(c.referenz->(e.p->>'key')->>'begruendung', '{trainerin}', coalesce(p_name, 'Deine Trainerin')) AS begruendung,
           p_antworten->>(e.p->>'key') AS deine
    FROM public.academy_calibration c
    CROSS JOIN LATERAL jsonb_array_elements(c.punkte) WITH ORDINALITY AS e(p, ord)
  )
  SELECT jsonb_build_object(
    'gesamt', count(*),
    'treffer', count(*) FILTER (WHERE deine = referenz),
    'abweichungen', coalesce(jsonb_agg(jsonb_build_object('key', key, 'text', text, 'deine', deine, 'referenz', referenz, 'begruendung', begruendung)
                                       ORDER BY nr, ord) FILTER (WHERE deine IS DISTINCT FROM referenz), '[]'::jsonb)
  )
  FROM punkte;
$$;

ALTER TABLE public.academy_calibration          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_calibration_answers  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_peer_reviews         ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_calibration_select" ON public.academy_calibration FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "academy_calibration_answers_select" ON public.academy_calibration_answers FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
-- Reviews: eigene · zum eigenen Stück · fremde zum selben Stück erst nach dem eigenen · Trainerin.
CREATE POLICY "academy_peer_reviews_select" ON public.academy_peer_reviews FOR SELECT TO authenticated USING (
  reviewer_id = (select auth.uid())
  OR EXISTS (SELECT 1 FROM public.academy_submissions s WHERE s.id = submission_id AND s.user_id = (select auth.uid()))
  OR public.academy_lp_review_gegeben(submission_id)
  OR public.academy_ist_trainerin()
);

REVOKE ALL ON public.academy_calibration, public.academy_calibration_answers, public.academy_peer_reviews FROM anon, authenticated;
-- Die Referenz bleibt für direkte Abfragen gesperrt (erst nach der Eichung über academy_eichung()).
GRANT SELECT (id, nr, stueck, titel, hinweis, inhalt, punkte) ON public.academy_calibration TO authenticated;
GRANT SELECT ON public.academy_calibration_answers, public.academy_peer_reviews TO authenticated;
GRANT ALL ON public.academy_calibration, public.academy_calibration_answers, public.academy_peer_reviews TO service_role;

-- ---------------------------------------------------------------------------
-- Schritt 1: Eichung
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_eichung()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_name TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_name := public.academy__lp_trainerin_name(v_uid);
  RETURN jsonb_build_object(
    'trainerin', v_name,
    'beispiele', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nr', c.nr, 'stueck', c.stueck, 'titel', c.titel, 'hinweis', c.hinweis,
                                          'inhalt', c.inhalt, 'punkte', c.punkte) ORDER BY c.nr)
      FROM public.academy_calibration c
    ), '[]'::jsonb),
    'ergebnis', (
      SELECT public.academy__lp_ergebnis(a.antworten, v_name) || jsonb_build_object('antworten', a.antworten, 'created_at', a.created_at)
      FROM public.academy_calibration_answers a WHERE a.user_id = v_uid
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_eichung_abgeben(p_antworten JSONB)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_name TEXT;
  v_sauber JSONB;
  v_erg JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF EXISTS (SELECT 1 FROM public.academy_calibration_answers WHERE user_id = v_uid) THEN RAISE EXCEPTION 'Du hast dich schon geeicht.'; END IF;
  IF p_antworten IS NULL OR jsonb_typeof(p_antworten) <> 'object' THEN RAISE EXCEPTION 'Die Antworten haben das falsche Format.'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.academy_calibration c CROSS JOIN LATERAL jsonb_array_elements(c.punkte) e(p)
    WHERE coalesce(p_antworten->>(e.p->>'key'), '') NOT IN ('ja', 'nein', 'kam_nicht_vor')
  ) THEN
    RAISE EXCEPTION 'Bitte bewerte alle Punkte.';
  END IF;
  -- Nur bekannte Punkte speichern
  SELECT jsonb_object_agg(e.p->>'key', p_antworten->>(e.p->>'key')) INTO v_sauber
  FROM public.academy_calibration c CROSS JOIN LATERAL jsonb_array_elements(c.punkte) e(p);

  v_name := public.academy__lp_trainerin_name(v_uid);
  v_erg := public.academy__lp_ergebnis(v_sauber, v_name);
  INSERT INTO public.academy_calibration_answers (user_id, antworten, treffer, gesamt)
  VALUES (v_uid, v_sauber, (v_erg->>'treffer')::int, (v_erg->>'gesamt')::int);
  RETURN v_erg || jsonb_build_object('antworten', v_sauber, 'created_at', now());
END;
$$;

-- ---------------------------------------------------------------------------
-- Schritt 2: die Stücke des Lernpartners (nur für die Gruppe eingereichte)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_lernpartner_stuecke()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
  v_partner UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_gid := public.academy__gruppe_von(v_uid);
  SELECT m.partner_user_id INTO v_partner FROM public.academy_group_members m WHERE m.group_id = v_gid AND m.user_id = v_uid;

  RETURN jsonb_build_object(
    'geeicht', EXISTS (SELECT 1 FROM public.academy_calibration_answers a WHERE a.user_id = v_uid),
    'partner', CASE WHEN v_partner IS NULL THEN NULL ELSE jsonb_build_object(
      'user_id', v_partner,
      'name', coalesce((SELECT nullif(btrim(p.display_name), '') FROM public.academy_profiles p WHERE p.user_id = v_partner), 'Dein Lernpartner')
    ) END,
    'stuecke', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'stueck', s.stueck, 'version', s.version, 'status', s.status,
        'eingereicht_at', s.eingereicht_at, 'inhalt', s.inhalt,
        'offen', NOT EXISTS (SELECT 1 FROM public.academy_peer_reviews r WHERE r.submission_id = s.id AND r.reviewer_id = v_uid AND r.version = s.version),
        'mein', (SELECT jsonb_build_object('id', r.id, 'version', r.version, 'rubrik', r.rubrik, 'staerke', r.staerke,
                                           'aenderung', r.aenderung, 'created_at', r.created_at)
                 FROM public.academy_peer_reviews r WHERE r.submission_id = s.id AND r.reviewer_id = v_uid
                 ORDER BY r.version DESC LIMIT 1),
        -- Fremdes Feedback zum selben Stück erst nach dem eigenen, ohne Namen
        'andere', CASE WHEN EXISTS (SELECT 1 FROM public.academy_peer_reviews r WHERE r.submission_id = s.id AND r.reviewer_id = v_uid)
          THEN coalesce((
            SELECT jsonb_agg(jsonb_build_object('rubrik', r.rubrik, 'staerke', r.staerke, 'aenderung', r.aenderung, 'created_at', r.created_at)
                             ORDER BY r.created_at)
            FROM public.academy_peer_reviews r WHERE r.submission_id = s.id AND r.reviewer_id <> v_uid
          ), '[]'::jsonb) ELSE NULL END
      ) ORDER BY s.stueck)
      FROM public.academy_submissions s
      WHERE v_partner IS NOT NULL AND s.user_id = v_partner AND s.status <> 'entwurf' AND s.sichtbarkeit = 'gruppe'
    ), '[]'::jsonb)
  );
END;
$$;

-- Feedback absenden: Review speichern und den Freitext als Rückmeldung beim Stück ablegen.
CREATE OR REPLACE FUNCTION public.academy_lernpartner_feedback(p_submission UUID, p_rubrik JSONB, p_staerke TEXT, p_aenderung TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_sub public.academy_submissions;
  v_rubrik JSONB;
  v_staerke TEXT := btrim(coalesce(p_staerke, ''));
  v_aenderung TEXT := btrim(coalesce(p_aenderung, ''));
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_calibration_answers WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'Erst eichen, dann Feedback geben.';
  END IF;
  SELECT * INTO v_sub FROM public.academy_submissions WHERE id = p_submission;
  IF NOT FOUND OR v_sub.status = 'entwurf' OR v_sub.sichtbarkeit <> 'gruppe' THEN
    RAISE EXCEPTION 'Dieses Stück ist nicht für die Gruppe eingereicht.';
  END IF;
  IF v_sub.user_id = v_uid THEN RAISE EXCEPTION 'Zum eigenen Stück gibst du kein Feedback.'; END IF;
  IF NOT public.academy__um_ist_lernpartner(v_sub.user_id) THEN RAISE EXCEPTION 'Feedback gibst du deinem Lernpartner.'; END IF;

  IF p_rubrik IS NULL OR jsonb_typeof(p_rubrik) <> 'array' OR jsonb_array_length(p_rubrik) NOT BETWEEN 1 AND 12 THEN
    RAISE EXCEPTION 'Bitte bewerte alle Punkte.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_rubrik) e
    WHERE jsonb_typeof(e) <> 'object'
       OR coalesce(e->>'wert', '') NOT IN ('ja', 'nein', 'kam_nicht_vor')
       OR char_length(coalesce(e->>'punkt', '')) NOT BETWEEN 1 AND 160
  ) THEN
    RAISE EXCEPTION 'Bitte bewerte alle Punkte.';
  END IF;
  SELECT jsonb_agg(jsonb_build_object('punkt', e->>'punkt', 'wert', e->>'wert') ORDER BY n) INTO v_rubrik
  FROM jsonb_array_elements(p_rubrik) WITH ORDINALITY AS t(e, n);

  IF v_staerke = '' OR v_aenderung = '' THEN RAISE EXCEPTION 'Schreib kurz, was stark ist und was du ändern würdest.'; END IF;
  IF char_length(v_staerke) > 1500 OR char_length(v_aenderung) > 1500 THEN RAISE EXCEPTION 'Ein Text ist zu lang (höchstens 1.500 Zeichen).'; END IF;

  BEGIN
    INSERT INTO public.academy_peer_reviews (submission_id, version, reviewer_id, rubrik, staerke, aenderung)
    VALUES (v_sub.id, v_sub.version, v_uid, v_rubrik, v_staerke, v_aenderung)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Zu dieser Fassung hast du schon Feedback gegeben.';
  END;

  -- Damit das Feedback beim Stück im Übungsmandat erscheint (W5)
  INSERT INTO public.academy_submission_comments (submission_id, autor_id, rolle, text)
  VALUES (v_sub.id, v_uid, 'lernpartner', 'Stark: ' || v_staerke || E'\n\nÄndern würde ich: ' || v_aenderung);
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.academy__lp_trainerin_name(UUID)           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__lp_ergebnis(JSONB, TEXT)          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_lp_review_gegeben(UUID)            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_eichung()                          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_eichung_abgeben(JSONB)             FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_lernpartner_stuecke()              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_lernpartner_feedback(UUID, JSONB, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_lp_review_gegeben(UUID)         TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_eichung()                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_eichung_abgeben(JSONB)          TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_lernpartner_stuecke()           TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_lernpartner_feedback(UUID, JSONB, TEXT, TEXT) TO authenticated;

-- Zurücknehmen:
-- DELETE FROM public.academy_submission_comments WHERE rolle = 'lernpartner';   -- nur, wenn auch die Rückmeldungen weg sollen
-- DROP FUNCTION IF EXISTS public.academy_lernpartner_feedback(UUID, JSONB, TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_lernpartner_stuecke();
-- DROP FUNCTION IF EXISTS public.academy_eichung_abgeben(JSONB);
-- DROP FUNCTION IF EXISTS public.academy_eichung();
-- DROP TABLE IF EXISTS public.academy_peer_reviews, public.academy_calibration_answers, public.academy_calibration CASCADE;
-- DROP FUNCTION IF EXISTS public.academy__lp_ergebnis(JSONB, TEXT), public.academy__lp_trainerin_name(UUID),
--   public.academy_lp_review_gegeben(UUID);
