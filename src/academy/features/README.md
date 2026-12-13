# Zusätzliche Funktionen der Akademie (W4–W25)

Stand 10.12.2026. Jede Funktion aus den Wireframes ist ein eigener Baustein, der sich mit einer Zeile
abschalten und ohne Spuren wieder entfernen lässt.

## Aufbau

- `features/index.ts` – die Liste aller Funktionen mit Schalter (`AN`). Nur hier wird eine Funktion eingehängt.
- `features/typen.ts` – was eine Funktion beitragen kann: Seiten (`routen`), Menüpunkte (`nav`),
  Teile der Übersicht im Bento-Stil (`kachel`, `heute`, `woche`, `stand`, `held`; Bausteine in
  `components/Bento.tsx`), ein Element in der Kopfzeile (`kopfzeile`), Steckplätze im
  Thema (`thema.Video`, `thema.NachText`, `thema.Werkzeug`), im Übungsmandat (`entwurf.Hinweise`),
  den Block „Weg zur Prüfung“ (`pruefungsweg`) und Aufräumen beim Abmelden (`beimAbmelden`).
- `features/<key>/` – alles, was die Funktion braucht: `index.ts` (die Beschreibung), Seiten, Bausteine,
  Daten-Hooks, eigenes CSS (Klassen mit Präfix `<key>-`).
- `supabase/migrations/2026121014…_academy_<key>.sql` – die Tabellen und Funktionen nur dieser Funktion.
- Gemeinsam genutzt: `lib/ausbildung.ts` (Kursstand, Fragen), `lib/gruppe.ts` (Gruppe, Lernpartner,
  Rolle Trainerin), `lib/faehigkeiten.ts` (die 12 Fähigkeiten), `components/` (Layout, Fragen, Lesetext).

## Abschalten und entfernen

- **Abschalten:** in `features/index.ts` den Schalter auf `false`. Seiten, Menüpunkte und Karten
  verschwinden sofort, die Daten bleiben.
- **Entfernen:** Schalter und `import` aus `features/index.ts` löschen, den Ordner `features/<key>/`
  löschen und die Migration der Funktion mit dem `DROP …`-Block am Ende ihrer Datei zurücknehmen.

## Regeln für jede Funktion

**Gestaltung.** Nur die Klassen und Werte aus `academy.css` (`ak-…`, `var(--ak-…)`): Matchunt-Stil
„apple, hell“, Inter Tight, Blau nur für den Hauptknopf, Grün nur für „bestanden/geschafft“.
Seit 12.12.2026: grauer Seitengrund (`--ak-grund`), Flächen darauf weiß mit feiner Kante (`--ak-karte`,
`--ak-kante`); Grau (`--ak-fl`) nur noch innerhalb weißer Karten. Farbe je Bereich (`--ak-lernen`, `--ak-ueben`,
`--ak-gruppe`, `--ak-pruefung`, je mit `-fl` als helle Fläche) setzt das Layout über `data-bereich` aus dem
`bereich` der Funktion; Vortitel (`ak-dach`), aktiver Menüpunkt und Band „Übung“ folgen ihr. Abschalten:
`BEREICHSFARBEN = false` in `AcademyApp.tsx`. Keine
Verläufe, kein Glas, keine Schatten als Schmuck, keine Emoji. Am Handy (390 px) nichts zum seitlichen
Scrollen, Antippflächen mindestens 44 px. Bewegung nur `transform` und `opacity`, bei reduzierter
Bewegung sofort der Endzustand.

**Texte.** Du-Form. Hauptsätze mit 5 bis 12 Wörtern, Überschrift höchstens sechs Wörter. Keine
Tugendwörter über uns selbst (ehrlich, fair, transparent). Immer „Headhunter“, nie „Recruiter“;
„Kandidatin, Kandidat, Person“, nie „Talent“. Nie „zertifiziert“, „anerkannt“, „garantiert“. Bezahlte
Ausbildung nie „kostenlos“ nennen; die Rückzahlung immer mit voller Bedingung. Platzhalter wie [Datum]
bleiben sichtbar, bis Marko sie freigibt. Statuszeichen nur im Code-Kommentar: ✔ heute sagbar,
⚠ erst nach Produkt-Fix, ◆ erst nach Entscheidung.

**KI.** Eine KI darf üben, erklären und Hinweise geben. Sie bewertet nie, schaltet nie frei und
entscheidet nie über Zulassung (EU AI Act, Anhang III Nr. 3). Wo KI schreibt, steht es dran.
Keine Auswertung von Stimme, Mimik oder Stimmung.

**Keine Druckmittel.** Keine Ranglisten unter Lernenden, keine Serien mit Verlustangst, kein Countdown
für Schein-Knappheit, keine Punkte, die mit jedem Versuch sinken.

**Daten.** Jede Tabelle mit Row Level Security. Schreiben über `SECURITY DEFINER`-Funktionen mit
Prüfung von `auth.uid()`, wo Regeln gelten. Lösungen nie an die Oberfläche geben, bevor geantwortet ist.
Personendaten nur so viel wie nötig.

**Feste Beispieldaten** (erfunden): Übungsfall „Leitung Vertrieb, Krüger Antriebe GmbH“, Kandidatin
Katrin Berger, KI-Kandidat Herr Brandt (Vertriebsleiter, Antriebstechnik), Lernpartner Murat K.,
Trainerin Lea, Gruppe „Gruppe 1 · Pilot“.

## Entwickeln und prüfen

- Arbeitskopie: `hire-speedy-ai/.claude/worktrees/akademie-umbau` (Zweig `akademie-umbau`). Nichts committen.
- Dev-Server läuft unter http://akademie.localhost:8131 mit der lokalen Datenbank (`.env.localdb.local`).
- Migration lokal einspielen:
  `PGPASSWORD=postgres psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -1 -f <datei>`
  danach `psql … -c "notify pgrst, 'reload schema';"`. Nie gegen eine entfernte Datenbank.
- Prüfen: `npx tsc --noEmit -p tsconfig.app.json` und `npx eslint src/academy/features/<key>`.
- Gemeinsame Dateien (`AcademyApp.tsx`, `AcademyLayout.tsx`, `AusbildungPage.tsx`, `ThemaPage.tsx`,
  `academy.css`, `features/index.ts`, `features/typen.ts`, `lib/*`) nur nach Absprache ändern.

## Übersicht im Bento-Stil (W26, Stand 12.12.2026)

Der Lernweg (`pages/AusbildungPage.tsx`) sammelt nur ein, was die Funktionen liefern:
- `held` – große Kachel je Phase (abschluss 10, nachweis 15, zulassung 20, platz 30, start 40); die erste,
  die etwas zeigt, gewinnt, sonst „Weiter“ aus dem Kurs.
- `heute` – Zeilen in „Heute“ (trainerin, gruppe, gruppenfrage, lernpartner, start); Erledigtes bleibt bis
  morgen abgehakt stehen.
- `woche` – Termine in „Diese Woche“ (gruppe, start, platz, zulassung).
- `kachel` – Kacheln im Raster (gruppe 10, training 20, uebungsmandat 30).
- `stand` – Zeilen in „Dein Stand“ (faehigkeiten, zulassung); die Kachel erscheint ab Modul 2.

## Abhängigkeiten (Stand 10.12.2026)

Wer eine Funktion entfernt, nimmt zuerst die zurück, die auf ihr aufbauen (Migrationen in umgekehrter
Reihenfolge, jeweils den `-- Zurücknehmen:`-Block am Ende der Datei).

| Funktion | Migration | braucht |
|---|---|---|
| selbsttest (W11) | 140100 | – |
| eignung (W12) | 140200 | Gruppen-Grundlage 130000 |
| platz (W13) | 140300 | eignung |
| start (W14) | 150100 | – |
| video (W15) | 150200 | – (ergänzt Spalten in `academy_lessons`, `academy_notes`) |
| fragen (W17) | 150300 | – |
| suche (W18) | 150400 | fragen (Absatz-Tabelle) |
| erinnerungen (W23) | 150500 | – |
| unterwegs (W24) | keine | – (Gerätespeicher) |
| uebungsmandat (W5) | 160100 | – |
| hinweise (W20) | keine | hängt über `entwurf.Hinweise` am Übungsmandat |
| training (W4) | 160200 | – |
| beispiele (W19) | 160300 | uebungsmandat |
| gruppe (W7) | 170100 | – |
| gruppenfrage (W16) | 170200 | – |
| lernpartner (W21) | 170300 | uebungsmandat |
| faehigkeiten (W22) | 180100 | uebungsmandat, training |
| zulassung (W8) | 180200 | faehigkeiten, training |
| nachweis (W9) | 180300 | zulassung |
| abschluss (W25) | 180400 | nachweis |
| trainerin (W10) | 190100 | – (liest andere Tabellen nur, wenn es sie gibt) |

Alle bauen auf `20261210120000_academy_lernweg.sql` und `20261210130000_academy_gruppen.sql` auf.
Für Regeln sind nur `academy_ist_trainerin()` und `academy_in_meiner_gruppe(p_user)` freigegeben;
die Helfer `academy__…` stehen nur in SECURITY-DEFINER-Funktionen. Neue Tabellen immer mit
`REVOKE ALL … FROM anon, authenticated` und gezieltem `GRANT`.

## Vor dem Zusammenführen

- `public/akademie-demo/` (Testvideo) löschen; Video-Felder von Thema 1.1 nur lokal gesetzt.
- Testkonten und Testgruppen gibt es nur in der lokalen Datenbank, nicht in den Migrationen.
- Offen ◆: Versand von Mails (Erinnerungen, Ankündigungen, Bestätigung mit Teams-Link), Trainings
  „Gehaltsfrage“ und „Gegenangebot“ (die Eintrittskarte verlangt sie), Admin-Oberfläche für Prüfende,
  Prüfungstermine, Einsprüche und Fallbank, öffentliche Domain für den LinkedIn-Link, Preis und ZFU-Nummer.
