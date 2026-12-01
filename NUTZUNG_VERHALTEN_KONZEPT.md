# Nutzung & Verhalten – Konzept

Arbeitsentwurf vom 30.11.2026. Nichts davon ist gebaut. Rechtliche Einschätzungen sind keine Rechtsberatung, der Anwalt prüft sie (Abschnitt 12). Quellen stehen in Abschnitt 13.

---

## 0. Kurzfassung

1. **Ziel:** Wir wollen wissen, wo Kunden, Headhunter und Website-Besucher hängen bleiben, was sie nutzen und was sie zum nächsten Schritt bringt. Jede Kennzahl hat einen Zweck, nach dem wir etwas ändern.
2. **Wichtige Korrektur zum ersten Vorschlag:** Die Datenschutzkonferenz (DSK) und der Europäische Datenschutzausschuss (EDPB) sehen es so: Schickt unser Skript Daten aus dem Browser an uns, ist das ein Zugriff auf das Gerät. Dann gilt § 25 TDDDG, auch ohne Cookie und ohne Speicher im Browser. „Aktive Zeit, Klicks und Scrolltiefe ohne Einwilligung“ ist also nicht sicher.
3. **Neue Aufteilung:**
   - **Ohne Einwilligung messen wir auf dem Server.** Das ist alles, was die Plattform ohnehin mitbekommt: Schritte der Aufnahme und des Onboardings, Meilensteine, Reaktionszeiten, „Ich suche“, Einreichungen, Abbrüche. Das sind die wertvollsten Zahlen, und sie sind rechtlich am sichersten.
   - **Mit Einwilligung messen wir im Browser:** aktive Zeit, gelesene Sektionen, Klicks, Gerät und Ladezeit mit eigenem Zähler. Dazu PostHog EU für Aufzeichnungen, Heatmaps und A/B-Tests.
   - **Auf der Plattform fragen wir Kunden und Headhunter einmal in der App.** Auf der Website fragen wir über das Kärtchen aus der Cookie-Entscheidung.
4. **Werkzeuge:** Die eigene Messung bauen wir in Supabase. Google Search Console kommt sofort dazu, sie ist kostenlos und braucht kein Skript. PostHog Cloud EU (Frankfurt) folgt für Aufzeichnungen und Heatmaps, im Gratis-Rahmen voraussichtlich 0 €. Funktions-Schalter bauen wir selbst. Plausible, Pirsch, Matomo, Hotjar, Clarity und Sentry nehmen wir vorerst nicht.
5. **Was wir nie tun:**
   - Inhalte von Kandidaten aufzeichnen
   - Personen auf der Website erkennen
   - Nutzungsdaten für Liga, Partnerstatus oder Honorar nehmen
   - Kunden zeigen, wie lange ihre Kollegen auf der Plattform waren
6. **Getrennte Tabellen:** Neue Daten kommen in eigene Tabellen, nicht in `platform_events`. Dort verändern bestimmte Ereignisse sonst Bewertungen, Deal Health und Fristen.

---

## 1. Wozu: die Fragen, die wir beantworten wollen

| Gruppe | Die wichtigste Frage | Was wir dann tun |
|---|---|---|
| Website-Besucher | Welche Quelle bringt Firmen, die wirklich ausschreiben? Wo verlieren wir sie auf der Seite? | Zeit und Geld in die Quellen stecken, die Einstellungen bringen; schwache Sektionen umbauen |
| Kunde in der Aufnahme | An welchem Schritt bricht man ab, und warum? | Fragen kürzen, umstellen, erklären; abgebrochene Firmen gezielt anschreiben |
| Kunde auf der Plattform | Reagiert der Kunde schnell genug auf Bewerbungen? Wird er aktiv oder schläft er ein? | Rechtzeitig erinnern; Headhunter nicht ins Leere arbeiten lassen |
| Headhunter im Onboarding | Wo springen Headhunter ab, bevor sie freigeschaltet sind? Wie lange warten sie auf uns? | Onboarding kürzen; Freigaben beschleunigen |
| Headhunter auf der Plattform | Welche Stellen ziehen, welche nicht? Wer wird aktiv, wer schläft ein? | Briefing und Honorar schwacher Stellen mit dem Kunden prüfen; ruhende Partner zurückholen; Werkzeuge verbessern |
| Alle | Wo gibt es Fehler und Frust? | Fehler beheben, bevor sich jemand beschwert |

**Die eine Zahl, die am meisten zählt:** die **Reaktionszeit der Kunden** auf Einreichungen. Der Marktplatz lebt davon, dass Headhunter erleben: Meine Arbeit wird angesehen. Diese Zahl können wir schon heute ohne Einwilligung rechnen. `activity_logs` enthält `candidate_profile_viewed`, daraus entsteht „Kunde prüft“ beim Headhunter.

---

## 2. Was es heute gibt

### 2.1 Bestand

| Was | Wo | Angezeigt? |
|---|---|---|
| Geschäftszahlen (Einreichungen, Interviews, Angebote, Einstellungen, Quoten) | `funnel_metrics` → „Platform Analytics“ | ja, englisch |
| Geschäftsvorgänge (eingereicht, abgesagt, angeboten …) | `activity_logs` → „Activity“, „Control Center“ | ja |
| Kunde hat Kandidatenprofil geöffnet | `activity_logs.candidate_profile_viewed` → „Kunde prüft“ beim Headhunter | nur beim Headhunter |
| Seitenaufrufe auf 4 Seiten, nur Zeitpunkt | `platform_events` über `track-event` | nein |
| Jeder Schritt der Kunden-Aufnahme (31 Ereignisarten) | `intake_link_events` | nur als Zähler in „Aufnahme-Links“ |
| E-Mails (gesendet, zugestellt, Fehler, Klicks) | `email_events`, Resend-Webhooks | nein |
| Feedback-Lasche mit Fehlern, Klickspur, Bildschirmfoto | `product_feedback` | ja |
| Herkunft „Wie sind Sie auf uns gekommen?“ + `?quelle=` + Admin „Website & Besucher“ | Worktree `herkunft`, **uncommittet** | nicht live |
| Zuletzt eingeloggt | `auth.users.last_sign_in_at` | im Team-Bereich |

Gar nicht vorhanden: Website-Zahlen, aktive Zeit, Scrolltiefe, Klicks, Heatmaps, Aufzeichnungen, gespeicherte Fehler, Wiederkehr, Funktions-Schalter, A/B-Tests, Umfragen.

### 2.2 Fallen im Bestand

1. **`platform_events` ist nicht neutral.**
   - `track-event` rechnet für Ereignisnamen mit `response`, `review`, `accept` oder `reject` eine Antwortzeit aus. Auch `preview` zählt, weil es `review` enthält.
   - Diese Antwortzeit fließt in drei Werte: den Qualitätswert, die Verhaltensklasse („Ghoster“) und das Risiko.
   - Ereignisse mit einer Einreichungs-ID lassen Deals in Deal Health „aktiv“ aussehen.
   - Bestimmte Namen legen echte Fristen an.
   - → **Neue Messung gehört in eigene Tabellen.**
2. `track-event` speichert die **IP-Adresse im Klartext**. Die Kennung `tracking_session_id` liegt im sessionStorage.
3. Die Aufnahme legt `matchunt.intake.anon` im localStorage ab, ohne Hinweis.
4. **Cookie-Hinweis mit Lücken:**
   - In der Aufnahme (`IntakeApp`) fehlt er ganz.
   - „Cookie-Einstellungen“ im Fuß öffnet nichts mehr, wenn man einmal entschieden hat.
   - Ob Einwilligungen in der Datenbank landen, ist unsicher.
   - → Die Punkte 2 bis 4 gehören zur Cookie-Entscheidung im Ursprungs-Chat und sind dort die Grundlage für die Einwilligung.
5. Fehler werden nur im Arbeitsspeicher gesammelt (`consoleBuffer`, `sessionTrail`) und nur mit einem Feedback mitgeschickt. **Diese Bausteine verwenden wir weiter.**
6. `redactedPath` (`src/lib/feedback/pageContext.ts`) schwärzt Zugangs-Tokens in Adressen. Den Baustein verwenden wir weiter. Ergänzt werden müssen `/t/…`, `/angebot`, `/vertrag` und `/unterschrift`.
7. Website und App sind getrennte Bündel auf derselben Domain. Ein Wechsel von der Website in die Aufnahme lädt die Seite neu. Eine Kennung nur im Arbeitsspeicher endet also dort. Das passt zur roten Linie.

---

## 3. Die drei Ebenen der Messung

| Ebene | Was | Rechtsgrundlage (Entwurf) | Risiko |
|---|---|---|---|
| **S – Server, ohne Einwilligung** | Alles, was unser Dienst ohnehin auf dem Server erfährt: Aufnahme- und Onboarding-Schritte, Einreichungen, Interviews, Meilensteine, „Kunde prüft“, „Ich suche“, Lesen der Anzeige, Mail-Ereignisse | DSGVO Art. 6 Abs. 1 lit. f (berechtigtes Interesse) mit dokumentierter Abwägung; § 25 TDDDG nicht berührt, weil kein zusätzlicher Gerätezugriff | gering |
| **F – Fehler-Melder, ohne Einwilligung** | Fehlermeldung, Seite, Version, Browser-Familie; keine Kennung, keine Inhalte | § 25 Abs. 2 Nr. 2 TDDDG („unbedingt erforderlich“); DSK Rn. 90: „fehlerfreie Auslieferung“ kann vom Nutzerwunsch umfasst sein | gering bis mittel, Anwalt |
| **E – Browser, nur mit Einwilligung** | Aktive Zeit, Sektionen gelesen, Klicks, Zurück-Sprünge, Gerät, Ladezeit (eigener Zähler) und PostHog: Aufzeichnungen, Heatmaps, Wutklicks, A/B | § 25 Abs. 1 TDDDG + Art. 6 Abs. 1 lit. a DSGVO | gering, wenn die Einwilligung sauber ist |
| *M – Minimalzähler, optional* | Website-Seitenaufruf mit Pfad, Herkunftsseite und Sprache; nichts anderes, keine Kennung | Nähe zum DSK-Beispiel „einfaches Zählpixel des eigenen Dienstes“ (Rn. 88); DSK und EDPB legen sich nicht fest | **Graubereich**, nur nach Anwalt |

**Grundbegriffe**

| Begriff | So zählen wir |
|---|---|
| Aktive Zeit (E) | Tab ist vorne **und** in den letzten 60 s kam Maus, Taste oder Scrollen. Der Browser sammelt die Zeit und schickt beim Verlassen der Seite **eine** Zahl. |
| Kalenderzeit (S) | Abstand zwischen zwei Server-Ereignissen, z. B. „Kontakt angegeben“ → „E-Mail bestätigt“ |
| Abbruch (S) | Schritt begonnen, nicht beendet, 24 Stunden keine Rückkehr |
| Zuletzt aktiv (S) | letzte Anfrage, die die App sowieso an den Server stellt (z. B. Zugangsprüfung beim Start); nur Datum und Uhrzeit |
| Meilenstein (S) | Das erste Mal, dass eine Firma oder ein Headhunter etwas Wichtiges geschafft hat. Kommt aus den echten Tabellen. |
| Quelle | `?quelle=` bzw. `utm_source`; mit Einwilligung bzw. Minimalzähler auch die Herkunftsseite (LinkedIn, Google, KI-Assistent, E-Mail, direkt); in der Aufnahme dazu die eigene Antwort „Wie sind Sie auf uns gekommen?“ |
| Interne Konten | Admins, Konten mit „Test“ im Namen und eine Liste im Admin. Sie zählen nie mit. |

---

## 4. Kennzahlen je Gruppe

Legende: **V** vorhanden · **S** Server · **F** Fehler-Melder · **E** mit Einwilligung (eigener Zähler) · **P** mit Einwilligung (PostHog) · **G** Google Search Console · **M** Minimalzähler (optional)

### 4.1 Website-Besucher (anonym)

| Kennzahl | Ebene | Wofür |
|---|---|---|
| Seitenaufrufe je Seite (Startseite, /headhunter, Karriere, Rechtsseiten), Sprache, Land | M oder E | Welche Märkte und Sprachen lohnen sich |
| Quelle je Besuch | M oder E | Wohin Zeit und Geld fließen |
| **Weiter in die Aufnahme bzw. ins Headhunter-Onboarding, je Quelle** | S (Aufnahme-Link + `?quelle=`) | Der Weg in Variante C, ohne Einwilligung |
| Stellentitel aus dem Suchfeld (kommt als `?stelle=` in der Aufnahme an) | S, **zu entscheiden** | Welche Stellen Firmen suchen; Wörter für SEO und Anzeigen |
| Suchbegriffe, Einblendungen, Klicks, Position bei Google | G | SEO-Texte |
| Bis wohin gelesen (welche der 10 Sektionen gesehen) | E | Welche Sektion Leute verliert |
| Aktive Zeit je Seite und Sektion | E | Was wirklich gelesen wird |
| Klicks auf benannte Ziele: Suchfeld, „Stelle ausschreiben“, „Für Headhunter“, Anmelden, Sprache, Frage aufgeklappt, Kontakt | E | Was die Seite auslöst |
| Gerät, Ladezeit | E | Handy und schwere Sektionen |
| Fehler | F | Kaputte Sektionen finden |
| Neue oder wiederkehrende Besucher | P | Ob Leute mehrmals kommen müssen |
| Heatmap, Scrollkarte, Klicks ins Leere, Wutklicks | P | Was man für klickbar hält |
| Aufzeichnungen (Texte geschwärzt) | P | Verstehen, warum jemand abspringt |

**Rote Linie:** Wir verbinden den Website-Besuch nicht mit der Person, die später die Aufnahme ausfüllt. Mit wandert nur die Quelle in der Adresse. Der Weg „Website → Einstellung“ zählt **je Schritt und Quelle**, nicht je Person. In PostHog rufen wir auf der Website nie `identify` auf.

### 4.2 Kunde in der Aufnahme (`/start`, `/aufnahme/…`)

| Kennzahl | Ebene | Wofür |
|---|---|---|
| Trichter: Link geöffnet → begonnen → Kontakt → E-Mail bestätigt → Firma geprüft → Konditionen bestätigt → abgeschickt → angenommen → Vertrag unterschrieben → gegengezeichnet → Stelle live | V | Wo die Aufnahme Firmen verliert |
| Abbruch je Schritt („zuletzt bei“) | S | Spalte „Abbruch bei“; gezielt nachfassen |
| Kalenderzeit je Schritt und bis „abgeschickt“ | S | Zu lange Strecken finden |
| Rückkehr über den E-Mail-Link | S | Ob Erinnerungen wirken |
| Lesen der Anzeige: Dauer, gelungen oder nicht, Art (Datei, Link, Text) | S | Parser verbessern |
| Fehler bei der Prüfung auf dem Server (welches Feld, welche Regel; nie der Inhalt) | S | Unklare Felder umformulieren |
| Rückfrage gestellt → beantwortet | V | Ob Rückfragen bremsen |
| Sprache, Herkunft | S + herkunft | Sprachen und Quellen bewerten |
| Aktive Zeit je Schritt, Zurück-Sprünge, Eingabefehler im Browser, Gerät | E | Feinarbeit an einzelnen Fragen |
| Aufzeichnung (alle Eingaben geschwärzt) | P | Sehen, wo es hakt |

### 4.3 Kunde auf der Plattform (eingeloggt)

**Aktivierung je Firma (S):** Vertrag gegengezeichnet → erstes Login → Rundgang fertig → erste Stelle live → erste Bewerbung angesehen → erste Entscheidung (Interview oder Absage) → erstes Interview → erstes Angebot → erste Einstellung. Dazu die Zeit zwischen den Schritten.

| Kennzahl | Ebene | Wofür |
|---|---|---|
| **Reaktionszeit:** Einreichung → erstes Öffnen durch den Kunden → Entscheidung (Median je Firma und Stelle) | S (V-Daten) | Wichtigste Marktplatz-Zahl; Erinnerung, bevor der Headhunter aufgibt |
| Ungesehene Bewerbungen älter als 3 Tage | S | Hinweis an den Admin bzw. Erinnerungsmail |
| Zuletzt aktiv, aktive Tage je Woche **je Firma** | S | Wer einschläft |
| Anzahl aktiver Personen je Firma (nur die Zahl) | S | Ob das Team mitmacht |
| Abläufe beendet: Interview geplant, Angebot erstellt, Absage geschickt, Stelle pausiert | V/S | Kernabläufe zählen |
| Kalender verbunden, Benachrichtigungen an oder aus | S | Ob Verbindungen genutzt werden |
| Klicks in Mails | V | Welche Mails wirken |
| Fehler, Feedback-Tickets je Seite | F + V | Was zuerst repariert wird |
| Aktive Zeit je Bereich (Bewerber, Stellen, Interviews, Aufgaben, Besetzungen, Rechnungen, Team, Einstellungen) | E | Was wichtig ist, was keiner nutzt |
| Abläufe begonnen, aber nicht beendet; Rundgang abgebrochen bei Schritt | E | Reibung finden |
| Wutklicks, Klicks ins Leere, Aufzeichnungen (Kandidatenbereiche ausgenommen) | P | Ursachen sehen |

**Nie für den Kunden sichtbar:** Ein Kunden-Admin sieht nicht, wie lange seine Kollegen da waren. Das wäre Mitarbeiterüberwachung, und beim Kunden griffe die Mitbestimmung des Betriebsrats (§ 87 Abs. 1 Nr. 6 BetrVG).

### 4.4 Headhunter im Onboarding (`/headhunter` → `/recruiter/onboarding`)

| Kennzahl | Ebene | Wofür |
|---|---|---|
| Trichter: Onboarding geöffnet → „Wie arbeitest du?“ → E-Mail bestätigt → Angaben 5/5 → Firma → Unterschrift → Fragen → Vertrag → freigeschaltet | S | Wo wir Partner verlieren |
| Abbruch je Schritt, Kalenderzeit je Schritt | S | Schritte kürzen |
| **Wartezeit auf unsere Freigabe** (Vertrag fertig → freigeschaltet) | S | Unsere eigene Geschwindigkeit |
| Quelle (`?quelle=` auch ins Onboarding mitnehmen, neu) | S | Welche Akquise Partner bringt |
| /headhunter gesehen, Sektionen, aktive Zeit je Schritt | M/E | Feinarbeit |

### 4.5 Headhunter auf der Plattform (Partner)

**Aktivierung (S):** freigeschaltet → erste Stelle geöffnet → erstes „Ich suche“ → erster Kandidat angelegt → erste Einreichung → erstes Interview → erste Einstellung. Dazu die Zeit bis zur ersten Einreichung.

| Kennzahl | Ebene | Wofür |
|---|---|---|
| **Stellen-Anziehung je Stelle:** „Ich suche“ → eingereicht → Interview | S | Stellen ohne Suchende → Briefing, Honorar, Anforderung mit dem Kunden prüfen |
| … dazu „in der Liste gesehen“ und „geöffnet“ | E | Ob die Stelle gesehen, aber verschmäht wird |
| Zuletzt aktiv, aktive Tage je Woche, Wiederkehr nach Woche 1, 4 und 12 | S | Ob Partner bleiben |
| Ruhende Partner: früher aktiv, jetzt 30 Tage nicht da | S | Gezielt zurückholen |
| Werkzeuge: Aufgaben erledigt, Live-Interview gestartet/beendet, Lebenslauf-Upload gelungen/fehlgeschlagen, Terminseite gebucht, Akademie-Fortschritt | S | Was gebraucht wird |
| Einreichen abgebrochen bei (Lebenslauf-Pflicht, Interview-Pflicht, Kundenschutz) | E | Pflichten erklären oder vereinfachen |
| Aktive Zeit je Bereich, **für alle Headhunter zusammen** | E | Produktentscheidungen |
| Fehler, Wutklicks | F/P | Reparieren |

**Leitplanke für Partner:**
- Zeit je Person zeigen wir nur in der Zeitleiste, damit wir helfen können (z. B. „hängt seit 3 Tagen beim Vertrag“).
- Es gibt keine Rangliste nach Stunden und keine Arbeitszeit-Auswertung.
- Nutzungsdaten haben keine Folgen für Liga, Partnerstatus oder Honorar. Kontrolle der Arbeitszeit wäre ein Merkmal von Scheinselbständigkeit. Auch die EU-Plattformarbeitsrichtlinie 2024/2831 (Umsetzung bis 02.12.2026) regelt automatische Steuerung, auch für Selbständige. Ob Matchunt darunter fällt, ist offen.
- Im Partnerbereich sagen wir offen, was wir messen.

### 4.6 Technik und Qualität

| Kennzahl | Ebene | Wofür |
|---|---|---|
| Fehler je Seite und Version, gruppiert (gleicher Fehler = eine Zeile mit Anzahl) | F | Beheben, bevor jemand Feedback schreibt |
| Langsame oder fehlgeschlagene Functions (Name, Dauer, Status, ohne Inhalt) | S | Schwachstellen finden |
| Ladezeit der Seiten | E | Gewicht der Seiten |
| Unzustellbare Mails | V | Adressen und Absender prüfen |

---

## 5. Selbst bauen oder einbinden

### 5.1 Entscheidung je Werkzeug

| Werkzeug | Wofür | Wo | Einwilligung | Daten liegen | Kosten | Empfehlung |
|---|---|---|---|---|---|---|
| **Eigene Messung in Supabase** | Server-Ereignisse, Meilensteine, Reaktionszeit, Abbrüche, Fehler-Melder, Browser-Zähler nach Einwilligung, alle Admin-Ansichten | überall | S/F: nein · E: ja | unsere Datenbank | nur Speicher | **ja, Kern** |
| **Google Search Console** | Suchbegriffe, Einblendungen, Klicks, Position (16 Monate) | DNS-Eintrag, kein Skript | nein | Google | 0 € | **ja, sofort** |
| **PostHog Cloud EU** | Aufzeichnungen, Heatmaps, Scrollkarten, Wutklicks, Klicks ins Leere, A/B-Tests auf der Website, später Umfragen | Website, Aufnahme, Plattform (mit Ausnahmen) | ja | Frankfurt | 0 € im Gratis-Rahmen (1 Mio. Ereignisse, 5.000 Aufzeichnungen); Ausgabengrenze setzen | **ja, Etappe 3** |
| **Funktions-Schalter (selbst)** | Neue Funktionen für einen Teil der Firmen oder Headhunter einschalten, sofort zurücknehmen | Plattform | nein (Teil des Dienstes) | unsere Datenbank | 0 € | **ja, selbst bauen**: Mit PostHog-Schaltern hinge eine Einführung an der Einwilligung |
| Sentry EU | Fehler mit lesbaren Stack Traces | später | Abwägung wie F | Frankfurt (Teile laut Dokument 2024 in den USA) | 0 € (5.000 Fehler) | **später**, nur wenn der eigene Fehler-Melder nicht reicht |
| Plausible / Pirsch | Website-Zahlen ohne Cookie | – | dieselbe Rechtsfrage wie M | DE | ab 6–9 $/Monat | **nein**: ein Anbieter mehr, kein Rechtsgewinn |
| Matomo | Website-Zahlen | – | Matomo rät in DE selbst zur Einwilligung | Frankfurt | ab ~26 $/Monat | nein |
| Fathom / Umami | Website-Zahlen | – | – | USA bzw. Region unklar | – | nein |
| Hotjar / Mouseflow / OpenReplay | Aufzeichnungen, Heatmaps | – | ja | Irland / teils USA / selbst betreiben | 25–199 $/Monat | nein: kein Vorteil gegenüber PostHog |
| Microsoft Clarity | Aufzeichnungen | – | – | USA | – | nein (schon abgelehnt) |
| Amplitude / Mixpanel | Produkt-Analyse | – | – | – | – | nein: zu groß |

Kein Teil dieses Konzepts, sondern eigene Entscheidungen:
- Werbung: LinkedIn Insight, Google Ads
- Firmen-Erkennung: Dealfront, nur nach Anwalt

### 5.2 Warum selbst bauen für den Kern

- **Verbindung mit Geschäftsdaten:** Firma, Stelle, Vertrag, Einreichung und Einstellung liegen schon bei uns. PostHog müsste sie erst importiert bekommen, und Personendaten wollen wir dort nicht haben.
- **Keine Einwilligung für die wichtigsten Zahlen:** Sie entstehen auf dem Server.
- **Kein Lock-in, keine zweite Wahrheit:** Der Admin zeigt die Zahlen aus einer Quelle.
- **Klein genug:** Für die Server-Ereignisse braucht es eine Tabelle, eine Function, einen Cron und die Admin-Seiten. Die Fehler-Bausteine gibt es schon.

### 5.3 Warum einbinden für Aufzeichnungen und Heatmaps

- Einen Aufzeichnungs-Player, Heatmaps und eine A/B-Statistik selbst zu bauen, kostet Wochen. PostHog hat das, in Frankfurt, im Gratis-Rahmen.
- **Einstellungen, die wir fest setzen:**
  - Alle Eingaben und **aller Text** werden geschwärzt (`maskAllInputs`, `maskTextSelector: '*'`).
  - Kandidaten-, Vertrags-, Rechnungs- und Bankbereiche bekommen `ph-no-capture`.
  - Auf den Routen aus 9.4 wird die Aufzeichnung ganz angehalten.
  - Netzwerk-Aufzeichnung bleibt aus. Achtung: Die Voreinstellung `defaults: '2026-06-25'` schaltet sie ein, also ausdrücklich ausschalten.
  - IP-Erfassung bleibt aus.
  - PostHog-KI-Funktionen sind aus, weil ungeklärt ist, wohin die Daten gehen.
  - Auf der Website gibt es kein `identify`. Auf der Plattform nur unsere interne ID, nie Name oder E-Mail.

---

## 6. Datenmodell (Vorschlag)

| Tabelle | Inhalt | Aufbewahrung |
|---|---|---|
| `usage_events` | Zeitpunkt, Ebene (S/F/E), Bereich (`website`, `aufnahme`, `kunde`, `hh_onboarding`, `headhunter`), Ereignis aus fester Liste, Seitenschlüssel (z. B. `kunde.bewerber`), geschwärzte Adresse, Benutzer-ID (nur eingeloggt), Rolle, Firma, Stelle (nur bei S), Eigenschaften (nur erlaubte Felder je Ereignis, keine Freitexte), Land, Sprache, Quelle, Version | 6 Monate |
| `usage_daily` | Tageswerte je Bereich, Seite und Rolle: Aufrufe, Personen, aktive Zeit, Abbrüche | 25 Monate |
| `usage_milestones` | je Firma und Headhunter: erreichter Meilenstein, Datum (aus echten Tabellen berechnet) | solange das Konto besteht |
| `client_errors` | Meldung (gekürzt, E-Mails und Zahlenfolgen entfernt), Fingerabdruck, Seite, Version, Browser-Familie, Anzahl, zuerst/zuletzt | 90 Tage |
| `usage_settings` | interne Konten, Funktions-Schalter (Name, Anteil, Zielgruppe), Löschfristen | dauerhaft |
| Einwilligung in der App | je Benutzer: Statistik ja/nein, Aufzeichnung ja/nein, Fassung, Zeitpunkt | solange das Konto besteht |

- **Schreiben:**
  - S-Ereignisse kommen aus den bestehenden Functions bzw. Datenbank-Triggern.
  - F und E gehen über eine neue Function `usage-ingest`. Sie prüft die Ereignisliste und verwirft unbekannte Felder. Aus IP und Browserkennung leitet sie nur das Land und die Browser-Familie ab und speichert beides nicht. Sie begrenzt die Rate, filtert Bots und nimmt E-Ereignisse nur mit gültiger Einwilligung an.
- **Lesen:** nur Admins (RLS).
- **Cron:** rechnet Tageswerte und Meilensteine und löscht nach der Frist.
- **Nicht ändern:** `platform_events` bleibt, wie es ist. Die Aufräumarbeit (IP, sessionStorage) ist ein eigener Schritt.
- **Datenbank:** über einen Lovable-Auftrag, die nächste freie Nummer vorher in `LOVABLE_DB_PROMPTS.md` prüfen.

---

## 7. Admin-Ansicht

Variante C (Empfehlung): ein Bereich **„Besucher & Nutzung“**. Er ersetzt „Website & Besucher“ aus dem Worktree herkunft.

| Reiter | Inhalt | Ebene |
|---|---|---|
| **Weg** | Website → Aufnahme → abgeschickt → Vertrag → erste Bewerbung angesehen → Einstellung, je Quelle; Umschalter Kunden / Headhunter; größter Verlust mit „Ansehen“ | S (+M/E für „Website besucht“) |
| **Website** | Besuche, Quellen, Sprachen, Länder, gelesene Sektionen, Klickziele, Suchbegriffe (Google), Ladezeit, Fehler | M/E, G, F |
| **Plattform** | Kunden und Headhunter getrennt: Aktivierung, zuletzt aktiv, Reaktionszeit, Stellen-Anziehung, ruhende Partner, Abbrüche, Bereiche nach Zeit, Fehler | S, E, F |
| **Personen** | Suche nach Firma oder Headhunter → Zeitleiste: Meilensteine, Besuche, Abbrüche, aktive Zeit je Bereich (wenn eingewilligt), „Aufzeichnung ansehen“ | S, E, P |
| **Aufzeichnungen** | Liste aus PostHog, Filter nach Seite, Abbruch, Wutklick; Abspielen öffnet PostHog | P |
| **Steuern** | Funktions-Schalter, A/B-Tests, Aufzeichnungsregeln, interne Konten, Löschfristen | – |
| **Einwilligungen** | Anteil Zustimmungen je Zweck, Sprache, Rolle; Fassung des Texts | – |

Zusätzlich gibt es einen Link „Zeitleiste“ in der Kunden- und der Headhunter-Detailseite. Bei Variante A oder B stehen dieselben Inhalte an anderer Stelle.

---

## 8. Steuern

| Werkzeug | Beispiel | Wie |
|---|---|---|
| Funktions-Schalter | Neuen Kunden-Rundgang erst für 20 % der Firmen, sofort zurücknehmbar | selbst gebaut; feste Zuteilung je Firma |
| A/B-Test Website | Zwei Überschriften im Einstieg, Ziel: Klick auf „Stelle ausschreiben“ | PostHog, nur für Besucher mit Einwilligung |
| A/B-Test Plattform | Reihenfolge der Aufnahme-Schritte, Ziel: abgeschickt | Funktions-Schalter + Auswertung der S-Abbrüche |
| Umfragen | Nach der ersten Einstellung: „Würden Sie uns empfehlen?“; Headhunter nach der ersten Einreichung: „Was hat gefehlt?“ | zuerst Feedback-Lasche bzw. eine kleine eigene Frage; PostHog-Umfragen erst bei Bedarf |
| Aufzeichnungsregeln | Welche Seiten, wie viel Prozent, ab welcher Dauer | PostHog, im Admin angezeigt |
| Ausschlüsse | interne Konten, Testfirmen | eigene Liste |

---

## 9. Datenschutz und Einwilligung

### 9.1 Rechtsgrundlagen (Entwurf)

- **S (Server):** Art. 6 Abs. 1 lit. f DSGVO, mit dokumentierter Abwägung (Betrieb, Verbesserung, Missbrauchsschutz). § 25 TDDDG nicht berührt, weil kein zusätzlicher Gerätezugriff. Art. 6 Abs. 1 lit. b (Vertrag) passt laut EDPB 2/2019 meist nicht für Produktverbesserung.
- **F (Fehler-Melder):** § 25 Abs. 2 Nr. 2 TDDDG, gestützt auf DSK Rn. 90 („fehlerfreie Auslieferung“). Anwalt bestätigen.
- **E und P (Browser, PostHog):** Einwilligung nach § 25 Abs. 1 TDDDG und Art. 6 Abs. 1 lit. a DSGVO. Auf der Website über das Kärtchen, in der App über eine eigene Frage. Die Nutzung der Plattform hängt **nie** an der Einwilligung.
- **M (Minimalzähler):** Graubereich, nur nach Anwalt. DSK Rn. 87–88 nennt das Zählen über Server-Logs oder ein einfaches Zählpixel als Reichweitenmessung, legt sich aber nicht fest. Laut EDPB 2/2023 können schon IP und Browserkennung § 25 auslösen.

### 9.2 Einwilligung in der App (neu)

- Wird beim ersten Login nach diesem Bau gefragt, getrennt für Kunden und Headhunter, jederzeit in den Einstellungen änderbar.
- **Zwei Stufen:**
  - **Statistik:** aktive Zeit, Klicks, Gerät, Ladezeit
  - **Seite verbessern:** Aufzeichnungen mit geschwärzten Texten, Heatmaps
- „Ablehnen“ und „Zustimmen“ sind gleich gestaltet. Der Text sagt offen, was gemessen wird und was nie (Kandidateninhalte, Bewertung von Personen).
- Bei B2B-Nutzern und Partnern rechnen wir mit hoher Zustimmung, wenn der Zweck ehrlich erklärt ist. Das ist eine Annahme, keine Messung.

### 9.3 Website-Einwilligung

Das Kärtchen mit Wahl (Variante 3 aus der Cookie-Prüfung) kommt mit Etappe 2. Vorher gelten die Punkte aus der Cookie-Entscheidung im Ursprungs-Chat: Schriften selbst hosten, „Cookie-Einstellungen“ im Fuß reparieren, Hinweis auch in der Aufnahme.

### 9.4 Nie aufzeichnen (fest, nicht abschaltbar)

- **Kunde:** `/dashboard/candidates` und Detail, `/dashboard/jobs/:id/:tab`, `/dashboard/interviews`, `/dashboard/besetzungen`, `/dashboard/rechnungen`, `/dashboard/vertrag-unterschreiben`, `/dashboard/messages`, `/dashboard/settings`, `/dashboard/team`. Auf `/dashboard` werden die Kandidatenkarten ausgeblendet.
- **Headhunter:** `/recruiter/candidates` und Detail, `/recruiter/submissions` und Detail, `/recruiter/talent-pool`, `/recruiter/interviews`, `/recruiter/jobs/:id` (Briefing, Gehalt), `/recruiter/earnings`, `/recruiter/profile` (IBAN), `/recruiter/messages`. Auf `/recruiter` werden die Kandidatenkarten ausgeblendet.
- **Token-Seiten von Kandidaten:** `/t/…`, `/unterschrift`, `/angebot`, `/vertrag`, `/offer/view`, `/reference`, `/interview/*`, `/invite`
- **Admin:** der ganze Bereich `/admin/*`
- **Aufnahme:** Eingaben immer geschwärzt

### 9.5 Weitere Pflichten

- **Datenschutzerklärung:** Abschnitt „Nutzungsmessung“ (S, F, E, P, Fristen, Widerspruch).
- **Partnerbereich:** kurze Seite „Was wir messen“.
- **Kunden:** Hinweis in den Nutzungsbedingungen.
- **PostHog:** AV-Vertrag per Formular (PandaDoc) und Prüfung der Subprozessoren.
- **Verarbeitungsverzeichnis:** zwei Einträge ergänzen, Nutzungsmessung und Aufzeichnung.
- **DSFA-Kurzprüfung:** für Aufzeichnungen eingeloggter Nutzer, weil das eine systematische Beobachtung sein kann.
- **Widerspruch gegen S-Messung:** Schalter in den Einstellungen. Nur die Nutzungsmessung entfällt, Geschäftsvorgänge laufen weiter.

### 9.6 Ausblick Digital Omnibus

Der Rat will laut Position vom 21.10.2026 „anonyme, zusammengefasste Reichweitenmessung“ ohne Einwilligung erlauben. Das Parlament hat noch nicht abgestimmt, der Trilog hat nicht begonnen. Gelten dürfte das realistisch nicht vor 2028. Wir bauen nicht darauf.

---

## 10. Bauplan in Etappen

Jede Etappe: erst Wireframes aller Screens, dann Bau in kleinen Schritten, lokal prüfen. Migrationen und Push nur mit OK.

| Etappe | Inhalt | Einwilligung nötig | Abhängigkeiten |
|---|---|---|---|
| **0 Vorbereitung** | Variante wählen; herkunft zusammenführen; Search Console per DNS; Fragen an den Anwalt schicken | – | Marko |
| **1 Server-Kennzahlen** | `usage_events` (S), Meilensteine, Reaktionszeit, Abbrüche in Aufnahme und Onboarding, Stellen-Anziehung (S-Teil), ruhende Partner, interne Konten; Admin-Reiter Weg (ohne „Website besucht“), Plattform, Personen | nein | Lovable-Auftrag |
| **2 Fehler-Melder** | `client_errors` aus den Feedback-Bausteinen; Admin-Liste | nein (Anwalt bestätigt F) | Etappe 1 |
| **3 Einwilligung + eigener Browser-Zähler** | Website-Kärtchen (Cookie-Entscheidung Variante 3), Einwilligung in der App, aktive Zeit, Sektionen, Klicks, Gerät, Ladezeit; Reiter Website, Einwilligungen | ja | Cookie-Entscheidung, Anwalt |
| **4 PostHog EU** | Erst Website und Aufnahme, dann Plattform mit den Ausnahmen aus 9.4; Reiter Aufzeichnungen | ja | AV-Vertrag, DSFA-Kurzprüfung |
| **5 Steuern** | Funktions-Schalter selbst, A/B auf der Website über PostHog, Umfragen | Schalter nein, A/B ja | Etappe 4 |
| *optional M* | Minimalzähler Website | nach Anwalt | Anwalt |

**Aufräumen im Bestand (eigener kleiner Schritt):**
- `track-event` soll keine IP mehr speichern.
- `tracking_session_id` aus dem sessionStorage entfernen.
- Prüfen, ob `matchunt.intake.anon` nötig ist.
- `redactedPath` um die fehlenden Token-Seiten ergänzen.

---

## 11. Entscheidungen

**Getroffen:**
- 30.11.: **Variante A + 2**.
  - „Nutzung & Verhalten“ wird ein eigener Menüpunkt mit den Reitern Übersicht · Weg · Kunden · Headhunter · Seiten · Personen · Aufzeichnungen · Steuern.
  - Die Übersicht bleibt wie in A und bekommt einen Quellen-Filter.
  - Der Reiter „Weg“ aus C zeigt Website → Einstellung je Quelle, mit Umschalter Kunden / Headhunter.
  - In Kunden- und Recruiter-Detail kommt ein Link „Zeitleiste“.
  - „Website & Besucher“ bleibt eigener Menüpunkt für Kampagnen-Links, Sprachen, Firmen und Einwilligungen. Die Zeile „Website besucht“ im Weg kommt von dort.
  - Abschnitt 7 (Variante C) ist damit überholt.
- 30.11.: Heatmaps und Aufzeichnungen nach **Weg 3**.
  - Reiter „Seiten“: Eine Seite zeigt Zahlen, die Heatmap (Klicks, Bewegung, Klicks ins Leere; Abbrecher oder alle) und die Aufzeichnungen der Abbrecher nebeneinander.
  - Einstieg aus „Wo abgebrochen wird → Ansehen“.
  - Der eigene Abspieler läuft im Admin, die Daten holt der Server aus PostHog.
  - Der Reiter „Aufzeichnungen“ bleibt für die Suche über alle Seiten.

- 30.11.: **Alle Etappen nacheinander fertig bauen** (Marko: „mach alles schön nacheinander fertig“). Die Reihenfolge ist die Empfehlung aus Abschnitt 10: zuerst die Server-Kennzahlen. Vor jeder Etappe gibt es Wireframes aller ihrer Screens, gebaut wird erst nach OK.
- Für die übrigen Punkte gelten die Empfehlungen als Arbeitsgrundlage. Wireframes dazu kommen, wenn die jeweilige Etappe dran ist:
  - Minimalzähler auf der Website ohne Einwilligung: erst nach Anwalt
  - Einwilligung in der App für Kunden und Headhunter: ja, zwei Stufen (Statistik / Seite verbessern), Etappe 3
  - Stellentitel aus dem Suchfeld: speichern, gekürzt; Anwalt prüft nebenbei
  - Fehler: eigener Fehler-Melder, Etappe 2; Sentry nur bei Bedarf
  - Aufbewahrung: Rohdaten 6 Monate, Tageswerte 25 Monate, Fehler 90 Tage, Aufzeichnungen 30 Tage

**Offen:**

1. Wie die uncommittete Herkunft-Arbeit (Worktree `herkunft`) hierher kommt. Ohne sie zeigt der Reiter „Weg“ nur die Quelle aus Aufnahme-Links (Kampagnen-Link oder Website-Knopf), nicht „LinkedIn / Google / Empfehlung“.

---

## 12. Fragen an den Anwalt

1. Fehler-Melder ohne Einwilligung: Trägt § 25 Abs. 2 Nr. 2 TDDDG (DSK Rn. 90) bei Meldung, Seite, Version und Browser-Familie, ohne Kennung?
2. Minimalzähler ohne Einwilligung: Seitenaufruf mit Pfad, Herkunftsseite und Sprache, keine Kennung, kein Auslesen von Geräteeigenschaften (DSK Rn. 88, EDPB 2/2023 Rn. 33, 42–55)?
3. Server-Ereignisse eingeloggter Nutzer auf Art. 6 Abs. 1 lit. f: Reicht unsere Abwägung? Was gehört in die Nutzungsbedingungen?
4. „Zuletzt aktiv“ aus einer Anfrage, die die App ohnehin beim Start stellt: kein zusätzlicher Gerätezugriff?
5. `matchunt.intake.anon` im localStorage der Aufnahme: unbedingt erforderlich oder einwilligungspflichtig?
6. Einwilligung in der App: Gestaltung, Kopplungsverbot, Nachweis
7. Aufzeichnungen eingeloggter Nutzer (Texte geschwärzt, Kandidatenbereiche ausgenommen): DSFA nötig?
8. Headhunter: Fällt Matchunt unter die Plattformarbeitsrichtlinie 2024/2831? Welche Grenzen gelten dann für Nutzungsdaten?
9. Stellentitel aus dem Suchfeld speichern: unbedenklich?
10. PostHog: AV-Vertrag, Subprozessoren, KI-Funktionen

---

## 13. Quellen

- DSK, Orientierungshilfe Digitale Dienste 1.2 (11/2024): https://datenschutzkonferenz-online.de/media/oh/OH_Digitale_Dienste.pdf (Rn. 21, 23, 24, 26, 71, 87–90, 109)
- EDPB Leitlinien 2/2023, Version 2 (10/2024): https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf
- EDPB Leitlinien 2/2019 (Art. 6 Abs. 1 lit. b): https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-22019-processing-personal-data-under-article-61b_en
- VG Hannover, 19.03.2025, 10 A 5385/22 (Tag Manager braucht Einwilligung)
- Digital Omnibus, COM(2025) 837; Rat 21.10.2026: https://www.consilium.europa.eu/en/press/press-releases/2026/10/21/digital-rulebook-council-agrees-position-to-simplify-data-protection-privacy-and-cyber-reporting-rules/ ; Parlament: https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2025/0360(COD)
- Plattformarbeitsrichtlinie 2024/2831: https://eur-lex.europa.eu/eli/dir/2024/2831/oj
- § 87 BetrVG: https://www.gesetze-im-internet.de/betrvg/__87.html
- PostHog: Preise https://posthog.com/pricing · DSGVO https://posthog.com/docs/privacy/gdpr-compliance · AV-Vertrag https://posthog.com/dpa · Aufzeichnung https://posthog.com/docs/session-replay/privacy · Heatmaps https://posthog.com/docs/toolbar/heatmaps · Cookieless https://github.com/PostHog/posthog.com/blob/master/contents/tutorials/cookieless-tracking.md · JS-Einstellungen https://posthog.com/docs/libraries/js/config
- Sentry Datenstandort: https://docs.sentry.io/organization/data-storage-location/ · Preise https://sentry.io/pricing/
- Matomo und TDDDG: https://matomo.org/faq/new-to-piwik/configure-matomo-analytics-for-tdddg-ttdsg-compliance/
- Plausible https://plausible.io/data-policy · Pirsch https://pirsch.io/ · Mouseflow Subprozessoren https://mouseflow.com/legal/subprocessors/
- Google Search Console: https://support.google.com/webmasters/answer/7576553

---

## 14. Bauplan Etappe 1 (Server-Kennzahlen)

Stand 30.11.2026, nach Prüfung der Datenquellen im Code. Keine Messung im Browser, keine Einwilligung nötig.

### 14.1 Woher jede Zahl kommt

| Zahl | Quelle (vorhanden) |
|---|---|
| Vertrag gegengezeichnet | `client_framework_agreements.countersigned_at` |
| Rundgang gesehen | `auth.users.raw_user_meta_data->>'client_app_tour_seen_at'` |
| Stelle live | `jobs.approved_at` (+ `activity_logs` mit `new_status = 'published'`) |
| Bewerbung angesehen | `activity_logs` `candidate_profile_viewed`, `entity_type = 'submission'`, ohne Admin-Aufrufe (wie `my_submission_jobs`); erst seit 10.07.2026 erfasst |
| Entscheidung, Interview, Angebot, Einstellung | Stufenwechsel in `activity_logs` (`entity_type = 'submissions'`), `rejections`, `interviews`, `offers`, `placements` |
| Reaktionszeit | `submissions.submitted_at` → erste Ansicht → erste Entscheidung |
| Ungesehene Bewerbungen | offen, älter als 3 Tage, keine Ansicht durch den Kunden |
| Aufnahme: Schritt und Abbruch | `intake_link_events` + Zustände in `intake_drafts` (`capture_state`, `identity_state`, `commercial_state`, `review_state`, `last_activity_at`) |
| Headhunter-Onboarding | `auth.users.created_at` (Code angefordert), `email_confirmed_at`, `recruiter_onboarding_cases` (`created_at`, `state`, `profile`, `reviewed_at`, `entry_source`), `recruiter_onboarding_audit` (`case.review`), `recruiter_contract_envelopes.recruiter_signed_at`, `activity_logs` `verified` |
| „Ich suche“ | `recruiter_job_activations.company_revealed_at` (erster Start; `activated_at` wird bei Neustart überschrieben) |
| Kandidat angelegt, eingereicht | `candidates.created_at`, `submissions.submitted_at` je `recruiter_id` |
| Werkzeuge | `candidate_interview_notes` (Live-Interview), `candidate_documents` (Lebenslauf), `recruiter_bookings` (Terminseite), `academy_*`, `recruiter_tasks.completed_at` |

### 14.2 Lücken und wie wir sie schließen

1. **„Zuletzt da“ und „aktive Tage“ gibt es nicht als Spalte.**
   - Neu: eine kleine Tabelle `usage_active_days` (Person, Tag, Rolle). Ein täglicher Lauf füllt sie aus den Daten, die der Anmeldedienst ohnehin führt: `auth.sessions` (`refreshed_at` / `updated_at`, wenn vorhanden, sonst `auth.users.last_sign_in_at`) und aus Handlungen an diesem Tag (`activity_logs`, Nachrichten, erledigte Aufgaben, Aufnahme-Speicherungen).
   - Kein Browser-Code, rein auf dem Server.
   - Die Historie beginnt mit dem Bau. Für die Zeit davor zählen nur Handlungen.
2. **Headhunter-Onboarding hat keine Zeit je Karte.** Die erreichte Stelle leiten wir aus dem gespeicherten Profil ab. In der Zeichnung wird „Angaben 3 von 5“ deshalb zu „bei Angaben“. Der erste Schritt heißt „Code angefordert“ statt „Onboarding geöffnet“, denn vorher speichert der Server nichts.
3. **„Stelle geöffnet“ durch Headhunter** und **fehlgeschlagene Lebenslauf-Uploads** speichert der Server heute nicht. Das kommt mit Etappe 3 (Browser-Zähler mit Einwilligung) bzw. Etappe 2 (Fehler-Melder). In Etappe 1 bleiben diese Felder weg.
4. **Interne Konten:** Admins zählen nie mit. Konten und Firmen mit „Test“ im Namen sind standardmäßig ausgeblendet. Ein Schalter „Test-Konten mitzählen“ zeigt sie, für die lokale Prüfung.

### 14.3 Was gebaut wird

**Datenbank** (eine Migration, Lovable-Auftrag voraussichtlich Nr. 69, vor dem Push neu prüfen):
- Tabelle `usage_active_days`, nur Server schreibt, nur Admin liest. Erst GRANT, dann RLS.
- Funktion `nutzung_aktive_tage_erfassen()` plus täglicher Lauf (einmal pro Nacht).
- Lese-Funktionen für den Admin, alle `SECURITY DEFINER` mit Rollenprüfung im Inneren (Muster wie `admin_liga_table`):
  - `admin_nutzung_uebersicht`
  - `admin_nutzung_weg`
  - `admin_nutzung_kunden`
  - `admin_nutzung_stellen`
  - `admin_nutzung_aufnahmen_abgebrochen`
  - `admin_nutzung_headhunter`
  - `admin_nutzung_zeitleiste`
  - `admin_nutzung_suche`
- `platform_events` und `track-event` bleiben unberührt.

**Oberfläche:**
- `src/pages/admin/AdminNutzung.tsx` (Adresse `/admin/nutzung`, Menüpunkt „Nutzung & Verhalten“ nach „Analytics“)
- `src/components/admin/nutzung/*` mit den Reitern Übersicht, Weg, Kunden, Headhunter, Personen. Seiten, Aufzeichnungen und Steuern sind als „später“ sichtbar.
- `src/hooks/useNutzung.ts`
- `src/lib/nutzung.ts` (Rechnungen, mit Tests)
- Link „Zeitleiste ansehen“ in der Kunden-Akte und beim Headhunter

**Prüfung:**
- `node scripts/check-migrations.mjs`
- `npx tsc --noEmit -p tsconfig.app.json` (auch mit TypeScript 5.9)
- `vitest`
- Lokale Datenbank (Docker) mit Testdaten, die „Test“ im Namen tragen
- Durchklicken im Preview, hell und dunkel

### 14.4 Quelle im Reiter „Weg“

Ohne die Herkunft-Arbeit kennt der Weg bei Kunden nur den Aufnahme-Link (Website-Knopf, Kampagnen-Link, persönlicher Link). Bei Headhuntern kennt er nur Einladung oder Website. Mit der Herkunft-Arbeit kommen LinkedIn, Google, Empfehlung usw. dazu (`intake_drafts.herkunft`, `quelle`).

---

## 15. Stand Etappe 1 (30.11.2026, lokal gebaut, nicht gepusht)

**Gebaut:**
- Herkunft-Arbeit aus dem Worktree `herkunft` übernommen (b7182f4). Der Kontakt-Schritt ist an das neue Abschnitts-Aussehen angepasst.
- Migration `20261130180000_nutzung_etappe1.sql` (siehe 14.3). Lokal angewandt, alle Funktionen als Admin aufgerufen. Ein Nicht-Admin bekommt „Nur für Admins.“
- Seite `/admin/nutzung`, Menüpunkt „Nutzung & Verhalten“ nach „Analytics“:
  - Fertig: die Reiter Übersicht, Weg (Kunden / Headhunter), Kunden, Headhunter und Personen.
  - Als „später“ sichtbar: Seiten, Aufzeichnungen und Steuern.
  - Schalter „Test-Konten mitzählen“. Zeitraum und Auswahl stehen in der Adresse.
- Links in beide Richtungen:
  - Kunden-Details (`/admin/clients?konto=…`) ↔ Zeitleiste
  - Recruiter-Akte (`/admin/recruiters?konto=…`) ↔ Zeitleiste

**Abweichungen von den Wireframes:**
- Kunden-Weg in echter Reihenfolge: abgeschickt → Vertrag unterschrieben → von Matchunt bestätigt → Stelle live. Ein abgeschickter, nicht unterschriebener Entwurf steht bei „Vertrag“.
- Headhunter-Weg beginnt bei „Onboarding begonnen“. Die Karten haben keine eigene Zeit, die erreichte Stelle kommt aus dem Profil.
- „Stelle geöffnet“ und fehlgeschlagene Uploads fehlen, siehe 14.2.

**Geprüft:**
- check-migrations
- `tsc -p tsconfig.app.json`, auch mit TypeScript 5.9
- 16 Vitest-Tests
- Preview hell und dunkel

Lokal ist die Seitenleiste leer, weil das lokale Admin-Testkonto zwei Rollen hat (client + admin). Die bestehende Rollenabfrage (`maybeSingle`) scheitert daran. Das gilt auf jeder Admin-Seite und betrifft nicht den Neubau.

**Übergabe an Lovable (vorbereitet, erst nach OK):**
- Ein Auftrag, voraussichtlich Nr. 69. Die Nummer vor dem Push in `LOVABLE_DB_PROMPTS.md` neu prüfen.
- Migrationen in dieser Reihenfolge:
  1. `20261124120000_herkunft_anfragen.sql`
  2. `20261130180000_nutzung_etappe1.sql`
- Functions neu ausrollen, weil `_shared/intake-core.ts` geändert ist: `intake-draft`, `intake-start`, `intake-verify-email`, `intake-submit`.
- Danach Publish.
- Nach dem Lauf prüfen:
  - `drizzle/migrations/meta/_journal.json` gegen die beiden Dateien abgleichen.
  - Live einmal `/admin/nutzung` öffnen.
  - Testen, ob `auth.sessions` lesbar ist. Sonst zählt „zuletzt da“ nur Anmeldungen und Handlungen, die Seite funktioniert trotzdem.

---

## 16. Heatmap vorgezogen: Website und Aufnahme (01.12.2026, lokal gebaut, nicht gepusht)

**Entschieden:**
- Marko zieht die Heatmap vor, zuerst für Website und Aufnahme.
- Die Aufnahme fragt nicht (Variante C). Es gilt die Wahl von der Website, beide nutzen ein Cookie. Geändert wird über „Cookie-Einstellungen“ im Fuß der Aufnahme.

**Gebaut:**
- **Einwilligung** (`src/lib/einwilligung.ts`, `einwilligungTexte.ts`, `components/einwilligung/Einwilligung.tsx`):
  - Design aus dem Labor (24.11.), Text angepasst: nur PostHog Frankfurt, keine Werbung, gilt für Website und Aufnahme.
  - Zwecke: Statistik und Seite verbessern. Texte in de, en, sv und nb; sv und nb sind nicht gegengelesen.
  - Cookie `mu_einwilligung`, Fassung 1.
  - Nachweis ohne Name und IP in `usage_consents`, Migration `20261201090000_nutzung_einwilligung.sql`.
  - Der alte App-Hinweis fragt nicht noch einmal, wenn schon entschieden wurde.
  - Der Fuß-Link der Website zeigt auf die neuen Einstellungen. Das Kopier-Skript ist angepasst.
- **PostHog** (`src/lib/posthog.ts`):
  - Wird erst nach Zustimmung geladen, als `posthog-js/full/no-external`, also ohne fremde Skripte.
  - Texte, Eingaben und Attribute sind geschwärzt. Netzwerk und Performance werden nicht erfasst.
  - Adressen ohne Token: `/start/<token>` wird zu `/aufnahme/<schritt>`.
  - Website und Aufnahme haben getrennte Kennungen. Es gibt kein `identify`.
  - Ohne `VITE_POSTHOG_KEY` passiert nichts.
- **Function `nutzung-posthog`**, nur Admin: status, seiten, heatmap, aufzeichnungen, abspielen, loeschen. Mit kleinem Zwischenspeicher, weil der Gratis-Tarif für Aufzeichnungen nur 12 Abrufe je Minute erlaubt.
- **Admin, Nutzung & Verhalten:**
  - Reiter „Seiten“: Liste und Einzelseite nach Weg 3, also Heatmap mit Klicks, Bewegung, Wutklicks und Scrollen, Umschalter Rechner/Handy, daneben die Aufzeichnungen der Abbrecher.
  - Reiter „Aufzeichnungen“ mit eigenem Abspieler (`posthog-js/rrweb`, Entpacken mit `fflate`) und Löschen-Knopf.
  - Übersicht: „Wo abgebrochen wird → Ansehen“ springt auf den Aufnahme-Schritt.
- **Website & Besucher › Einwilligungen:** Zustimmung je Zweck, Ort und Sprache, Fassung.
- **Pakete:** `posthog-js` 1.456.2 und `fflate` stehen in package.json und package-lock.json. Lokal liegen sie in einem eigenen Ordner, das gemeinsame node_modules ist unverändert.

**Geprüft (lokal):**
- tsc
- 25 Vitest-Tests, darunter das Umschreiben der Tokens und das Entpacken der Aufzeichnungen
- Deno-Check der Function
- check-migrations
- Preview: erste Frage, Einstellungen, Nachweis in der Datenbank, Fuß-Link, Aufnahme ohne Frage, Einstellungen in der Aufnahme mit der Website-Wahl, Admin-Reiter ohne PostHog („nicht verbunden“), Auswertung der Einwilligungen

**Nicht geprüft (braucht echte PostHog-Daten):** Heatmap-Punkte und Hintergrund, Abspielen, Seitenzahlen, Abbrecher-Liste. Die PostHog-Schnittstellen sind nach Doku und Quellcode gebaut (Stand 30.11.2026).

**Was Marko tun muss:**
1. Konto auf eu.posthog.com (Region EU), Projekt „Matchunt“. Die KI-Funktionen in den Organisations-Einstellungen ausschalten, ebenso „AI training“.
2. AV-Vertrag über posthog.com/dpa anfordern.
3. Für Heatmaps aller Seiten den Tarif „nach Verbrauch“ mit Ausgabengrenze wählen. Im Gratis-Tarif gibt es Heatmaps nur für 3 Seiten.
4. Aufbewahrung der Aufzeichnungen in PostHog auf 30 Tage stellen.
5. Den Projekt-Schlüssel `phc_…` geben. Er kommt als `VITE_POSTHOG_KEY` in die `.env`, er ist öffentlich.
6. Den persönlichen Schlüssel eines eigenen Dienst-Nutzers in PostHog anlegen, mit den Rechten query:read, heatmap:read, session_recording:read und session_recording:write. Ihn selbst als Supabase-Secret `POSTHOG_PERSONAL_API_KEY` eintragen, dazu `POSTHOG_PROJECT_ID`.

**Übergabe an Lovable (zusammen mit Abschnitt 15, ein Auftrag):**
- Migrationen 20261124120000 → 20261130180000 → 20261201090000
- Functions `intake-draft`, `intake-start`, `intake-verify-email`, `intake-submit`, neu `nutzung-posthog` (verify_jwt = true)
- Pakete installieren, dann Publish

**Datenschutzerklärung:** Abschnitt zu PostHog (Zweck, Frankfurt, Fristen, Widerruf) vor dem Livegang ergänzen. Das ist Anwaltsthema, siehe Abschnitt 12.

### 16.1 PostHog eingerichtet (01.12.2026)

**Konto:** Marko hat sich auf eu.posthog.com angemeldet. Projekt 376600, Region EU Cloud, Tarif Free.

**Eingestellt:**
- KI-Funktionen mit externen Diensten aus; KI-Training aus.
- IP-Adressen werden verworfen (Projekt und Standard).
- Aufzeichnungen:
  - an, Schwärzung „Total privacy“, Aufbewahrung 30 Tage
  - Konsolen-Logs, Netzwerk, Header und Inhalte aus
- Autocapture an, Web Vitals aus, Klicks ins Leere an.
- Heatmaps an. Gratis-Tarif, 3 Adressen: `https://matchunt.ai/aufnahme/*`, `https://matchunt.ai/`, `https://matchunt.ai/headhunter`. Die Grenze erzwingt PostHog laut eigener Angabe noch nicht.
- Datenquellen bewusst nicht angebunden: keine Personendaten aus Supabase zu PostHog.

**Projekt-Schlüssel:** `VITE_POSTHOG_KEY` in `.env` (öffentlich, „safe to use in public apps“). Projekt-Nummer als Standard in der Function.

**Lokal echt getestet:**
- Website-Seitenaufruf kam an als `…/?quelle=test-lokal`.
- Klick in der Aufnahme kam an als `…/aufnahme/stelle`, ohne Token.
- Website und Aufnahme laufen mit getrennten Kennungen.
- In der Aufzeichnung sind alle Texte als Sternchen geschwärzt.
- Die lokalen Testdaten (Adresse nutzung.localhost) zählen in der Function nicht mit (`POSTHOG_HOSTS`, Standard matchunt.ai).

**AV-Vertrag:** unter Organisation › Legal documents vorbereitet (Bluewater & Bridge GmbH, Adlzreiterstraße 2, 80337 München; Fassung „Drab and dull“). Offen sind die E-Mail des Unterzeichners, „Send for signature“ und die Unterschrift durch Marko (PandaDoc).

**Offen bei Marko:**
1. Den AV-Vertrag absenden und unterschreiben.
2. Einen persönlichen API-Schlüssel anlegen (Settings › User › Personal API keys) mit den Rechten query:read, heatmap:read, session_recording:read und session_recording:write. Er wird beim Lovable-Auftrag als Secret `POSTHOG_PERSONAL_API_KEY` eingetragen, nicht im Chat.
3. Optional: Tarif „nach Verbrauch“ mit Ausgabengrenze, für Heatmaps aller Seiten.

## 17. PostHog vollständig durchgesehen: was es noch liefern könnte (01.12.2026)

Geprüft im Konto (Projekt 376600, EU, Gratis-Tarif): alle Bausteine der Navigation, alle Einstellungsseiten,
die Freimengen laut Abrechnung, die Vorlagen für Umwandlungen und Weitergaben, die Liste der Fremdquellen.
Bewertet aus Sicht von Matchunt: Was hilft uns, mehr Kunden und Headhunter zu gewinnen und die Website
und Aufnahme besser zu machen, ohne unsere Leitplanken zu verletzen (keine Erkennung einzelner Besucher,
Kandidatendaten nie, Nutzungsdaten nie für Liga/Status/Honorar, Browser-Daten nur mit Einwilligung).

> Hinweis 01.12.: Marko will nichts vorab ausgeschlossen sehen. Die vollständige Liste aller Möglichkeiten,
> nach Aufwand sortiert und ohne „nein“, steht in Abschnitt 18; die Bewertungen hier sind nur meine Einschätzung.

Bewertung: **hoch** = jetzt angehen · **mittel** = bald, wenn Stufe davor steht · **später** = erst mit mehr
Besuchern oder mit der Plattform-Einwilligung (Etappe 3) · **nein** = passt nicht oder verletzt eine Leitplanke.

### 17.1 Was heute läuft

| Baustein | Stand |
|---|---|
| Seitenaufrufe, Verlassen, Sitzungen (Website + Aufnahme getrennt) | an, nur mit Einwilligung „Statistik“ |
| Ort aus IP (Land, Bundesland, Stadt, PLZ, Koordinaten) | kommt an, IP selbst verworfen; im Admin nicht gezeigt |
| Herkunftsseite, Einstiegsseite, Kampagnen-Parameter | kommt an; im Admin nicht gezeigt |
| Gerät, Browser, System, Bildschirm, Sprache, Zeitzone | kommt an; im Admin nicht gezeigt |
| Klicks automatisch (Autocapture) | an, aber Beschriftung geschwärzt → Knöpfe nicht unterscheidbar |
| Heatmaps, Klicks ins Leere, Wutklicks | an bei „Seite verbessern“; Admin › Seiten |
| Aufzeichnungen (alles geschwärzt, 30 Tage) | an bei „Seite verbessern“; Admin › Aufzeichnungen |
| KI-Funktionen von PostHog | aus (Datenfreigabe für KI nicht erteilt) |
| Projekt-Zeitzone / Währung | UTC / USD (sollte Europe/Berlin / EUR sein) |
| Freigegebene Domains (für Toolbar und Domain-Filter) | keine eingetragen |
| Interne Besuche ausfiltern | nur Standard-Filter für angemeldete PostHog-Nutzer; unsere Website-Besuche zählen voll mit (7 von 8 Sitzungen am 01.12. = Zagreb, also wir) |

### 17.2 Alle Bausteine, nach Zweck geordnet

**A. Besucher und Herkunft (Web analytics)**

| Baustein | Was er liefert | Was Matchunt davon hat | Bewertung | Recht | Kosten |
|---|---|---|---|---|---|
| Kanäle | Google, LinkedIn, KI-Assistent, E-Mail, Direkt, bezahlt … automatisch eingeordnet | Wo wir posten und schreiben sollen, belegt statt geschätzt; KI-Kanal passt zur SEO-/KI-Strategie | hoch | Statistik | frei |
| Eigene Kanal-Regeln | z. B. `?quelle=…` als „Kampagnen-Link“, Partner-Seiten als „Empfehlung“ | Unsere Kampagnen-Links tauchen sauber als eigener Kanal auf | hoch | – | frei |
| Geografie | Weltkarte, Länder, Bundesländer, Städte | DACH-Verteilung, Städte für Messen/Veranstaltungen, Sprachseiten (sv/nb) rechtfertigen | hoch | Statistik; Datenschutztext ergänzen | frei |
| Geräte, Browser, System, Bildschirm | Anteile | Ob Website/Aufnahme vor allem am Handy laufen | hoch | Statistik | frei |
| Sprache, Zeitzone | Anteile | Welche Sprachfassungen sich lohnen | mittel | Statistik | frei |
| Pfade | Wege durch die Website, Einstieg und Ausstieg | Wo Besucher hängen bleiben, bevor sie zur Aufnahme kommen | hoch | Statistik | frei |
| Aktive Stunden | Wochentag × Uhrzeit | Wann LinkedIn-Beiträge und Mails rausgehen sollten | mittel | Statistik | frei |
| Wiederkehrer (Retention) | Kommen Besucher in Woche 2, 3 wieder? | Wie lange Firmen „überlegen“, bevor sie anfragen | mittel | Statistik | frei |
| Live | Wer gerade auf der Seite ist (Zahl, Seite, Land) | „Gerade 3 Besucher“ während eines LinkedIn-Beitrags | mittel | Statistik | frei |
| Seitenbericht (Page reports) | Alles zu einer Seite: Quellen, Geräte, Weiterklicks | Je Seite entscheiden, was weg kann | mittel | Statistik | frei |
| Frustrierende Seiten | Seiten mit Wutklicks, Klicks ins Leere, Fehlern | Haben wir in „Seiten“; Liste ergänzt | mittel | Seite verbessern | frei |
| Ladezeit (Web Vitals: LCP, INP, CLS, FCP) | Wie schnell Seiten laden und reagieren, je Seite/Gerät | Langsame Handy-Seiten kosten Anfragen; auch für Google wichtig | hoch | Statistik | frei |
| Ziele (Conversions) | „Demo gebucht“, „Aufnahme begonnen“ als Ziel je Kanal/Land | Welcher Kanal bringt Anfragen, nicht nur Besuche | hoch | Statistik | frei |
| Absprung-Dauer | ab wann ein Besuch kein Absprung ist (Standard 10 s) | auf 10 s lassen | – | – | – |

**B. Verhalten auf den Seiten**

| Baustein | Was er liefert | Was Matchunt davon hat | Bewertung | Recht | Kosten |
|---|---|---|---|---|---|
| Benannte Klicks (`data-attr` + Aktionen) | Knöpfe trotz Schwärzung unterscheidbar: „Demo buchen“, „Für Headhunter“, „Stelle anfragen“ | Welche Knöpfe ziehen, je Kanal und Land | hoch | Statistik | frei |
| Trichter (Funnels) | Startseite → Für Headhunter → Demo buchen → gebucht, mit Abbruch je Schritt | Genau sehen, wo Interessenten aussteigen | hoch | Statistik | frei |
| Toolbar | Heatmap direkt über der echten Seite, im eigenen Browser | Schneller als Admin-Ansicht beim Durchklicken | mittel | nur für uns | frei |
| Aufzeichnung nur bei Bedarf (Auslöser) | z. B. nur Sitzungen, die die Aufnahme erreichen oder Wutklicks haben; Mindestdauer | Spart Freimenge (5.000/Monat), weniger Datenmenge | mittel | Seite verbessern | frei |
| Konsole/Netzwerk in Aufzeichnungen | technische Fehler zur Aufzeichnung | bewusst aus (könnte Tokens/Daten enthalten) | nein | – | – |
| Leinwand (Canvas) aufzeichnen | Zeichnungen/Diagramme | brauchen wir nicht | nein | – | – |
| Kohorten | Gruppen wie „kam 3× wieder“ | Website: wenig Nutzen; Plattform später | später | – | frei |
| Lebenszyklus / Klebrigkeit | neu, wiederkehrend, eingeschlafen | Plattform (Etappe 3); haben wir serverseitig | später | – | frei |

**C. Besucher fragen (Surveys, 1.500 Antworten/Monat frei)**

| Umfrage | Wo | Was Matchunt davon hat | Bewertung | Recht |
|---|---|---|---|---|
| „Wie haben Sie von uns erfahren?“ | Website, nach 30 s oder beim Verlassen | Herkunft auch ohne Link; ergänzt die Frage in der Aufnahme | mittel | Seite verbessern; freiwillig |
| „Was hat gefehlt?“ | Aufnahme, wenn jemand abbricht | Grund für Abbruch statt nur die Zahl | hoch | Seite verbessern; freiwillig, kein Freitext-Zwang |
| Zufriedenheit nach Demo / nach Besetzung | Plattform | Kunden- und Headhunter-Stimmung | später (Etappe 3) | App-Einwilligung |

**D. Testen und Steuern**

| Baustein | Was er liefert | Bewertung | Warum |
|---|---|---|---|
| A/B-Tests (Experiments) | Zwei Fassungen einer Überschrift/eines Knopfs gegeneinander | später | Bei heute ~10 Besuchen/Tag nicht aussagekräftig; ab ~1.000 Besuchen/Woche |
| Funktions-Schalter (Feature flags) | Neue Funktion erst für einen Teil der Nutzer | später/nein | Entschieden: Schalter bauen wir selbst (Abschnitt 11) |
| Frühzugang (Early access) | Headhunter melden sich für Neues an | später | Plattform |

**E. Fehler und Technik**

| Baustein | Was er liefert | Bewertung | Warum |
|---|---|---|---|
| Fehler-Erfassung (Error tracking, 100.000/Monat frei) | JavaScript-Fehler mit Seite, Browser, Häufigkeit | mittel | Etappe 2 (Fehler-Melder). Über PostHog nur bei Besuchern mit Einwilligung; für alle Besucher eigener Melder (Anwalt, DSK Rn. 90) |
| CSP-Berichte | Wenn der Browser ein fremdes Skript blockiert | mittel | Technische Sicherheit; keine Personendaten außer Seite/Browser |
| KI-Aufrufe beobachten (AI observability) | Kosten, Dauer, Fehler unserer KI-Funktionen | später | Nur ohne Inhalte (Kandidatendaten nie); eher eigene Messung in Supabase |
| Logs, Tracing, Metrics | Server-Protokolle | nein | Supabase hat eigene Protokolle |

**F. Fremddaten einbinden (Sources, 1 Mio. Zeilen/Monat frei)**

| Quelle | Was sie liefert | Bewertung | Recht |
|---|---|---|---|
| Google Search Console | Suchbegriffe, Einblendungen, Klicks, Position je Seite | hoch | keine Besucherdaten, nur Summen; passt zur SEO-Landkarte |
| LinkedIn Pages | Follower, Reichweite und Klicks der Matchunt-Seite und Beiträge | hoch | Summen der eigenen Seite |
| Bing Webmaster Tools | wie Search Console, für Bing (auch Quelle für ChatGPT-Suche) | mittel | Summen |
| Google Ads / LinkedIn Ads / Meta Ads | Kosten je Kampagne → „Kosten pro Anfrage“ (Marketing analytics) | später | erst wenn wir Werbung schalten |
| Ahrefs, Semrush | SEO-Daten | nein | kein Budget (siehe SEO-Notiz) |
| Supabase / Postgres, Personio, DocuSign, Calendly | unsere eigenen Datenbanken und Werkzeuge | **nein** | würde Kunden-, Headhunter- und Kandidatendaten zu PostHog kopieren; Auswertung der Plattform bleibt in Supabase |

**G. Weitergeben (Destinations, 10.000 Auslöser/Monat frei)**

| Ziel | Wofür | Bewertung | Recht |
|---|---|---|---|
| Microsoft Teams / Slack | Hinweis „Demo-Knopf auf der Website geklickt, LinkedIn, Bayern“ in Echtzeit | mittel | anonym, nur Summen-Angaben; kein Namensbezug |
| Webhook an unsere Function | Kennzahlen täglich in Supabase spiegeln | später | nur Summen |
| Werbe-Rückmeldungen (Google/LinkedIn/Meta Ads Conversions) | Werbenetz lernt, wer anfragt | nein | bräuchte eigene Einwilligung „Marketing“, die wir nicht haben |
| Clearbit und ähnliche (Firmen-Erkennung) | Firma hinter dem Besuch | **nein** | rote Linie |

**H. Auswerten und Berichten**

| Baustein | Was er liefert | Bewertung |
|---|---|---|
| Berichte per Mail (Subscriptions) | Montags die Website-Zahlen im Postfach | hoch |
| Alarme (Alerts) | Mail, wenn z. B. Aufnahme-Abbrüche über 70 % steigen oder Besuche einbrechen | mittel |
| Notizen im Verlauf (Annotations) | „03.12. LinkedIn-Beitrag“, „Website-Umbau“ – erklärt Ausschläge | hoch |
| Dashboards, Notebooks, SQL-Editor | eigene Auswertungen in PostHog | mittel (für uns; der Admin bleibt die Hauptansicht) |
| Endpoints | feste Abfragen als Schnittstelle | mittel (macht unsere Function stabiler) |

**I. Datenschutz und Datenqualität**

| Baustein | Was er tut | Bewertung |
|---|---|---|
| Umwandlung „Filter Properties“ | PLZ und Koordinaten vor dem Speichern verwerfen | hoch |
| Umwandlung „Filter Bot Events“ | Roboter-Besuche raus | hoch |
| Umwandlung „URL Parameter Masking“ | zweite Sicherung gegen Tokens in Adressen (erste: unser `before_send`) | mittel |
| Interne Besuche kennzeichnen | Besuche aus dem Admin-Browser bekommen `intern`, Filter blendet sie aus | hoch |
| Projekt: Zeitzone Europe/Berlin, Währung EUR, Woche ab Montag | Zahlen nach deutscher Zeit | hoch |
| Freigegebene Domains (matchunt.ai, www) | Toolbar und Domain-Filter funktionieren | hoch |
| Eigener Weg über matchunt.ai (Reverse Proxy) | Werbeblocker verschlucken weniger Daten (oft 10–30 %) | mittel – Preis/Verfügbarkeit im Gratis-Tarif prüfen*; Datenschutztext ändert sich kaum |
| Zählen ohne Cookies (Cookieless) | Besucher ohne Einwilligung grob zählen | nur nach Anwalt (DSK Rn. 24: auch ohne Cookie einwilligungspflichtig) |
| Aufbewahrung | Ereignisse 1 Jahr, Aufzeichnungen 30 Tage | so lassen |

**J. KI-Funktionen von PostHog** – PostHog AI (Fragen in Alltagssprache), Replay Vision (KI schaut
Aufzeichnungen an), Self-driving Inbox: **nein** für jetzt. Würde Daten an KI-Unteranbieter geben;
entschieden war „KI aus“. Neu prüfen, wenn der Anwalt den Rest gesehen hat.

**K. Nicht relevant** – Workflows/Broadcasts/Transaktions-Mails (eigener Mailversand), Support-Chat,
Produkt-Touren (eigene Rundgänge), Web-Skripte, Umsatz-Auswertung (eigene Rechnungen), Gruppen-Analyse
(kostenpflichtig, Plattform läuft über Supabase), MCP-Analytics, Prompts/Evaluations, ELT, Migrationen,
Mobile Replay, Business Knowledge, Data Quality.

### 17.3 Empfehlung in Stufen

| Stufe | Inhalt | Aufwand | Braucht |
|---|---|---|---|
| **1 Einstellungen** | Zeitzone/Währung/Woche, Domains freigeben, PLZ+Koordinaten verwerfen, Roboter filtern, Ladezeit (Web Vitals) an, Kanal-Regel für `?quelle=` | ~1 Std., kein Code | Markos OK (Kontoeinstellungen) |
| **2 Admin + Messpunkte** | `intern`-Kennung; benannte Klicks (Demo buchen, Für Headhunter, Stelle anfragen, Aufnahme beginnen); Herkunft im Admin (Variante B + Filter); Ziele je Kanal; Ladezeit je Seite; Live-Zahl | 1–2 Tage | Wireframes freigeben, Datenschutztext ergänzen (Ort, Herkunftsseite, Ladezeit) |
| **3 Suche und LinkedIn** | Search Console + LinkedIn-Seite (+ Bing) anbinden; Admin-Reiter „Suche & LinkedIn“: Suchbegriffe → Besuche → Anfragen | 1 Tag | Zugänge durch Marko, Wireframes |
| **4 Fragen und Berichte** | Umfrage „Was hat gefehlt?“ in der Aufnahme, „Wie erfahren?“ auf der Website; Wochenbericht per Mail; Alarme; Notizen | 1 Tag | Texte freigeben, Datenschutztext (Umfragen) |
| **5 Später** | A/B-Tests (ab mehr Besuchern), Fehler-Erfassung (Etappe 2), Plattform (Etappe 3), eigener Weg über matchunt.ai | – | – |

### 17.4 Datenschutzerklärung: was ergänzt werden muss

- Schon heute nötig: ungefährer Ort (Land, Region, Stadt) aus der IP-Adresse, die danach verworfen wird;
  Herkunftsseite und Kampagnen-Kennung.
- Mit Stufe 1–2: Ladezeit-Messung; benannte Klicks fallen unter „Klicks“ (schon genannt).
- Mit Stufe 4: Umfragen (freiwillig, Zweck, Speicherdauer).
- Mit Stufe 3: keine Besucherdaten, keine Änderung nötig (Anwalt kurz bestätigen lassen).
- Alles als Entwurf; Anwalt prüft (Fragen 12.x).

## 18. Alles, was möglich ist – nach Aufwand, das Aufwendigste zuerst (01.12.2026)

Aufwand = Arbeitstage für Bau inkl. Admin-Ansicht, geschätzt. „Bedingung“ nennt, was rechtlich oder
organisatorisch dazugehört; nichts davon ist ausgeschlossen, die Entscheidung trifft Marko.

### Groß (ab 4 Tagen)

| Nr. | Möglichkeit | Was ihr davon habt | Aufwand | Kosten | Bedingung |
|---|---|---|---|---|---|
| 1 | Plattform voll in PostHog: Kunden und Headhunter als Personen, Firmen als Gruppen, Trichter je Rolle, Aufzeichnungen und Heatmaps der Plattform | Wie jeder Kunde und Headhunter die Plattform nutzt, bis auf Klick und Firma | 8–12 T | frei; Firmen-Gruppen kostenpflichtiger Zusatz* | App-Einwilligung, Datenschutztext, Kandidatenbereiche geschwärzt/ausgenommen, bisherige Leitplanke (Nutzung nicht für Liga/Honorar) neu entscheiden |
| 2 | Firmenerkennung auf der Website (Leadfeeder/Dealfront, Leadinfo, Snitcher o. Ä.), Admin-Reiter „Firmen auf der Website“, Abgleich mit Kunden und Anfragen, Hinweis in Teams („Firma X ist gerade auf der Headhunter-Seite“) | Welche Firmen sich umsehen, bevor sie anfragen; Vertrieb kann gezielt nachfassen | 5–7 T | laut Anbietern ab ca. 49–99 €/Monat, steigt mit Zahl erkannter Firmen* | eigener Einwilligungszweck, Anwalt, AV-Vertrag, Datenschutztext; erkennt nur Firmennetze (Homeoffice und Handy meist nicht); IP muss dafür beim Anbieter ankommen |
| 3 | Ein Faden vom ersten Website-Besuch bis zur Besetzung: Besuch, Aufnahme, Anfrage, Kunde, Besetzung über eine Kennung verbunden | Welcher Kanal am Ende Umsatz bringt, nicht nur Klicks | 5–6 T | frei | Einwilligung, Datenschutztext (heute: „getrennte Kennungen“) |
| 4 | Werbung voll messen: Google/LinkedIn/Meta Ads anbinden, Kosten pro Anfrage, Rückmeldung an die Werbenetze, Einwilligung um „Marketing“ erweitern | Werbegeld dorthin, wo Anfragen entstehen; Netze lernen, wen sie zeigen sollen | 4–6 T | Werbebudget | Einwilligung „Marketing“, Datenschutztext, US-Anbieter (Datenschutzrahmen) |

### Mittel (2–4 Tage)

| Nr. | Möglichkeit | Was ihr davon habt | Aufwand | Kosten | Bedingung |
|---|---|---|---|---|---|
| 5 | Fehler-Erfassung für Website, Aufnahme und Plattform (Etappe 2) | Fehler sehen, bevor Kunden sie melden | 3–4 T | frei bis 100.000/Monat | für Besucher ohne Einwilligung Anwalt (DSK Rn. 90) |
| 6 | Zählen ohne Einwilligung (PostHog ohne Cookies oder eigener Zähler) | Alle Besucher grob zählen, nicht nur die mit Einwilligung | 2–3 T | frei | Anwalt (DSK Rn. 24) |
| 7 | Google Search Console + LinkedIn-Seite + Bing anbinden, Admin-Reiter „Suche & LinkedIn“ | Suchbegriff → Besuch → Anfrage; welche Beiträge Besucher bringen | 2–3 T | frei | Zugänge durch Marko |
| 8 | Erinnerungs-Mail an Aufnahme-Abbrecher (E-Mail ist ab dem ersten Schritt bekannt) | Abgebrochene Anfragen zurückholen | 2–3 T | frei | Anwalt (Werbe-Mail-Regeln), Abmeldelink |
| 9 | A/B-Tests (Überschriften, Knöpfe, Reihenfolge) | Belegt, welche Fassung mehr Anfragen bringt | 2 T + 0,5 T je Test | frei | aussagekräftig ab ~1.000 Besuchen/Woche |
| 10 | Herkunft im Admin (Variante B + Filter aus C) | Länder, Städte, Kanäle, Geräte, Zeiten im eigenen Admin | 2 T | frei | Datenschutztext (Ort, Herkunftsseite) |
| 11 | KI-Aufrufe der Plattform messen | Kosten, Dauer, Fehler je KI-Funktion | 2 T | frei bis 100.000/Monat | mit Inhalten: Kandidatendaten bei PostHog; ohne Inhalte unkritisch |
| 12 | Öffnungen und Klicks unserer Mails messen | Welche Mails wirken (Einladungen, Angebote, Erinnerungen) | 2 T | frei | Einwilligung/Anwalt |
| 13 | Umsatz je Kanal (Rechnungen in PostHog) | Euro je Kanal und Kampagne | 2 T | frei | setzt Nr. 3 voraus |

### Klein (etwa 1 Tag)

| Nr. | Möglichkeit | Was ihr davon habt | Aufwand | Kosten | Bedingung |
|---|---|---|---|---|---|
| 14 | Benannte Klicks, Trichter, Ziele je Kanal | Welche Knöpfe ziehen; wo Interessenten aussteigen | 1–2 T | frei | – |
| 15 | LinkedIn Insight Tag (Website Demographics) | Firmen, Branchen, Jobtitel, Hierarchie, Firmengröße der Besucher als Anteile | 1 T | frei (LinkedIn-Werbekonto ohne Budget) | Einwilligung „Marketing“; sichtbar ab 300 LinkedIn-Mitgliedern; nur eingeloggte LinkedIn-Nutzer |
| 16 | Umfragen „Was hat gefehlt?“ (Aufnahme) und „Wie erfahren?“ (Website) | Gründe statt nur Zahlen | 1 T | frei bis 1.500 Antworten | Datenschutztext |
| 17 | Eigener Weg über matchunt.ai (Reverse Proxy) | Werbeblocker verschlucken weniger (oft 10–30 %) | 1 T | Preis prüfen* | Datenschutztext kurz |
| 18 | Supabase-Daten in PostHog spiegeln | Alles an einem Ort auswerten | 1 T | frei bis 1 Mio. Zeilen | Personendaten (auch Kandidaten) bei PostHog, Anwalt |
| 19 | Personio, DocuSign, Calendly, Outlook als Quellen | Vertrags- und Termindaten neben den Besuchen | je 0,5–1 T | frei | Personendaten bei PostHog |
| 20 | Support-Chat auf der Website | Fragen direkt beantworten | 1 T | frei* | Datenschutztext |
| 21 | Microsoft Clarity zusätzlich | Heatmaps und Aufzeichnungen ohne Seitenbegrenzung, gratis | 0,5–1 T | frei | Einwilligung, US-Anbieter |
| 22 | Google Analytics 4 zusätzlich | Vergleich, Anbindung an Google Ads | 0,5–1 T | frei | Einwilligung, US-Anbieter |

### Sehr klein (unter 1 Tag)

| Nr. | Möglichkeit | Was ihr davon habt | Aufwand | Kosten | Bedingung |
|---|---|---|---|---|---|
| 23 | Live-Zahl im Admin | „Gerade 3 Besucher, 1 in der Aufnahme“ | 0,5 T | frei | – |
| 24 | Hinweis in Teams in Echtzeit | Demo-Knopf geklickt, Aufnahme begonnen | 0,5 T | frei | – |
| 25 | Wochenbericht per Mail, Alarme, Notizen im Verlauf | Zahlen kommen zu euch | 0,5 T | frei | – |
| 26 | Eigene Besuche ausblenden | Saubere Zahlen | 0,5 T | frei | – |
| 27 | KI von PostHog: Fragen in Alltagssprache, Replay Vision fasst Aufzeichnungen zusammen | „Warum brechen Handy-Nutzer ab?“ fragen | 0,5 T | 500 bzw. 2.500 Credits frei | KI-Unteranbieter, Anwalt |
| 28 | Aufzeichnungen mit sichtbaren Texten und Bildern (nur Eingaben geschwärzt) | Sehen, welchen Text jemand liest | 0,5 T | frei | Datenschutztext ändern |
| 29 | Konsole und Netzwerk in Aufzeichnungen | Technische Fehler direkt in der Aufzeichnung | 0,5 T | frei | Tokens vorher entfernen |
| 30 | Einstellungen (Zeitzone, EUR, Domains, PLZ/Koordinaten weg, Roboter, Ladezeit, Kanal-Regel) | Grundlage für alles | 1 Std. | frei | – |

### Nur Geld, kein Aufwand

| Nr. | Möglichkeit | Kosten |
|---|---|---|
| 31 | Heatmaps für mehr als 3 Seiten | nach Verbrauch |
| 32 | Längere Aufbewahrung (Aufzeichnungen 90 Tage/1 Jahr, Ereignisse > 1 Jahr) | Aufpreis |
| 33 | Höhere Freimengen (mehr Aufzeichnungen, Umfragen) | nach Verbrauch |

### 18.1 Firmenerkennung kostenlos (geprüft 01.12.2026)

| Weg | Was ihr seht | Grenzen | Kosten | Aufwand | Bedingung |
|---|---|---|---|---|---|
| Eigenbau mit RIPE-Daten (Function prüft nach Einwilligung, wem das Netz gehört; IP wird nicht gespeichert) | Firmenname je Besuch im eigenen Admin, mit gelesenen Seiten aus PostHog | nur Firmen mit eigenem Netz (Konzerne, große Mittelständler, Hochschulen, Behörden); Telekom-/Vodafone-Anschlüsse (Homeoffice, Mittelstand) zeigen nur den Anbieter | 0 € | 3–4 T | Einwilligung, Datenschutztext, Anwalt; Abfrage geht an RIPE NCC (NL) oder an eine lokale Kopie der RIPE-Datenbank |
| LinkedIn Website Demographics (Insight Tag) | Top-Firmen, Branchen, Jobtitel als Anteile | keine Einzelbesuche; erst ab 300 LinkedIn-Mitgliedern; nur eingeloggte LinkedIn-Nutzer | 0 € | 1 T | Einwilligung „Marketing“, US-Anbieter |
| Leadfeeder Lite (Dealfront) | Name und Ort der letzten 100 Firmen der letzten 7 Tage; Seiten nur in den ersten 14 Tagen | 7 Tage Rückblick, 100 Firmen; Daten bleiben gespeichert | 0 €, ohne Ablauf | 0,5–1 T (Skript nach Einwilligung laden) | Einwilligung, Datenschutztext; EU-Verarbeitung (AWS Irland), AV-Vertrag inklusive |
| Visitor (tryvisitor.com) | 25 Firmen/Monat mit Detailseite | 25 Firmen | 0 € | 0,5 T | Einwilligung, Datenschutztext |
| HubSpot Free CRM („Prospects“) | Firmen, die die Seite besucht haben | laut Testbericht im Gratis-CRM; von HubSpot selbst nicht bestätigt* | 0 €* | 0,5–1 T | Einwilligung, US-Anbieter |
| Testzeiträume (Snitcher, Leadinfo) | voller Umfang | 14 Tage | 0 € befristet | 0,5 T | wie oben |

Probe des Eigenbaus am 01.12.: Netze von Siemens, BMW, SAP und Mercedes-Benz werden mit Firmennamen erkannt;
ein Telekom-Privatanschluss zeigt nur „Deutsche Telekom AG“.

### Nicht verfügbar

Den Namen einer einzelnen Person hinter einem anonymen Besuch gibt es für Besucher aus der EU bei keinem
seriösen Anbieter (Werkzeuge wie RB2B arbeiten nur mit US-Besuchern). Firmen (Nr. 2) und Anteile nach
Jobtitel (Nr. 15) sind das Tiefste, was verfügbar ist.

\* Preis oder Verfügbarkeit vor Entscheidung beim Anbieter prüfen.

## 19. Bauplan A–Z für alle gewählten Ergänzungen (01.12.2026)

### 19.0 Entscheidungen von Marko (01.12.)

- Gewählt: alle Nummern aus Abschnitt 18 außer **2** (Firmenerkennung, später), **17** (eigener Weg über matchunt.ai) und **18** (Supabase-Daten in PostHog).
- **8** nur so: Mail an Abbrecher geht **nie automatisch**, nur auf Knopfdruck (vorher wird oft angerufen). Abbrecher müssen im Admin **aufleuchten**.
- **Abbrecher = jeder, der eine Aufnahme startet und nicht abschickt** (auch ohne E-Mail, auch im ersten Schritt). Technisch: Entwurf existiert ab Öffnen des Links; „abgebrochen“ = nicht abgeschickt und Seite verlassen bzw. 15 Min. ohne Aktivität.
- Nr. 19: nur DocuSign und Outlook (Calendly und Personio nutzt Matchunt nicht).

### 19.1 Admin-Landkarte

| Menüpunkt | Reiter heute | Reiter neu | Nummern |
|---|---|---|---|
| Jobaufnahmen | Prüfen · Nachfassen · Alle | Prüfen · **Abbrecher** (statt Nachfassen) · Alle; Zahl in der Seitenleiste | 8, 24 |
| Website & Besucher | Übersicht · Besucher · Firmen · Kampagnen-Links · Einwilligungen · Sprachen | Übersicht (+ Faden bis Besetzung, Umsatz je Kanal) · Besucher (gefüllt) · **Suche & LinkedIn** · **Werbung** · **Tests** · **Chat** · Firmen · Kampagnen-Links · Einwilligungen · Sprachen | 3, 4, 6, 7, 9, 10, 13, 14, 15, 16, 19, 20, 23 |
| Nutzung & Verhalten | Übersicht · Weg · Kunden · Headhunter · Seiten · Personen · Aufzeichnungen · Steuern (später) | Übersicht · Weg · Kunden · Headhunter · Seiten (+ Filter, Ladezeit, Plattform) · Personen (+ Klickweg, Website-Besuche) · Aufzeichnungen (+ Filter, erweiterter Abspieler) · **Technik** (Fehler, KI-Aufrufe) · **Mails** · **Steuern** (aktiv) | 1, 5, 11, 12, 21, 22, 25–29, 31–33 |
| Kunden / Recruiter (Detail) | Zeitleiste-Link | Zeitleiste enthält Website-Besuche vor dem ersten Kontakt | 3 |
| Website (öffentlich) | Einwilligung mit 2 Zwecken | 3 Zwecke (+ Marketing), Umfrage „Wie erfahren?“, Chat-Knopf | 4, 15, 16, 20, 21, 22, 6 |
| Aufnahme (öffentlich) | keine Frage | Umfrage „Was hat gefehlt?“ beim Verlassen | 16 |
| Plattform Kunde/Headhunter | keine Einwilligung für Nutzungsdaten | App-Einwilligung beim ersten Login, änderbar in den Einstellungen | 1, 12 |
| Postfach / Teams | – | Teams-Nachricht bei Abbrechern; Wochenbericht montags | 24, 25 |

### 19.2 Screens: Inhalt, Daten, Technik

| Screen | Inhalt | Datenquelle | Technik |
|---|---|---|---|
| Jobaufnahmen › Abbrecher | Liste aller Abbrecher, Schritt, Fortschritt, Kontakt (oder „ohne Kontakt“, bei persönlichem Link: Firma des Links), Herkunft, Bearbeitungsstand; Filter; Detail mit Fortschrittsleiste, „Was hat gefehlt?“, Kasten Zurückholen (Status, Anrufen, Mail vorbereiten, Kein Interesse, Verlauf) | `intake_drafts`, neu `intake_followups` | Migration `intake_followups` (draft_id, status, aktion, notiz, von, zeit); RPC `admin_abbrecher_liste`; Function `abbrecher-mail` (sendet nur auf Knopfdruck, frischer Link über bestehenden Resume-Weg, Abmeldelink); Cron `abbrecher-melden` alle 5 Min. → Teams |
| Website › Übersicht | Bestand + „Vom ersten Besuch bis zur Besetzung“ je Kanal, Umsatz je Kanal, Dauer je Abschnitt | PostHog + `intake_drafts` + Verträge (DocuSign) + Demo-Termine (Outlook) + Rechnungen | Faden: Website- und Aufnahme-Kennung zusammenführen (eine `persistence_name`, `alias` bei Aufnahme-Start), Entwurf trägt `ph_kennung`; DocuSign/Outlook über PostHog-Quellen oder eigene Tabellen |
| Website › Besucher | Live-Zahl, Besucher alle (grob) / mit Einwilligung, Kanäle, Länder, Städte, Geräte, Sprache, Zeiten, Einstiegsseiten, Ziele je Kanal, Trichter Website → Anfrage, Antworten „Wie erfahren?“, Notizen im Verlauf | PostHog | `nutzung-posthog`: neue Aktionen `herkunft`, `live`, `ziele`, `trichter`, `umfragen`; benannte Klicks per `data-attr`; `intern`-Kennung |
| Website › Suche & LinkedIn | Suchbegriffe (Einblendungen, Klicks, Position) → Besuche → Anfragen; LinkedIn-Seite (Follower, Beiträge, Klicks); Website Demographics (Branchen, Jobtitel, Firmen in %) | PostHog-Quellen Search Console, LinkedIn Pages, Bing; LinkedIn Campaign Manager | Marko verbindet Konten in PostHog; Abfragen per HogQL auf Warehouse-Tabellen; Demographics nur als Link/Abschrift (keine API im Gratis-Tarif*) |
| Website › Werbung | Ausgaben, Klicks, Anfragen, Kosten pro Anfrage je Kampagne | Ads-Quellen + Ziele | PostHog Marketing analytics; Rückmeldung an Werbenetze nur bei Einwilligung „Marketing“ |
| Website › Tests | laufende/abgeschlossene Tests, Fassungen, Anfragen je Fassung, Sicherheit | PostHog Experiments | Fassungen im Code über Feature-Flag-Abfrage; nur mit Einwilligung Statistik |
| Website › Chat | Gespräche von der Website, offen/erledigt | PostHog Support* | zunächst Antworten in PostHog, Hinweis in Teams; Übernahme in den Admin prüfen* |
| Nutzung › Seiten | wie heute + Filter (Land, Kanal, Gerät, Bereich), Ladezeit je Seite (LCP/INP/CLS), Plattform-Seiten | PostHog | Web Vitals an; Filter an alle Abfragen durchreichen |
| Nutzung › Aufzeichnungen + Abspieler | Filter, Abspieler mit Reitern Ereignisse · Konsole · Netzwerk · Zusammenfassung (KI); Schalter Texte sichtbar | PostHog | Konsole/Netzwerk nur nach Token-Entfernung; Texte sichtbar nur außerhalb `ph-no-capture`; KI nur nach Freigabe |
| Nutzung › Technik | Fehler (Meldung, Seite, Häufigkeit, Browser, erste/letzte, Aufzeichnung, Status); KI-Aufrufe (Funktion, Anzahl, Dauer, Kosten, Fehlerquote) | PostHog Error tracking; KI-Messung in unseren Functions | `captureException` in Website/Aufnahme/Plattform; Functions schicken `$ai_generation` ohne Inhalte |
| Nutzung › Kunden/Headhunter/Personen | Klickweg je Person und Firma, Plattform-Aufzeichnungen, Website-Besuche vor dem ersten Kontakt | PostHog (Plattform) + Server | Plattform-PostHog mit `identify(user_id)`, Gruppe = Organisation (Bezahl-Zusatz*), Kandidatenbereiche `ph-no-capture` |
| Nutzung › Mails | je Mailart: gesendet, geöffnet, geklickt; Abbrecher-Mails einzeln | eigener Mailversand | Öffnungs-Pixel und Klick-Weiterleitung in `send-mail`; nur mit Einwilligung (App-Einwilligung bzw. Hinweis) |
| Nutzung › Steuern | Werkzeuge an/aus (PostHog, Clarity, GA4, LinkedIn-Tag, Ads), Berichte und Alarme, Notizen, eigene Geräte, Verbrauch und Kosten | Supabase-Tabelle `nutzung_schalter` + PostHog-Abrechnung | Schalter wirken auf Website/Aufnahme beim Laden; Kosten über PostHog Billing-API |

### 19.3 Was Besucher, Kunden und Headhunter sehen

- Website/Aufnahme: Einwilligung **Fassung 2** mit drei Zwecken: Statistik (PostHog, GA4), Seite verbessern (Heatmaps, Aufzeichnungen, Clarity, Umfragen, Chat), **Marketing** (LinkedIn Insight Tag, Werbe-Messung). Alte Zustimmungen (Fassung 1) bleiben für ihre Zwecke gültig; Marketing wird einmal nachgefragt.
- Zählen ohne Einwilligung (6): nur nach Anwalt; dann Satz im Fenster „Ohne Zustimmung zählen wir nur grob und ohne Cookies“.
- Umfragen: Website „Wie haben Sie von uns erfahren?“ (nach 45 s, einmal); Aufnahme „Was hat gefehlt?“ beim Verlassen oder nach 2 Min. Stillstand, einmal je Entwurf.
- Chat-Knopf unten rechts (nur mit „Seite verbessern“ oder als eigener Klick, der PostHog lädt).
- Plattform: App-Einwilligung beim ersten Login (Kunde und Headhunter), Einstellungen › Datenschutz zum Ändern.

### 19.4 Reihenfolge und Aufwand

| Etappe | Inhalt | Nummern | Aufwand | Vor Livegang |
|---|---|---|---|---|
| A | PostHog-Einstellungen | 30 | 1 Std. | Markos OK |
| B | Abbrecher zurückholen + Teams | 8, 24 | 2–3 T | Mail-Vorlagen freigeben, Teams-Webhook |
| C | Besucher & Herkunft, Seiten-Filter, Ladezeit, Live, Ziele, Trichter, eigene Besuche | 10, 14, 23, 26 | 3–4 T | Datenschutztext (Ort, Herkunft, Ladezeit) |
| D | Einwilligung Fassung 2, Umfragen, Chat, Clarity, GA4, LinkedIn-Tag | 15, 16, 20, 21, 22 | 3–4 T | Anwalt |
| E | Suche & LinkedIn, Werbung | 7, 4 | 2–3 T | Konten verbinden |
| F | Technik (Fehler, KI-Aufrufe), Tests, Abspieler | 5, 9, 11, 27, 28, 29 | 3–4 T | KI-Freigabe in PostHog |
| G | Plattform + App-Einwilligung + Mail-Wirkung | 1, 12 | 8–12 T | Anwalt, Leitplanke Liga/Honorar neu entscheiden |
| H | Faden bis Besetzung, Umsatz je Kanal, DocuSign/Outlook | 3, 13, 19 | 5–6 T | Datenschutztext („getrennte Kennungen“ fällt weg) |
| I | Steuern, Wochenbericht, Alarme, Kosten | 25, 31–33 | 1–2 T | – |
| – | Zählen ohne Einwilligung | 6 | 2–3 T | erst nach Anwalt |
| | **Summe** | | **ca. 30–40 T** | |

### 19.5 Offene Fragen

1. Hinweis für Abbrecher: Variante A (Seitenleiste) oder C (Control Center), jeweils mit Teams.
2. Teams-Kanal und wer die Nachrichten bekommt.
3. Leitplanke „Nutzungsdaten nie für Liga, Partnerstatus, Honorar“ für die Plattform-Auswertung (Nr. 1) beibehalten?
4. Werbebudget/Kanäle für Nr. 4 (welche Netze zuerst).
5. Wer antwortet im Chat und zu welchen Zeiten?

## 20. Stand des Baus A–Z (01.12.2026, lokal committet, Lovable-Auftrag 78)

| Etappe | Gebaut | Wo im Admin | Aus/an |
|---|---|---|---|
| A | PostHog: Zeitzone Berlin, EUR, Woche Mo, Domains, Web Vitals, Kanal „Kampagnen-Link“, Filter intern, PLZ/Koordinaten verwerfen, Roboter filtern, Fehler/Konsole/Netzwerk freigegeben | – | an (in PostHog) |
| B | Abbrecher: Reiter, Zahl in der Seitenleiste, Kasten Zurückholen (Status, Anruf, Mail auf Knopfdruck, Verlauf), Teams | Jobaufnahmen › Abbrecher | an; Teams mit Secret |
| C | Besucher: Live, Kennzahlen, Kanäle, Länder/Städte, Geräte/Sprache, Wochenraster, Einstiegsseiten, Ziele, Trichter; Seiten/Aufzeichnungen mit Filtern und Ladezeit; eigene Besuche ausgeblendet | Website › Besucher; Nutzung › Seiten, Aufzeichnungen | an (nur mit Einwilligung) |
| I | Steuern: Werkzeuge, Wochenbericht, Alarme, Notizen, eigene Geräte, Verbrauch | Nutzung › Steuern | Bericht/Alarme ohne Empfänger still |
| D | Einwilligung Fassung 2 (Marketing nur wenn Werkzeug an), Zusatz-Werkzeuge nur Website, eigener Chat, „Was hat gefehlt?“, PostHog-Umfrage „Wie erfahren?“ | Website › Chat; Abbrecher-Detail; Besucher | alles aus bis Schalter |
| E | Suche & LinkedIn (Google, LinkedIn, KI aus Website-Daten; Search Console nach Verbinden), Werbung (Kampagnen, Kosten je Anfrage) | Website › Suche & LinkedIn, Werbung | an; GSC/LinkedIn-Seite nach Verbinden durch Marko |
| F | Technik (Fehler mit Status, KI-Aufrufe), Tests (Feature-Flags), Abspieler mit Konsole/Netzwerk/Zusammenfassung | Nutzung › Technik; Website › Tests; Abspieler | Fehler an; Konsole/Texte per Schalter |
| H | Faden: Stufen bis Umsatz, Dauer, je Kanal, Weg einer Anfrage | Website › Übersicht | an (eigene Daten); Website-Besuche mit Schalter „Faden“ |
| G | App-Einwilligung, Plattform-Messung mit Nutzer-ID, Plattform-Nutzung je Person, Mail-Wirkung | Nutzung › Personen, Mails; Profilmenü „Datenschutz-Einstellungen“ | aus bis Schalter „Plattform-Messung“ |

Offen / nur Marko: Teams-Webhook (Secret), Search Console/Bing/LinkedIn-Seite/Ads in PostHog verbinden, Anwalt
(DATENSCHUTZ_ENTWURF_NUTZUNG.md, 9 Fragen), erster A/B-Test (was testen?), 22 ältere Functions rufen die KI noch direkt
auf (werden nicht gemessen), Zählen ohne Einwilligung (Nr. 6) erst nach Anwalt, Firmenerkennung (Nr. 2) später.
