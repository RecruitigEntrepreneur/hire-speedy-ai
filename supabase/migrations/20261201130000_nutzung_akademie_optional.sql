-- Nutzung & Verhalten: Akademie-Tabellen optional (01.12.2026)
--
-- Live gibt es die Akademie-Tabellen noch nicht. Der Reiter „Headhunter“ und die Zeitleiste eines Headhunters
-- lasen academy_enrollments direkt und brachen deshalb mit 42P01 ab. Die Kurse kommen jetzt über eine kleine
-- Hilfsfunktion, die nur liest, wenn es die Tabelle gibt; sonst zählen sie 0. Sonst ändert sich nichts.

CREATE OR REPLACE FUNCTION public.nutzung_akademie_kurse(p_von timestamptz, p_nutzer uuid[])
RETURNS TABLE (user_id uuid, begonnen_at timestamptz, fertig_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  IF p_nutzer IS NULL OR to_regclass('public.academy_enrollments') IS NULL THEN RETURN; END IF;
  RETURN QUERY EXECUTE
    'SELECT ae.user_id, ae.started_at, ae.completed_at FROM public.academy_enrollments ae
      WHERE ae.user_id = ANY($1) AND (ae.started_at >= $2 OR ae.completed_at >= $2)'
    USING p_nutzer, p_von;
END $$;
REVOKE ALL ON FUNCTION public.nutzung_akademie_kurse(timestamptz, uuid[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_nutzung_headhunter(p_tage integer DEFAULT 30, p_mit_test boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_von timestamptz := now() - make_interval(days => greatest(coalesce(p_tage, 30), 1));
  v_heute date := public.nutzung_tag(now());
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;

  WITH hw AS (SELECT * FROM public.nutzung_headhunter_werte(p_mit_test)),
  offen AS (
    SELECT c.id, c.state, c.updated_at, c.email, c.profile,
           public.nutzung_hh_schritt(c, false) AS schritt
      FROM public.recruiter_onboarding_cases c
     WHERE c.claimed_by IS NULL AND c.state IN ('invited', 'draft') AND c.revoked_at IS NULL
       AND (p_mit_test OR NOT (public.nutzung_ist_testtext(c.profile ->> 'name') OR public.nutzung_ist_testtext(c.email)))
  ),
  akt AS (SELECT a.user_id AS uid, a.tag FROM public.nutzung_aktivitaet(now() - interval '200 days') a),
  kohorte AS (
    SELECT date_trunc('month', hw.freigeschaltet_at AT TIME ZONE 'Europe/Berlin')::date AS monat, hw.user_id,
           public.nutzung_tag(hw.freigeschaltet_at) AS ab
      FROM hw WHERE hw.freigeschaltet_at >= now() - interval '4 months'
  )
  SELECT jsonb_build_object(
    'haengen', coalesce((
      SELECT jsonb_agg(x ORDER BY x ->> 'seit') FROM (
        SELECT jsonb_build_object('user_id', hw.user_id, 'case_id', hw.case_id, 'name', hw.name,
                                  'schritt', hw.schritt, 'seit', hw.case_aktualisiert_at) AS x
          FROM hw
         WHERE hw.schritt IN ('angaben', 'firma', 'unterschrift', 'fragen', 'absenden', 'vertrag')
           AND hw.case_aktualisiert_at < now() - interval '24 hours'
        UNION ALL
        SELECT jsonb_build_object('user_id', NULL, 'case_id', o.id,
                                  'name', coalesce(nullif(o.profile ->> 'name', ''), o.email),
                                  'schritt', o.schritt, 'seit', o.updated_at)
          FROM offen o WHERE o.updated_at < now() - interval '24 hours'
      ) y), '[]'::jsonb),
    'wartet_freigabe', coalesce((
      SELECT jsonb_agg(jsonb_build_object('user_id', hw.user_id, 'case_id', hw.case_id, 'name', hw.name,
                                          'seit', coalesce(hw.eingereicht_at, hw.case_aktualisiert_at))
                       ORDER BY coalesce(hw.eingereicht_at, hw.case_aktualisiert_at))
        FROM hw WHERE hw.schritt = 'pruefung'), '[]'::jsonb),
    'wartezeit_freigabe_median_std', (
      SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM c.reviewed_at - au.t)))::numeric / 3600, 1)
        FROM public.recruiter_onboarding_cases c
        JOIN LATERAL (SELECT min(a.occurred_at) AS t FROM public.recruiter_onboarding_audit a
                       WHERE a.case_id = c.id AND a.event = 'case.review') au ON true
       WHERE c.reviewed_at >= now() - interval '90 days' AND au.t IS NOT NULL AND c.reviewed_at >= au.t),
    -- Je Woche zählen nur die, deren Woche schon vorbei ist; ist sie für niemanden vorbei: null.
    'kohorten', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'monat', k.monat, 'anzahl', k.n,
               'woche1', CASE WHEN k.w1_reif > 0 THEN k.w1 END, 'woche1_von', k.w1_reif,
               'woche4', CASE WHEN k.w4_reif > 0 THEN k.w4 END, 'woche4_von', k.w4_reif,
               'woche12', CASE WHEN k.w12_reif > 0 THEN k.w12 END, 'woche12_von', k.w12_reif) ORDER BY k.monat)
        FROM (
          SELECT ko.monat, count(*) AS n,
                 count(*) FILTER (WHERE ko.ab + 6 < v_heute) AS w1_reif,
                 count(*) FILTER (WHERE ko.ab + 6 < v_heute
                                    AND EXISTS (SELECT 1 FROM akt a WHERE a.uid = ko.user_id AND a.tag BETWEEN ko.ab AND ko.ab + 6)) AS w1,
                 count(*) FILTER (WHERE ko.ab + 27 < v_heute) AS w4_reif,
                 count(*) FILTER (WHERE ko.ab + 27 < v_heute
                                    AND EXISTS (SELECT 1 FROM akt a WHERE a.uid = ko.user_id AND a.tag BETWEEN ko.ab + 21 AND ko.ab + 27)) AS w4,
                 count(*) FILTER (WHERE ko.ab + 83 < v_heute) AS w12_reif,
                 count(*) FILTER (WHERE ko.ab + 83 < v_heute
                                    AND EXISTS (SELECT 1 FROM akt a WHERE a.uid = ko.user_id AND a.tag BETWEEN ko.ab + 77 AND ko.ab + 83)) AS w12
            FROM kohorte ko GROUP BY ko.monat
        ) k), '[]'::jsonb),
    'ruhend', coalesce((
      SELECT jsonb_agg(jsonb_build_object('user_id', hw.user_id, 'name', hw.name, 'zuletzt', hw.zuletzt_tag)
                       ORDER BY hw.zuletzt_tag NULLS FIRST)
        FROM hw WHERE hw.freigeschaltet_at IS NOT NULL AND hw.einreichungen > 0
                  AND (hw.zuletzt_tag IS NULL OR hw.zuletzt_tag <= v_heute - 30)), '[]'::jsonb),
    'werkzeuge', jsonb_build_object(
      'live_gestartet', (SELECT count(*) FROM public.candidate_interview_notes n JOIN hw ON hw.user_id = n.recruiter_id WHERE n.created_at >= v_von),
      'live_beendet', (SELECT count(*) FROM public.candidate_interview_notes n JOIN hw ON hw.user_id = n.recruiter_id
                         WHERE n.status = 'completed' AND n.updated_at >= v_von),
      'lebenslauf_hochgeladen', (SELECT count(*) FROM public.candidate_documents cd JOIN hw ON hw.user_id = cd.uploaded_by
                                   WHERE cd.document_type = 'cv' AND cd.created_at >= v_von),
      'termine_gebucht', (SELECT count(*) FROM public.recruiter_bookings b JOIN hw ON hw.user_id = b.recruiter_id
                            WHERE b.created_at >= v_von AND b.status IS DISTINCT FROM 'cancelled'),
      'aufgaben_erledigt', (SELECT count(*) FROM public.recruiter_tasks t JOIN hw ON hw.user_id = t.recruiter_id WHERE t.completed_at >= v_von),
      'kurse_begonnen', (SELECT count(*) FROM public.nutzung_akademie_kurse(v_von, (SELECT array_agg(hw.user_id) FROM hw)) k
                          WHERE k.begonnen_at >= v_von),
      'kurse_fertig', (SELECT count(*) FROM public.nutzung_akademie_kurse(v_von, (SELECT array_agg(hw.user_id) FROM hw)) k
                        WHERE k.fertig_at >= v_von)
    )
  ) INTO v;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_nutzung_zeitleiste(p_art text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_kopf jsonb;
  v_ereignisse jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;

  IF p_art = 'headhunter' THEN
    SELECT to_jsonb(h) INTO v_kopf FROM public.nutzung_headhunter_werte(true) h WHERE h.user_id = p_id;
    WITH e AS (
      SELECT c.created_at AS zeit, 'Onboarding begonnen' ||
             CASE c.entry_source WHEN 'invitation' THEN ' (Einladung)' WHEN 'website' THEN ' (Website)' ELSE '' END AS text
        FROM public.recruiter_onboarding_cases c WHERE c.claimed_by = p_id
      UNION ALL
      SELECT min(a.occurred_at), 'Onboarding abgeschickt'
        FROM public.recruiter_onboarding_audit a JOIN public.recruiter_onboarding_cases c ON c.id = a.case_id
       WHERE c.claimed_by = p_id AND a.event = 'case.review' GROUP BY c.id
      UNION ALL
      SELECT c.reviewed_at, 'Von Matchunt geprüft'
        FROM public.recruiter_onboarding_cases c WHERE c.claimed_by = p_id AND c.reviewed_at IS NOT NULL
      UNION ALL
      SELECT e2.recruiter_signed_at, 'Vertrag unterschrieben'
        FROM public.recruiter_contract_envelopes e2 JOIN public.recruiter_onboarding_cases c ON c.id = e2.case_id
       WHERE c.claimed_by = p_id AND e2.recruiter_signed_at IS NOT NULL
      UNION ALL
      SELECT a.created_at, 'Freigeschaltet'
        FROM public.activity_logs a WHERE a.action = 'verified' AND a.entity_type = 'user' AND a.entity_id = p_id
      UNION ALL
      SELECT coalesce(r.company_revealed_at, r.activated_at), 'Sucht für „' || coalesce(j.title, 'Stelle') || '“'
        FROM public.recruiter_job_activations r LEFT JOIN public.jobs j ON j.id = r.job_id
       WHERE r.recruiter_id = p_id AND coalesce(r.company_revealed_at, r.activated_at) IS NOT NULL
      UNION ALL
      SELECT min(c.created_at), count(*) || CASE WHEN count(*) = 1 THEN ' Kandidat angelegt' ELSE ' Kandidaten angelegt' END
        FROM public.candidates c WHERE c.recruiter_id = p_id GROUP BY public.nutzung_tag(c.created_at)
      UNION ALL
      SELECT s.submitted_at, 'Eingereicht zu „' || coalesce(j.title, 'Stelle') || '“'
        FROM public.submissions s LEFT JOIN public.jobs j ON j.id = s.job_id
       WHERE s.recruiter_id = p_id AND s.submitted_at IS NOT NULL
      UNION ALL
      SELECT i.created_at, 'Interview angefragt zu „' || coalesce(j.title, 'Stelle') || '“'
        FROM public.interviews i JOIN public.submissions s ON s.id = i.submission_id LEFT JOIN public.jobs j ON j.id = s.job_id
       WHERE s.recruiter_id = p_id
      UNION ALL
      SELECT pl.created_at, 'Einstellung zu „' || coalesce(j.title, 'Stelle') || '“'
        FROM public.placements pl JOIN public.submissions s ON s.id = pl.submission_id LEFT JOIN public.jobs j ON j.id = s.job_id
       WHERE s.recruiter_id = p_id
      UNION ALL
      SELECT b.created_at, 'Termin über die Terminseite gebucht'
        FROM public.recruiter_bookings b WHERE b.recruiter_id = p_id AND b.status IS DISTINCT FROM 'cancelled'
      UNION ALL
      SELECT k.fertig_at, 'Akademie-Kurs abgeschlossen'
        FROM public.nutzung_akademie_kurse('-infinity'::timestamptz, ARRAY[p_id]) k WHERE k.fertig_at IS NOT NULL
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object('zeit', e.zeit, 'text', e.text) ORDER BY e.zeit DESC), '[]'::jsonb)
      INTO v_ereignisse
      FROM (SELECT * FROM e WHERE e.zeit IS NOT NULL ORDER BY e.zeit DESC LIMIT 200) e;
  ELSE
    -- Aus der Kunden-Akte kommt die Benutzer-ID, aus der Liste die Firmen-ID: beides führt zum Kunden.
    p_id := public.nutzung_kunde_von(p_id);
    SELECT to_jsonb(k) || jsonb_build_object(
             'konto_id', coalesce((SELECT o.owner_id FROM public.organizations o WHERE o.id = p_id), p_id),
             'quelle', (SELECT public.nutzung_aufnahme_quelle(d) FROM public.intake_drafts d
                         WHERE d.organization_id = p_id OR d.matched_organization_id = p_id OR d.client_user_id = p_id
                         ORDER BY d.created_at LIMIT 1),
             'sprache', (SELECT d.language FROM public.intake_drafts d
                          WHERE d.organization_id = p_id OR d.matched_organization_id = p_id OR d.client_user_id = p_id
                          ORDER BY d.created_at LIMIT 1))
      INTO v_kopf FROM public.nutzung_kunden_werte(true) k WHERE k.kunde_id = p_id;
    WITH pers AS (SELECT x AS uid FROM public.nutzung_kunde_personen(p_id) x),
    dr AS (
      SELECT d.* FROM public.intake_drafts d
       WHERE d.organization_id = p_id OR d.matched_organization_id = p_id
          OR d.client_user_id IN (SELECT uid FROM pers)
    ),
    jb AS (SELECT j.* FROM public.jobs j WHERE coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) = p_id),
    sb AS (SELECT s.*, jb.title FROM public.submissions s JOIN jb ON jb.id = s.job_id),
    e AS (
      SELECT dr.created_at AS zeit, 'Aufnahme begonnen' ||
             coalesce(' über Link „' || (SELECT l.label FROM public.intake_links l WHERE l.id = dr.link_id) || '“', '') AS text
        FROM dr
      UNION ALL
      SELECT dr.submitted_at, 'Aufnahme abgeschickt nach ' ||
             greatest(1, ceil(extract(epoch FROM dr.submitted_at - dr.created_at) / 86400))::int ||
             CASE WHEN ceil(extract(epoch FROM dr.submitted_at - dr.created_at) / 86400) <= 1 THEN ' Tag' ELSE ' Tagen' END
        FROM dr WHERE dr.submitted_at IS NOT NULL
      UNION ALL
      SELECT dr.last_activity_at, 'Aufnahme stehen geblieben bei „' || public.nutzung_aufnahme_schritt(dr) || '“'
        FROM dr WHERE dr.submitted_at IS NULL AND dr.last_activity_at < now() - interval '24 hours'
      UNION ALL
      SELECT dr.accepted_at, 'Aufnahme von Matchunt angenommen' FROM dr WHERE dr.accepted_at IS NOT NULL
      UNION ALL
      SELECT f.customer_signed_at, 'Vertrag unterschrieben'
        FROM public.client_framework_agreements f
       WHERE (f.organization_id = p_id OR f.client_user_id IN (SELECT uid FROM pers)) AND f.customer_signed_at IS NOT NULL
      UNION ALL
      SELECT f.countersigned_at, 'Vertrag gegengezeichnet'
        FROM public.client_framework_agreements f
       WHERE (f.organization_id = p_id OR f.client_user_id IN (SELECT uid FROM pers)) AND f.countersigned_at IS NOT NULL
      UNION ALL
      SELECT u.ts, 'Rundgang angesehen'
        FROM (SELECT (au.raw_user_meta_data ->> 'client_app_tour_seen_at')::timestamptz AS ts
                FROM auth.users au WHERE au.id IN (SELECT uid FROM pers)
                 AND au.raw_user_meta_data ? 'client_app_tour_seen_at') u
      UNION ALL
      SELECT jb.approved_at, 'Stelle live: „' || coalesce(jb.title, 'Stelle') || '“' FROM jb WHERE jb.approved_at IS NOT NULL
      UNION ALL
      SELECT sb.submitted_at, 'Einreichung zu „' || coalesce(sb.title, 'Stelle') || '“' ||
             coalesce(', nach ' || (SELECT greatest(1, round(extract(epoch FROM min(a.created_at) - sb.submitted_at) / 3600))::int
                                     FROM public.activity_logs a
                                    WHERE a.action = 'candidate_profile_viewed' AND a.entity_type = 'submission'
                                      AND a.entity_id = sb.id AND NOT public.has_role(a.user_id, 'admin')
                                    HAVING min(a.created_at) >= sb.submitted_at) || ' Std. geöffnet', ', noch nicht geöffnet')
        FROM sb WHERE sb.submitted_at IS NOT NULL
      UNION ALL
      SELECT min(a.created_at),
             coalesce(nullif(p.full_name, ''), 'Jemand aus dem Team') || ' öffnet ' || count(DISTINCT a.entity_id) ||
             CASE WHEN count(DISTINCT a.entity_id) = 1 THEN ' Bewerbung' ELSE ' Bewerbungen' END
        FROM public.activity_logs a
        JOIN sb ON sb.id = a.entity_id
        LEFT JOIN public.profiles p ON p.user_id = a.user_id
       WHERE a.action = 'candidate_profile_viewed' AND a.entity_type = 'submission' AND NOT public.has_role(a.user_id, 'admin')
       GROUP BY a.user_id, p.full_name, public.nutzung_tag(a.created_at)
      UNION ALL
      SELECT r.created_at, 'Absage zu „' || coalesce(sb.title, 'Stelle') || '“'
        FROM public.rejections r JOIN sb ON sb.id = r.submission_id
      UNION ALL
      SELECT i.created_at, 'Interview angefragt zu „' || coalesce(sb.title, 'Stelle') || '“'
        FROM public.interviews i JOIN sb ON sb.id = i.submission_id
      UNION ALL
      SELECT o.created_at, 'Angebot zu „' || coalesce(sb.title, 'Stelle') || '“'
        FROM public.offers o JOIN sb ON sb.id = o.submission_id
      UNION ALL
      SELECT pl.created_at, 'Einstellung zu „' || coalesce(sb.title, 'Stelle') || '“'
        FROM public.placements pl JOIN sb ON sb.id = pl.submission_id
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object('zeit', e.zeit, 'text', e.text) ORDER BY e.zeit DESC), '[]'::jsonb)
      INTO v_ereignisse
      FROM (SELECT * FROM e WHERE e.zeit IS NOT NULL ORDER BY e.zeit DESC LIMIT 200) e;
  END IF;

  RETURN jsonb_build_object('art', p_art, 'id', p_id, 'kopf', v_kopf, 'ereignisse', coalesce(v_ereignisse, '[]'::jsonb));
END $$;
