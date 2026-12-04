-- Rechnungsdaten direkt im Admin (04.12.2026, Marko): Bankverbindung und Nummernkreise.
--
-- Bisher nur als Secrets (BILLING_BANK_*, BILLING_NUMBER_*). Fehlten sie, blieb „Freigeben und senden“
-- gesperrt, und im Admin ließ sich nichts ergänzen. Jetzt trägt der Admin sie im Fenster „Rechnung prüfen“
-- ein (Tabelle billing_settings, eine Zeile). Die Edge Functions lesen die Zeile zu Beginn jeder Anfrage
-- (loadBillingSettings); leere Felder: es gelten weiter die Secrets.
--
-- Leitplanken:
--   * Lesen nur Admins (RLS), schreiben nur über admin_billing_settings_save (prüft IBAN-Prüfziffer, BIC,
--     Muster der Nummern).
--   * Ein Nummernkreis lässt sich nicht mehr ändern, sobald er die erste Nummer vergeben hat
--     (document_counters) – sonst drohen doppelte oder springende Rechnungsnummern.
--   * Muster ohne Jahr (z. B. „RE{NNNN}“ als Anschluss an Lexware) zählen fortlaufend über alle Jahre:
--     Zähler-Jahr 0 in document_counters (counterYear in _shared/billing-config.ts).
--
-- Mehrfach ausführbar.

-- ---------------------------------------------------------------------------
-- 1. Zähler: Jahr 0 = fortlaufend ohne Jahreswechsel
-- ---------------------------------------------------------------------------

ALTER TABLE public.document_counters DROP CONSTRAINT IF EXISTS document_counters_year_check;
ALTER TABLE public.document_counters ADD CONSTRAINT document_counters_year_check CHECK (year = 0 OR year BETWEEN 2020 AND 2100);

-- ---------------------------------------------------------------------------
-- 2. Tabelle
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.billing_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  bank_holder text CHECK (bank_holder IS NULL OR length(btrim(bank_holder)) BETWEEN 2 AND 120),
  bank_iban text CHECK (bank_iban IS NULL OR bank_iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  bank_bic text CHECK (bank_bic IS NULL OR bank_bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
  bank_name text CHECK (bank_name IS NULL OR length(btrim(bank_name)) <= 120),
  number_invoice text,
  number_invoice_start integer CHECK (number_invoice_start IS NULL OR number_invoice_start BETWEEN 1 AND 99999999),
  number_credit_note text,
  number_credit_note_start integer CHECK (number_credit_note_start IS NULL OR number_credit_note_start BETWEEN 1 AND 99999999),
  number_cancellation text,
  number_cancellation_start integer CHECK (number_cancellation_start IS NULL OR number_cancellation_start BETWEEN 1 AND 99999999),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

COMMENT ON TABLE public.billing_settings IS 'Rechnungsdaten aus dem Admin (eine Zeile): Bankverbindung und Nummernkreise. Leere Felder: Secrets BILLING_* gelten.';

ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.billing_settings TO authenticated;
GRANT ALL ON public.billing_settings TO service_role;

DROP POLICY IF EXISTS "Rechnungsdaten: lesen nur Admins" ON public.billing_settings;
CREATE POLICY "Rechnungsdaten: lesen nur Admins" ON public.billing_settings
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------------------
-- 3. Prüfungen
-- ---------------------------------------------------------------------------

-- IBAN-Prüfziffer (ISO 13616, Modulo 97).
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

-- Muster einer Nummer: {YYYY} oder {YY} (Jahr), genau ein {N…} (laufende Nummer), sonst A–Z, 0–9, - / . _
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

-- ---------------------------------------------------------------------------
-- 4. Speichern (nur Admins)
-- ---------------------------------------------------------------------------

-- p: nur die übergebenen Schlüssel ändern sich, z. B. {"bank_iban": "…", "bank_holder": "…"} oder
-- {"number_invoice": "MH-{YYYY}-{NNNN}", "number_invoice_start": 1, "number_credit_note": "…", …}.
CREATE OR REPLACE FUNCTION public.admin_billing_settings_save(p jsonb)
RETURNS public.billing_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cur public.billing_settings%ROWTYPE;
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

  INSERT INTO public.billing_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
  SELECT * INTO cur FROM public.billing_settings WHERE id FOR UPDATE;

  -- Bank
  IF p ? 'bank_iban' THEN
    v := nullif(upper(regexp_replace(coalesce(p->>'bank_iban', ''), '\s', '', 'g')), '');
    IF v IS NOT NULL AND NOT public.iban_valid(v) THEN RAISE EXCEPTION 'Die IBAN stimmt nicht (Prüfziffer). Bitte noch einmal vergleichen.'; END IF;
    cur.bank_iban := v;
  END IF;
  IF p ? 'bank_bic' THEN
    v := nullif(upper(regexp_replace(coalesce(p->>'bank_bic', ''), '\s', '', 'g')), '');
    IF v IS NOT NULL AND v !~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$' THEN RAISE EXCEPTION 'Die BIC hat 8 oder 11 Zeichen, z. B. ABCDDEFFXXX.'; END IF;
    cur.bank_bic := v;
  END IF;
  IF p ? 'bank_holder' THEN
    v := nullif(btrim(p->>'bank_holder', ''), '');
    IF v IS NOT NULL AND length(v) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Der Kontoinhaber ist zu kurz oder zu lang.'; END IF;
    cur.bank_holder := v;
  END IF;
  IF p ? 'bank_name' THEN
    v := nullif(btrim(p->>'bank_name', ''), '');
    IF v IS NOT NULL AND length(v) > 120 THEN RAISE EXCEPTION 'Der Name der Bank ist zu lang.'; END IF;
    cur.bank_name := v;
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

    old_t := CASE k WHEN 'invoice' THEN cur.number_invoice WHEN 'credit_note' THEN cur.number_credit_note ELSE cur.number_cancellation END;
    old_st := CASE k WHEN 'invoice' THEN cur.number_invoice_start WHEN 'credit_note' THEN cur.number_credit_note_start ELSE cur.number_cancellation_start END;
    IF (t IS DISTINCT FROM old_t OR st IS DISTINCT FROM old_st)
       AND EXISTS (SELECT 1 FROM public.document_counters dc WHERE dc.kind = k AND dc.last_number > 0) THEN
      RAISE EXCEPTION 'Der Nummernkreis für % hat schon Nummern vergeben und bleibt deshalb so, wie er ist.', label;
    END IF;

    IF k = 'invoice' THEN cur.number_invoice := t; cur.number_invoice_start := st;
    ELSIF k = 'credit_note' THEN cur.number_credit_note := t; cur.number_credit_note_start := st;
    ELSE cur.number_cancellation := t; cur.number_cancellation_start := st;
    END IF;
  END LOOP;

  UPDATE public.billing_settings
     SET bank_holder = cur.bank_holder, bank_iban = cur.bank_iban, bank_bic = cur.bank_bic, bank_name = cur.bank_name,
         number_invoice = cur.number_invoice, number_invoice_start = cur.number_invoice_start,
         number_credit_note = cur.number_credit_note, number_credit_note_start = cur.number_credit_note_start,
         number_cancellation = cur.number_cancellation, number_cancellation_start = cur.number_cancellation_start,
         updated_at = now(), updated_by = auth.uid()
   WHERE id
  RETURNING * INTO cur;
  RETURN cur;
END;
$$;

-- Welche Nummernkreise sind schon in Benutzung (für das Formular: dann nicht mehr änderbar)?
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

REVOKE ALL ON FUNCTION public.admin_billing_settings_save(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_billing_numbers_in_use() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_billing_settings_save(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_billing_numbers_in_use() TO authenticated;
GRANT EXECUTE ON FUNCTION public.iban_valid(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.billing_number_template_valid(text) TO authenticated, service_role;