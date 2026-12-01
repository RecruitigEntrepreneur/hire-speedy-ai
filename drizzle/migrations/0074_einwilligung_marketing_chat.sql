-- Etappe D (01.12.2026): Einwilligung Fassung 2 (Zweck „Marketing“), „Was hat gefehlt?“ in der Aufnahme,
-- Chat auf der Website (eigene Tabellen, Antwort per Mail; Löschung nach 180 Tagen).

-- 1) Einwilligung: dritter Zweck „Marketing“ (alte Einträge bleiben, Spalte leer).
ALTER TABLE public.usage_consents ADD COLUMN IF NOT EXISTS marketing boolean;

DROP FUNCTION IF EXISTS public.nutzung_einwilligung_speichern(text, integer, boolean, boolean, text, text, text);

CREATE OR REPLACE FUNCTION public.nutzung_einwilligung_speichern(
  p_id text, p_fassung integer, p_statistik boolean, p_verbessern boolean,
  p_aktion text, p_ort text, p_sprache text DEFAULT NULL, p_marketing boolean DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_id IS NULL OR p_id !~ '^[A-Z0-9-]{4,16}$' OR p_aktion NOT IN ('alle', 'keine', 'auswahl')
     OR p_ort NOT IN ('website', 'aufnahme', 'plattform') OR p_fassung IS NULL OR p_fassung NOT BETWEEN 1 AND 1000 THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.usage_consents c
              WHERE c.einwilligung_id = p_id AND c.created_at > now() - interval '5 seconds'
                AND c.statistik = coalesce(p_statistik, false) AND c.verbessern = coalesce(p_verbessern, false)
                AND c.marketing IS NOT DISTINCT FROM p_marketing) THEN
    RETURN;
  END IF;
  IF (SELECT count(*) FROM public.usage_consents c
       WHERE c.einwilligung_id = p_id AND c.created_at > now() - interval '1 day') >= 30 THEN
    RETURN;
  END IF;
  INSERT INTO public.usage_consents (einwilligung_id, fassung, statistik, verbessern, marketing, aktion, ort, sprache)
  VALUES (p_id, p_fassung, coalesce(p_statistik, false), coalesce(p_verbessern, false), p_marketing, p_aktion, p_ort,
          nullif(left(coalesce(p_sprache, ''), 8), ''));
END $$;

REVOKE ALL ON FUNCTION public.nutzung_einwilligung_speichern(text, integer, boolean, boolean, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nutzung_einwilligung_speichern(text, integer, boolean, boolean, text, text, text, boolean) TO anon, authenticated;

-- 2) „Was hat gefehlt?“: freiwillige Antwort beim Verlassen der Aufnahme (gesetzt von der Function intake-draft).
ALTER TABLE public.intake_drafts ADD COLUMN IF NOT EXISTS abbruch_grund text;
ALTER TABLE public.intake_drafts ADD COLUMN IF NOT EXISTS abbruch_grund_at timestamptz;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'intake_drafts_abbruch_grund_laenge') THEN
    ALTER TABLE public.intake_drafts ADD CONSTRAINT intake_drafts_abbruch_grund_laenge CHECK (abbruch_grund IS NULL OR length(abbruch_grund) <= 340);
  END IF;
END $$;

-- 3) Chat auf der Website. Besucher schreiben über die Function website-chat (Service-Rolle);
--    die Kennung des Besuchers ist ein Zufallswert in seinem Browser, kein Name.
CREATE TABLE IF NOT EXISTS public.website_chats (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kennung_hash  text NOT NULL UNIQUE,
  name          text CHECK (name IS NULL OR length(name) <= 120),
  email         text CHECK (email IS NULL OR length(email) <= 200),
  seite         text CHECK (seite IS NULL OR length(seite) <= 200),
  sprache       text CHECK (sprache IS NULL OR length(sprache) <= 8),
  land          text CHECK (land IS NULL OR length(land) <= 60),
  status        text NOT NULL DEFAULT 'offen' CHECK (status IN ('offen', 'erledigt')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  letzte_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.website_chat_nachrichten (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id    uuid NOT NULL REFERENCES public.website_chats(id) ON DELETE CASCADE,
  von        text NOT NULL CHECK (von IN ('besucher', 'team')),
  text       text NOT NULL CHECK (length(text) BETWEEN 1 AND 2000),
  von_user   uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS website_chat_nachrichten_chat_idx ON public.website_chat_nachrichten (chat_id, created_at);
CREATE INDEX IF NOT EXISTS website_chats_letzte_idx ON public.website_chats (status, letzte_at DESC);

GRANT ALL ON TABLE public.website_chats TO service_role;
GRANT ALL ON TABLE public.website_chat_nachrichten TO service_role;
GRANT SELECT ON TABLE public.website_chats TO authenticated;
GRANT SELECT ON TABLE public.website_chat_nachrichten TO authenticated;

ALTER TABLE public.website_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_chat_nachrichten ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins lesen Chats" ON public.website_chats;
CREATE POLICY "Admins lesen Chats" ON public.website_chats
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Admins lesen Chat-Nachrichten" ON public.website_chat_nachrichten;
CREATE POLICY "Admins lesen Chat-Nachrichten" ON public.website_chat_nachrichten
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.admin_website_chats(p_status text DEFAULT 'offen')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'name', c.name, 'email', c.email, 'seite', c.seite, 'sprache', c.sprache, 'land', c.land,
           'status', c.status, 'created_at', c.created_at, 'letzte_at', c.letzte_at,
           'nachrichten', (SELECT coalesce(jsonb_agg(jsonb_build_object('von', m.von, 'text', m.text, 'zeit', m.created_at,
                              'wer', (SELECT coalesce(p.full_name, p.email) FROM public.profiles p WHERE p.id = m.von_user)) ORDER BY m.created_at), '[]'::jsonb)
                             FROM public.website_chat_nachrichten m WHERE m.chat_id = c.id)
         ) ORDER BY c.letzte_at DESC), '[]'::jsonb)
    INTO v
    FROM public.website_chats c
   WHERE p_status IS NULL OR c.status = p_status;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_website_chat_status(p_chat uuid, p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_status NOT IN ('offen', 'erledigt') THEN RAISE EXCEPTION 'Unbekannter Status'; END IF;
  UPDATE public.website_chats SET status = p_status WHERE id = p_chat;
END $$;

REVOKE ALL ON FUNCTION public.admin_website_chats(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_website_chat_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_website_chats(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_website_chat_status(uuid, text) TO authenticated;

-- Abbrecher-Liste: Antwort auf „Was hat gefehlt?“ mitliefern.
CREATE OR REPLACE FUNCTION public.abbrecher_grund(p_draft uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT d.abbruch_grund FROM public.intake_drafts d WHERE d.id = p_draft $$;
REVOKE ALL ON FUNCTION public.abbrecher_grund(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.abbrecher_grund(uuid) TO authenticated;

-- Chats nach 180 Tagen ohne neue Nachricht löschen.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('website-chat-aufraeumen') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'website-chat-aufraeumen');
    PERFORM cron.schedule('website-chat-aufraeumen', '40 3 * * *',
      $job$DELETE FROM public.website_chats WHERE letzte_at < now() - interval '180 days'$job$);
  END IF;
END;
$$;
