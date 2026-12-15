-- Einmalige Bereinigung (Lovable-Auftrag Nr. 86, 03.12.2026): zwei Testkonten restlos löschen, damit sie sich neu
-- registrieren und den Ablauf von vorn testen können:
--   * Headhunter „Greeners“            (877cabe7-e858-423f-ba7f-911a03c2a8f4)
--   * Kunde „Kanna Medics GmbH“         (e648153a-b7b5-4989-aecb-58a7917555c0,
--                                        Firma 7dd3982f-7f02-409a-8d3c-4f2231f11212)
--
-- Vorgehen: Alle Zeilen einsammeln, die einem der Konten oder der Firma gehören, und dann
-- alles, was auf diese Zeilen verweist (Fremdschlüssel und Verweisspalten wie job_id,
-- candidate_id, entity_id …). Verweise aus fremden Zeilen, die erhalten bleiben, werden
-- geleert. Feedback-Tickets bleiben erhalten und werden nur vom Konto gelöst.
--
-- Sicherungen: Das Skript bricht ab und ändert NICHTS, wenn es Firmen, Stellen, Kandidaten,
-- Einreichungen oder Rollen anderer Nutzer treffen würde, eine nicht-Entwurfs-Rechnung
-- löschen würde oder am Ende ein verwaister Verweis übrig bliebe.
-- Ohne Wirkung, wenn die Konten nicht (mehr) existieren (lokale Datenbanken, zweiter Lauf).

DO $bereinigung$
DECLARE
  v_users uuid[] := ARRAY['877cabe7-e858-423f-ba7f-911a03c2a8f4',
                          'e648153a-b7b5-4989-aecb-58a7917555c0']::uuid[];
  v_orgs  uuid[] := ARRAY['7dd3982f-7f02-409a-8d3c-4f2231f11212']::uuid[];
  -- Spalten, deren Treffer die ganze Zeile löschen (Besitz oder Elternzeile).
  v_delete_cols text[] := ARRAY[
    'id','user_id','recruiter_id','client_id','owner_id','owner_user_id','client_user_id',
    'host_user_id','organizer_user_id','matched_client_user_id','company_signer_user_id',
    'recruiter_client_user_id','created_by','uploaded_by',
    'organization_id','matched_organization_id','job_id','candidate_id','submission_id',
    'related_submission_id','interview_id','offer_id','placement_id','invoice_id',
    'intake_draft_id','draft_id','mandate_id','contract_id','entity_id','subject_id','related_id'];
  -- Tabellen, deren Zeilen erhalten bleiben; Verweise auf die Konten werden nur geleert.
  v_keep text[] := ARRAY['product_feedback'];
  v_emails text[];
  r record;
  v_n bigint;
  v_added bigint;
  v_round int := 0;
  v_total bigint;
  v_report text;
  v_nulled text := '';
  v_cond text;
  v_notnull text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = ANY (v_users)) THEN
    RAISE NOTICE 'Bereinigung Testkonten: Konten nicht vorhanden, nichts zu tun.';
    RETURN;
  END IF;

  SELECT coalesce(array_agg(lower(email)), '{}') INTO v_emails
  FROM auth.users WHERE id = ANY (v_users) AND email IS NOT NULL;

  -- Alle uuid-Spalten der öffentlichen Tabellen; „loescht“ = ein Treffer löscht die Zeile.
  CREATE TEMP TABLE zz_cols (tbl regclass, tname text, col text, pflicht boolean, loescht boolean)
    ON COMMIT DROP;
  INSERT INTO zz_cols
  SELECT c.oid::regclass, c.relname, a.attname, a.attnotnull,
         a.attname = ANY (v_delete_cols)
         OR a.attnotnull
         OR EXISTS (SELECT 1 FROM pg_constraint k
                    WHERE k.conrelid = c.oid AND k.contype = 'f'
                      AND k.confdeltype IN ('a', 'r', 'c') AND a.attnum = ANY (k.conkey))
  FROM pg_class c
  JOIN pg_attribute a ON a.attrelid = c.oid
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
    AND a.attnum > 0 AND NOT a.attisdropped AND a.atttypid = 'uuid'::regtype;

  CREATE TEMP TABLE zz_ids (id uuid PRIMARY KEY) ON COMMIT DROP;
  INSERT INTO zz_ids SELECT DISTINCT unnest(v_users || v_orgs);

  CREATE TEMP TABLE zz_ziel (tbl regclass NOT NULL, rid tid NOT NULL, PRIMARY KEY (tbl, rid))
    ON COMMIT DROP;

  -- Startpunkte über die E-Mail-Adressen der Konten (z. B. Onboarding-Vorgänge, Mail-Protokoll).
  FOR r IN
    SELECT c.oid::regclass AS tbl, c.relname AS tname, a.attname AS col
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
      AND a.attnum > 0 AND NOT a.attisdropped
      AND format_type(a.atttypid, NULL) IN ('text', 'character varying')
      AND (a.attname = 'email' OR a.attname LIKE '%\_email')
      AND c.relname <> ALL (v_keep)
  LOOP
    EXECUTE format(
      'INSERT INTO zz_ziel SELECT $1, t.ctid FROM public.%I t WHERE lower(t.%I) = ANY ($2) '
      'ON CONFLICT DO NOTHING', r.tname, r.col)
      USING r.tbl, v_emails;
  END LOOP;

  -- Hülle bilden: Ids der Zielzeilen sammeln, dann alle Zeilen hinzunehmen, die darauf verweisen.
  LOOP
    v_round := v_round + 1;
    IF v_round > 30 THEN
      RAISE EXCEPTION 'Bereinigung abgebrochen: Verweiskette endet nicht.';
    END IF;

    FOR r IN
      SELECT DISTINCT z.tbl, c.relname AS tname
      FROM zz_ziel z JOIN pg_class c ON c.oid = z.tbl
      WHERE EXISTS (SELECT 1 FROM pg_attribute a
                    WHERE a.attrelid = z.tbl AND a.attname = 'id' AND a.atttypid = 'uuid'::regtype)
    LOOP
      EXECUTE format(
        'INSERT INTO zz_ids SELECT t.id FROM public.%I t '
        'WHERE t.ctid = ANY (ARRAY(SELECT rid FROM zz_ziel WHERE tbl = $1)) ON CONFLICT DO NOTHING',
        r.tname)
        USING r.tbl;
    END LOOP;

    v_added := 0;
    FOR r IN SELECT * FROM zz_cols WHERE loescht AND tname <> ALL (v_keep) LOOP
      EXECUTE format(
        'INSERT INTO zz_ziel SELECT $1, t.ctid FROM public.%I t '
        'WHERE t.%I IN (SELECT id FROM zz_ids) ON CONFLICT DO NOTHING', r.tname, r.col)
        USING r.tbl;
      GET DIAGNOSTICS v_n = ROW_COUNT;
      v_added := v_added + v_n;
    END LOOP;

    EXIT WHEN v_added = 0;
  END LOOP;

  -- Mail-Protokoll an die Adressen der gelöschten Kandidaten (nur Adressen, die sonst niemand nutzt).
  IF to_regclass('public.email_events') IS NOT NULL AND to_regclass('public.candidates') IS NOT NULL THEN
    INSERT INTO zz_ziel
    SELECT 'public.email_events'::regclass, e.ctid
    FROM public.email_events e
    WHERE lower(e.to_email) IN (
            SELECT lower(c.email) FROM public.candidates c
            WHERE c.ctid = ANY (ARRAY(SELECT rid FROM zz_ziel WHERE tbl = 'public.candidates'::regclass))
              AND c.email IS NOT NULL)
      AND lower(e.to_email) NOT IN (
            SELECT lower(c.email) FROM public.candidates c
            WHERE c.ctid <> ALL (ARRAY(SELECT rid FROM zz_ziel WHERE tbl = 'public.candidates'::regclass))
              AND c.email IS NOT NULL)
      AND lower(e.to_email) NOT IN (
            SELECT lower(u.email) FROM auth.users u
            WHERE u.id <> ALL (v_users) AND u.email IS NOT NULL)
    ON CONFLICT DO NOTHING;
  END IF;

  -- Sicherungen: Zielzeilen in diesen Tabellen müssen zu den beiden Konten gehören.
  FOR r IN
    SELECT * FROM (VALUES
      ('organizations',               'id = ANY ($2)'),
      ('profiles',                    'user_id = ANY ($1)'),
      ('user_roles',                  'user_id = ANY ($1)'),
      ('organization_members',        'organization_id = ANY ($2) OR user_id = ANY ($1)'),
      ('jobs',                        'organization_id = ANY ($2) OR client_id = ANY ($1)'),
      ('candidates',                  'recruiter_id = ANY ($1)'),
      ('submissions',                 'recruiter_id = ANY ($1) OR job_id IN (SELECT j.id FROM public.jobs j WHERE j.organization_id = ANY ($2) OR j.client_id = ANY ($1))'),
      ('invoices',                    'status = ''draft'''),
      ('client_companies',            'organization_id = ANY ($2)'),
      ('client_framework_agreements', 'organization_id = ANY ($2)'),
      ('commercial_mandates',         'organization_id = ANY ($2)'),
      ('intake_drafts',               'organization_id = ANY ($2) OR client_user_id = ANY ($1)')
    ) AS v(t, ok)
  LOOP
    IF to_regclass('public.' || r.t) IS NULL THEN
      CONTINUE;
    END IF;
    EXECUTE format(
      'SELECT count(*) FROM public.%I WHERE ctid = ANY (ARRAY(SELECT rid FROM zz_ziel WHERE tbl = $3)) '
      'AND NOT coalesce((%s), false)', r.t, r.ok)
      INTO v_n
      USING v_users, v_orgs, ('public.' || r.t)::regclass;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'Bereinigung abgebrochen: % Zeile(n) in % gehören nicht zu den beiden Testkonten.', v_n, r.t;
    END IF;
  END LOOP;

  SELECT sum(n), string_agg(format('%s %s', t, n), ', ' ORDER BY n DESC, t)
  INTO v_total, v_report
  FROM (SELECT c.relname AS t, count(*) AS n
        FROM zz_ziel z JOIN pg_class c ON c.oid = z.tbl GROUP BY c.relname) s;

  IF v_total > 6000 THEN
    RAISE EXCEPTION 'Bereinigung abgebrochen: % Zeilen wären betroffen, erwartet unter 6000.', v_total;
  END IF;
  RAISE NOTICE 'Bereinigung Testkonten: % Zeilen werden gelöscht: %', v_total, v_report;

  -- Ab hier ohne Trigger und Fremdschlüssel-Automatik: Wächter und Protokoll-Trigger sollen
  -- weder blockieren noch Kopien der gelöschten Zeilen anlegen. Die Vollständigkeit prüft
  -- unten die Verwaisungsprüfung.
  SET LOCAL session_replication_role = replica;

  -- Verweise aus Zeilen, die bleiben, leeren.
  FOR r IN SELECT * FROM zz_cols WHERE NOT loescht OR tname = ANY (v_keep) LOOP
    IF r.pflicht THEN
      EXECUTE format(
        'SELECT count(*) FROM public.%I t WHERE t.%I IN (SELECT id FROM zz_ids) '
        'AND t.ctid <> ALL (ARRAY(SELECT rid FROM zz_ziel WHERE tbl = $1))', r.tname, r.col)
        INTO v_n USING r.tbl;
      IF v_n > 0 THEN
        RAISE EXCEPTION 'Bereinigung abgebrochen: %.% verweist % mal auf die Konten und darf nicht leer sein.', r.tname, r.col, v_n;
      END IF;
      CONTINUE;
    END IF;
    EXECUTE format(
      'UPDATE public.%I t SET %I = NULL WHERE t.%I IN (SELECT id FROM zz_ids) '
      'AND t.ctid <> ALL (ARRAY(SELECT rid FROM zz_ziel WHERE tbl = $1))', r.tname, r.col, r.col)
      USING r.tbl;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    IF v_n > 0 THEN
      v_nulled := v_nulled || format('%s.%s %s, ', r.tname, r.col, v_n);
    END IF;
  END LOOP;
  RAISE NOTICE 'Bereinigung Testkonten: geleerte Verweise in Zeilen, die bleiben: %',
    coalesce(nullif(v_nulled, ''), 'keine');

  -- Löschen.
  FOR r IN SELECT DISTINCT z.tbl, c.relname AS tname FROM zz_ziel z JOIN pg_class c ON c.oid = z.tbl LOOP
    EXECUTE format(
      'DELETE FROM public.%I t WHERE t.ctid = ANY (ARRAY(SELECT rid FROM zz_ziel WHERE tbl = $1))',
      r.tname)
      USING r.tbl;
  END LOOP;

  SET LOCAL session_replication_role = origin;

  -- Anmeldekonten löschen (Identitäten, Sitzungen usw. gehen per Kaskade mit).
  DELETE FROM auth.users WHERE id = ANY (v_users);

  -- Verwaisungsprüfung: kein Fremdschlüssel darf auf eine gelöschte Zeile zeigen.
  FOR r IN
    SELECT k.conname, k.conrelid, k.confrelid, k.conkey, k.confkey,
           cc.relname AS child, pn.nspname AS parent_ns, pc.relname AS parent
    FROM pg_constraint k
    JOIN pg_class cc ON cc.oid = k.conrelid
    JOIN pg_class pc ON pc.oid = k.confrelid
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace
    WHERE k.contype = 'f' AND cc.relnamespace = 'public'::regnamespace
      AND k.confrelid IN (SELECT DISTINCT tbl FROM zz_ziel)
  LOOP
    SELECT string_agg(format('c.%I = p.%I', ca.attname, pa.attname), ' AND '),
           string_agg(format('c.%I IS NOT NULL', ca.attname), ' AND ')
    INTO v_cond, v_notnull
    FROM unnest(r.conkey, r.confkey) AS x(ck, pk)
    JOIN pg_attribute ca ON ca.attrelid = r.conrelid AND ca.attnum = x.ck
    JOIN pg_attribute pa ON pa.attrelid = r.confrelid AND pa.attnum = x.pk;

    EXECUTE format(
      'SELECT count(*) FROM public.%I c WHERE %s AND NOT EXISTS (SELECT 1 FROM %I.%I p WHERE %s)',
      r.child, v_notnull, r.parent_ns, r.parent, v_cond)
      INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'Bereinigung abgebrochen: % verwaiste Zeile(n) in % (%).', v_n, r.child, r.conname;
    END IF;
  END LOOP;

  RAISE NOTICE 'Bereinigung Testkonten: fertig, % Zeilen und % Anmeldekonten gelöscht.',
    v_total, cardinality(v_users);
END
$bereinigung$;
