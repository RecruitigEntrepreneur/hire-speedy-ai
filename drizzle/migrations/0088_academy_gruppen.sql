-- ============================================================================
-- Akademie: Gruppen, Mitglieder und Rollen (Fundament für W7, W10, W13, W16, W21) · 10.12.2026
--
-- Eine Gruppe (Kohorte) hat Teilnehmende, eine Trainerin und später Mentoren. Jede Person
-- kann einen Lernpartner aus derselben Gruppe haben. Rangfolgen gibt es nicht.
-- Zurücknehmen: DROP der beiden Tabellen und der Funktionen unten (keine anderen Tabellen hängen
-- direkt daran, außer den Funktionen, die ausdrücklich darauf aufbauen).
-- ============================================================================

CREATE TABLE public.academy_groups (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  starts_on     DATE,
  ends_on       DATE,
  min_size      INTEGER NOT NULL DEFAULT 12,
  max_size      INTEGER NOT NULL DEFAULT 16,
  live_weekday  SMALLINT CHECK (live_weekday BETWEEN 1 AND 7),   -- 1 = Montag
  live_time     TIME,
  join_url      TEXT,
  status        TEXT NOT NULL DEFAULT 'geplant' CHECK (status IN ('geplant', 'laeuft', 'beendet')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_group_members (
  group_id         UUID NOT NULL REFERENCES public.academy_groups(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL,
  rolle            TEXT NOT NULL DEFAULT 'teilnehmer' CHECK (rolle IN ('teilnehmer', 'trainerin', 'mentor')),
  partner_user_id  UUID,
  joined_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX idx_academy_group_members_user ON public.academy_group_members(user_id);

CREATE TRIGGER trg_academy_groups_updated_at BEFORE UPDATE ON public.academy_groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Hilfsfunktionen (nur intern)
CREATE OR REPLACE FUNCTION public.academy__ist_trainerin(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT has_role(p_user, 'admin'::app_role)
      OR EXISTS (SELECT 1 FROM public.academy_group_members m WHERE m.user_id = p_user AND m.rolle = 'trainerin');
$$;

CREATE OR REPLACE FUNCTION public.academy__gruppe_von(p_user UUID)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.group_id FROM public.academy_group_members m
  JOIN public.academy_groups g ON g.id = m.group_id
  WHERE m.user_id = p_user
  ORDER BY (g.status = 'beendet'), g.starts_on DESC NULLS LAST, m.joined_at DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.academy__gleiche_gruppe(p_a UUID, p_b UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.academy_group_members a
    JOIN public.academy_group_members b ON b.group_id = a.group_id
    WHERE a.user_id = p_a AND b.user_id = p_b
  );
$$;

CREATE OR REPLACE FUNCTION public.academy__betreut(p_trainerin UUID, p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  -- Trainerin genau dieser Person (gemeinsame Gruppe, Rolle trainerin) oder Admin
  SELECT p_trainerin IS NOT NULL AND p_user IS NOT NULL AND p_trainerin <> p_user AND (
    has_role(p_trainerin, 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.academy_group_members t
      JOIN public.academy_group_members p ON p.group_id = t.group_id
      WHERE t.user_id = p_trainerin AND t.rolle = 'trainerin' AND p.user_id = p_user
    )
  );
$$;

ALTER TABLE public.academy_groups        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_group_members ENABLE ROW LEVEL SECURITY;

-- Regeln nutzen nur freigegebene Funktionen, die selbst auth.uid() lesen.
-- Die Helfer mit __ bleiben intern (sonst könnte jede Person fremde IDs abfragen).
CREATE OR REPLACE FUNCTION public.academy_ist_trainerin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.academy__ist_trainerin(auth.uid()); $$;

-- Für Regeln: Bin ich die Trainerin dieser Person? (je Gruppe, nicht global)
CREATE OR REPLACE FUNCTION public.academy_betreue_ich(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.academy__betreut(auth.uid(), p_user); $$;

CREATE OR REPLACE FUNCTION public.academy_in_meiner_gruppe(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.academy__gleiche_gruppe(auth.uid(), p_user); $$;

CREATE POLICY "academy_groups_select" ON public.academy_groups FOR SELECT TO authenticated USING (
  public.academy_ist_trainerin()
  OR EXISTS (SELECT 1 FROM public.academy_group_members m WHERE m.group_id = academy_groups.id AND m.user_id = (select auth.uid()))
);
CREATE POLICY "academy_groups_trainerin_all" ON public.academy_groups FOR ALL TO authenticated
  USING (public.academy_ist_trainerin())
  WITH CHECK (public.academy_ist_trainerin());

CREATE POLICY "academy_group_members_select" ON public.academy_group_members FOR SELECT TO authenticated USING (
  public.academy_ist_trainerin()
  OR public.academy_in_meiner_gruppe(user_id)
);
CREATE POLICY "academy_group_members_trainerin_all" ON public.academy_group_members FOR ALL TO authenticated
  USING (public.academy_ist_trainerin())
  WITH CHECK (public.academy_ist_trainerin());

GRANT ALL ON public.academy_groups, public.academy_group_members TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_groups, public.academy_group_members TO authenticated;

-- Meine Gruppe: Gruppe, Mitglieder (nur Anzeigename und Rolle), Lernpartner, eigene Rolle.
CREATE OR REPLACE FUNCTION public.academy_meine_gruppe()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_gid UUID;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  v_gid := public.academy__gruppe_von(v_uid);
  IF v_gid IS NULL THEN RETURN NULL; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'gruppe', to_jsonb(g) - 'created_at' - 'updated_at',
      'ich_rolle', (SELECT m.rolle FROM public.academy_group_members m WHERE m.group_id = g.id AND m.user_id = v_uid),
      'partner', (
        SELECT jsonb_build_object('user_id', p.user_id, 'name', coalesce(nullif(p.display_name, ''), 'Lernpartner'))
        FROM public.academy_group_members m
        JOIN public.academy_profiles p ON p.user_id = m.partner_user_id
        WHERE m.group_id = g.id AND m.user_id = v_uid
      ),
      'mitglieder', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'user_id', m.user_id,
          'name', coalesce(nullif(p.display_name, ''), 'Teilnehmer'),
          'rolle', m.rolle
        ) ORDER BY (m.rolle <> 'trainerin'), coalesce(nullif(p.display_name, ''), 'Teilnehmer')), '[]'::jsonb)
        FROM public.academy_group_members m
        LEFT JOIN public.academy_profiles p ON p.user_id = m.user_id
        WHERE m.group_id = g.id
      ),
      'zusagen', (SELECT count(*) FROM public.academy_group_members m WHERE m.group_id = g.id AND m.rolle = 'teilnehmer')
    )
    FROM public.academy_groups g WHERE g.id = v_gid
  );
END;
$$;

REVOKE ALL ON FUNCTION public.academy__ist_trainerin(UUID)          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__gruppe_von(UUID)             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__gleiche_gruppe(UUID, UUID)   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_meine_gruppe()                FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_ist_trainerin()               FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_meine_gruppe()             TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_ist_trainerin()            TO authenticated;
REVOKE ALL ON FUNCTION public.academy_in_meiner_gruppe(UUID)        FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_in_meiner_gruppe(UUID)     TO authenticated;
REVOKE ALL ON FUNCTION public.academy__betreut(UUID, UUID)          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_betreue_ich(UUID)             FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_betreue_ich(UUID)          TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_meine_gruppe(), public.academy_ist_trainerin(),
--   public.academy_in_meiner_gruppe(UUID), public.academy_betreue_ich(UUID), public.academy__betreut(UUID, UUID),
--   public.academy__gleiche_gruppe(UUID, UUID),
--   public.academy__gruppe_von(UUID), public.academy__ist_trainerin(UUID) CASCADE;
-- DROP TABLE IF EXISTS public.academy_group_members, public.academy_groups CASCADE;
