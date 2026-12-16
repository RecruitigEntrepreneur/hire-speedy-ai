-- ============================================================================
-- Akademie: Funnel vom Knopf der Akademie-Seite bis zur Buchung (16.12.2026)
-- ----------------------------------------------------------------------------
-- Neu:
--   academy_funnel          je Person: gewähltes Paket, „Rückzahlung gelesen“
--   academy_bestellungen    je Person höchstens eine Buchung (Einzelkauf)
--   academy_funnel_stand()                    wo die Person im Funnel steht
--   academy_paket_waehlen(p_paket)            Paket merken, bis zur Buchung änderbar
--   academy_rueckzahlung_gelesen()            Häkchen auf der Seite „Rückzahlung“
--   academy_buchen(name, strasse, plz, ort)   Buchung nach der Zusage
--   academy_bewerbung_einreichen_ohne_gespraech()
--       wie academy_bewerbung_einreichen(), aber ohne Termin (Marko, 16.12.2026:
--       „ohne Gespräch buchen Option erstmal“). Die alte Funktion bleibt bestehen.
--
-- ◆ Offen, deshalb hier nicht enthalten: Zahlung (kein Zahlungsanbieter), Rechnung,
--   Rechnungsnummern, Firmen-Buchung. `zahlung` bleibt 'offen', bis das geklärt ist.
-- Preise wie auf der Akademie-Seite (15.12.2026): 1.790 / 2.590 / 2.990 €.
-- Regeln: keine Fremdschlüssel auf auth.users, RLS an, Schreiben nur über Funktionen.
-- ============================================================================

CREATE TABLE public.academy_funnel (
  user_id                  UUID PRIMARY KEY,
  paket                    TEXT CHECK (paket IN ('tempo', 'live', 'mentor')),
  rueckzahlung_gelesen_at  TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

REVOKE ALL ON public.academy_funnel FROM anon, authenticated;
GRANT ALL ON public.academy_funnel TO service_role;
GRANT SELECT ON public.academy_funnel TO authenticated;

ALTER TABLE public.academy_funnel ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_funnel_select_own" ON public.academy_funnel
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.academy_bestellungen (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL UNIQUE,
  paket        TEXT NOT NULL CHECK (paket IN ('tempo', 'live', 'mentor')),
  preis_cent   INTEGER NOT NULL CHECK (preis_cent > 0),
  name         TEXT NOT NULL,
  strasse      TEXT NOT NULL,
  plz          TEXT NOT NULL,
  ort          TEXT NOT NULL,
  rueckzahlung_gelesen_at TIMESTAMPTZ NOT NULL,
  zahlung      TEXT NOT NULL DEFAULT 'offen' CHECK (zahlung IN ('offen', 'bezahlt')),
  bestellt_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

REVOKE ALL ON public.academy_bestellungen FROM anon, authenticated;
GRANT ALL ON public.academy_bestellungen TO service_role;
GRANT SELECT ON public.academy_bestellungen TO authenticated;

ALTER TABLE public.academy_bestellungen ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_bestellungen_select_own" ON public.academy_bestellungen
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- Preis je Paket in Cent (eine Stelle für den Server)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy__paket_preis(p_paket TEXT)
RETURNS INTEGER
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE p_paket WHEN 'tempo' THEN 179000 WHEN 'live' THEN 259000 WHEN 'mentor' THEN 299000 END;
$$;
REVOKE ALL ON FUNCTION public.academy__paket_preis(TEXT) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Wo steht die Person?
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_funnel_stand()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_f   public.academy_funnel%ROWTYPE;
  v_b   public.academy_bestellungen%ROWTYPE;
  v_status TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO v_f FROM public.academy_funnel WHERE user_id = v_uid;
  SELECT * INTO v_b FROM public.academy_bestellungen WHERE user_id = v_uid;
  SELECT status INTO v_status FROM public.academy_applications WHERE user_id = v_uid;
  RETURN jsonb_build_object(
    'paket', coalesce(v_b.paket, v_f.paket),
    'rueckzahlung_gelesen', v_f.rueckzahlung_gelesen_at IS NOT NULL OR v_b.id IS NOT NULL,
    'bewerbung', v_status,
    'bestellung', CASE WHEN v_b.id IS NULL THEN NULL ELSE jsonb_build_object(
      'paket', v_b.paket, 'preis_cent', v_b.preis_cent, 'bestellt_at', v_b.bestellt_at, 'zahlung', v_b.zahlung) END,
    -- Wer schon in einer Gruppe ist (Pilot, Trainerin), lernt ohne Buchung weiter.
    'mitglied', EXISTS (SELECT 1 FROM public.academy_group_members m WHERE m.user_id = v_uid)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.academy_funnel_stand() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_funnel_stand() TO authenticated;

-- ----------------------------------------------------------------------------
-- Paket merken (bis zur Buchung änderbar)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_paket_waehlen(p_paket TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF p_paket IS NULL OR p_paket NOT IN ('tempo', 'live', 'mentor') THEN RAISE EXCEPTION 'Dieses Paket gibt es nicht.'; END IF;
  IF EXISTS (SELECT 1 FROM public.academy_bestellungen WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'Du hast schon gebucht. Das Paket lässt sich hier nicht mehr ändern.';
  END IF;
  INSERT INTO public.academy_funnel (user_id, paket) VALUES (v_uid, p_paket)
  ON CONFLICT (user_id) DO UPDATE SET paket = excluded.paket, updated_at = now();
  RETURN jsonb_build_object('paket', p_paket);
END;
$$;
REVOKE ALL ON FUNCTION public.academy_paket_waehlen(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_paket_waehlen(TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Häkchen „Ich habe die Bedingung gelesen“
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_rueckzahlung_gelesen()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  INSERT INTO public.academy_funnel (user_id, rueckzahlung_gelesen_at) VALUES (v_uid, now())
  ON CONFLICT (user_id) DO UPDATE
    SET rueckzahlung_gelesen_at = coalesce(public.academy_funnel.rueckzahlung_gelesen_at, now()), updated_at = now();
  RETURN jsonb_build_object('rueckzahlung_gelesen', true);
END;
$$;
REVOKE ALL ON FUNCTION public.academy_rueckzahlung_gelesen() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_rueckzahlung_gelesen() TO authenticated;

-- ----------------------------------------------------------------------------
-- Buchen: nur mit Zusage, gewähltem Paket und gelesener Rückzahlung
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_buchen(p_name TEXT, p_strasse TEXT, p_plz TEXT, p_ort TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_f   public.academy_funnel%ROWTYPE;
  v_status TEXT;
  fehlt TEXT[] := '{}';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF EXISTS (SELECT 1 FROM public.academy_bestellungen WHERE user_id = v_uid) THEN
    RETURN jsonb_build_object('gebucht', true);
  END IF;

  SELECT status INTO v_status FROM public.academy_applications WHERE user_id = v_uid;
  IF v_status IS DISTINCT FROM 'zugesagt' THEN RAISE EXCEPTION 'Buchen geht erst nach deiner Zusage.'; END IF;

  SELECT * INTO v_f FROM public.academy_funnel WHERE user_id = v_uid FOR UPDATE;
  IF v_f.paket IS NULL THEN RAISE EXCEPTION 'Wähl zuerst dein Paket.'; END IF;
  IF v_f.rueckzahlung_gelesen_at IS NULL THEN RAISE EXCEPTION 'Lies zuerst die Bedingung der Rückzahlung.'; END IF;

  IF char_length(btrim(coalesce(p_name, ''))) < 3 THEN fehlt := fehlt || 'dein Name'::text; END IF;
  IF char_length(btrim(coalesce(p_strasse, ''))) < 3 THEN fehlt := fehlt || 'Straße und Hausnummer'::text; END IF;
  IF btrim(coalesce(p_plz, '')) !~ '^[0-9]{4,5}$' THEN fehlt := fehlt || 'Postleitzahl'::text; END IF;
  IF char_length(btrim(coalesce(p_ort, ''))) < 2 THEN fehlt := fehlt || 'Ort'::text; END IF;
  IF cardinality(fehlt) > 0 THEN RAISE EXCEPTION 'Es fehlt noch: %.', array_to_string(fehlt, ', '); END IF;

  INSERT INTO public.academy_bestellungen (user_id, paket, preis_cent, name, strasse, plz, ort, rueckzahlung_gelesen_at)
  VALUES (v_uid, v_f.paket, public.academy__paket_preis(v_f.paket), btrim(p_name), btrim(p_strasse), btrim(p_plz), btrim(p_ort), v_f.rueckzahlung_gelesen_at);

  -- Der Platz aus der Zusage gilt damit als angenommen (W13). Gibt es keine Gruppe oder ist sie voll,
  -- bleibt die Buchung trotzdem bestehen.
  BEGIN
    PERFORM public.academy_platz_annehmen();
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN jsonb_build_object('gebucht', true);
END;
$$;
REVOKE ALL ON FUNCTION public.academy_buchen(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_buchen(TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Einreichen ohne Gespräch (gleiche Prüfungen wie academy_bewerbung_einreichen, ohne Termin)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_bewerbung_einreichen_ohne_gespraech()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid    UUID := auth.uid();
  v_app    public.academy_applications%ROWTYPE;
  a        JSONB;
  t        JSONB;
  v_firmen INTEGER;
  fehlt    TEXT[] := '{}';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;

  SELECT * INTO v_app FROM public.academy_applications WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Es gibt noch keine Bewerbung.'; END IF;
  IF v_app.status <> 'entwurf' THEN
    RETURN jsonb_build_object('status', v_app.status);
  END IF;

  a := v_app.angaben;
  t := v_app.aufgaben;

  IF coalesce(a->>'fachbereich', '') NOT IN ('Finance', 'IT', 'Sales', 'Engineering', 'HR', 'Operations', 'Legal', 'Healthcare', 'Executive') THEN
    fehlt := fehlt || 'Fachbereich'::text;
  END IF;
  IF char_length(btrim(coalesce(a->>'netzwerk', ''))) = 0 THEN fehlt := fehlt || 'wo du Leute kennst'::text; END IF;
  IF coalesce(a->>'stunden', '') NOT IN ('unter_8', '8_10', 'mehr_10') THEN fehlt := fehlt || 'Stunden pro Woche'::text; END IF;

  IF char_length(btrim(coalesce(t->>'ansprache', ''))) = 0 THEN fehlt := fehlt || 'Aufgabe 1'::text; END IF;
  SELECT count(*) INTO v_firmen
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(t->'firmen') = 'array' THEN t->'firmen' ELSE '[]'::jsonb END) f
  WHERE jsonb_typeof(f) = 'object'
    AND char_length(btrim(coalesce(f->>'firma', ''))) > 0
    AND char_length(btrim(coalesce(f->>'grund', ''))) > 0;
  IF v_firmen < 5 THEN fehlt := fehlt || 'Aufgabe 2'::text; END IF;
  IF coalesce(t->'telefonat_erledigt', 'false'::jsonb) <> 'true'::jsonb THEN fehlt := fehlt || 'Aufgabe 3'::text; END IF;

  IF cardinality(fehlt) > 0 THEN
    RAISE EXCEPTION 'Es fehlt noch: %.', array_to_string(fehlt, ', ');
  END IF;

  UPDATE public.academy_applications SET status = 'eingereicht' WHERE id = v_app.id;
  RETURN jsonb_build_object('status', 'eingereicht');
END;
$$;
REVOKE ALL ON FUNCTION public.academy_bewerbung_einreichen_ohne_gespraech() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_bewerbung_einreichen_ohne_gespraech() TO authenticated;

-- ----------------------------------------------------------------------------
-- academy_bewerbung_einreichen_check()
--     Einreichen für den klickbaren Eignungscheck (16.12.2026): Fachbereich, Stunden,
--     das Gespräch mit mindestens drei Zügen. Nichts einzutragen, nichts wird bewertet.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_bewerbung_einreichen_check()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_app  public.academy_applications%ROWTYPE;
  a      JSONB;
  c      JSONB;
  fehlt  TEXT[] := '{}';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;

  SELECT * INTO v_app FROM public.academy_applications WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Es gibt noch keine Bewerbung.'; END IF;
  IF v_app.status <> 'entwurf' THEN
    RETURN jsonb_build_object('status', v_app.status);
  END IF;

  a := v_app.angaben;
  c := coalesce(v_app.aufgaben->'check', '{}'::jsonb);

  IF coalesce(a->>'fachbereich', '') NOT IN ('Finance', 'IT', 'Sales', 'Engineering', 'HR', 'Operations', 'Legal', 'Healthcare', 'Executive') THEN
    fehlt := fehlt || 'Fachbereich'::text;
  END IF;
  IF coalesce(a->>'stunden', '') NOT IN ('unter_8', '8_10', 'mehr_10') THEN fehlt := fehlt || 'Stunden pro Woche'::text; END IF;
  IF jsonb_typeof(c->'weg') <> 'array' OR jsonb_array_length(c->'weg') < 3 THEN fehlt := fehlt || 'das Gespräch'::text; END IF;

  IF cardinality(fehlt) > 0 THEN
    RAISE EXCEPTION 'Es fehlt noch: %.', array_to_string(fehlt, ', ');
  END IF;

  UPDATE public.academy_applications SET status = 'eingereicht' WHERE id = v_app.id;
  RETURN jsonb_build_object('status', 'eingereicht');
END;
$$;
REVOKE ALL ON FUNCTION public.academy_bewerbung_einreichen_check() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_bewerbung_einreichen_check() TO authenticated;

-- ----------------------------------------------------------------------------
-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_bewerbung_einreichen_check();
-- DROP FUNCTION IF EXISTS public.academy_bewerbung_einreichen_ohne_gespraech();
-- DROP FUNCTION IF EXISTS public.academy_buchen(TEXT, TEXT, TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_rueckzahlung_gelesen();
-- DROP FUNCTION IF EXISTS public.academy_paket_waehlen(TEXT);
-- DROP FUNCTION IF EXISTS public.academy_funnel_stand();
-- DROP FUNCTION IF EXISTS public.academy__paket_preis(TEXT);
-- DROP TABLE IF EXISTS public.academy_bestellungen;
-- DROP TABLE IF EXISTS public.academy_funnel;
