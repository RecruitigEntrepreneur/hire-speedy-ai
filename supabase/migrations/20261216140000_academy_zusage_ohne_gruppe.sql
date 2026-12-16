-- ============================================================================
-- Akademie: Zusage auch ohne Gruppe (16.12.2026)
-- ----------------------------------------------------------------------------
-- Marko, 16.12.2026, im Live-Test: „wir wollen ihn einfach zulassen“. Bisher verlangte die Zusage eine Gruppe;
-- live gab es noch keine, also war „Zusagen“ gesperrt. Jetzt ist die Gruppe freiwillig: Ist eine angegeben,
-- muss sie wie bisher existieren und darf nicht beendet sein. Ohne Gruppe bleibt group_id leer; die Buchung
-- (academy_buchen, academy_buchen_mit_gutschein) kommt damit schon zurecht.
-- Sonst unverändert: nur Trainerin oder Admin, immer mit Begründung, ein Mensch entscheidet.
-- Keine neuen Tabellen, keine neuen Rechte (CREATE OR REPLACE behält die bestehenden GRANTs).
-- ============================================================================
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
  IF p_status = 'zugesagt' AND p_group IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.academy_groups g WHERE g.id = p_group AND g.status <> 'beendet') THEN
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

-- Zurücknehmen: die Fassung aus 20261210140200_academy_eignung.sql erneut ausführen.
