-- ============================================================================
-- Akademie W8: Zulassung, Arbeitsprobe und Live-Prüfung · 10.12.2026
--
-- Eintrittskarte: alle Modul-Tests bestanden, die Pflicht-Trainings je zweimal mit allen Punkten und
--   von der Trainerin bestätigt, alle 12 Fähigkeiten bestätigt (W22, 20261210180100).
-- Teil A Arbeitsprobe: neuer Fall aus der Fallbank, 72 Stunden ab Start, sechs Teile, KI-Nutzung offenlegen.
--   Startzeit und Frist setzt der Server (started_at, due_at); die Uhr im Browser zeigt nur an.
--   Die Abgabe erzeugt eine Quittung, die niemand mehr ändern kann (Trigger und keine Schreibrechte).
-- Teil B Live-Prüfung: 75 Minuten, fünf Stationen, Termin aus academy_exam_slots.
-- Urteil: zwei Prüfende (academy_pruefer) tragen je allein ein, nie die Trainerin der Person.
--   Der Bescheid entsteht erst, wenn beide Bögen abgegeben sind: bestanden nur, wenn beide alle fünf
--   Stationen über der Schwelle sehen. Die KI schreibt höchstens Protokoll, nie das Urteil
--   (AI Act Anhang III Nr. 3; keine Auswertung von Stimme, Mimik oder Stimmung).
--
-- Setzt voraus: 20261210130000 (Gruppen), 20261210160200 (Training), 20261210180100 (Fähigkeiten).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------

-- Fallbank: erfundene Fälle mit Briefing und fünf Kurzprofilen ohne Namen und ohne AGG-Merkmale.
CREATE TABLE public.academy_exam_cases (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schluessel  TEXT NOT NULL UNIQUE CHECK (schluessel ~ '^[a-z0-9-]{3,60}$'),
  titel       TEXT NOT NULL,
  kunde       TEXT NOT NULL,
  briefing    JSONB NOT NULL CHECK (jsonb_typeof(briefing) = 'array'),   -- [{"titel":"Aufgabe","text":"…"}, …]
  profile     JSONB NOT NULL CHECK (jsonb_typeof(profile) = 'array' AND jsonb_array_length(profile) = 5),  -- [{"kennung":"A","text":"…"}, …]
  aktiv       BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_exam_attempts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL,
  case_id       UUID NOT NULL REFERENCES public.academy_exam_cases(id),
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  due_at        TIMESTAMPTZ NOT NULL,
  teile         JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(teile) = 'object'),
  ki_nutzung    TEXT CHECK (ki_nutzung IS NULL OR char_length(ki_nutzung) <= 4000),
  abgegeben_at  TIMESTAMPTZ,
  pruefnummer   TEXT UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT academy_exam_attempts_groesse CHECK (pg_column_size(teile) <= 400000),
  CONSTRAINT academy_exam_attempts_frist CHECK (due_at > started_at - interval '1 day')
);
CREATE INDEX idx_academy_exam_attempts_user ON public.academy_exam_attempts(user_id, started_at DESC);

-- Quittung der Abgabe: ein Datensatz je Arbeitsprobe, danach unveränderlich.
CREATE TABLE public.academy_exam_receipts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id      UUID NOT NULL UNIQUE REFERENCES public.academy_exam_attempts(id) ON DELETE RESTRICT,
  user_id         UUID NOT NULL,
  pruefnummer     TEXT NOT NULL UNIQUE,
  fall_titel      TEXT NOT NULL,
  eingegangen_at  TIMESTAMPTZ NOT NULL,
  ergebnis_bis    DATE NOT NULL,
  inhalt_sha256   TEXT NOT NULL,   -- Fingerabdruck von Teilen und KI-Angabe zum Zeitpunkt der Abgabe
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_exam_slots (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  starts_at   TIMESTAMPTZ NOT NULL,
  dauer_min   SMALLINT NOT NULL DEFAULT 75 CHECK (dauer_min BETWEEN 30 AND 180),
  raum_url    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_exam_slots_start ON public.academy_exam_slots(starts_at);

-- Ein Termin je Arbeitsprobe, ein Termin nur einmal.
CREATE TABLE public.academy_exam_bookings (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id     UUID NOT NULL UNIQUE REFERENCES public.academy_exam_slots(id) ON DELETE RESTRICT,
  attempt_id  UUID NOT NULL UNIQUE REFERENCES public.academy_exam_attempts(id) ON DELETE RESTRICT,
  user_id     UUID NOT NULL,
  gebucht_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rolle „prüfende Person“ (erfahrene Headhunter). Pflege durch Admin.
CREATE TABLE public.academy_pruefer (
  user_id     UUID PRIMARY KEY,
  seit        TIMESTAMPTZ NOT NULL DEFAULT now(),
  notiz       TEXT
);

-- Prüferbogen: je prüfende Person einer. stationen: {"1": {"urteil": "ueber"|"unter", "begruendung": "…"}, …}
CREATE TABLE public.academy_exam_ratings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id    UUID NOT NULL REFERENCES public.academy_exam_attempts(id) ON DELETE RESTRICT,
  pruefer_id    UUID NOT NULL,
  stationen     JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(stationen) = 'object'),
  abgegeben_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, pruefer_id),
  CONSTRAINT academy_exam_ratings_groesse CHECK (pg_column_size(stationen) <= 60000)
);

-- Bescheid: entsteht nur in academy__zl_bescheid(), danach unveränderlich.
CREATE TABLE public.academy_exam_decisions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id      UUID NOT NULL UNIQUE REFERENCES public.academy_exam_attempts(id) ON DELETE RESTRICT,
  user_id         UUID NOT NULL,
  ergebnis        TEXT NOT NULL CHECK (ergebnis IN ('bestanden', 'noch_nicht')),
  stationen       JSONB NOT NULL CHECK (jsonb_typeof(stationen) = 'array'),
  pruefer         TEXT[] NOT NULL,
  entschieden_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  neue_probe_ab   DATE
);
CREATE INDEX idx_academy_exam_decisions_user ON public.academy_exam_decisions(user_id, entschieden_at DESC);

CREATE SEQUENCE public.academy_exam_pruefnummer_seq START 1;

CREATE TRIGGER trg_academy_exam_attempts_updated_at BEFORE UPDATE ON public.academy_exam_attempts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER trg_academy_exam_ratings_updated_at BEFORE UPDATE ON public.academy_exam_ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ---------------------------------------------------------------------------
-- Unveränderlich: Quittung, Bescheid, abgegebene Arbeitsprobe, abgegebener Bogen
-- (gilt für alle Rollen, auch für Admin und Dienstkonto)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy__zl_unveraenderlich()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Dieser Eintrag ist unveränderlich (%).', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER trg_academy_exam_receipts_fest BEFORE UPDATE OR DELETE ON public.academy_exam_receipts
  FOR EACH ROW EXECUTE FUNCTION public.academy__zl_unveraenderlich();
CREATE TRIGGER trg_academy_exam_receipts_fest_t BEFORE TRUNCATE ON public.academy_exam_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.academy__zl_unveraenderlich();
CREATE TRIGGER trg_academy_exam_decisions_fest BEFORE UPDATE OR DELETE ON public.academy_exam_decisions
  FOR EACH ROW EXECUTE FUNCTION public.academy__zl_unveraenderlich();
CREATE TRIGGER trg_academy_exam_decisions_fest_t BEFORE TRUNCATE ON public.academy_exam_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.academy__zl_unveraenderlich();

CREATE OR REPLACE FUNCTION public.academy__zl_versuch_schuetzen()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.abgegeben_at IS NOT NULL THEN RAISE EXCEPTION 'Eine abgegebene Arbeitsprobe lässt sich nicht löschen.'; END IF;
    RETURN OLD;
  END IF;
  IF OLD.abgegeben_at IS NOT NULL THEN
    RAISE EXCEPTION 'Die Arbeitsprobe ist abgegeben und lässt sich nicht mehr ändern.';
  END IF;
  IF NEW.user_id <> OLD.user_id OR NEW.case_id <> OLD.case_id OR NEW.started_at <> OLD.started_at THEN
    RAISE EXCEPTION 'Person, Fall und Startzeit einer Arbeitsprobe bleiben fest.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_academy_exam_attempts_schutz BEFORE UPDATE OR DELETE ON public.academy_exam_attempts
  FOR EACH ROW EXECUTE FUNCTION public.academy__zl_versuch_schuetzen();

CREATE OR REPLACE FUNCTION public.academy__zl_bogen_schuetzen()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.abgegeben_at IS NOT NULL THEN
    RAISE EXCEPTION 'Ein abgegebener Prüferbogen lässt sich nicht mehr ändern.';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.attempt_id <> OLD.attempt_id OR NEW.pruefer_id <> OLD.pruefer_id THEN
    RAISE EXCEPTION 'Prüfung und prüfende Person eines Bogens bleiben fest.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_academy_exam_ratings_schutz BEFORE UPDATE OR DELETE ON public.academy_exam_ratings
  FOR EACH ROW EXECUTE FUNCTION public.academy__zl_bogen_schuetzen();

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (intern)
-- ---------------------------------------------------------------------------

-- Pflicht-Trainings der Eintrittskarte und ihre Fähigkeit (Zuordnung wie in W22).
-- ◆ Liste mit dem Trainingsraum abgleichen, sobald Gehaltsfrage und Gegenangebot dort spielbar sind.
CREATE OR REPLACE FUNCTION public.academy__zl_trainings()
RETURNS TABLE (key TEXT, titel TEXT, faehigkeit SMALLINT)
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT t.k, t.t, t.f::smallint FROM (VALUES
    ('erstanruf', 'Erstanruf', 5),
    ('gehaltsfrage', 'Gehaltsfrage', 10),
    ('gegenangebot', 'Gegenangebot', 11)
  ) AS t(k, t, f);
$$;

-- Die fünf Stationen der Live-Prüfung (Zielbild Abschnitt 7).
CREATE OR REPLACE FUNCTION public.academy__zl_stationen()
RETURNS TABLE (nr SMALLINT, titel TEXT)
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT s.n::smallint, s.t FROM (VALUES
    (1, 'Erstanruf'),
    (2, 'Kandidatengespräch'),
    (3, 'Rückfrage beim Kunden'),
    (4, 'Angebot und Gegenangebot'),
    (5, 'Verteidigung der Arbeitsprobe')
  ) AS s(n, t);
$$;

-- „Sabine Rother“ → „Sabine R.“
CREATE OR REPLACE FUNCTION public.academy__zl_kurzname(p_user UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT CASE WHEN array_length(w, 1) = 1 THEN w[1] ELSE w[1] || ' ' || left(w[array_length(w, 1)], 1) || '.' END
    FROM (SELECT regexp_split_to_array(btrim(p.display_name), '\s+') AS w
          FROM public.academy_profiles p WHERE p.user_id = p_user AND btrim(p.display_name) <> '') x
  ), 'ohne Namen');
$$;

-- Datum plus n Werktage (Montag bis Freitag; Feiertage noch nicht berücksichtigt ◆).
CREATE OR REPLACE FUNCTION public.academy__werktage_plus(p_tag DATE, p_n INTEGER)
RETURNS DATE
LANGUAGE plpgsql IMMUTABLE
SET search_path = public
AS $$
DECLARE
  d DATE := p_tag;
  i INTEGER := 0;
BEGIN
  WHILE i < p_n LOOP
    d := d + 1;
    IF extract(isodow FROM d) < 6 THEN i := i + 1; END IF;
  END LOOP;
  RETURN d;
END;
$$;

-- Ist ein Inhalt leer? (kein Text mit Zeichen, kein gewähltes Urteil)
CREATE OR REPLACE FUNCTION public.academy__zl_leer(p_inhalt JSONB)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT p_inhalt IS NULL OR NOT jsonb_path_exists(p_inhalt, '$.** ? (@.type() == "string" && @ like_regex "\\S")');
$$;

-- Teile (1–6), die noch nicht als fertig markiert sind
CREATE OR REPLACE FUNCTION public.academy__zl_teile_offen(p_teile JSONB)
RETURNS INTEGER[]
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT coalesce(array_agg(n ORDER BY n), '{}')
  FROM generate_series(1, 6) n
  WHERE coalesce(p_teile -> n::text ->> 'status', 'offen') <> 'fertig';
$$;

-- Eintrittskarte einer Person (ohne Prüfungsstand)
CREATE OR REPLACE FUNCTION public.academy__eintrittskarte(p_user UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH kurs AS (SELECT id FROM public.academy_courses WHERE slug = 'ausbildung' LIMIT 1),
  m AS (
    SELECT count(*) AS gesamt,
           count(*) FILTER (WHERE public.academy__module_passed(p_user, mm.id)) AS bestanden
    FROM public.academy_modules mm WHERE mm.course_id = (SELECT id FROM kurs)
  ),
  t AS (
    SELECT tr.key, tr.titel, tr.faehigkeit,
      (SELECT count(*) FROM public.academy_training_sessions s
        WHERE s.user_id = p_user AND s.abgeschlossen_at IS NOT NULL
          AND public.academy__fk_training_passt(s.training_key, tr.key)
          AND public.academy__fk_alle_punkte(s.pflichtpunkte))::int AS volle,
      EXISTS (SELECT 1 FROM public.academy_skill_confirmations c WHERE c.user_id = p_user AND c.faehigkeit = tr.faehigkeit) AS bestaetigt
    FROM public.academy__zl_trainings() tr
  ),
  f AS (SELECT count(*) AS bestaetigt FROM public.academy_skill_confirmations c WHERE c.user_id = p_user)
  SELECT jsonb_build_object(
    'trainerin', public.academy__trainerin_name(p_user),
    'modul_tests', jsonb_build_object('bestanden', m.bestanden, 'gesamt', m.gesamt),
    'trainings', jsonb_build_object(
      'erfuellt', (SELECT count(*) FROM t WHERE t.volle >= 2 AND t.bestaetigt),
      'gesamt', (SELECT count(*) FROM t),
      'liste', (SELECT jsonb_agg(jsonb_build_object('key', t.key, 'titel', t.titel, 'faehigkeit', t.faehigkeit,
                  'volle', t.volle, 'bestaetigt', t.bestaetigt, 'erfuellt', t.volle >= 2 AND t.bestaetigt) ORDER BY t.faehigkeit) FROM t)
    ),
    'faehigkeiten', jsonb_build_object('bestaetigt', f.bestaetigt, 'gesamt', 12),
    'vollstaendig', m.gesamt > 0 AND m.bestanden = m.gesamt
                    AND NOT EXISTS (SELECT 1 FROM t WHERE NOT (t.volle >= 2 AND t.bestaetigt))
                    AND f.bestaetigt >= 12
  )
  FROM m, f;
$$;

-- Warum geht gerade keine neue Arbeitsprobe? NULL = Start möglich.
CREATE OR REPLACE FUNCTION public.academy__zl_start_hindernis(p_user UUID)
RETURNS TEXT
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_letzte public.academy_exam_attempts;
  v_bescheid public.academy_exam_decisions;
BEGIN
  IF NOT (public.academy__eintrittskarte(p_user) ->> 'vollstaendig')::boolean THEN
    RETURN 'Deine Eintrittskarte ist noch nicht vollständig.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.academy_exam_decisions d WHERE d.user_id = p_user AND d.ergebnis = 'bestanden') THEN
    RETURN 'Du hast die Prüfung schon bestanden.';
  END IF;
  SELECT * INTO v_letzte FROM public.academy_exam_attempts a WHERE a.user_id = p_user ORDER BY a.started_at DESC LIMIT 1;
  IF v_letzte.id IS NOT NULL THEN
    IF v_letzte.abgegeben_at IS NULL AND v_letzte.due_at > now() THEN
      RETURN 'Deine Arbeitsprobe läuft schon.';
    END IF;
    IF v_letzte.abgegeben_at IS NOT NULL THEN
      SELECT * INTO v_bescheid FROM public.academy_exam_decisions d WHERE d.attempt_id = v_letzte.id;
      IF v_bescheid.id IS NULL THEN RETURN 'Deine Arbeitsprobe wird gerade geprüft.'; END IF;
      IF v_bescheid.neue_probe_ab IS NOT NULL AND v_bescheid.neue_probe_ab > (now() AT TIME ZONE 'Europe/Berlin')::date THEN
        RETURN 'Eine neue Arbeitsprobe geht ab ' || to_char(v_bescheid.neue_probe_ab, 'DD.MM.YYYY') || '.';
      END IF;
    END IF;
  END IF;
  -- Zielbild Abschnitt 7: höchstens zwei Wiederholungen in sechs Monaten (im Preis enthalten).
  IF (SELECT count(*) FROM public.academy_exam_attempts a WHERE a.user_id = p_user AND a.started_at > now() - interval '6 months') >= 3 THEN
    RETURN 'In sechs Monaten gehen höchstens drei Arbeitsproben. Wir melden uns bei dir.';
  END IF;
  RETURN NULL;
END;
$$;

-- Die Arbeitsprobe für die Person selbst (mit Fall, Teilen und Quittung)
CREATE OR REPLACE FUNCTION public.academy__zl_probe_json(p_attempt UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', a.id,
    'fall', jsonb_build_object('titel', c.titel, 'kunde', c.kunde, 'briefing', c.briefing, 'profile', c.profile),
    'started_at', a.started_at,
    'due_at', a.due_at,
    'teile', a.teile,
    'ki_nutzung', coalesce(a.ki_nutzung, ''),
    'abgegeben_at', a.abgegeben_at,
    'pruefnummer', a.pruefnummer,
    'quittung', (SELECT jsonb_build_object('pruefnummer', r.pruefnummer, 'eingegangen_at', r.eingegangen_at, 'ergebnis_bis', r.ergebnis_bis)
                 FROM public.academy_exam_receipts r WHERE r.attempt_id = a.id),
    'jetzt', now()
  )
  FROM public.academy_exam_attempts a
  JOIN public.academy_exam_cases c ON c.id = a.case_id
  WHERE a.id = p_attempt;
$$;

-- Für die Richtlinien: bin ich prüfende Person? habe ich diese Prüfung bewertet?
CREATE OR REPLACE FUNCTION public.academy_ist_pruefer()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.academy_pruefer p WHERE p.user_id = auth.uid()); $$;

CREATE OR REPLACE FUNCTION public.academy__zl_habe_bewertet(p_attempt UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.academy_exam_ratings r WHERE r.attempt_id = p_attempt AND r.pruefer_id = auth.uid()); $$;

-- Darf p_pruefer diese Arbeitsprobe prüfen? NULL = ja, sonst der Grund.
CREATE OR REPLACE FUNCTION public.academy__zl_pruef_hindernis(p_pruefer UUID, p_attempt UUID)
RETURNS TEXT
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a public.academy_exam_attempts;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.academy_pruefer p WHERE p.user_id = p_pruefer) THEN
    RETURN 'Diese Seite ist nur für Prüfende.';
  END IF;
  SELECT * INTO a FROM public.academy_exam_attempts WHERE id = p_attempt;
  IF a.id IS NULL OR a.abgegeben_at IS NULL THEN RETURN 'Diese Arbeitsprobe gibt es nicht oder sie ist nicht abgegeben.'; END IF;
  IF a.user_id = p_pruefer THEN RETURN 'Die eigene Prüfung prüft man nicht.'; END IF;
  -- Zielbild Abschnitt 7: nie der eigene Trainer.
  IF public.academy__trainerin_von(p_pruefer, a.user_id) THEN
    RETURN 'Du bist Trainerin dieser Person. Prüfen dürfen nur andere Headhunter.';
  END IF;
  RETURN NULL;
END;
$$;

-- Bescheid aus zwei abgegebenen Bögen. Bestanden nur, wenn beide alle fünf Stationen über der Schwelle sehen.
-- Hier entscheiden Menschen: die Funktion zählt nur ihre beiden Urteile zusammen. Die KI schreibt nur
-- Protokoll, nie das Urteil.
CREATE OR REPLACE FUNCTION public.academy__zl_bescheid(p_attempt UUID)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a public.academy_exam_attempts;
  v_stationen JSONB;
  v_namen TEXT[];
  v_alle BOOLEAN;
  v_id UUID;
BEGIN
  SELECT * INTO a FROM public.academy_exam_attempts WHERE id = p_attempt;
  IF EXISTS (SELECT 1 FROM public.academy_exam_decisions d WHERE d.attempt_id = p_attempt) THEN RETURN NULL; END IF;
  IF (SELECT count(*) FROM public.academy_exam_ratings r WHERE r.attempt_id = p_attempt AND r.abgegeben_at IS NOT NULL) < 2 THEN
    RETURN NULL;
  END IF;

  WITH r AS (
    SELECT x.*, public.academy__zl_kurzname(x.pruefer_id) AS name
    FROM public.academy_exam_ratings x
    WHERE x.attempt_id = p_attempt AND x.abgegeben_at IS NOT NULL
    ORDER BY x.abgegeben_at LIMIT 2
  )
  SELECT
    (SELECT jsonb_agg(jsonb_build_object(
       'nr', st.nr,
       'titel', st.titel,
       'ueber', (SELECT bool_and(coalesce(r.stationen -> st.nr::text ->> 'urteil', '') = 'ueber') FROM r),
       'urteile', (SELECT jsonb_agg(jsonb_build_object(
                     'pruefer', r.name,
                     'urteil', r.stationen -> st.nr::text ->> 'urteil',
                     'begruendung', r.stationen -> st.nr::text ->> 'begruendung') ORDER BY r.abgegeben_at) FROM r)
     ) ORDER BY st.nr) FROM public.academy__zl_stationen() st),
    (SELECT array_agg(r.name ORDER BY r.abgegeben_at) FROM r)
  INTO v_stationen, v_namen;

  SELECT bool_and((s ->> 'ueber')::boolean) INTO v_alle FROM jsonb_array_elements(v_stationen) s;

  INSERT INTO public.academy_exam_decisions (attempt_id, user_id, ergebnis, stationen, pruefer, neue_probe_ab)
  VALUES (p_attempt, a.user_id, CASE WHEN v_alle THEN 'bestanden' ELSE 'noch_nicht' END, v_stationen, v_namen,
          CASE WHEN v_alle THEN NULL ELSE (now() AT TIME ZONE 'Europe/Berlin')::date + 14 END)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Zeilenregeln und Rechte
-- ---------------------------------------------------------------------------
ALTER TABLE public.academy_exam_cases     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exam_attempts  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exam_receipts  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exam_slots     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exam_bookings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_pruefer        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exam_ratings   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_exam_decisions ENABLE ROW LEVEL SECURITY;

-- Fälle: direkt nur Admin; Lernende sehen ihren Fall über academy_arbeitsprobe(), Prüfende über academy_pruefen_fall().
CREATE POLICY "academy_exam_cases_admin" ON public.academy_exam_cases FOR ALL TO authenticated
  USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));

CREATE POLICY "academy_exam_attempts_select" ON public.academy_exam_attempts FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_exam_receipts_select" ON public.academy_exam_receipts FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_exam_slots_admin" ON public.academy_exam_slots FOR ALL TO authenticated
  USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
CREATE POLICY "academy_exam_bookings_select" ON public.academy_exam_bookings FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_pruefer_select" ON public.academy_pruefer FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_pruefer_admin" ON public.academy_pruefer FOR ALL TO authenticated
  USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
-- Bögen: jede prüfende Person sieht nur den eigenen (unabhängiges Urteil).
CREATE POLICY "academy_exam_ratings_select" ON public.academy_exam_ratings FOR SELECT TO authenticated USING (
  pruefer_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_exam_decisions_select" ON public.academy_exam_decisions FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR public.academy__zl_habe_bewertet(attempt_id) OR has_role((select auth.uid()), 'admin'::app_role)
);

-- Supabase gibt neuen Tabellen alle Rechte: erst alles weg, dann gezielt.
REVOKE ALL ON public.academy_exam_cases, public.academy_exam_attempts, public.academy_exam_receipts,
  public.academy_exam_slots, public.academy_exam_bookings, public.academy_pruefer,
  public.academy_exam_ratings, public.academy_exam_decisions FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.academy_exam_pruefnummer_seq FROM anon, authenticated;
GRANT ALL ON public.academy_exam_cases, public.academy_exam_attempts, public.academy_exam_receipts,
  public.academy_exam_slots, public.academy_exam_bookings, public.academy_pruefer,
  public.academy_exam_ratings, public.academy_exam_decisions TO service_role;
GRANT SELECT ON public.academy_exam_attempts, public.academy_exam_receipts, public.academy_exam_bookings,
  public.academy_pruefer, public.academy_exam_ratings, public.academy_exam_decisions TO authenticated;
-- Admin pflegt Fallbank, Termine und Prüfende (Regeln oben); Quittungen und Bescheide schreibt niemand direkt.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_exam_cases, public.academy_exam_slots, public.academy_pruefer TO authenticated;

-- ---------------------------------------------------------------------------
-- Öffentliche Funktionen: Person in Ausbildung
-- ---------------------------------------------------------------------------

-- Eintrittskarte und Stand der Prüfung in einem Aufruf (Seite /zulassung, Baustein „Weg zur Prüfung“).
CREATE OR REPLACE FUNCTION public.academy_eintrittskarte()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.academy_exam_attempts;
  v_hindernis TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO a FROM public.academy_exam_attempts x WHERE x.user_id = v_uid ORDER BY x.started_at DESC LIMIT 1;
  v_hindernis := public.academy__zl_start_hindernis(v_uid);
  RETURN public.academy__eintrittskarte(v_uid) || jsonb_build_object(
    'jetzt', now(),
    'ist_pruefer', EXISTS (SELECT 1 FROM public.academy_pruefer p WHERE p.user_id = v_uid),
    'start_moeglich', v_hindernis IS NULL,
    'start_hinweis', v_hindernis,
    'arbeitsprobe', CASE WHEN a.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', a.id,
      'fall', (SELECT c.titel FROM public.academy_exam_cases c WHERE c.id = a.case_id),
      'started_at', a.started_at,
      'due_at', a.due_at,
      'abgegeben_at', a.abgegeben_at,
      'pruefnummer', a.pruefnummer,
      'teile_fertig', 6 - coalesce(array_length(public.academy__zl_teile_offen(a.teile), 1), 0),
      'abgelaufen', a.abgegeben_at IS NULL AND a.due_at <= now()
    ) END,
    'quittung', (SELECT jsonb_build_object('pruefnummer', r.pruefnummer, 'eingegangen_at', r.eingegangen_at, 'ergebnis_bis', r.ergebnis_bis)
                 FROM public.academy_exam_receipts r WHERE r.attempt_id = a.id),
    'buchung', (SELECT jsonb_build_object('starts_at', s.starts_at, 'dauer_min', s.dauer_min, 'raum_url', s.raum_url)
                FROM public.academy_exam_bookings b JOIN public.academy_exam_slots s ON s.id = b.slot_id WHERE b.attempt_id = a.id),
    'bescheid', (SELECT jsonb_build_object('ergebnis', d.ergebnis, 'entschieden_at', d.entschieden_at, 'neue_probe_ab', d.neue_probe_ab)
                 FROM public.academy_exam_decisions d WHERE d.attempt_id = a.id)
  );
END;
$$;

-- Die jüngste Arbeitsprobe mit Fall, Teilen und Quittung (oder NULL).
CREATE OR REPLACE FUNCTION public.academy_arbeitsprobe()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT a.id INTO v_id FROM public.academy_exam_attempts a WHERE a.user_id = auth.uid() ORDER BY a.started_at DESC LIMIT 1;
  IF v_id IS NULL THEN RETURN NULL; END IF;
  RETURN public.academy__zl_probe_json(v_id);
END;
$$;

-- Start: nur mit vollständiger Eintrittskarte. Der Server setzt Startzeit und Frist und zieht einen Fall,
-- den die Person noch nicht hatte.
CREATE OR REPLACE FUNCTION public.academy_arbeitsprobe_starten()
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hindernis TEXT;
  v_case UUID;
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('academy_exam_start:' || v_uid::text, 0));
  v_hindernis := public.academy__zl_start_hindernis(v_uid);
  IF v_hindernis IS NOT NULL THEN RAISE EXCEPTION '%', v_hindernis; END IF;

  SELECT c.id INTO v_case FROM public.academy_exam_cases c
  WHERE c.aktiv
  ORDER BY EXISTS (SELECT 1 FROM public.academy_exam_attempts a WHERE a.user_id = v_uid AND a.case_id = c.id), random()
  LIMIT 1;
  IF v_case IS NULL THEN RAISE EXCEPTION 'Gerade ist kein Fall frei. Bitte melde dich bei uns.'; END IF;

  INSERT INTO public.academy_exam_attempts (user_id, case_id, started_at, due_at)
  VALUES (v_uid, v_case, now(), now() + interval '72 hours')
  RETURNING id INTO v_id;
  RETURN public.academy__zl_probe_json(v_id);
END;
$$;

-- Einen Teil speichern (automatisch beim Schreiben). Nach Fristende oder Abgabe abgelehnt.
--   p_inhalt: {"text": "…"} oder bei Teil 5 {"profile": {"A": {"urteil": "…", "beleg": "…"}, …}}
CREATE OR REPLACE FUNCTION public.academy_arbeitsprobe_speichern(p_teil INTEGER, p_inhalt JSONB, p_fertig BOOLEAN DEFAULT false)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.academy_exam_attempts;
  v_status TEXT;
  v_teil JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF p_teil IS NULL OR p_teil NOT BETWEEN 1 AND 6 THEN RAISE EXCEPTION 'Diesen Teil gibt es nicht.'; END IF;
  IF p_inhalt IS NULL OR jsonb_typeof(p_inhalt) <> 'object' THEN RAISE EXCEPTION 'Der Inhalt hat das falsche Format.'; END IF;
  IF pg_column_size(p_inhalt) > 60000 THEN RAISE EXCEPTION 'Dieser Teil ist zu lang zum Speichern.'; END IF;

  SELECT * INTO a FROM public.academy_exam_attempts x
  WHERE x.user_id = v_uid AND x.abgegeben_at IS NULL ORDER BY x.started_at DESC LIMIT 1 FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Es läuft keine Arbeitsprobe.'; END IF;
  IF now() > a.due_at THEN RAISE EXCEPTION 'Die Frist ist abgelaufen. Speichern geht nicht mehr.'; END IF;

  v_status := CASE WHEN public.academy__zl_leer(p_inhalt) THEN 'offen' WHEN p_fertig THEN 'fertig' ELSE 'entwurf' END;
  v_teil := jsonb_build_object('inhalt', p_inhalt, 'status', v_status, 'gespeichert_at', now());
  UPDATE public.academy_exam_attempts SET teile = teile || jsonb_build_object(p_teil::text, v_teil) WHERE id = a.id;
  RETURN jsonb_build_object('teil', p_teil, 'status', v_status, 'gespeichert_at', now());
END;
$$;

-- Pflichtfeld „Wofür hast du KI genutzt?“ speichern (wird mitgeprüft).
CREATE OR REPLACE FUNCTION public.academy_arbeitsprobe_ki(p_text TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.academy_exam_attempts;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF p_text IS NOT NULL AND char_length(p_text) > 4000 THEN RAISE EXCEPTION 'Der Text ist zu lang (höchstens 4.000 Zeichen).'; END IF;
  SELECT * INTO a FROM public.academy_exam_attempts x
  WHERE x.user_id = v_uid AND x.abgegeben_at IS NULL ORDER BY x.started_at DESC LIMIT 1 FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Es läuft keine Arbeitsprobe.'; END IF;
  IF now() > a.due_at THEN RAISE EXCEPTION 'Die Frist ist abgelaufen. Speichern geht nicht mehr.'; END IF;
  UPDATE public.academy_exam_attempts SET ki_nutzung = p_text WHERE id = a.id;
  RETURN jsonb_build_object('gespeichert_at', now());
END;
$$;

-- Abgeben: nur vor Fristende, alle sechs Teile fertig, KI-Angabe ausgefüllt. Erzeugt die Quittung.
-- Zusage „Ergebnis bis“: fünf Werktage nach Eingang (◆ erst nach Entscheidung).
CREATE OR REPLACE FUNCTION public.academy_arbeitsprobe_abgeben()
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.academy_exam_attempts;
  v_offen INTEGER[];
  v_nr TEXT;
  v_jetzt TIMESTAMPTZ := now();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO a FROM public.academy_exam_attempts x
  WHERE x.user_id = v_uid AND x.abgegeben_at IS NULL ORDER BY x.started_at DESC LIMIT 1 FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Es gibt keine offene Arbeitsprobe.'; END IF;
  IF v_jetzt > a.due_at THEN
    RAISE EXCEPTION 'Die Frist ist am % abgelaufen. Abgeben geht nicht mehr.',
      to_char(a.due_at AT TIME ZONE 'Europe/Berlin', 'DD.MM.YYYY "um" HH24:MI "Uhr"');
  END IF;
  v_offen := public.academy__zl_teile_offen(a.teile);
  IF array_length(v_offen, 1) > 0 THEN
    RAISE EXCEPTION 'Markiere erst alle sechs Teile als fertig. Offen: %.', array_to_string(v_offen, ', ');
  END IF;
  IF a.ki_nutzung IS NULL OR btrim(a.ki_nutzung) = '' THEN
    RAISE EXCEPTION 'Schreib bitte, wofür du KI genutzt hast. Das Feld ist Pflicht.';
  END IF;

  v_nr := 'A-' || lpad(nextval('public.academy_exam_pruefnummer_seq')::text, 4, '0');
  UPDATE public.academy_exam_attempts SET abgegeben_at = v_jetzt, pruefnummer = v_nr WHERE id = a.id;
  INSERT INTO public.academy_exam_receipts (attempt_id, user_id, pruefnummer, fall_titel, eingegangen_at, ergebnis_bis, inhalt_sha256)
  VALUES (a.id, v_uid, v_nr, (SELECT c.titel FROM public.academy_exam_cases c WHERE c.id = a.case_id), v_jetzt,
          public.academy__werktage_plus((v_jetzt AT TIME ZONE 'Europe/Berlin')::date, 5),
          encode(sha256(convert_to(a.teile::text || E'\n' || a.ki_nutzung, 'UTF8')), 'hex'));
  RETURN public.academy__zl_probe_json(a.id);
END;
$$;

-- Freie Termine für Teil B (nur nach Abgabe von Teil A) und der eigene Termin.
CREATE OR REPLACE FUNCTION public.academy_pruefungstermine()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.academy_exam_attempts;
  v_darf BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO a FROM public.academy_exam_attempts x
  WHERE x.user_id = v_uid AND x.abgegeben_at IS NOT NULL ORDER BY x.started_at DESC LIMIT 1;
  v_darf := a.id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.academy_exam_decisions d WHERE d.attempt_id = a.id)
    AND NOT EXISTS (SELECT 1 FROM public.academy_exam_bookings b WHERE b.attempt_id = a.id);
  RETURN jsonb_build_object(
    'darf_buchen', v_darf,
    'gebucht', (SELECT jsonb_build_object('starts_at', s.starts_at, 'dauer_min', s.dauer_min, 'raum_url', s.raum_url)
                FROM public.academy_exam_bookings b JOIN public.academy_exam_slots s ON s.id = b.slot_id WHERE b.attempt_id = a.id),
    'frei', CASE WHEN v_darf THEN (
      SELECT coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'starts_at', s.starts_at, 'dauer_min', s.dauer_min) ORDER BY s.starts_at), '[]'::jsonb)
      FROM public.academy_exam_slots s
      WHERE s.starts_at > now() + interval '12 hours' AND s.starts_at < now() + interval '60 days'
        AND NOT EXISTS (SELECT 1 FROM public.academy_exam_bookings b WHERE b.slot_id = s.id)
    ) ELSE '[]'::jsonb END
  );
END;
$$;

-- Termin für Teil B buchen.
CREATE OR REPLACE FUNCTION public.academy_pruefung_buchen(p_slot UUID)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  a public.academy_exam_attempts;
  s public.academy_exam_slots;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO a FROM public.academy_exam_attempts x
  WHERE x.user_id = v_uid AND x.abgegeben_at IS NOT NULL ORDER BY x.started_at DESC LIMIT 1;
  IF a.id IS NULL OR EXISTS (SELECT 1 FROM public.academy_exam_decisions d WHERE d.attempt_id = a.id) THEN
    RAISE EXCEPTION 'Buchen geht erst nach der Abgabe von Teil A.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.academy_exam_bookings b WHERE b.attempt_id = a.id) THEN
    RAISE EXCEPTION 'Du hast schon einen Termin.';
  END IF;
  SELECT * INTO s FROM public.academy_exam_slots x WHERE x.id = p_slot FOR UPDATE;
  IF s.id IS NULL OR s.starts_at <= now() + interval '12 hours'
     OR EXISTS (SELECT 1 FROM public.academy_exam_bookings b WHERE b.slot_id = s.id) THEN
    RAISE EXCEPTION 'Dieser Termin ist nicht mehr frei.';
  END IF;
  BEGIN
    INSERT INTO public.academy_exam_bookings (slot_id, attempt_id, user_id) VALUES (s.id, a.id, v_uid);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Dieser Termin ist gerade vergeben worden.';
  END;
  RETURN jsonb_build_object('starts_at', s.starts_at, 'dauer_min', s.dauer_min, 'raum_url', s.raum_url);
END;
$$;

-- ---------------------------------------------------------------------------
-- Öffentliche Funktionen: Prüfende
-- ---------------------------------------------------------------------------

-- Liste der Prüfungen, die ich prüfen darf (nicht die eigene, nicht als Trainerin der Person).
-- Eine Prüfung ohne Bescheid erscheint, solange höchstens eine andere Person einen Bogen angelegt hat.
CREATE OR REPLACE FUNCTION public.academy_pruefen_liste()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_pruefer p WHERE p.user_id = v_uid) THEN
    RAISE EXCEPTION 'Diese Seite ist nur für Prüfende.';
  END IF;
  RETURN (
    SELECT coalesce(jsonb_agg(z ORDER BY (z ->> 'termin') NULLS LAST, z ->> 'pruefnummer'), '[]'::jsonb)
    FROM (
      SELECT jsonb_build_object(
        'attempt_id', a.id,
        'pruefnummer', a.pruefnummer,
        'name', coalesce(nullif(p.display_name, ''), 'ohne Namen'),
        'fall', c.titel,
        'abgegeben_at', a.abgegeben_at,
        'termin', s.starts_at,
        'mein_bogen', CASE WHEN mr.id IS NULL THEN 'offen' WHEN mr.abgegeben_at IS NULL THEN 'entwurf' ELSE 'abgegeben' END,
        'boegen_abgegeben', (SELECT count(*) FROM public.academy_exam_ratings r WHERE r.attempt_id = a.id AND r.abgegeben_at IS NOT NULL),
        'entschieden', d.id IS NOT NULL
      ) AS z
      FROM public.academy_exam_attempts a
      JOIN public.academy_exam_cases c ON c.id = a.case_id
      LEFT JOIN public.academy_profiles p ON p.user_id = a.user_id
      LEFT JOIN public.academy_exam_bookings b ON b.attempt_id = a.id
      LEFT JOIN public.academy_exam_slots s ON s.id = b.slot_id
      LEFT JOIN public.academy_exam_ratings mr ON mr.attempt_id = a.id AND mr.pruefer_id = v_uid
      LEFT JOIN public.academy_exam_decisions d ON d.attempt_id = a.id
      WHERE a.abgegeben_at IS NOT NULL
        AND public.academy__zl_pruef_hindernis(v_uid, a.id) IS NULL
        AND (mr.id IS NOT NULL OR (d.id IS NULL AND
             (SELECT count(*) FROM public.academy_exam_ratings r WHERE r.attempt_id = a.id AND r.pruefer_id <> v_uid) < 2))
    ) x
  );
END;
$$;

-- Eine Prüfung zum Prüfen: Fall, Arbeitsprobe, KI-Angabe, Termin, eigener Bogen. Fremde Bögen nie.
CREATE OR REPLACE FUNCTION public.academy_pruefen_fall(p_attempt UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hindernis TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_hindernis := public.academy__zl_pruef_hindernis(v_uid, p_attempt);
  IF v_hindernis IS NOT NULL THEN RAISE EXCEPTION '%', v_hindernis; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'attempt_id', a.id,
      'pruefnummer', a.pruefnummer,
      'name', coalesce(nullif(p.display_name, ''), 'ohne Namen'),
      'fall', jsonb_build_object('titel', c.titel, 'kunde', c.kunde, 'briefing', c.briefing, 'profile', c.profile),
      'teile', a.teile,
      'ki_nutzung', coalesce(a.ki_nutzung, ''),
      'started_at', a.started_at,
      'abgegeben_at', a.abgegeben_at,
      'termin', (SELECT s.starts_at FROM public.academy_exam_bookings b JOIN public.academy_exam_slots s ON s.id = b.slot_id WHERE b.attempt_id = a.id),
      'mein_bogen', (SELECT jsonb_build_object('stationen', r.stationen, 'abgegeben_at', r.abgegeben_at, 'updated_at', r.updated_at)
                     FROM public.academy_exam_ratings r WHERE r.attempt_id = a.id AND r.pruefer_id = v_uid),
      'andere_boegen', (SELECT count(*) FROM public.academy_exam_ratings r WHERE r.attempt_id = a.id AND r.pruefer_id <> v_uid),
      'bescheid', (SELECT jsonb_build_object('ergebnis', d.ergebnis, 'entschieden_at', d.entschieden_at)
                   FROM public.academy_exam_decisions d WHERE d.attempt_id = a.id),
      'jetzt', now()
    )
    FROM public.academy_exam_attempts a
    JOIN public.academy_exam_cases c ON c.id = a.case_id
    LEFT JOIN public.academy_profiles p ON p.user_id = a.user_id
    WHERE a.id = p_attempt
  );
END;
$$;

-- Bogen speichern (Entwurf). Höchstens zwei Prüfende je Prüfung; nach Abgabe unveränderlich.
CREATE OR REPLACE FUNCTION public.academy_bogen_speichern(p_attempt UUID, p_stationen JSONB)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hindernis TEXT;
  v_sauber JSONB := '{}'::jsonb;
  v_eigen public.academy_exam_ratings;
  n INTEGER;
  v_u TEXT;
  v_b TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_hindernis := public.academy__zl_pruef_hindernis(v_uid, p_attempt);
  IF v_hindernis IS NOT NULL THEN RAISE EXCEPTION '%', v_hindernis; END IF;
  IF p_stationen IS NULL OR jsonb_typeof(p_stationen) <> 'object' THEN RAISE EXCEPTION 'Der Bogen hat das falsche Format.'; END IF;
  PERFORM 1 FROM public.academy_exam_attempts WHERE id = p_attempt FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.academy_exam_decisions d WHERE d.attempt_id = p_attempt) THEN
    RAISE EXCEPTION 'Der Bescheid steht schon fest.';
  END IF;

  FOR n IN 1..5 LOOP
    v_u := p_stationen -> n::text ->> 'urteil';
    v_b := p_stationen -> n::text ->> 'begruendung';
    IF v_u IS NOT NULL AND v_u NOT IN ('ueber', 'unter') THEN RAISE EXCEPTION 'Station %: dieses Urteil gibt es nicht.', n; END IF;
    IF v_b IS NOT NULL AND char_length(v_b) > 4000 THEN RAISE EXCEPTION 'Station %: die Begründung ist zu lang.', n; END IF;
    v_sauber := v_sauber || jsonb_build_object(n::text, jsonb_build_object('urteil', v_u, 'begruendung', coalesce(v_b, '')));
  END LOOP;

  SELECT * INTO v_eigen FROM public.academy_exam_ratings r WHERE r.attempt_id = p_attempt AND r.pruefer_id = v_uid FOR UPDATE;
  IF v_eigen.id IS NULL THEN
    IF (SELECT count(*) FROM public.academy_exam_ratings r WHERE r.attempt_id = p_attempt) >= 2 THEN
      RAISE EXCEPTION 'Für diese Prüfung gibt es schon zwei Prüfende.';
    END IF;
    INSERT INTO public.academy_exam_ratings (attempt_id, pruefer_id, stationen) VALUES (p_attempt, v_uid, v_sauber);
  ELSE
    IF v_eigen.abgegeben_at IS NOT NULL THEN RAISE EXCEPTION 'Dein Bogen ist abgegeben und lässt sich nicht mehr ändern.'; END IF;
    UPDATE public.academy_exam_ratings SET stationen = v_sauber WHERE id = v_eigen.id;
  END IF;
  RETURN jsonb_build_object('stationen', v_sauber, 'gespeichert_at', now());
END;
$$;

-- Bogen abgeben: alle fünf Stationen mit Urteil und Begründung, erst ab Beginn der Live-Prüfung.
-- Sind zwei Bögen abgegeben, entsteht der Bescheid in derselben Buchung.
CREATE OR REPLACE FUNCTION public.academy_bogen_abgeben(p_attempt UUID)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hindernis TEXT;
  v_eigen public.academy_exam_ratings;
  v_termin TIMESTAMPTZ;
  v_fehlt INTEGER[] := '{}';
  n INTEGER;
  v_bescheid UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_hindernis := public.academy__zl_pruef_hindernis(v_uid, p_attempt);
  IF v_hindernis IS NOT NULL THEN RAISE EXCEPTION '%', v_hindernis; END IF;
  PERFORM 1 FROM public.academy_exam_attempts WHERE id = p_attempt FOR UPDATE;

  SELECT s.starts_at INTO v_termin FROM public.academy_exam_bookings b JOIN public.academy_exam_slots s ON s.id = b.slot_id
  WHERE b.attempt_id = p_attempt;
  IF v_termin IS NULL THEN RAISE EXCEPTION 'Die Live-Prüfung ist noch nicht gebucht.'; END IF;
  IF v_termin > now() THEN RAISE EXCEPTION 'Abgeben geht erst ab Beginn der Live-Prüfung.'; END IF;

  SELECT * INTO v_eigen FROM public.academy_exam_ratings r WHERE r.attempt_id = p_attempt AND r.pruefer_id = v_uid FOR UPDATE;
  IF v_eigen.id IS NULL THEN RAISE EXCEPTION 'Speichere zuerst deinen Bogen.'; END IF;
  IF v_eigen.abgegeben_at IS NOT NULL THEN RAISE EXCEPTION 'Dein Bogen ist schon abgegeben.'; END IF;
  FOR n IN 1..5 LOOP
    IF coalesce(v_eigen.stationen -> n::text ->> 'urteil', '') NOT IN ('ueber', 'unter')
       OR btrim(coalesce(v_eigen.stationen -> n::text ->> 'begruendung', '')) = '' THEN
      v_fehlt := v_fehlt || n;
    END IF;
  END LOOP;
  IF array_length(v_fehlt, 1) > 0 THEN
    RAISE EXCEPTION 'Je Station brauchst du ein Urteil und eine Begründung. Es fehlt bei Station %.', array_to_string(v_fehlt, ', ');
  END IF;

  UPDATE public.academy_exam_ratings SET abgegeben_at = now() WHERE id = v_eigen.id;
  v_bescheid := public.academy__zl_bescheid(p_attempt);
  RETURN jsonb_build_object('abgegeben_at', now(), 'bescheid_erstellt', v_bescheid IS NOT NULL);
END;
$$;

-- ---------------------------------------------------------------------------
-- Rechte der Funktionen
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.academy__zl_unveraenderlich()               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_versuch_schuetzen()             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_bogen_schuetzen()               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_trainings()                     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_stationen()                     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_kurzname(UUID)                  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__werktage_plus(DATE, INTEGER)       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_leer(JSONB)                     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_teile_offen(JSONB)              FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__eintrittskarte(UUID)               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_start_hindernis(UUID)           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_probe_json(UUID)                FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_pruef_hindernis(UUID, UUID)     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_bescheid(UUID)                  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__zl_habe_bewertet(UUID)             FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy__zl_habe_bewertet(UUID)          TO authenticated;

REVOKE ALL ON FUNCTION public.academy_ist_pruefer()                               FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_eintrittskarte()                            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_arbeitsprobe()                              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_arbeitsprobe_starten()                      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_arbeitsprobe_speichern(INTEGER, JSONB, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_arbeitsprobe_ki(TEXT)                       FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_arbeitsprobe_abgeben()                      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_pruefungstermine()                          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_pruefung_buchen(UUID)                       FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_pruefen_liste()                             FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_pruefen_fall(UUID)                          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_bogen_speichern(UUID, JSONB)                FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_bogen_abgeben(UUID)                         FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_ist_pruefer()                            TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_eintrittskarte()                         TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_arbeitsprobe()                           TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_arbeitsprobe_starten()                   TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_arbeitsprobe_speichern(INTEGER, JSONB, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_arbeitsprobe_ki(TEXT)                    TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_arbeitsprobe_abgeben()                   TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_pruefungstermine()                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_pruefung_buchen(UUID)                    TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_pruefen_liste()                          TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_pruefen_fall(UUID)                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_bogen_speichern(UUID, JSONB)             TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_bogen_abgeben(UUID)                      TO authenticated;

-- ---------------------------------------------------------------------------
-- Fallbank (erfunden). Profile ohne Namen, ohne Alter, Geschlecht oder Herkunft.
-- Zielbild: mindestens dreimal so groß wie nötig, mit Varianten (◆ weitere Fälle folgen).
-- ---------------------------------------------------------------------------
INSERT INTO public.academy_exam_cases (schluessel, titel, kunde, briefing, profile) VALUES
(
  'controlling-lebensmittel',
  'Leitung Controlling, Familienunternehmen Lebensmittel',
  'Familienunternehmen der Lebensmittelindustrie (Backwaren), rund 1.200 Mitarbeitende, Raum Hannover',
  '[
    {"titel": "Aufgabe", "text": "Leitung des Controllings mit vier Personen. Berichte an Geschäftsführung und Beirat. Eine Deckungsbeitragsrechnung je Produktlinie einführen."},
    {"titel": "Berichtslinie", "text": "An den kaufmännischen Geschäftsführer, Gesellschafter in dritter Generation."},
    {"titel": "Muss", "text": "Studium mit Schwerpunkt Controlling oder Finanzen. Mindestens fünf Jahre Controlling in der Industrie. Führung von mindestens zwei Personen. Kostenrechnung in einem Produktionsbetrieb. Sehr gutes Deutsch."},
    {"titel": "Kann", "text": "SAP S/4HANA. Lebensmittel- oder Konsumgüterbranche. Aufbau von Kennzahlen-Dashboards."},
    {"titel": "Gehalt", "text": "95.000 bis 115.000 Euro fest, dazu 10 Prozent variabel und ein Dienstwagen."},
    {"titel": "Ort", "text": "Drei Tage pro Woche am Standort im Raum Hannover, zwei Tage mobil."},
    {"titel": "Warum wechseln", "text": "Viel Gestaltungsraum, kurze Wege zur Geschäftsführung, kein Konzern-Reporting. Nachfolge der Leitung Finanzen in etwa drei Jahren möglich."},
    {"titel": "Gesperrte Firmen", "text": "Die zwei größten Wettbewerber („Wettbewerber Nord“ und „Wettbewerber Süd“) und alle Firmen des Lebensmittelhandels, weil sie Kunden sind."},
    {"titel": "Zeitplan", "text": "Erste Vorstellungen in drei Wochen, Start spätestens in sechs Monaten."}
  ]'::jsonb,
  '[
    {"kennung": "A", "text": "Leitung Controlling im Werk eines Süßwaren-Konzerns. Sieben Jahre Controlling, führt drei Personen. Studium Betriebswirtschaft mit Schwerpunkt Controlling, SAP S/4HANA. Möchte näher an Entscheidungen. Wohnt 40 Kilometer entfernt."},
    {"kennung": "B", "text": "Senior Consultant in einer Unternehmensberatung. Sechs Jahre Projekte zur Kostenrechnung in Produktionsbetrieben, keine Führung. Studium Wirtschaftsingenieurwesen. Möchte weniger reisen."},
    {"kennung": "C", "text": "Kaufmännische Leitung eines Fleischverarbeiters mit 300 Mitarbeitenden. Zwölf Jahre Finanzen und Controlling, führt acht Personen. Studium Betriebswirtschaft. Erwartet 140.000 Euro fest."},
    {"kennung": "D", "text": "Controlling in einem mittelständischen Maschinenbauer. Fünf Jahre Werks-Controlling mit Kostenrechnung, führt seit einem Jahr zwei Personen. Studium Finanzen, Deutsch auf Niveau C1. Die Firma wird gerade verkauft."},
    {"kennung": "E", "text": "Teamleitung Finanzbuchhaltung in einem Handelskonzern für Lebensmittel. Acht Jahre Buchhaltung, führt fünf Personen. Geprüfte Bilanzbuchhaltung, kein Studium."}
  ]'::jsonb
),
(
  'instandhaltung-kunststoff',
  'Teamleitung Instandhaltung, Kunststoffverarbeiter',
  'Kunststoffverarbeiter (Spritzguss für Autozulieferer), rund 450 Mitarbeitende, Raum Bielefeld',
  '[
    {"titel": "Aufgabe", "text": "Führung von zwölf Fachleuten in der Instandhaltung im Dreischichtbetrieb. Vorbeugende Instandhaltung aufbauen und Ausfallzeiten senken."},
    {"titel": "Berichtslinie", "text": "An die Werkleitung."},
    {"titel": "Muss", "text": "Meister, Technikerin oder Techniker (Elektro oder Mechatronik) oder Studium. Mindestens drei Jahre Instandhaltung in der Serienfertigung. Führung von mindestens fünf Personen. Erfahrung mit Spritzguss oder ähnlichen Anlagen. Rufbereitschaft eine Woche im Monat."},
    {"titel": "Kann", "text": "SAP PM. Total Productive Maintenance. Englisch für Gespräche mit Lieferanten."},
    {"titel": "Gehalt", "text": "68.000 bis 80.000 Euro, dazu eine Zulage für die Rufbereitschaft."},
    {"titel": "Ort", "text": "Vor Ort im Werk, Arbeitszeit nah an der Frühschicht."},
    {"titel": "Warum wechseln", "text": "Neue Halle mit modernen Anlagen. Das Budget für Instandhaltung ist verdoppelt. Die Werkleitung kommt selbst aus der Technik."},
    {"titel": "Gesperrte Firmen", "text": "Der Mutterkonzern des größten Kunden und die zwei anderen Firmen im selben Industriepark (Absprache der Geschäftsführungen)."},
    {"titel": "Zeitplan", "text": "Start in drei Monaten gewünscht."}
  ]'::jsonb,
  '[
    {"kennung": "A", "text": "Meister Elektrotechnik, Schichtleitung Instandhaltung bei einem Verpackungshersteller mit Spritzguss. Sechs Jahre, führt sieben Personen, SAP PM. Sieht dort keine Entwicklung."},
    {"kennung": "B", "text": "Studium Maschinenbau, Projektingenieur bei einem Hersteller von Spritzgussmaschinen. Vier Jahre, keine Führung, viel auf Montage."},
    {"kennung": "C", "text": "Technik Mechatronik, Teamleitung Instandhaltung bei einem Autozulieferer (Metall, Pressen). Neun Jahre, führt zehn Personen. Lehnt Rufbereitschaft ab."},
    {"kennung": "D", "text": "Industriemechanik, Instandhaltung in einer Brauerei. Zwölf Jahre, vertritt den Meister, keine Weiterbildung zum Meister oder Techniker."},
    {"kennung": "E", "text": "Technik Elektrotechnik, Leitung Instandhaltung in einem Kunststoffwerk im selben Industriepark. Sieben Jahre, führt acht Personen."}
  ]'::jsonb
),
(
  'key-account-getraenke',
  'Key Account Management Handel, Getränkehersteller',
  'Mittelständischer Getränkehersteller (Säfte und Schorlen), rund 600 Mitarbeitende, Sitz im Raum Hamburg',
  '[
    {"titel": "Aufgabe", "text": "Betreuung von zwei nationalen Handelsketten. Jahresgespräche, Aktionsplanung, Umsatz von rund 40 Millionen Euro."},
    {"titel": "Berichtslinie", "text": "An die Vertriebsleitung Handel."},
    {"titel": "Muss", "text": "Mindestens fünf Jahre Key Account Management im Lebensmittelhandel auf Seite der Hersteller. Jahresgespräche mit mindestens einer nationalen Kette. Wohnort im Norden oder Umzug. Zwei Reisetage pro Woche."},
    {"titel": "Kann", "text": "Getränkebranche. Category Management. Sicher mit Zahlen in Excel oder Power BI."},
    {"titel": "Gehalt", "text": "85.000 bis 100.000 Euro fest, bis zu 20 Prozent variabel, Dienstwagen auch privat."},
    {"titel": "Ort", "text": "Homeoffice im Norden, einmal pro Woche im Büro in Hamburg."},
    {"titel": "Warum wechseln", "text": "Die Marke wächst zweistellig. Eigene Entscheidungen bei Aktionen, kurze Wege."},
    {"titel": "Gesperrte Firmen", "text": "Die zwei betreuten Handelsketten selbst und ein Wettbewerber, mit dem eine Kooperation läuft."},
    {"titel": "Zeitplan", "text": "Erste Gespräche in zwei Wochen."}
  ]'::jsonb,
  '[
    {"kennung": "A", "text": "Key Account Management bei einer Molkerei. Sieben Jahre, betreut eine nationale Kette mit Jahresgesprächen. Wohnt in Bremen."},
    {"kennung": "B", "text": "Category Management im Einkauf Getränke bei einer der beiden betreuten Handelsketten. Sechs Jahre."},
    {"kennung": "C", "text": "Key Account Management bei einem Süßwarenhersteller. Vier Jahre, betreut regionale Ketten. Wohnt in München und will nicht umziehen."},
    {"kennung": "D", "text": "Vertriebsleitung Gastronomie bei einer Brauerei. Zehn Jahre, keine Erfahrung mit dem Handel."},
    {"kennung": "E", "text": "National Account Management bei einem Hersteller von Tiefkühlkost. Neun Jahre, zwei nationale Ketten. Erwartet 125.000 Euro fest. Wohnt in Hamburg."}
  ]'::jsonb
);

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_bogen_abgeben(UUID);
-- DROP FUNCTION IF EXISTS public.academy_bogen_speichern(UUID, JSONB);
-- DROP FUNCTION IF EXISTS public.academy_pruefen_fall(UUID);
-- DROP FUNCTION IF EXISTS public.academy_pruefen_liste();
-- DROP FUNCTION IF EXISTS public.academy_pruefung_buchen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_pruefungstermine();
-- DROP FUNCTION IF EXISTS public.academy_arbeitsprobe_abgeben();
-- DROP FUNCTION IF EXISTS public.academy_arbeitsprobe_ki(TEXT);
-- DROP FUNCTION IF EXISTS public.academy_arbeitsprobe_speichern(INTEGER, JSONB, BOOLEAN);
-- DROP FUNCTION IF EXISTS public.academy_arbeitsprobe_starten();
-- DROP FUNCTION IF EXISTS public.academy_arbeitsprobe();
-- DROP FUNCTION IF EXISTS public.academy_eintrittskarte();
-- DROP TABLE IF EXISTS public.academy_exam_decisions, public.academy_exam_ratings, public.academy_exam_bookings,
--   public.academy_exam_slots, public.academy_exam_receipts, public.academy_exam_attempts, public.academy_exam_cases,
--   public.academy_pruefer CASCADE;
-- DROP SEQUENCE IF EXISTS public.academy_exam_pruefnummer_seq;
-- DROP FUNCTION IF EXISTS public.academy__zl_bescheid(UUID);
-- DROP FUNCTION IF EXISTS public.academy__zl_pruef_hindernis(UUID, UUID);
-- DROP FUNCTION IF EXISTS public.academy__zl_habe_bewertet(UUID);
-- DROP FUNCTION IF EXISTS public.academy_ist_pruefer();
-- DROP FUNCTION IF EXISTS public.academy__zl_probe_json(UUID);
-- DROP FUNCTION IF EXISTS public.academy__zl_start_hindernis(UUID);
-- DROP FUNCTION IF EXISTS public.academy__eintrittskarte(UUID);
-- DROP FUNCTION IF EXISTS public.academy__zl_teile_offen(JSONB);
-- DROP FUNCTION IF EXISTS public.academy__zl_leer(JSONB);
-- DROP FUNCTION IF EXISTS public.academy__werktage_plus(DATE, INTEGER);
-- DROP FUNCTION IF EXISTS public.academy__zl_kurzname(UUID);
-- DROP FUNCTION IF EXISTS public.academy__zl_stationen();
-- DROP FUNCTION IF EXISTS public.academy__zl_trainings();
-- DROP FUNCTION IF EXISTS public.academy__zl_bogen_schuetzen();
-- DROP FUNCTION IF EXISTS public.academy__zl_versuch_schuetzen();
-- DROP FUNCTION IF EXISTS public.academy__zl_unveraenderlich();
