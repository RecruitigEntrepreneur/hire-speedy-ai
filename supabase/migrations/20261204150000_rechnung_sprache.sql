-- Länderregel (04.12.2026): Sprache von Rechnung, Storno und Mahnung. Die Freigabe merkt sie sich, damit Storno
-- und Mahnung in derselben Sprache schreiben. Leer = Deutsch (alle bisherigen Rechnungen).
-- Mehrfach ausführbar.
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS document_language text;
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_document_language_check;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_document_language_check
  CHECK (document_language IS NULL OR document_language IN ('de', 'en', 'sv', 'nb'));
COMMENT ON COLUMN public.invoices.document_language IS 'Sprache von PDF und Mail (de, en, sv, nb); leer = Deutsch';
