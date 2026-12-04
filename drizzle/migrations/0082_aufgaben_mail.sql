-- lovable-cron-fallback-reviewed: Der beauftragte gebündelte Aufgaben-Mailversand benötigt höchstens 15 Minuten Verzögerung; 96 Läufe pro Tag und mögliche zusätzliche Cloud-Kosten durch regelmäßige Datenbankaktivität wurden mitgeteilt.
-- Aufgaben-Mail (04.12.2026, Marko): Wer eine neue Aufgabe bekommt, bekommt eine Mail – Kunde, Headhunter,
-- Admin. Edge Function aufgaben-mail läuft alle 15 Minuten, bündelt neue Aufgaben je Person in eine Mail und
-- merkt sich, was schon raus ist. Standard: an; abstellen in den Einstellungen (task_mail_settings).
--
-- Dazu: recruiter_tasks.source. Die Spalte stand nur in einer nie angewandten Migration (20260225200000),
-- der Server schreibt sie aber („Hat X angefangen?“, Halbzeit der Garantie, Nachfassen auf Bitte des Kunden).
-- Ohne Spalte schlugen diese Einfügungen fehl. Bestand: System-Aufgaben am Titel erkennen.
--
-- Mehrfach ausführbar.

-- ---------------------------------------------------------------------------
-- 1. recruiter_tasks.source
-- ---------------------------------------------------------------------------

ALTER TABLE public.recruiter_tasks ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual';

UPDATE public.recruiter_tasks
   SET source = 'system'
 WHERE source = 'manual'
   AND submission_id IS NOT NULL
   AND (title ~ '^Hat .+ angefangen\?$'
        OR title ~ '^Wie läuft es bei .+\?$'
        OR title ~ '^(Nachfassen|Follow up|Följ upp|Følj opp): ');

-- ---------------------------------------------------------------------------
-- 2. Tabellen
-- ---------------------------------------------------------------------------

-- Was je Person schon gemailt (oder beim Start still gemerkt) ist. Nur der Server liest und schreibt.
CREATE TABLE IF NOT EXISTS public.task_mail_log (
  user_id uuid NOT NULL,
  task_key text NOT NULL CHECK (length(task_key) BETWEEN 3 AND 300),
  audience text NOT NULL CHECK (audience IN ('client', 'recruiter', 'admin')),
  title text,
  seen_at timestamptz NOT NULL DEFAULT now(),
  mailed_at timestamptz,
  silent boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, task_key)
);
CREATE INDEX IF NOT EXISTS task_mail_log_seen_idx ON public.task_mail_log (seen_at);
ALTER TABLE public.task_mail_log ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.task_mail_log TO service_role;

-- Seit wann eine Person im Verfahren ist: Was davor offen war, wird nicht nachgeschickt.
CREATE TABLE IF NOT EXISTS public.task_mail_users (
  user_id uuid NOT NULL,
  audience text NOT NULL CHECK (audience IN ('client', 'recruiter', 'admin')),
  started_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, audience)
);
ALTER TABLE public.task_mail_users ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.task_mail_users TO service_role;

-- Schalter in den Einstellungen. Keine Zeile = an.
CREATE TABLE IF NOT EXISTS public.task_mail_settings (
  user_id uuid PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.task_mail_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.task_mail_settings TO authenticated;
GRANT ALL ON public.task_mail_settings TO service_role;

DROP POLICY IF EXISTS "Aufgaben-Mail: eigene Einstellung lesen" ON public.task_mail_settings;
CREATE POLICY "Aufgaben-Mail: eigene Einstellung lesen" ON public.task_mail_settings
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Aufgaben-Mail: eigene Einstellung anlegen" ON public.task_mail_settings;
CREATE POLICY "Aufgaben-Mail: eigene Einstellung anlegen" ON public.task_mail_settings
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Aufgaben-Mail: eigene Einstellung ändern" ON public.task_mail_settings;
CREATE POLICY "Aufgaben-Mail: eigene Einstellung ändern" ON public.task_mail_settings
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Zeitplan: alle 15 Minuten
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('aufgaben-mail') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'aufgaben-mail');
    PERFORM cron.schedule('aufgaben-mail', '*/15 * * * *', $job$
      SELECT net.http_post(
        url := 'https://dngycrrhbnwdohbftpzq.supabase.co/functions/v1/aufgaben-mail',
        headers := jsonb_build_object('Content-Type', 'application/json',
                                      'x-cron-token', private.cron_token_for('aufgaben-mail')),
        body := '{}'::jsonb);
    $job$);
  END IF;
END;
$$;