-- ============================================================================
-- Akademie W23 · Erinnerungen (10.12.2026)
--
-- Einstellungen je Person und eine Vorschau, wie die Nachricht heute aussähe.
-- Regeln: höchstens zwei Nachrichten am Tag (mehrere werden gebündelt), keine Nachricht über
-- verlorene Serien, kein „Du hast nachgelassen“, Abmelden mit einem Klick in jeder Mail.
--
-- VERSAND IST NICHT GEBAUT. Geplant: Edge Function „academy-erinnerungen“, stündlich per Cron.
-- Sie liest academy_notification_prefs, ruft je Person dieselbe Logik wie
-- academy_erinnerungen_heute() auf (als service_role mit Personen-ID), bündelt alles Fällige zu
-- höchstens zwei Mails am Tag und verschickt über den Mail-Dienst der Plattform
-- (supabase/functions/send-email, Resend) mit List-Unsubscribe-Kopf und Abmeldelink.
-- ============================================================================

CREATE TABLE public.academy_notification_prefs (
  user_id          UUID PRIMARY KEY DEFAULT auth.uid(),
  live_runde       BOOLEAN NOT NULL DEFAULT true,   -- eine Stunde vorher, mit Link
  abgabe_vortag    BOOLEAN NOT NULL DEFAULT true,   -- am Vortag, nur wenn die Abgabe noch offen ist
  wiederholen      BOOLEAN NOT NULL DEFAULT true,   -- um 19 Uhr, nur wenn etwas fällig ist
  wochenrueckblick BOOLEAN NOT NULL DEFAULT false,  -- sonntags: geschafft, offen, nächste Woche
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_academy_notification_prefs_updated_at BEFORE UPDATE ON public.academy_notification_prefs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.academy_notification_prefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_notification_prefs_own" ON public.academy_notification_prefs
  FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
GRANT ALL ON public.academy_notification_prefs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_notification_prefs TO authenticated;

-- Was heute für die Person anstünde (Zeiten in Europe/Berlin). Abgaben gibt es noch nicht
-- (kommen mit W5 Übungsmandat), die Liste bleibt leer.
CREATE OR REPLACE FUNCTION public.academy_erinnerungen_heute()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jetzt TIMESTAMP := now() AT TIME ZONE 'Europe/Berlin';
  v_heute DATE := (now() AT TIME ZONE 'Europe/Berlin')::date;
  v_tagesende TIMESTAMPTZ := ((now() AT TIME ZONE 'Europe/Berlin')::date + 1)::timestamp AT TIME ZONE 'Europe/Berlin';
  v_faellig INTEGER;
  v_gid UUID;
  g public.academy_groups;
  v_ab DATE;
  v_datum DATE;
  v_live JSONB := NULL;
  v_woche JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;

  SELECT count(*) INTO v_faellig FROM public.academy_review_items r
  WHERE r.user_id = v_uid AND r.step < 4 AND r.due_at < v_tagesende;

  v_gid := public.academy__gruppe_von(v_uid);
  IF v_gid IS NOT NULL THEN
    SELECT * INTO g FROM public.academy_groups WHERE id = v_gid;
    IF g.live_weekday IS NOT NULL AND g.live_time IS NOT NULL AND g.status <> 'beendet' THEN
      v_ab := greatest(v_heute, coalesce(g.starts_on, v_heute));
      v_datum := v_ab + ((g.live_weekday - extract(isodow FROM v_ab)::int + 7) % 7);
      IF v_datum + g.live_time < v_jetzt THEN v_datum := v_datum + 7; END IF;
      IF g.ends_on IS NULL OR v_datum <= g.ends_on THEN
        v_live := jsonb_build_object(
          'gruppe', g.name,
          'beginn', (v_datum + g.live_time) AT TIME ZONE 'Europe/Berlin',
          'heute', v_datum = v_heute,
          'join_url', g.join_url
        );
      END IF;
    END IF;
  END IF;

  -- Für den Wochenrückblick (sonntags): was in den letzten sieben Tagen geschafft wurde
  v_woche := jsonb_build_object(
    'themen_bestanden', (SELECT count(DISTINCT a.lesson_id) FROM public.academy_quiz_attempts a
                         WHERE a.user_id = v_uid AND a.kind = 'topic' AND a.passed IS TRUE
                           AND a.finished_at > now() - interval '7 days'),
    'wiederholt', (SELECT count(*) FROM public.academy_review_items r
                   WHERE r.user_id = v_uid AND r.last_answered_at > now() - interval '7 days')
  );

  RETURN jsonb_build_object(
    'heute', v_heute,
    'wochentag', extract(isodow FROM v_heute)::int,
    'wiederholen', jsonb_build_object('faellig', v_faellig),
    'live', v_live,
    'abgaben', '[]'::jsonb,
    'woche', v_woche
  );
END;
$$;

REVOKE ALL ON FUNCTION public.academy_erinnerungen_heute() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_erinnerungen_heute() TO authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_erinnerungen_heute();
-- DROP TABLE IF EXISTS public.academy_notification_prefs;
