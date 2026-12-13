# Lovable-Prompt: Matchunt Akademie (Zweig `akademie-umbau`)

Stand 13.12.2026. Diesen Text in Lovable einfügen, **nachdem** der Zweig `akademie-umbau` auf GitHub liegt und in
`main` zusammengeführt ist (oder als Pull Request offen ist). Vorher sieht Lovable die Änderungen nicht.

---

**Prompt:**

Im Repository liegt der Umbau der Matchunt Akademie (Commit „Akademie: 21 Funktionen aus den Wireframes, Lernweg als
Bento, neue Optik“). Bitte übernimm ihn so, wie er ist, und schreibe den Code der Akademie NICHT um. Deine Aufgabe ist
nur: Datenbank nachziehen, prüfen, Fehler melden.

1. **Code nicht verändern.** Alles unter `src/academy/` (besonders `features/`, `components/Bento.tsx`,
   `pages/AusbildungPage.tsx`, `academy.css`) bleibt unverändert. Keine Umbenennungen, keine „Aufräumarbeiten“, keine
   anderen Farben oder Komponenten. Wenn der Build fehlschlägt, nenne mir die Fehlermeldung, statt Code zu ändern.

2. **Migrationen einspielen**, in dieser Reihenfolge und jede genau einmal:
   `20261210120000_academy_lernweg.sql`, `20261210130000_academy_gruppen.sql`,
   `20261210140100_academy_selbsttest.sql`, `20261210140200_academy_eignung.sql`, `20261210140300_academy_platz.sql`,
   `20261210150100_academy_start.sql`, `20261210150200_academy_video.sql`, `20261210150300_academy_fragen.sql`,
   `20261210150400_academy_suche.sql`, `20261210150500_academy_erinnerungen.sql`,
   `20261210160100_academy_uebungsmandat.sql`, `20261210160200_academy_training.sql`,
   `20261210160300_academy_beispiele.sql`, `20261210170100_academy_gruppe_raum.sql`,
   `20261210170200_academy_gruppenfrage.sql`, `20261210170300_academy_lernpartner.sql`,
   `20261210180100_academy_faehigkeiten.sql`, `20261210180200_academy_zulassung.sql`,
   `20261210180300_academy_nachweis.sql`, `20261210180400_academy_abschluss.sql`,
   `20261210190100_academy_trainerin.sql`.
   Jede Datei setzt ihre Rechte selbst (REVOKE/GRANT). Bitte keine zusätzlichen Rechte vergeben und RLS nicht abschalten.

3. **Achtung bei zwei älteren Migrationen.** Im Commit sind `20260616130000_academy_foundation.sql` und
   `20261022120000_academy_ausbildung.sql` geändert (Fremdschlüssel auf `auth.users` entfernt, ausdrückliche GRANTs
   ergänzt) und die Inhalts-Migrationen `20260616140000_academy_seed_content.sql` und
   `20261022120100_academy_ausbildung_inhalte.sql` gelöscht (Inhalte kommen über „Inhalte importieren“ im Admin).
   Prüfe zuerst, ob diese vier in der Produktion schon gelaufen sind:
   - Wenn **ja**: die geänderten Dateien NICHT erneut ausführen. Lege stattdessen eine neue Migration an, die nur die
     Unterschiede nachzieht (die GRANTs aus beiden Dateien; die Fremdschlüssel nur entfernen, wenn ich es bestätige).
     Die gelöschten Inhalts-Migrationen nicht wiederherstellen und die Inhalte in der Datenbank nicht löschen.
   - Wenn **nein**: in der Reihenfolge der Dateinamen ausführen.
   Sag mir vorher, was du gefunden hast.

4. **Einstellungen.** Setze `VITE_WEBSITE_AKADEMIE` auf die öffentliche Akademie-Seite der Website (Adresse bestätige
   ich dir). Die Akademie läuft auf dem Host `akademie.matchunt.*` (siehe `src/main.tsx`). Es wird keine E-Mail
   verschickt; die Stellen dafür sind im Code markiert und bleiben so.

5. **Prüfen und berichten.** Nach dem Einspielen bitte prüfen und mir das Ergebnis nennen:
   - Build ohne Fehler, keine Fehler in der Browser-Konsole auf `/dashboard`, `/thema/:id`, `/training`,
     `/uebungsmandat`, `/gruppe`, `/zulassung`, `/selbsttest` (ohne Konto).
   - Alle neuen Tabellen haben RLS aktiv.
   - Eine angemeldete Person ohne Rolle sieht nur ihre eigenen Daten.
   Keine Testdaten anlegen, keine Konten anlegen, nichts an bestehenden Nutzerdaten ändern.

Was ausdrücklich NICHT Teil dieser Aufgabe ist: Texte ändern, Preise eintragen, Inhalte (Module, Themen, Fragen)
importieren, Kunden- oder Headhunter-Bereiche der Plattform anfassen.

---

**Vor dem Livegang offen (nicht Teil des Prompts):** echte Fotos statt KI-Beispielgesichtern, größeres Gründerfoto,
Preis ab Gruppe 2 und Frist der Rückzahlung, Termine, rechtliche Prüfung (Gewerbe, Gründungszuschuss,
Kleinunternehmerregelung, Rückzahlung/ZFU, Widerruf), Produktions-Adressen von Website und Akademie.
