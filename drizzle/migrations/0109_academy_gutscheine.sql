-- ============================================================================
-- Akademie: Gutscheincodes für den Start ohne Zahlung (16.12.2026)
-- ----------------------------------------------------------------------------
-- Marko, 16.12.2026: „Gutscheincode im Admin machen für kostenlosen Start der Akademie“,
-- Wireframe A „beim Bezahlen“ mit Link. Der Gutschein ersetzt nur das Geld:
-- Eignungscheck und Zusage bleiben. Er deckt immer die ganze Gebühr des Pakets.
-- Braucht 20261216120000_academy_funnel.sql.
--
-- Neu:
--   academy_gutscheine               Code, für welches Paket, wie oft, bis wann, Notiz, gesperrt
--   academy_gutschein_einloesungen   wer welchen Code eingelöst hat (je Person höchstens einer)
--   academy_bestellungen.gutschein_id   Buchung über einen Gutschein
--   academy_gutschein_pruefen(code)                 gilt der Code für mich und mein Paket?
--   academy_buchen_mit_gutschein(code)              Buchung ohne Zahlung
--   academy_gutschein_anlegen / academy_gutscheine_liste / academy_gutschein_sperren   nur Admin
--   academy_funnel_stand()           meldet zusätzlich bestellung.gutschein
-- Regeln: keine Fremdschlüssel auf auth.users, RLS an, Schreiben nur über Funktionen.
-- ============================================================================

CREATE TABLE public.academy_gutscheine (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code              TEXT NOT NULL UNIQUE CHECK (code = upper(code) AND code ~ '^[A-Z0-9][A-Z0-9-]{4,30}[A-Z0-9]$'),
  paket             TEXT CHECK (paket IN ('tempo', 'live', 'mentor')),   -- NULL = alle Pakete
  max_einloesungen  INTEGER NOT NULL DEFAULT 1 CHECK (max_einloesungen BETWEEN 1 AND 1000),
  gueltig_bis       DATE,
  notiz             TEXT,
  gesperrt          BOOLEAN NOT NULL DEFAULT false,
  created_by        UUID NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.academy_gutschein_einloesungen (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gutschein_id  UUID NOT NULL REFERENCES public.academy_gutscheine(id),
  user_id       UUID NOT NULL UNIQUE,
  paket         TEXT NOT NULL,
  eingeloest_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX academy_gutschein_einloesungen_gutschein ON public.academy_gutschein_einloesungen (gutschein_id);

-- Niemand liest die Tabellen direkt; alles läuft über die Funktionen unten.
REVOKE ALL ON public.academy_gutscheine, public.academy_gutschein_einloesungen FROM anon, authenticated;
GRANT ALL ON public.academy_gutscheine, public.academy_gutschein_einloesungen TO service_role;
ALTER TABLE public.academy_gutscheine ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_gutschein_einloesungen ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.academy_bestellungen ADD COLUMN gutschein_id UUID REFERENCES public.academy_gutscheine(id);
-- Marko, 16.12.2026: Wer mit Gutschein startet, hat nichts bezahlt und überspringt die Seite „Rückzahlung“.
-- Die Bestellung trägt dann kein Lese-Datum.
ALTER TABLE public.academy_bestellungen ALTER COLUMN rueckzahlung_gelesen_at DROP NOT NULL;

-- ----------------------------------------------------------------------------
-- Intern: gilt der Code für diese Person und dieses Paket? Gibt die Zeile oder einen Grund zurück.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy__gutschein_grund(p_code TEXT, p_uid UUID, p_paket TEXT, p_sperren BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := upper(btrim(coalesce(p_code, '')));
  v_g    public.academy_gutscheine%ROWTYPE;
  v_n    INTEGER;
BEGIN
  IF v_code = '' THEN RETURN jsonb_build_object('grund', 'Trag einen Code ein.'); END IF;
  IF p_sperren THEN
    SELECT * INTO v_g FROM public.academy_gutscheine WHERE code = v_code FOR UPDATE;
  ELSE
    SELECT * INTO v_g FROM public.academy_gutscheine WHERE code = v_code;
  END IF;
  -- Ein unbekannter, ein gesperrter und ein abgelaufener Code klingen gleich: so lässt sich kein Code erraten.
  IF NOT FOUND OR v_g.gesperrt OR (v_g.gueltig_bis IS NOT NULL AND v_g.gueltig_bis < (now() AT TIME ZONE 'Europe/Berlin')::date) THEN
    RETURN jsonb_build_object('grund', 'Diesen Code gibt es nicht oder er gilt nicht mehr.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.academy_gutschein_einloesungen WHERE user_id = p_uid) THEN
    RETURN jsonb_build_object('grund', 'Du hast schon einen Gutschein eingelöst.');
  END IF;
  SELECT count(*) INTO v_n FROM public.academy_gutschein_einloesungen WHERE gutschein_id = v_g.id;
  IF v_n >= v_g.max_einloesungen THEN
    RETURN jsonb_build_object('grund', 'Dieser Code ist schon eingelöst.');
  END IF;
  IF v_g.paket IS NOT NULL AND v_g.paket IS DISTINCT FROM p_paket THEN
    RETURN jsonb_build_object('grund', 'Dieser Code gilt für ein anderes Paket.', 'paket', v_g.paket);
  END IF;
  RETURN jsonb_build_object('id', v_g.id, 'code', v_g.code, 'paket', v_g.paket);
END;
$$;
REVOKE ALL ON FUNCTION public.academy__gutschein_grund(TEXT, UUID, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Prüfen (Seite „Bezahlen“). Erst nach der Zusage, damit niemand ohne Zusage Codes durchprobiert.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gutschein_pruefen(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_status TEXT;
  v_paket TEXT;
  r JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT status INTO v_status FROM public.academy_applications WHERE user_id = v_uid;
  IF v_status IS DISTINCT FROM 'zugesagt' THEN RAISE EXCEPTION 'Einen Gutschein löst du nach deiner Zusage ein.'; END IF;
  SELECT paket INTO v_paket FROM public.academy_funnel WHERE user_id = v_uid;
  IF v_paket IS NULL THEN RAISE EXCEPTION 'Wähl zuerst dein Paket.'; END IF;
  r := public.academy__gutschein_grund(p_code, v_uid, v_paket, false);
  IF r ? 'grund' THEN RETURN jsonb_build_object('ok', false, 'grund', r->>'grund', 'paket', r->'paket'); END IF;
  RETURN jsonb_build_object('ok', true, 'code', r->>'code');
END;
$$;
REVOKE ALL ON FUNCTION public.academy_gutschein_pruefen(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_gutschein_pruefen(TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Buchen mit Gutschein: wie academy_buchen (Zusage, Paket), aber ohne Adresse, Zahlung und Rückzahlungs-Seite.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_buchen_mit_gutschein(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_f   public.academy_funnel%ROWTYPE;
  v_status TEXT;
  r JSONB;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  IF EXISTS (SELECT 1 FROM public.academy_bestellungen WHERE user_id = v_uid) THEN
    RETURN jsonb_build_object('gebucht', true);
  END IF;

  SELECT status INTO v_status FROM public.academy_applications WHERE user_id = v_uid;
  IF v_status IS DISTINCT FROM 'zugesagt' THEN RAISE EXCEPTION 'Buchen geht erst nach deiner Zusage.'; END IF;

  SELECT * INTO v_f FROM public.academy_funnel WHERE user_id = v_uid FOR UPDATE;
  IF v_f.paket IS NULL THEN RAISE EXCEPTION 'Wähl zuerst dein Paket.'; END IF;

  r := public.academy__gutschein_grund(p_code, v_uid, v_f.paket, true);
  IF r ? 'grund' THEN RAISE EXCEPTION '%', r->>'grund'; END IF;

  INSERT INTO public.academy_gutschein_einloesungen (gutschein_id, user_id, paket) VALUES ((r->>'id')::uuid, v_uid, v_f.paket);
  -- preis_cent bleibt der Preis des Pakets (Wert des Gutscheins); bezahlt wurde nichts, das sagt gutschein_id.
  INSERT INTO public.academy_bestellungen (user_id, paket, preis_cent, name, strasse, plz, ort, rueckzahlung_gelesen_at, zahlung, gutschein_id)
  VALUES (v_uid, v_f.paket, public.academy__paket_preis(v_f.paket), public.academy__tw_name(v_uid), '', '', '', v_f.rueckzahlung_gelesen_at, 'bezahlt', (r->>'id')::uuid);

  BEGIN
    PERFORM public.academy_platz_annehmen();
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN jsonb_build_object('gebucht', true);
END;
$$;
REVOKE ALL ON FUNCTION public.academy_buchen_mit_gutschein(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_buchen_mit_gutschein(TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Admin: anlegen, Liste, sperren
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.academy_gutschein_anlegen(p_code TEXT, p_paket TEXT, p_max INTEGER, p_gueltig_bis DATE, p_notiz TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_code TEXT := upper(btrim(coalesce(p_code, '')));
  v_id   UUID;
BEGIN
  IF v_uid IS NULL OR NOT has_role(v_uid, 'admin'::app_role) THEN RAISE EXCEPTION 'Das kann nur ein Admin.'; END IF;
  IF v_code !~ '^[A-Z0-9][A-Z0-9-]{4,30}[A-Z0-9]$' THEN
    RAISE EXCEPTION 'Der Code braucht 6 bis 32 Zeichen: Buchstaben, Ziffern und Bindestrich.';
  END IF;
  IF p_paket IS NOT NULL AND p_paket NOT IN ('tempo', 'live', 'mentor') THEN RAISE EXCEPTION 'Dieses Paket gibt es nicht.'; END IF;
  IF coalesce(p_max, 1) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Einlösbar zwischen 1 und 1000 Mal.'; END IF;
  IF p_gueltig_bis IS NOT NULL AND p_gueltig_bis < (now() AT TIME ZONE 'Europe/Berlin')::date THEN RAISE EXCEPTION 'Das Datum liegt in der Vergangenheit.'; END IF;
  IF EXISTS (SELECT 1 FROM public.academy_gutscheine WHERE code = v_code) THEN RAISE EXCEPTION 'Diesen Code gibt es schon.'; END IF;
  INSERT INTO public.academy_gutscheine (code, paket, max_einloesungen, gueltig_bis, notiz, created_by)
  VALUES (v_code, p_paket, coalesce(p_max, 1), p_gueltig_bis, nullif(btrim(coalesce(p_notiz, '')), ''), v_uid)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('id', v_id, 'code', v_code);
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_gutscheine_liste()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT has_role(v_uid, 'admin'::app_role) THEN RAISE EXCEPTION 'Das kann nur ein Admin.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', g.id, 'code', g.code, 'paket', g.paket, 'max', g.max_einloesungen, 'gueltig_bis', g.gueltig_bis,
      'notiz', g.notiz, 'gesperrt', g.gesperrt, 'created_at', g.created_at,
      'eingeloest', coalesce((
        SELECT jsonb_agg(jsonb_build_object('name', public.academy__tw_name(e.user_id), 'paket', e.paket, 'am', e.eingeloest_at) ORDER BY e.eingeloest_at)
        FROM public.academy_gutschein_einloesungen e WHERE e.gutschein_id = g.id), '[]'::jsonb)
    ) ORDER BY g.created_at DESC)
    FROM public.academy_gutscheine g), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.academy_gutschein_sperren(p_id UUID, p_gesperrt BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT has_role(v_uid, 'admin'::app_role) THEN RAISE EXCEPTION 'Das kann nur ein Admin.'; END IF;
  UPDATE public.academy_gutscheine SET gesperrt = coalesce(p_gesperrt, true) WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Diesen Gutschein gibt es nicht.'; END IF;
  RETURN jsonb_build_object('id', p_id, 'gesperrt', coalesce(p_gesperrt, true));
END;
$$;

REVOKE ALL ON FUNCTION public.academy_gutschein_anlegen(TEXT, TEXT, INTEGER, DATE, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gutscheine_liste()                               FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_gutschein_sperren(UUID, BOOLEAN)                 FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_gutschein_anlegen(TEXT, TEXT, INTEGER, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gutscheine_liste()                               TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_gutschein_sperren(UUID, BOOLEAN)                 TO authenticated;

-- ----------------------------------------------------------------------------
-- Stand im Funnel: zusätzlich, ob die Buchung über einen Gutschein lief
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
      'paket', v_b.paket, 'preis_cent', v_b.preis_cent, 'bestellt_at', v_b.bestellt_at, 'zahlung', v_b.zahlung,
      'gutschein', v_b.gutschein_id IS NOT NULL) END,
    'mitglied', EXISTS (SELECT 1 FROM public.academy_group_members m WHERE m.user_id = v_uid)
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Zurücknehmen (danach academy_funnel_stand() aus 20261216120000_academy_funnel.sql neu anlegen):
-- DROP FUNCTION IF EXISTS public.academy_gutschein_sperren(UUID, BOOLEAN);
-- DROP FUNCTION IF EXISTS public.academy_gutscheine_liste();
-- DROP FUNCTION IF EXISTS public.academy_gutschein_anlegen(TEXT, TEXT, INTEGER, DATE, TEXT);
-- DROP FUNCTION IF EXISTS public.academy_buchen_mit_gutschein(TEXT);
-- DROP FUNCTION IF EXISTS public.academy_gutschein_pruefen(TEXT);
-- DROP FUNCTION IF EXISTS public.academy__gutschein_grund(TEXT, UUID, TEXT, BOOLEAN);
-- ALTER TABLE public.academy_bestellungen DROP COLUMN IF EXISTS gutschein_id;   (vorher Gutschein-Bestellungen klären, dann rueckzahlung_gelesen_at wieder NOT NULL)
-- DROP TABLE IF EXISTS public.academy_gutschein_einloesungen;
-- DROP TABLE IF EXISTS public.academy_gutscheine;
