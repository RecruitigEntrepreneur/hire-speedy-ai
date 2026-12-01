# Datenschutzerklärung – Entwurf für zuschaltbare Werkzeuge (01.12.2026)

Diese Absätze gehören erst in die Datenschutzerklärung (`src/pages/public/Datenschutz.tsx`, Abschnitt 9/9a/9b),
**wenn das jeweilige Werkzeug unter Admin › Nutzung & Verhalten › Steuern eingeschaltet wird**. Bis dahin ist
alles aus. Alles ist Entwurf; der Anwalt prüft (Fragen am Ende).

Schon jetzt in der Erklärung (live mit diesem Stand): ungefährer Ort aus der IP-Adresse (Land, Region, Stadt;
ohne IP, Postleitzahl, Koordinaten), Herkunftsseite und Kampagnen-Kennung, Ladezeiten, Klicks auf unsere
Schaltflächen.

---

## A. Chat auf der Website (Schalter „Chat“)

> **Chat.** Auf unserer Website können Sie uns über den Chat-Knopf eine Nachricht schreiben. Wir speichern Ihre
> Nachricht, die Seite, auf der Sie geschrieben haben, Ihre Spracheinstellung und – falls Sie sie angeben – Ihren
> Namen und Ihre E-Mail-Adresse, um Ihnen zu antworten. Damit Sie unsere Antwort im Chat wiederfinden, legt der Chat
> beim ersten Senden eine zufällige Kennung im Speicher Ihres Browsers ab (§ 25 Abs. 2 Nr. 2 TDDDG). Rechtsgrundlage
> ist Art. 6 Abs. 1 lit. b DSGVO (Anfrage vor einem möglichen Vertrag) bzw. lit. f (Beantwortung von Anfragen).
> Gespräche löschen wir 180 Tage nach der letzten Nachricht. Über das Senden erfahren unsere Mitarbeiter per
> Microsoft Teams, ohne den Inhalt.

## B. Kurze Umfragen (Schalter „Umfragen“)

> **Umfragen.** Mit Ihrer Einwilligung „Seite verbessern“ zeigen wir auf der Website gelegentlich eine kurze Frage
> („Wie haben Sie von uns erfahren?“). Die Antwort ist freiwillig und wird über PostHog ohne Bezug zu Ihrem Namen
> gespeichert. In der Jobaufnahme fragen wir beim Verlassen einmal „Was hat gefehlt?“; diese freiwillige Antwort
> speichern wir bei Ihrer Anfrage, um die Aufnahme zu verbessern und Sie gegebenenfalls gezielt zu unterstützen
> (Art. 6 Abs. 1 lit. f DSGVO).

## C. Marketing (Schalter „LinkedIn Insight Tag“, „Werbe-Messung“)

> **Marketing.** Mit Ihrer Einwilligung „Marketing“ binden wir den LinkedIn Insight Tag (LinkedIn Ireland Unlimited
> Company) sowie gegebenenfalls Google Ads (Google Ireland Limited) und das Meta Pixel (Meta Platforms Ireland Ltd.)
> ein. Diese Dienste messen, welche Beiträge und Anzeigen zu Besuchen und Anfragen führen; LinkedIn stellt uns
> dazu nur zusammengefasste Anteile bereit (z. B. Branchen oder Funktionen der Besucher). Dabei können Daten in die
> USA übermittelt werden; die Anbieter sind nach dem EU-US Data Privacy Framework zertifiziert. Rechtsgrundlage ist
> Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG), jederzeit widerrufbar unter „Cookie-Einstellungen“.
> Speicherdauer: bis zu 6 Monate.

## D. Microsoft Clarity (Schalter „Clarity“) und Google Analytics 4 (Schalter „Google Analytics“)

> **Microsoft Clarity.** Mit Ihrer Einwilligung „Seite verbessern“ nutzen wir zusätzlich Microsoft Clarity (Microsoft
> Ireland Operations Limited) für Heatmaps und Sitzungsaufzeichnungen; Eingaben werden geschwärzt. Übermittlung in
> die USA möglich (Data Privacy Framework). Speicherdauer: 30 Tage für Aufzeichnungen.
>
> **Google Analytics 4.** Mit Ihrer Einwilligung „Statistik“ nutzen wir Google Analytics 4 (Google Ireland Limited)
> zur Reichweitenmessung, ohne Google-Signale und ohne Werbefunktionen (außer mit Einwilligung „Marketing“).
> Übermittlung in die USA möglich (Data Privacy Framework). Speicherdauer: 14 Monate.

## E. Plattform (Schalter „Plattform-Messung“, „Mail-Wirkung“)

> **Nutzung der Plattform.** Mit Ihrer Einwilligung in der Plattform erfassen wir über PostHog, welche Seiten und
> Funktionen Sie nutzen und wo Klicks ins Leere gehen, auf Wunsch auch geschwärzte Sitzungsaufzeichnungen.
> Kandidatendaten, Verträge und Rechnungen werden nie aufgezeichnet. Die Auswertung dient der Verbesserung der
> Plattform. [Offene Entscheidung: Nutzungsdaten nicht für Liga, Partnerstatus oder Honorar.]
>
> **Wirkung unserer E-Mails.** Mit Ihrer Einwilligung messen wir, ob unsere E-Mails geöffnet und Links darin
> geklickt werden (Zählpixel und weitergeleitete Links).

## F. Website-Besuch und Anfrage verbinden (Nr. 3 „Faden“)

> Ersetzt den heutigen Satz „Website und Jobaufnahme verwenden getrennte Kennungen“: Mit Ihrer Einwilligung
> „Statistik“ verbinden wir Ihre Besuche der Website mit einer späteren Anfrage, um zu verstehen, welche Kanäle zu
> Aufträgen führen. Ohne Einwilligung bleiben Website und Aufnahme getrennt.

---

## Fragen an den Anwalt

1. Chat: Reicht § 25 Abs. 2 Nr. 2 TDDDG für die Kennung, die erst beim Senden entsteht?
2. „Was hat gefehlt?“: berechtigtes Interesse ausreichend, obwohl die Frage beim Verlassen erscheint?
3. Marketing: Ist der Hinweis auf LinkedIn Website Demographics (nur Anteile) ausreichend, oder ist eine gemeinsame
   Verantwortlichkeit (Art. 26 DSGVO) mit LinkedIn zu vereinbaren?
4. Plattform-Messung bei Kunden: Betriebsrat-Thema beim Kunden (§ 87 Abs. 1 Nr. 6 BetrVG) – Hinweis nötig?
5. Mail-Öffnungen: Einwilligung in der Plattform ausreichend für alle Mailarten (auch Einladungen an Kandidaten?
   → derzeit ausgeschlossen)?
6. Zählen ohne Einwilligung (cookieless): zulässig nach DSK OH Digitale Dienste Rn. 24?
7. Abbrecher-Mail auf Knopfdruck: § 7 UWG – reicht der Bezug auf die begonnene Anfrage?
8. **Schon heute:** Resend misst laut Code (Webhook seit 18.09.2026) Öffnen und Klicks auch bei transaktionalen
   Mails (Einladungen, Anmeldecodes, Angebote). Ist das ohne Einwilligung zulässig, oder sollte die Öffnungs- und
   Klickmessung in Resend für diese Mails aus sein, bis die App-Einwilligung „Mail-Wirkung“ vorliegt?
9. Plattform-Messung mit Nutzer-ID (identify) in PostHog: reicht die App-Einwilligung, und ist die Leitplanke
   „nicht für Liga, Partnerstatus, Honorar“ als Zweckbindung in der Erklärung zu nennen?
