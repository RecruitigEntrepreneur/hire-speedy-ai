-- Zentrale (Admin › Heute), 09.12.2026
-- Eigene Aufgaben, Meilensteine und Einträge ohne automatische Quelle (Telefon, LinkedIn, Kasse)
-- sowie zwei Abfragen: Kennzahlen je Tag aus den Plattform-Tabellen und offene Vorgänge.
-- Nur für Admins. Keine Daten in dieser Datei.

-- 1. Aufgaben ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.zentrale_aufgaben (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titel text NOT NULL CHECK (length(btrim(titel)) BETWEEN 1 AND 200),
  notiz text,
  faellig_am date,
  zustand text NOT NULL DEFAULT 'offen' CHECK (zustand IN ('offen', 'wartet', 'erledigt')),
  wartet_auf text,
  quelle text NOT NULL DEFAULT 'hand' CHECK (quelle IN ('hand', 'vorschlag', 'meilenstein')),
  erledigt_am timestamptz,
  angelegt_von uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zentrale_aufgaben_offen ON public.zentrale_aufgaben (zustand, faellig_am);

-- 2. Meilensteine (die Liste kommt aus dem Forecast, hier steht nur der Stand) --
CREATE TABLE IF NOT EXISTS public.zentrale_meilensteine (
  schluessel text PRIMARY KEY CHECK (schluessel ~ '^[a-z0-9_]{2,40}$'),
  zustand text NOT NULL DEFAULT 'offen' CHECK (zustand IN ('offen', 'laeuft', 'gesperrt', 'erledigt')),
  notiz text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Einträge je Tag: von Hand oder aus dem Akquise-CRM ------------------------
CREATE TABLE IF NOT EXISTS public.zentrale_eintraege (
  tag date NOT NULL,
  kennzahl text NOT NULL CHECK (kennzahl ~ '^[A-Za-z]{2,30}$'),
  quelle text NOT NULL DEFAULT 'hand' CHECK (quelle IN ('hand', 'crm')),
  wert numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tag, kennzahl, quelle)
);

GRANT ALL ON public.zentrale_aufgaben, public.zentrale_meilensteine, public.zentrale_eintraege TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.zentrale_aufgaben, public.zentrale_meilensteine, public.zentrale_eintraege TO authenticated;

ALTER TABLE public.zentrale_aufgaben ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zentrale_meilensteine ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zentrale_eintraege ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins verwalten Zentrale-Aufgaben" ON public.zentrale_aufgaben;
CREATE POLICY "Admins verwalten Zentrale-Aufgaben" ON public.zentrale_aufgaben FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins verwalten Zentrale-Meilensteine" ON public.zentrale_meilensteine;
CREATE POLICY "Admins verwalten Zentrale-Meilensteine" ON public.zentrale_meilensteine FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins verwalten Zentrale-Einträge" ON public.zentrale_eintraege;
CREATE POLICY "Admins verwalten Zentrale-Einträge" ON public.zentrale_eintraege FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 4. Von Hand hochzählen (ein Klick = eine Anweisung, kein Lesen-dann-Schreiben) --
CREATE OR REPLACE FUNCTION public.admin_zentrale_zaehlen(p_tag date, p_kennzahl text, p_delta numeric, p_setzen boolean DEFAULT false)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v numeric;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_tag IS NULL OR p_tag > (now() AT TIME ZONE 'Europe/Berlin')::date + 1 THEN RAISE EXCEPTION 'Tag liegt in der Zukunft'; END IF;
  INSERT INTO public.zentrale_eintraege AS e (tag, kennzahl, quelle, wert)
  VALUES (p_tag, p_kennzahl, 'hand', greatest(0, coalesce(p_delta, 0)))
  ON CONFLICT (tag, kennzahl, quelle) DO UPDATE
    SET wert = CASE WHEN p_setzen THEN greatest(0, coalesce(p_delta, 0)) ELSE greatest(0, e.wert + coalesce(p_delta, 0)) END,
        updated_at = now()
  RETURNING wert INTO v;
  RETURN v;
END $$;

-- 5. Kennzahlen je Tag aus den Plattform-Tabellen -------------------------------
-- Tage nach deutscher Zeit. Test-Konten zählen nur mit p_tests = true.
CREATE OR REPLACE FUNCTION public.admin_zentrale_zahlen(p_von date, p_bis date, p_tests boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v jsonb;
  v_demo jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_von IS NULL OR p_bis IS NULL OR p_bis < p_von OR p_bis - p_von > 1900 THEN RAISE EXCEPTION 'Zeitraum ungültig'; END IF;

  -- Erstgespräche aus gebuchten Demo-Terminen, die schon stattgefunden haben (Tabelle kam mit Auftrag 69–72).
  IF to_regclass('public.demo_bookings') IS NOT NULL THEN
    EXECUTE $q$
      SELECT coalesce(jsonb_agg(jsonb_build_object('tag', t, 'kennzahl', 'fMeetings', 'wert', n)), '[]'::jsonb) FROM (
        SELECT (b.starts_at AT TIME ZONE 'Europe/Berlin')::date AS t, count(*) AS n
          FROM public.demo_bookings b
         WHERE b.status = 'booked' AND b.starts_at < now()
           AND (b.starts_at AT TIME ZONE 'Europe/Berlin')::date BETWEEN $1 AND $2
           AND ($3 OR NOT (public.nutzung_ist_testtext(b.company) OR public.nutzung_ist_testtext(b.email) OR public.nutzung_ist_testtext(b.name)))
         GROUP BY 1) x
    $q$ INTO v_demo USING p_von, p_bis, p_tests;
  END IF;

  WITH zeilen AS (
    -- Kunde hat den Rahmenvertrag unterschrieben
    SELECT (f.customer_signed_at AT TIME ZONE 'Europe/Berlin')::date AS tag, 'newClients'::text AS kennzahl, count(*)::numeric AS wert
      FROM public.client_framework_agreements f
     WHERE f.customer_signed_at IS NOT NULL AND f.status NOT IN ('voided', 'declined')
       AND (p_tests OR NOT (coalesce(public.nutzung_person_test(f.client_user_id), false) OR public.nutzung_ist_testtext(f.customer_signer_email)))
     GROUP BY 1
    UNION ALL
    -- Headhunter hat seinen Vertrag unterschrieben
    SELECT (e.recruiter_signed_at AT TIME ZONE 'Europe/Berlin')::date, 'hhSigned', count(*)
      FROM public.recruiter_contract_envelopes e JOIN public.recruiter_onboarding_cases c ON c.id = e.case_id
     WHERE e.recruiter_signed_at IS NOT NULL AND e.state NOT IN ('declined', 'voided')
       AND (p_tests OR NOT (coalesce(public.nutzung_person_test(c.claimed_by), false) OR public.nutzung_ist_testtext(c.email)))
     GROUP BY 1
    UNION ALL
    -- Headhunter wird aktiv: seine erste Vorstellung überhaupt
    SELECT (x.erste AT TIME ZONE 'Europe/Berlin')::date, 'hhNewTotal', count(*)
      FROM (SELECT s.recruiter_id, min(s.submitted_at) AS erste FROM public.submissions s GROUP BY s.recruiter_id) x
     WHERE (p_tests OR NOT public.nutzung_person_test(x.recruiter_id))
     GROUP BY 1
    UNION ALL
    -- Stelle freigegeben
    SELECT (j.approved_at AT TIME ZONE 'Europe/Berlin')::date, 'newJobs', count(*)
      FROM public.jobs j
     WHERE j.approved_at IS NOT NULL
       AND (p_tests OR NOT (public.nutzung_person_test(j.client_id) OR public.nutzung_ist_testtext(j.company_name)))
     GROUP BY 1
    UNION ALL
    -- Vorstellungen
    SELECT (s.submitted_at AT TIME ZONE 'Europe/Berlin')::date, 'subs', count(*)
      FROM public.submissions s JOIN public.jobs j ON j.id = s.job_id
     WHERE (p_tests OR NOT (public.nutzung_person_test(s.recruiter_id) OR public.nutzung_person_test(j.client_id) OR public.nutzung_ist_testtext(j.company_name)))
     GROUP BY 1
    UNION ALL
    -- Interviews, die stattgefunden haben (gleiche Regel wie im Interview-Dienst)
    SELECT (i.scheduled_at AT TIME ZONE 'Europe/Berlin')::date, 'interviews', count(*)
      FROM public.interviews i JOIN public.submissions s ON s.id = i.submission_id JOIN public.jobs j ON j.id = s.job_id
     WHERE i.scheduled_at IS NOT NULL
       AND (i.status = 'completed' OR (i.status = 'scheduled' AND i.scheduled_at + make_interval(mins => coalesce(i.duration_minutes, 60)) < now()))
       AND (p_tests OR NOT (public.nutzung_person_test(s.recruiter_id) OR public.nutzung_person_test(j.client_id) OR public.nutzung_ist_testtext(j.company_name)))
     GROUP BY 1
    UNION ALL
    -- Besetzungen (Arbeitsvertrag verbindlich), ohne stornierte und ohne Nachbesetzungen
    SELECT (p.created_at AT TIME ZONE 'Europe/Berlin')::date, 'hires', count(*)
      FROM public.placements p JOIN public.submissions s ON s.id = p.submission_id JOIN public.jobs j ON j.id = s.job_id
     WHERE p.placement_state <> 'cancelled' AND p.replaces_placement_id IS NULL
       AND (p_tests OR NOT (public.nutzung_person_test(s.recruiter_id) OR public.nutzung_person_test(j.client_id) OR public.nutzung_ist_testtext(j.company_name)))
     GROUP BY 1
    UNION ALL
    -- Nettoumsatz: der Matchunt-Anteil der Besetzung in Euro
    SELECT (p.created_at AT TIME ZONE 'Europe/Berlin')::date, 'revenue', coalesce(sum(coalesce(p.matchunt_cents / 100.0, p.platform_fee, 0)), 0)
      FROM public.placements p JOIN public.submissions s ON s.id = p.submission_id JOIN public.jobs j ON j.id = s.job_id
     WHERE p.placement_state <> 'cancelled' AND p.replaces_placement_id IS NULL
       AND (p_tests OR NOT (public.nutzung_person_test(s.recruiter_id) OR public.nutzung_person_test(j.client_id) OR public.nutzung_ist_testtext(j.company_name)))
     GROUP BY 1
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('tag', z.tag, 'kennzahl', z.kennzahl, 'wert', z.wert)), '[]'::jsonb)
    INTO v FROM zeilen z WHERE z.tag BETWEEN p_von AND p_bis;

  RETURN jsonb_build_object('stand', now(), 'zeilen', v || v_demo);
END $$;

-- 6. Offene Vorgänge für „Jetzt dran“ --------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_zentrale_offen()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  WITH q AS (
    SELECT 'stellen'::text AS art, count(*) AS anzahl, min(coalesce(j.submitted_at, j.created_at)) AS seit
      FROM public.jobs j WHERE j.status IN ('pending_approval', 'pending_client_terms')
    UNION ALL
    SELECT 'aufnahmen', count(*), min(coalesce(d.submitted_at, d.created_at))
      FROM public.intake_drafts d WHERE d.review_state = 'pending_admin'
    UNION ALL
    SELECT 'kundenvertraege', count(*), min(f.customer_signed_at)
      FROM public.client_framework_agreements f WHERE f.status = 'customer_signed' AND f.countersigned_at IS NULL
    UNION ALL
    SELECT 'headhunter_pruefen', count(*), min(c.updated_at)
      FROM public.recruiter_onboarding_cases c WHERE c.state = 'review' AND c.revoked_at IS NULL
    UNION ALL
    SELECT 'headhunter_zeichnen', count(*), min(e.recruiter_signed_at)
      FROM public.recruiter_contract_envelopes e WHERE e.state = 'sent' AND e.recruiter_signed_at IS NOT NULL AND e.countersigned_at IS NULL
    UNION ALL
    SELECT 'rechnungen', count(*), min(i.created_at)
      FROM public.invoices i WHERE i.status = 'draft'
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('art', q.art, 'anzahl', q.anzahl, 'seit', q.seit)) FILTER (WHERE q.anzahl > 0), '[]'::jsonb) INTO v FROM q;
  RETURN v;
END $$;

REVOKE ALL ON FUNCTION public.admin_zentrale_zaehlen(date, text, numeric, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_zentrale_zahlen(date, date, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_zentrale_offen() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_zentrale_zaehlen(date, text, numeric, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_zentrale_zahlen(date, date, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_zentrale_offen() TO authenticated, service_role;
