-- ============================================================================
-- Akademie W11: Selbsttest „Passt der Beruf zu dir?“ · 10.12.2026
--
-- Der Selbsttest läuft ohne Konto im Browser. Nur wer angemeldet ist, bekommt das Ergebnis
-- in sein Konto gespeichert: die gewählten Antworten und die drei Sätze, keine Punktzahl.
-- Die Sätze entstehen nach festen Regeln in der Oberfläche (features/selbsttest/fragen.ts), keine KI.
-- Lesen, anlegen und löschen nur die eigenen Einträge.
-- ============================================================================

CREATE TABLE public.academy_selbsttests (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL DEFAULT auth.uid(),
  antworten  JSONB NOT NULL,
  saetze     TEXT[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT academy_selbsttests_antworten CHECK (jsonb_typeof(antworten) = 'object' AND pg_column_size(antworten) <= 4000),
  CONSTRAINT academy_selbsttests_saetze CHECK (cardinality(saetze) BETWEEN 1 AND 3 AND char_length(array_to_string(saetze, ' ')) <= 600)
);
CREATE INDEX idx_academy_selbsttests_user ON public.academy_selbsttests(user_id, created_at DESC);

ALTER TABLE public.academy_selbsttests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "academy_selbsttests_select_own" ON public.academy_selbsttests
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "academy_selbsttests_insert_own" ON public.academy_selbsttests
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "academy_selbsttests_delete_own" ON public.academy_selbsttests
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Supabase vergibt neuen Tabellen standardmäßig alle Rechte; hier ausdrücklich nur, was gebraucht wird.
REVOKE ALL ON public.academy_selbsttests FROM anon, authenticated;
GRANT ALL ON public.academy_selbsttests TO service_role;
GRANT SELECT, INSERT, DELETE ON public.academy_selbsttests TO authenticated;

-- Zurücknehmen:
-- DROP TABLE IF EXISTS public.academy_selbsttests;
