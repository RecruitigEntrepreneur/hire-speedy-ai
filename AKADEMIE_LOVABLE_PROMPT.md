# Lovable-Auftrag Nr. 110: Matchunt Akademie live (Pull Request #3)

Stand 15.12.2026. In Lovable einfügen, **nachdem** Pull Request #3 (`akademie-umbau`) in `main` zusammengeführt ist.
Lovable hat am 15.12. gemeldet: In der Produktion gibt es noch keine einzige Akademie-Tabelle, keine der Akademie-
Migrationen ist gelaufen. Deshalb laufen alle in der Reihenfolge der Dateinamen.

Vorher (nicht in Lovable, sondern von Marko): die Domain `akademie.matchunt.ai` in Lovable unter Domains als eigene
Domain anlegen und beim Domain-Anbieter eintragen. Ohne sie ist die Akademie-App nicht erreichbar; alle Knöpfe der
Akademie-Seite führen dorthin.

---

> 1. Aktuellen Stand von `main` übernehmen. Am Code nichts ändern: nichts umbenennen, nichts aufräumen, keine Farben
>    oder Komponenten ändern. Wenn der Build fehlschlägt, nenne mir die Fehlermeldung, statt Code zu ändern.
> 2. Diese Migrationen auf Supabase ausführen, genau in dieser Reihenfolge und jede genau einmal:
>    `20260616130000_academy_foundation`, `20261022120000_academy_ausbildung`,
>    `20261210120000_academy_lernweg`, `20261210130000_academy_gruppen`, `20261210140100_academy_selbsttest`,
>    `20261210140200_academy_eignung`, `20261210140300_academy_platz`, `20261210150100_academy_start`,
>    `20261210150200_academy_video`, `20261210150300_academy_fragen`, `20261210150400_academy_suche`,
>    `20261210150500_academy_erinnerungen`, `20261210160100_academy_uebungsmandat`, `20261210160200_academy_training`,
>    `20261210160300_academy_beispiele`, `20261210170100_academy_gruppe_raum`, `20261210170200_academy_gruppenfrage`,
>    `20261210170300_academy_lernpartner`, `20261210180100_academy_faehigkeiten`, `20261210180200_academy_zulassung`,
>    `20261210180300_academy_nachweis`, `20261210180400_academy_abschluss`, `20261210190100_academy_trainerin`.
>    Jede Datei setzt ihre Rechte selbst (REVOKE/GRANT). Keine zusätzlichen Rechte vergeben, RLS nicht abschalten,
>    keine Testdaten und keine Konten anlegen. Wenn eine Migration fehlschlägt: anhalten und mir die Fehlermeldung nennen.
> 3. Keine Edge Function deployen, keine Secrets anlegen oder ändern.
> 4. Publish.
> 5. Prüfen und melden:
>    - Build ohne Fehler.
>    - `matchunt.ai/akademie` zeigt die Akademie-Seite (11 Abschnitte, oben „Headhunting ist ein Handwerk.“).
>    - Auf `matchunt.ai/headhunter` führt der Menüpunkt „Akademie“ auf `/akademie`.
>    - Alle neuen Tabellen haben RLS aktiv.
>    Am Ende melden: Migrationen durch, Publish durch, Ergebnis der Prüfung.

---

**Danach von Marko:** im Admin unter Akademie „Inhalte importieren“ mit `scripts/akademie/ausbildung-import.json`,
sonst ist die Akademie leer.

**Bewusst noch nicht drin (kommt mit dem Funnel):** Paket am Konto, Bezahlung, Freischaltung je Paket. Bis dahin kann
jede Person ein Akademie-Konto anlegen und mit Modul 1 beginnen; die Preise stehen nur auf der Seite.
