-- Stelle nach der Besetzung (04.12.2026, Luca): Bisher fragte nur ein kleines, schon angehaktes Kästchen beim
-- Vertrag, ob die Stelle danach als besetzt schließt – und meldete der Headhunter die Unterschrift, fragte
-- niemand. Jetzt merkt sich der Vertrag die ausdrückliche Wahl des Kunden (close = besetzt, keep = weiter
-- suchen). Ohne Wahl bekommt der Kunde nach der Besetzung die Aufgabe „Ist die Stelle damit besetzt?“
-- (client-tasks, Schlüssel after-hire:<Besetzung>).
--
-- Mehrfach ausführbar.

ALTER TABLE public.employment_contracts ADD COLUMN IF NOT EXISTS job_decision text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employment_contracts_job_decision_check') THEN
    ALTER TABLE public.employment_contracts
      ADD CONSTRAINT employment_contracts_job_decision_check CHECK (job_decision IS NULL OR job_decision IN ('close', 'keep'));
  END IF;
END;
$$;

COMMENT ON COLUMN public.employment_contracts.job_decision IS 'Wahl des Kunden für die Stelle nach der Unterschrift: close = besetzt, keep = weiter suchen; leer = nicht gefragt (dann Aufgabe nach der Besetzung).';
