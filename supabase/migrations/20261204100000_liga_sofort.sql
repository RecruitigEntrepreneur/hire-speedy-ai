-- Matchunt Liga: Punkte sofort statt erst nach der Nachtrechnung (04.12.2026, Luca).
--
-- Die Punkte werden aus Interviews, Angeboten und Besetzungen abgeleitet (liga_recompute). Das lief nur
-- nachts (Cron liga-daily, 03:50 UTC). Luca hatte am Tag besetzt und sah in der Liga weder das Angebot
-- noch die Einstellung. Jetzt ruft die App beim Öffnen der Liga liga_refresh(): Es rechnet die laufenden
-- Saisons neu, höchstens einmal pro Minute (Merker computed_at), nur für Headhunter und Admins.
-- Die Nachtrechnung und der Wochenlauf bleiben unverändert. Fehler beim Rechnen brechen das Lesen nicht ab.
--
-- Mehrfach ausführbar.

ALTER TABLE public.liga_seasons ADD COLUMN IF NOT EXISTS computed_at timestamptz;

COMMENT ON COLUMN public.liga_seasons.computed_at IS 'Letzte Neuberechnung über liga_refresh() (Sperre: höchstens einmal pro Minute).';

CREATE OR REPLACE FUNCTION public.liga_refresh()
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
  v_total integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid, 'recruiter') OR public.has_role(v_uid, 'admin')) THEN
    RETURN 0;
  END IF;
  -- Die Zeilensperre des UPDATE ordnet gleichzeitige Aufrufe: der zweite sieht den neuen Merker und rechnet nicht.
  FOR v_id IN
    UPDATE public.liga_seasons
       SET computed_at = now()
     WHERE closed_at IS NULL
       AND current_date BETWEEN starts_on AND ends_on + grace_days
       AND (computed_at IS NULL OR computed_at < now() - interval '1 minute')
    RETURNING id
  LOOP
    BEGIN
      v_total := v_total + public.liga_recompute(v_id);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'liga_refresh: Saison % nicht neu gerechnet: %', v_id, SQLERRM;
    END;
  END LOOP;
  RETURN v_total;
END;
$$;

COMMENT ON FUNCTION public.liga_refresh() IS 'Rechnet die laufenden Liga-Saisons neu (höchstens einmal pro Minute); die App ruft es vor dem Lesen der Liga auf.';

REVOKE ALL ON FUNCTION public.liga_refresh() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.liga_refresh() TO authenticated, service_role;
