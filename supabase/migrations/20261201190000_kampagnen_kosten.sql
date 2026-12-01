-- Werbung und Kampagnen (Etappe E, 01.12.2026): Kosten je Kampagne und Monat (von Hand oder später aus den
-- Werbekonten) und Anfragen je Kampagnen-Kennung (?quelle= / Kampagnen-Link) aus unseren eigenen Daten.

CREATE TABLE IF NOT EXISTS public.nutzung_kampagnen_kosten (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kampagne   text NOT NULL CHECK (length(kampagne) BETWEEN 1 AND 80),
  netz       text CHECK (netz IS NULL OR length(netz) <= 40),
  monat      date NOT NULL,
  betrag     numeric(12,2) NOT NULL CHECK (betrag >= 0),
  notiz      text CHECK (notiz IS NULL OR length(notiz) <= 200),
  von        uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kampagne, monat)
);

GRANT ALL ON TABLE public.nutzung_kampagnen_kosten TO service_role;
GRANT SELECT ON TABLE public.nutzung_kampagnen_kosten TO authenticated;

ALTER TABLE public.nutzung_kampagnen_kosten ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins lesen Kampagnenkosten" ON public.nutzung_kampagnen_kosten;
CREATE POLICY "Admins lesen Kampagnenkosten" ON public.nutzung_kampagnen_kosten
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.admin_kampagnen(p_tage int DEFAULT 90)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
DECLARE v_von timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_tage, 90), 730)));
        v jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  SELECT jsonb_build_object(
    'anfragen', (SELECT coalesce(jsonb_agg(jsonb_build_object('kampagne', x.k, 'aufnahmen', x.a, 'anfragen', x.s, 'angenommen', x.n) ORDER BY x.a DESC), '[]'::jsonb)
                   FROM (SELECT lower(d.quelle) AS k, count(*) AS a, count(*) FILTER (WHERE d.submitted_at IS NOT NULL) AS s,
                                count(*) FILTER (WHERE d.review_state = 'accepted') AS n
                           FROM public.intake_drafts d
                          WHERE d.quelle IS NOT NULL AND d.created_at >= v_von AND NOT public.nutzung_aufnahme_test(d)
                          GROUP BY 1) x),
    'kosten', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'kampagne', k.kampagne, 'netz', k.netz, 'monat', k.monat,
                                  'betrag', k.betrag, 'notiz', k.notiz) ORDER BY k.monat DESC, k.kampagne), '[]'::jsonb)
                 FROM public.nutzung_kampagnen_kosten k WHERE k.monat >= date_trunc('month', v_von)::date)
  ) INTO v;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.admin_kampagne_kosten(p_kampagne text, p_netz text, p_monat date, p_betrag numeric, p_notiz text DEFAULT NULL, p_loeschen uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Nur für Admins'; END IF;
  IF p_loeschen IS NOT NULL THEN DELETE FROM public.nutzung_kampagnen_kosten WHERE id = p_loeschen; RETURN; END IF;
  IF coalesce(trim(p_kampagne), '') = '' OR p_monat IS NULL OR p_betrag IS NULL OR p_betrag < 0 THEN RAISE EXCEPTION 'Kampagne, Monat und Betrag fehlen'; END IF;
  INSERT INTO public.nutzung_kampagnen_kosten (kampagne, netz, monat, betrag, notiz, von)
  VALUES (lower(left(trim(p_kampagne), 80)), nullif(left(trim(coalesce(p_netz, '')), 40), ''), date_trunc('month', p_monat)::date, p_betrag,
          nullif(left(trim(coalesce(p_notiz, '')), 200), ''), auth.uid())
  ON CONFLICT (kampagne, monat) DO UPDATE SET betrag = EXCLUDED.betrag, netz = EXCLUDED.netz, notiz = EXCLUDED.notiz, von = EXCLUDED.von;
END $$;

REVOKE ALL ON FUNCTION public.admin_kampagnen(int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_kampagne_kosten(text, text, date, numeric, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_kampagnen(int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_kampagne_kosten(text, text, date, numeric, text, uuid) TO authenticated;
