# Lovable-Prompts für die DB-Änderungen (Welle 1)

**Reihenfolge einhalten.** Prompt 1 ist additiv und sofort gefahrlos. Prompt 2 nimmt
Zugriff weg und darf erst laufen, wenn das umgestellte Frontend live ist.

    Prompt 1  →  Frontend-Release  →  Prompt 2

Beide SQL-Blöcke sind idempotent (`DROP ... IF EXISTS`), können also gefahrlos
mehrfach laufen. Falls Lovable eine eigene Migrationsdatei mit eigenem Zeitstempel
anlegt: unschädlich, unsere Dateien im Repo laufen dann höchstens ein zweites Mal
ohne Effekt.

---

## Prompt 1 — jetzt (additiv, nimmt niemandem Zugriff weg)

> Bitte führe diese Migration auf Supabase aus. Sie ersetzt die bestehende View
> `public.recruiter_jobs_view` durch eine vollständige, gehärtete Fassung.
> Ändere sonst nichts am Code.
>
> ```sql
> DROP VIEW IF EXISTS public.recruiter_jobs_view;
>
> CREATE VIEW public.recruiter_jobs_view AS
> SELECT
>   j.id, j.title, j.status, j.industry, j.location,
>   j.remote_type, j.employment_type, j.experience_level,
>   j.salary_min, j.salary_max, j.fee_percentage, j.recruiter_fee_percentage,
>   j.skills, j.must_haves, j.nice_to_haves, j.screening_questions,
>   j.company_size_band, j.funding_stage, j.hiring_urgency, j.urgency,
>   j.tech_environment, j.required_languages, j.required_certifications,
>   j.onsite_required, j.onsite_days_required, j.remote_policy,
>   j.benefits, j.deadline, j.created_at, j.updated_at,
>   j.formatted_content, j.job_summary,
>   j.embedding,
>   CASE WHEN rev.revealed THEN j.company_name    ELSE NULL END AS company_name,
>   CASE WHEN rev.revealed THEN j.company_culture ELSE NULL END AS company_culture,
>   CASE WHEN rev.revealed THEN j.description     ELSE NULL END AS description,
>   CASE WHEN rev.revealed THEN j.requirements    ELSE NULL END AS requirements,
>   COALESCE(rev.revealed, false) AS company_revealed
> FROM jobs j
> LEFT JOIN LATERAL (
>   SELECT true AS revealed
>   FROM submissions s
>   WHERE s.job_id = j.id
>     AND s.recruiter_id = auth.uid()
>     AND s.company_revealed = true
>   LIMIT 1
> ) rev ON true
> WHERE public.has_role(auth.uid(), 'recruiter')
>   AND j.status = 'published';
>
> GRANT SELECT ON public.recruiter_jobs_view TO authenticated;
> ```
>
> Wichtig: Die View muss mit den Rechten des Owners laufen — setze **nicht**
> `security_invoker = true`. Sie erzwingt Rollenprüfung und Maskierung selbst.
> Lege die View nicht als `SECURITY DEFINER function` an, sondern genau so als View.

**Danach prüfen:** Auf `/recruiter/jobs` müssen wieder 20 Jobs erscheinen, und bei
nicht enthüllten Jobs muss die Firma anonymisiert bleiben.

---

## Prompt 2 — erst NACH dem Frontend-Release

> Bitte führe diese Migration auf Supabase aus. Sie entzieht Recruitern den
> direkten Lesezugriff auf `public.jobs`; Recruiter lesen Jobs ab jetzt
> ausschließlich über `public.recruiter_jobs_view`. Ändere sonst nichts am Code.
>
> ```sql
> DROP POLICY IF EXISTS "Recruiters can view published jobs" ON public.jobs;
>
> DO $$
> DECLARE leftover text;
> BEGIN
>   SELECT string_agg(policyname, ', ') INTO leftover
>     FROM pg_policies
>    WHERE schemaname = 'public' AND tablename = 'jobs'
>      AND policyname ILIKE '%recruiter%';
>   IF leftover IS NOT NULL THEN
>     RAISE EXCEPTION 'Es existieren weiterhin Recruiter-Policies auf public.jobs: %', leftover;
>   END IF;
> END $$;
> ```

**Danach prüfen (das ist der eigentliche Beweis):** Als Recruiter eingeloggt in der
Browser-Konsole ausführen —

```js
const { supabase } = await import('/src/integrations/supabase/client.ts');
const { data, error } = await supabase.from('jobs').select('company_name').limit(5);
console.log({ error: error?.message, rows: data?.length });
```

Erwartet: **0 Zeilen** (oder ein Policy-Fehler). Kommen weiterhin Firmennamen
zurück, ist die Policy nicht weg oder es existiert eine zweite.

---

## Prompt 3 — Client-Benachrichtigung bei Opt-In (Welle 1, noch offen)

> Bitte führe die Migration aus Datei
> `supabase/migrations/20260725120200_notify_client_on_opt_in_response.sql`
> auf Supabase aus. Sie legt die Funktion
> `public.notify_client_on_opt_in_response()` und den Trigger
> `trg_notify_client_on_opt_in_response` auf `public.submissions` an.
> Ändere sonst nichts am Code.

**Warum nötig:** Die Benachrichtigung an den Kunden schrieb bisher der
Recruiter-Client selbst und brauchte dafür `jobs.client_id` — genau den
Identitätsvektor, den Welle 1 geschlossen hat. Ohne diesen Trigger bleibt der
Kunde bei einer Opt-In-Antwort unbenachrichtigt.

---

## Prompt 4 — Welle 2: stage wird die Wahrheit

> Bitte führe die Migration aus Datei
> `supabase/migrations/20260725130000_submissions_stage_single_source_of_truth.sql`
> auf Supabase aus. Sie normalisiert `submissions.stage`, ergänzt den CHECK
> `submissions_stage_check`, legt `public.submissions_status_from_stage()` und
> den Trigger `trg_sync_submission_status` an und gleicht den Bestand an.
> Ändere sonst nichts am Code.

**Erwartete sichtbare Wirkung — nicht erschrecken:** Die Migration korrigiert
16 Submissions, deren `stage` noch auf einem aktiven Wert stand, obwohl der
Kunde sie längst abgelehnt hatte (14 davon mit `rejection_reason`). In der
Pipeline wandern diese aus „Eingereicht" nach „Vom Kunden abgelehnt".
„Eingereicht" fällt dadurch von 13 auf etwa 2. **Das ist keine Regression,
sondern die Wahrheit** — vorher hat die Oberfläche 16 abgelehnte Kandidaten als
aktiv ausgewiesen.

**Danach prüfen:** In der Konsole als Recruiter —

```js
const { supabase } = await import('/src/integrations/supabase/client.ts');
const { data } = await supabase.from('submissions').select('stage,status');
const bad = data.filter(d => !d.stage || !d.status);
console.log({ gesamt: data.length, ohneWert: bad.length });
```

Erwartet: kein Datensatz ohne Werte. Die Migration selbst bricht mit einer
Exception ab, falls danach noch ein Widerspruch existiert.

---

## Was Lovable NICHT tun soll

- Keine RLS-Policy auf `jobs` neu anlegen, die Recruitern SELECT gibt — das würde
  das Leck sofort wieder öffnen.
- Die Frontend-Umstellung auf `recruiter_jobs_view` ist bereits im Repo erledigt.
  Lovable soll den Code dafür nicht noch einmal anfassen.
- `submissions.status` nicht mehr direkt beschreiben — der Trigger leitet den
  Wert aus `stage` ab und überschreibt jeden direkten Write.
- Keine eingebetteten `jobs(...)`-Joins in `submissions`-Queries für Recruiter
  wieder einführen. Sie werfen keinen Fehler, sondern liefern still `null` —
  das war die Ursache für leere Job-Titel und „€0"-Kennzahlen.

## Bekannte Restlücke (nicht Teil dieser Migrationen)

In 4 von 20 veröffentlichten Jobs stehen Ortsdetails („Rhein-Main", „Taunus") auch
in der redigierten Fassung `formatted_content`. Der Firmenname selbst steckt in
keiner. Das Bereinigen dieser Texte ist eine eigene Aufgabe (KI-Redaktionslauf).

---

## Prompt 5 — RLS-Härtung (DRINGEND, vor allem anderen)

**Warum zuerst:** Mit dem öffentlichen anon-Key aus dem ausgelieferten Browser-Bundle
sind ohne Login **48 Tabellen** lesbar, davon 9 mit Daten — darunter `match_outcomes`
mit **10.081 Zeilen** (`candidate_id` × `job_id` × `rejection_reason`, also genau die
Verknüpfung, die Triple-Blind schützen soll). Gemessen am 2026-08-29.

**Warum die Migration im Katalog sucht statt Namen aufzuzählen:** Eine Zählung gegen die
laufende Datenbank ergab **83** solcher Policies, während in den Migrationsdateien nur 54
stehen. Der Rest ist außerhalb des Migrationspfads entstanden. Eine namentliche Liste würde
diese übersehen.

> Bitte führe die Migration aus Datei
> `supabase/migrations/20260829110000_rls_close_open_policies.sql`
> auf Supabase aus. Sie durchsucht `pg_policies` nach permissiven Policies für
> PUBLIC/anon, deren `qual` oder `with_check` unbedingt `true` ist, und entfernt
> sie — mit vier namentlichen Ausnahmen für Token-Flows. Drei Nachschlagetabellen
> bekommen stattdessen eine `TO authenticated`-Policy. Am Ende steht eine
> Gegenprobe, die mit einer Exception abbricht, falls etwas übrig bleibt.
> Ändere sonst nichts am Code.

**Danach prüfen** — mit demselben öffentlichen Key, ohne Login:

```bash
curl -sS -I "https://dngycrrhbnwdohbftpzq.supabase.co/rest/v1/match_outcomes?select=id" -H "apikey: $(grep VITE_SUPABASE_PUBLISHABLE_KEY .env | cut -d= -f2-)" -H "Prefer: count=exact" | grep -i content-range
```

Erwartet: `*/0`.

**Bitte die NOTICE-Ausgabe mitschicken.** Der letzte Block meldet Tabellen, die danach gar
keine Policy mehr haben — bei aktivem RLS heißt das „nur noch service_role". Für reine
Systemtabellen ist das richtig; steht dort etwas, das das Frontend liest, fehlt eine Policy
und wir ergänzen sie gezielt.

**Nicht enthalten (bewusst):** die vier Token-Flow-Policies auf `reference_requests`,
`reference_responses`, `organization_invites` und `interview_participants`. Sie erlauben
ebenfalls anonymen Zugriff auf alle Zeilen statt nur auf die zum Token gehörende, tragen
aber öffentliche Seiten. Sie sauber zu machen heißt, den Zugriff in eine Edge Function zu
verlegen — eigene Aufgabe mit eigenem Test.

---

## Prompt 6 — Contracting-Konditionen und Entwurfsstand

**Warum nötig:** Eine Contracting-Stelle geht heute **ohne jede Vergütungsangabe** an die
Recruiter. Das Studio setzt `salary_min/max` bei `freelance` auf NULL und legt Tagessatz,
Laufzeit und Auslastung in `intake_payload.contracting` ab — einer Spalte, die produktiv
fehlt. Dasselbe beim Entwurf: „Später weiter" schreibt den Studio-Zustand nach
`intake_payload.draft_state` und verliert ihn still.

> Bitte führe die Migration aus Datei
> `supabase/migrations/20260829120000_contracting_terms_and_draft_state.sql`
> auf Supabase aus. Sie ergänzt auf `public.jobs` die Spalten `day_rate_min`,
> `day_rate_max`, `contract_duration_months`, `utilization_days_per_week`,
> `extension_possible` und `draft_state`, legt zwei CHECK-Constraints an und
> erneuert `public.recruiter_jobs_view`, damit die Konditionen beim Recruiter
> ankommen. Die View muss weiterhin mit Owner-Rechten laufen — setze **nicht**
> `security_invoker = true`. Ändere sonst nichts am Code.

**Danach prüfen:** `jobs?select=day_rate_min` und `recruiter_jobs_view?select=day_rate_min`
müssen beide antworten; `recruiter_jobs_view?select=draft_state` muss mit 42703 scheitern.

---

## Prompt 7 — Die drei liegengebliebenen Migrationen ✅ ERLEDIGT (2026-08-29)

Diese drei Dateien liegen seit Wochen im Repo und sind nie angewandt worden. Jede
verursacht einen konkreten Defekt:

| Datei | Was heute kaputt ist |
|---|---|
| `20260619120000_intake_hybrid_foundation.sql` | `intake_payload` fehlt → das gesamte Briefing wird beim Speichern verworfen |
| `20260710120000_job_review_feedback.sql` | `rejection_reason` fehlt → der Ablehnungsgrund wird beim Ergänzen gelöscht, und die interne Freigabe ist unerreichbar |
| `20260716120000_job_close_reason.sql` | `closed_reason` fehlt → „über Matchunt besetzt" wird verworfen |

> Bitte führe diese drei Migrationen in genau dieser Reihenfolge auf Supabase aus:
> `20260619120000_intake_hybrid_foundation.sql`,
> `20260710120000_job_review_feedback.sql`,
> `20260716120000_job_close_reason.sql`.
> Alle drei sind additiv. Ändere sonst nichts am Code.

**Wichtig vorher zu klären:** Warum wurden sie übersprungen, während spätere Migrationen
liefen? Solange die Ursache offen ist, wiederholt sich das beim nächsten Deploy.

---

## Prompt 8 — Kundenseitiger Einstieg über Jobaufnahme-Links ✅ 8a + 8b ERLEDIGT (2026-08-31)

**Stand:** Alle sechs Migrationen sind angewandt, alle 13 Edge Functions deployt —
gegen die Produktion verifiziert: die neun neuen Tabellen und Views existieren und
liefern an `anon` durchweg leer; die sieben Brückenspalten auf `jobs` sind vorhanden;
die acht Gast-Endpunkte antworten mit dem Fehlervertrag, die fünf geschützten mit
`401 Missing authorization header`. **Offen: 8c** (Secret + Redirect-URL) und die
Abnahmeprobe.

Das Fundament für die login-freie Jobaufnahme: Links, Gast-Entwürfe, E-Mail-Verifizierung,
Rate-Limit, Konditionsvorlagen, Vermittlungsvereinbarung, der Übergang in `jobs` und der
Statusguard.

Drei Teile, in dieser Reihenfolge: **8a** (Datenbank) → **8b** (Edge Functions) → **8c**
(zwei Handgriffe im Supabase-Dashboard, die Lovable nicht erledigen kann).

Alle sechs Migrationen sind idempotent (`IF NOT EXISTS`, `DROP … IF EXISTS`) und können
gefahrlos mehrfach laufen. Sie sind additiv: keine bestehende Policy und keine bestehende
View wird verändert.

---

### 8a — Migrationen (in Lovable ausführen)

> Bitte führe diese sechs Migrationen aus `supabase/migrations/` in **genau dieser
> Reihenfolge** auf Supabase aus:
>
> 1. `20260901100000_intake_links_foundation.sql`
> 2. `20260901100100_intake_drafts.sql`
> 3. `20260901100200_commercial_terms_and_mandates.sql`
> 4. `20260901100300_jobs_intake_bridge_and_guard.sql`
> 5. `20260901100400_accept_intake_and_funnel.sql`
> 6. `20260901100500_mandate_documents_bucket.sql`
>
> Die Reihenfolge ist zwingend: jede Datei setzt über Fremdschlüssel und
> Funktionsaufrufe auf der vorigen auf.
>
> Alle sechs sind additiv und idempotent. Sie legen neue Tabellen an
> (`intake_links`, `intake_link_events`, `intake_drafts`, `intake_draft_tokens`,
> `intake_email_verifications`, `intake_rate_limits`, `commercial_terms_templates`,
> `commercial_mandates`), ergänzen additive Spalten auf `jobs` und `organizations`,
> legen einen BEFORE-UPDATE-Trigger auf `jobs` an und erzeugen den privaten
> Storage-Bucket `mandate-documents`.
>
> Wichtig: **Ändere sonst nichts am Code.** Insbesondere nicht die bestehenden
> RLS-Policies auf `jobs`, nicht die View `recruiter_jobs_view` und keine
> Frontend-Datei. Die Migrationen enthalten alles Nötige.
>
> Führe danach anschließend `npx supabase gen types typescript` aus bzw. generiere
> `src/integrations/supabase/types.ts` neu, damit die neuen Tabellen in den Typen stehen.

**Danach prüfen** (als angemeldeter Admin in der Browser-Konsole oder über den
SQL-Editor):

```sql
-- 1) Die Tabellen existieren
select count(*) from public.intake_links;          -- 0
select count(*) from public.intake_drafts;         -- 0

-- 2) Genau eine aktive Konditionsregel, aus den heutigen Werten geseedet
select key, version, fee_percentage, recruiter_fee_percentage,
       min_fee_percentage, max_fee_percentage, requires_signature, agb_version
  from public.commercial_terms_templates where is_active;
-- erwartet: standard | 1 | 20.00 | 15.00 | 15.00 | 30.00 | true | 2026-06

-- 3) Die Brückenspalten auf jobs sind da
select column_name from information_schema.columns
 where table_name = 'jobs'
   and column_name in ('mandate_id','intake_draft_id','intake_link_id','source',
                       'owner_user_id','day_rate_min','draft_state');
-- erwartet: 7 Zeilen

-- 4) Der Statusguard hängt
select tgname from pg_trigger where tgrelid = 'public.jobs'::regclass
   and tgname = 'trg_jobs_guard';
-- erwartet: 1 Zeile

-- 5) Kein anon-Zugriff auf die neuen Tabellen
select tablename, policyname, roles from pg_policies
 where tablename in ('intake_links','intake_drafts','intake_draft_tokens','commercial_mandates');
-- erwartet: ausschliesslich {authenticated}, nirgends {anon} oder {public}
```

Und die schärfste Probe — sie muss **fehlschlagen**:

```sql
-- Als normaler Kunde (nicht Admin) ausgeführt:
update public.jobs set fee_percentage = 5 where id = '<eine eigene Job-ID>';
select fee_percentage from public.jobs where id = '<dieselbe ID>';
-- erwartet: der ALTE Wert. Der Guard hat zurückgeschrieben.
```

---

### 8b — Edge Functions deployen (in Lovable ausführen)

> Bitte deploye diese Supabase Edge Functions. Elf sind neu, zwei bestehende sind
> geändert bzw. waren nie deployt:
>
> **Neu:** `intake-start`, `intake-draft`, `intake-ai`, `intake-verify-email`,
> `intake-terms`, `intake-submit`, `intake-forward`, `intake-resume`,
> `intake-link-admin`, `intake-admin`, `generate-mandate-pdf`
>
> **Geändert / nachzuziehen:** `parse-job-url` (SSRF-Härtung), `intake-questions`
>
> Die `verify_jwt`-Einstellungen stehen bereits in `supabase/config.toml` und dürfen
> nicht verändert werden: die acht Gast-Endpunkte laufen auf `verify_jwt = false` und
> prüfen stattdessen selbst einen Token samt Rate-Limit; `intake-link-admin`,
> `intake-admin` und `generate-mandate-pdf` laufen auf `verify_jwt = true` und prüfen
> zusätzlich serverseitig die Admin-Rolle. `intake-questions`, `parse-job-url` und
> `parse-job-pdf` bleiben ausdrücklich auf `verify_jwt = true` — der Gast erreicht sie
> nur über den Proxy `intake-ai`.
>
> Die Functions teilen sich Module unter `supabase/functions/_shared/`
> (`http.ts`, `tokens.ts`, `domain.ts`, `intake-limits.ts`, `app-url.ts`,
> `intake-mail.ts`, `intake-core.ts`, `intake-mapping.ts`, `admin-auth.ts`) — die
> müssen mit deployt werden.
>
> **Ändere sonst nichts am Code.**

**Danach prüfen:** `/admin/intake-links` öffnen und einen persönlichen Testlink anlegen.
Erscheint der Link mit Klartext-Token, laufen Migrationen und Functions. Den Link in einem
privaten Fenster öffnen — es muss die Aufnahme erscheinen, nicht „noch nicht
freigeschaltet".

---

### 8d — Nachträge (nach dem ersten Betrieb entstanden)

Zwei kleine Migrationen und ein Secret. Beide Migrationen sind additiv und idempotent.

> Bitte führe diese beiden Migrationen auf Supabase aus:
>
> 1. `20260901180000_intake_funnel_security_invoker.sql`
>    Legt die View `public.intake_link_funnel` identisch neu an, diesmal mit
>    `WITH (security_invoker = true)`. Behebt das `security_definer_view`-Finding:
>    die Absicherung kommt danach aus der Admin-RLS der Basistabellen statt aus
>    den Owner-Rechten der View. **Nicht** dasselbe bei `recruiter_jobs_view`
>    machen — die muss die RLS umgehen, weil Recruiter kein SELECT auf `jobs` haben.
>
> 2. `20260901190000_intake_link_token_recoverable.sql`
>    Ergänzt `intake_links` um `token_encrypted`, `token_rotated_at` und
>    `token_rotated_by`, damit ein Aufnahme-Link erneut angezeigt werden kann.
>
> Ändere sonst nichts am Code.

**Secret prüfen** — *Project Settings → Edge Functions → Secrets*:

| Name | Wofür |
|---|---|
| `ENCRYPTION_KEY` | 64 Zeichen hex (32 Byte). Wird bereits für die OAuth-Token der CRM-Integrationen benutzt — ist er gesetzt, ist nichts zu tun. Fehlt er, funktionieren neue Links, lassen sich aber nicht erneut anzeigen; die Oberfläche sagt das dann ausdrücklich. |

Erzeugen, falls nicht vorhanden:

```bash
openssl rand -hex 32
```

**Danach neu deployen:** `intake-link-admin` (Anzeigen und Erneuern),
`parse-job-url` und `normalize-skills` (Skill-Aufbereitung), `intake-ai` und
`parse-job-pdf` (PDF-Weg) — sowie das Frontend.

**Hinweis zu bestehenden Links:** Links, die vor dieser Migration angelegt wurden,
haben keinen verschlüsselten Token und lassen sich nicht anzeigen. Im Zeilenmenü
steht für sie „Link erzeugen (alter wird ungültig)" — das erzeugt einen neuen
Token; bereits begonnene Aufnahmen bleiben davon unberührt, sie hängen an einem
eigenen Zugang.

---

### 8c — Zwei Handgriffe im Supabase-Dashboard

Diese beiden kann Lovable nicht übernehmen.

**1. Secret setzen** — *Project Settings → Edge Functions → Secrets*

| Name | Wert |
|---|---|
| `INTAKE_TOKEN_PEPPER` | ein zufälliger String, mindestens 32 Zeichen |

Ohne ihn wären die sechsstelligen Bestätigungscodes aus einem Datenbank-Dump per
Rainbow-Table auflösbar — der Suchraum ist nur eine Million. **Das ist der einzige
kritische Punkt der ganzen Liste.**

Erzeugen z. B. mit:

```bash
openssl rand -base64 48
```

Zusätzlich prüfen, dass diese beiden bereits gesetzt sind (sonst greifen brauchbare
Vorgaben, aber Mails kämen unter der Resend-Sandbox-Adresse an):

| Name | Wert |
|---|---|
| `RESEND_FROM` | `Matchunt <noreply@matchunt.ai>` |
| `APP_URL` | `https://matchunt.ai` |

`MANDATE_VENDOR_NAME`, `-_ADDRESS` und `-_REGISTER` sind **nicht nötig**: die Firmierung
steht als Vorgabe im Code (Bluewater & Bridge GmbH, Adlzreiterstraße 2, 80337 München,
Amtsgericht München HRB 288632). Nur bei einem Sitzwechsel setzen.

**2. Redirect-URL eintragen** — *Authentication → URL Configuration → Redirect URLs*

```
https://matchunt.ai/passwort
```

Ohne diesen Eintrag lehnt Supabase den Zugangslink aus der Annahme-Mail ab, und ein
frisch angelegtes Kundenkonto käme nicht ins Dashboard — einen anderen Passwort-Weg gibt
es im Projekt nicht.

---

### Reihenfolge und Risiko

8a, 8b und der Frontend-Release sind in beliebiger Reihenfolge gefahrlos: Die Migrationen
sind additiv, und das Frontend meldet bei fehlenden Functions ehrlich „noch nicht
freigeschaltet" statt still zu scheitern. Empfohlen trotzdem **8a → 8b → 8c → Frontend**,
damit ein versendeter Link vom ersten Klick an funktioniert.

**Vorher zu klären:** Prompt 5 (RLS-Härtung, `20260829110000_rls_close_open_policies.sql`)
trägt keinen Erledigt-Marker. Solange die offenen `USING(true)`-Policies leben, sind
`match_outcomes`, `outreach_emails` und `outreach_send_queue` mit dem anon-Key erreichbar.
Ein Feature, das Links per E-Mail verteilt, sollte nicht davor live gehen.

---

## Prompt 9 — Nachlauf der Aufnahme (Drei-Paket-Modell, Verträge, Abrechnung)

Acht Migrationen, in dieser Reihenfolge. Sie bauen aufeinander auf: 9b braucht die
Pakettabelle aus 9a, 9c die Rahmenvertragstabelle aus 9b, und 9g füllt die Vertragstexte,
ohne die 9b und 9c zwar stehen, aber jede Anfrage mit „not_deployed" abbricht.

Geprüft: alle acht laufen von Null auf eine frische Postgres-17-Datenbank durch
(153 Migrationen des Repos, dieselben 10 vorbestehenden Ausfälle wie davor), danach
72 pgTAP-Tests grün.

### 9a — Die drei Pakete

```
Führe die Migration supabase/migrations/20260902100000_commercial_packages.sql aus.
```

Legt `commercial_packages` an und füllt Core (20 %), Continuity 90 (23 %) und
Continuity 180 (26 %). Beide Verteilungsinvarianten stehen als CHECK, ein viertes Paket
ist nicht anlegbar. Dazu die View `commercial_packages_public`, die dem Kunden Honorarsatz
und Fristen zeigt, aber Recruiter-Anteil, Marge, Einbehalt und Auslobung nicht führt.

### 9b — Rahmenvertrag und Einzelauftrag

```
Führe die Migration supabase/migrations/20260902100100_framework_and_assignment.sql aus.
```

`contract_templates` (Vertragstexte zentral, mit dem Bluewater-&-Bridge-Block),
`client_framework_agreements` (Rahmenvertrag, einer je Kunde), und der Umbau von
`commercial_mandates` zum Einzelauftrag mit Paket, Preis-Snapshot und beiden
Unterschriften. Schaltet das Bandmodell ab: der Trigger `trg_intake_links_fee_band`
fällt weg, abweichende Prozentsätze am Link werden auf NULL gesetzt.

### 9c — Prozesszustände und Veröffentlichungssperre

```
Führe die Migration supabase/migrations/20260902100200_intake_process_states.sql aus.
```

Firmenprüfung als eigene Spur, Paketwahl am Entwurf, `company_verification_reports`,
`intake_clarifications`. Und die **schärfere Veröffentlichungssperre**: bisher genügte
`signature_status = 'signed'`, jetzt müssen Einzelauftrag angenommen, vom Kunden
unterzeichnet und von Matchunt gegengezeichnet sein — plus ein wirksamer Rahmenvertrag.

Setzt `commercial_state = 'discussion_requested'` auf `'not_started'` zurück, bevor die
Constraint enger wird. Ohne diesen Schritt würde die Migration bei jedem Kunden scheitern,
der auf „Konditionen besprechen" gedrückt hat.

### 9d — Abrechnung, Continuity, Ersatzsuche

```
Führe die Migration supabase/migrations/20260902100300_placement_settlement.sql aus.
```

`placements` bekommt Paket, Abrechnungsgrundlage, Fristen und fünf getrennte
Statusspuren. Dazu `continuity_claims`, `research_assignments`,
`recruiter_payout_tranches` und die fehlenden Felder an `invoices`.

### 9e — Fix: jedes UPDATE auf `placements` scheitert

```
Führe die Migration supabase/migrations/20260902100400_fix_log_activity_missing_status.sql aus.
```

**Das ist ein Fehler im Bestand, kein Teil des neuen Features.** `log_activity` liest im
UPDATE-Zweig ungeprüft `OLD.status`. `placements` hat keine solche Spalte — sie heißt dort
`payment_status`. Folge: jedes Update auf `placements` bricht ab, auch „als bezahlt
markieren" in AdminPlacements. Steckt seit `20251212185019` im Code.

Diese Migration ist unabhängig von den übrigen und kann auch allein gefahren werden.

### 9f — Ereignistypen für den Trichter

```
Führe die Migration supabase/migrations/20260902100500_intake_event_types.sql aus.
```

Firmenprüfung, Rückfragen, Freigabe zur Unterschrift und Gegenzeichnung bekommen eigene
Typen. `contract_signed` (Kunde) und `contract_countersigned` (Matchunt) bleiben getrennt:
dazwischen liegt unsere eigene Bearbeitungszeit, und die will man im Trichter sehen.

### 9g — Die Vertragstexte

```
Führe die Migration supabase/migrations/20260902100600_seed_contract_templates.sql aus.
```

Rahmenvertrag und Einzelauftrag im Volltext. **Ohne diesen Schritt scheitert jede
Beauftragungsanfrage** — `intake-submit` und `contract-admin` verlangen beide eine aktive
Fassung.

### 9g2 — Die Firmenprüfung darf nicht entscheiden

```
Führe die Migration supabase/migrations/20260902100700_company_check_does_not_decide.sql aus.
```

Korrektur an 9c: dort ließ die Constraint zum Absenden nur `verified` und `needs_review` zu.
Ein `failed` hätte den Kunden endgültig blockiert — und `failed` entsteht schon bei einer
USt-IdNr., die nicht zum Ländermuster passt, also bei einem Tippfehler. Ohne diese Migration
ist eine vertippte Steuernummer eine Sackgasse.

### 9h — Edge Functions

Neu zu deployen:

- `intake-packages` (`verify_jwt = false`) — die drei Pakete zeigen und wählen
- `verify-company` (`verify_jwt = true`) — Firmenprüfung
- `contract-admin` (`verify_jwt = true`) — der zweistufige Unterschriftslauf
- `intake-clarify` (`verify_jwt = false`) — Rückfragen

Neu zu deployen, weil geändert:

- `intake-submit`, `intake-start`, `intake-draft`, `intake-verify-email`, `intake-admin`
- `_shared/intake-core.ts`, `_shared/app-url.ts` (von mehreren Functions genutzt)

**Zu entfernen: `intake-terms`.** Sie ist abgelöst. Bleibt sie deployt, schlägt ihre
Aktion `request_discussion` an der neuen Constraint fehl — das ist ungefährlich, aber
unnötig.

### 9i — Frontend

Neuer Schritt „Paket" statt „Konditionen" im Gastfluss, neue Antwortseite unter
`/aufnahme/rueckfrage/:token`, Vertragsbereich und Prüfbericht im Admin.

### Reihenfolge und Risiko

**9a → 9b → 9c → 9d → 9e → 9f → 9g → 9g2 → 9h → 9i.** Die Reihenfolge ist nicht optional:
9b legt Fremdschlüssel auf die Pakettabelle aus 9a, 9c schärft die Sperre auf die
Tabellen aus 9b, und 9g füllt Texte in die Tabelle aus 9b.

**Zwischen 9c und 9h liegt ein Fenster**, in dem die alte `intake-terms` noch deployt ist,
`discussion_requested` aber schon verboten. Ein Kunde, der in diesem Fenster auf
„Konditionen besprechen" drückt, bekommt einen Fehler. Das Fenster ist harmlos, aber es
spricht dafür, 9h zügig nach 9c zu fahren.

**Nach 9g, vor 9i:** Der Gastfluss verlangt ab 9c eine Paketwahl. Entwürfe, die vorher
begonnen wurden und schon `pending_admin` sind, bleiben davon unberührt — die Constraint
greift nur bei neuen Übergängen.

---

## 10 — Kundenzugang nach der Gegenzeichnung (25.09.2026)

Befund Kanna Medics: Matchunt hatte in DocuSign gegengezeichnet, die Datenbank erfuhr es
nie, der Kunde bekam weder Konto noch Zugang. Jetzt: DocuSign meldet Kundenverträge per
Connect, und `docusign-sync` fragt alle 15 Minuten nach. Mit der Gegenzeichnung geht die
Mail „Ihre Position ist auf Matchunt“ mit persönlichem Link auf `/anmelden` raus.

### 10a — Migration

> Bitte die Migration `supabase/migrations/20260925160000_client_envelope_sync.sql`
> ausführen. Sie ergänzt `commercial_mandates.envelope_last_synced_at`, einen Teilindex
> und den Cron-Job `docusign-client-sync` (alle 15 Minuten, ruft die Edge Function
> `docusign-sync` mit dem Service-Schlüssel auf, gleiches Muster wie
> `recruiter-evidence-reminder`). Keine Daten werden verändert.

### 10b — Edge Functions

> Bitte diese Edge Functions deployen: `client-login` (neu), `docusign-sync` (neu),
> `intake-admin`, `contract-admin`, `docusign-send`, `docusign-webhook`,
> `docusign-status`. `client-login` und `docusign-sync` haben `verify_jwt = false`
> (steht in `supabase/config.toml`); beide prüfen selbst.

Die Headhunter-Anmeldung teilt jetzt ihren Code-Kern mit der Kundenanmeldung
(`_shared/login-code.ts`), ohne Verhaltensänderung. Ihre Functions müssen dafür nicht neu
deployt werden.

### 10c — Secret

`DOCUSIGN_HMAC_KEY`: in DocuSign unter Einstellungen › Connect › HMAC-Schlüssel einen
Schlüssel anlegen, den Wert in Lovable als Secret hinterlegen. Ohne ihn läuft alles über
den 15-Minuten-Abgleich; mit ihm meldet DocuSign sofort (auch die Headhunter-Verträge).

### 10d — Frontend

Publish. Neu: `/anmelden`, Hinweis auf `/auth`, Block „Zugang des Kunden“ in der
Jobaufnahme, Rundgang beim ersten Besuch.

**Reihenfolge: 10a → 10b → 10c → 10d.** `docusign-status` schreibt ab 10b in die neue
Spalte; ohne 10a schlägt nur dieses Schreiben still fehl.

---

## 11 — Cron ohne app.settings, Firma am Rahmenvertrag (26.09.2026)

Befund: Der Cron `docusign-client-sync` scheiterte bei jedem Lauf (app.settings fehlt im
Projekt), und `framework_guard` verbot nach der Kundenunterschrift, die Firma am
Rahmenvertrag nachzutragen. Reihenfolge: erst die Migrationen, dann Function, dann die
Datenkorrektur.

> 1. Migration `supabase/migrations/20260926150000_framework_org_once.sql` ausführen
>    (framework_guard: Firma darf einmal von leer auf eine Firma gesetzt werden).
> 2. Migration `supabase/migrations/20260926151000_cron_token_docusign_sync.sql` ausführen
>    (Schema private mit Cron-Schlüssel, Funktion cron_token_valid, Cron-Job neu).
> 3. Edge Function `docusign-sync` deployen.
> 4. `UPDATE public.client_framework_agreements SET organization_id = '7dd3982f-7f02-409a-8d3c-4f2231f11212' WHERE agreement_number = 'RV-2026-001002' AND organization_id IS NULL;`
> 5. Nach 15 Minuten prüfen: `select status, return_message, start_time from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'docusign-client-sync') order by start_time desc limit 3;`

---

## 12 — Interview-Terminierung v2: ein Fenster, Outlook, Teams (02.10.2026)

Befund Live-Test Bluewater: Die Einladung zeigte in der Mail UTC (10:00 → 08:00), der
Name blieb nach der Zusage gesperrt (falsche Spalte `identity_unlocked_at`), Benachrichtigungen
scheiterten still (`notifications.metadata` gibt es nicht), Teams-Links wurden nie erzeugt, und
Gegenvorschläge oder Absagen erreichten den Kunden nicht. Neu: ein Anfrage-Fenster mit festen
Terminvorschlägen und Kollegen (Pflicht/optional), Outlook-Verbindung mit frei/belegt, andere
Zeit durch den Kandidaten, echte Kalendereinladungen je Person, Teams-Link automatisch.

### 12a — Migration
> Bitte die Migration `supabase/migrations/20261002120000_interview_scheduling_v2.sql`
> ausführen. Sie ergänzt Spalten an `interviews` (Runde, Antragsteller, gehashte Links,
> Organisator, Teams-Quelle) und legt die Tabellen `interview_attendees`, `interview_invites`,
> `client_interview_hours`, `calendar_connections`, `calendar_oauth_states` und
> `calendar_it_requests` an, dazu einen nächtlichen Cron zum Aufräumen abgelaufener
> OAuth-States. Bestehende Daten werden nicht verändert.

### 12b — Edge Functions
> Bitte diese Edge Functions deployen: `interview-request` (neu), `interview-client-link` (neu),
> `calendar-connect` (neu), `calendar-oauth-callback` (neu), `get-interview-by-token`,
> `process-interview-response`.
> `interview-client-link`, `calendar-oauth-callback`, `get-interview-by-token` und
> `process-interview-response` haben `verify_jwt = false` (steht in `supabase/config.toml`);
> sie prüfen selbst über einmalige, gehashte Links bzw. den OAuth-state.

### 12c — Secrets (für Outlook und Teams; ohne sie läuft alles außer Outlook/Teams-Link)
- `MS_CLIENT_ID`, `MS_CLIENT_SECRET`: aus der App-Registrierung im Microsoft-Entra-Portal
  (Anleitung: `INTERVIEW_KALENDER_EINRICHTUNG.md`).
- `ENCRYPTION_KEY` muss gesetzt sein (64 Hex-Zeichen; existiert bereits für die CRM-Integrationen).
- Optional für Kunden ohne Outlook-Verbindung: `MS_APP_TENANT_ID` und `MS_ORGANIZER_USER_ID`
  (Matchunt-Konto mit Teams-Lizenz). Fehlen sie, steht in der Einladung „Den Teams-Link
  bekommen Sie rechtzeitig vor dem Termin“.
- Optional: `INTERVIEW_FROM_EMAIL` (Standard `termine@matchunt.ai`; die Adresse muss als
  Postfach oder Weiterleitung existieren, sonst laufen Antworten aus Kalendern ins Leere).

### 12d — Frontend
Publish. Neu: Fenster „Interview anfragen“ (ersetzt den 4-Schritte-Assistenten),
Einstellungen › „Kalender und Interview-Zeiten“ (`/dashboard/settings#kalender`), Karte
„Kalender verbinden“ auf dem Dashboard, Kandidatenseite `/interview/respond/:token`,
Bestätigen aus der Mail `/interview/bestaetigen/:token`, statische Seiten
`/kalender-datenblatt.html` und `/kalender-freigabe.html`.

**Reihenfolge: 12a → 12b → 12c → 12d.** Ohne 12a melden die neuen Functions „Die Migration
für die Interview-Terminierung ist noch nicht installiert“; ohne 12b zeigt das neue Fenster
beim Öffnen einen Ladefehler.

---

## 13 — Interview anfragen: Telefon, Vor Ort, Kollegen einladen (02.10.2026)

Befund Live-Test: Im neuen Fenster gab es nur Teams, Kollegen ließen sich nicht einladen
(„Noch keine Kollegen in Ihrem Team“), und ohne Microsoft-App stand in der Checkliste
„Die Kalender-Verbindung wird gerade eingerichtet“.

> 1. Migration `supabase/migrations/20261002150000_interview_formats_and_invites.sql` ausführen
>    (Rückrufnummer und Ortshinweis an `interviews`, Entscheider/Funktion/Einladung an
>    `interview_attendees`; keine Daten werden verändert).
> 2. Edge Functions deployen: `interview-request`, `get-interview-by-token`,
>    `process-interview-response`, `interview-client-link`.
> 3. Publish.

**Reihenfolge einhalten: erst 1, dann 2, dann 3.** Die Interview-Übersicht liest ab dem Publish
die neue Spalte `call_phone`; ohne Migration bleibt sie sonst leer.

---

## 14 — Outlook-Termine im Interview-Raster, Puffer wählt der Kunde (02.10.2026)

Befund Live-Test: Outlook verbunden (Marko.Benko@bluewater-bridge.de), Login bei Matchunt mit
Gmail — Matchunt fragte frei/belegt mit der Login-Adresse ab, alle Zeiten waren grün. Commit
`003ae17`. **Keine Migration.**

> 1. Edge Functions deployen: `interview-request`, `get-interview-by-token`,
>    `process-interview-response`, `interview-client-link`.
> 2. Publish.

---

## 15 — Interview anfragen: eigene Uhrzeit je Tag, geprüft gegen Outlook (06.10.2026)

Kunde will z. B. 14:30 anbieten (Raster zeigt bei 60 Min. nur volle Stunden). Neu: „+ Uhrzeit“
unter jeder Tagesspalte, sofortige Prüfung über die neue Aktion `check_time`; der alte Link
„Uhrzeit frei eingeben“ (Monatskalender ohne Prüfung) entfällt. **Keine Migration.**

> 1. Edge Functions deployen: `interview-request`, `process-interview-response`.
> 2. Publish.

---

## 16 — Kandidaten-Mail: eine Firma, ein Gesprächspartner mit Namen (06.10.2026)

Befund Live-Test (Mail-Vorschau): Betreff „… bei DataDriven GmbH“, Gesprächspartner „Bluewater &
Bridge GmbH , Talent Acquisition Manager“. Jetzt: Firmenname überall aus den Firmendaten des
Kunden (Vollständige Firmierung), Namen bereinigt; steht im Konto kein Personenname, fragt das
Fenster „Ihr Name für die Einladung“ (Aktion `set_name`) und Senden wartet darauf. Dazu Hinweis
zum Vorlauf unter dem Raster und Schritt 3 bei verbundenem Outlook. **Keine Migration.**
Abschnitt 15 kann im selben Durchgang mit erledigt werden.

> 1. Edge Functions deployen: `interview-request`, `get-interview-by-token`,
>    `process-interview-response`, `interview-client-link`.
> 2. Publish.

---

## 17 — Interview-Fenster: alles zum Termin, Verschieben, KI-Leitfaden (06.10.2026)

Ein Klick auf ein Interview öffnet ein großes Fenster (Überblick, Kandidat, Leitfaden, Notizen,
Feedback). „Verschieben“ läuft im Fenster; der gebuchte Termin bleibt, bis der Kandidat eine neue
Zeit bestätigt. Leitfaden per KI aus Muss-Kriterien und Headhunter-Notiz. `generate-interview-prep`
prüft jetzt, ob der Aufrufer zum Interview gehört.

> 1. Migration `supabase/migrations/20261006120000_interview_reschedule_and_guide.sql` ausführen
>    (`interviews`: `reschedules_interview_id`, `guide`, `guide_generated_at`; keine Daten werden verändert).
> 2. Edge Functions deployen: `interview-request`, `get-interview-by-token`,
>    `process-interview-response`, `interview-client-link`, `generate-interview-prep`.
> 3. Publish.

**Reihenfolge einhalten: erst 1, dann 2, dann 3.** Die Interview-Agenda liest ab dem Publish die
neue Spalte `reschedules_interview_id`; ohne Migration bleibt die Seite leer.

---

## 18 — Verschieben: Leitfaden und Notizen ziehen mit um (07.10.2026)

Live-Befund: nach der Verschiebung war der Leitfaden neu (Haken weg), und die KI-Fragen nannten
„Aus der Headhunter-Notiz geht hervor …“. Jetzt wandern Leitfaden und Notizen beim Bestätigen der
neuen Zeit mit, Fragen ohne Quellenverweis. **Keine Migration.**

> 1. Edge Functions deployen: `interview-request`, `process-interview-response`, `interview-client-link`.
> 2. Publish.

---

## 19 — Interview: Wechselmotivation versteht eigene Worte, Wunsch-Unternehmen, lernendes Wörterbuch (19.10.2026)

„Was stört“ versteht beim Tippen eigene Worte („mein Chef entscheidet alles allein“ →
Vorschläge), bei der Führungskraft gibt es „Wie genau?“. Der Kundentext „Warum wechseln“
zeigt jedem Satz seine Herkunft und entsteht erst mit einem Wechselgrund. Die früheren
Zusatzknöpfe (Mittelstand, Branchenwechsel, Umzug, international) sind jetzt die Frage
„Wie soll das neue Unternehmen sein?“ in „Ziele“ und werden als Felder gespeichert.
Bestätigte KI-Vorschläge landen im lernenden Wörterbuch (ohne Kandidatenbezug).
**Zwei Migrationen, eine neue Edge Function.**

> 1. Migration `supabase/migrations/20261016100000_interview_gehaltsbasis_wettbewerbsverbot.sql` ausführen
>    (`candidate_interview_notes`: `salary_basis`, `non_compete`; keine Daten werden verändert).
> 2. Migration `supabase/migrations/20261019100000_interview_umfeld_lernwoerterbuch.sql` ausführen
>    (`candidate_interview_notes`: `company_size_pref`, `industry_change`, `international_pref`;
>    neue Tabelle `interview_phrase_learnings` mit RLS; keine Daten werden verändert).
> 3. Edge Function deployen: `interview-understand` (neu).
> 4. Publish.

**Reihenfolge: erst 1 und 2, dann 3, dann 4.** Ohne Migration speichert das Interview die
neuen Felder nicht (es zeigt einen gelben Hinweis) und zieht alte Zusatz-Sätze nicht um; ohne
Deploy von `interview-understand` bleibt es beim festen Wörterbuch, ohne KI-Rückfall.

Falls Lovable die Dateien nicht findet, hier das SQL zum Einfügen:

> ```sql
> -- ============================================================================
> -- Interview: Gehaltsbasis und Wettbewerbsverbot (16.10.2026)
> -- ============================================================================
> -- salary_basis: Bezieht sich das genannte Gehalt auf das Fixum oder das Gesamt
> --   mit Bonus? Wichtig bei Geschäftsführung und Vertrieb, sonst werden Fix und
> --   Gesamt vermischt.
> -- non_compete: Gibt es ein Wettbewerbsverbot oder eine Freistellung? Kann den
> --   Start um Monate verschieben. Nur intern, nie für den Kunden.
> -- Fehlen die Spalten, speichert die App ohne sie (NEW_NOTE_COLUMNS).
> -- ============================================================================
>
> ALTER TABLE public.candidate_interview_notes
>   ADD COLUMN IF NOT EXISTS salary_basis text,
>   ADD COLUMN IF NOT EXISTS non_compete text;
>
> ALTER TABLE public.candidate_interview_notes DROP CONSTRAINT IF EXISTS candidate_interview_notes_salary_basis_check;
> ALTER TABLE public.candidate_interview_notes
>   ADD CONSTRAINT candidate_interview_notes_salary_basis_check CHECK (salary_basis IS NULL OR salary_basis IN ('fix', 'total'));
>
> ALTER TABLE public.candidate_interview_notes DROP CONSTRAINT IF EXISTS candidate_interview_notes_non_compete_check;
> ALTER TABLE public.candidate_interview_notes
>   ADD CONSTRAINT candidate_interview_notes_non_compete_check CHECK (non_compete IS NULL OR non_compete IN ('none', 'non_compete', 'garden_leave', 'negotiable'));
>
> COMMENT ON COLUMN public.candidate_interview_notes.salary_basis IS 'fix | total – Gehaltsangaben als Fixum oder Gesamt mit Bonus';
> COMMENT ON COLUMN public.candidate_interview_notes.non_compete IS 'none | non_compete | garden_leave | negotiable – nur intern';
> ```

> ```sql
> -- ============================================================================
> -- Interview: Wunsch-Unternehmen und lernendes Wörterbuch (19.10.2026)
> -- ============================================================================
> -- 1) „Wie soll das neue Unternehmen sein?“ (Phase Ziele) als echte Felder statt
> --    Sätze in der Wechselmotivation. Daraus schreibt sich der Kundentext, später
> --    nutzbar für Matching und Filter. Fehlen die Spalten, speichert die App ohne
> --    sie (NEW_NOTE_COLUMNS).
> --      company_size_pref   corporate | midsize | startup | any
> --      industry_change     same | open
> --      international_pref  yes | no
> --
> -- 2) interview_phrase_learnings: Bestätigt ein Headhunter einen KI-Vorschlag
> --    („Jour fixes“ → „Mehr Termine als Arbeit“), wird nur dieses Paar gespeichert –
> --    ohne Kandidat, ohne Namen, ohne Zahlen (die App kürzt auf höchstens 6 Wörter).
> --    Danach erkennt das Interview die Wendung bei allen Headhuntern sofort.
> -- ============================================================================
>
> ALTER TABLE public.candidate_interview_notes
>   ADD COLUMN IF NOT EXISTS company_size_pref text,
>   ADD COLUMN IF NOT EXISTS industry_change text,
>   ADD COLUMN IF NOT EXISTS international_pref text;
>
> ALTER TABLE public.candidate_interview_notes DROP CONSTRAINT IF EXISTS candidate_interview_notes_company_size_pref_check;
> ALTER TABLE public.candidate_interview_notes
>   ADD CONSTRAINT candidate_interview_notes_company_size_pref_check CHECK (company_size_pref IS NULL OR company_size_pref IN ('corporate', 'midsize', 'startup', 'any'));
>
> ALTER TABLE public.candidate_interview_notes DROP CONSTRAINT IF EXISTS candidate_interview_notes_industry_change_check;
> ALTER TABLE public.candidate_interview_notes
>   ADD CONSTRAINT candidate_interview_notes_industry_change_check CHECK (industry_change IS NULL OR industry_change IN ('same', 'open'));
>
> ALTER TABLE public.candidate_interview_notes DROP CONSTRAINT IF EXISTS candidate_interview_notes_international_pref_check;
> ALTER TABLE public.candidate_interview_notes
>   ADD CONSTRAINT candidate_interview_notes_international_pref_check CHECK (international_pref IS NULL OR international_pref IN ('yes', 'no'));
>
> COMMENT ON COLUMN public.candidate_interview_notes.company_size_pref IS 'corporate | midsize | startup | any – gewünschte Unternehmensgröße';
> COMMENT ON COLUMN public.candidate_interview_notes.industry_change IS 'same | open – in der Branche bleiben oder offen für einen Wechsel';
> COMMENT ON COLUMN public.candidate_interview_notes.international_pref IS 'yes | no – internationale Aufgaben gewünscht';
>
> -- ----------------------------------------------------------------------------
> -- Lernendes Wörterbuch
> -- ----------------------------------------------------------------------------
> CREATE TABLE IF NOT EXISTS public.interview_phrase_learnings (
>   id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
>   side text NOT NULL CHECK (side IN ('pos', 'neg', 'goal')),
>   phrase text NOT NULL CHECK (char_length(phrase) BETWEEN 3 AND 60 AND phrase !~ '[0-9@]'),
>   label text NOT NULL CHECK (char_length(label) BETWEEN 2 AND 80),
>   family text,
>   recruiter_id uuid NOT NULL DEFAULT auth.uid(),
>   created_at timestamptz NOT NULL DEFAULT now(),
>   UNIQUE (side, phrase, label, recruiter_id)
> );
>
> COMMENT ON TABLE public.interview_phrase_learnings IS 'Vom Headhunter bestätigte Paare „Wendung → Knopf“ für gefällt, stört und Karriereziel im Interview. Kein Kandidatenbezug.';
>
> CREATE INDEX IF NOT EXISTS interview_phrase_learnings_side_idx ON public.interview_phrase_learnings (side);
>
> ALTER TABLE public.interview_phrase_learnings ENABLE ROW LEVEL SECURITY;
>
> DROP POLICY IF EXISTS "Headhunter lesen gelernte Wendungen" ON public.interview_phrase_learnings;
> CREATE POLICY "Headhunter lesen gelernte Wendungen"
>   ON public.interview_phrase_learnings FOR SELECT TO authenticated
>   USING (public.has_role(auth.uid(), 'recruiter') OR public.has_role(auth.uid(), 'admin'));
>
> DROP POLICY IF EXISTS "Headhunter speichern eigene Wendungen" ON public.interview_phrase_learnings;
> CREATE POLICY "Headhunter speichern eigene Wendungen"
>   ON public.interview_phrase_learnings FOR INSERT TO authenticated
>   WITH CHECK (recruiter_id = auth.uid() AND (public.has_role(auth.uid(), 'recruiter') OR public.has_role(auth.uid(), 'admin')));
>
> DROP POLICY IF EXISTS "Headhunter löschen eigene Wendungen" ON public.interview_phrase_learnings;
> CREATE POLICY "Headhunter löschen eigene Wendungen"
>   ON public.interview_phrase_learnings FOR DELETE TO authenticated
>   USING (recruiter_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
> ```

---

## 20 — Feedback-Lasche und Ticket-Eingang (19.10.2026)

Alle Kunden, Headhunter und Aufnahme-Links bekommen am rechten Rand eine Lasche „Feedback“:
Rahmen ziehen (das Element darunter wird erkannt), Vertrauliches schwärzen, Satz schreiben, senden.
Bild, Seite, Datei, Klickpfad, Netzwerk- und Konsolenfehler gehen mit. Jedes Feedback wird ein
Ticket (FB-0001) mit KI-Briefing für das Entwickler-Team (die KI sieht nur die markierten
Ausschnitte). Admin › Feedback: Kennzahlen, Ansichten, Tabelle, Ticketseite mit Status
Neu → In Arbeit → Gebaut (wartet auf Deploy) → Live erledigt, Duplikate, Kommentare und
„Für Claude Code kopieren“. Bei „Live erledigt“ bekommen alle Absender die Glocke.
Schalter unter Admin › Feedback startet **an** (nur Notaus). Bilder werden nach 90 Tagen gelöscht.
**Eine Migration, eine neue Edge Function, eine geänderte Shared-Datei.**

> 1. Migration `supabase/migrations/20261019150000_feedback_lasche.sql` ausführen
>    (neue Tabellen `product_feedback`, `product_feedback_events`, `feedback_settings` mit RLS,
>    Funktionen `my_feedback()` und `feedback_team()`, Trigger für Verlauf und Glocke,
>    Lese-Policy für den Bucket `feedback-screenshots`, Cron `feedback-screenshot-purge` täglich 03:50;
>    keine bestehenden Daten werden verändert).
> 2. Edge Function deployen: `product-feedback` (verify_jwt = false, prüft selbst).
>    Optional Secret `FEEDBACK_NOTIFY_TO` setzen; ohne geht die Mail an marko.benko@bluewater-bridge.de.
>    `_shared/ai.ts` kann jetzt Bilder mitschicken (rein additiv, andere Functions unverändert).
> 3. Publish.

Den privaten Bucket `feedback-screenshots` legt die Function beim ersten Bild selbst an.

---

## 21 — Firmenlogo automatisch von der Website, Jobliste und Briefing neu (19.10.2026)

Sobald die Website einer Firma bekannt ist (Firma beantragt/geändert, Aufnahme angenommen,
Einstellungen, Admin › Firmen prüfen), holt Matchunt das Logo von dort und speichert es im
Bucket `company-logos`. Hochgeladene Logos gehen immer vor. Headhunter sehen das Logo wie den
Firmennamen erst nach „Ich suche“. Dazu: Jobliste ruhiger (Karte, Vorschau, Filter), „Anzeige &
Ansprache“ im Mandatsbriefing statt auf eigener Seite (alter Link leitet weiter).
**Eine Migration, eine neue Edge Function, zwei geänderte Shared-Dateien / Functions.**

> 1. Migration `supabase/migrations/20261019170000_firmenlogo.sql` ausführen
>    (neue Spalten `logo_url`, `logo_source`, `logo_checked_at`, `logo_check` an `client_companies`;
>    übernimmt das schon hochgeladene Logo der Hauptfirma aus `company_profiles`;
>    neue Funktion `client_set_company_logo(uuid, text)`; Storage-Policy „Admins laden Firmenlogos hoch“
>    für den bestehenden Bucket `company-logos`; `recruiter_jobs_view` neu mit angehängter Spalte
>    `company_logo_url` – sonst gleiche Spalten wie 20261008120000; keine Daten gehen verloren).
>    Der Bucket `company-logos` existiert schon (öffentlich) – bitte NICHT neu anlegen.
> 2. Edge Function deployen: `firmenlogo-holen` (neu, verify_jwt = true, prüft selbst Kunde/Admin).
>    Nutzt das vorhandene Secret `FIRECRAWL_API_KEY` (nur wenn die Seite direkt nichts hergibt).
> 3. Edge Function neu deployen: `intake-admin` (holt bei der Annahme das Logo im Hintergrund;
>    `_shared/firmenprofil.ts` und neu `_shared/firmenlogo.ts`).
> 4. Publish.

Danach einmal: Admin › Dashboard › Kasten „Firmenlogos“ › **Logos holen** (Bestand nachholen).

---

## 24 — Aufgaben „Kunde prüft“: eine Mail für mehrere Kandidaten (20.10.2026)

Die Aufgabenseite bündelt „Kunde prüft“ je Stelle; „Kunden erinnern“ schickt für alle wartenden
Kandidaten (auch anderer Stellen desselben Kunden) EINE Mail je Teammitglied, je Stelle eine
Benachrichtigung, je Einreichung weiter einen Beleg im Aktivitätslog. Sperre unverändert: je
Einreichung höchstens einmal in 3 Tagen. **Keine Migration, nur eine Function.**

> 1. Edge Function neu deployen: `recruiter-notify` (nimmt jetzt auch `submissionIds: string[]`;
>    der bisherige Aufruf mit `submissionId` funktioniert unverändert).
> 2. Publish.

---

## 22 — Einreichen nur mit Arbeitsmodell, Wohnort/Pendelzeit und Sprachen (19.10.2026)

„Bereit zum Einreichen“ ist jetzt die eine Pflichtliste: Arbeitsmodell, Wohnort mit Pendelzeit
(entfällt bei „nur remote“ oder Umzugsbereitschaft) und mindestens eine Sprache sind dazugekommen
und Pflicht zum Abschließen des Interviews. Die Datenbank prüft dasselbe beim Einreichen.
**Eine Migration, sonst nur Frontend.**

> 1. Migration `supabase/migrations/20261019180000_einreichen_rahmen_pflicht.sql` ausführen
>    (ersetzt die Funktion `enforce_submission_interview()` – Interview-Regel aus 20261012120000
>    unverändert, dazu die Rahmenprüfung – und legt den Trigger `trg_enforce_submission_interview`
>    auf `submissions` (BEFORE INSERT) neu an; bestehende Einreichungen bleiben unberührt,
>    Admins und Hintergrundprozesse sind ausgenommen). Läuft auch, falls 20261012120000 live fehlt.
> 2. Publish.

---

## 23 — Mails kommen an: Team-Einladung, Angebot, Referenz, Vorlagen (20.10.2026)

Team-Einladungen, Angebote an Kandidaten, Referenzanfragen und die Vorlagen-Mails liefen über
nicht bestätigte Absender (Resend-Testadresse, lovable.app, recruitflow.app) und kamen nicht an.
Jetzt gehen alle über `Matchunt <noreply@matchunt.ai>` (oder das Secret `RESEND_FROM`) mit
matchunt.ai-Links. Commit `ca0ad0d`. **Keine Migration.**

> 1. Edge Functions neu deployen: `organization-invite`, `send-offer`, `request-reference`, `send-email`
>    (gemeinsame Datei `_shared/intake-mail.ts` nur ergänzt, andere Functions unverändert).
> 2. Publish.

Danach: unter Team die alte Einladung an linn.orneskog@hotmail.com (Link auf localhost) zurückziehen und neu einladen.

---

## 25 — Nachgespräch statt Debrief, Aufgaben-Karte im Dashboard wie die Aufgabenseite (20.10.2026)

Nach dem Interview ruft der Headhunter den Kandidaten an und hält fest: wie es lief, Bauchgefühl,
Ansprechpartner, Gehalt (Kandidat/Firma genannt), wie ein Angebot aussehen müsste,
Starttermin, ob er weiter will. Abgleich mit Akte und Stelle („Übernehmen“ in die Akte), danach
die Frage an den Kunden nach seinem Eindruck. Gespeichert in einer eigenen Tabelle, die nur der
Headhunter und Admins lesen – das alte Debrief (`interview_feedback`) durfte das Kundenteam lesen.
Die Aufgabe wird ab dem Tag nach dem Interview rot (vorher nach 3 Tagen).

> 1. Migration `supabase/migrations/20261020100000_nachgespraech.sql` ausführen (neue Tabelle
>    `interview_nachgespraeche` mit RLS: lesen nur eigener Headhunter + Admin, anlegen/ändern nur
>    eigene; Trigger `nachgespraech_zuordnen` setzt Einreichung und Kandidat aus dem Interview und
>    lässt nur den Headhunter dieser Einreichung zu). Mehrfach ausführbar.
> 2. Edge Function `recruiter-notify` neu deployen (deckt Nr. 24 mit ab; neu: Betreff und
>    Schlusssatz für „Kunden nach Interview-Eindruck fragen“, `intent: 'interview_feedback'`).
> 3. Publish.

Ohne Schritt 1 lässt sich ein Nachgespräch nicht speichern (Hinweis im Fenster), alles andere läuft.

---

## 26 — Aufnahme: sieben Muss-Fragen für den Headhunter (20.10.2026)

Die Kunden-Aufnahme fragt neu: Gehaltsspielraum (links, Vergütung), längste abwartbare Kündigungsfrist
(Zeile an „Bis wann besetzt“), Arbeitserlaubnis/Visum und Abwerbeschutz (Rahmendaten, einmal je Kunde),
Auswahlprozess (nach „An wen berichtet …“), Zielfirmen (neues Kapitel Sourcing nach „Wer hat Erfolg“) und
was Kandidaten kritisch sehen samt Antwort des Kunden (nach „Sensible Themen“). Die Antworten landen in
der Stelle und im Briefing des Headhunters; Zielfirmen, Abwerbeschutz und Einwände erst nach „Ich suche“.

> 1. **Erst Nr. 21 (Firmenlogo)**, denn diese Migration baut die Headhunter-Sicht auf deren Fassung auf.
> 2. Migration `supabase/migrations/20261020110000_aufnahme_mussfragen.sql` ausführen (fünf neue Spalten
>    in `jobs`, `accept_intake_draft` neu mit diesen Spalten, `recruiter_jobs_view` mit acht angehängten
>    Spalten). Mehrfach ausführbar.
> 3. Edge Functions neu deployen: `intake-admin` (gemeinsame Dateien `_shared/brief-columns.ts` und
>    `_shared/intake-mapping.ts` geändert; nimmt die neuen Antworten an und lässt die Kundenantwort zu
>    Visum, Zielfirmen und Abwerbeschutz über dem alten KI-Wert stehen).
> 4. Publish.

Ohne Schritt 2 und 3 werden die neuen Fragen zwar gestellt, die Antworten gehen beim Annehmen der Stelle
aber verloren.

---

## 27 — Matchunt Liga: Saisonwertung, Top-Performer-Abzeichen, Wochenstand (21.10.2026)

Headhunter mit Partnerstatus sammeln je Quartal Punkte für Ergebnisse beim Kunden (Interview, Angebot,
Einstellung, Einstellung hält) mit Abzügen (Nichterscheinen, Einstellung endet früh). Eigene Seite
„Matchunt Liga“ mit Tabelle, Meine Punkte, Regeln, Preise, Ehrentafel; schmale Karte auf der Übersicht.
Admin legt unter „Matchunt Liga“ Saisons, Preise und Punkteregeln fest, korrigiert mit Grund, nimmt bei
Verstößen aus der Saison und schließt nach der Nachfrist ab. Danach: Glückwunsch-Fenster, Abzeichen im
Partnerstatus, im Signatur-Baustein, auf Urkunde und Prüfseite und beim Kunden unter „Wer sucht für Sie“.
Montags geht der Wochenstand per Mail raus (abbestellbar). Nur Anerkennung, keine Wirkung auf Plätze.

> 1. Migration `supabase/migrations/20261021090000_matchunt_liga.sql` ausführen (Tabellen `liga_*` mit RLS,
>    Rechenfunktionen, Cron „liga-daily“ 03:50 und „liga-weekly“ montags 06:00 UTC mit eigenem Schlüssel in
>    `private.cron_tokens`). Mehrfach ausführbar. Legt **keine** Saison an; die erste Saison legt der Admin an.
> 2. Edge Function **`liga-weekly` neu** deployen (Wochenstand, Vorschau, Glückwunsch-Mails).
> 3. Edge Functions neu deployen, weil gemeinsame Dateien geändert sind (`_shared/recruiter-partner.ts`,
>    `_shared/recruiter-partner-service.ts`, `_shared/recruiter-partner-pdf.ts`, neu `_shared/liga.ts`):
>    `partner-check`, `recruiter-onboarding`, `recruiter-onboarding-admin`.
> 4. Publish.

Ohne Schritt 1 melden die Liga-Seiten „nicht erreichbar“; Karte, Abzeichen und Liga-Abschnitt im
Partnerstatus bleiben still weg. Ohne Schritt 2 läuft der Montags-Cron ins Leere.

---

## 28 — Stellenseite neu: Anzeige & Ansprache, Briefing auf einer Seite, KI-Texte geprüft (21.10.2026)

Der erste Reiter heißt „Anzeige & Ansprache“: die Anzeige allein in der Mitte, rechts Kacheln für LinkedIn,
E-Mail und Telefon (öffnen ein Fenster von rechts, mit Vorname und Aufhänger), Anzeige kopieren, Exposé und
Verdienst. Das Briefing zeigt nur Angaben des Kunden, geordnet nach den fünf Arbeitsschritten des Headhunters
(Lohnt es sich · Wen und wo · Überzeugen · Gespräch · Abschluss), Vertrauliches mit Schloss, alle Benefits an
einer Stelle; der Gesprächsleitfaden öffnet an Schritt 4. Die Dreier-Leiste oben ist weg. „Kunden fragen“
schickt die offenen Fragen der Aufnahme an das Kundenteam. Der Kopf der Stellenseite sieht aus wie eine klassische
Stellenanzeige (Fakten als Zeile, Verdienst als Spalte, Reiter als Unterstreichung). Neu für alle Headhunter:
„Honorar ausblenden“ – das Auge oben in der Kopfleiste verdeckt jeden eigenen Betrag (Verdienst, Honorar, %,
Auszahlungen), gemerkt pro Gerät; Gehalt und Tagessatz des Kandidaten bleiben sichtbar. Dafür reicht Publish.
Der Anzeigen-Generator schreibt keine Marktstellung, keine geschätzten Zahlen und kein „von Vorteil“ als
Pflicht mehr; was er doch schreibt, korrigiert er selbst und streicht den Rest.

> 1. Keine Migration.
> 2. Edge Functions neu deployen:
>    - `format-job-for-recruiters` (schärfere Regeln, Korrekturdurchlauf, neue Prüfung in `_shared/recruiter-anzeige.ts`)
>    - `recruiter-notify` (neu: `job_questions` für „Kunden fragen“; deckt Nr. 24 und 25 mit ab)
>    - `parse-job-url` (neue Regel: echte Umlaute und ß in allen Textwerten der Aufnahme)
> 3. Publish.
> 4. Danach, nur mit Markos OK: bestehende Anzeigen einmal neu erzeugen (Admin › Jobs bzw. Freigabe-Dialog,
>    „Neu erzeugen“), zuerst den Tax Manager. Bis dahin blendet die Seite KI-Zusätze schon beim Anzeigen aus.

Ohne Schritt 2 sieht die Seite schon neu aus, aber „Kunden fragen“ meldet einen Fehler, neue Anzeigen
werden noch nach den alten Regeln geschrieben, und neue Aufnahmen können noch „ue/oe/ae“ enthalten (bekannte
Wörter repariert die Seite beim Anzeigen).

---

## 29 — Kunde: Bewerberprofil mit Gespräch und Frage an den Headhunter, Liste mit Angefragt/Abgelehnt (21.10.2026)

Commit `a02e3f7`. Das Profil zeigt „Aus dem Gespräch mit <Headhunter>“, die Einschätzung zur Stelle
entsteht von selbst (ohne Zahl, ohne Wertung, ohne Gehalt). Dazu kommen der Absender, die Empfehlung
und „Frage an <Headhunter>“ mit Glocke und Mail; Antworten werden geschwärzt. Die Bewerberliste hat
Reiter für Angefragt, Abgelehnt und Beendet.
**Eine Migration, drei Edge Functions.**

> 1. Migration `supabase/migrations/20261009140000_kandidatenprofil_kunde.sql` ausführen
>    (private.app_settings mit functions_url, private.cron_tokens 'fit-assessment', Trigger
>    `trg_generate_fit_assessment` auf submissions, Cron `fit-assessment-fill` alle 10 Minuten,
>    Funktionen salary_wish_band / employer_tokens / notify_candidate_mention, Ansichten
>    client_candidate_interview_view, client_candidate_education_view, client_candidate_experiences_view neu;
>    bestehende Daten bleiben unverändert). Braucht die Erweiterungen pg_net und pg_cron.
> 2. Edge Functions deployen:
>    - `assess-candidate-fit` (jetzt **verify_jwt = false**, prüft selbst: Cron-Schlüssel oder Zugriff auf die Einreichung)
>    - `client-candidate-summary` (ohne Mindestgehalt und ohne Jobhopper-Etikett)
>    - `client-question` (neu, verify_jwt = true)
> 3. Publish.

Danach: Bestehende Einschätzungen bleiben, wie sie sind. Ältere Texte mit Wertungen
(z. B. „passt hervorragend“) entstehen erst neu, wenn die Zeile in candidate_fit_assessments gelöscht wird.

---

## 30 — Terminseite für Headhunter und LinkedIn-Beitrag mit Buchungslink (21.10.2026)

Headhunter richten unter Profil › Terminseite ihre eigene Buchungsseite ein (`matchunt.ai/t/<name>`):
Outlook verbinden, Zeiten, Dauer, Teams/Telefon, Adresse. Kandidaten sehen nur Zeiten, die im Outlook
wirklich frei sind, buchen ohne Konto, laden optional den Lebenslauf hoch und können per Link aus der Mail
verschieben oder absagen. Jede Buchung legt den Kandidaten sofort im Talent Pool an (Akte vorbefüllt), trägt
den Termin ins Outlook des Headhunters ein und meldet ihn per Mail und Glocke. Auf der Stellenseite gibt es den
blauen Knopf „Posten“: anonymer Beitragstext, Bild, Buchungslink, Anonym-Prüfung; nach „Freigeben“ geht der
Beitrag direkt auf das LinkedIn des Headhunters (Text kopieren + Bild herunterladen bleibt als Ausweg).
**Eine Migration, drei neue Edge Functions, zwei Secrets.**

> 1. Migration `supabase/migrations/20261021150000_terminseite_linkedin.sql` ausführen
>    (neue Tabellen recruiter_booking_pages, recruiter_bookings, booking_cv_uploads, recruiter_linkedin,
>    linkedin_oauth_states, job_linkedin_posts mit RLS; Funktionen booking_slug_free, my_linkedin,
>    my_job_post_status; bestehende Daten bleiben unverändert).
> 2. Edge Functions deployen:
>    - `termin-seite` (neu, **verify_jwt = false**, öffentliche Terminseite, prüft selbst mit Rate-Limits und Token)
>    - `linkedin` (neu, verify_jwt = true, nur Headhunter: verbinden, posten, löschen)
>    - `linkedin-callback` (neu, **verify_jwt = false**, Rücksprung von LinkedIn)
> 3. Secrets setzen: `LINKEDIN_CLIENT_ID` und `LINKEDIN_CLIENT_SECRET` aus der LinkedIn-App
>    (Produkte „Sign In with LinkedIn using OpenID Connect“ und „Share on LinkedIn“). In der LinkedIn-App als
>    Redirect-URL eintragen: `<SUPABASE_URL>/functions/v1/linkedin-callback`. Optional `LINKEDIN_API_VERSION`
>    (Standard 202509). **`TERMIN_TEST_KALENDER` niemals setzen** – das ist nur der lokale Test-Kalender.
> 4. Publish.

Ohne Schritt 3 funktioniert alles außer dem direkten Posten: der Knopf bietet dann nur Text kopieren und Bild
herunterladen an. Ohne verbundenes Outlook lässt sich die Terminseite nicht einschalten.

---

## SAMMELAUFTRAG 22.10.2026 — alles Offene aus Nr. 21 bis 30 in einem Lauf

Lovable hat zuletzt am 19.10. Migrationen ausgeführt (`drizzle/migrations` bis
`0032_interview_umfeld_lernwoerterbuch`), Nr. 23 lief am 20.10. ohne Migration. Alles aus
Nr. 21, 22, 24, 25, 26, 27, 28, 29 und 30 liegt im Repo, ist aber noch nicht ausgerollt.
Dieser Auftrag fasst es zusammen; die Einzelheiten stehen bei den Nummern oben.

> Bitte genau in dieser Reihenfolge ausführen. Vorher in `drizzle/migrations/meta/_journal.json`
> nachsehen: Was dort schon steht, überspringen.
>
> 1. Migrationen, jede einzeln und in dieser Reihenfolge:
>    a. `supabase/migrations/20261019170000_firmenlogo.sql` (Nr. 21; Bucket `company-logos` gibt es schon, nicht neu anlegen)
>    b. `supabase/migrations/20261019180000_einreichen_rahmen_pflicht.sql` (Nr. 22)
>    c. `supabase/migrations/20261020100000_nachgespraech.sql` (Nr. 25)
>    d. `supabase/migrations/20261020110000_aufnahme_mussfragen.sql` (Nr. 26; braucht a)
>    e. `supabase/migrations/20261021090000_matchunt_liga.sql` (Nr. 27; nutzt pg_cron und pg_net)
>    f. `supabase/migrations/20261009140000_kandidatenprofil_kunde.sql` (Nr. 29; älterer Zeitstempel, aber erst jetzt fertig; nutzt pg_cron und pg_net)
>    g. `supabase/migrations/20261021150000_terminseite_linkedin.sql` (Nr. 30)
> 2. Edge Functions, verify_jwt jeweils wie in `supabase/config.toml`:
>    - neu: `firmenlogo-holen`, `liga-weekly` (false), `client-question`, `termin-seite` (false),
>      `linkedin`, `linkedin-callback` (false)
>    - neu deployen: `intake-admin`, `recruiter-notify`, `format-job-for-recruiters`, `parse-job-url`,
>      `partner-check`, `recruiter-onboarding`, `recruiter-onboarding-admin`,
>      `assess-candidate-fit` (jetzt **false**), `client-candidate-summary`
> 3. Secrets: `LINKEDIN_CLIENT_ID` und `LINKEDIN_CLIENT_SECRET` setzen, sobald die LinkedIn-App angelegt
>    ist (Redirect-URL dort: `<SUPABASE_URL>/functions/v1/linkedin-callback`). Ohne sie läuft alles,
>    nur das direkte Posten nicht. **`TERMIN_TEST_KALENDER` niemals setzen.**
> 4. Publish.

Danach (nur mit Markos OK): bestehende Anzeigen neu erzeugen (siehe Nr. 28) und die erste Liga-Saison
im Admin anlegen (siehe Nr. 27).

**Stand 22.10. vormittags:** a und b sind gelaufen (`0033_firmenlogo`, `0034_einreichen_rahmen_pflicht`).
Lovable hielt bei c an: Es fehlten Tabellenrechte für `service_role` (c, e) bzw. alle Tabellenrechte (g),
und g verwies mit Fremdschlüsseln auf `auth.users`. Korrigiert: c und e mit `GRANT ALL … TO service_role`;
g ohne Fremdschlüssel auf `auth.users` (Nutzer-ID als `uuid` wie bei der Liga), mit Rechten passend zu den
RLS-Regeln; f gibt die drei Kunden-Ansichten zusätzlich an `service_role`. Weiter ab c.

**Nachtrag 22.10. (2. und 3. Prüfung durch Lovable):** f ohne `BEGIN;`/`COMMIT;`, Ansichten mit
`DROP VIEW IF EXISTS`. Keine Daten-Einfügungen mehr in Migrationen: Cron-Schlüssel entstehen beim
ersten Gebrauch über `private.cron_token_for(name)` (e und f), die Functions-Adresse steht als Standard
in `request_fit_assessment` (`private.app_settings` bleibt leer, nur zum lokalen Überschreiben). Der
Nachhol-Lauf `fit-assessment-fill` läuft nicht mehr dauerhaft: Eine neue Einreichung startet ihn
(`private.ensure_fit_assessment_fill`), `run_fit_assessment_fill` schaltet ihn ab, sobald nichts mehr
offen ist. Ältere offene Einreichungen arbeitet er beim nächsten Start mit ab.

---

## 31 — Einstellungsprozess Teil 1: Interviews bis zur Entscheidung, Empfehlung und Angebot (22.10.2026)

Paket 1: Ein Feedback-Fenster mit vier Wegen (nächste Runde, Angebot, unsicher, Absage); der Headhunter
bekommt Glocke und Mail. Runde 2 vor Ort mit Ansprechpartner und Telefon, bis 4 Stunden, ohne neue
Einwilligung und ohne falsche „Opt-In“-Aufgabe. Texte je Runde, ehrlicher Hinweis ohne Teams-Link, Link
nachtragen, Erinnerung am Vortag an Kandidat und Kunde.
Paket 2: Der Headhunter schickt eine Empfehlung (hakt an, was der Kunde sieht; die Schmerzgrenze nie).
Der Kunde macht das Angebot im Bewerberprofil, es geht an den Headhunter. Der trägt die Antwort ein:
Zusage, überlegt noch, Gegenwunsch, Absage. Beim Gegenwunsch passt der Kunde an (Version 2 ersetzt
Version 1), bleibt dabei oder sagt ab. Neue Aufgaben: „Empfehlung schreiben“, „Angebot überbringen“,
„Kunde antwortet nicht auf Gegenwunsch“.
**Zwei Migrationen, zwei neue Edge Functions, acht neu zu deployen.**

> 1. Migrationen, einzeln und in dieser Reihenfolge (vorher `drizzle/migrations/meta/_journal.json` prüfen):
>    a. `supabase/migrations/20261022150000_interview_runde2_feedback.sql`
>       (zwei Spalten in `interviews`; täglicher Cron `interview-reminders` um 15:00 UTC, Schlüssel über
>       `private.cron_token_for`, keine Daten-Einfügungen)
>    b. `supabase/migrations/20261022160000_angebot_empfehlung.sql`
>       (neue Spalten in `offers`, neue Tabelle `offer_recommendations` mit RLS und Rechten für
>       `authenticated` (lesen) und `service_role` (alles), kein Bezug auf `auth.users`)
> 2. Edge Functions, verify_jwt wie in `supabase/config.toml`:
>    - neu: `interview-reminders` (**verify_jwt = false**, prüft selbst den Cron-Schlüssel),
>      `offer` (verify_jwt = true)
>    - neu deployen (nutzen die geänderten gemeinsamen Dateien `_shared/interview-service.ts`,
>      `_shared/interview-mails.ts`, `_shared/interview-ics.ts`): `interview-request`,
>      `get-interview-by-token`, `process-interview-response`, `interview-client-link`,
>      `calendar-connect`, `calendar-oauth-callback`, `recruiter-notify`, `termin-seite`
> 3. Publish.

Keine neuen Secrets. Teams-Links entstehen erst wieder, wenn `MS_CLIENT_SECRET` in Azure/Supabase
stimmt; bis dahin zeigen alle Texte ehrlich „Link folgt“, und der Kunde kann ihn im Interview-Fenster
nachtragen.

---

## 32 — Einstellungsprozess Teil 2: Arbeitsvertrag und Unterschrift (22.10.2026)

Nach der Zusage schickt der Kunde den Arbeitsvertrag: digital über Matchunt (Vertrag hochladen,
DocuSign, erst die Firma, dann der Kandidat; abgeschlossen = verbindlich) oder selbst (Vertragsdaten als
PDF/Kopieren, Unterschrift melden). Melden darf jede Seite: Kunde (24 h rückgängig, Headhunter macht die
Gegenprobe), Headhunter (Kunde bestätigt), Matchunt (mit Beleg direkt). Ohne Meldung: Tag 7 Mail an den
Kunden, Tag 10 Aufgabe für den Headhunter, Tag 21 Fall für Matchunt (Admin › Unterschriften).
Befristung und Wettbewerbsverbot sperren den digitalen Weg (Schriftform).
**Eine Migration, drei neue Edge Functions, eine neu zu deployen.** Setzt Nr. 31 voraus.

> 1. Migration `supabase/migrations/20261023090000_arbeitsvertrag.sql` ausführen
>    (neue Tabellen `employment_contracts` und `employment_contract_events` mit RLS und Rechten,
>    Funktion `my_contract_tasks` (SECURITY DEFINER), täglicher Cron `contract-followups` um 07:00 UTC
>    über `private.cron_token_for`; keine Daten-Einfügungen, kein Bezug auf `auth.users`).
> 2. Edge Functions, verify_jwt wie in `supabase/config.toml`:
>    - neu: `employment-contract` (verify_jwt = true), `employment-docusign-webhook` (**verify_jwt = false**,
>      prüft die DocuSign-HMAC-Signatur selbst), `contract-followups` (**verify_jwt = false**, Cron-Schlüssel)
>    - neu deployen: `offer` (legt mit der Zusage den Vertrag an)
> 3. Keine neuen Secrets: genutzt werden die vorhandenen `DOCUSIGN_*` und `DOCUSIGN_HMAC_KEY`.
>    **`DOCUSIGN_FAKE` niemals setzen** – das ist nur der lokale Testmodus (greift ohnehin nur bei lokaler Adresse).
>    Den privaten Speicher `employment-contracts` legt die Function beim ersten Upload selbst an.
> 4. Publish.

Solange DocuSign im Demo-Betrieb läuft (`DOCUSIGN_API_BASE` = demo), zeigt das Fenster: „nicht
rechtsverbindlich, für echte Einstellungen bitte selbst verschicken“. Placement, Rechnung und „Stelle als
besetzt schließen“ kommen mit Paket 4 genau an den Punkt „verbindlich“.

---

## 33 — Einstellungsprozess Teil 3a: Einstellung und Rechnung, interne Beträge geschützt (22.10.2026)

Ab „Vertrag verbindlich“ (Nr. 32) entsteht genau ein Placement (Zielgehalt = fix + variabel laut Vertrag),
die Bewerbung steht auf „eingestellt“, andere laufende Einreichungen der Person werden zurückgezogen, die
Stelle wird auf Wunsch als besetzt geschlossen, und es entsteht ein Rechnungsentwurf. Matchunt prüft ihn in
Admin › Besetzungen (PDF-Vorschau) und gibt ihn frei: feste Nummer, PDF, Mail mit Anhang an die
Rechnungs-E-Mail. Danach „Zahlung eingegangen“ buchen. Zugleich geschlossen: Kunden und Headhunter lesen
die interne Aufteilung nicht mehr, Kunden sehen keine Rechnungsentwürfe, Headhunter können keine
Auszahlung mit eigenem Betrag mehr anlegen, Tranche 1 wird erst nach Zahlung UND Antritt fällig.
**Eine Migration, eine neue Edge Function, drei neu zu deployen.** Setzt Nr. 31 und 32 voraus.

> 1. Migration `supabase/migrations/20261023120000_besetzung_rechnung.sql` ausführen
>    (Tabelle `document_counters` + Funktion `next_document_number` nur für service_role; neue Spalten in
>    `invoices` und neue Leseregel „nur gestellte Rechnungen, ganzes Kundenteam“; Leseregel für Nicht-Admins
>    auf `placements` entfernt, dafür Ansichten `client_placements_view` und `recruiter_placements_view`;
>    Trigger für Tranche 1 angepasst; Einfüge-Regel für Headhunter auf `payout_requests` entfernt.
>    Keine Daten-Einfügungen, kein Bezug auf `auth.users`, kein Cron).
> 2. Edge Functions, verify_jwt wie in `supabase/config.toml`:
>    - neu: `placement` (verify_jwt = true)
>    - neu deployen: `employment-contract`, `employment-docusign-webhook`, `contract-followups`
>      (legen beim Verbindlich-Werden Placement und Rechnungsentwurf an)
> 3. Keine neuen Secrets. Den privaten Speicher `invoices` legt die Function beim ersten Freigeben selbst an.
> 4. Publish.

Rechnungen lassen sich erst freigeben, wenn in `supabase/functions/_shared/billing-config.ts` der
Nummernkreis (Anschluss an die bestehenden Nummern) und die Bankverbindung eingetragen sind, und wenn der
Kunde in seinen Firmendaten Straße, PLZ und Ort hat. Bis dahin entstehen nur Entwürfe.

---

## 34 — Live-Test Interview: Fixes aus dem ersten Durchlauf (23.10.2026)

Terminraster springt in die erste Woche mit freien Zeiten, Interview-Fenster des Kunden mittig, Vorlauf-Meldung
nennt die früheste Uhrzeit („Frühestens 17:30 Uhr – Termine brauchen mindestens 30 Minuten Vorlauf.“), Einzahl
bei einer neuen Zeit, Verlauf zeigt die ganze Geschichte über Verschiebungen hinweg, kein Kunden-Menü beim Laden
des Headhunters, keine einzelne „0“ im Kandidatenprofil. **Keine Migration, eine Edge Function neu deployen.**

> 1. Edge Function `interview-request` neu deployen (verify_jwt wie in `supabase/config.toml`; nutzt die geänderte
>    gemeinsame Datei `_shared/interview-service.ts`).
> 2. Keine Migration, keine neuen Secrets.
> 3. Publish.

---

## 35 — Kunden-Aufgaben und Live-Test-Fixes 8–12 (23.10.2026)

Der Kunde bekommt seine Aufgaben wie der Headhunter: Menüpunkt „Aufgaben“ mit Zahl, Seite „Aufgaben“, Kachel
„Ihre Aufgaben“ im Dashboard, im Bewerberprofil die Karten „Ihre Aufgaben / Läuft bei anderen“ und ein
Aufgaben-Fenster mit Antworten (15 Arten von „Kandidat prüfen“ bis „Antritt bestätigen“ und „Rechnung“). Die
Aufgaben leitet die neue Function `client-tasks` aus dem Stand ab; gespeichert werden nur das Erledigt-Protokoll
und zwei neue Antworten (Antritt, „Rechnung ist überwiesen“). Jedes Fenster zeigt oben eine Entscheidungshilfe
(Kurzprofil mit Budget-Etikett, Angebot | Wunsch | Rahmen, Vertragsdaten, DocuSign-Verlauf, Rechnung netto/brutto,
wer fragt); die Seite hat Zahlen und einen Filter nach Stelle. Dazu DocuSign „Mail erneut senden“. Außerdem die
Fixes 8–12 aus dem Live-Test: Adresse nur einmal in der Einladung, Zugang des Headhunters im Gerät gemerkt,
Nachgespräch ohne „er/ihm“, Schritt 3 bei vorhandenem Kunden-Feedback, „Bestätigen Sie die neue Zeit“ bei einer
Zeit. **Eine Migration, eine neue Edge Function, zwei neu zu deployen.**

> 1. Migration `supabase/migrations/20261024090000_kunden_aufgaben.sql` ausführen
>    (neue Tabelle `client_task_log` mit RLS „Kundenteam liest“ und Rechten für `authenticated` (lesen) und
>    `service_role` (alles); neue Spalten in `placements` (Antritt/Nichtantritt) und `invoices` („ist überwiesen“).
>    Keine Daten-Einfügungen, kein Bezug auf `auth.users`, kein Cron.)
> 2. Edge Functions, verify_jwt wie in `supabase/config.toml`:
>    - neu: `client-tasks` (verify_jwt = true)
>    - neu deployen: `employment-contract` (DocuSign erneut senden), `interview-request` (Einladung, Verschieben)
> 3. Keine neuen Secrets.
> 4. Publish.

---

## 41 — Matchunt Liga: Wochenlauf stürzte ab (31.10.2026)

Der echte Montagslauf von `liga-weekly` scheitert an `column reference "recruiter_id" is ambiguous`, die
Wochenmail ginge also nie raus. Vorschau und Testmail enden vor der betroffenen Zeile. Geändert ist nur diese
eine Zeile in `liga_weekly_rows`. **Eine Migration, keine Edge Function, kein Publish.**

> 1. Migration `supabase/migrations/20261031120000_liga_wochenlauf_fix.sql` ausführen (`CREATE OR REPLACE` von
>    `public.liga_weekly_rows(boolean)`, gleiche Signatur, Rechte bleiben. Keine neue Tabelle, keine
>    Daten-Einfügungen, kein Bezug auf neue Objekte, kein Cron).
> 2. Prüfen: `SELECT position('liga_snapshots_pkey' IN pg_get_functiondef('public.liga_weekly_rows(boolean)'::regprocedure)) > 0;`
>    muss `true` ergeben. Die Datei bitte nicht überspringen; falls sie nicht läuft, den Grund melden.
> 3. Keine Edge Functions, keine Secrets, kein Publish.

---

## 43 — Angebotsprozess neu: Empfehlung, „Noch unsicher“, Angebot an den Kandidaten (02.11.2026)

Neu geordnet ist der Weg vom Feedback des Kunden bis zur bestätigten Zusage. Alle Daten liegen in vorhandenen
Feldern (`offers.candidate_response`, `interviews.feedback`, `messages`). **Keine Migration, 19 Edge Functions, Publish.**

> 1. Aktuellen Stand von `main` übernehmen. Keine Migration ausführen, auch keine Datei, die noch nicht im Journal
>    steht (die Akademie-Dateien `20261022…` sind bewusst noch nicht dran). Keine neuen Tabellen, keine
>    Daten-Einfügungen, kein Cron, keine neuen Secrets.
> 2. Diese 19 Edge Functions deployen: `calendar-connect`, `calendar-oauth-callback`, `client-tasks`,
>    `contract-followups`, `contract-sign`, `contract-status`, `employment-contract`, `employment-docusign-webhook`,
>    `get-interview-by-token`, `interview-client-link`, `interview-reminders`, `interview-request`, `offer-answer`,
>    `offer`, `placement`, `process-interview-response`, `process-rejection`, `recruiter-notify`, `termin-seite`.
>    Sie nutzen die geänderten Module `offer-service`, `offer-candidate`, `offer-mails`, `interview-service`,
>    `interview-mails` und `client-tasks`.
> 3. Danach Publish, damit die Oberfläche zu den Functions passt.
> 4. Am Code nichts ändern. Keine Function überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit
>    Grund melden. Am Ende melden: welche Functions deployt sind und dass Publish durch ist.

---

## 44 — Live-Interview, Kandidat einladen, Lebenslauf anfragen und Pflicht, Führung, Zwischenstand (05.11.2026)

Commits c66714d, af94a2a, fddd6e4, d092af3. **4 Migrationen, 9 Edge Functions, Publish.** Erst nach Nr. 43.
Achtung: Ab Migration 2 geht keine neue Einreichung mehr ohne hochgeladenen Lebenslauf (Admins ausgenommen,
bestehende Einreichungen unberührt). Lebensläufe im Speicher sieht nur noch der eigene Headhunter.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese 4 Migrationen in dieser Reihenfolge ausführen, keine andere (die Akademie-Dateien `20261022…`
>    sind weiter bewusst nicht dran):
>    1. `supabase/migrations/20261101090000_kandidaten_einladung.sql` (neue Tabelle `candidate_invites`, Spalten
>       `prep_dismissed_at/reason` an `candidates`)
>    2. `supabase/migrations/20261105090000_lebenslauf_pflicht.sql` (Trigger `require_candidate_cv` auf
>       `submissions`, Spalten an `candidate_documents` und `submissions`, Speicherregeln `cv-documents`)
>    3. `supabase/migrations/20261105100000_lebenslauf_anfragen.sql` (neue Tabelle `cv_requests`)
>    4. `supabase/migrations/20261105110000_fuehrung_beides.sql` (2 Spalten an `candidate_interview_notes`,
>       Ansicht `client_candidate_interview_view` neu)
>    Keine Daten-Einfügungen, kein Cron, keine neuen Secrets. GRANT steht jeweils vor RLS.
> 3. Diese 9 Edge Functions deployen: `termin-einladung` (neu), `client-candidate-cv` (neu, `verify_jwt = true`
>    laut `supabase/config.toml`), `termin-seite`, `recruiter-notify`, `assess-candidate-fit`, `calculate-match-v4`,
>    `extract-candidate-dossier`, `interview-understand`, `match-v41`. Sie nutzen die geänderten Module
>    `termin-mails`, `termin-seite`, `intake-limits`, `pii-redaction`, `fit-assessment`, `match-v41/db-inputs`
>    und das neue `fuehrung`.
> 4. Danach Publish.
> 5. Am Code nichts ändern. Keine Migration und keine Function überspringen. Falls etwas nicht durchläuft, alle
>    Befunde gesammelt mit Grund melden. Am Ende melden: welche 4 Migrationen im Journal stehen, welche Functions
>    deployt sind und dass Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen (vier neue Einträge nach `0051_liga_wochenlauf_fix`).

---

## 45 — Contracting: Konditionen im Kunden-Dashboard, Einsatz anfragen statt Angebot (11.11.2026)

Commits 12f44de und 95a51d3. **Keine Migration, 9 Edge Functions, Publish.** Erst nach Nr. 44.
Bei Contracting gibt es danach kein Angebot über ein Gehalt mehr: Der Kunde fragt den Einsatz an, Matchunt
stimmt Tagessatz, Projektauftrag und Leistungsschein von Hand ab und bekommt dafür Glocke und Mail.

> 1. Aktuellen Stand von `main` übernehmen. Keine Migration ausführen, auch keine Datei, die noch nicht im Journal
>    steht (die Akademie-Dateien `20261022…` sind weiter bewusst nicht dran). Keine neuen Tabellen, keine
>    Daten-Einfügungen, kein Cron, keine neuen Secrets.
> 2. Diese 9 Edge Functions deployen: `offer`, `offer-answer`, `placement`, `process-rejection`, `contract-followups`,
>    `contract-sign`, `contract-status`, `employment-contract`, `employment-docusign-webhook`. Sie nutzen die
>    geänderten Module `offer-service`, `offer-mails` und `placement-service`. `offer` hat die neue Aktion
>    `einsatz_anfragen`.
> 3. Danach Publish, damit die Oberfläche zu den Functions passt.
> 4. Am Code nichts ändern. Keine Function überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit
>    Grund melden. Am Ende melden: welche Functions deployt sind und dass Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen, darf sich nicht ändern (letzter Eintrag
`0055_fuehrung_beides`).

---

## 46 — Buchhaltung und Nachbesetzung: 1 Migration, 12 Edge Functions, Publish (11.11.2026)

Commits 739417a und 05e1862. Erst nach Nr. 45. Gutschriften an Headhunter, Zahlungen aus dem Kontoauszug,
Erinnerung und Mahnung, Storno, Antritt mit Gegenprobe, Nachbesetzung, Pakete & Konditionen. Bankverbindung und
Nummernkreise fehlen noch (kommen später als Secrets `BILLING_*`); bis dahin sind nur „Rechnung freigeben“,
Gutschriften und SEPA-Datei gesperrt, alles andere läuft.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese eine Migration über den Migrations-Flow ausführen: `supabase/migrations/20261111100000_buchhaltung_umbau.sql`.
>    Keine andere Datei, die noch nicht im Journal steht (die Akademie-Dateien `20261022…` bleiben bewusst draußen).
>    Inhalt: neue Spalten an `placements`, `jobs`, `invoices`, `continuity_claims`, `company_profiles`; neue Tabellen
>    (`billing_settings`, `recruiter_condition_consents`, `recruiter_billing_profiles`, `recruiter_account_codes`,
>    `invoice_payments`, `invoice_reminders`, `bank_imports`, `bank_transactions`, `credit_note_runs`,
>    `recruiter_credit_notes`, `credit_note_objections`, `research_offers`, `client_cooperation_events`,
>    `recruiter_client_reports`, `accounting_periods`), jeweils erst GRANT, dann RLS; ersetzte Trigger-Funktionen;
>    neue Lese-Regel für Rechnungen (nur Rollen mit Abrechnung); ein **täglicher** Cron `buchhaltung-taeglich`
>    um 06:30 mit eigenem Schlüssel (`private.cron_token_for`), wie bei `contract-followups`. Keine Daten-Einfügungen,
>    kein BEGIN/COMMIT, keine Fremdschlüssel auf `auth.users`.
> 3. Diese 12 Edge Functions deployen: neu `abrechnung`, `buchhaltung`, `buchhaltung-taeglich`; geändert `placement`,
>    `client-tasks`, `process-payout`, `recruiter-onboarding`, `contract-followups`, `contract-sign`, `contract-status`,
>    `employment-contract`, `employment-docusign-webhook`. `verify_jwt` steht in `supabase/config.toml`
>    (`abrechnung` und `buchhaltung` true, `buchhaltung-taeglich` false wegen Cron-Schlüssel).
> 4. Danach Publish, damit die Oberfläche zu den Functions passt. Die Reihenfolge ist wichtig: erst Migration, dann
>    Functions, dann Publish – die neue Oberfläche ruft `abrechnung` und `buchhaltung` auf und liest die neuen Spalten.
> 5. Am Code nichts ändern. Keine Function überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit
>    Grund melden. Am Ende melden: Migration gelaufen (Journal-Eintrag), welche Functions deployt sind, ob der Cron
>    `buchhaltung-taeglich` angelegt ist, und dass Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen (ein neuer Eintrag `…_buchhaltung_umbau` nach `0055_fuehrung_beides`).
Später, wenn Marko sie hat, als Secrets eintragen (ohne Code-Änderung): `BILLING_BANK_HOLDER`, `BILLING_BANK_IBAN`,
`BILLING_BANK_BIC`, `BILLING_BANK_NAME`, `BILLING_NUMBER_INVOICE`, `BILLING_NUMBER_CANCELLATION`,
`BILLING_NUMBER_CREDIT_NOTE` (Vorlage z. B. `{YYYY}-{NNNN}` mit Präfix), je optional `…_START`, optional
`BILLING_BASE_RATE_PCT` (Basiszinssatz für Mahnungen).

---

## 47 — Kundenaufnahme in Etappen: Schritt für Schritt statt einer langen Seite (11.11.2026)

Commit 324c371. **Keine Migration, keine Edge Function, nur Publish.** Erst nach Nr. 46.
Die Aufnahme einer Position (Kunden-Dashboard und /start ohne Konto) zeigt dieselben Fragen jetzt Schritt für
Schritt in vier Etappen mit einem einzigen „Weiter“. Fragen, Regeln und gespeicherte Daten sind unverändert.

> 1. Aktuellen Stand von `main` übernehmen. Keine Migration ausführen, auch keine Datei, die noch nicht im Journal
>    steht. Keine neuen Tabellen, keine Daten-Einfügungen, kein Cron, keine neuen Secrets, keine Edge Function deployen.
> 2. Publish.
> 3. Am Code nichts ändern. Falls etwas nicht durchläuft, alle Befunde gesammelt mit Grund melden. Am Ende melden,
>    dass Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen, darf sich nicht ändern (letzter Eintrag
`0056_buchhaltung_umbau`).

---

## 48 — Mehrsprachigkeit: Plattform auf Deutsch, Englisch, Schwedisch, Norwegisch (13.11.2026)

Commit folgt. Erst nach Nr. 47. **1 Migration, 69 Edge Functions, Publish.**
Sprachmenü mit Fahnen (Deutsch, Deutsch (Österreich), Deutsch (Schweiz), English, Svenska, Norsk), Sprache am
Profil, Einladungen und Kundenlinks mit Sprache, öffentlicher Headhunter-Link mit Kennung. Headhunter-Bereich,
Kundenbereich, Seiten für Kandidaten, Mails und Benachrichtigungen kommen in der Sprache des Lesers.
Ohne die Migration bleibt alles Deutsch wie bisher (alle Functions sind darauf ausgelegt).

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese eine Migration über den Migrations-Flow ausführen: `supabase/migrations/20261112120000_mehrsprachigkeit.sql`.
>    Keine andere Datei, die noch nicht im Journal steht. Inhalt: Spalte `language` an `profiles`,
>    `recruiter_onboarding_cases` (dazu `source_key`), `intake_links`, `intake_drafts`; neue Tabelle
>    `recruiter_public_links` (erst GRANT, dann RLS; Zugriff nur über Functions); Funktion
>    `recruiter_public_link_open` (bewusst OHNE SECURITY DEFINER, mit `SET search_path = public`; EXECUTE nur für
>    service_role, für PUBLIC/anon/authenticated entzogen; Aufruf nur aus der Function recruiter-onboarding).
>    Die Migration so ausführen, wie sie in der Datei steht. Keine Daten-Einfügungen, kein BEGIN/COMMIT,
>    kein Cron, keine Fremdschlüssel auf `auth.users`.
> 3. Diese 69 Edge Functions deployen (keine neuen, nur geänderte; `verify_jwt` bleibt wie in `supabase/config.toml`):
>    abrechnung, buchhaltung, buchhaltung-taeglich, calendar-connect, calendar-oauth-callback, client-candidate-cv,
>    client-login, client-question, client-tasks, company-decision-notify, contract-admin, contract-followups,
>    contract-sign, contract-status, detect-candidate-conflicts, docusign-send, docusign-status, docusign-sync,
>    docusign-webhook, employment-contract, employment-docusign-webhook, escalation-engine, fraud-detection,
>    generate-interview-prep, generate-mandate-pdf, get-interview-by-token, intake-admin, intake-ai, intake-clarify,
>    intake-draft, intake-forward, intake-link-admin, intake-packages, intake-questions, intake-resume, intake-start,
>    intake-submit, intake-verify-email, interview-client-link, interview-reminders, interview-request, liga-weekly,
>    linkedin, linkedin-callback, offer, offer-answer, organization-invite, partner-check, placement,
>    process-candidate-import, process-interview-response, process-offer-response, process-rejection,
>    process-talent-hub-action, product-feedback, recruiter-docusign-webhook, recruiter-evidence-reminder,
>    recruiter-notify, recruiter-onboarding, recruiter-onboarding-admin, request-reference, schedule-interview,
>    send-email, send-interview-invitation, send-offer, submission-notify, termin-einladung, termin-seite,
>    verify-company.
> 4. Danach Publish. Reihenfolge: erst Migration, dann Functions, dann Publish.
> 5. Am Code nichts ändern. Keine Function überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit
>    Grund melden. Am Ende melden: Migration gelaufen (Journal-Eintrag), welche Functions deployt sind, Publish durch.

Danach: `drizzle/migrations/meta/_journal.json` prüfen (neuer Eintrag `…_mehrsprachigkeit` nach `0056_buchhaltung_umbau`).
Live wählbar sind nach dem Publish alle sechs Einträge: Deutsch (auch Österreich/Schweiz), Englisch, Schwedisch
und Norwegisch (`status: 'live'` in `src/i18n/languages.ts`, Entscheidung 13.11.2026: sofort live, Gegenlesen durch
Muttersprachler folgt).

---

## 49 — Kundenaufnahme: PDF wie Text lesen, Werte aus der Anzeige mit Zitat, Stellenkopf (13.11.2026)

Commits 294ad00 und 041bfc1. **Keine Migration, 3 Edge Functions, Publish.** Erst nach Nr. 48.
Eine hochgeladene PDF wird jetzt wörtlich in Text verwandelt und vom selben Leser gelesen wie eingefügter Text
(vorher ein alter Leser mit anderen Feldnamen: Arbeitsmodell immer „Hybrid“, Kultur erfunden). Werte aus der
Anzeige tragen ein blaues Etikett mit Zitat beim Drüberfahren; neuer Stellenkopf in der Aufnahme.

> 1. Aktuellen Stand von `main` übernehmen. Keine Migration ausführen, auch keine Datei, die noch nicht im Journal
>    steht. Keine neuen Tabellen, keine Daten-Einfügungen, kein Cron, keine neuen Secrets.
> 2. Genau diese 3 Edge Functions deployen (`verify_jwt` bleibt wie in `supabase/config.toml`): `parse-job-url`,
>    `parse-job-pdf`, `intake-ai`. `parse-job-pdf` ruft mit `format: 'aufnahme'` intern `parse-job-url` auf;
>    ohne `format` bleibt es wie bisher.
> 3. Danach Publish. Reihenfolge: erst Functions, dann Publish.
> 4. Am Code nichts ändern. Keine Function überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit
>    Grund melden. Am Ende melden: welche Functions deployt sind und dass Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen, darf sich nicht ändern (letzter Eintrag
`0057_mehrsprachigkeit`).

---

## 50 — Kunden-Stellenseite und Meine Stellen neu, „Änderung anfragen“ (15.11.2026)

Commit siehe `git log` („Kunden-Stellenseite und Meine Stellen neu …“). **1 Migration, keine Edge Function, Publish.**
Erst nach Nr. 49. Stellenseite mit „Für Sie“, Unterseiten (Kandidaten, Interviews, Markt & Headhunter, Vertrag & Kosten,
Team & Verlauf, Auswertung), Meine Stellen mit neuer Jobkarte und Auswertung. Nach dem Livegang bearbeitet der Kunde
die Stelle nicht mehr selbst, sondern fragt eine Änderung an; die Meldung geht an die Admins.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese eine Migration über den Migrations-Flow ausführen: `supabase/migrations/20261113120000_stellen_anfragen.sql`.
>    Keine andere Datei, die noch nicht im Journal steht. Inhalt: nur die Funktion `public.client_job_request(p_job_id uuid,
>    p_kind text, p_note text)` (SECURITY DEFINER mit `SET search_path = public`, prüft `can_access_job`, erlaubt nur
>    `p_kind = 'change'`, Text 5–2000 Zeichen, ruft `notify_admins`), dazu `REVOKE ALL … FROM PUBLIC, anon` und
>    `GRANT EXECUTE … TO authenticated`. Keine Tabelle, keine Daten-Einfügungen, kein BEGIN/COMMIT, kein Cron.
>    Die Migration so ausführen, wie sie in der Datei steht.
> 3. Keine Edge Function deployen (es wurde keine geändert).
> 4. Danach Publish. Reihenfolge: erst Migration, dann Publish.
> 5. Am Code nichts ändern. Falls etwas nicht durchläuft, alle Befunde gesammelt mit Grund melden. Am Ende melden:
>    Migration gelaufen (Journal-Eintrag) und Publish durch.

Danach: `drizzle/migrations/meta/_journal.json` prüfen (neuer Eintrag `…_stellen_anfragen` nach `0057_mehrsprachigkeit`).

---

## 51 — Headhunter: Glocke, Posteingang, Einstellungen, LinkedIn-Abgleich, Lebenslauf-Ablage, Vorstellen (16.11.2026)

Commit siehe `git log` („Headhunter-Paket …“). **1 Migration, 5 Edge Functions, Publish.** Erst nach Nr. 50.
Glocke führt direkt ins passende Fenster, Posteingang als Sprechblase oben, Einstellungen für Headhunter
(Konto und Sicherheit, Abwesenheit, Darstellung, Datenschutz, Anbindungen „Bald“), Anmelden mit Passwort,
„Mit LinkedIn verbinden“ in Profil › Über dich mit Abgleich (Foto; Werdegang, Sprachen, Schwerpunkte erst mit
Datenfreigabe), Lebenslauf-Ablage mit Hinweis an den Kandidaten, neuer Vorstellen-Weg, „Fehlendes eintragen“ im
Interview, offene Stellen im Kandidatenprofil. Alle neuen Texte in Deutsch, Englisch, Schwedisch, Norwegisch.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese eine Migration über den Migrations-Flow ausführen: `supabase/migrations/20261116120000_cv_field_origins.sql`.
>    Keine andere Datei, die noch nicht im Journal steht. Inhalt: nur eine neue Spalte
>    `public.candidates.cv_field_origins jsonb` (`ADD COLUMN IF NOT EXISTS`) mit Kommentar. Keine Tabelle, keine
>    Rechte- oder RLS-Änderung, keine Daten-Einfügungen, kein BEGIN/COMMIT, kein Cron. So ausführen, wie sie in der Datei steht.
> 3. Diese 5 Edge Functions deployen (alle geändert, Einstellungen unverändert, `verify_jwt` steht in `supabase/config.toml`):
>    `linkedin`, `linkedin-callback`, `termin-einladung`, `termin-seite`, `recruiter-notify`.
>    Neu sind nur die gemeinsamen Dateien `_shared/linkedin-profil.ts` und `_shared/lebenslauf-hinweis.ts`.
> 4. Danach Publish. Reihenfolge ist wichtig: erst Migration, dann Functions, dann Publish – die neue Oberfläche
>    schreibt beim Anlegen aus dem Lebenslauf `cv_field_origins` und ruft die neuen Aktionen der Functions auf.
> 5. Keine Secrets anlegen oder ändern. Insbesondere `LINKEDIN_DMA` NICHT setzen (das kommt erst, wenn LinkedIn die
>    Datenfreigabe für Matchunt freigeschaltet hat).
> 6. Am Code nichts ändern. Keine Function überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit Grund
>    melden. Am Ende melden: Migration gelaufen (Journal-Eintrag), welche Functions deployt sind, und dass Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen (neuer Eintrag `…_cv_field_origins` nach `0058_stellen_anfragen`).

---

## 52 — Echte Logos in „Mit Outlook verbinden“ und „Mit LinkedIn verbinden“ (16.11.2026)

Commit siehe `git log` („Logos von Outlook und LinkedIn …“). **Keine Migration, keine Edge Function, nur Publish.**
Erst nach Nr. 51. Terminseite: Outlook-Logo im Knopf. Profil › Über dich: LinkedIn-Logo im Knopf; solange die
LinkedIn-App fehlt, steht der Knopf ausgegraut mit „Bald“ da.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 53 — Glocke: Titel nicht mehr abgeschnitten (16.11.2026)

Commit siehe `git log` („Glocke: Titel brechen um …“). **Keine Migration, keine Edge Function, nur Publish.**
Erst nach Nr. 52. In der Glocke brechen Titel und Text auf bis zu zwei Zeilen um, statt am Rand abgeschnitten zu werden.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 54 — Kalender verbinden: App-Kacheln hinten, kleine Knöpfe vorne, Leiste auch beim Headhunter (16.11.2026)

Commit siehe `git log` („Kalender verbinden: App-Kacheln …“). **Keine Migration, keine Edge Function, nur Publish.**
Erst nach Nr. 53. Headhunter-Übersicht bekommt dieselbe Leiste „Bevor Kandidaten buchen: Kalender verbinden“ wie der
Kunde. Vorne (Leiste in Übersicht/Dashboard) kleine Knöpfe mit App-Symbol: Outlook-Kalender und Google Kalender · Bald.
Hinten (Profil › Terminseite, Einstellungen › Kalender) zwei App-Kacheln untereinander. Neue Bilddateien
`public/logos/outlook-kalender.svg` und `public/logos/google-kalender.svg`. Texte in Deutsch, Englisch, Schwedisch, Norwegisch.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 55 — Matchunt Liga unten in der Seitenleiste (16.11.2026)

Commit siehe `git log` („Liga unten in der Seitenleiste …“). **Keine Migration, keine Edge Function, nur Publish.**
Erst nach Nr. 54. Headhunter: Der Menüpunkt „Matchunt Liga“ entfällt; stattdessen steht unten in der Seitenleiste über
„Einstellungen“ ein klickbares Liga-Kärtchen (Platz, Punkte, Saison, Resttage). Die Liga-Karte in der Übersicht gibt es
nur noch am Handy. Texte in Deutsch, Englisch, Schwedisch, Norwegisch.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 56 — Nach der Unterschrift direkt ins Dashboard: Kunde und Headhunter (16.11.2026)

Commit siehe `git log` („Nach der Unterschrift direkt ins Dashboard …“). **1 Migration, 22 Edge Functions, Publish.**
Erst nach Nr. 55. Kunde: „Wer unterschreibt?“ steht in der Zusammenfassung, der Vertrag öffnet sich ohne Zwischenseite,
nach der Unterschrift ist der Kunde angemeldet im Dashboard (nur Start, Vertrag, Einstellungen offen, Rest „Verfügbar nach
der Gegenzeichnung“), dazu die Mail „Ihr Dashboard ist bereit“. Headhunter: unterschreibt im Fenster auf unserer Seite und
landet danach im Dashboard, nur zum Ansehen; Suchen, Kandidaten anlegen und Einreichen sind bis zur Gegenzeichnung gesperrt
(Seite und Datenbank). Alle neuen Texte und die neue Mail in Deutsch, Englisch, Schwedisch, Norwegisch.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese eine Migration über den Migrations-Flow ausführen: `supabase/migrations/20261116130000_wartezustand_headhunter.sql`.
>    Keine andere Datei, die noch nicht im Journal steht. Inhalt: zwei Funktionen und drei Trigger, keine Tabelle, keine
>    Spalte, keine Daten-Einfügungen, kein BEGIN/COMMIT, kein Cron.
>    - `public.recruiter_waits_for_countersign(uuid)`: `LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''`.
>      SECURITY DEFINER ist hier Absicht und steht so in der Datei (sie liest `user_roles` und
>      `recruiter_onboarding_cases` für den Trigger). Rechte: `REVOKE ALL … FROM PUBLIC` und `FROM anon`,
>      `GRANT EXECUTE … TO authenticated, service_role`.
>    - `public.block_recruiter_action_while_waiting()`: Trigger-Funktion, `SECURITY DEFINER SET search_path = ''`.
>    - Trigger `BEFORE INSERT` auf `public.candidates`, `public.submissions`, `public.recruiter_job_activations`
>      (je `DROP TRIGGER IF EXISTS` vorher).
>    So ausführen, wie sie in der Datei steht.
> 3. Diese 22 Edge Functions deployen (Code geändert oder gemeinsame Dateien geändert; Einstellungen unverändert,
>    `verify_jwt` steht in `supabase/config.toml`):
>    `client-login`, `intake-verify-email`, `intake-admin`, `contract-admin`, `docusign-status`, `docusign-sync`,
>    `docusign-webhook`, `recruiter-onboarding`, `recruiter-onboarding-admin`, `recruiter-docusign-webhook`,
>    `recruiter-evidence-reminder`, `partner-check`, `abrechnung`, `buchhaltung-taeglich`, `intake-clarify`,
>    `intake-draft`, `intake-forward`, `intake-link-admin`, `intake-packages`, `intake-resume`, `intake-start`,
>    `intake-submit`.
>    Neu sind nur gemeinsame Dateien: `_shared/client-account.ts`, `_shared/client-contract.ts`,
>    `_shared/client-dashboard-mail.ts`, `_shared/client-session-ticket.ts`, `_shared/client-start-session.ts`.
> 4. Danach Publish. Reihenfolge ist wichtig: erst Migration, dann Functions, dann Publish – die neue Oberfläche ruft
>    neue Aktionen von `client-login` und `recruiter-onboarding` auf.
> 5. Keine Secrets anlegen oder ändern.
> 6. Am Code nichts ändern. Keine Function überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit Grund
>    melden. Am Ende melden: Migration gelaufen (Journal-Eintrag), welche Functions deployt sind, und dass Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen (neuer Eintrag `…_wartezustand_headhunter` nach `0059_cv_field_origins`).

---

## 57 — Schrift Inter wird wirklich geladen (16.11.2026)

Commit siehe `git log` („Schrift Inter wirklich laden …“). **Keine Migration, keine Edge Function, nur Publish.**
Erst nach Nr. 56. Inter wird jetzt in `index.html` geladen; der bisherige `@import` in `src/index.css` stand hinter
`@tailwind` und fiel im Build weg, deshalb lief die Plattform mit der Ersatzschrift und Auswahlknöpfe wirkten unscharf.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 58 — Kunden-Rundgang neu: einmal durch die App, echte Seiten mit Beispieldaten (17.11.2026)

Commit siehe `git log` („Kunden-Rundgang neu …“). **Keine Migration, keine Edge Function, nur Publish.**
Erst nach Nr. 57. Der Rundgang für Kunden führt einmal durch die ganze App an der eigenen Stelle: Neue Stelle und
Art der Besetzung, Meine Stellen mit Beispielstellen, Beispielkandidat bis zur Einstellung (bzw. „Der Einsatz“ bei
Contracting), Team einladen, Glocke. Er zeigt die echten Seiten und Fenster mit Beispieldaten auf einer Bühne unter
`/dashboard/rundgang`; dort wird nichts gespeichert und nichts verschickt. Ein Zeiger zeigt die Klicks einmal vor, dann
klickt der Kunde selbst. Neue Bilddateien `public/tour/hh-julia.jpg`, `hh-tobias.jpg`, `hh-lukas.jpg` (fiktive
Beispiel-Headhunter). Merker im Konto (`user_metadata`), keine neue Tabelle. Texte in Deutsch, Englisch, Schwedisch,
Norwegisch.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 59 — Handy-Ansicht für Kunde und Headhunter, heller Modus, Feedback-Lasche am Handy (17.11.2026)

Commit siehe `git log` („Handy-Ansicht Kunde + Headhunter, heller Modus C“). **Keine Migration, keine Edge Function,
nur Publish.** Erst nach Nr. 58. Die App ist am Handy für Kunde und Headhunter bedienbar: feste Leiste unten mit den
wichtigsten Bereichen und „Menü“, Seitenköpfe, Listen, Bewerberprofil (Hauptknopf unten in einer Leiste), Fenster und
Formulare passen auf schmale Bildschirme, nichts ist abgeschnitten. Der helle Modus hat überall ruhige Flächen und
lesbare Kontraste. Die Feedback-Lasche am rechten Rand ist am Handy schmaler und sitzt neben den Karten. Am Desktop
bleibt alles, wie es ist. Keine neue Tabelle, keine neuen Secrets.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 60 — Neuer Look der Plattform (Apple-Stil): Grundlage für alle, Kunden-Seite ausgearbeitet (23.11.2026)

Commit siehe `git log` („Apple-Stil: Grundlage + Kunden-Seite“). **Keine Migration, keine Edge Function,
nur Publish.** Schließt Nr. 59 mit ein, falls dort noch nicht veröffentlicht wurde (ein Publish bringt den ganzen
Stand von `main` live). Die Plattform bekommt die Gestaltung der neuen Website: reines Schwarz bzw. Weiß, graue
Flächen mit feinem Rand, Schrift Inter Tight, Knöpfe als Pille und ein Blau nur für die eine Handlung. Diese
Grundlage gilt überall, auch auf der Headhunter-Seite und im Admin; dort sind die Seiten selbst noch nicht einzeln
überarbeitet. Glocke, Posteingang-Knopf, Konto-Menü und die Seite „Benachrichtigungen“ sind gemeinsame Bausteine und
sehen für alle Rollen neu aus.

Auf der Kunden-Seite einzeln überarbeitet: Dashboard, Aufgaben (mit Aufgaben-Fenster), Meine Stellen, die Stellenseite
mit allen Reitern samt neuer Auswertung je Stelle, Bewerber und Bewerberprofil, Interviews (Anfragen, Fenster, Absagen),
Angebot, Ablehnen, Stelle pausieren und schließen, Team, Analytics (neu aufgebaut, allgemeine Statistik über alle
Stellen), Einstellungen, die Stellenaufnahme in Schritten samt „Paket und Anfragen“, Kopfleiste, Suche,
Benachrichtigungen und Nachrichten. In den Kunden-Texten heißt es „Stelle“ statt „Position“ bzw. „Job“. Neue Texte
liegen in Deutsch, Englisch, Schwedisch und Norwegisch vor. Keine neue Tabelle, keine neuen Secrets.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 61 — Kunden-Rundgang ruhiger und flüssiger, drei kleine Seiten im neuen Look (23.11.2026)

Commit siehe `git log` („Apple-Stil: Rundgang und kleine Seiten“). **Keine Migration, keine Edge Function,
nur Publish.** Nach Nr. 60. Die Karte des Rundgangs ist ruhiger (keine Versalien, kein hellblauer Hinweis, ein blauer
Knopf, Schritt-Zahl), und die Übergänge hängen nicht mehr: Die Markierung folgt dem Ziel bei jedem Bild, Text, Licht
und Karte wechseln gemeinsam. Das gilt auch für den Headhunter-Rundgang, er nutzt denselben Baustein. Dazu im neuen
Look: Datenschutz-Seite (Einwilligungen, Datenexport, Konto löschen), der Fehlerfall bei „Vertrag unterschreiben“ und
„Einladung annehmen“. Die Zahlen an Glocke, Sprechblase und Menü sind einheitlich rot. Keine neue Tabelle, keine
neuen Secrets.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 62 — Interview-Reste, Vertragsbereich und Aufnahme über einen Link im neuen Look (23.11.2026)

Commit siehe `git log` („Apple-Stil: Interview-Reste, Vertrag, Link-Weg“). **Keine Migration, keine Edge Function,
nur Publish.** Nach Nr. 61. Im Fenster „Interview anfragen“: Dauer mit „länger“, ein Link „Kollegen dazuholen“, der
Hinweis danach als ein Satz. Feedback nach dem Interview: erst der Weg, dann der Eindruck, Knopf „Feedback senden“.
In „Als Nächstes“ heißt der Knopf bei „Kandidat prüfen“ jetzt „Prüfen“. Vertragsbereich (Fenster „Arbeitsvertrag
schicken“, Kasten nach dem Verschicken, Verlauf im Profil, „Unterschrift melden“): blauer Fortschritt, dunkler Ring für
die Wahl, Häkchen statt Ampel-Punkten, keine getönten Kästen; gilt auch auf der Headhunter-Seite, weil es dieselben
Bausteine sind. Aufnahme über einen Link (/start): Kopf, Kontakt, Bestätigen, Paket und Anfragen im neuen Look. Keine
neue Tabelle, keine neuen Secrets.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 63 — Headhunter-Seite im neuen Look, Talent Pool mit eigenen Pools, Pipeline neu (25.11.2026)

Commit siehe `git log` („Apple-Stil: Headhunter-Seite, Talent Pool, Pipeline“). **2 Migrationen, 3 Edge Functions,
Publish.** Nach Nr. 62. Headhunter-Seite einzeln überarbeitet: Übersicht, Aufgaben, Interviews, Offene Stellen,
Stellenseite, Auswertung (neu aufgebaut), Kandidatenprofil, Meine Kandidaten (Karten und Liste, Reiter nach Stand),
Pipeline (sechs Stufen wie auf der Aufgaben-Seite, je Karte „wer ist dran“ und Wartezeit), Fenster „Vorgang“ und
„Interview fertig“. Talent Pool: eigene Pools mit Namen, Knopf im Profilkopf, Fenster zum Hineinlegen, Reiter in
„Meine Kandidaten“, Aufgabe „Kontakt halten“ am fälligen Tag; der Menüpunkt „Talent Pool“ links entfällt. Ein
bestätigter Interview-Termin legt die Firma für den Headhunter jetzt immer offen. Neue Texte in Deutsch, Englisch,
Schwedisch und Norwegisch. Keine neuen Secrets.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese zwei Migrationen über den Migrations-Flow ausführen, in dieser Reihenfolge. Keine andere Datei, die
>    noch nicht im Journal steht.
>    a) `supabase/migrations/20261125100000_talent_pool_stufe1.sql`: nur Ergänzungen an der bestehenden Tabelle
>       `public.talent_pool`. Vier neue Spalten (`consent_at`, `consent_source`, `retention_until`,
>       `change_readiness`), vier CHECK-Bedingungen neu gesetzt (je `DROP CONSTRAINT IF EXISTS` vorher; die neuen
>       Listen enthalten alle bisherigen Werte), ein Index. Keine neue Tabelle, keine Daten-Einfügungen, kein
>       BEGIN/COMMIT, kein Cron, keine Funktion.
>    b) `supabase/migrations/20261125110000_talent_pools_eigene.sql`: neue Tabelle `public.talent_pools`
>       (`recruiter_id` als einfache `uuid`, kein Fremdschlüssel auf `auth.users`). Erst
>       `GRANT ALL … TO service_role` und `GRANT SELECT, INSERT, UPDATE, DELETE … TO authenticated`, danach
>       `ENABLE ROW LEVEL SECURITY` mit zwei Regeln (Headhunter nur eigene Zeilen, Admin lesend über
>       `public.has_role`). Dazu an `public.talent_pool`: neue Spalte `pool_id` (Fremdschlüssel auf
>       `public.talent_pools`, `ON DELETE CASCADE`), die alte Eindeutigkeit
>       `talent_pool_candidate_id_recruiter_id_key` entfällt (`DROP CONSTRAINT IF EXISTS`), dafür ein eindeutiger
>       Index je Kandidat, Headhunter und Pool. Keine Daten-Einfügungen, kein BEGIN/COMMIT, kein Cron, keine Funktion.
>    Beide so ausführen, wie sie in der Datei stehen.
> 3. Diese 3 Edge Functions deployen (nur die gemeinsame Datei `_shared/interview-service.ts` ist geändert;
>    Einstellungen unverändert, `verify_jwt` steht in `supabase/config.toml`):
>    `interview-request`, `process-interview-response`, `interview-client-link`.
> 4. Danach Publish. Reihenfolge ist wichtig: erst die Migrationen, dann die Functions, dann Publish – die neue
>    Oberfläche liest und schreibt `talent_pools` und die neuen Spalten von `talent_pool`.
> 5. Keine Secrets anlegen oder ändern.
> 6. Am Code nichts ändern. Nichts überspringen. Falls etwas nicht durchläuft, alle Befunde gesammelt mit Grund
>    melden. Am Ende melden: beide Migrationen gelaufen (Journal-Einträge), welche Functions deployt sind, und dass
>    Publish durch ist.

Danach: `drizzle/migrations/meta/_journal.json` prüfen (zwei neue Einträge `…_talent_pool_stufe1` und
`…_talent_pools_eigene` nach `0060_wartezustand_headhunter`).

---

## 64 — Headhunter: Verdienste, Profil und Fenster im neuen Look (25.11.2026)

Commit siehe `git log` („Apple-Stil: Verdienste, Profil, Fenster“). **Keine Migration, keine Edge Function,
nur Publish.** Nach Nr. 63. Verdienste: volle Breite, Kopf mit Summen, vier Kacheln, je Besetzung ein blauer Balken
mit dem Satz, worauf sie wartet; Gutschriften und Abrechnungsdaten angeglichen. Profil: volle Breite, großer Name,
die acht Reiter als Pillen (gleiche Reihenfolge, gleiche Adressen), Kästen ohne Symbol, „Bearbeiten“ als Link.
Einstellungen: Auswahl Hell/Dunkel und Schriftgröße als Pillen. Fenster hinter den Knöpfen (Bearbeiten, Lebenslauf
hochladen, Interview, Notiz, Aufgaben-Detail, Vorstellen, Honorar-Rechner, Terminseite u. a.): Ampelfarben durch
ruhige Töne ersetzt, Aufbau unverändert. Neue Texte in Deutsch, Englisch, Schwedisch und Norwegisch. Keine neue
Tabelle, keine neuen Secrets.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 65 — Google Kalender, Google Meet und Zoom für Kunden und Headhunter (26.11.2026)

Commit siehe `git log` („Google Kalender, Google Meet und Zoom verbinden“). Nach Nr. 64.
Kunden und Headhunter können statt Outlook ihren Google Kalender verbinden (freie Zeiten lesen, Termin mit
Google-Meet-Link eintragen) und zusätzlich ihr eigenes Zoom-Konto (Zoom-Link beim Buchen). Beim Interview
anfragen wählt der Kunde direkt Teams, Google Meet oder Zoom (nur, was verbunden ist; Teams immer).
Ohne die neuen Secrets bleiben Google und Zoom in der App als „Bald“ sichtbar, es ändert sich nichts.
Außerdem: Die Terminseite des Headhunters lässt sich auch ohne Kalender freischalten (nach einer Rückfrage,
Doppelbelegung möglich); der Headhunter bekommt dann jede Buchung mit Kalenderdatei per Mail.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Migration `supabase/migrations/20261126100000_google_zoom_verbinden.sql` ausführen. Sie erweitert nur
>    Prüfregeln und fügt Spalten hinzu (calendar_connections: Anbieter 'zoom' zulassen; interviews:
>    calendar_provider, zoom_meeting_id; recruiter_booking_pages: video_tool; recruiter_bookings: video_tool,
>    calendar_provider, zoom_meeting_id). Keine neue Tabelle, keine Daten.
>    Falls die Prüfregel `calendar_connections_provider_check` live anders heißt, bitte melden statt raten.
> 3. Diese Edge Functions deployen (in dieser Reihenfolge egal): calendar-connect, calendar-oauth-callback,
>    interview-request, get-interview-by-token, interview-client-link, process-interview-response,
>    interview-reminders, termin-seite, termin-einladung.
>    `calendar-oauth-callback` bleibt mit verify_jwt = false (Google und Zoom rufen ohne Anmeldung zurück).
> 4. Keine Secrets anlegen oder ändern. (Die neuen Secrets GOOGLE_CALENDAR_CLIENT_ID,
>    GOOGLE_CALENDAR_CLIENT_SECRET, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET trägt Marko selbst ein.)
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Migration gelaufen (Journal-Eintrag), welche Functions deployt, Publish durch.

---

## 66 — Kunden-Aufnahme im neuen Look mit „Kollegin einladen“; Headhunter-Onboarding und -Rundgang (27.11.2026)

Commit siehe `git log` („Apple-Stil: Kunden-Aufnahme M3, Kollegin einladen, Headhunter-Onboarding und -Rundgang“).
**Nach Nr. 65** (dessen Migration `20261126100000_google_zoom_verbinden` muss vorher laufen).
Wichtig: Zwischen dem Push dieses Stands und Schritt 4 unten darf kein Publish laufen (auch keiner aus einem
anderen Auftrag) – sonst ist die neue Aufnahme-Seite live, bevor die neue intake-draft deployt ist.
Die Aufnahme über den öffentlichen Link (/start) im neuen Look: Art der Besetzung, „Gibt es schon eine
Stellenanzeige?“ mit einem Feld zum Ablegen, Einfügen oder Verlinken, E-Mail-Bestätigung vor den Fragen,
vorausgeladene Antwortvorschläge, Kacheln und Zähler, Gehaltsfeld mit Beispiel. Neu: Eine Kollegin kann eingeladen
werden, die nur die Stelle beschreibt; beide arbeiten gleichzeitig, gespeichert wird je Antwort.
Headhunter: Onboarding im neuen Look, Regionen Schweden und Norwegen, Rundgang mit Bewegung.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Falls Nr. 65 noch nicht gelaufen ist: zuerst Nr. 65 vollständig ausführen.
> 3. Migration `supabase/migrations/20261126140000_aufnahme_mitarbeit.sql` ausführen. Sie fügt nur Spalten,
>    eine Prüfregel und zwei Indizes hinzu: `intake_draft_tokens` bekommt `rolle` (text, Standard 'voll', erlaubt
>    'voll' und 'beschreiben'), `bestaetigt_am`, `bestaetigt_email`, `zurueckgegeben_am`;
>    `intake_email_verifications` bekommt `token_id` (uuid, Verweis auf `intake_draft_tokens`, beim Löschen null).
>    Keine neue Tabelle, keine Daten, keine Rechte-Änderung.
> 4. ERST NACH der Migration diese Edge Functions deployen (sie lesen die neuen Spalten):
>    intake-draft, intake-verify-email, intake-forward, intake-submit, intake-packages, docusign-send,
>    recruiter-onboarding, recruiter-onboarding-admin, partner-check, linkedin.
>    Einstellungen (verify_jwt) unverändert lassen.
> 5. Keine Secrets anlegen oder ändern.
> 6. Publish (erst nach Schritt 3 und 4: die neue Seite speichert die Stelle je Antwort, das kann nur die neue
>    intake-draft).
> 7. Am Code nichts ändern. Am Ende melden: Migration gelaufen (Journal-Eintrag), welche Functions deployt,
>    Publish durch.

---

## 67 — Neue Website als Startseite: Startseite C aus dem Website-Labor (27.11.2026)

Commit siehe `git log` („Neue Startseite: Startseite C aus dem Website-Labor“). **Keine Migration, keine Edge
Function, nur Publish.** Nach Nr. 66. `/` zeigt jetzt die neue Website (zehn Sektionen, Rahmen mit Sprachwahl und
Fuß), `/w/<sprache>` dieselbe Seite in einer bestimmten Sprache. Die eingetippte Stelle im Suchfeld geht als
`?stelle=` an die Aufnahme und steht dort als Stellentitel. Schriften liegen selbst ausgeliefert unter
`public/fonts/startseite` (kein Google-Abruf), Bilder unter `public/headhunter` und `public/logos`.
Die alte Startseite (`src/pages/Index.tsx`) ist nicht mehr verlinkt.

**Nachtrag 27.11. abends (gleicher Auftrag, deckt den späteren Push mit ab):** feste Kopfzeile mit „Anmelden ▾“
und Handy-Menü, Abschluss-Aufruf und Fuß mit Spalten; Impressum, Datenschutz und AGB im neuen Rahmen (Text
unverändert); `/headhunter` und `/karriere` neu, alte Seiten (/about, /contact, /blog …) leiten um; Startseite in
Englisch, Schwedisch und Norwegisch übersetzt; Headhunter-Anmeldung in neuer Reihenfolge (Art → E-Mail → Was du
besetzt → Firma); die Website läuft als eigenes, leichtes Bündel (`src/WebsiteApp.tsx`); `robots.txt` und
`sitemap.xml`. Weiterhin keine Migration und keine Edge Function.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

**Erledigt 27.11.2026:** live `d58f2f3`.

---

## 68 — Website: Sprachauswahl am Handy, Abschluss-Aufruf der Startseite entfernt (27.11.2026)

**Keine Migration, keine Edge Function, nur Publish.** Nach Nr. 67. Am Handy fuhr die Sprachauswahl in der
Kopfzeile nicht von unten hoch, sondern hing oben aus dem Bild (die Unschärfe der Kopfzeile liegt jetzt auf einer
eigenen Ebene). Der blaue Abschluss-Aufruf „Ihre Stelle, unsere Headhunter.“ vor dem Fuß der Startseite ist entfernt.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen, keine Edge Function deployen, keine Secrets ändern.
> 3. Publish.
> 4. Am Code nichts ändern. Am Ende melden, dass Publish durch ist.

---

## 69 — Demo-Termine: Buchung im Kalender des Gründers, Admin › Demo-Termine; Cookie-Einstellungen im Fuß (30.11.2026)

Commit siehe `git log` („Demo-Termine und Cookie-Einstellungen“). Nach Nr. 68.
Neu im Admin: **Demo-Termine** (Kalender verbinden, nächste Demos, buchbare Zeiten). Firmen buchen später auf der
Website eine Demo; die Function `demo-termin` zeigt nur Zeiten, die im verbundenen Kalender des Gastgebers frei
sind, und legt den Termin mit Teams-Link in seinem Kalender an (die Firma steht als Teilnehmerin darin und bekommt
die Einladung). Die Sektion auf der Website kommt erst mit der nächsten Übernahme der Startseite aus dem Labor.
Außerdem: „Cookie-Einstellungen“ im Fuß der Website öffnet die Einstellungen wieder, auch nach einer Zustimmung.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Migration `supabase/migrations/20261130200000_demo_termine.sql` ausführen. Zwei neue Tabellen
>    `demo_settings` (eine Zeile, legt der Admin beim ersten Speichern an) und `demo_bookings`, RLS nur für Admins
>    (`has_role(auth.uid(), 'admin')`), Rechte für service_role und authenticated ausdrücklich vergeben.
>    Keine Fremdschlüssel auf auth.users, keine Daten-Einfügungen.
> 3. Edge Function `demo-termin` deployen, mit verify_jwt = false (steht in `supabase/config.toml`; die Website
>    ruft sie ohne Anmeldung auf). Sie nutzt die vorhandenen Microsoft-Secrets, keine neuen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Migration gelaufen (Journal-Eintrag), Function deployt, Publish durch.

---

## 70 — Neue Startseite live (Plattform-Galerie, Demo buchen, blauer Fuß) und Bestätigungsmails der Demo (30.11.2026)

Commit siehe `git log` („Startseite: Galerie, Demo buchen, blauer Fuß; Demo-Mails“). Nach Nr. 69.
Die Startseite zeigt jetzt den Stand aus dem Website-Labor: Plattform als mitgleitende Galerie, darunter „Demo buchen“
mit echtem Kalender (freie Zeiten aus dem Kalender des Gastgebers, Function `demo-termin` aus Nr. 69), blauer Fuß,
neue Firmenzeile. Notizen und Aufgaben sind von der Startseite entfernt.
Die Function `demo-termin` schickt jetzt eine Bestätigung mit Kalenderdatei an die Firma und eine Benachrichtigung an
den Gastgeber; der Termin im Kalender des Gastgebers hat keine Teilnehmer mehr (sonst doppelte Einladung).
Nachgereicht im selben Auftrag (Commit „Startseite übersetzt, frischer Aufnahme-Link“): die neuen Sätze der Startseite
auf Englisch, Schwedisch und Norwegisch; jeder Besucher eines Aufnahme-Links beginnt eine frische Anfrage (der Entwurf
gilt nur noch im selben Tab, Weitermachen über „Später fortsetzen“).

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Edge Function `demo-termin` neu deployen (verify_jwt = false wie bisher, steht in `supabase/config.toml`).
>    Sie nutzt die vorhandenen Secrets (Microsoft, Mailversand). Optionales Secret `DEMO_REPLY_TO` nicht anlegen
>    (Standard: kontakt@matchunt.ai).
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Function deployt, Publish durch.

---

## 71 — Demo-Bestätigung: Kalenderdatei als Anhang statt Besprechungsanfrage (30.11.2026)

Commit siehe `git log` („Demo-Bestätigung: Kalenderdatei als Anhang“). Nach Nr. 70.
Outlook konnte die Bestätigungsmail der Demo nicht anzeigen, weil sie als Besprechungsanfrage mit dem Gastgeber
termine@matchunt.ai kam (matchunt.ai liegt jetzt im Microsoft-Konto von Bluewater & Bridge). Die Kalenderdatei hängt
jetzt als gewöhnliche Datei an; die Erinnerung lautet „Matchunt-Demo in 15 Minuten“ statt „Interview …“.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Edge Function `demo-termin` neu deployen (verify_jwt = false wie bisher).
> 4. Keine Secrets anlegen oder ändern. Kein Publish nötig (nur die Function ändert sich).
> 5. Am Code nichts ändern. Am Ende melden: Function deployt.

---

## 72 — Demo-Termine: Liste zum Anklicken, Absagen im Admin, Absage-Mail, kurzer Teams-Link (01.12.2026)

Commit siehe `git log` („Demo-Termine: Liste zum Anklicken, Absagen, Absage-Mail, kurzer Teams-Link“). Nach Nr. 71.
Admin › Demo-Termine zeigt die Demos als ruhige Liste; ein Klick öffnet rechts alle Angaben. Dort steht „Demo absagen“: Der Termin verschwindet aus dem Kalender des Gastgebers, die Firma bekommt
auf Wunsch eine Absage-Mail mit Knopf „Neuen Termin wählen“ (matchunt.ai/w/de#demo). Löscht der Gastgeber eine Demo
direkt in Outlook, ist die Zeit auf der Website wieder frei und die Demo verschwindet aus dem Admin. In der
Bestätigung steht unter „Teams beitreten“ nur noch „Button funktioniert nicht? Link im Browser öffnen“.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Edge Function `demo-termin` neu deployen (verify_jwt = false wie bisher; die Admin-Aktionen prüfen die Anmeldung selbst).
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish (Admin-Seite und Sprungmarke #demo auf der Startseite).
> 6. Am Code nichts ändern. Am Ende melden: Function deployt, Publish durch.

---

## 74 — Website: Matchunt-Symbole statt Lovable-Herz, alte Seiten weiterleiten, Google-Bestätigung (01.12.2026)

Commit siehe `git log` („Website: Matchunt-Symbole statt Lovable-Herz, alte Seiten sauber weiterleiten“). Nach Nr. 73.
Google zeigte bei matchunt.ai das Herz-Symbol von Lovable und alte Texte („KI-gestütztes Recruiting“) von /press und
/about. Neu: Matchunt-Zeichen als favicon.ico, favicon.svg und apple-touch-icon; alte Adressen leiten richtig auf die
Startseite um; unbekannte Adressen sagen Google „nicht aufnehmen“; Bestätigungsdatei für die Google Search Console.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish. Danach müssen diese Adressen erreichbar sein: https://matchunt.ai/googlec0b5920e7f7a7c13.html,
>    https://matchunt.ai/apple-touch-icon.png, https://matchunt.ai/favicon.ico (Matchunt-Zeichen, nicht mehr das Herz).
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 76 — Website: Symbole vervollständigt (PNG, Manifest, iPhone-Name), Seitenkopf ohne Fremdnamen (01.12.2026)

Commits siehe `git log` („Website: Symbole vervollständigt …“, „Website: Hinweis auf alte Symbole im Seitenkopf ohne
Fremdnamen“). Nach Nr. 75. Ein Symbol-Prüfer meldete fehlendes PNG-Symbol und fehlendes Web-App-Manifest; dazu der
Name unter dem Symbol auf dem iPhone-Home-Bildschirm. Alles nur Dateien in `public/` und Angaben in `index.html`.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish. Danach müssen erreichbar sein: https://matchunt.ai/site.webmanifest, https://matchunt.ai/favicon-96x96.png,
>    https://matchunt.ai/icon-192.png, https://matchunt.ai/icon-512.png.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## Wichtig: wie Migrationen bei diesem Projekt überhaupt laufen

Lovable führt Migrationen **nicht per Dateiscan** aus, sondern nur die, die explizit über
den Migrations-Flow angestoßen werden. Dateien, die direkt per Git in
`supabase/migrations/` landen, werden **nie automatisch angewandt**.

Das erklärt den gesamten Rückstand: `intake_hybrid_foundation` (19.06.),
`job_review_feedback` (10.07.) und `job_close_reason` (16.07.) lagen wochenlang im Repo,
während spätere, über Lovable angestoßene Migrationen längst liefen — daher der Eindruck,
Migrationen würden „selektiv und außer der Reihe" angewandt.

**Konsequenz für jede neue Migration:** erst pushen, dann hier einen Prompt dafür anlegen
und ihn in Lovable ausführen. Ohne den zweiten Schritt passiert nichts.

## 73 — Nutzung & Verhalten: Admin-Auswertung, Herkunft der Anfragen, Einwilligung und PostHog für Website und Aufnahme (01.12.2026)

Commit siehe `git log` („Nutzung & Verhalten …“, „Heatmap vorgezogen …“, „PostHog EU eingerichtet …“). Nach Nr. 72.
Neu im Admin: „Nutzung & Verhalten“ (Übersicht, Weg, Kunden, Headhunter, Seiten mit Heatmap, Personen,
Aufzeichnungen) aus Server-Daten; „Website & Besucher“ mit Herkunft der Anfragen und Auswertung der Einwilligungen.
Aufnahme: freiwillige Frage „Wie sind Sie auf uns gekommen?“. Website: neue Einwilligung (erste Frage + Einstellungen),
gilt auch für die Aufnahme; erst danach lädt PostHog (EU, Frankfurt), alles geschwärzt. Datenschutzerklärung 9, 9a, 9b.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Diese Migrationen in genau dieser Reihenfolge ausführen und keine anderen:
>    `20261124120000_herkunft_anfragen.sql`, `20261130180000_nutzung_etappe1.sql`, `20261201090000_nutzung_einwilligung.sql`.
>    Die zweite legt einen täglichen Lauf `nutzung-aktive-tage` an (einmal pro Nacht, 01:15 UTC).
> 3. Edge Functions deployen: `intake-draft`, `intake-start`, `intake-resume`, `intake-verify-email`, `intake-submit`
>    (geändert: `_shared/intake-core.ts`), neu: `nutzung-posthog` (verify_jwt = true, prüft die Admin-Rolle selbst).
> 4. Secret `POSTHOG_PERSONAL_API_KEY` anlegen. Den Wert gibt Marko selbst ein. Keine anderen Secrets ändern.
> 5. Abhängigkeiten aus `package.json` installieren (neu: `posthog-js`, `fflate`), dann Publish.
> 6. Am Code nichts ändern. Am Ende melden: Migrationen angewendet (Journal-Nummern), Functions deployt, Secret gesetzt, Publish durch.

---

## 75 — Nutzung & Verhalten: Korrektur Reiter „Headhunter“ (Akademie optional), Aufzeichnungen nur von matchunt.ai (01.12.2026)

Commit siehe `git log` („Nutzung & Verhalten: Akademie-Tabelle optional …“). Nach Nr. 74.
Live brach Admin › Nutzung & Verhalten › Headhunter (und die Zeitleiste eines Headhunters) ab, weil die
Akademie-Tabellen live noch nicht angelegt sind. Die Kurse kommen jetzt über eine Hilfsfunktion, die nur liest,
wenn es die Tabelle gibt. Die Liste der Aufzeichnungen zeigt nur noch Aufnahmen von matchunt.ai.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese Migration ausführen: `20261201130000_nutzung_akademie_optional.sql`.
> 3. Edge Function `nutzung-posthog` neu deployen (verify_jwt = true wie bisher).
> 4. Keine Secrets anlegen oder ändern. Publish ist nicht nötig (nur Datenbank und Function).
> 5. Am Code nichts ändern. Am Ende melden: Migration angewendet (Journal-Nummer), Function deployt.

---

## 77 — Nutzung & Verhalten: Abbruch je Aufnahme-Seite richtig zählen (01.12.2026)

Commit siehe `git log` („Nutzung & Verhalten: Abbruch je Seite …“). Nach Nr. 76 (Website-Symbole).
Admin › Nutzung & Verhalten › Seiten zeigte bei der Aufnahme „200 % Abbruch“: Die Abbrüche kamen aus allen
Sitzungen (auch lokale Tests), geteilt wurde durch Besucher. Jetzt werden Abbrüche und Sitzungen gleich gezählt,
nur auf matchunt.ai; der Anteil bleibt zwischen 0 und 100 %.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Edge Function `nutzung-posthog` neu deployen (verify_jwt = true wie bisher).
> 3. Keine Migration, keine Secrets.
> 4. Publish (die Admin-Seite hat sich geändert).
> 5. Am Code nichts ändern. Am Ende melden: Function deployt, Publish erledigt.

---

## 78 — Nutzung & Verhalten A–Z: Abbrecher, Besucher, Steuern, Einwilligung 2, Chat, Suche, Werbung, Technik, Tests, Faden, Plattform (01.12.2026)

Commits siehe `git log` (ae38196 … ecf13df). Nach Nr. 77.
Baut alles aus Konzept Abschnitt 19 (NUTZUNG_VERHALTEN_KONZEPT.md). Zusätzliche Werkzeuge sind aus, bis sie unter
Admin › Nutzung & Verhalten › Steuern eingeschaltet werden.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese Migrationen in dieser Reihenfolge ausführen:
>    `20261201160000_abbrecher_zurueckholen.sql`, `20261201170000_nutzung_steuern.sql`,
>    `20261201180000_einwilligung_marketing_chat.sql`, `20261201190000_kampagnen_kosten.sql`,
>    `20261201200000_technik_tests.sql`, `20261201210000_faden_bis_besetzung.sql`,
>    `20261201220000_plattform_einwilligung_mails.sql`.
> 3. Neue Edge Functions deployen: `abbrecher-melden` (verify_jwt = false), `abbrecher-mail` (verify_jwt = true),
>    `nutzung-bericht` (verify_jwt = false), `website-chat` (verify_jwt = false).
> 4. Geänderte Edge Functions neu deployen: `nutzung-posthog`, `intake-draft`, `match-v41`, `extract-candidate-cv`,
>    `extract-candidate-dossier`, `interview-understand`, `termin-seite` (gemeinsame Dateien `_shared/ai.ts`,
>    `_shared/posthog.ts`, `_shared/teams.ts`).
> 5. Secrets: keine Pflicht. Optional später `TEAMS_WEBHOOK_URL` (Teams-Kanal-Webhook für Abbrecher, Chat, Alarme) –
>    nur anlegen, wenn Marko den Wert gibt. Nicht erfinden.
> 6. Publish.
> 7. Am Code nichts ändern. Am Ende melden: Migrationen angewendet (Journal-Nummern), Functions deployt, Publish erledigt.

---

## 79 — Seitenleiste im Admin scrollbar (02.12.2026)

Commits siehe `git log` („Seitenleiste scrollt für sich …“, „Seitenleiste: Scrollen nur im Admin“). Nach Nr. 78.
Nur im Admin; Kunden und Headhunter bleiben wie bisher. Die Seitenleiste war fest angeheftet und
konnte nicht scrollen; im Admin waren auf kleineren Bildschirmen alle Einträge ab „Analytics“ (u. a. „Nutzung &
Verhalten“, „Website & Besucher“, „Einstellungen“) nicht erreichbar. Eine Zeile in `src/components/layout/DashboardLayout.tsx`.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 80 — Website: Markensatz ohne Hintergrund, Vorschaubild und Text bei Google (02.12.2026)

Commit siehe `git log` („Website: Markensatz ohne Hintergrund und neuer Text bei Google“). Nach Nr. 79.
Nur Dateien in `public/`, `index.html` und eine Textzeile je Sprache in `src/pages/Startseite.tsx`:
Browser-Symbol nur das Zeichen (schwarz, im dunklen Modus weiß), iPhone und Android weiße Fläche,
neues Vorschaubild `og-matchunt-2026-12.png` für WhatsApp und LinkedIn, Titel
„Matchunt – die Plattform für erfolgsbasiertes Headhunting“ und neue Beschreibung für Google.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 81 — Website: neue Seite „Für Headhunter“ (Seite D aus dem Website-Labor) (03.12.2026)

Commit siehe `git log` („Website: Headhunter-Seite D ersetzt die bisherige Seite“). Nach Nr. 80.
Die Seite `/headhunter` zeigt jetzt die 14 Sektionen von „Für Headhunter D“ aus dem Website-Labor
(`src/startseite/neu/hd*`, `src/pages/Headhunter.tsx`); die elf bisherigen Sektionen sind entfernt.
Der Einstieg zeichnet in 3D und braucht dafür die Bibliothek `three` – sie steht neu in `package.json`
(`three` und `@types/three`, je `^0.180.0`). Keine Datenbank, keine Functions, keine Secrets.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Abhängigkeiten installieren: neu sind `three` und `@types/three` (stehen schon in `package.json`).
>    Die Lock-Datei darfst du dafür aktualisieren.
> 3. Keine Migration ausführen.
> 4. Keine Edge Function deployen.
> 5. Keine Secrets anlegen oder ändern.
> 6. Publish.
> 7. Am Code sonst nichts ändern. Am Ende melden: Publish durch, und ob `three` installiert wurde.

---

## 83 — Website: Headhunter-Seite mit Menü, in vier Sprachen, neuer erster Satz (03.12.2026)

Commit siehe `git log` („Website: Headhunter-Seite mit Menü und Übersetzung“). Nach Nr. 81 (Lovable hat ihn im
Commit als „Nr. 82“ benannt; die Nummer 82 bleibt deshalb frei).
Die Seite `/headhunter` bekommt oben den Kopf der Website mit Menü, Anmelde-Auswahl und Sprachwahl. Alle
14 Sektionen sind in Englisch, Schwedisch und Norwegisch übersetzt (`src/startseite/website/uebersetzung/hd-*.ts`).
Erster Satz neu: „Führende Unternehmen suchen bei Matchunt ihre Fach- und Führungskräfte.“ Die Tinte in den
Überschriften des Einstiegs läuft von selbst. Nur Dateien unter `src/startseite/` und `src/pages/Headhunter.tsx`.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 84 — Website: doppeltes Logo unter der Kopfzeile der Headhunter-Seite entfernt (03.12.2026)

Commit siehe `git log` („Website: doppeltes Logo auf der Headhunter-Seite entfernt“). Nach Nr. 83.
Eine Zeile in `src/startseite/neu/hd16-einstieg/Einstieg.tsx`: Die unsichtbare Logo-Vorlage für die 3D-Box war
auf `/headhunter` unter der Kopfzeile zu sehen (am Handy deutlich).

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 85 — Website: Headhunter-Seite in neuer Gliederung (Seite F) (03.12.2026)

Commit siehe `git log` („Website: Headhunter-Seite F“). Nach Nr. 84. Nur Frontend unter `src/startseite/` und
`src/pages/Headhunter.tsx`: zwölf statt vierzehn Sektionen, Honorar mit Regler, Bereiche mit Zeichen und Tinte,
„Dein Kandidat bleibt deiner“, Anbindungen kompakt. Keine neuen Pakete.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 86 — Testkonten Luca (Headhunter Greeners) und Kanna Medics (Kunde) restlos löschen (03.12.2026)

Commit siehe `git log` („Testkonten Greeners und Kanna Medics löschen …“). Nach Nr. 85.
Luca soll sich als Headhunter und als Kunde neu registrieren und den Ablauf von vorn testen. Einmalige
Bereinigung per Migration: beide Anmeldekonten, die Firma Kanna Medics GmbH und alles, was daran hängt
(Kandidaten, Einreichungen, Stellen, Aufnahme, Rahmenvertrag, Einzelauftrag, Besetzung, Rechnungsentwurf,
Protokolle). Die 63 Feedback-Tickets bleiben und werden nur vom Konto gelöst. Das Skript bricht ohne Änderung ab,
wenn es fremde Firmen, Stellen, Kandidaten, Einreichungen oder Rollen treffen würde, eine nicht-Entwurfs-Rechnung
löschen würde oder ein verwaister Verweis übrig bliebe; ohne Wirkung, wenn die Konten schon weg sind.
Lokal an zwei Testkonten geprüft (zurückgerollt). Bewusst mit Daten-Löschung in der Migration.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese Migration ausführen: `20261203160000_testkonten_greeners_kanna_loeschen.sql`.
>    Sie löscht absichtlich Daten (zwei Testkonten samt Anhang) und läuft als ein Block: alles oder nichts.
>    Nicht umschreiben, nicht aufteilen. Bricht sie mit „Bereinigung abgebrochen: …“ ab, nichts anpassen,
>    sondern den Wortlaut der Meldung zurückmelden.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Kein Publish nötig (kein Frontend geändert).
> 6. Am Code nichts ändern. Am Ende melden: Migration angewendet (Journal-Nummer) und die NOTICE-Zeilen
>    („Bereinigung Testkonten: … Zeilen werden gelöscht …“, „… fertig …“), falls sichtbar.

---

## 91 — Kalender: IT-Erklärung auch nach „Zurück zur App“; App startet überall hell (03.12.2026)

Commit siehe `git log` („Kalender: IT-Erklärung auch nach ‚Zurück zur App‘ …“). Nach Nr. 90.
Luca (kein Admin) kam von Microsofts Seite „Administratorgenehmigung erforderlich“ zurück und sah die neue
Erklärung nicht: Microsoft meldet dann AADSTS65004 („User declined“), der Rücksprung erkannte nur 65001/90094.
Jetzt führt auch 65004 zur IT-Erklärung (mit vorsichtigem Text). Wer ganz ohne Rücksprung wiederkommt
(Zurück-Taste, neuer Tab), bekommt sie binnen 30 Minuten ebenfalls. Edge Function `calendar-oauth-callback`
(über `_shared/calendar-connect-service.ts`) und Frontend.
Dazu Commit „App startet überall hell, dunkel nur nach eigener Wahl“: Auch die Kandidatenseite
(`/interview/respond/…`) und alle übrigen Seiten starten hell; dunkel nur, wer es selbst gewählt hat.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Genau diese Edge Function deployen: `calendar-oauth-callback`.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Deploy und Publish durch.

---

## 92 — Rechnungsdaten im Admin; Liga sofort; Original-Lebenslauf; Besetzung in „Dein Geld“ (04.12.2026)

Fünf Commits siehe `git log` (nach Nr. 91): „Kunde: Original-Lebenslauf …“, „Headhunter: Besetzung sofort in Dein Geld …“,
„Liga: Punkte sofort …“, „Rechnungsdaten im Admin …“.
* Rechnungen: Bankverbindung und Nummernkreise trägt der Admin jetzt direkt im Fenster „Rechnung prüfen“ ein
  (Tabelle `billing_settings`, nur Admins). Die Secrets `BILLING_*` bleiben Rückfall. Muster ohne Jahr zählen
  fortlaufend (Zähler-Jahr 0). Ein Nummernkreis mit vergebenen Nummern ist gesperrt.
* Liga: `liga_refresh()` rechnet die laufende Saison beim Öffnen neu (höchstens einmal pro Minute), statt nur nachts.
* Kunde: Original-Lebenslauf über die schon deployte Function `client-candidate-cv`; „Kandidatenprofil (PDF)“.
* Headhunter: „Dein Geld“ zeigt Geld aus Besetzungen sofort; Prozess-Karten kennen „placed“.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese 2 Migrationen in dieser Reihenfolge ausführen, keine andere:
>    1. `supabase/migrations/20261204100000_liga_sofort.sql` (Spalte `computed_at` an `liga_seasons`, Funktion
>       `liga_refresh`)
>    2. `supabase/migrations/20261204110000_rechnungsdaten_admin.sql` (Tabelle `billing_settings` mit RLS, Funktionen
>       `iban_valid`, `billing_number_template_valid`, `admin_billing_settings_save`, `admin_billing_numbers_in_use`;
>       Prüfregel für `document_counters.year` erlaubt zusätzlich 0)
>    Keine Daten-Einfügungen, kein Cron, keine neuen Secrets. Beide mehrfach ausführbar.
> 3. Genau diese 10 Edge Functions deployen (laden jetzt die Rechnungsdaten, Modul `_shared/billing-config.ts`
>    geändert): `abrechnung`, `buchhaltung`, `buchhaltung-taeglich`, `client-tasks`, `contract-followups`,
>    `contract-sign`, `contract-status`, `employment-contract`, `employment-docusign-webhook`, `placement`.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Falls etwas nicht durchläuft, alle Befunde gesammelt mit Grund melden. Am Ende melden:
>    beide Migrationen im Journal (Nummern), welche Functions deployt sind, Publish durch.

---

## 93 — Aufgaben-Mail für Kunde, Headhunter und Admin; recruiter_tasks.source (04.12.2026)

Commit siehe `git log` („Aufgaben-Mail …“). Nach Nr. 92 (beide aus demselben Stand von `main`).
Wer eine neue Aufgabe bekommt, bekommt eine Mail: alle 15 Minuten ein Lauf (Edge Function `aufgaben-mail`,
pg_cron), mehrere neue Aufgaben in einer Mail, jede höchstens einmal, Standard an, abstellbar in den
Einstellungen. Kunde: wie seine Seite „Aufgaben“. Headhunter: was nicht schon eine eigene Mail auslöst
(Nachgespräch fällig, Kunde reagiert nicht, Angebotsfrist vorbei, Zusage unbestätigt, Stelle besetzt …).
Admin: alles Ungelesene in der Glocke. Beim Start wird schon Offenes nicht nachgeschickt.
Dazu Spalte `recruiter_tasks.source`: Sie fehlte live, dadurch schlugen „Hat X angefangen?“, die Halbzeit-
Aufgabe und „Nachfassen“ (Bitte des Kunden an den Headhunter) fehl.

> 1. Aktuellen Stand von `main` übernehmen (Nr. 92 vorher oder im selben Zug).
> 2. Genau diese Migration ausführen: `supabase/migrations/20261204120000_aufgaben_mail.sql`
>    (Spalte `source` an `recruiter_tasks` mit Rückfüllung, Tabellen `task_mail_log`, `task_mail_users`,
>    `task_mail_settings` mit RLS, pg_cron-Job `aufgaben-mail` alle 15 Minuten mit Schlüssel über
>    `private.cron_token_for('aufgaben-mail')`). Mehrfach ausführbar.
> 3. Diese Edge Function neu deployen: `aufgaben-mail` (`verify_jwt = false` laut `supabase/config.toml`; sie
>    prüft selbst den Cron-Schlüssel bzw. die Admin-Anmeldung). Außerdem `client-tasks` (Modul geändert).
> 4. Keine Secrets anlegen oder ändern (nutzt das vorhandene `RESEND_API_KEY`).
> 5. Publish (Schalter „Neue Aufgaben per Mail“ in den Einstellungen von Kunde, Headhunter und Admin).
> 6. Am Code nichts ändern. Am Ende melden: Migration im Journal (Nummer), Cron-Job `aufgaben-mail` angelegt,
>    Functions deployt, Publish durch.

---

## 94 — Korrektur Rechnungsdaten: im vorhandenen Speicher billing_settings unter 'rechnungsdaten' (04.12.2026)

Commit siehe `git log` („Rechnungsdaten: im vorhandenen Speicher …“). Nach Nr. 92/93.
„Nummernkreis speichern“ scheiterte live mit `column "id" of relation "billing_settings" does not exist`:
Die Tabelle `billing_settings` gab es schon als Schlüssel-Wert-Speicher (Buchhaltungs-Umbau, Schlüssel
`conditions_v2`), Migration 20261204110000 hat sie deshalb nicht angelegt. Jetzt liegen Bankverbindung und
Nummernkreise dort unter dem Schlüssel `rechnungsdaten`; `conditions_v2` bleibt unberührt.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese Migration ausführen: `supabase/migrations/20261204130000_rechnungsdaten_schluessel.sql`
>    (Funktion `admin_billing_settings_save` neu mit Rückgabe jsonb, doppelte Lese-Regel entfernt; mehrfach ausführbar).
>    Keine Daten-Einfügungen außer der eigenen Zeile `rechnungsdaten` beim ersten Speichern.
> 3. Genau diese 10 Edge Functions erneut deployen (Modul `_shared/billing-config.ts` liest jetzt den Schlüssel):
>    `abrechnung`, `buchhaltung`, `buchhaltung-taeglich`, `client-tasks`, `contract-followups`, `contract-sign`,
>    `contract-status`, `employment-contract`, `employment-docusign-webhook`, `placement`.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Migration im Journal (Nummer), Functions deployt, Publish durch.

---

## 95 — Stelle nach der Besetzung: Kunde wählt „besetzt“ oder „weiter suchen“ (04.12.2026)

Commit siehe `git log` („Stelle nach der Besetzung …“). Nach Nr. 94.
Bisher fragte nur ein kleines, schon angehaktes Kästchen beim Vertrag; meldete der Headhunter die Unterschrift,
fragte niemand, und die Stelle blieb still offen. Jetzt: Pflicht-Wahl ohne Vorauswahl im Vertragsfenster
(gespeichert in `employment_contracts.job_decision`). Ohne Wahl bekommt der Kunde nach der Besetzung die Aufgabe
„Ist die Stelle damit besetzt?“ (auch per Aufgaben-Mail). „Besetzt“ schließt wie „Stelle schließen“
(besetzt über Matchunt; der Trigger auf `jobs` beendet die Suchen und informiert die Headhunter).
In der Aufgaben-Mail an Headhunter wird „Stelle besetzt“/„Stelle geschlossen“ je Stelle zusammengefasst.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese Migration ausführen: `supabase/migrations/20261204140000_stelle_nach_besetzung.sql`
>    (Spalte `job_decision` an `employment_contracts` mit Prüfregel; mehrfach ausführbar).
> 3. Genau diese 7 Edge Functions deployen (Module `client-tasks`, `contract-service`, `aufgaben-mail-quellen`
>    geändert, neu `stelle-danach`): `client-tasks`, `aufgaben-mail`, `contract-followups`, `contract-sign`,
>    `contract-status`, `employment-contract`, `employment-docusign-webhook`.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Migration im Journal (Nummer), Functions deployt, Publish durch.

---

## 96 — Stelle wieder aktivieren mit vorbefüllter Aufnahme; feste Reihenfolge der Etappen (04.12.2026)

Commit siehe `git log` („Stelle wieder aktivieren …“). Nach Nr. 95.
„Wieder aktivieren“ im Archiv legt einen Entwurf mit der ganzen Aufnahme der alten Stelle an und öffnet die
normale Aufnahme von Schritt 1: jede Antwort vorausgewählt, leicht blau markiert („wie bei Ihrer letzten Stelle“).
Die Etappen-Leiste der Aufnahme lässt nicht mehr vorspringen (zurück jederzeit), und auf dem Handy steht
„Es fehlt noch …“ ungekürzt über den Knöpfen. Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 97 — Notfall: Stelle aus dem Archiv wieder aktivieren (04.12.2026)

Commit siehe `git log` („Notfall: Stelle aus dem Archiv wieder aktivieren scheiterte“). Nach Nr. 96.
„Wieder aktivieren“ im Archiv endete live mit „Fehler beim Duplizieren“: Der Entwurf wurde mit
`.select('id').single()` angelegt, und bei Stellen prüft das Zurückgeben die Lese-Regel `can_access_job`,
die die eben angelegte Zeile im selben Befehl noch nicht sieht (42501). Jetzt vergibt der Browser die ID
selbst und legt ohne Zurückgeben an, wie die normale Aufnahme. Archiv-Karte und Knopf bleiben wie bisher.
Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

## 98 — Notfall: „Wieder aktivieren“ öffnete eine abstürzende Aufnahme (04.12.2026)

Commit siehe `git log` („Notfall: Aufnahme nach ‚Wieder aktivieren‘ stürzte ab“). Nach Nr. 97, vor allem anderen.
Nach Nr. 97 legt „Wieder aktivieren“ den Entwurf an, aber bei Stellen ohne gespeicherte Aufnahme (z. B. über den
Aufnahme-Link entstanden) fehlten im Entwurf die leeren Listen des Fragenkatalogs. Die Aufnahme las
`katalog.conflicts.map` und zeigte „Da ist etwas schiefgelaufen“. Jetzt ist der Katalog immer vollständig, auch für
Entwürfe, die schon so angelegt wurden. Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 99 — Länderregel: Land Pflicht, Steuernummer je Land, Rechnung/Storno/Mahnung in vier Sprachen, Export mit ZM (04.12.2026)

Commits siehe `git log` („Rechnung prüfen: Land des Kunden …“, „Länderregel …“ und „Export: Erlöskonto, Land, Zusammenfassende Meldung“). Nach Nr. 98.
Eine Länderregel (`supabase/functions/_shared/laender.ts`) für alles, was vom Land des Kunden abhängt:
- Land ist Pflicht für die Freigabe (kein Raten mehr über die PLZ; schwedische PLZ haben auch fünf Ziffern).
  Im Prüfen-Fenster „Land und Steuer“: Vorschlag aus Steuernummer oder Kontosprache, alle Länder der Welt,
  Steuernummer im Format des Landes (Momsreg.nr, Org.nr. MVA, UID …), neue Admin-Aktion `invoice_customer_tax`.
- Steuerfall: Deutschland 19 %; EU mit gültiger USt-IdNr. Reverse Charge (§ 13b, Hinweis ZM); Norwegen und
  Drittländer nicht steuerbar (§ 3a Abs. 2). BIC ist Pflicht bei Kunden im Ausland.
- Rechnung, Storno und Mahnung als PDF und Mail auf Deutsch, Englisch, Schwedisch oder Norwegisch (vorgewählt aus
  dem Konto des Kunden, im Prüfen-Fenster umstellbar). Die Sprache wird an der Rechnung gemerkt (neue Spalte).
- Kundenformular „Rechnungsdaten“: alle Länder in der Sprache der Oberfläche, kein stilles „Deutschland“.
- Export für den Steuerberater: Buchungsstapel mit Land und Erlöskonto (SKR03 8400/8336/8338), Erlöse je Konto,
  Zusammenfassende Meldung je Quartal als Liste und als Datei fürs BZSt-Portal (neue Admin-Aktion `export_zm`).

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese Migration ausführen: `supabase/migrations/20261204150000_rechnung_sprache.sql`
>    (Spalte `invoices.document_language` mit Prüfregel de/en/sv/nb; mehrfach ausführbar). Keine Daten ändern.
> 3. Genau diese 11 Edge Functions deployen (Module `laender`, `invoice-texte`, `zusammenfassende-meldung` neu;
>    `billing-config`, `invoice-pdf`, `placement-service`, `buchhaltung-service`, `buchhaltung-export`,
>    `billing-service`, `mahnwesen` geändert):
>    `abrechnung`, `aufgaben-mail`, `buchhaltung`, `buchhaltung-taeglich`, `client-tasks`, `contract-followups`,
>    `contract-sign`, `contract-status`, `employment-contract`, `employment-docusign-webhook`, `placement`.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Migration im Journal (Nummer), Functions deployt, Publish durch.

---

## 100 — Kunden-Dashboard: „Erste Stelle“ blieb offen, obwohl schon besetzt (04.12.2026)

Commit siehe `git log` („Dashboard: erste Stelle zählt auch, wenn sie besetzt oder geschlossen ist“). Nach Nr. 99.
„Ihr Start bei Matchunt“ zeigte bei Luca wieder „Beschreiben Sie Ihre erste Stelle“, obwohl seine erste Stelle besetzt
ist und die nächste gerade als Entwurf entsteht. Der Schritt galt nur als erledigt, solange eine Stelle veröffentlicht
war. Jetzt zählen auch besetzte, geschlossene und pausierte Stellen. Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 101 — „Wieder aktivieren“: Antworten der alten Stelle kommen mit, auch bei Link-Aufnahmen (04.12.2026)

Commit siehe `git log` („Wieder aktivieren: Antworten aus der veröffentlichten Stelle übernehmen“). Nach Nr. 100.
Luca musste in der wieder aktivierten Stelle vieles neu ausfüllen. Stellen, die über den Aufnahme-Link entstanden sind,
haben keinen gespeicherten Aufnahme-Zustand in der Stelle (der liegt in `intake_drafts`, für Kunden nicht lesbar).
Jetzt werden die Antworten des Fragenkatalogs aus den Spalten der veröffentlichten Stelle zurückgelesen (Warum vakant,
Bis wann, Homeoffice-Tage, Betriebsrat, Monatsgehälter, Team, Alltag, Ablauf der Gespräche, Muss-Kriterien …) und
als „wie bei Ihrer letzten Stelle“ vorausgewählt. Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 102 — Kunden-Dashboard: „Ihr Start bei Matchunt“ verschwindet bei 4 von 4 von selbst (04.12.2026)

Commit siehe `git log` („Dashboard: ‚Ihr Start‘ verschwindet, wenn alles erledigt ist“). Nach Nr. 101.
Bisher blieb bei 4 von 4 eine Zeile „Alles erledigt · Ausblenden“ oben stehen, bis der Kunde sie wegklickte.
Jetzt verschwindet die Karte von selbst; wird ein Schritt wieder offen, erscheint sie mit diesem Schritt. Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 103 — „Ihr Start bei Matchunt“ blieb bei „4 von 4“ stehen (04.12.2026)

Commit siehe `git log` („Dashboard: ‚Ihr Start‘ verschwindet auch ohne verbundenen Kalender“). Nach Nr. 102.
Die Karte zählt ohne den Kalender (der hat seine eigene Karte darunter) und zeigte bei Luca „4 von 4“, verschwand
aber erst, wenn auch der Kalender verbunden war. Jetzt entscheidet dieselbe Zählung wie in der Anzeige. Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 105 — Kunden-Dashboard: „Bevor die ersten Kandidaten kommen: Kalender verbinden“ blieb trotz Kandidaten (05.12.2026)

Commit siehe `git log` („Dashboard: Kalender-Zeile weg, sobald Kandidaten da sind“). Nach Nr. 103; Nr. 104 (Auftrag aus dem
Rahmenvertrag) kommt aus einer anderen Sitzung. Luca hatte schon Kandidaten bekommen und eingestellt, die Zeile stand trotzdem da,
weil sie nur am Kalenderstand hing. Jetzt entfällt der Hinweis „nicht verbunden“, sobald Kandidaten eingegangen sind; abgelaufen
oder „IT wartet“ bleiben sichtbar. Nur Frontend.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 104 — Auftrag aus dem Rahmenvertrag bei der Freigabe (05.12.2026)

Commit siehe `git log` („Freigabe: Auftrag aus dem Rahmenvertrag, Konditionen fest statt 20 %“). Nach Nr. 103 und 105 (105 lag schon auf `main`); beide sind unabhängig.
Stellen, die Kunden mit Rahmenvertrag im Dashboard einreichen, hatten keinen Auftrag: Die Freigabe zeigte die 20 % der
Standardvorlage, und die Besetzung hätte nach Core abgerechnet (bei Luca: Rahmenvertrag Continuity 90 mit 23 %).
Jetzt zeigt die Freigabe die Konditionen aus dem Rahmenvertrag fest an (oder das Upgrade, das der Kunde beim Einreichen
nur für diese Stelle gewählt hat, nie ein günstigeres Paket), und „Genehmigen & Veröffentlichen“ legt den Auftrag an
(neue Aktion `position_auftrag` in `client-tasks`, nur Admins). Keine Migration.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Genau diese Edge Function deployen: `client-tasks` (neues Modul `_shared/position-auftrag.ts`).
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Function deployt, Publish durch.

---

## 107 — Website: Sitemap mit Änderungsdatum je Seite (10.12.2026)

Commit siehe `git log` („Sitemap: Änderungsdatum je Seite, damit Google Neues schneller findet“).
Nur `public/sitemap.xml`: jede Seite trägt jetzt `lastmod`, damit Google Änderungen schneller findet
(neues Symbol und neuer Text bei Google). Unabhängig von Nr. 106.

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Keine Edge Function deployen.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Publish durch.

---

## 108 — Startseite: Plattform-Galerie neu; Headhunter-Seite: zehn Bereiche (10.–12.12.2026)

Commit siehe `git log` („Startseite: Plattform-Galerie aus dem Labor übernommen“). Nach Nr. 107. Nur Frontend.
Aus dem Website-Labor übernommen (nur diese Sektion, nicht der ganze Labor-Stand):
- Vergleichskarte mit Logo, vier Beispiel-Gesichtern und „+“, am Rechner 7 Punkte, bis 767 px Breite 5.
- „Aufnahme aus Ihrer Anzeige“ zeigt den ganzen Weg: die Anzeige wird eingelesen, alle übernommenen Angaben stehen in
  einem Raster (offen bleibt nur das Gehalt, ein Klick), darunter, was nach dem Einreichen passiert; Texte auf en/sv/nb.
- Kreisbahnen („Ihre Stelle geht an alle Headhunter.“): das Plus am Ende der Gesichter-Reihe dreht sich zu „Sie?“ und
  zeigt leise „Headhunter werden ›“ (Link zur Bewerbung) – wenn die Maus in die Nähe kommt, und wenn die Seite mit der
  Reihe im Bild stillsteht (höchstens dreimal je Besuch); am Handy erster Tipp dreht, zweiter führt hin. Klicks zählt
  PostHog als Ziel „headhunter_plus“ (nur mit Einwilligung).
- Kreisbahnen: zwei echte Headhunter-Fotos (Leon Benko, Danny Kostić-Bağci, mit ihrer Zustimmung) vorne in der
  Gesichter-Reihe und auf dem inneren Ring; neue Bilder `public/headhunter/leon-benko.jpg` und `danny-kostic-bagci.jpg`.
- Einstieg (Suchfeld oben): in der Kopf-Reihe unter dem Suchfeld Leon auf Platz 4, Danny auf Platz 5.
- Honorar-Sektion (neue Fassung 15.5): „Über Geld spricht man nicht.“ steht als Zitat erst groß in der Mitte und geht
  an seinen Platz, dann bauen sich „Wir schon: 20 % Honorar.“ und die Säulen auf; scrollt man von oben herein, hält die
  Seite an, bis das durch ist (3,6 s, einmal je Besuch). Die blaue Säule dreht sich beim Drüberfahren/Antippen und
  zeigt ein Rechenbeispiel; Knopf „Headhunter beauftragen“. Texte auf en/sv/nb.
- Kopfzeile der Website: „Ablauf“ und „Honorar“ raus, neu „Akademie“ (akademie.matchunt.ai); „Anmelden“ ist ein
  einziger Link ohne Auswahl (Kunden-Seiten → /anmelden, Headhunter-Seite → /recruiter/login). Auf beiden
  Anmeldeseiten steht unten ein Querverweis auf die jeweils andere.
- „Sie sehen, wer für Ihre Stelle sucht“ zeigt unten den Weg bis zur Unterschrift.
- Neue Karte „Für diese Bereiche suchen unsere Headhunter.“ mit zehn Bereichen; jede Kachel führt auf den Aufnahme-Link.
- Neues Zeichen „Zahnrad“ (zwei Zahnräder), auch auf der Headhunter-Seite in „Deine Bereiche“.
- Headhunter-Seite, „Such dort, wo du dich auskennst.“: zehn statt acht Bereiche (neu Medizin und Pharma, Recht und
  Compliance, je mit Zeichen und Tinte), über den Beispielen steht „Typische Stellen“; Texte auf en/sv/nb übersetzt.

> Nicht einzeln ausführen: Dieser Stand wird mit Auftrag 109 veröffentlicht (dort erst die Edge Function, dann
> Publish). Grund: Die neue Anmeldeseite im selben Stand braucht die Function schon beim Publish.

---

## 109 — Eine Anmeldung für alle (/anmelden) – erst Edge Function, dann Publish (13.12.2026)

Commit siehe `git log` („Eine Anmeldung für Kunden und Headhunter“). Nach Nr. 107; enthält auch alles aus Nr. 108.
- `/anmelden` ist die gemeinsame Anmeldung: nur E-Mail, der Server wählt den Weg (Kundenkonto oder unbekannt →
  Kundenanmeldung, reines Headhunter-Konto → Headhunter-Anmeldung) und meldet die Rolle; danach geht es ins
  Dashboard, in den Headhunter-Bereich oder ins Admin. Kein „Kundenbereich“ mehr im Kopf.
- Neue Aktionen `code-any` / `verify-any` in der Edge Function `client-login` (neues Modul
  `_shared/login-any.ts`; `_shared/recruiter-code.ts` exportiert `findRecruiter`, sonst unverändert).
- `/recruiter/login` ohne persönlichen Link leitet auf `/anmelden` weiter (mit `next`); die Links aus den
  Willkommensmails (`/recruiter/login#…`) funktionieren wie bisher.
- Website-Kopfzeile: „Anmelden“ führt überall auf `/anmelden`.

Dazu (13.–14.12.2026, nur Frontend, im selben Publish):
- Headhunter-Seite: eine durchsichtige Kopfzeile über dem Einstieg (Grund und Linie erst danach), Menü nur noch
  Akademie und Für Unternehmen; genau Seite F aus dem Baukasten (neun Sektionen, ohne Liga, Akademie und Abschluss),
  „in allen zehn Bereichen“, HubSpot-Logo in den Anbindungen (`public/logos/werkzeuge/hubspot.svg`).
- Kunden-Seiten: „Akademie“ wieder aus der Kopfzeile.
- Fuß der Website: ohne Ablauf und Honorar, ein „Anmelden“ für alle, Satz aus der Google-Beschreibung statt
  „Headhunter für Ihre Stelle.“, ohne E-Mail und Telefon (stehen im Impressum).

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Genau diese Edge Function deployen: `client-login`. Erst wenn der Deploy durch ist, weiter.
> 4. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: Function deployt, Publish durch.

---

---

## 111 — Akademie: Weg in die Akademie (Funnel), Freigabe im Admin, Gutscheine (16.12.2026)

> Stand 16.12.2026: Migrationen und Publish erledigt (Journal 0108, 0109). Punkt 3 (Auth-Mails) nicht ausgeführt und
> durch Auftrag 112 ersetzt.

Commit siehe `git log` („Akademie: Weg in die Akademie“). Nach Nr. 110 (Akademie-Migrationen 1 bis 23).
- Alle Knöpfe der Akademie-Seite führen auf `<domain>/akademie/einstieg`. Die Akademie-App läuft seit 16.12.2026 unter
  `/akademie/…` auf derselben Adresse (`src/akademiePfad.ts`), keine eigene Adresse nötig; `/akademie` selbst bleibt die
  Website-Seite. Ein reines Akademie-Konto wird von der Plattform in die Akademie geleitet (`App.tsx`). Weg: Name und E-Mail → Code →
  Eignungscheck (klickbarer Anruf) → Paket wählen → Akademie gesperrt mit Band → Zusage durch einen Menschen →
  Rückzahlung lesen → Bezahlen → Akademie offen. Im Blatt-Design wie bei Kunde und Headhunter
  (`src/academy/components/FunnelBlatt.tsx`).
- Admin-Bereich · Akademie: neue Reiter „Bewerbungen“ (ansehen, zusagen oder „noch nicht“, immer mit Begründung)
  und „Gutscheine“ (anlegen, Link kopieren, sperren).
- Gutschein: deckt das ganze Paket, wird auf „Bezahlen“ eingelöst (Link `/einstieg?code=…`), überspringt die
  Rückzahlungs-Seite. Eignungscheck und Zusage bleiben.
- ◆ Es ist kein Zahlungsanbieter angeschlossen: „Zahlungspflichtig bestellen“ bucht nichts ab und schaltet frei.
  Platzhalter in eckigen Klammern (Frist, Name, AGB/Widerruf, Rechnung, Mentor) sind sichtbar.

Zwei Migrationen, in dieser Reihenfolge:
1. `supabase/migrations/20261216120000_academy_funnel.sql`
2. `supabase/migrations/20261216130000_academy_gutscheine.sql`

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese zwei Migrationen ausführen, in dieser Reihenfolge, sonst keine:
>    `20261216120000_academy_funnel.sql`, dann `20261216130000_academy_gutscheine.sql`.
>    Wenn eine Prüfung anschlägt: nichts ändern, alle Befunde gesammelt melden.
> 3. Anmeldung per Code: Die Akademie meldet mit `supabase.auth.signInWithOtp` an und prüft einen sechsstelligen
>    Code (`verifyOtp`, type `email`). Dafür müssen die Auth-E-Mails „Magic Link“ und „Confirm signup“ den Code
>    `{{ .Token }}` im Text zeigen, auf Deutsch, Absender wie bei den übrigen Mails; neue Konten per E-Mail müssen
>    erlaubt sein, und der Code muss sechs Stellen haben. Bitte so einrichten und melden, was vorher eingestellt war.
>    An den bestehenden Anmeldungen (Edge Function `client-login`) nichts ändern.
> 4. Keine Edge Function deployen. Keine Secrets anlegen oder ändern.
> 5. Publish.
> 6. Am Code nichts ändern. Am Ende melden: beide Migrationen durch (Journal-Nummern), Auth-Mails eingestellt,
>    Publish durch.

Danach selbst prüfen: `drizzle/migrations/meta/_journal.json` zeigt zwei neue Einträge (`academy_funnel`,
`academy_gutscheine`). Danach live prüfen: `matchunt.ai/akademie/einstieg` öffnet den Einstieg (nicht die Website-Seite und
keine 404).

## 112 — Akademie: Anmeldung per Code über eigene Edge Function `academy-login` (16.12.2026)

Auftrag 111 ist bis auf Punkt 3 (Auth-Mails) durch: Migrationen im Journal als `0108_academy_funnel` und
`0109_academy_gutscheine`, Publish erfolgt. Punkt 3 entfällt: Die Akademie verschickt ihren Code jetzt selbst.

- Neu: Edge Function `academy-login` (`supabase/functions/academy-login/index.ts`, Logik in
  `_shared/academy-code.ts`), `verify_jwt = false` in `supabase/config.toml`. Aktionen `code` und `verify`.
  Gleicher Kern wie Kunden und Headhunter (`_shared/login-code.ts`), Mail über `_shared/intake-mail.ts`
  (Resend, Absender `RESEND_FROM`), Vorlage `academy_login_code`, eigener Schlüssel `academy_code`.
- Frontend: `src/academy/lib/funnel.ts` ruft `academy-login` statt `supabase.auth.signInWithOtp`.
- Keine Migration, keine neuen Secrets (nutzt die vorhandenen: `RESEND_API_KEY`, `RESEND_FROM`,
  `INTAKE_TOKEN_PEPPER`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
- Lokal geprüft (Deno gegen lokale Datenbank): Code anfordern mit und ohne Konto, falscher Code, richtiger Code
  gibt Sitzung, Code gilt nur einmal, unbekannte Adresse legt nichts an; im Browser unter `/akademie/einstieg`.

**Prompt für Lovable:**

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Genau diese eine Edge Function deployen: `academy-login` (neu, `verify_jwt = false` steht in
>    `supabase/config.toml`). Sonst keine Function deployen, auch `client-login` nicht.
>    Erst wenn der Deploy durch ist, weiter.
> 4. Keine Secrets anlegen oder ändern. Die Function nutzt die vorhandenen (`RESEND_API_KEY`, `RESEND_FROM`,
>    `INTAKE_TOKEN_PEPPER`). Fehlt eines davon, nichts anlegen, sondern melden.
> 5. Die Auth-Mails von Supabase nicht einrichten: keine Absender-Domain, kein `auth-email-hook`, keine Vorlagen.
>    Der Punkt 3 aus dem vorigen Auftrag entfällt.
> 6. Publish.
> 7. Am Code nichts ändern. Am Ende melden: Function `academy-login` deployed, Publish durch.

**Danach:** live prüfen unter `matchunt.ai/akademie/einstieg` mit einer frischen Adresse: Mail kommt mit
sechsstelligem Code vom Matchunt-Absender, Code öffnet den Eignungscheck.

## 113 — Akademie: Zusage auch ohne Gruppe (16.12.2026)

Live-Test 16.12.2026: „Zusagen“ war gesperrt, weil live noch keine Gruppe existiert und es im Admin keinen Weg gibt,
eine anzulegen. Marko: „wir wollen ihn einfach zulassen“. Auftrag 112 ist durch (Function `academy-login` live,
Code-Mail kommt an).

- Migration `20261216140000_academy_zusage_ohne_gruppe.sql`: `academy_bewerbung_entscheiden` nimmt `p_group` auch
  leer; eine angegebene Gruppe wird wie bisher geprüft. Nur `CREATE OR REPLACE`, keine Tabellen, keine neuen Rechte.
- Admin-Dialog „Ansehen und entscheiden“: Auswahl „Ohne Gruppe“; ohne Gruppen ist „Zusagen“ nicht mehr gesperrt.
- Lernweg: Karte „Deine Bewerbung“ entfällt bei Zusage ohne Gruppe (zeigte sonst „[Gruppe]“).
- Offen: Gruppen anlegen und eine Gruppe nachträglich zuweisen gibt es im Admin noch nicht.

**Prompt für Lovable:**

> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese eine Migration ausführen, sonst keine: `20261216140000_academy_zusage_ohne_gruppe.sql`.
>    Sie ersetzt nur die Funktion `academy_bewerbung_entscheiden` (gleiche Parameter). Unverändert übernehmen.
>    Wenn eine Prüfung anschlägt: nichts ändern, Befund melden.
> 3. Keine Edge Function deployen. Keine Secrets anlegen oder ändern. Auth-Mails nicht einrichten.
> 4. Publish.
> 5. Am Code nichts ändern. Am Ende melden: Migration durch (Journal-Nummer), Publish durch.

## 114 — Admin-Umbau: sieben Bereiche, „Heute“, Kunden mit Kundenakte (16.12.2026)

> Stand 16.12.2026: durch. Migrationen im Journal als `0111_zentrale` und `0112_kundenakte` (unverändert),
> Publish live seit 22:49; alle 41 Admin-Seiten live geladen, ohne Fehler.

Nach Nr. 113 (Journal 0110). Marko: „schau das wir das mal live bringen und den lovable ausführen“.

- Admin-Menü in sieben Bereichen: Heute, Kunden, Headhunter, Vermittlung, Geld, Auswertung, System; jede Seite
  bleibt erreichbar, die Unterseiten stehen als Reiter auf der Bereichsseite. Nichts entfernt.
- „Heute“ (`/admin`): Jetzt dran, Termine, Fristen, eigene Aufgaben, Ziele; Reiter Kennzahlen, Aufgaben, Plan.
- Kunden: Übersicht mit Kunden-Weg in sieben Schritten, Kundenliste, Kundenakte je Firma (Aufnahmen, Stellen,
  Verträge, Rechnungen, Personen, Notizen), Gegenzeichnen direkt aus der Akte; Konten, Stellen, Firmen prüfen,
  Demo-Termine, Zusammenarbeit, Aufnahme-Links und Jobaufnahmen im gleichen Seiten-Bausatz.
- Ohne die Migrationen zeigen die Seiten ruhige Hinweise statt Fehler; die Reihenfolge Migration → Publish ist
  trotzdem die richtige.

Zwei Migrationen, in dieser Reihenfolge (beide nur für Admins, keine Daten, GRANT vor RLS, Prüfskript ohne Befund;
alle genutzten Tabellen, Spalten und Funktionen stehen in `types.ts` von `main`):
1. `supabase/migrations/20261216150000_zentrale.sql` – Tabellen `zentrale_aufgaben`, `zentrale_meilensteine`,
   `zentrale_eintraege`; Funktionen `admin_zentrale_zaehlen`, `admin_zentrale_zahlen`, `admin_zentrale_offen`.
2. `supabase/migrations/20261216150100_kundenakte.sql` – Tabelle `admin_kunden_notizen`; Funktionen
   `admin_kunde_akte`, `admin_kunde_stellen_pausieren`, `admin_kunde_stellen_fortsetzen`.

**Prompt für Lovable:**

> **Auftrag Nr. 114 — Admin-Umbau: sieben Bereiche, „Heute“, Kunden mit Kundenakte (16.12.2026)**
>
> Worum es geht: Der Admin-Bereich ist neu geordnet. Das Menü hat sieben Bereiche (Heute, Kunden, Headhunter,
> Vermittlung, Geld, Auswertung, System); alle bisherigen Seiten bleiben erreichbar, als Reiter auf der
> Bereichsseite. „Heute“ (`/admin`) zeigt, was jetzt dran ist, Termine, Fristen, eigene Aufgaben und Ziele, dazu
> die Reiter Kennzahlen, Aufgaben und Plan. Unter Kunden gibt es den Kunden-Weg in sieben Schritten, eine
> Kundenliste und je Firma eine Kundenakte (Aufnahmen, Stellen, Verträge, Rechnungen, Personen, Notizen) mit
> Gegenzeichnen direkt aus der Akte. Der Code liegt schon auf `main` (Commit 4367f448). Für „Heute“ und die
> Kundenakte braucht es zwei Migrationen; ohne sie zeigen die Seiten nur einen Hinweis.
>
> 1. Aktuellen Stand von `main` übernehmen.
> 2. Genau diese zwei Migrationen ausführen, in dieser Reihenfolge, sonst keine:
>    `20261216150000_zentrale.sql`, dann `20261216150100_kundenakte.sql`.
>    - `zentrale`: Tabellen `zentrale_aufgaben`, `zentrale_meilensteine`, `zentrale_eintraege`; Funktionen
>      `admin_zentrale_zaehlen`, `admin_zentrale_zahlen`, `admin_zentrale_offen`.
>    - `kundenakte`: Tabelle `admin_kunden_notizen`; Funktionen `admin_kunde_akte`,
>      `admin_kunde_stellen_pausieren`, `admin_kunde_stellen_fortsetzen`.
>    Beide legen nur neue Admin-Tabellen und Admin-Funktionen an (SECURITY DEFINER mit `search_path`, Prüfung
>    `has_role(auth.uid(), 'admin')`, GRANT vor RLS, keine Daten). Unverändert übernehmen. Wenn eine Prüfung
>    anschlägt: nichts ändern, alle Befunde gesammelt melden.
> 3. Keine Edge Function deployen. Keine Secrets anlegen oder ändern. Auth-Mails nicht einrichten.
> 4. Publish.
> 5. Am Code nichts ändern. Am Ende melden: Auftrag Nr. 114 – beide Migrationen durch (Journal-Nummern), Publish
>    durch.

**Danach:** `drizzle/migrations/meta/_journal.json` zeigt zwei neue Einträge (`zentrale`, `kundenakte`). Live als
Admin prüfen: `matchunt.ai/admin` zeigt „Heute“ ohne Hinweis „noch nicht live“, Kennzahlen und Aufgaben laden,
`/admin/kunden` zeigt den Kunden-Weg, eine Kundenakte öffnet sich.

## 115 — Admin: iPad hochkant, Website-Besucher mit Städten und Karte, eigene Handys ausblenden (16.12.2026)

**Teil 1 – iPad hochkant.** Live-Durchklick nach Nr. 114: Auf iPad hochkant (820 px) ließen sich 8 von 41 Admin-Seiten seitlich verschieben.
- Tabellen-Box des Seiten-Bausatzes (`tabelleKlasse` in `src/components/admin/seite/Seite.tsx`) jetzt `relative`:
  der unsichtbare Spaltentitel „Aktion(en)“ (`sr-only`, absolut) schob die Seite breiter (Kundenliste, Konten,
  Stellen, Firmen prüfen, Aufnahme-Links). Dasselbe für die zwei Wischleisten der Kundenakte.
- Interviews: Kalender und Liste dürfen schmaler werden (`[&>*]:min-w-0`), die Tabelle scrollt in ihrer Box.
- Protokoll: lange Einträge brechen um (`min-w-0`, `overflow-wrap:anywhere`).
- Matching-Konfiguration: zwei Spalten erst ab `lg`, darunter eine.
- Firmen prüfen: doppelter Punkt nach dem Datum („seit 15. Okt..“) entfernt.

**Teil 2 – Website & Besucher › Besucher › Orte** (Marko: Variante A + B).
- Function `nutzung-posthog`, Aktion `herkunft`: alle Städte (bis 200 statt 15) je Stadt und Land mit Besuchen,
  Besuchern, Ø Dauer, Anfrage- und Demo-Klicks; dazu Regionen (Bundesland, Kanton). Neuer Filter `stadt`
  (gilt für die ganze Seite). Schlägt die neue Städte-Abfrage fehl, kommt die alte (nur Besuche), die Seite bleibt.
- Seite: Kasten „Orte“ mit Karte (Ländergrenzen Natural Earth, gemeinfrei, fest im Code, lädt nichts von außen;
  Punktgröße = Besuche) und Städte-Liste; Klick auf Punkt oder Stadt filtert, Stadt-Knopf in der Filterleiste.
- „Eigene Geräte ausgeblendet“ ist jetzt ein Knopf: dieses Gerät nicht mitzählen (Schalter) und Link/QR-Code
  `matchunt.ai/?intern=1` für eure Handys (auch LinkedIn- und WhatsApp-Browser). Der Link setzt dieselbe Markierung
  wie das Dashboard (`mu_intern`), nimmt den Parameter sofort aus der Adresse und schickt ihn nie an PostHog.
Keine Migration, keine neuen Secrets, kein neues Paket.

**Prompt für Lovable:**

> **Auftrag Nr. 115 — Admin: iPad hochkant, Website-Besucher mit Städten und Karte, eigene Handys ausblenden (16.12.2026)**
>
> Worum es geht: Nach dem Admin-Umbau (Nr. 114) ließen sich auf dem iPad hochkant acht Admin-Seiten seitlich
> verschieben; das ist im Layout behoben. Dazu zeigt „Website & Besucher › Besucher“ jetzt alle Städte mit Karte
> und Filter, und eigene Handys lassen sich per Link aus der Zählung nehmen. Dafür ist die Edge Function
> `nutzung-posthog` geändert. Der Code liegt auf `main`.
>
> 1. Aktuellen Stand von `main` übernehmen.
> 2. Keine Migration ausführen.
> 3. Genau diese eine Edge Function deployen: `nutzung-posthog`. Keine andere Function.
>    Keine Secrets anlegen oder ändern (`POSTHOG_PERSONAL_API_KEY` ist schon da).
> 4. Publish.
> 5. Am Code nichts ändern. Am Ende melden: Auftrag Nr. 115 – Function nutzung-posthog deployt, Publish durch.

**Danach:** live auf 820 px Breite die acht Seiten öffnen; keine lässt sich seitlich schieben. Website & Besucher ›
Besucher: Orte zeigt Karte und Liste mit Besuchern, Dauer und Anfrage-Klicks (fehlen diese Spalten, lief die neue
Abfrage nicht); Klick auf eine Stadt filtert. Danach den Link aus „Eigene Geräte“ auf jedem eigenen Handy öffnen.
