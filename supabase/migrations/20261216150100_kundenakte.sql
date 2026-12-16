-- Kundenakte (Admin › Kunden › Akte), 10.12.2026
-- 1. Notizen je Firma (bisher gab es nur eine Notiz am einzelnen Konto).
-- 2. Eine Abfrage, die alles zu einer Firma liefert: Aufnahmen, Stellen, Verträge,
--    Rechnungen, Personen, Notizen. Kopf und Verlauf kommen weiter aus admin_nutzung_zeitleiste.
-- 3. Pausieren und Fortsetzen je Firma: mit Grund, über alle Konten der Firma, und ohne
--    Pausen aus „Zusammenarbeit“ (cooperation_paused_at) aufzuheben.
-- Nur für Admins. Keine Daten in dieser Datei.

-- 1. Notizen ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_kunden_notizen (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kunde_id uuid NOT NULL,
  text text NOT NULL CHECK (length(btrim(text)) BETWEEN 1 AND 4000),
  angelegt_von uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_kunden_notizen_kunde ON public.admin_kunden_notizen (kunde_id, created_at DESC);

GRANT ALL ON public.admin_kunden_notizen TO service_role;
GRANT SELECT, INSERT, DELETE ON public.admin_kunden_notizen TO authenticated;

ALTER TABLE public.admin_kunden_notizen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins verwalten Kunden-Notizen" ON public.admin_kunden_notizen;
CREATE POLICY "Admins verwalten Kunden-Notizen" ON public.admin_kunden_notizen FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 2. Alles zu einer Firma -------------------------------------------------------
-- p_id ist die Firmen-ID oder die Benutzer-ID eines Kontos; beides führt zur Firma.
CREATE OR REPLACE FUNCTION public.admin_kunde_akte(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_kid uuid;
  v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  v_kid := public.nutzung_kunde_von(p_id);

  WITH pers AS (SELECT x AS uid FROM public.nutzung_kunde_personen(v_kid) x),
  org AS (SELECT o.* FROM public.organizations o WHERE o.id = v_kid),
  jb AS (
    SELECT j.* FROM public.jobs j
     WHERE coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) = v_kid
  ),
  dr AS (
    SELECT d.* FROM public.intake_drafts d
     WHERE d.organization_id = v_kid OR d.matched_organization_id = v_kid
        OR d.client_user_id IN (SELECT uid FROM pers)
  ),
  vt AS (
    SELECT f.* FROM public.client_framework_agreements f
     WHERE f.organization_id = v_kid OR f.client_user_id IN (SELECT uid FROM pers)
        OR f.origin_draft_id IN (SELECT dr.id FROM dr)
  ),
  re AS (
    SELECT i.* FROM public.invoices i
     WHERE i.client_id IN (SELECT uid FROM pers) OR i.job_id IN (SELECT jb.id FROM jb)
  ),
  ansicht AS (
    SELECT DISTINCT a.entity_id AS sid FROM public.activity_logs a
     WHERE a.action = 'candidate_profile_viewed' AND a.entity_type = 'submission'
       AND NOT public.has_role(a.user_id, 'admin')
  )
  SELECT jsonb_build_object(
    'id', v_kid,
    'ist_firma', EXISTS (SELECT 1 FROM org),
    'name', coalesce((SELECT nullif(o.name, '') FROM org o),
                     (SELECT coalesce(nullif(p.company_name, ''), nullif(p.full_name, ''), p.email) FROM public.profiles p WHERE p.user_id = v_kid)),
    'domain', (SELECT o.primary_domain FROM org o),
    'angelegt', coalesce((SELECT o.created_at FROM org o), (SELECT p.created_at FROM public.profiles p WHERE p.user_id = v_kid)),
    'ist_test', coalesce((SELECT s.ist_test FROM public.nutzung_kunden_stamm() s WHERE s.kunde_id = v_kid), false),
    'paket', (SELECT vt.package_key FROM vt WHERE vt.package_key IS NOT NULL
               ORDER BY (vt.status = 'active') DESC, vt.created_at DESC LIMIT 1),
    'aufnahmen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', dr.id, 'titel', nullif(dr.title, ''), 'vertragsart', dr.contract_type,
               'zustand', dr.review_state, 'schritt', public.nutzung_aufnahme_schritt(dr),
               'quelle', public.nutzung_aufnahme_quelle(dr),
               'begonnen', dr.created_at, 'zuletzt', dr.last_activity_at, 'abgeschickt', dr.submitted_at,
               'angenommen', dr.accepted_at, 'abgelehnt', dr.rejected_at, 'ablehngrund', dr.rejection_reason,
               'paket', dr.selected_package_key, 'vollstaendig', dr.completeness, 'job_id', dr.job_id,
               'kontakt', nullif(dr.contact_name, '')) ORDER BY dr.created_at DESC)
        FROM dr), '[]'::jsonb),
    'stellen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', jb.id, 'titel', jb.title, 'status', jb.status,
               -- Ein Zustand für alle Seiten: Pause schlägt „live“, egal woher sie kommt.
               'zustand', CASE
                 WHEN jb.status = 'filled' THEN 'besetzt'
                 WHEN jb.status = 'closed' THEN 'geschlossen'
                 WHEN jb.cooperation_paused_at IS NOT NULL THEN 'ruht'
                 WHEN jb.status = 'paused' OR (jb.status = 'published' AND jb.paused_at IS NOT NULL) THEN 'pausiert'
                 WHEN jb.status = 'published' THEN 'live'
                 WHEN jb.status IN ('pending_approval', 'pending_client_terms', 'pending_client_approval') THEN 'wartet'
                 ELSE 'entwurf' END,
               'angelegt', jb.created_at, 'live_seit', jb.approved_at,
               'pausiert_seit', coalesce(jb.cooperation_paused_at, jb.paused_at), 'pausiert_bis', jb.pause_until, 'pause_grund', jb.pause_reason,
               'geschlossen_am', jb.closed_at, 'ort', jb.location,
               'gehalt_von', jb.salary_min, 'gehalt_bis', jb.salary_max,
               'headhunter', (SELECT count(DISTINCT r.recruiter_id) FROM public.recruiter_job_activations r WHERE r.job_id = jb.id),
               'vorstellungen', (SELECT count(*) FROM public.submissions s WHERE s.job_id = jb.id AND s.submitted_at IS NOT NULL),
               'ungesehen', (SELECT count(*) FROM public.submissions s
                              WHERE s.job_id = jb.id AND s.stage IN ('submitted', 'in_review') AND s.submitted_at IS NOT NULL
                                AND NOT EXISTS (SELECT 1 FROM ansicht a WHERE a.sid = s.id)),
               'interviews', (SELECT count(*) FROM public.interviews i JOIN public.submissions s ON s.id = i.submission_id WHERE s.job_id = jb.id),
               'besetzungen', (SELECT count(*) FROM public.placements pl JOIN public.submissions s ON s.id = pl.submission_id WHERE s.job_id = jb.id)
             ) ORDER BY jb.created_at DESC)
        FROM jb), '[]'::jsonb),
    'vertraege', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', vt.id, 'nummer', vt.agreement_number, 'status', vt.status, 'version', vt.version,
               'paket', vt.package_key, 'angelegt', vt.created_at, 'verschickt', vt.envelope_sent_at,
               'unterschrieben', vt.customer_signed_at, 'unterzeichner', nullif(vt.customer_signer_name, ''),
               'gegengezeichnet', vt.countersigned_at, 'gegenzeichner', nullif(vt.countersigner_name, ''),
               'abgelehnt', vt.declined_at, 'laeuft_ab', vt.expires_at, 'beendet', vt.terminated_at,
               'hat_dokument', coalesce(vt.signed_document_path, vt.document_path) IS NOT NULL) ORDER BY vt.created_at DESC)
        FROM vt), '[]'::jsonb),
    'rechnungen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', re.id, 'nummer', re.invoice_number, 'art', re.invoice_type, 'status', re.status,
               'betrag_cents', coalesce(re.total_amount_cents, round(re.total_amount * 100)::bigint),
               'bezahlt_cents', coalesce(re.paid_amount_cents, 0),
               'ausgestellt', re.issued_at, 'faellig', re.due_date, 'verschickt', re.sent_at, 'bezahlt_am', re.paid_at,
               'mahnstufe', coalesce(re.dunning_level, 0), 'storniert', re.cancelled_at,
               'stelle', (SELECT jb.title FROM jb WHERE jb.id = re.job_id)) ORDER BY coalesce(re.issued_at, re.created_at::date) DESC, re.created_at DESC)
        FROM re), '[]'::jsonb),
    'personen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'user_id', pe.uid,
               'name', nullif(p.full_name, ''), 'email', p.email, 'telefon', nullif(p.phone, ''),
               'funktion', nullif(p.role_title, ''),
               'inhaber', EXISTS (SELECT 1 FROM org o WHERE o.owner_id = pe.uid) OR NOT EXISTS (SELECT 1 FROM org),
               'rolle', (SELECT m.role FROM public.organization_members m WHERE m.organization_id = v_kid AND m.user_id = pe.uid LIMIT 1),
               'gesperrt', NOT EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = pe.uid AND ur.role::text = 'client'),
               'dabei_seit', coalesce((SELECT m.joined_at FROM public.organization_members m WHERE m.organization_id = v_kid AND m.user_id = pe.uid LIMIT 1), p.created_at),
               'zuletzt', (SELECT u.last_sign_in_at FROM auth.users u WHERE u.id = pe.uid),
               'notiz', nullif(p.internal_notes, '')) ORDER BY p.created_at)
        FROM pers pe LEFT JOIN public.profiles p ON p.user_id = pe.uid), '[]'::jsonb),
    'notizen', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', n.id, 'text', n.text, 'am', n.created_at,
               'von', (SELECT coalesce(nullif(p.full_name, ''), p.email) FROM public.profiles p WHERE p.user_id = n.angelegt_von)) ORDER BY n.created_at DESC)
        FROM public.admin_kunden_notizen n WHERE n.kunde_id = v_kid), '[]'::jsonb)
  ) INTO v;
  RETURN v;
END $$;

-- 3. Pausieren und Fortsetzen je Firma -------------------------------------------
-- Pausiert wird wie bei der Pause durch den Kunden: Status bleibt 'published', paused_at ist gesetzt.
CREATE OR REPLACE FUNCTION public.admin_kunde_stellen_pausieren(p_id uuid, p_grund text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_kid uuid := public.nutzung_kunde_von(p_id);
  v_n integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  IF length(btrim(coalesce(p_grund, ''))) < 3 THEN RAISE EXCEPTION 'Bitte einen Grund angeben.'; END IF;

  UPDATE public.jobs j
     SET paused_at = now(), pause_until = NULL, pause_reason = 'Matchunt: ' || left(btrim(p_grund), 300)
   WHERE coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) = v_kid
     AND j.status = 'published' AND j.paused_at IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT;

  INSERT INTO public.activity_logs (user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'admin_kunde_stellen_pausiert', 'kunde', v_kid,
          jsonb_build_object('grund', left(btrim(p_grund), 300), 'anzahl', v_n));
  RETURN v_n;
END $$;

-- Hebt nur Pausen auf, bei denen der Status 'published' geblieben ist. Stellen, die über
-- „Zusammenarbeit“ ruhen (Status 'paused', cooperation_paused_at), bleiben unberührt.
CREATE OR REPLACE FUNCTION public.admin_kunde_stellen_fortsetzen(p_id uuid, p_grund text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_kid uuid := public.nutzung_kunde_von(p_id);
  v_n integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  IF length(btrim(coalesce(p_grund, ''))) < 3 THEN RAISE EXCEPTION 'Bitte einen Grund angeben.'; END IF;

  UPDATE public.jobs j
     SET paused_at = NULL, pause_until = NULL, pause_reason = NULL, pause_reminder_sent_at = NULL
   WHERE coalesce(j.organization_id, public.nutzung_kunde_von(j.client_id)) = v_kid
     AND j.status = 'published' AND j.paused_at IS NOT NULL AND j.cooperation_paused_at IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT;

  INSERT INTO public.activity_logs (user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'admin_kunde_stellen_fortgesetzt', 'kunde', v_kid,
          jsonb_build_object('grund', left(btrim(p_grund), 300), 'anzahl', v_n));
  RETURN v_n;
END $$;

REVOKE ALL ON FUNCTION public.admin_kunde_akte(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_kunde_stellen_pausieren(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_kunde_stellen_fortsetzen(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_kunde_akte(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_kunde_stellen_pausieren(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_kunde_stellen_fortsetzen(uuid, text) TO authenticated, service_role;
