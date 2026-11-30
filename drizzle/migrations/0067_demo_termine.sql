-- ============================================================================
-- Demo-Termine der Website (30.11.2026)
-- ============================================================================
-- Firmen buchen auf matchunt.ai (Sektion „Sehen Sie Matchunt mit Ihrer Stelle.“)
-- eine Demo mit dem Gründer, nur zu Zeiten, die im verbundenen Kalender des
-- Gastgebers (Outlook, später Google) frei sind. Der Termin entsteht mit
-- Teams-Link im Kalender des Gastgebers, die Firma bekommt die Einladung.
--
--   demo_settings   eine Zeile: Gastgeber, buchbare Zeiten, Dauer, an/aus
--   demo_bookings   gebuchte Demos (Name, Firma, E-Mail, Telefon, Stelle)
--
-- Einstellen und Ansehen nur im Admin (Admin › Demo-Termine). Die Website liest
-- und bucht ausschließlich über die Function demo-termin (Service-Role).
-- ============================================================================

-- 1) Einstellungen (genau eine Zeile; legt der Admin beim ersten Speichern an) --
CREATE TABLE IF NOT EXISTS public.demo_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  -- wessen Kalender: der Admin, der zuletzt gespeichert hat
  host_user_id uuid,
  active boolean NOT NULL DEFAULT true,
  -- gleiche Form wie recruiter_booking_pages.rules (weekly, bufferMinutes, minNoticeHours, horizonDays, skipHolidays, absences)
  rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  duration_minutes integer NOT NULL DEFAULT 20 CHECK (duration_minutes IN (15, 20, 30, 45, 60)),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.demo_settings TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.demo_settings TO authenticated;
ALTER TABLE public.demo_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins manage demo settings" ON public.demo_settings;
CREATE POLICY "Admins manage demo settings"
  ON public.demo_settings FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 2) Buchungen ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
  name text NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
  company text NOT NULL CHECK (length(company) BETWEEN 1 AND 160),
  email text NOT NULL CHECK (length(email) BETWEEN 5 AND 200),
  phone text CHECK (phone IS NULL OR length(phone) <= 40),
  job_title text CHECK (job_title IS NULL OR length(job_title) <= 160),
  lang text,
  host_user_id uuid,
  calendar_provider text CHECK (calendar_provider IS NULL OR calendar_provider IN ('microsoft', 'google')),
  calendar_event_id text,
  join_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demo_booking_order CHECK (ends_at > starts_at)
);
-- Eine Zeit kann nur einmal gebucht werden (zwei gleichzeitige Klicks)
CREATE UNIQUE INDEX IF NOT EXISTS demo_bookings_one_per_start
  ON public.demo_bookings (starts_at) WHERE status = 'booked';
CREATE INDEX IF NOT EXISTS demo_bookings_starts_at ON public.demo_bookings (starts_at);

GRANT ALL ON public.demo_bookings TO service_role;
GRANT SELECT, UPDATE ON public.demo_bookings TO authenticated;
ALTER TABLE public.demo_bookings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read demo bookings" ON public.demo_bookings;
CREATE POLICY "Admins read demo bookings"
  ON public.demo_bookings FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Admins update demo bookings" ON public.demo_bookings;
CREATE POLICY "Admins update demo bookings"
  ON public.demo_bookings FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
