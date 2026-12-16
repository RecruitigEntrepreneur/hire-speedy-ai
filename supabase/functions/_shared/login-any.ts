/**
 * Eine Anmeldung für alle (13.12.2026, Marko: „wieso steht hier Kundenbereich? können wir nicht einen für alle
 * machen?“). Die Website hat nur noch ein „Anmelden“ → /anmelden. Die Seite fragt nur die E-Mail-Adresse ab;
 * der Server schaut, zu welchem Konto sie gehört, und nimmt den bestehenden Weg:
 *
 *   Kundenkonto (oder unbekannte Adresse)  → Kundenanmeldung (client-code.ts)
 *   nur Headhunter-Konto                   → Headhunter-Anmeldung (recruiter-code.ts, login: true)
 *
 * Unbekannte Adressen laufen bewusst über die Kundenanmeldung: Die antwortet für sie genauso wie für bekannte
 * (neutral, mit denselben Grenzen), damit niemand Konten ausforscht. Codes, Mails und Grenzen bleiben die der
 * beiden Wege; Kunden bekommen ihre Mail im Sie, Headhunter ihre im Du wie bisher. Die Meldungen auf der Seite
 * stehen dagegen einheitlich im Sie: Meldungen aus dem Headhunter-Weg werden hier übertragen (SIE).
 *
 * Diese Datei hat keine Laufzeit-Abhängigkeiten (alles über `AnmeldeWege`), damit sie sich in Vitest prüfen lässt;
 * verdrahtet wird sie in client-login/index.ts.
 */

export type Rolle = 'client' | 'recruiter';

export interface CodeAntwort { sent: boolean; masked_email: string; code_length: number }

export interface AnmeldeWege<Sitzung> {
  findClient(email: string): Promise<unknown | null>;
  findRecruiter(email: string): Promise<unknown | null>;
  sendClient(email: string): Promise<CodeAntwort>;
  sendRecruiter(email: string): Promise<CodeAntwort>;
  verifyClient(email: string, code: string): Promise<Sitzung>;
  verifyRecruiter(email: string, code: string): Promise<Sitzung>;
  /** Fehler aus den beiden Wegen (WorkflowError) erkennen und neu bauen. */
  istFehler(e: unknown): e is { reason: string; message: string };
  fehler(reason: string, message: string): Error;
}

/** Meldungen des Headhunter-Wegs (Du) → dieselbe Meldung der Kundenanmeldung (Sie, dort übersetzt). */
export const SIE: Record<string, string> = {
  'Gerade wurden mehrere Codes angefordert. Bitte versuche es in einigen Minuten erneut.': 'Gerade wurden mehrere Codes angefordert. Bitte versuchen Sie es in einigen Minuten erneut.',
  'Der Code konnte nicht erzeugt werden. Bitte versuche es gleich noch einmal.': 'Der Code konnte nicht erzeugt werden. Bitte versuchen Sie es gleich noch einmal.',
  'Der Code konnte nicht versendet werden. Bitte versuche es gleich noch einmal.': 'Der Code konnte nicht versendet werden. Bitte versuchen Sie es gleich noch einmal.',
  'Bitte gib den sechsstelligen Code aus der E-Mail ein.': 'Bitte geben Sie den sechsstelligen Code aus der E-Mail ein.',
  'Zu viele Versuche. Warte einen Moment und fordere dann einen neuen Code an.': 'Zu viele Versuche. Warten Sie einen Moment und fordern Sie dann einen neuen Code an.',
  'Der Code ist falsch oder abgelaufen. Fordere einfach einen neuen an.': 'Der Code stimmt nicht. Prüfen Sie ihn oder fordern Sie unten einen neuen an.',
  'Zu oft falsch eingegeben. Fordere bitte einen neuen Code an.': 'Zu oft falsch eingegeben. Fordern Sie bitte einen neuen Code an.',
  'Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuche es gleich noch einmal.': 'Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es gleich noch einmal.',
  'Die Anmeldung konnte nicht abgeschlossen werden. Bitte fordere einen neuen Code an.': 'Die Anmeldung konnte nicht abgeschlossen werden. Bitte fordern Sie einen neuen Code an.',
};

// Unbekannte Du-Meldung: neutral im Sie. Meldungen ohne Anrede (z. B. „ab 14:30 Uhr möglich“) bleiben, wie sie sind.
const OHNE_ANREDE = /^(Gerade wurden mehrere Codes angefordert\. Ein neuer Code ist ab .+ Uhr möglich\.|Die Anmeldung ist noch nicht eingerichtet\.)/;

/** Fehler aus dem Headhunter-Weg ins Sie übertragen; andere Fehler unverändert weiterreichen. */
export function aufSie<S>(e: unknown, wege: AnmeldeWege<S>): unknown {
  if (!wege.istFehler(e)) return e;
  const text = SIE[e.message] ?? (OHNE_ANREDE.test(e.message) ? e.message
    : e.reason === 'rate_limited' ? SIE['Gerade wurden mehrere Codes angefordert. Bitte versuche es in einigen Minuten erneut.']
    : 'Die Anmeldung konnte nicht abgeschlossen werden. Bitte versuchen Sie es gleich noch einmal.');
  return wege.fehler(e.reason, text);
}

const normal = (wert: unknown) => String(wert ?? '').trim().toLowerCase();

/** Welcher Weg: nur ein reines Headhunter-Konto geht über die Headhunter-Anmeldung, alles andere über die der Kunden. */
async function wegFuer<S>(email: string, wege: AnmeldeWege<S>): Promise<Rolle> {
  if (!email || await wege.findClient(email)) return 'client';
  return await wege.findRecruiter(email) ? 'recruiter' : 'client';
}

/** Code anfordern. Antwortet für unbekannte Adressen wie für bekannte. */
export async function sendAnyCode<S>(emailRoh: unknown, wege: AnmeldeWege<S>): Promise<CodeAntwort> {
  const email = normal(emailRoh);
  if (await wegFuer(email, wege) === 'recruiter') {
    try { return await wege.sendRecruiter(email); } catch (e) { throw aufSie(e, wege); }
  }
  return wege.sendClient(email);
}

/** Code prüfen; zur Sitzung kommt die Rolle, damit die Seite weiß, wohin es danach geht. */
export async function verifyAnyCode<S extends object>(emailRoh: unknown, codeRoh: unknown, wege: AnmeldeWege<S>): Promise<S & { rolle: Rolle }> {
  const email = normal(emailRoh);
  const code = String(codeRoh ?? '').replace(/\s+/g, '');
  if (await wegFuer(email, wege) === 'recruiter') {
    try { return { ...(await wege.verifyRecruiter(email, code)), rolle: 'recruiter' }; } catch (e) { throw aufSie(e, wege); }
  }
  return { ...(await wege.verifyClient(email, code)), rolle: 'client' };
}
