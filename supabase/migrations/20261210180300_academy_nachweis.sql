-- ============================================================================
-- Akademie W9: Bescheid und Nachweis · 10.12.2026
--
-- Bescheid: liest academy_exam_decisions (W8). Einspruch innerhalb von 14 Tagen (academy_objections).
-- Nachweis: Die Person prüft ihren Namen und stellt den Abschluss selbst aus. Danach sind Name, Nummer
--   und Datum unveränderlich (Trigger). Nummer „MA-27-0042“: Jahr zweistellig, laufend. Gültig zwei Jahre.
-- Prüfseite: öffentlich nur mit Einwilligung (Standard aus). academy_nachweis_pruefen() ist für „anon“
--   freigegeben und gibt nur Name, Nummer, Abschlussjahr, Status und „gültig bis“ zurück – und nur, wenn
--   die Seite öffentlich ist. Sonst dieselbe Antwort wie bei einer unbekannten Nummer.
-- Status: aktiv · Wartung fällig (ein Jahr nach Ausstellung, bis die Wartung aus W25 bestanden ist) ·
--   abgelaufen · widerrufen (nur durch Admin, z. B. bei Täuschung).
-- Wortwahl: „Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.“ Nie „zertifiziert“.
--
-- Setzt voraus: 20261210180200 (academy_exam_decisions).
-- ============================================================================

CREATE TABLE public.academy_credentials (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL,
  decision_id           UUID NOT NULL UNIQUE REFERENCES public.academy_exam_decisions(id) ON DELETE RESTRICT,
  nummer                TEXT NOT NULL UNIQUE CHECK (nummer ~ '^MA-[0-9]{2}-[0-9]{4,}$'),
  name                  TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 120),
  ausgestellt_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until           DATE NOT NULL,
  wartung_faellig_ab    DATE NOT NULL,
  wartung_bestanden_at  TIMESTAMPTZ,
  oeffentlich           BOOLEAN NOT NULL DEFAULT false,
  oeffentlich_seit      TIMESTAMPTZ,
  status                TEXT NOT NULL DEFAULT 'aktiv' CHECK (status IN ('aktiv', 'widerrufen')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_credentials_user ON public.academy_credentials(user_id);

CREATE TABLE public.academy_objections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  decision_id     UUID NOT NULL UNIQUE REFERENCES public.academy_exam_decisions(id) ON DELETE RESTRICT,
  user_id         UUID NOT NULL,
  text            TEXT NOT NULL CHECK (char_length(text) BETWEEN 20 AND 6000),
  eingereicht_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  status          TEXT NOT NULL DEFAULT 'eingegangen' CHECK (status IN ('eingegangen', 'in_pruefung', 'entschieden')),
  antwort         TEXT,
  beantwortet_at  TIMESTAMPTZ
);

CREATE SEQUENCE public.academy_credential_nr_seq START 1;

-- Nach dem Ausstellen bleiben Person, Bescheid, Name, Nummer, Datum und Gültigkeit fest; Löschen geht nicht.
CREATE OR REPLACE FUNCTION public.academy__nw_schuetzen()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Ein ausgestellter Abschluss lässt sich nicht löschen.'; END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.decision_id IS DISTINCT FROM OLD.decision_id
     OR NEW.nummer IS DISTINCT FROM OLD.nummer OR NEW.name IS DISTINCT FROM OLD.name
     OR NEW.ausgestellt_at IS DISTINCT FROM OLD.ausgestellt_at OR NEW.valid_until IS DISTINCT FROM OLD.valid_until
     OR NEW.wartung_faellig_ab IS DISTINCT FROM OLD.wartung_faellig_ab THEN
    RAISE EXCEPTION 'Nach dem Ausstellen lässt sich nichts mehr ändern.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_academy_credentials_schutz BEFORE UPDATE OR DELETE ON public.academy_credentials
  FOR EACH ROW EXECUTE FUNCTION public.academy__nw_schuetzen();

-- Status für Anzeige und Prüfseite
CREATE OR REPLACE FUNCTION public.academy__nw_status(c public.academy_credentials)
RETURNS TEXT
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN c.status = 'widerrufen' THEN 'widerrufen'
    WHEN c.valid_until < (now() AT TIME ZONE 'Europe/Berlin')::date THEN 'abgelaufen'
    WHEN c.wartung_bestanden_at IS NULL AND c.wartung_faellig_ab <= (now() AT TIME ZONE 'Europe/Berlin')::date THEN 'wartung_faellig'
    ELSE 'aktiv'
  END;
$$;

CREATE OR REPLACE FUNCTION public.academy__nw_json(c public.academy_credentials)
RETURNS JSONB
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'nummer', c.nummer, 'name', c.name, 'ausgestellt_at', c.ausgestellt_at, 'valid_until', c.valid_until,
    'wartung_faellig_ab', c.wartung_faellig_ab, 'wartung_bestanden_at', c.wartung_bestanden_at,
    'oeffentlich', c.oeffentlich, 'status', public.academy__nw_status(c),
    'jahr', extract(year FROM c.ausgestellt_at AT TIME ZONE 'Europe/Berlin')::int
  );
$$;

ALTER TABLE public.academy_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_objections  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_credentials_select" ON public.academy_credentials FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
CREATE POLICY "academy_objections_select" ON public.academy_objections FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR has_role((select auth.uid()), 'admin'::app_role)
);
-- Einsprüche beantwortet ein Mensch (Admin). Status und Antwort schreibt nur er.
CREATE POLICY "academy_objections_admin" ON public.academy_objections FOR UPDATE TO authenticated
  USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));

REVOKE ALL ON public.academy_credentials, public.academy_objections FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.academy_credential_nr_seq FROM anon, authenticated;
GRANT ALL ON public.academy_credentials, public.academy_objections TO service_role;
GRANT SELECT ON public.academy_credentials, public.academy_objections TO authenticated;
GRANT UPDATE (status, antwort, beantwortet_at) ON public.academy_objections TO authenticated;

-- ---------------------------------------------------------------------------
-- Öffentliche Funktionen
-- ---------------------------------------------------------------------------

-- Mein jüngster Bescheid mit Stationen, Einspruch und Nachweis (oder NULL, solange keiner da ist).
CREATE OR REPLACE FUNCTION public.academy_bescheid()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  d public.academy_exam_decisions;
  c public.academy_credentials;
  v_name TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO d FROM public.academy_exam_decisions x WHERE x.user_id = v_uid ORDER BY x.entschieden_at DESC LIMIT 1;
  IF d.id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO c FROM public.academy_credentials x WHERE x.decision_id = d.id;
  SELECT nullif(btrim(p.display_name), '') INTO v_name FROM public.academy_profiles p WHERE p.user_id = v_uid;
  RETURN jsonb_build_object(
    'ergebnis', d.ergebnis,
    'entschieden_at', d.entschieden_at,
    'pruefer', to_jsonb(d.pruefer),
    'stationen', d.stationen,
    'neue_probe_ab', d.neue_probe_ab,
    'pruefnummer', (SELECT a.pruefnummer FROM public.academy_exam_attempts a WHERE a.id = d.attempt_id),
    'name_vorschlag', coalesce(v_name, ''),
    'einspruch_bis', ((d.entschieden_at AT TIME ZONE 'Europe/Berlin')::date + 14),
    'einspruch', (SELECT jsonb_build_object('text', o.text, 'eingereicht_at', o.eingereicht_at, 'status', o.status,
                                            'antwort', o.antwort, 'beantwortet_at', o.beantwortet_at)
                  FROM public.academy_objections o WHERE o.decision_id = d.id),
    'nachweis', CASE WHEN c.id IS NULL THEN NULL ELSE public.academy__nw_json(c) END
  );
END;
$$;

-- Einspruch gegen den jüngsten Bescheid, innerhalb von 14 Tagen, einmal.
CREATE OR REPLACE FUNCTION public.academy_einspruch_einlegen(p_text TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  d public.academy_exam_decisions;
  v_text TEXT := btrim(coalesce(p_text, ''));
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO d FROM public.academy_exam_decisions x WHERE x.user_id = v_uid ORDER BY x.entschieden_at DESC LIMIT 1;
  IF d.id IS NULL THEN RAISE EXCEPTION 'Es gibt keinen Bescheid.'; END IF;
  IF (now() AT TIME ZONE 'Europe/Berlin')::date > (d.entschieden_at AT TIME ZONE 'Europe/Berlin')::date + 14 THEN
    RAISE EXCEPTION 'Die Frist für einen Einspruch ist vorbei.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.academy_objections o WHERE o.decision_id = d.id) THEN
    RAISE EXCEPTION 'Du hast schon Einspruch eingelegt.';
  END IF;
  IF char_length(v_text) < 20 THEN RAISE EXCEPTION 'Schreib bitte in ein paar Sätzen, wogegen du Einspruch einlegst.'; END IF;
  IF char_length(v_text) > 6000 THEN RAISE EXCEPTION 'Der Text ist zu lang (höchstens 6.000 Zeichen).'; END IF;
  INSERT INTO public.academy_objections (decision_id, user_id, text) VALUES (d.id, v_uid, v_text);
  RETURN public.academy_bescheid();
END;
$$;

-- Abschluss ausstellen: nur nach bestandenem Bescheid, einmal je Bescheid. Danach unveränderlich.
CREATE OR REPLACE FUNCTION public.academy_abschluss_ausstellen(p_name TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  d public.academy_exam_decisions;
  v_name TEXT := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_heute DATE := (now() AT TIME ZONE 'Europe/Berlin')::date;
  v_nr TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO d FROM public.academy_exam_decisions x WHERE x.user_id = v_uid ORDER BY x.entschieden_at DESC LIMIT 1 FOR UPDATE;
  IF d.id IS NULL OR d.ergebnis <> 'bestanden' THEN RAISE EXCEPTION 'Ausstellen geht erst nach bestandener Prüfung.'; END IF;
  IF EXISTS (SELECT 1 FROM public.academy_credentials c WHERE c.decision_id = d.id) THEN
    RAISE EXCEPTION 'Dein Abschluss ist schon ausgestellt.';
  END IF;
  IF char_length(v_name) < 3 OR char_length(v_name) > 120 THEN RAISE EXCEPTION 'Bitte gib deinen vollen Namen an.'; END IF;
  IF v_name ~ '[0-9@<>{}]' THEN RAISE EXCEPTION 'Der Name enthält Zeichen, die nicht in einen Namen gehören.'; END IF;

  v_nr := 'MA-' || to_char(now() AT TIME ZONE 'Europe/Berlin', 'YY') || '-' || lpad(nextval('public.academy_credential_nr_seq')::text, 4, '0');
  INSERT INTO public.academy_credentials (user_id, decision_id, nummer, name, valid_until, wartung_faellig_ab)
  VALUES (v_uid, d.id, v_nr, v_name, (v_heute + interval '2 years')::date, (v_heute + interval '1 year')::date);
  RETURN public.academy_bescheid();
END;
$$;

-- Prüfseite öffentlich machen oder wieder verbergen (Einwilligung, Standard aus).
CREATE OR REPLACE FUNCTION public.academy_nachweis_oeffentlich(p_oeffentlich BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  UPDATE public.academy_credentials
     SET oeffentlich = coalesce(p_oeffentlich, false),
         oeffentlich_seit = CASE WHEN coalesce(p_oeffentlich, false) THEN now() END
   WHERE user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Es gibt noch keinen ausgestellten Abschluss.'; END IF;
  RETURN public.academy_bescheid();
END;
$$;

-- Öffentliche Prüfseite (ohne Konto). Nur öffentliche Nachweise; sonst nichts – auch nicht, ob es die Nummer gibt.
-- ◆ Später: Abzeichen im Open-Badges-Format und QR-Code auf der Karte.
CREATE OR REPLACE FUNCTION public.academy_nachweis_pruefen(p_nummer TEXT)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT jsonb_build_object(
      'oeffentlich', true,
      'name', c.name,
      'nummer', c.nummer,
      'jahr', extract(year FROM c.ausgestellt_at AT TIME ZONE 'Europe/Berlin')::int,
      'status', public.academy__nw_status(c),
      'gueltig_bis', c.valid_until
    )
    FROM public.academy_credentials c
    WHERE c.nummer = upper(btrim(coalesce(p_nummer, ''))) AND c.oeffentlich
  ), jsonb_build_object('oeffentlich', false));
$$;

REVOKE ALL ON FUNCTION public.academy__nw_schuetzen()                         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__nw_status(public.academy_credentials)  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy__nw_json(public.academy_credentials)    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academy_bescheid()                              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_einspruch_einlegen(TEXT)                FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_abschluss_ausstellen(TEXT)              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_nachweis_oeffentlich(BOOLEAN)           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.academy_nachweis_pruefen(TEXT)                  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.academy_bescheid()                           TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_einspruch_einlegen(TEXT)             TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_abschluss_ausstellen(TEXT)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_nachweis_oeffentlich(BOOLEAN)        TO authenticated;
GRANT EXECUTE ON FUNCTION public.academy_nachweis_pruefen(TEXT)               TO anon, authenticated;

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_nachweis_pruefen(TEXT);
-- DROP FUNCTION IF EXISTS public.academy_nachweis_oeffentlich(BOOLEAN);
-- DROP FUNCTION IF EXISTS public.academy_abschluss_ausstellen(TEXT);
-- DROP FUNCTION IF EXISTS public.academy_einspruch_einlegen(TEXT);
-- DROP FUNCTION IF EXISTS public.academy_bescheid();
-- DROP FUNCTION IF EXISTS public.academy__nw_json(public.academy_credentials);
-- DROP FUNCTION IF EXISTS public.academy__nw_status(public.academy_credentials);
-- DROP TABLE IF EXISTS public.academy_objections, public.academy_credentials CASCADE;
-- DROP SEQUENCE IF EXISTS public.academy_credential_nr_seq;
-- DROP FUNCTION IF EXISTS public.academy__nw_schuetzen();
