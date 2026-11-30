-- Herkunft der Anfragen (24.11.2026)
-- Stufe 1 der Website-Messung, ohne Einwilligung und ohne Speicher im Browser:
--   herkunft     Antwort auf „Wie sind Sie auf uns gekommen?“ im Kontakt-Schritt der Aufnahme (/start), freiwillig
--   herkunft_von freiwilliger Zusatz bei „Empfehlung“ („Von wem?“)
--   quelle       Kampagnen-Quelle aus dem Website-Link (?quelle=…), erste Quelle gewinnt
-- Gesetzt wird nur über die Function intake-draft (prüft Werte und Längen).

ALTER TABLE public.intake_drafts
  ADD COLUMN IF NOT EXISTS herkunft text,
  ADD COLUMN IF NOT EXISTS herkunft_von text,
  ADD COLUMN IF NOT EXISTS quelle text;

ALTER TABLE public.intake_drafts DROP CONSTRAINT IF EXISTS intake_drafts_herkunft_check;
ALTER TABLE public.intake_drafts
  ADD CONSTRAINT intake_drafts_herkunft_check CHECK (
    herkunft IS NULL OR herkunft IN ('linkedin', 'google', 'empfehlung', 'nachricht', 'veranstaltung', 'ki', 'sonstiges')
  );

COMMENT ON COLUMN public.intake_drafts.herkunft IS 'Antwort auf „Wie sind Sie auf uns gekommen?“ (freiwillig)';
COMMENT ON COLUMN public.intake_drafts.herkunft_von IS 'Freiwilliger Zusatz bei Empfehlung: von wem';
COMMENT ON COLUMN public.intake_drafts.quelle IS 'Kampagnen-Quelle aus dem Website-Link (?quelle=), erste Quelle gewinnt';
