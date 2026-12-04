-- Rechnungsdaten im Admin, Korrektur (04.12.2026): Die Tabelle billing_settings gab es schon (Schlüssel-Wert-
-- Speicher aus 20261111100000_buchhaltung_umbau, z. B. 'conditions_v2'). 20261204110000 legte sie deshalb nicht
-- an, und „Nummernkreis speichern“ scheiterte mit „column "id" … does not exist“.
-- Jetzt liegen Bankverbindung und Nummernkreise im vorhandenen Speicher unter dem Schlüssel 'rechnungsdaten'
-- (value jsonb mit bank_holder, bank_iban, bank_bic, bank_name, number_invoice, number_invoice_start,
-- number_credit_note, number_credit_note_start, number_cancellation, number_cancellation_start).
-- Lesen weiter nur Admins (bestehende Policy „Admins lesen Abrechnungseinstellungen“).
--
-- Mehrfach ausführbar.

-- Aus 20261204110000: doppelte Lese-Regel auf dem Speicher entfernen (die bestehende genügt)
DROP POLICY IF EXISTS "Rechnungsdaten: lesen nur Admins" ON public.billing_settings;

-- Zähler-Jahr 0 (fortlaufend ohne Jahr), wie in 20261204110000; hier noch einmal, falls jene nicht durchlief
ALTER TABLE public.document_counters DROP CONSTRAINT IF EXISTS document_counters_year_check;
ALTER TABLE public.document_counters ADD CONSTRAINT document_counters_year_check CHECK (year = 0 OR year BETWEEN 2020 AND 2100);

-- Prüfungen wie in 20261204110000 (falls jene nicht durchlief)
CREATE OR REPLACE FUNCTION public.iban_valid(p_iban text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  s text := upper(regexp_replace(coalesce(p_iban, ''), '\s', '', 'g'));
  r text;
  ch text;
  d text;
  rest integer := 0;
  i integer;
  j integer;
BEGIN
  IF s !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' THEN RETURN false; END IF;
  r := substr(s, 5) || substr(s, 1, 4);
  FOR i IN 1..length(r) LOOP
    ch := substr(r, i, 1);
    d := CASE WHEN ch ~ '[A-Z]' THEN (ascii(ch) - 55)::text ELSE ch END;
    FOR j IN 1..length(d) LOOP
      rest := (rest * 10 + substr(d, j, 1)::integer) % 97;
    END LOOP;
  END LOOP;
  RETURN rest = 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.billing_number_template_valid(p_template text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT p_template IS NOT NULL
     AND length(p_template) BETWEEN 3 AND 40
     AND (length(p_template) - length(regexp_replace(p_template, '\{N+\}', '', 'g'))) > 0
     AND p_template !~ '\{N+\}.*\{N+\}'
     AND regexp_replace(p_template, '\{(YYYY|YY|N+)\}', '', 'g') ~ '^[A-Za-z0-9/._-]*$';
$$;

-- Speichern: Rückgabe jetzt der Inhalt (jsonb) statt einer Tabellenzeile
DROP FUNCTION IF EXISTS public.admin_billing_settings_save(jsonb);

CREATE OR REPLACE FUNCTION public.admin_billing_settings_save(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cur jsonb;
  v text;
  k text;
  t text;
  st integer;
  old_t text;
  old_st integer;
  label text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  IF p IS NULL OR jsonb_typeof(p) <> 'object' THEN RAISE EXCEPTION 'Keine Angaben übergeben.'; END IF;

  -- Zeile sperren, damit zwei Admins nicht gleichzeitig überschreiben
  INSERT INTO public.billing_settings (key, value) VALUES ('rechnungsdaten', '{}'::jsonb) ON CONFLICT (key) DO NOTHING;
  SELECT coalesce(value, '{}'::jsonb) INTO cur FROM public.billing_settings WHERE key = 'rechnungsdaten' FOR UPDATE;

  -- Bank
  IF p ? 'bank_iban' THEN
    v := nullif(upper(regexp_replace(coalesce(p->>'bank_iban', ''), '\s', '', 'g')), '');
    IF v IS NOT NULL AND NOT public.iban_valid(v) THEN RAISE EXCEPTION 'Die IBAN stimmt nicht (Prüfziffer). Bitte noch einmal vergleichen.'; END IF;
    cur := CASE WHEN v IS NULL THEN cur - 'bank_iban' ELSE cur || jsonb_build_object('bank_iban', v) END;
  END IF;
  IF p ? 'bank_bic' THEN
    v := nullif(upper(regexp_replace(coalesce(p->>'bank_bic', ''), '\s', '', 'g')), '');
    IF v IS NOT NULL AND v !~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$' THEN RAISE EXCEPTION 'Die BIC hat 8 oder 11 Zeichen, z. B. ABCDDEFFXXX.'; END IF;
    cur := CASE WHEN v IS NULL THEN cur - 'bank_bic' ELSE cur || jsonb_build_object('bank_bic', v) END;
  END IF;
  IF p ? 'bank_holder' THEN
    v := nullif(btrim(p->>'bank_holder'), '');
    IF v IS NOT NULL AND length(v) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Der Kontoinhaber ist zu kurz oder zu lang.'; END IF;
    cur := CASE WHEN v IS NULL THEN cur - 'bank_holder' ELSE cur || jsonb_build_object('bank_holder', v) END;
  END IF;
  IF p ? 'bank_name' THEN
    v := nullif(btrim(p->>'bank_name'), '');
    IF v IS NOT NULL AND length(v) > 120 THEN RAISE EXCEPTION 'Der Name der Bank ist zu lang.'; END IF;
    cur := CASE WHEN v IS NULL THEN cur - 'bank_name' ELSE cur || jsonb_build_object('bank_name', v) END;
  END IF;

  -- Nummernkreise
  FOREACH k IN ARRAY ARRAY['invoice', 'credit_note', 'cancellation'] LOOP
    CONTINUE WHEN NOT (p ? ('number_' || k));
    label := CASE k WHEN 'invoice' THEN 'Rechnungen' WHEN 'credit_note' THEN 'Gutschriften' ELSE 'Stornorechnungen' END;
    t := nullif(btrim(p->>('number_' || k)), '');
    BEGIN
      st := nullif(btrim(coalesce(p->>('number_' || k || '_start'), '')), '')::integer;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Die erste Nummer für % muss eine ganze Zahl sein.', label;
    END;
    IF t IS NOT NULL AND NOT public.billing_number_template_valid(t) THEN
      RAISE EXCEPTION 'Das Muster für % braucht genau eine laufende Nummer wie {NNNN}; erlaubt sind dazu {YYYY}, Buchstaben, Ziffern und - / . _', label;
    END IF;
    IF st IS NOT NULL AND st NOT BETWEEN 1 AND 99999999 THEN RAISE EXCEPTION 'Die erste Nummer für % muss mindestens 1 sein.', label; END IF;
    IF t IS NULL THEN st := NULL; END IF;

    old_t := cur->>('number_' || k);
    old_st := nullif(cur->>('number_' || k || '_start'), '')::integer;
    IF (t IS DISTINCT FROM old_t OR st IS DISTINCT FROM old_st)
       AND EXISTS (SELECT 1 FROM public.document_counters dc WHERE dc.kind = k AND dc.last_number > 0) THEN
      RAISE EXCEPTION 'Der Nummernkreis für % hat schon Nummern vergeben und bleibt deshalb so, wie er ist.', label;
    END IF;

    cur := cur - ('number_' || k) - ('number_' || k || '_start');
    IF t IS NOT NULL THEN
      cur := cur || jsonb_build_object('number_' || k, t);
      IF st IS NOT NULL THEN cur := cur || jsonb_build_object('number_' || k || '_start', st); END IF;
    END IF;
  END LOOP;

  UPDATE public.billing_settings
     SET value = cur, updated_at = now(), updated_by = auth.uid()
   WHERE key = 'rechnungsdaten';
  RETURN cur;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_billing_settings_save(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_billing_settings_save(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.iban_valid(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.billing_number_template_valid(text) TO authenticated, service_role;

-- Wie in 20261204110000 (falls jene nicht durchlief): Welche Nummernkreise sind schon in Benutzung?
CREATE OR REPLACE FUNCTION public.admin_billing_numbers_in_use()
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins.'; END IF;
  RETURN coalesce((SELECT array_agg(DISTINCT dc.kind) FROM public.document_counters dc WHERE dc.last_number > 0), '{}'::text[]);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_billing_numbers_in_use() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_billing_numbers_in_use() TO authenticated;
