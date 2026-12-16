-- ============================================================================
-- Akademie W19: Beispiel-Bibliothek · 10.12.2026
--
-- Gute Arbeitsstände zum Ansehen und als Vorlage für das Übungsmandat (W5).
-- Es gibt noch keine echten, freigegebenen Beispiele. Die fünf Einträge unten sind
-- Musterbeispiele der Akademie, erfunden, zu einer zweiten erfundenen Stelle
-- (Key Account Manager Kliniken bei einem Medizintechnik-Hersteller). Keine echten Firmen,
-- keine Namen von Headhuntern. Echte Beispiele kommen erst mit Freigabe (Spalte „freigabe“).
--
-- inhalt hat dieselbe Form wie academy_submissions.inhalt des passenden Stücks.
-- etappe zählt wie im Zielbild (0–7); in der Oberfläche heißt das „Modul etappe + 1“.
-- Lesen: alle Angemeldeten lesen aktive Beispiele. Pflegen: nur die Trainerin.
-- „Als Vorlage übernehmen“ legt per Funktion einen Entwurf an (braucht 20261210160100).
-- ============================================================================

CREATE TABLE public.academy_examples (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  art         TEXT NOT NULL CHECK (art IN ('suchstrategie', 'marktkarte', 'suchauftraege', 'ansprache', 'gespraech', 'vorstellung', 'uebergabeplan')),
  etappe      SMALLINT CHECK (etappe BETWEEN 0 AND 7),
  titel       TEXT NOT NULL CHECK (char_length(titel) BETWEEN 1 AND 200),
  inhalt      JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(inhalt) = 'object'),
  notiz       TEXT,
  herkunft    TEXT NOT NULL,
  freigabe    TEXT,            -- wer ein echtes Beispiel wann freigegeben hat; leer bei Musterbeispielen
  aktiv       BOOLEAN NOT NULL DEFAULT true,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academy_examples_art ON public.academy_examples(art, sort_order);

CREATE TRIGGER trg_academy_examples_updated_at BEFORE UPDATE ON public.academy_examples
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.academy_examples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "academy_examples_select" ON public.academy_examples FOR SELECT TO authenticated USING (
  (aktiv AND (select auth.uid()) IS NOT NULL) OR public.academy_ist_trainerin()
);
CREATE POLICY "academy_examples_trainerin_all" ON public.academy_examples FOR ALL TO authenticated
  USING (public.academy_ist_trainerin())
  WITH CHECK (public.academy_ist_trainerin());

GRANT ALL ON public.academy_examples TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_examples TO authenticated;

-- „Als Vorlage übernehmen“: Entwurf im passenden Stück, aber nur, wenn das Stück noch leer ist.
CREATE OR REPLACE FUNCTION public.academy_beispiel_uebernehmen(p_beispiel UUID)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_bsp public.academy_examples;
  v_stueck SMALLINT;
  v_alt public.academy_submissions;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte melde dich an.'; END IF;
  SELECT * INTO v_bsp FROM public.academy_examples WHERE id = p_beispiel AND aktiv;
  IF NOT FOUND THEN RAISE EXCEPTION 'Dieses Beispiel gibt es nicht mehr.'; END IF;
  v_stueck := CASE v_bsp.art
    WHEN 'suchstrategie' THEN 1 WHEN 'marktkarte' THEN 2 WHEN 'suchauftraege' THEN 3 WHEN 'ansprache' THEN 4
    WHEN 'gespraech' THEN 5 WHEN 'vorstellung' THEN 6 WHEN 'uebergabeplan' THEN 7 END;

  SELECT * INTO v_alt FROM public.academy_submissions WHERE user_id = v_uid AND stueck = v_stueck FOR UPDATE;
  IF FOUND AND (v_alt.status <> 'entwurf' OR NOT public.academy__um_inhalt_leer(v_alt.inhalt)) THEN
    RETURN jsonb_build_object('ok', false, 'grund', 'hat_inhalt', 'stueck', v_stueck);
  END IF;

  INSERT INTO public.academy_submissions (user_id, stueck, inhalt)
  VALUES (v_uid, v_stueck, v_bsp.inhalt || jsonb_build_object('_vorlage', v_bsp.id))
  ON CONFLICT (user_id, stueck) DO UPDATE SET inhalt = excluded.inhalt, status = 'entwurf';

  RETURN jsonb_build_object('ok', true, 'stueck', v_stueck);
END;
$$;

REVOKE ALL ON FUNCTION public.academy_beispiel_uebernehmen(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.academy_beispiel_uebernehmen(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- Fünf Musterbeispiele (erfunden)
-- ---------------------------------------------------------------------------
INSERT INTO public.academy_examples (art, etappe, titel, herkunft, sort_order, notiz, inhalt) VALUES
('suchstrategie', 1, 'Suchstrategie: Key Account Manager Kliniken', 'Musterbeispiel der Akademie, erfunden', 10,
 'So passt eine Suchstrategie auf eine Seite. Jedes Muss-Kriterium lässt sich im Gespräch mit einem Beispiel prüfen. Die Rückfragen sind so gestellt, dass der Kunde mit einem Satz antworten kann.',
 $j${
  "muss": [
    "Mindestens drei Jahre Vertrieb von Investitionsgütern an Kliniken",
    "Erfahrung mit Ausschreibungen und Einkaufsgemeinschaften von Krankenhäusern",
    "Eigenes Gebiet mit Umsatzverantwortung betreut",
    "Wohnort in Baden-Württemberg oder bereit, dorthin zu ziehen",
    "Reisebereitschaft an drei Tagen pro Woche"
  ],
  "kann": [
    "Ausbildung in der Pflege oder Medizintechnik",
    "Erfahrung mit Geräten für die Intensivstation",
    "Englisch für Schulungen beim Hersteller"
  ],
  "gehalt": { "von": "75000", "bis": "90000", "quelle": "Briefing des Kunden, abgeglichen mit zwei Gehaltsreports 2026 und drei Gesprächen mit Leuten aus dem Vertrieb Medizintechnik" },
  "gruende": [
    "Ein Produkt, das Pflegekräften Arbeit abnimmt: verkaufen mit Nutzen statt mit Rabatt.",
    "Kleines Gebiet um Freiburg: zwei Nächte im Monat im Hotel statt zwei pro Woche.",
    "Kurze Wege zur Geschäftsführung und Einfluss auf das Produkt."
  ],
  "rueckfragen": [
    "Sind drei Reisetage fest, oder gehen auch zwei Tage im Homeoffice?",
    "Woran sind die zwei Kandidaten gescheitert, die Sie im Frühjahr abgelehnt haben?",
    "Gehört ein Dienstwagen zum Paket, und ist er im Gehaltsband schon eingerechnet?",
    "Wer entscheidet nach dem zweiten Gespräch, und wie schnell?"
  ]
 }$j$::jsonb),

('marktkarte', 2, 'Marktkarte: 30 Zielfirmen für Kliniken', 'Musterbeispiel der Akademie, erfunden', 20,
 'Die Firmennamen sind hier durch Beschreibungen ersetzt, damit keine echte Firma darin steht. In deiner Marktkarte stehen echte Namen. Achte auf die Gründe: Jeder sagt, warum dort passende Leute sitzen.',
 $j${
  "firmen": [
    { "firma": "Hersteller Beatmungsgeräte, Mittelstand", "grund": "Gleiche Kunden: Intensivstationen, Vertrieb über Ausschreibungen", "region": "Raum Freiburg" },
    { "firma": "Hersteller Patientenmonitore", "grund": "Gleiche Ansprechpartner in der Klinik, Gebietsvertrieb", "region": "Raum Stuttgart" },
    { "firma": "Anbieter Klinikbetten und Lagerungssysteme", "grund": "Investitionsgüter für Stationen, viele Ausschreibungen", "region": "Raum Karlsruhe" },
    { "firma": "Hersteller Infusionstechnik, Konzern", "grund": "Direkter Wettbewerber, gute Schulung im Vertrieb", "region": "Raum Basel" },
    { "firma": "Hersteller Dialysegeräte", "grund": "Klinikvertrieb mit Servicevertrag, ähnlicher Verkaufszyklus", "region": "Raum Ulm" },
    { "firma": "Anbieter Sterilisationstechnik", "grund": "Verkauft an Einkauf und Technik, gleiche Entscheider", "region": "Raum Tübingen" },
    { "firma": "Hersteller Anästhesiegeräte", "grund": "Intensivmedizin, gleiche Fachmessen", "region": "Raum Konstanz" },
    { "firma": "Händler für Medizintechnik im Südwesten", "grund": "Gebietsvertrieb an Kliniken, kennt die Einkaufsgemeinschaften", "region": "Raum Offenburg" },
    { "firma": "Hersteller OP-Leuchten und Deckenversorgung", "grund": "Großprojekte mit Kliniken, lange Zyklen", "region": "Raum Tuttlingen" },
    { "firma": "Anbieter Laborgeräte für Kliniken", "grund": "Klinikvertrieb in einem Nachbarfach; nur Gebietsleute prüfen", "region": "Raum Mannheim" },
    { "firma": "Hersteller Ultraschallgeräte", "grund": "Investitionsgüter mit Schulung der Anwender", "region": "Raum Freiburg" },
    { "firma": "Hersteller chirurgischer Instrumente, Mittelstand", "grund": "Viele Vertriebsleute in der Region, gewohnt an Klinikbesuche", "region": "Raum Tuttlingen" },
    { "firma": "Anbieter Klinik-Software für die Pflege", "grund": "Verkauft an die Pflegedirektion, nah am Nutzen des Produkts", "region": "Raum Stuttgart" },
    { "firma": "Hersteller Absaugpumpen und Sauerstofftherapie", "grund": "Gleiche Stationen, kleineres Produkt", "region": "Raum Heilbronn" },
    { "firma": "Hersteller Defibrillatoren", "grund": "Intensiv und Notaufnahme, Ausschreibungen", "region": "Raum München" },
    { "firma": "Anbieter Wundversorgung", "grund": "Klinikvertrieb mit vielen Besuchen; Investitionsgut wäre neu", "region": "Raum Ulm" },
    { "firma": "Hersteller Endoskopie", "grund": "Klinikvertrieb mit Anwendern, viel Fachwissen", "region": "Raum Tuttlingen" },
    { "firma": "Leasingfirma für Medizingeräte", "grund": "Kennt Finanzierung und Ausschreibungen von Kliniken", "region": "Raum Stuttgart" },
    { "firma": "Hersteller Spritzenpumpen, Schweiz", "grund": "Direkter Wettbewerber, Grenzgänger möglich", "region": "Raum Zürich" },
    { "firma": "Anbieter Desinfektion und Hygiene", "grund": "Gleiche Ansprechpartner in Hygiene und Pflege", "region": "Raum Karlsruhe" },
    { "firma": "Hersteller Patientenlifter", "grund": "Verkauft an Stationsleitungen, Produkt entlastet die Pflege", "region": "Raum Pforzheim" },
    { "firma": "Hersteller Bildgebung, Vertriebsbüro Südwest", "grund": "Großinvestitionen, Gebietsvertrieb", "region": "Raum Freiburg" },
    { "firma": "Anbieter Medizingase und Versorgungsanlagen", "grund": "Klinikprojekte mit Technik und Einkauf", "region": "Raum Ludwigshafen" },
    { "firma": "Hersteller Notfallausrüstung", "grund": "Rettungsdienst und Notaufnahme, kürzere Zyklen", "region": "Raum Reutlingen" },
    { "firma": "Hersteller Wärmetherapie für Kliniken", "grund": "Stationsvertrieb, kleines Team", "region": "Raum Lörrach" },
    { "firma": "Servicefirma für Medizintechnik", "grund": "Technik mit Kundenkontakt; manche wollen in den Vertrieb", "region": "Raum Freiburg" },
    { "firma": "Hersteller Blutgasanalyse", "grund": "Intensiv und Labor, gleiche Entscheider", "region": "Raum Mannheim" },
    { "firma": "Hersteller Ernährungspumpen", "grund": "Sehr nah am Produkt, Station und Pflege", "region": "Raum Augsburg" },
    { "firma": "Anbieter Schulungen zu Medizinprodukten", "grund": "Kennt die Anwender, Wechsel in den Vertrieb denkbar", "region": "Raum Stuttgart" },
    { "firma": "Hersteller Infusionszubehör, klein", "grund": "Kleine Firma, Vertriebsleute suchen oft den nächsten Schritt", "region": "Raum Villingen-Schwenningen" }
  ]
 }$j$::jsonb),

('ansprache', 3, 'Ansprache: drei Kontakte in neun Tagen', 'Musterbeispiel der Akademie, erfunden', 30,
 'Zwei Kanäle, drei Kontakte. Die erste Nachricht hat einen Grund, der nur auf diese Person passt, nennt keinen Kunden und bleibt unter 400 Zeichen. Die dritte Nachricht macht ein Nein leicht.',
 $j${
  "kontakte": [
    { "tag": "1", "kanal": "Netzwerk-Nachricht", "text": "Guten Tag Frau [Nachname], Ihr Beitrag zur Einführung neuer Infusionstechnik auf zwei Intensivstationen ist mir aufgefallen. Ein Medizintechnik-Hersteller aus Südbaden sucht jemanden für die Kliniken der Region: kleines Gebiet, wenig Nächte im Hotel. Wäre das grundsätzlich ein Thema für Sie? Viele Grüße, [dein Name] · Datenschutzhinweise: [Link]" },
    { "tag": "4", "kanal": "Anruf", "text": "Kurz am Vormittag: Name und Zweck, Bezug auf meine Nachricht, Interesse klären. Bei Ja: Termin nach Feierabend. Bei Nein: bedanken und notieren." },
    { "tag": "9", "kanal": "Netzwerk-Nachricht", "text": "Guten Tag Frau [Nachname], telefonisch habe ich Sie nicht erreicht. Passt ein kurzes Gespräch nach Feierabend? Wenn nicht, ist das völlig in Ordnung. Dann melde ich mich nicht mehr. Viele Grüße, [dein Name]" }
  ]
 }$j$::jsonb),

('vorstellung', 5, 'Vorstellung: Einschätzung ohne Namen', 'Musterbeispiel der Akademie, erfunden', 40,
 'Vier Teile, in unter zwei Minuten gelesen. Kein Name, kein Alter, kein Arbeitgeber. Jede Aussage zur Passung hat einen Beleg, die Lücken stehen offen da.',
 $j${
  "passung": "Vertrieb an Kliniken: seit sechs Jahren Gebietsverantwortung für Investitionsgüter in Südbaden, zuletzt rund 2,1 Mio. € Umsatz im Jahr.\nAusschreibungen: in den letzten zwei Jahren elf Ausschreibungen über Einkaufsgemeinschaften begleitet, vier davon gewonnen.\nReisen: heute vier Tage pro Woche unterwegs; drei Tage wären für sie eine Verbesserung.",
  "luecken": "Geräte für die Intensivstation kennt sie aus der Anwendung, nicht aus dem Vertrieb. Sie schätzt drei Monate Einarbeitung beim Hersteller.\nEnglisch für Schulungen: Grundkenntnisse (Kann-Kriterium).",
  "motivation": "Weg von: Ihr Gebiet wurde zweimal vergrößert, die Zeit für Kunden schrumpft.\nHin zu: weniger Fläche, mehr Tiefe bei den Kliniken, ein Produkt mit klarem Nutzen für die Pflege.\nWarum jetzt: Ihr Arbeitgeber teilt die Gebiete im Frühjahr neu auf.",
  "konditionen": "Gehaltserwartung: 82.000 € fix plus variabel, Untergrenze 78.000 € fix.\nVerfügbarkeit: drei Monate Kündigungsfrist zum Monatsende.\nLaufende Prozesse: ein weiteres Gespräch, frühe Phase.\nGegenangebot: hält sie für möglich. Ihr wichtigster Grund, die Größe des Gebiets, lässt sich beim heutigen Arbeitgeber aber nicht lösen.",
  "zustimmung": true
 }$j$::jsonb),

('uebergabeplan', 6, 'Übergabeplan: acht Kontaktpunkte', 'Musterbeispiel der Akademie, erfunden', 50,
 'Sechs Kontaktpunkte vor dem Start, zwei danach. Wer drei Monate nichts hört, nimmt eher ein Gegenangebot an. Der Kunde ist zweimal eingeplant.',
 $j${
  "start": "Unterschrift am 15. Januar, erster Arbeitstag am 1. Mai",
  "termine": [
    { "wann": "Tag der Unterschrift", "was": "Glückwunsch, Kündigungstermin klären, Kündigungsgespräch kurz durchsprechen" },
    { "wann": "Tag nach der Kündigung", "was": "Anruf: Wie lief es? Gab es ein Gegenangebot?" },
    { "wann": "Woche 4", "was": "Willkommensgruß der Vertriebsleitung, von mir beim Kunden angestoßen" },
    { "wann": "Woche 8", "was": "Einladung zum Teamtreffen beim Kunden" },
    { "wann": "Woche 11", "was": "Kurzer Anruf: Stimmung, offene Fragen, Unterlagen vollständig?" },
    { "wann": "Eine Woche vor dem Start", "was": "Erster Tag: Ansprechpartner, Uhrzeit, Ausstattung, Parkplatz" },
    { "wann": "Woche 1 nach dem Start", "was": "Anruf bei ihr und beim Kunden" },
    { "wann": "Monat 3", "was": "Gespräch mit beiden vor dem Ende der Probezeit" }
  ]
 }$j$::jsonb);

-- Zurücknehmen:
-- DROP FUNCTION IF EXISTS public.academy_beispiel_uebernehmen(UUID);
-- DROP TABLE IF EXISTS public.academy_examples;
