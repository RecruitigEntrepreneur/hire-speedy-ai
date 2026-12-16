-- ============================================================================
-- Akademie W12: Eignungscheck mit Angaben, drei Aufgaben und Gespräch · 10.12.2026
--
-- Eine Bewerbung je Person. Sie schreibt Angaben und Aufgaben selbst (nur diese beiden Spalten,
-- nur solange die Bewerbung Entwurf oder eingereicht ist). Termin buchen, einreichen und entscheiden
-- laufen über Funktionen mit Prüfung von auth.uid(). Die Aufgaben werden nicht automatisch bewertet,
-- es gibt keine KI-Auswertung: entscheiden darf nur ein Mensch (Trainerin oder Admin).
--
-- Status:
--   entwurf            Person füllt aus, Entwurf speichert automatisch
--   eingereicht        alle drei Aufgaben und ein Termin sind da (academy_bewerbung_einreichen)
--   gespraech_gebucht  ◆ später: das Team hat den Termin bestätigt und den Teams-Link verschickt
--                      (setzt die Trainerin-Ansicht bzw. der E-Mail-Versand, gibt es noch nicht)
--   zugesagt           Platz in einer Gruppe, mit Begründung (academy_bewerbung_entscheiden)
--   noch_nicht         mit Begründung, neu bewerben ab entschieden_at + 3 Monate
--
-- Hinweis Rechte: academy__ist_trainerin ist für authenticated gesperrt. In den Regeln unten steht
-- deshalb die freigegebene Hülle academy_ist_trainerin() (SECURITY DEFINER, prüft auth.uid()).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Freie Termine für das 15-Minuten-Gespräch
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_interview_slots (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  starts_at   TIMESTAMPTZ NOT NULL,
  dauer_min   INTEGER NOT NULL DEFAULT 15 CHECK (dauer_min BETWEEN 5 AND 120),
  gebucht_von UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_interview_slots_start ON public.academy_interview_slots(starts_at);
-- Eine Person hält höchstens einen Termin.
CREATE UNIQUE INDEX uq_academy_interview_slots_person ON public.academy_interview_slots(gebucht_von) WHERE gebucht_von IS NOT NULL;

ALTER TABLE public.academy_interview_slots ENABLE ROW LEVEL SECURITY;
-- Angemeldete sehen freie künftige Termine und ihren eigenen, nie fremde Buchungen.
CREATE POLICY "academy_interview_slots_select" ON public.academy_interview_slots
  FOR SELECT TO authenticated USING (
    (gebucht_von IS NULL AND starts_at > now())
    OR gebucht_von = (select auth.uid())
    OR (select public.academy_ist_trainerin())
  );
CREATE POLICY "academy_interview_slots_trainerin_all" ON public.academy_interview_slots
  FOR ALL TO authenticated
  USING ((select public.academy_ist_trainerin()))
  WITH CHECK ((select public.academy_ist_trainerin()));

-- Supabase vergibt neuen Tabellen standardmäßig alle Rechte; hier ausdrücklich nur, was gebraucht wird.
REVOKE ALL ON public.academy_interview_slots FROM anon, authenticated;
GRANT ALL ON public.academy_interview_slots TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_interview_slots TO authenticated;

-- ----------------------------------------------------------------------------
-- 2) Bewerbungen
-- ----------------------------------------------------------------------------
CREATE TABLE public.academy_applications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL UNIQUE DEFAULT auth.uid(),
  status          TEXT NOT NULL DEFAULT 'entwurf'
                  CHECK (status IN ('entwurf', 'eingereicht', 'gespraech_gebucht', 'zugesagt', 'noch_nicht')),
  angaben         JSONB NOT NULL DEFAULT '{}'::jsonb,
  aufgaben        JSONB NOT NULL DEFAULT '{}'::jsonb,
  slot_id         UUID REFERENCES public.academy_interview_slots(id) ON DELETE SET NULL,
  group_id        UUID REFERENCES public.academy_groups(id) ON DELETE SET NULL,
  begruendung     TEXT,
  entschieden_von UUID,
  entschieden_at  TIMESTAMPTZ,
  angenommen_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT academy_applications_angaben CHECK (jsonb_typeof(angaben) = 'object' AND pg_column_size(angaben) <= 8000),
  CONSTRAINT academy_applications_aufgaben CHECK (jsonb_typeof(aufgaben) = 'object' AND pg_column_size(aufgaben) <= 24000),
  CONSTRAINT academy_applications_entscheidung CHECK (
    status NOT IN ('zugesagt', 'noch_nicht')
    OR (char_length(btrim(coalesce(begruendung, ''))) > 0 AND entschieden_at IS NOT NULL)
  )
);
CREATE INDEX idx_academy_applications_status ON public.academy_applications(status);
CREATE INDEX idx_academy_applications_group ON public.academy_applications(group_id) WHERE group_id IS NOT NULL;
CREATE TRIGGER trg_academy_applications_updated_at BEFORE UPDATE ON public.academy_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.academy_applications ENABLE ROW LEVEL SECURITY;
-- Lesen: die eigene (in jedem Status) und als Trainerin alle.
CREATE POLICY "academy_applications_select" ON public.academy_applications
  FOR SELECT TO authenticated USING (
    user_id = (select auth.uid()) OR (select public.academy_ist_trainerin())
  );
-- Anlegen und bearbeiten: nur die eigene, nur solange Entwurf oder eingereicht.
CREATE POLICY "academy_applications_insert_own" ON public.academy_applications
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND status = 'entwurf');
CREATE POLICY "academy_applications_update_own" ON public.academy_applications
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) AND status IN ('entwurf', 'eingereicht'))
  WITH CHECK (user_id = (select auth.uid()) AND status IN ('entwurf', 'eingereicht'));

REVOKE ALL ON public.academy_applications FROM anon, authenticated;
GRANT ALL ON public.academy_applications TO service_role;
GRANT SELECT ON public.academy_applications TO authenticated;
-- Direkt schreiben darf die Person nur Angaben und Aufgaben; Status, Termin, Gruppe und
-- Entscheidung ändern sich nur über die Funktionen unten.
GRANT INSERT (user_id, angaben, aufgaben) ON public.academy_applications TO authenticated;
GRANT UPDATE (angaben, aufgaben) ON public.academy_applications TO authenticated;

-- ----------------------------------------------------------------------------
-- 3) Termin buchen: prüft, ob er frei ist, setzt gebucht_von und schreibt ihn in die Bewerbung.
--    Ein früher gebuchter Termin derselben Person wird dabei frei.
--    ◆ später: Bestätigung per E-Mail mit Teams-Link (Versand gibt es noch nicht).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gespraech_buchen(p_slot UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_app  public.academy_applications%ROWTYPE;
  v_slot public.academy_interview_slots%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;

  SELECT * INTO v_app FROM public.academy_applications WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Füll zuerst deine Angaben aus.'; END IF;
  IF v_app.status NOT IN ('entwurf', 'eingereicht') THEN
    RAISE EXCEPTION 'Der Termin lässt sich hier nicht mehr ändern. Schreib uns bitte.';
  END IF;

  SELECT * INTO v_slot FROM public.academy_interview_slots WHERE id = p_slot FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Diesen Termin gibt es nicht mehr.'; END IF;
  IF v_slot.gebucht_von = v_uid THEN
    RETURN jsonb_build_object('slot_id', v_slot.id, 'starts_at', v_slot.starts_at, 'dauer_min', v_slot.dauer_min);
  END IF;
  IF v_slot.gebucht_von IS NOT NULL THEN
    RAISE EXCEPTION 'Dieser Termin ist gerade vergeben worden. Bitte wähle einen anderen.';
  END IF;
  IF v_slot.starts_at <= now() + interval '1 hour' THEN
    RAISE EXCEPTION 'Dieser Termin ist zu nah. Bitte wähle einen späteren.';
  END IF;

  UPDATE public.academy_interview_slots SET gebucht_von = NULL WHERE gebucht_von = v_uid;
  UPDATE public.academy_interview_slots SET gebucht_von = v_uid WHERE id = v_slot.id;
  UPDATE public.academy_applications SET slot_id = v_slot.id WHERE id = v_app.id;

  RETURN jsonb_build_object('slot_id', v_slot.id, 'starts_at', v_slot.starts_at, 'dauer_min', v_slot.dauer_min);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4) Einreichen: alle Angaben, alle drei Aufgaben und ein künftiger eigener Termin müssen da sein.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_bewerbung_einreichen()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid    UUID := auth.uid();
  v_app    public.academy_applications%ROWTYPE;
  a        JSONB;
  t        JSONB;
  v_firmen INTEGER;
  fehlt    TEXT[] := '{}';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;

  SELECT * INTO v_app FROM public.academy_applications WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Es gibt noch keine Bewerbung.'; END IF;
  IF v_app.status <> 'entwurf' THEN
    RETURN jsonb_build_object('status', v_app.status);
  END IF;

  a := v_app.angaben;
  t := v_app.aufgaben;

  IF coalesce(a->>'fachbereich', '') NOT IN ('Finance', 'IT', 'Sales', 'Engineering', 'HR', 'Operations', 'Legal', 'Healthcare', 'Executive') THEN
    fehlt := fehlt || 'Fachbereich'::text;
  END IF;
  IF char_length(btrim(coalesce(a->>'netzwerk', ''))) = 0 THEN fehlt := fehlt || 'wo du Leute kennst'::text; END IF;
  IF coalesce(a->>'stunden', '') NOT IN ('unter_8', '8_10', 'mehr_10') THEN fehlt := fehlt || 'Stunden pro Woche'::text; END IF;

  IF char_length(btrim(coalesce(t->>'ansprache', ''))) = 0 THEN fehlt := fehlt || 'Aufgabe 1'::text; END IF;
  SELECT count(*) INTO v_firmen
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(t->'firmen') = 'array' THEN t->'firmen' ELSE '[]'::jsonb END) f
  WHERE jsonb_typeof(f) = 'object'
    AND char_length(btrim(coalesce(f->>'firma', ''))) > 0
    AND char_length(btrim(coalesce(f->>'grund', ''))) > 0;
  IF v_firmen < 5 THEN fehlt := fehlt || 'Aufgabe 2'::text; END IF;
  IF coalesce(t->'telefonat_erledigt', 'false'::jsonb) <> 'true'::jsonb THEN fehlt := fehlt || 'Aufgabe 3'::text; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.academy_interview_slots s
    WHERE s.id = v_app.slot_id AND s.gebucht_von = v_uid AND s.starts_at > now()
  ) THEN
    fehlt := fehlt || 'ein Termin für das Gespräch'::text;
  END IF;

  IF cardinality(fehlt) > 0 THEN
    RAISE EXCEPTION 'Es fehlt noch: %.', array_to_string(fehlt, ', ');
  END IF;

  UPDATE public.academy_applications SET status = 'eingereicht' WHERE id = v_app.id;
  RETURN jsonb_build_object('status', 'eingereicht');
END;
$$;

-- ----------------------------------------------------------------------------
-- 5) Entscheiden (nur Trainerin oder Admin): zugesagt mit Gruppe oder noch_nicht, immer mit Begründung.
--    Die Oberfläche dafür baut die Trainerin-Ansicht (W10). Ein Mensch entscheidet, keine KI.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_bewerbung_entscheiden(p_id UUID, p_status TEXT, p_begruendung TEXT, p_group UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_app public.academy_applications%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF NOT public.academy__ist_trainerin(v_uid) THEN RAISE EXCEPTION 'Nur die Trainerin kann entscheiden.'; END IF;
  IF p_status NOT IN ('zugesagt', 'noch_nicht') THEN
    RAISE EXCEPTION 'Entscheidung ist „zugesagt“ oder „noch_nicht“.';
  END IF;
  IF char_length(btrim(coalesce(p_begruendung, ''))) < 10 THEN
    RAISE EXCEPTION 'Bitte begründe die Entscheidung in ein, zwei Sätzen.';
  END IF;
  IF p_status = 'zugesagt' AND (
    p_group IS NULL OR NOT EXISTS (SELECT 1 FROM public.academy_groups g WHERE g.id = p_group AND g.status <> 'beendet')
  ) THEN
    RAISE EXCEPTION 'Bitte wähle eine Gruppe, die noch nicht beendet ist.';
  END IF;

  SELECT * INTO v_app FROM public.academy_applications WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Diese Bewerbung gibt es nicht.'; END IF;
  IF v_app.user_id = v_uid THEN RAISE EXCEPTION 'Über die eigene Bewerbung entscheidet jemand anderes.'; END IF;
  IF v_app.status = 'entwurf' THEN RAISE EXCEPTION 'Die Bewerbung ist noch nicht eingereicht.'; END IF;
  IF v_app.angenommen_at IS NOT NULL THEN
    RAISE EXCEPTION 'Der Platz ist schon angenommen. Ändern geht erst, wenn er zurückgegeben ist.';
  END IF;

  UPDATE public.academy_applications
  SET status          = p_status,
      begruendung     = btrim(p_begruendung),
      group_id        = CASE WHEN p_status = 'zugesagt' THEN p_group END,
      entschieden_von = v_uid,
      entschieden_at  = now()
  WHERE id = v_app.id;

  RETURN jsonb_build_object('id', v_app.id, 'status', p_status);
END;
$$;

-- ----------------------------------------------------------------------------
-- Rechte
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.academy_gespraech_buchen(UUID)                          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_bewerbung_einreichen()                          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_bewerbung_entscheiden(UUID, TEXT, TEXT, UUID)   FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_gespraech_buchen(UUID)                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_bewerbung_einreichen()                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_bewerbung_entscheiden(UUID, TEXT, TEXT, UUID) TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_bewerbung_entscheiden(UUID, TEXT, TEXT, UUID);
-- DROP FUNCTION IF EXISTS public.academy_bewerbung_einreichen();
-- DROP FUNCTION IF EXISTS public.academy_gespraech_buchen(UUID);
-- DROP TABLE IF EXISTS public.academy_applications;
-- DROP TABLE IF EXISTS public.academy_interview_slots;
