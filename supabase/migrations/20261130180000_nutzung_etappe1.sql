-- Nutzung & Verhalten, Etappe 1 (30.11.2026)
--
-- Kennzahlen für den Admin-Bereich „Nutzung & Verhalten“, nur aus Daten, die der
-- Server ohnehin hat: Aufnahme, Onboarding, Verträge, Stellen, Einreichungen,
-- „Kunde hat geöffnet“, Interviews, Angebote, Einstellungen, Anmeldungen.
-- Keine Messung im Browser, keine Einwilligung nötig.
--
-- platform_events bleibt unberührt: dort verändern Ereignisnamen mit
-- response/review/accept/reject und Einreichungs-IDs Antwortzeiten, Deal Health
-- und Fristen. Konzept: NUTZUNG_VERHALTEN_KONZEPT.md, Abschnitt 14.
--
-- Admins zählen nie mit. Konten und Firmen mit „Test“ im Namen nur, wenn der
-- Admin „Test-Konten mitzählen“ einschaltet (p_mit_test).

-- ---------------------------------------------------------------------------
-- 1. Aktive Tage
-- ---------------------------------------------------------------------------
-- Eine Zeile je Person und Tag, an dem sie da war. Gefüllt nachts aus den
-- Anmeldedaten (auth.sessions, last_sign_in_at) und aus Handlungen, weil die
-- Anmeldedaten selbst überschrieben werden.

CREATE TABLE IF NOT EXISTS public.usage_active_days (
  user_id uuid NOT NULL,
  day date NOT NULL,
  role text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS usage_active_days_day_idx ON public.usage_active_days (day);

GRANT ALL ON public.usage_active_days TO service_role;
GRANT SELECT ON public.usage_active_days TO authenticated;
ALTER TABLE public.usage_active_days ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins lesen aktive Tage" ON public.usage_active_days;
CREATE POLICY "Admins lesen aktive Tage" ON public.usage_active_days
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------------------
-- 2. Hilfsfunktionen (nicht von außen aufrufbar)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.nutzung_tag(p timestamptz)
RETURNS date LANGUAGE sql STABLE SET search_path = public
AS $$ SELECT (p AT TIME ZONE 'Europe/Berlin')::date $$;

-- „Test“ als eigenes Wort (Test GmbH, Test Anna, marko+test@…), nicht „Testo AG“.
CREATE OR REPLACE FUNCTION public.nutzung_ist_testtext(p text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public
AS $$ SELECT coalesce(p, '') ~* '(^|[^a-zäöüß])test([^a-zäöüß]|$)' $$;

CREATE OR REPLACE FUNCTION public.nutzung_person_test(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
     WHERE p.user_id = p_user
       AND (public.nutzung_ist_testtext(p.full_name) OR public.nutzung_ist_testtext(p.company_name)
            OR public.nutzung_ist_testtext(p.email)))
$$;

CREATE OR REPLACE FUNCTION public.nutzung_rolle(p_user uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE WHEN bool_or(ur.role::text = 'admin') THEN 'admin'
              WHEN bool_or(ur.role::text = 'client') THEN 'client'
              WHEN bool_or(ur.role::text = 'recruiter') THEN 'recruiter' END
    FROM public.user_roles ur WHERE ur.user_id = p_user
$$;

CREATE OR REPLACE FUNCTION public.nutzung_hat(p jsonb, p_key text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public
AS $$ SELECT coalesce(p -> p_key, 'null'::jsonb) NOT IN ('null'::jsonb, '""'::jsonb, '[]'::jsonb, '{}'::jsonb) $$;

-- Kunde = Firmenkonto (organizations.type = 'client'); ohne Firma das Konto selbst.
CREATE OR REPLACE FUNCTION public.nutzung_kunde_von(p_user uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT o.id FROM public.organizations o
      WHERE o.owner_id = p_user AND o.type = 'client' ORDER BY o.created_at LIMIT 1),
    (SELECT m.organization_id FROM public.organization_members m
       JOIN public.organizations o ON o.id = m.organization_id
      WHERE m.user_id = p_user AND m.status = 'active' AND o.type = 'client'
      ORDER BY m.created_at LIMIT 1),
    p_user)
$$;

CREATE OR REPLACE FUNCTION public.nutzung_kunde_personen(p_kunde uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT o.owner_id FROM public.organizations o WHERE o.id = p_kunde AND o.owner_id IS NOT NULL
  UNION
  SELECT m.user_id FROM public.organization_members m WHERE m.organization_id = p_kunde AND m.status = 'active'
  UNION
  SELECT p_kunde WHERE NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = p_kunde)
$$;

CREATE OR REPLACE FUNCTION public.nutzung_kunden_stamm()
RETURNS TABLE (kunde_id uuid, name text, ist_test boolean, angelegt_am timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
    SELECT o.id, o.name,
           public.nutzung_ist_testtext(o.name) OR public.nutzung_person_test(o.owner_id),
           o.created_at
      FROM public.organizations o
     WHERE o.type = 'client' AND NOT public.has_role(o.owner_id, 'admin')
    UNION ALL
    SELECT ur.user_id,
           coalesce(nullif(p.company_name, ''), nullif(p.full_name, ''), p.email, 'Kunde'),
           public.nutzung_person_test(ur.user_id),
           ur.created_at
      FROM public.user_roles ur
      LEFT JOIN public.profiles p ON p.user_id = ur.user_id
     WHERE ur.role::text = 'client'
       AND public.nutzung_kunde_von(ur.user_id) = ur.user_id
       AND NOT public.has_role(ur.user_id, 'admin');
END $$;

-- Aktive Tage je Person: gespeicherte Tage + Anmeldungen + Handlungen.
CREATE OR REPLACE FUNCTION public.nutzung_aktivitaet(p_von timestamptz)
RETURNS TABLE (user_id uuid, tag date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
    SELECT DISTINCT x.uid, x.t FROM (
      SELECT d.user_id AS uid, d.day AS t FROM public.usage_active_days d WHERE d.day >= public.nutzung_tag(p_von)
      UNION ALL SELECT u.id, public.nutzung_tag(u.last_sign_in_at) FROM auth.users u WHERE u.last_sign_in_at >= p_von
      UNION ALL SELECT a.user_id, public.nutzung_tag(a.created_at) FROM public.activity_logs a
                 WHERE a.user_id IS NOT NULL AND a.created_at >= p_von
      UNION ALL SELECT s.recruiter_id, public.nutzung_tag(s.submitted_at) FROM public.submissions s WHERE s.submitted_at >= p_von
      UNION ALL SELECT c.recruiter_id, public.nutzung_tag(c.created_at) FROM public.candidates c WHERE c.created_at >= p_von
      UNION ALL SELECT r.recruiter_id, public.nutzung_tag(r.activated_at) FROM public.recruiter_job_activations r WHERE r.activated_at >= p_von
      UNION ALL SELECT n.recruiter_id, public.nutzung_tag(n.updated_at) FROM public.candidate_interview_notes n WHERE n.updated_at >= p_von
      UNION ALL SELECT t.recruiter_id, public.nutzung_tag(t.completed_at) FROM public.recruiter_tasks t WHERE t.completed_at >= p_von
      UNION ALL SELECT m.sender_id, public.nutzung_tag(m.created_at) FROM public.messages m WHERE m.created_at >= p_von
    ) x WHERE x.uid IS NOT NULL;
  -- Sitzungen des Anmeldedienstes: updated_at rückt bei jeder Verlängerung vor.
  BEGIN
    RETURN QUERY EXECUTE
      'SELECT DISTINCT s.user_id, (s.updated_at AT TIME ZONE ''Europe/Berlin'')::date
         FROM auth.sessions s WHERE s.updated_at >= $1'
      USING p_von;
  EXCEPTION WHEN undefined_table OR undefined_column OR insufficient_privilege THEN
    NULL;
  END;
END $$;

-- Wo eine Aufnahme gerade steht (wie GuestIntake beim Fortsetzen).
CREATE OR REPLACE FUNCTION public.nutzung_aufnahme_schritt(d public.intake_drafts)
RETURNS text LANGUAGE sql STABLE SET search_path = public
AS $$
  -- Nach dem Abschicken unterschreibt erst der Kunde, dann zeichnet Matchunt gegen.
  SELECT CASE
    WHEN d.review_state = 'pending_admin' THEN
      CASE WHEN EXISTS (SELECT 1 FROM public.client_framework_agreements f
                         WHERE f.origin_draft_id = d.id AND f.customer_signed_at IS NOT NULL)
           THEN 'pruefung' ELSE 'vertrag' END
    WHEN d.review_state = 'accepted' THEN 'angenommen'
    WHEN d.review_state IS DISTINCT FROM 'not_submitted' AND d.submitted_at IS NOT NULL THEN 'abgeschlossen'
    WHEN d.identity_state = 'anonymous' THEN 'start'
    WHEN d.identity_state = 'contact_provided' THEN 'code'
    WHEN d.capture_state IS DISTINCT FROM 'complete' THEN 'stelle'
    WHEN coalesce(d.contact_name, '') = '' OR coalesce(d.company_name, '') = '' THEN 'kontakt'
    WHEN d.contract_type IS DISTINCT FROM 'freelance' AND d.commercial_state IS DISTINCT FROM 'confirmed' THEN 'paket'
    ELSE 'anfragen'
  END
$$;

-- Woher eine Aufnahme kam: eigene Antwort, sonst ?quelle=, sonst Art des Links.
CREATE OR REPLACE FUNCTION public.nutzung_aufnahme_quelle(d public.intake_drafts)
RETURNS text LANGUAGE sql STABLE SET search_path = public
AS $$
  SELECT CASE
    WHEN d.herkunft IS NOT NULL THEN d.herkunft
    WHEN d.quelle ~* 'linkedin' THEN 'linkedin'
    WHEN d.quelle ~* 'google' THEN 'google'
    WHEN d.quelle IS NOT NULL THEN 'kampagne'
    ELSE coalesce((SELECT CASE l.link_type WHEN 'campaign' THEN 'kampagne' WHEN 'personal' THEN 'persoenlich' ELSE 'direkt' END
                     FROM public.intake_links l WHERE l.id = d.link_id), 'direkt')
  END
$$;

CREATE OR REPLACE FUNCTION public.nutzung_aufnahme_test(d public.intake_drafts)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.nutzung_ist_testtext(d.company_name) OR public.nutzung_ist_testtext(d.contact_name)
      OR public.nutzung_ist_testtext(d.contact_email) OR public.nutzung_ist_testtext(d.title)
      OR EXISTS (SELECT 1 FROM public.intake_links l WHERE l.id = d.link_id AND public.nutzung_ist_testtext(l.label))
      OR (d.client_user_id IS NOT NULL AND public.nutzung_person_test(d.client_user_id))
$$;

-- Wo ein Headhunter im Onboarding steht.
CREATE OR REPLACE FUNCTION public.nutzung_hh_schritt(c public.recruiter_onboarding_cases, p_freigeschaltet boolean)
RETURNS text LANGUAGE sql STABLE SET search_path = public
AS $$
  SELECT CASE
    WHEN p_freigeschaltet THEN 'freigeschaltet'
    WHEN c.state = 'review' THEN 'pruefung'
    WHEN c.state = 'approved' THEN 'vertrag'
    WHEN c.state = 'invited' THEN 'einladung'
    WHEN NOT public.nutzung_hat(c.profile, 'expertise') THEN 'angaben'
    WHEN NOT public.nutzung_hat(c.profile, 'company') THEN 'firma'
    WHEN NOT public.nutzung_hat(c.profile, 'signer') THEN 'unterschrift'
    WHEN NOT public.nutzung_hat(c.profile, 'contractDetails') THEN 'fragen'
    ELSE 'absenden'
  END
$$;

-- Kennzahlen je Kunde.
CREATE OR REPLACE FUNCTION public.nutzung_kunden_werte(p_mit_test boolean)
RETURNS TABLE (
  kunde_id uuid, name text, ist_test boolean,
  vertrag_at timestamptz, stelle_live_at timestamptz, angesehen_at timestamptz, entscheidung_at timestamptz,
  interview_at timestamptz, angebot_at timestamptz, einstellung_at timestamptz,
  reaktion_median_std numeric, ungesehen integer, aeltestes_ungesehen_at timestamptz,
  offene_stellen integer, zuletzt_tag date, aktive_tage_30 integer, personen integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  WITH k AS (SELECT * FROM public.nutzung_kunden_stamm() s WHERE p_mit_test OR NOT s.ist_test),
  pers AS (SELECT k.kunde_id AS kid, x AS uid FROM k CROSS JOIN LATERAL public.nutzung_kunde_personen(k.kunde_id) x),
  jb AS (SELECT j.id, j.status, j.paused_at, j.approved_at,
                coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) AS kid
           FROM public.jobs j),
  sb AS (SELECT s.id, s.stage, s.submitted_at, jb.kid FROM public.submissions s JOIN jb ON jb.id = s.job_id),
  ansicht AS (
    SELECT a.entity_id AS sid, min(a.created_at) AS erste
      FROM public.activity_logs a
     WHERE a.action = 'candidate_profile_viewed' AND a.entity_type = 'submission'
       AND NOT public.has_role(a.user_id, 'admin')
     GROUP BY a.entity_id),
  entsch AS (
    SELECT e.sid, min(e.t) AS erste FROM (
      SELECT r.submission_id AS sid, r.created_at AS t FROM public.rejections r
      UNION ALL SELECT i.submission_id, i.created_at FROM public.interviews i
      UNION ALL SELECT o.submission_id, o.created_at FROM public.offers o
      UNION ALL SELECT a.entity_id, a.created_at FROM public.activity_logs a
       WHERE a.entity_type = 'submissions' AND a.action = 'updated'
         AND a.details -> 'changes' -> 'after' ->> 'stage'
             IN ('interview_requested', 'client_rejected', 'rejected', 'opt_in_requested', 'interview_scheduled', 'offer')
         AND (a.details -> 'changes' -> 'before' ->> 'stage') IS DISTINCT FROM (a.details -> 'changes' -> 'after' ->> 'stage')
    ) e GROUP BY e.sid),
  akt AS (SELECT a.user_id AS uid, a.tag FROM public.nutzung_aktivitaet(now() - interval '400 days') a)
  SELECT k.kunde_id, k.name, k.ist_test,
    (SELECT min(f.countersigned_at) FROM public.client_framework_agreements f
      WHERE f.countersigned_at IS NOT NULL
        AND (f.organization_id = k.kunde_id OR f.client_user_id IN (SELECT p.uid FROM pers p WHERE p.kid = k.kunde_id))),
    (SELECT min(jb.approved_at) FROM jb WHERE jb.kid = k.kunde_id),
    (SELECT min(an.erste) FROM sb JOIN ansicht an ON an.sid = sb.id WHERE sb.kid = k.kunde_id),
    (SELECT min(en.erste) FROM sb JOIN entsch en ON en.sid = sb.id WHERE sb.kid = k.kunde_id),
    (SELECT min(i.created_at) FROM sb JOIN public.interviews i ON i.submission_id = sb.id WHERE sb.kid = k.kunde_id),
    (SELECT min(o.created_at) FROM sb JOIN public.offers o ON o.submission_id = sb.id WHERE sb.kid = k.kunde_id),
    (SELECT min(pl.created_at) FROM sb JOIN public.placements pl ON pl.submission_id = sb.id WHERE sb.kid = k.kunde_id),
    (SELECT round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM an.erste - sb.submitted_at)))::numeric / 3600, 1)
       FROM sb JOIN ansicht an ON an.sid = sb.id
      WHERE sb.kid = k.kunde_id AND sb.submitted_at >= now() - interval '90 days' AND an.erste >= sb.submitted_at),
    (SELECT count(*)::int FROM sb
      WHERE sb.kid = k.kunde_id AND sb.stage IN ('submitted', 'in_review')
        AND sb.submitted_at < now() - interval '3 days'
        AND NOT EXISTS (SELECT 1 FROM ansicht an WHERE an.sid = sb.id)),
    (SELECT min(sb.submitted_at) FROM sb
      WHERE sb.kid = k.kunde_id AND sb.stage IN ('submitted', 'in_review')
        AND sb.submitted_at < now() - interval '3 days'
        AND NOT EXISTS (SELECT 1 FROM ansicht an WHERE an.sid = sb.id)),
    (SELECT count(*)::int FROM jb WHERE jb.kid = k.kunde_id AND jb.status = 'published' AND jb.paused_at IS NULL),
    (SELECT max(a.tag) FROM akt a JOIN pers p ON p.uid = a.uid WHERE p.kid = k.kunde_id),
    (SELECT count(DISTINCT a.tag)::int FROM akt a JOIN pers p ON p.uid = a.uid
      WHERE p.kid = k.kunde_id AND a.tag > public.nutzung_tag(now()) - 30),
    (SELECT count(*)::int FROM pers p WHERE p.kid = k.kunde_id)
  FROM k;
END $$;

-- Kennzahlen je Headhunter (alle mit Rolle oder Onboarding-Vorgang).
CREATE OR REPLACE FUNCTION public.nutzung_headhunter_werte(p_mit_test boolean)
RETURNS TABLE (
  user_id uuid, name text, ist_test boolean, case_id uuid, case_state text, quelle text, schritt text,
  case_angelegt_at timestamptz, case_aktualisiert_at timestamptz, eingereicht_at timestamptz,
  vertrag_unterschrieben_at timestamptz, freigeschaltet_at timestamptz, ich_suche_at timestamptz,
  kandidat_at timestamptz, einreichung_at timestamptz, interview_at timestamptz, einstellung_at timestamptz,
  einreichungen integer, zuletzt_tag date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  WITH hh AS (
    SELECT DISTINCT ur.user_id AS uid FROM public.user_roles ur WHERE ur.role::text = 'recruiter'
    UNION
    SELECT c.claimed_by FROM public.recruiter_onboarding_cases c WHERE c.claimed_by IS NOT NULL
  ),
  fall AS (
    SELECT DISTINCT ON (c.claimed_by) c.* FROM public.recruiter_onboarding_cases c
     WHERE c.claimed_by IS NOT NULL ORDER BY c.claimed_by, c.created_at DESC
  ),
  frei AS (
    SELECT h.uid,
           coalesce(
             (SELECT min(a.created_at) FROM public.activity_logs a
               WHERE a.action = 'verified' AND a.entity_type = 'user' AND a.entity_id = h.uid),
             (SELECT min(e.countersigned_at) FROM public.recruiter_contract_envelopes e
                JOIN fall f ON f.id = e.case_id WHERE f.claimed_by = h.uid),
             (SELECT min(ur.created_at) FROM public.user_roles ur
               WHERE ur.user_id = h.uid AND ur.role::text = 'recruiter' AND ur.verified)) AS t,
           EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = h.uid AND ur.role::text = 'recruiter' AND ur.verified) AS ok
      FROM hh h
  ),
  akt AS (SELECT a.user_id AS uid, max(a.tag) AS zuletzt FROM public.nutzung_aktivitaet(now() - interval '400 days') a GROUP BY a.user_id),
  basis AS (
    SELECT h.uid,
           coalesce(nullif(p.full_name, ''), nullif(f.profile ->> 'name', ''), p.email, f.email, 'Headhunter') AS nm,
           public.nutzung_person_test(h.uid) OR public.nutzung_ist_testtext(f.profile ->> 'name')
             OR public.nutzung_ist_testtext(f.email) AS test,
           f.id AS fid,
           fr.t AS frei_t, fr.ok AS frei_ok
      FROM hh h
      LEFT JOIN public.profiles p ON p.user_id = h.uid
      LEFT JOIN fall f ON f.claimed_by = h.uid
      LEFT JOIN frei fr ON fr.uid = h.uid
     WHERE NOT public.has_role(h.uid, 'admin')
  )
  SELECT b.uid, b.nm, b.test, rc.id, rc.state,
         coalesce(nullif(rc.source_key, ''), CASE rc.entry_source WHEN 'invitation' THEN 'einladung' WHEN 'website' THEN 'website' END, 'unbekannt'),
         CASE WHEN rc.id IS NULL THEN CASE WHEN b.frei_ok THEN 'freigeschaltet' ELSE 'ohne_vorgang' END
              ELSE public.nutzung_hh_schritt(rc, b.frei_ok) END,
         rc.created_at, rc.updated_at,
         (SELECT min(au.occurred_at) FROM public.recruiter_onboarding_audit au WHERE au.case_id = rc.id AND au.event = 'case.review'),
         (SELECT min(e.recruiter_signed_at) FROM public.recruiter_contract_envelopes e WHERE e.case_id = rc.id),
         CASE WHEN b.frei_ok THEN b.frei_t END,
         (SELECT min(coalesce(r.company_revealed_at, r.activated_at)) FROM public.recruiter_job_activations r WHERE r.recruiter_id = b.uid),
         (SELECT min(c.created_at) FROM public.candidates c WHERE c.recruiter_id = b.uid),
         (SELECT min(s.submitted_at) FROM public.submissions s WHERE s.recruiter_id = b.uid),
         (SELECT min(i.created_at) FROM public.interviews i JOIN public.submissions s ON s.id = i.submission_id WHERE s.recruiter_id = b.uid),
         (SELECT min(pl.created_at) FROM public.placements pl JOIN public.submissions s ON s.id = pl.submission_id WHERE s.recruiter_id = b.uid),
         (SELECT count(*)::int FROM public.submissions s WHERE s.recruiter_id = b.uid AND s.submitted_at IS NOT NULL),
         (SELECT a.zuletzt FROM akt a WHERE a.uid = b.uid)
    FROM basis b
    LEFT JOIN public.recruiter_onboarding_cases rc ON rc.id = b.fid
   WHERE p_mit_test OR NOT b.test;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Nächtlicher Lauf
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.nutzung_aktive_tage_erfassen(p_tag date DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_tag date := coalesce(p_tag, public.nutzung_tag(now()) - 1);
  v_n integer;
BEGIN
  INSERT INTO public.usage_active_days (user_id, day, role)
  SELECT DISTINCT a.user_id, a.tag, public.nutzung_rolle(a.user_id)
    FROM public.nutzung_aktivitaet(v_tag::timestamp AT TIME ZONE 'Europe/Berlin') a
   WHERE a.tag = v_tag
  ON CONFLICT (user_id, day) DO NOTHING;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  DELETE FROM public.usage_active_days WHERE day < v_tag - interval '25 months';
  RETURN v_n;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Für den Admin
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_nutzung_uebersicht(p_tage integer DEFAULT 30, p_mit_test boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_von timestamptz := now() - make_interval(days => greatest(coalesce(p_tage, 30), 1));
  v_heute date := public.nutzung_tag(now());
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;

  WITH kw AS (SELECT * FROM public.nutzung_kunden_werte(p_mit_test)),
  hw AS (SELECT * FROM public.nutzung_headhunter_werte(p_mit_test)),
  kk AS (SELECT kw.kunde_id FROM kw),
  sb AS (
    SELECT s.id, s.submitted_at, s.job_id,
           (SELECT min(a.created_at) FROM public.activity_logs a
             WHERE a.action = 'candidate_profile_viewed' AND a.entity_type = 'submission' AND a.entity_id = s.id
               AND NOT public.has_role(a.user_id, 'admin')) AS erste_ansicht
      FROM public.submissions s JOIN public.jobs j ON j.id = s.job_id
     WHERE s.submitted_at >= v_von
       AND coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) IN (SELECT kunde_id FROM kk)),
  dr AS (
    SELECT d.*, public.nutzung_aufnahme_schritt(d) AS schritt
      FROM public.intake_drafts d
     WHERE d.created_at >= v_von AND (p_mit_test OR NOT public.nutzung_aufnahme_test(d))),
  st AS (
    SELECT j.id, j.title, j.approved_at,
           (SELECT kw.name FROM kw WHERE kw.kunde_id = coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id))) AS firma,
           (SELECT count(DISTINCT r.recruiter_id) FROM public.recruiter_job_activations r WHERE r.job_id = j.id) AS suchende
      FROM public.jobs j
     WHERE j.status = 'published' AND j.paused_at IS NULL AND j.approved_at < now() - interval '7 days'
       AND coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) IN (SELECT kunde_id FROM kk))
  SELECT jsonb_build_object(
    'kennzahlen', jsonb_build_object(
      'kunden_aktiv_woche', (SELECT count(*) FROM kw WHERE kw.zuletzt_tag > v_heute - 7),
      'headhunter_aktiv_woche', (SELECT count(*) FROM hw WHERE hw.zuletzt_tag > v_heute - 7 AND hw.freigeschaltet_at IS NOT NULL),
      'reaktionszeit_median_std', (SELECT round((percentile_cont(0.5) WITHIN GROUP (
                                     ORDER BY extract(epoch FROM sb.erste_ansicht - sb.submitted_at)))::numeric / 3600, 1)
                                     FROM sb WHERE sb.erste_ansicht >= sb.submitted_at),
      'ungesehen', (SELECT coalesce(sum(kw.ungesehen), 0) FROM kw)
    ),
    'aktivierung_kunden', jsonb_build_array(
      jsonb_build_object('schritt', 'vertrag', 'anzahl', (SELECT count(*) FROM kw WHERE kw.vertrag_at IS NOT NULL)),
      jsonb_build_object('schritt', 'stelle_live', 'anzahl', (SELECT count(*) FROM kw WHERE kw.stelle_live_at IS NOT NULL)),
      jsonb_build_object('schritt', 'angesehen', 'anzahl', (SELECT count(*) FROM kw WHERE kw.angesehen_at IS NOT NULL)),
      jsonb_build_object('schritt', 'interview', 'anzahl', (SELECT count(*) FROM kw WHERE kw.interview_at IS NOT NULL)),
      jsonb_build_object('schritt', 'angebot', 'anzahl', (SELECT count(*) FROM kw WHERE kw.angebot_at IS NOT NULL)),
      jsonb_build_object('schritt', 'einstellung', 'anzahl', (SELECT count(*) FROM kw WHERE kw.einstellung_at IS NOT NULL))
    ),
    'aktivierung_headhunter', jsonb_build_array(
      jsonb_build_object('schritt', 'freigeschaltet', 'anzahl', (SELECT count(*) FROM hw WHERE hw.freigeschaltet_at IS NOT NULL)),
      jsonb_build_object('schritt', 'ich_suche', 'anzahl', (SELECT count(*) FROM hw WHERE hw.ich_suche_at IS NOT NULL)),
      jsonb_build_object('schritt', 'einreichung', 'anzahl', (SELECT count(*) FROM hw WHERE hw.einreichung_at IS NOT NULL)),
      jsonb_build_object('schritt', 'interview', 'anzahl', (SELECT count(*) FROM hw WHERE hw.interview_at IS NOT NULL)),
      jsonb_build_object('schritt', 'einstellung', 'anzahl', (SELECT count(*) FROM hw WHERE hw.einstellung_at IS NOT NULL))
    ),
    'abbrueche', coalesce((
      SELECT jsonb_agg(x ORDER BY (x ->> 'anzahl')::int DESC) FROM (
        SELECT jsonb_build_object('bereich', 'aufnahme', 'schritt', dr.schritt, 'anzahl', count(*)) AS x
          FROM dr
         WHERE dr.review_state = 'not_submitted' AND dr.last_activity_at < now() - interval '24 hours'
         GROUP BY dr.schritt
        UNION ALL
        SELECT jsonb_build_object('bereich', 'headhunter', 'schritt', hw.schritt, 'anzahl', count(*))
          FROM hw
         WHERE hw.schritt IN ('einladung', 'angaben', 'firma', 'unterschrift', 'fragen', 'absenden', 'vertrag')
           AND hw.case_aktualisiert_at < now() - interval '24 hours'
         GROUP BY hw.schritt
      ) y), '[]'::jsonb),
    'aufmerksamkeit', jsonb_build_object(
      'stellen_ohne_suchende', coalesce((
        SELECT jsonb_agg(jsonb_build_object('job_id', st.id, 'titel', st.title, 'firma', st.firma,
                                            'tage', v_heute - public.nutzung_tag(st.approved_at)) ORDER BY st.approved_at)
          FROM st WHERE st.suchende = 0), '[]'::jsonb),
      'kunden_ohne_antwort', coalesce((
        SELECT jsonb_agg(jsonb_build_object('kunde_id', kw.kunde_id, 'name', kw.name, 'ungesehen', kw.ungesehen,
                                            'tage', v_heute - public.nutzung_tag(kw.aeltestes_ungesehen_at))
                         ORDER BY kw.aeltestes_ungesehen_at)
          FROM kw WHERE kw.ungesehen > 0), '[]'::jsonb),
      'ruhende_partner', (SELECT count(*) FROM hw
                           WHERE hw.freigeschaltet_at IS NOT NULL AND hw.einreichungen > 0
                             AND (hw.zuletzt_tag IS NULL OR hw.zuletzt_tag <= v_heute - 30))
    )
  ) INTO v;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_nutzung_weg(p_rolle text DEFAULT 'kunden', p_tage integer DEFAULT 90, p_mit_test boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_von timestamptz := now() - make_interval(days => greatest(coalesce(p_tage, 90), 1));
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;

  IF p_rolle = 'headhunter' THEN
    WITH c AS (
      SELECT f.*,
             coalesce(nullif(f.source_key, ''), CASE f.entry_source WHEN 'invitation' THEN 'einladung' WHEN 'website' THEN 'website' END, 'unbekannt') AS q,
             hw.freigeschaltet_at, hw.ich_suche_at, hw.einreichung_at, hw.interview_at, hw.einstellung_at,
             EXISTS (SELECT 1 FROM public.recruiter_onboarding_audit au WHERE au.case_id = f.id AND au.event = 'case.review') AS eingereicht,
             EXISTS (SELECT 1 FROM public.recruiter_contract_envelopes e WHERE e.case_id = f.id AND e.recruiter_signed_at IS NOT NULL) AS unterschrieben
        FROM public.recruiter_onboarding_cases f
        LEFT JOIN public.nutzung_headhunter_werte(true) hw ON hw.case_id = f.id
       WHERE f.created_at >= v_von
         AND (p_mit_test OR NOT (public.nutzung_ist_testtext(f.profile ->> 'name') OR public.nutzung_ist_testtext(f.email)
                                 OR (f.claimed_by IS NOT NULL AND public.nutzung_person_test(f.claimed_by))))
    ),
    schritte AS (
      SELECT * FROM (VALUES
        (1, 'begonnen'), (2, 'angaben'), (3, 'firma'), (4, 'unterschrift'), (5, 'eingereicht'),
        (6, 'vertrag'), (7, 'freigeschaltet'), (8, 'ich_suche'), (9, 'einreichung'), (10, 'interview'), (11, 'einstellung')
      ) s(nr, key)
    ),
    erreicht AS (
      SELECT c.q, s.nr, s.key,
             CASE s.key
               WHEN 'begonnen' THEN c.claimed_at IS NOT NULL OR c.state IS DISTINCT FROM 'invited'
               WHEN 'angaben' THEN public.nutzung_hat(c.profile, 'expertise')
               WHEN 'firma' THEN public.nutzung_hat(c.profile, 'company')
               WHEN 'unterschrift' THEN public.nutzung_hat(c.profile, 'signer')
               WHEN 'eingereicht' THEN c.eingereicht OR c.state IN ('review', 'approved') OR c.freigeschaltet_at IS NOT NULL
               WHEN 'vertrag' THEN c.unterschrieben OR c.freigeschaltet_at IS NOT NULL
               WHEN 'freigeschaltet' THEN c.freigeschaltet_at IS NOT NULL
               WHEN 'ich_suche' THEN c.ich_suche_at IS NOT NULL
               WHEN 'einreichung' THEN c.einreichung_at IS NOT NULL
               WHEN 'interview' THEN c.interview_at IS NOT NULL
               WHEN 'einstellung' THEN c.einstellung_at IS NOT NULL
             END AS ok
        FROM c CROSS JOIN schritte s
    )
    SELECT jsonb_build_object(
      'rolle', 'headhunter',
      'quellen', coalesce((SELECT jsonb_agg(q ORDER BY n DESC, q) FROM (SELECT c.q, count(*) n FROM c GROUP BY c.q) z), '[]'::jsonb),
      'schritte', coalesce((
        SELECT jsonb_agg(jsonb_build_object('key', t.key, 'gesamt', t.gesamt, 'werte', t.werte) ORDER BY t.nr)
          FROM (SELECT e.nr, e.key, sum(e.n)::int AS gesamt,
                       coalesce(jsonb_object_agg(e.q, e.n) FILTER (WHERE e.q IS NOT NULL), '{}'::jsonb) AS werte
                  FROM (SELECT er.nr, er.key, er.q, count(*) FILTER (WHERE er.ok) AS n
                          FROM erreicht er GROUP BY er.nr, er.key, er.q) e
                 GROUP BY e.nr, e.key) t), '[]'::jsonb)
    ) INTO v;
    RETURN v;
  END IF;

  WITH d AS (
    SELECT x.*, public.nutzung_aufnahme_quelle(x) AS q,
           coalesce(x.organization_id, x.matched_organization_id,
                    CASE WHEN x.client_user_id IS NOT NULL THEN public.nutzung_kunde_von(x.client_user_id) END) AS kid
      FROM public.intake_drafts x
     WHERE x.created_at >= v_von AND (p_mit_test OR NOT public.nutzung_aufnahme_test(x))
  ),
  kw AS (SELECT * FROM public.nutzung_kunden_werte(true)),
  vertrag AS (
    SELECT f.origin_draft_id AS did, min(f.customer_signed_at) AS unterschrieben, min(f.countersigned_at) AS gegengezeichnet
      FROM public.client_framework_agreements f WHERE f.origin_draft_id IS NOT NULL GROUP BY f.origin_draft_id
  ),
  -- Reihenfolge wie im echten Ablauf: abgeschickt → Kunde unterschreibt →
  -- Matchunt zeichnet gegen und nimmt an → Stelle live.
  schritte AS (
    SELECT * FROM (VALUES
      (1, 'begonnen'), (2, 'email'), (3, 'stelle'), (4, 'abgeschickt'), (5, 'vertrag'),
      (6, 'bestaetigt'), (7, 'stelle_live'), (8, 'angesehen'), (9, 'einstellung')
    ) s(nr, key)
  ),
  erreicht AS (
    SELECT d.q, s.nr, s.key,
           CASE s.key
             WHEN 'begonnen' THEN true
             WHEN 'email' THEN d.identity_state = 'email_verified'
             WHEN 'stelle' THEN d.capture_state = 'complete' OR d.submitted_at IS NOT NULL
             WHEN 'abgeschickt' THEN d.submitted_at IS NOT NULL
             WHEN 'vertrag' THEN v.unterschrieben IS NOT NULL OR v.gegengezeichnet IS NOT NULL OR d.accepted_at IS NOT NULL
             WHEN 'bestaetigt' THEN v.gegengezeichnet IS NOT NULL OR d.accepted_at IS NOT NULL
             WHEN 'stelle_live' THEN (d.job_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = d.job_id AND j.approved_at IS NOT NULL))
                                     OR ((d.accepted_at IS NOT NULL OR v.gegengezeichnet IS NOT NULL) AND k.stelle_live_at IS NOT NULL)
             WHEN 'angesehen' THEN (d.accepted_at IS NOT NULL OR v.gegengezeichnet IS NOT NULL) AND k.angesehen_at IS NOT NULL
             WHEN 'einstellung' THEN (d.accepted_at IS NOT NULL OR v.gegengezeichnet IS NOT NULL) AND k.einstellung_at IS NOT NULL
           END AS ok
      FROM d CROSS JOIN schritte s
      LEFT JOIN vertrag v ON v.did = d.id
      LEFT JOIN kw k ON k.kunde_id = d.kid
  )
  SELECT jsonb_build_object(
    'rolle', 'kunden',
    'link_geoeffnet', (SELECT count(*) FROM public.intake_link_events e
                        JOIN public.intake_links l ON l.id = e.link_id
                       WHERE e.event_type = 'link_opened' AND e.occurred_at >= v_von
                         AND (p_mit_test OR NOT public.nutzung_ist_testtext(l.label))),
    'quellen', coalesce((SELECT jsonb_agg(q ORDER BY n DESC, q) FROM (SELECT d.q, count(*) n FROM d GROUP BY d.q) z), '[]'::jsonb),
    'schritte', coalesce((
      SELECT jsonb_agg(jsonb_build_object('key', t.key, 'gesamt', t.gesamt, 'werte', t.werte) ORDER BY t.nr)
        FROM (SELECT e.nr, e.key, sum(e.n)::int AS gesamt,
                     coalesce(jsonb_object_agg(e.q, e.n) FILTER (WHERE e.q IS NOT NULL), '{}'::jsonb) AS werte
                FROM (SELECT er.nr, er.key, er.q, count(*) FILTER (WHERE er.ok) AS n
                        FROM erreicht er GROUP BY er.nr, er.key, er.q) e
               GROUP BY e.nr, e.key) t), '[]'::jsonb)
  ) INTO v;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_nutzung_kunden(p_tage integer DEFAULT 30, p_mit_test boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_von timestamptz := now() - make_interval(days => greatest(coalesce(p_tage, 30), 1));
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;

  WITH kw AS (SELECT * FROM public.nutzung_kunden_werte(p_mit_test)),
  st AS (
    SELECT j.id, j.title, j.approved_at,
           coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) AS kid
      FROM public.jobs j WHERE j.status = 'published' AND j.paused_at IS NULL
  ),
  dr AS (
    SELECT d.*, public.nutzung_aufnahme_schritt(d) AS schritt, public.nutzung_aufnahme_quelle(d) AS q
      FROM public.intake_drafts d
     WHERE d.created_at >= v_von AND d.review_state = 'not_submitted'
       AND d.last_activity_at < now() - interval '24 hours'
       AND (p_mit_test OR NOT public.nutzung_aufnahme_test(d))
  )
  SELECT jsonb_build_object(
    'kunden', coalesce((SELECT jsonb_agg(to_jsonb(kw) - 'ist_test') FROM kw), '[]'::jsonb),
    'stellen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'job_id', st.id, 'titel', st.title, 'firma', kw.name, 'kunde_id', st.kid, 'live_seit', st.approved_at,
               'ich_suche', (SELECT count(DISTINCT r.recruiter_id) FROM public.recruiter_job_activations r WHERE r.job_id = st.id),
               'eingereicht', (SELECT count(*) FROM public.submissions s WHERE s.job_id = st.id AND s.submitted_at IS NOT NULL),
               'interviews', (SELECT count(*) FROM public.interviews i JOIN public.submissions s ON s.id = i.submission_id WHERE s.job_id = st.id)
             ) ORDER BY st.approved_at NULLS LAST)
        FROM st JOIN kw ON kw.kunde_id = st.kid), '[]'::jsonb),
    'abgebrochen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'draft_id', dr.id, 'firma', nullif(dr.company_name, ''), 'schritt', dr.schritt, 'quelle', dr.q,
               'seit', dr.last_activity_at, 'kontakt', dr.contact_email IS NOT NULL) ORDER BY dr.last_activity_at DESC)
        FROM dr), '[]'::jsonb)
  ) INTO v;
  RETURN v;
END $$;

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
      'kurse_begonnen', (SELECT count(*) FROM public.academy_enrollments ae JOIN hw ON hw.user_id = ae.user_id WHERE ae.started_at >= v_von),
      'kurse_fertig', (SELECT count(*) FROM public.academy_enrollments ae JOIN hw ON hw.user_id = ae.user_id WHERE ae.completed_at >= v_von)
    )
  ) INTO v;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_nutzung_suche(p_text text, p_mit_test boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_q text := '%' || coalesce(trim(p_text), '') || '%';
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(x) FROM (
      (SELECT jsonb_build_object('art', 'kunde', 'id', s.kunde_id, 'name', s.name) AS x
         FROM public.nutzung_kunden_stamm() s
        WHERE s.name ILIKE v_q AND (p_mit_test OR NOT s.ist_test)
        ORDER BY s.name LIMIT 10)
      UNION ALL
      (SELECT jsonb_build_object('art', 'headhunter', 'id', h.user_id, 'name', h.name)
         FROM public.nutzung_headhunter_werte(p_mit_test) h
        WHERE h.name ILIKE v_q
        ORDER BY h.name LIMIT 10)
    ) y), '[]'::jsonb);
END $$;

-- Zeitleiste einer Firma oder eines Headhunters. Nur Ereignisse, die der Server
-- ohnehin kennt; keine Inhalte und keine Namen von Kandidaten.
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
      SELECT ae.completed_at, 'Akademie-Kurs abgeschlossen'
        FROM public.academy_enrollments ae WHERE ae.user_id = p_id AND ae.completed_at IS NOT NULL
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

-- ---------------------------------------------------------------------------
-- 5. Rechte
-- ---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.nutzung_tag(timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_ist_testtext(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_person_test(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_rolle(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_hat(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_kunde_von(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_kunde_personen(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_kunden_stamm() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_aktivitaet(timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_aufnahme_schritt(public.intake_drafts) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_aufnahme_quelle(public.intake_drafts) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_aufnahme_test(public.intake_drafts) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_hh_schritt(public.recruiter_onboarding_cases, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_kunden_werte(boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_headhunter_werte(boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nutzung_aktive_tage_erfassen(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nutzung_aktive_tage_erfassen(date) TO service_role;

REVOKE ALL ON FUNCTION public.admin_nutzung_uebersicht(integer, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_weg(text, integer, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_kunden(integer, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_headhunter(integer, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_suche(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_nutzung_zeitleiste(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_nutzung_uebersicht(integer, boolean),
                         public.admin_nutzung_weg(text, integer, boolean),
                         public.admin_nutzung_kunden(integer, boolean),
                         public.admin_nutzung_headhunter(integer, boolean),
                         public.admin_nutzung_suche(text, boolean),
                         public.admin_nutzung_zeitleiste(text, uuid)
  TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Nächtlicher Lauf: einmal pro Nacht, 02:15 Uhr deutscher Winterzeit
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('nutzung-aktive-tage') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nutzung-aktive-tage');
    PERFORM cron.schedule('nutzung-aktive-tage', '15 1 * * *', 'select public.nutzung_aktive_tage_erfassen()');
  END IF;
END $$;
