-- ============================================================================
-- Akademie W7: Gruppe und Live-Runde · 10.12.2026
--
-- Der Raum einer Gruppe: Live-Runden mit Aufzeichnung und Nacharbeit, Kanäle (Ankündigungen, Fragen),
-- drei Reflexionen (Woche 1, 3, 6) mit der Reaktion „hilfreich“ und die Absprache der Lernpartner.
-- Baut auf 20261210130000_academy_gruppen.sql auf (Gruppen, Mitglieder, partner_user_id).
--
-- Lesen:     nur die eigene Gruppe (Row Level Security). Fremde Reflexionsantworten erst nach der
--            eigenen Antwort. Die Absprache lesen nur die beiden Lernpartner (und die Trainerin).
-- Schreiben: nur über die Funktionen unten. Ankündigungen schreibt nur die Trainerin der Gruppe.
-- Keine Rangfolge: Antworten stehen in der Reihenfolge, in der sie kamen, nie nach Reaktionen.
--
-- Später (im Code vermerkt): Termin per Microsoft-Graph-Schnittstelle als Teams-Besprechung anlegen,
-- Aufzeichnung in Supabase Storage (spätestens 72 Stunden nach der Runde), Ankündigungen auch per Mail.
-- ============================================================================

CREATE TABLE public.academy_group_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id        UUID NOT NULL REFERENCES public.academy_groups(id) ON DELETE CASCADE,
  nr              SMALLINT NOT NULL CHECK (nr BETWEEN 1 AND 99),
  titel           TEXT NOT NULL CHECK (char_length(titel) BETWEEN 1 AND 160),
  starts_at       TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ NOT NULL,
  ablauf          TEXT CHECK (char_length(ablauf) <= 400),
  join_url        TEXT CHECK (join_url ~ '^https://'),
  recording_url   TEXT CHECK (recording_url ~ '^https://'),
  recording_min   INTEGER CHECK (recording_min BETWEEN 1 AND 600),
  folien_url      TEXT CHECK (folien_url ~ '^https://'),
  nacharbeit      TEXT CHECK (char_length(nacharbeit) <= 600),
  nacharbeit_bis  DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, nr),
  CHECK (ends_at > starts_at)
);
CREATE INDEX idx_academy_group_events_group ON public.academy_group_events(group_id, starts_at);

CREATE TABLE public.academy_posts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID NOT NULL REFERENCES public.academy_groups(id) ON DELETE CASCADE,
  kanal       TEXT NOT NULL CHECK (kanal IN ('ankuendigung', 'frage')),
  parent_id   UUID REFERENCES public.academy_posts(id) ON DELETE CASCADE,
  autor_id    UUID NOT NULL,
  text        TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 4000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_posts_group ON public.academy_posts(group_id, created_at);
CREATE INDEX idx_academy_posts_parent ON public.academy_posts(parent_id);

CREATE TABLE public.academy_reflections (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID NOT NULL REFERENCES public.academy_groups(id) ON DELETE CASCADE,
  woche       SMALLINT NOT NULL CHECK (woche IN (1, 3, 6)),
  frage       TEXT NOT NULL CHECK (char_length(frage) BETWEEN 1 AND 300),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, woche)
);

CREATE TABLE public.academy_reflection_answers (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reflection_id  UUID NOT NULL REFERENCES public.academy_reflections(id) ON DELETE CASCADE,
  user_id        UUID NOT NULL,
  text           TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 2000),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (reflection_id, user_id)
);

-- Eine Reaktion pro Person und Antwort. Nur „hilfreich“; es wird nie danach sortiert.
CREATE TABLE public.academy_reactions (
  answer_id   UUID NOT NULL REFERENCES public.academy_reflection_answers(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL,
  art         TEXT NOT NULL DEFAULT 'hilfreich' CHECK (art = 'hilfreich'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (answer_id, user_id)
);

-- Absprache eines Lernpartner-Paars („Rollenspiel Do 19:00 · ihr tauscht Marktkarten bis Freitag“).
-- Das Paar steht geordnet (user_a < user_b), damit es genau eine Zeile gibt.
CREATE TABLE public.academy_partner_absprachen (
  group_id    UUID NOT NULL REFERENCES public.academy_groups(id) ON DELETE CASCADE,
  user_a      UUID NOT NULL,
  user_b      UUID NOT NULL,
  text        TEXT NOT NULL DEFAULT '' CHECK (char_length(text) <= 500),
  updated_by  UUID,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_a, user_b),
  CHECK (user_a < user_b)
);

CREATE TRIGGER trg_academy_group_events_updated_at BEFORE UPDATE ON public.academy_group_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ---------------------------------------------------------------------------
-- Interne Helfer (für authenticated gesperrt, nur in SECURITY-DEFINER-Funktionen)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy__gr_ist_trainerin_von(p_user UUID, p_group UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_user IS NOT NULL AND (
    has_role(p_user, 'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.academy_group_members m
               WHERE m.group_id = p_group AND m.user_id = p_user AND m.rolle = 'trainerin')
  );
$$;

CREATE OR REPLACE FUNCTION public.academy__gr_mitglied(p_user UUID, p_group UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.academy_group_members m WHERE m.group_id = p_group AND m.user_id = p_user);
$$;

-- Aktuelle Woche der Gruppe (Kalender in Berlin): NULL ohne Startdatum, 0 vor dem Start.
CREATE OR REPLACE FUNCTION public.academy__gr_woche(p_group UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN g.starts_on IS NULL THEN NULL
    WHEN (now() AT TIME ZONE 'Europe/Berlin')::date < g.starts_on THEN 0
    ELSE ((now() AT TIME ZONE 'Europe/Berlin')::date - g.starts_on) / 7 + 1
  END
  FROM public.academy_groups g WHERE g.id = p_group;
$$;

-- Standardfragen der drei Reflexionen. Die Trainerin kann sie je Gruppe ändern.
CREATE OR REPLACE FUNCTION public.academy__gr_reflexion_frage(p_woche INTEGER)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE p_woche
    WHEN 1 THEN 'Was willst du in sechs Wochen können, was du heute noch nicht kannst?'
    WHEN 3 THEN 'Was hat dich diese Woche überrascht?'
    WHEN 6 THEN 'Was nimmst du in dein erstes echtes Mandat mit?'
  END;
$$;

-- ---------------------------------------------------------------------------
-- Freigegebene Prüfungen für die Richtlinien (lesen nur auth.uid())
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gr_mitglied(p_group UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.academy__gr_mitglied(auth.uid(), p_group) OR public.academy__gr_ist_trainerin_von(auth.uid(), p_group);
$$;

CREATE OR REPLACE FUNCTION public.academy_gr_trainerin_von(p_group UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.academy__gr_ist_trainerin_von(auth.uid(), p_group); $$;

-- Darf ich diese Reflexionsantwort sehen? Eigene immer; fremde erst nach der eigenen Antwort
-- auf dieselbe Reflexion (und nur in der eigenen Gruppe); die Trainerin der Gruppe immer.
CREATE OR REPLACE FUNCTION public.academy_gr_antwort_sichtbar(p_answer UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.academy_reflection_answers a
    JOIN public.academy_reflections r ON r.id = a.reflection_id
    WHERE a.id = p_answer
      AND (
        a.user_id = auth.uid()
        OR public.academy__gr_ist_trainerin_von(auth.uid(), r.group_id)
        OR (public.academy__gr_mitglied(auth.uid(), r.group_id)
            AND EXISTS (SELECT 1 FROM public.academy_reflection_answers e
                        WHERE e.reflection_id = a.reflection_id AND e.user_id = auth.uid()))
      )
  );
$$;

ALTER TABLE public.academy_group_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_posts               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_reflections         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_reflection_answers  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_reactions           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_partner_absprachen  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_group_events_select" ON public.academy_group_events FOR SELECT TO authenticated
  USING (public.academy_gr_mitglied(group_id));
CREATE POLICY "academy_posts_select" ON public.academy_posts FOR SELECT TO authenticated
  USING (public.academy_gr_mitglied(group_id));
CREATE POLICY "academy_reflections_select" ON public.academy_reflections FOR SELECT TO authenticated
  USING (public.academy_gr_mitglied(group_id));
CREATE POLICY "academy_reflection_answers_select" ON public.academy_reflection_answers FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.academy_gr_antwort_sichtbar(id));
CREATE POLICY "academy_reactions_select" ON public.academy_reactions FOR SELECT TO authenticated
  USING (public.academy_gr_antwort_sichtbar(answer_id));
CREATE POLICY "academy_partner_absprachen_select" ON public.academy_partner_absprachen FOR SELECT TO authenticated
  USING ((select auth.uid()) IN (user_a, user_b) OR public.academy_gr_trainerin_von(group_id));

-- Supabase gibt neuen Tabellen alle Rechte: zurücknehmen, dann nur Lesen freigeben.
REVOKE ALL ON public.academy_group_events, public.academy_posts, public.academy_reflections,
  public.academy_reflection_answers, public.academy_reactions, public.academy_partner_absprachen FROM anon, authenticated;
GRANT SELECT ON public.academy_group_events, public.academy_posts, public.academy_reflections,
  public.academy_reflection_answers, public.academy_reactions, public.academy_partner_absprachen TO authenticated;
GRANT ALL ON public.academy_group_events, public.academy_posts, public.academy_reflections,
  public.academy_reflection_answers, public.academy_reactions, public.academy_partner_absprachen TO service_role;

-- ---------------------------------------------------------------------------
-- Der Raum der eigenen Gruppe in einem Aufruf
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gruppe_raum()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
  v_woche INTEGER;
  v_trainerin BOOLEAN;
  v_partner UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_gid := public.academy__gruppe_von(v_uid);
  IF v_gid IS NULL THEN RETURN NULL; END IF;
  v_woche := public.academy__gr_woche(v_gid);
  v_trainerin := public.academy__gr_ist_trainerin_von(v_uid, v_gid);
  SELECT m.partner_user_id INTO v_partner FROM public.academy_group_members m WHERE m.group_id = v_gid AND m.user_id = v_uid;

  RETURN jsonb_build_object(
    'gruppe_id', v_gid,
    'woche', v_woche,
    'trainerin', v_trainerin,
    'runden', coalesce((
      SELECT jsonb_agg(to_jsonb(e) - 'group_id' - 'created_at' - 'updated_at' ORDER BY e.starts_at, e.nr)
      FROM public.academy_group_events e WHERE e.group_id = v_gid
    ), '[]'::jsonb),
    'posts', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', p.id, 'kanal', p.kanal, 'parent_id', p.parent_id, 'autor_id', p.autor_id,
                                          'text', p.text, 'created_at', p.created_at) ORDER BY p.created_at)
      FROM (SELECT * FROM public.academy_posts WHERE group_id = v_gid ORDER BY created_at DESC LIMIT 400) p
    ), '[]'::jsonb),
    'reflexionen', (
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id,
        'woche', w.woche,
        'nr', w.nr,
        'frage', coalesce(r.frage, public.academy__gr_reflexion_frage(w.woche)),
        'faellig', coalesce(v_woche >= w.woche, false),
        'meine', (SELECT jsonb_build_object('id', a.id, 'text', a.text, 'updated_at', a.updated_at)
                  FROM public.academy_reflection_answers a WHERE a.reflection_id = r.id AND a.user_id = v_uid),
        -- Fremde Antworten erst nach der eigenen (die Trainerin sieht sie immer). Reihenfolge: wie sie kamen.
        'antworten', CASE WHEN r.id IS NOT NULL AND (v_trainerin OR EXISTS (
            SELECT 1 FROM public.academy_reflection_answers a WHERE a.reflection_id = r.id AND a.user_id = v_uid))
          THEN coalesce((
            SELECT jsonb_agg(jsonb_build_object(
              'id', a.id, 'user_id', a.user_id, 'text', a.text, 'created_at', a.created_at,
              'hilfreich', (SELECT count(*) FROM public.academy_reactions x WHERE x.answer_id = a.id),
              'ich_hilfreich', EXISTS (SELECT 1 FROM public.academy_reactions x WHERE x.answer_id = a.id AND x.user_id = v_uid)
            ) ORDER BY a.created_at)
            FROM public.academy_reflection_answers a WHERE a.reflection_id = r.id AND a.user_id <> v_uid
          ), '[]'::jsonb)
          ELSE NULL END
      ) ORDER BY w.woche)
      FROM (VALUES (1, 1), (3, 2), (6, 3)) AS w(woche, nr)
      LEFT JOIN public.academy_reflections r ON r.group_id = v_gid AND r.woche = w.woche
    ),
    'absprache', CASE WHEN v_partner IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object('text', a.text, 'updated_at', a.updated_at, 'updated_by', a.updated_by)
      FROM public.academy_partner_absprachen a
      WHERE a.group_id = v_gid AND a.user_a = least(v_uid, v_partner) AND a.user_b = greatest(v_uid, v_partner)
    ) END
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Kanäle: Ankündigungen (nur Trainerin) und Fragen (alle der Gruppe)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gruppe_posten(p_kanal TEXT, p_text TEXT, p_parent UUID DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
  v_kanal TEXT := p_kanal;
  v_parent public.academy_posts;
  v_text TEXT := btrim(coalesce(p_text, ''));
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_gid := public.academy__gruppe_von(v_uid);
  IF v_gid IS NULL THEN RAISE EXCEPTION 'Du bist in keiner Gruppe.'; END IF;
  IF v_text = '' THEN RAISE EXCEPTION 'Der Text ist leer.'; END IF;
  IF char_length(v_text) > 4000 THEN RAISE EXCEPTION 'Der Text ist zu lang (höchstens 4.000 Zeichen).'; END IF;

  IF p_parent IS NOT NULL THEN
    SELECT * INTO v_parent FROM public.academy_posts WHERE id = p_parent AND group_id = v_gid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Diesen Beitrag gibt es nicht.'; END IF;
    IF v_parent.kanal <> 'frage' THEN RAISE EXCEPTION 'Antworten gibt es nur im Kanal „Fragen“.'; END IF;
    v_kanal := 'frage';
    -- Antworten bleiben flach unter der Frage
    p_parent := coalesce(v_parent.parent_id, v_parent.id);
  ELSE
    IF v_kanal IS NULL OR v_kanal NOT IN ('ankuendigung', 'frage') THEN RAISE EXCEPTION 'Diesen Kanal gibt es nicht.'; END IF;
    IF v_kanal = 'ankuendigung' AND NOT public.academy__gr_ist_trainerin_von(v_uid, v_gid) THEN
      RAISE EXCEPTION 'Ankündigungen schreibt nur die Trainerin.';
    END IF;
  END IF;

  INSERT INTO public.academy_posts (group_id, kanal, parent_id, autor_id, text)
  VALUES (v_gid, v_kanal, p_parent, v_uid, v_text)
  RETURNING id INTO v_id;
  -- ◆ Ankündigungen gehen später zusätzlich per Mail an die Gruppe (Versand noch nicht gebaut).
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_gruppe_post_loeschen(p_post UUID)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_post public.academy_posts;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO v_post FROM public.academy_posts WHERE id = p_post;
  IF NOT FOUND THEN RAISE EXCEPTION 'Diesen Beitrag gibt es nicht.'; END IF;
  IF v_post.autor_id <> v_uid AND NOT public.academy__gr_ist_trainerin_von(v_uid, v_post.group_id) THEN
    RAISE EXCEPTION 'Löschen dürfen nur die Person, die ihn geschrieben hat, und die Trainerin.';
  END IF;
  DELETE FROM public.academy_posts WHERE id = p_post;
END;
$$;

-- ---------------------------------------------------------------------------
-- Reflexionen
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_reflexion_antworten(p_woche INTEGER, p_text TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
  v_woche INTEGER;
  v_rid UUID;
  v_id UUID;
  v_text TEXT := btrim(coalesce(p_text, ''));
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_gid := public.academy__gruppe_von(v_uid);
  IF v_gid IS NULL THEN RAISE EXCEPTION 'Du bist in keiner Gruppe.'; END IF;
  IF p_woche IS NULL OR p_woche NOT IN (1, 3, 6) THEN RAISE EXCEPTION 'Reflexionen gibt es in Woche 1, 3 und 6.'; END IF;
  v_woche := public.academy__gr_woche(v_gid);
  IF v_woche IS NULL OR v_woche < p_woche THEN RAISE EXCEPTION 'Diese Reflexion kommt erst in Woche %.', p_woche; END IF;
  IF v_text = '' THEN RAISE EXCEPTION 'Die Antwort ist leer.'; END IF;
  IF char_length(v_text) > 2000 THEN RAISE EXCEPTION 'Die Antwort ist zu lang (höchstens 2.000 Zeichen).'; END IF;

  INSERT INTO public.academy_reflections (group_id, woche, frage)
  VALUES (v_gid, p_woche, public.academy__gr_reflexion_frage(p_woche))
  ON CONFLICT (group_id, woche) DO NOTHING;
  SELECT id INTO v_rid FROM public.academy_reflections WHERE group_id = v_gid AND woche = p_woche;

  INSERT INTO public.academy_reflection_answers (reflection_id, user_id, text)
  VALUES (v_rid, v_uid, v_text)
  ON CONFLICT (reflection_id, user_id) DO UPDATE SET text = excluded.text, updated_at = now()
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- „hilfreich“ setzen oder zurücknehmen. Nur bei sichtbaren, fremden Antworten.
CREATE OR REPLACE FUNCTION public.academy_reflexion_hilfreich(p_answer UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_autor UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT a.user_id INTO v_autor FROM public.academy_reflection_answers a WHERE a.id = p_answer;
  IF v_autor IS NULL OR NOT public.academy_gr_antwort_sichtbar(p_answer) THEN RAISE EXCEPTION 'Diese Antwort gibt es nicht.'; END IF;
  IF v_autor = v_uid THEN RAISE EXCEPTION 'Die eigene Antwort markierst du nicht.'; END IF;
  DELETE FROM public.academy_reactions WHERE answer_id = p_answer AND user_id = v_uid;
  IF FOUND THEN RETURN false; END IF;
  INSERT INTO public.academy_reactions (answer_id, user_id) VALUES (p_answer, v_uid);
  RETURN true;
END;
$$;

-- ---------------------------------------------------------------------------
-- Absprache der Lernpartner (beide dürfen sie ändern)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_absprache_speichern(p_text TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
  v_partner UUID;
  v_text TEXT := btrim(coalesce(p_text, ''));
  v_neu public.academy_partner_absprachen;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_gid := public.academy__gruppe_von(v_uid);
  SELECT m.partner_user_id INTO v_partner FROM public.academy_group_members m WHERE m.group_id = v_gid AND m.user_id = v_uid;
  IF v_partner IS NULL OR NOT public.academy__gr_mitglied(v_partner, v_gid) THEN RAISE EXCEPTION 'Du hast noch keinen Lernpartner.'; END IF;
  IF char_length(v_text) > 500 THEN RAISE EXCEPTION 'Die Absprache ist zu lang (höchstens 500 Zeichen).'; END IF;

  INSERT INTO public.academy_partner_absprachen (group_id, user_a, user_b, text, updated_by, updated_at)
  VALUES (v_gid, least(v_uid, v_partner), greatest(v_uid, v_partner), v_text, v_uid, now())
  ON CONFLICT (group_id, user_a, user_b) DO UPDATE SET text = excluded.text, updated_by = excluded.updated_by, updated_at = now()
  RETURNING * INTO v_neu;
  RETURN jsonb_build_object('text', v_neu.text, 'updated_at', v_neu.updated_at, 'updated_by', v_neu.updated_by);
END;
$$;

-- ---------------------------------------------------------------------------
-- Bedienung der Trainerin
-- ---------------------------------------------------------------------------
-- Runde anlegen oder ändern. Datum und Uhrzeit gelten in Berlin.
-- ◆ Später: Termin per Microsoft-Graph-Schnittstelle als Teams-Besprechung anlegen und join_url von dort übernehmen.
-- ◆ Später: Aufzeichnung in Supabase Storage ablegen, spätestens 72 Stunden nach der Runde.
CREATE OR REPLACE FUNCTION public.academy_runde_speichern(
  p_group UUID, p_id UUID, p_nr INTEGER, p_titel TEXT, p_tag DATE, p_von TIME, p_bis TIME,
  p_ablauf TEXT DEFAULT NULL, p_join_url TEXT DEFAULT NULL, p_recording_url TEXT DEFAULT NULL,
  p_recording_min INTEGER DEFAULT NULL, p_folien_url TEXT DEFAULT NULL, p_nacharbeit TEXT DEFAULT NULL,
  p_nacharbeit_bis DATE DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_id UUID;
  v_titel TEXT := btrim(coalesce(p_titel, ''));
  v_join TEXT := nullif(btrim(coalesce(p_join_url, '')), '');
  v_rec TEXT := nullif(btrim(coalesce(p_recording_url, '')), '');
  v_folien TEXT := nullif(btrim(coalesce(p_folien_url, '')), '');
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__gr_ist_trainerin_von(v_uid, p_group) THEN RAISE EXCEPTION 'Runden legt nur die Trainerin der Gruppe an.'; END IF;
  IF p_nr IS NULL OR p_nr NOT BETWEEN 1 AND 99 THEN RAISE EXCEPTION 'Die Nummer der Runde fehlt.'; END IF;
  IF v_titel = '' OR char_length(v_titel) > 160 THEN RAISE EXCEPTION 'Das Thema der Runde fehlt oder ist zu lang.'; END IF;
  IF p_tag IS NULL OR p_von IS NULL OR p_bis IS NULL THEN RAISE EXCEPTION 'Datum, Beginn und Ende fehlen.'; END IF;
  IF p_bis <= p_von THEN RAISE EXCEPTION 'Das Ende liegt vor dem Beginn.'; END IF;
  IF (v_join IS NOT NULL AND v_join !~ '^https://') OR (v_rec IS NOT NULL AND v_rec !~ '^https://')
     OR (v_folien IS NOT NULL AND v_folien !~ '^https://') THEN
    RAISE EXCEPTION 'Links beginnen mit https://.';
  END IF;
  IF p_recording_min IS NOT NULL AND p_recording_min NOT BETWEEN 1 AND 600 THEN RAISE EXCEPTION 'Die Länge der Aufzeichnung stimmt nicht.'; END IF;
  IF char_length(coalesce(p_ablauf, '')) > 400 OR char_length(coalesce(p_nacharbeit, '')) > 600 THEN RAISE EXCEPTION 'Ein Text ist zu lang.'; END IF;

  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.academy_group_events (group_id, nr, titel, starts_at, ends_at, ablauf, join_url, recording_url,
                                               recording_min, folien_url, nacharbeit, nacharbeit_bis)
      VALUES (p_group, p_nr, v_titel, (p_tag + p_von) AT TIME ZONE 'Europe/Berlin', (p_tag + p_bis) AT TIME ZONE 'Europe/Berlin',
              nullif(btrim(coalesce(p_ablauf, '')), ''), v_join, v_rec, p_recording_min, v_folien,
              nullif(btrim(coalesce(p_nacharbeit, '')), ''), p_nacharbeit_bis)
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.academy_group_events SET
        nr = p_nr, titel = v_titel,
        starts_at = (p_tag + p_von) AT TIME ZONE 'Europe/Berlin', ends_at = (p_tag + p_bis) AT TIME ZONE 'Europe/Berlin',
        ablauf = nullif(btrim(coalesce(p_ablauf, '')), ''), join_url = v_join, recording_url = v_rec,
        recording_min = p_recording_min, folien_url = v_folien,
        nacharbeit = nullif(btrim(coalesce(p_nacharbeit, '')), ''), nacharbeit_bis = p_nacharbeit_bis
      WHERE id = p_id AND group_id = p_group
      RETURNING id INTO v_id;
      IF v_id IS NULL THEN RAISE EXCEPTION 'Diese Runde gibt es nicht.'; END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Live-Runde % gibt es in dieser Gruppe schon.', p_nr;
  END;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_runde_loeschen(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gid UUID;
BEGIN
  SELECT group_id INTO v_gid FROM public.academy_group_events WHERE id = p_id;
  IF v_gid IS NULL THEN RAISE EXCEPTION 'Diese Runde gibt es nicht.'; END IF;
  IF NOT public.academy__gr_ist_trainerin_von(auth.uid(), v_gid) THEN RAISE EXCEPTION 'Das darf nur die Trainerin der Gruppe.'; END IF;
  DELETE FROM public.academy_group_events WHERE id = p_id;
END;
$$;

-- Lernpartner zuordnen (beidseitig). Alte Paare der beiden werden gelöst. p_partner NULL: Paar lösen.
CREATE OR REPLACE FUNCTION public.academy_lernpartner_zuordnen(p_group UUID, p_user UUID, p_partner UUID)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.academy__gr_ist_trainerin_von(auth.uid(), p_group) THEN RAISE EXCEPTION 'Lernpartner teilt nur die Trainerin der Gruppe zu.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academy_group_members WHERE group_id = p_group AND user_id = p_user AND rolle = 'teilnehmer') THEN
    RAISE EXCEPTION 'Diese Person ist nicht in der Gruppe.';
  END IF;
  IF p_partner IS NOT NULL AND (p_partner = p_user OR NOT EXISTS (
      SELECT 1 FROM public.academy_group_members WHERE group_id = p_group AND user_id = p_partner AND rolle = 'teilnehmer')) THEN
    RAISE EXCEPTION 'Der Lernpartner muss aus derselben Gruppe sein.';
  END IF;

  UPDATE public.academy_group_members SET partner_user_id = NULL
   WHERE group_id = p_group
     AND (user_id IN (p_user, p_partner) OR partner_user_id IN (p_user, p_partner));
  IF p_partner IS NOT NULL THEN
    UPDATE public.academy_group_members SET partner_user_id = p_partner WHERE group_id = p_group AND user_id = p_user;
    UPDATE public.academy_group_members SET partner_user_id = p_user WHERE group_id = p_group AND user_id = p_partner;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_reflexion_frage_setzen(p_group UUID, p_woche INTEGER, p_frage TEXT)
RETURNS VOID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_frage TEXT := btrim(coalesce(p_frage, ''));
BEGIN
  IF NOT public.academy__gr_ist_trainerin_von(auth.uid(), p_group) THEN RAISE EXCEPTION 'Das darf nur die Trainerin der Gruppe.'; END IF;
  IF p_woche IS NULL OR p_woche NOT IN (1, 3, 6) THEN RAISE EXCEPTION 'Reflexionen gibt es in Woche 1, 3 und 6.'; END IF;
  IF v_frage = '' OR char_length(v_frage) > 300 THEN RAISE EXCEPTION 'Die Frage fehlt oder ist zu lang.'; END IF;
  INSERT INTO public.academy_reflections (group_id, woche, frage) VALUES (p_group, p_woche, v_frage)
  ON CONFLICT (group_id, woche) DO UPDATE SET frage = excluded.frage;
END;
$$;

-- ---------------------------------------------------------------------------
-- Rechte
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.academy__gr_ist_trainerin_von(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__gr_mitglied(UUID, UUID)          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__gr_woche(UUID)                   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__gr_reflexion_frage(INTEGER)      FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.academy_gr_mitglied(UUID)                 FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gr_trainerin_von(UUID)            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gr_antwort_sichtbar(UUID)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppe_raum()                     FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppe_posten(TEXT, TEXT, UUID)   FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gruppe_post_loeschen(UUID)        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_reflexion_antworten(INTEGER, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_reflexion_hilfreich(UUID)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_absprache_speichern(TEXT)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_runde_speichern(UUID, UUID, INTEGER, TEXT, DATE, TIME, TIME, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, DATE) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_runde_loeschen(UUID)              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_lernpartner_zuordnen(UUID, UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_reflexion_frage_setzen(UUID, INTEGER, TEXT) FROM PUBLIC, anon;

-- Die Richtlinien laufen mit den Rechten der angemeldeten Person: diese Prüfungen müssen ausführbar sein.
GRANT EXECUTE ON FUNCTION public.academy_gr_mitglied(UUID)              TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gr_trainerin_von(UUID)         TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gr_antwort_sichtbar(UUID)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppe_raum()                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppe_posten(TEXT, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gruppe_post_loeschen(UUID)     TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_reflexion_antworten(INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_reflexion_hilfreich(UUID)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_absprache_speichern(TEXT)      TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_runde_speichern(UUID, UUID, INTEGER, TEXT, DATE, TIME, TIME, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_runde_loeschen(UUID)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_lernpartner_zuordnen(UUID, UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_reflexion_frage_setzen(UUID, INTEGER, TEXT) TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_reflexion_frage_setzen(UUID, INTEGER, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_lernpartner_zuordnen(UUID, UUID, UUID);
-- DROP FUNCTION IF EXISTS public.academy_runde_loeschen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_runde_speichern(UUID, UUID, INTEGER, TEXT, DATE, TIME, TIME, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, DATE);
-- DROP FUNCTION IF EXISTS public.academy_absprache_speichern(TEXT);
-- DROP FUNCTION IF EXISTS public.academy_reflexion_hilfreich(UUID);
-- DROP FUNCTION IF EXISTS public.academy_reflexion_antworten(INTEGER, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_gruppe_post_loeschen(UUID);
-- DROP FUNCTION IF EXISTS public.academy_gruppe_posten(TEXT, TEXT, UUID);
-- DROP FUNCTION IF EXISTS public.academy_gruppe_raum();
-- DROP TABLE IF EXISTS public.academy_partner_absprachen, public.academy_reactions, public.academy_reflection_answers,
--   public.academy_reflections, public.academy_posts, public.academy_group_events CASCADE;
-- DROP FUNCTION IF EXISTS public.academy_gr_antwort_sichtbar(UUID), public.academy_gr_trainerin_von(UUID),
--   public.academy_gr_mitglied(UUID), public.academy__gr_reflexion_frage(INTEGER), public.academy__gr_woche(UUID),
--   public.academy__gr_mitglied(UUID, UUID), public.academy__gr_ist_trainerin_von(UUID, UUID);
