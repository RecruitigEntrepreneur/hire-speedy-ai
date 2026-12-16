-- ============================================================================
-- Akademie W13: Zusage und Platz · 10.12.2026
--
-- Nur Funktionen, keine eigenen Tabellen. Baut auf academy_applications (W12) und
-- academy_groups / academy_group_members (Gruppen-Fundament) auf.
--   academy_mein_platz()          eigene Bewerbung, Termin, zugesagte Gruppe, Zahl der Zusagen
--   academy_platz_annehmen()      setzt angenommen_at, trägt die Person als 'teilnehmer' ein
--   academy_platz_zurueckgeben()  entfernt die Mitgliedschaft (Kündigungsknopf), angenommen_at = NULL;
--                                 die Zusage bleibt, solange die Gruppe Plätze hat, kann man wieder annehmen
-- Die Zahl der Zusagen ist echt (Teilnehmende in academy_group_members) und läuft nicht ab.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.academy_mein_platz()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'bewerbung', jsonb_build_object(
        'id', a.id,
        'status', a.status,
        'begruendung', CASE WHEN a.status IN ('zugesagt', 'noch_nicht') THEN a.begruendung END,
        'entschieden_at', a.entschieden_at,
        'angenommen_at', a.angenommen_at
      ),
      'termin', (
        SELECT jsonb_build_object('starts_at', s.starts_at, 'dauer_min', s.dauer_min)
        FROM public.academy_interview_slots s
        WHERE s.id = a.slot_id AND s.gebucht_von = v_uid
      ),
      'gruppe', CASE WHEN a.status = 'zugesagt' THEN (
        SELECT jsonb_build_object(
          'id', g.id, 'name', g.name, 'starts_on', g.starts_on, 'live_weekday', g.live_weekday,
          'live_time', g.live_time, 'min_size', g.min_size, 'max_size', g.max_size, 'status', g.status
        )
        FROM public.academy_groups g WHERE g.id = a.group_id
      ) END,
      'zusagen', CASE WHEN a.status = 'zugesagt' AND a.group_id IS NOT NULL THEN (
        SELECT count(*) FROM public.academy_group_members m
        WHERE m.group_id = a.group_id AND m.rolle = 'teilnehmer'
      ) END,
      'mitglied', EXISTS (
        SELECT 1 FROM public.academy_group_members m
        WHERE m.group_id = a.group_id AND m.user_id = v_uid AND m.rolle = 'teilnehmer'
      )
    )
    FROM public.academy_applications a
    WHERE a.user_id = v_uid
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_platz_annehmen()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_app public.academy_applications%ROWTYPE;
  v_g   public.academy_groups%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;

  SELECT * INTO v_app FROM public.academy_applications WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_app.status <> 'zugesagt' OR v_app.group_id IS NULL THEN
    RAISE EXCEPTION 'Es gibt keinen Platz zum Annehmen.';
  END IF;

  SELECT * INTO v_g FROM public.academy_groups WHERE id = v_app.group_id FOR UPDATE;
  IF v_g.status = 'beendet' THEN RAISE EXCEPTION 'Diese Gruppe ist schon beendet. Wir melden uns mit einer neuen.'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.academy_group_members m WHERE m.group_id = v_g.id AND m.user_id = v_uid) THEN
    IF (SELECT count(*) FROM public.academy_group_members m WHERE m.group_id = v_g.id AND m.rolle = 'teilnehmer') >= v_g.max_size THEN
      RAISE EXCEPTION 'Die Gruppe ist gerade voll. Wir melden uns mit einem anderen Start.';
    END IF;
    INSERT INTO public.academy_group_members (group_id, user_id, rolle) VALUES (v_g.id, v_uid, 'teilnehmer');
  END IF;

  UPDATE public.academy_applications SET angenommen_at = coalesce(angenommen_at, now()) WHERE id = v_app.id;
  RETURN public.academy_mein_platz();
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_platz_zurueckgeben()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_app public.academy_applications%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;

  SELECT * INTO v_app FROM public.academy_applications WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_app.angenommen_at IS NULL OR v_app.group_id IS NULL THEN
    RAISE EXCEPTION 'Du hast keinen angenommenen Platz.';
  END IF;

  DELETE FROM public.academy_group_members
  WHERE group_id = v_app.group_id AND user_id = v_uid AND rolle = 'teilnehmer';
  -- Verweise anderer auf diese Person als Lernpartner lösen.
  UPDATE public.academy_group_members SET partner_user_id = NULL
  WHERE group_id = v_app.group_id AND partner_user_id = v_uid;

  UPDATE public.academy_applications SET angenommen_at = NULL WHERE id = v_app.id;
  RETURN public.academy_mein_platz();
END;
$$;

REVOKE ALL ON FUNCTION public.academy_mein_platz()          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_platz_annehmen()      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_platz_zurueckgeben()  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_mein_platz()         TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_platz_annehmen()     TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_platz_zurueckgeben() TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_platz_zurueckgeben();
-- DROP FUNCTION IF EXISTS public.academy_platz_annehmen();
-- DROP FUNCTION IF EXISTS public.academy_mein_platz();
