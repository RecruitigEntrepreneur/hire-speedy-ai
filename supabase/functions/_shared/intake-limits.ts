/**
 * Rate-Limit fuer die login-freien Aufnahme-Endpunkte.
 *
 * Es gibt im Repo bisher kein Rate-Limiting auf irgendeinem no-auth- oder
 * KI-Endpunkt; die einzige rate_limit-Tabelle betrifft Outreach-Mailversand.
 * Ohne Bremse stellt ein oeffentlicher Aufnahme-Link LLM- und Firecrawl-Budget
 * ungebremst ins offene Netz: ein einziger enrich-Aufruf loest bis zu drei
 * Firecrawl-Calls plus einen LLM-Call aus.
 */
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { hashKey } from './tokens.ts';

/** Genau die Bereiche, die intake_rate_limits.scope zulaesst (CHECK in der Migration). */
export type LimitScope = 'ip' | 'link' | 'draft' | 'email' | 'ai' | 'mail';

export interface LimitRule {
  scope: LimitScope;
  /** Klartext-Schluessel; wird vor dem Speichern gehasht. */
  key: string | null;
  limit: number;
  /** Fensterlaenge in Sekunden. Voreinstellung: eine Stunde. */
  windowSeconds?: number;
  /**
   * Wofuer gezaehlt wird. Geht mit in den Schluessel ein, damit jede Grenze
   * ihren EIGENEN Topf hat.
   *
   * BEFUND (Live, 25.09.2026, Kunde Kanna Medics): Die Datenbank fuehrt einen
   * Zaehler je (Bereich, Schluessel, Fenster). Code-Eingabe (50/h) und
   * Autosave (600/h) zaehlten beide unter ('draft', Aufnahme-ID) -- wer die
   * Position ausfuehrlich eintippte, war beim ERSTEN Code schon gesperrt.
   * Genauso teilten sich Oeffnen, KI, Code-Eingabe, Weiterleiten und
   * Fortsetzen den Topf ('ip', IP). Und die Weiterleiten-Grenze lief auf den
   * Bereich 'forward', den die Datenbank ablehnt -- sie zaehlte nie.
   */
  zweck: string;
}

const STUNDE = 3600;

export interface LimitResult {
  allowed: boolean;
  /** Welche Regel gerissen hat — fuer Logs, nicht fuer die Antwort an den Aufrufer. */
  blockedBy?: LimitScope;
  /** true, wenn die Zaehltabelle fehlt (Migration nicht angewandt). */
  degraded?: boolean;
  /**
   * Wann es wieder geht. Die Fenster sind fest und liegen auf Vielfachen der
   * Fensterlaenge (siehe intake_rate_limit_hit) -- das laesst sich ausrechnen,
   * ohne die Datenbank zu fragen. Ohne diese Angabe stand vor dem Kunden eine
   * Sperre ohne Ende, und die Meldung schickte ihn in den Spam-Ordner.
   */
  retryAt?: Date;
}

/**
 * Prueft mehrere Regeln. Jede Regel zaehlt hoch, auch wenn eine frueher
 * gerissene bereits sperrt — sonst koennte ein Angreifer durch das Reissen
 * einer billigen Regel die Zaehlung der teuren umgehen.
 */
export async function checkLimits(
  supabase: SupabaseClient,
  rules: LimitRule[],
): Promise<LimitResult> {
  let blockedBy: LimitScope | undefined;
  let degraded = false;

  let retryAt: Date | undefined;

  for (const rule of rules) {
    if (!rule.key) continue;
    const fenster = rule.windowSeconds ?? STUNDE;
    const { data, error } = await supabase.rpc('intake_rate_limit_hit', {
      _scope: rule.scope,
      _key: await hashKey(`${rule.zweck}|${rule.key}`),
      _limit: rule.limit,
      _window: `${fenster} seconds`,
    });

    if (error) {
      // Fehlt die Funktion, ist die Migration nicht angewandt. Das wird
      // gemeldet, nicht verschwiegen — aber es sperrt den Kunden nicht aus.
      console.warn('[intake-limits] Zaehlung fehlgeschlagen:', rule.scope, error.message);
      degraded = true;
      continue;
    }
    if (data === false) {
      // Das Ende des laufenden Fensters. Reissen mehrere Regeln, gilt die
      // spaeteste -- vorher waere der Kunde nach der ersten wiedergekommen
      // und an der zweiten haengen geblieben.
      const ende = new Date((Math.floor(Date.now() / 1000 / fenster) + 1) * fenster * 1000);
      if (!retryAt || ende > retryAt) retryAt = ende;
      if (!blockedBy) blockedBy = rule.scope;
    }
  }

  return { allowed: !blockedBy, blockedBy, degraded, retryAt };
}

/** Voreinstellungen an einer Stelle, damit sie nicht in zehn Functions driften. */
export const LIMITS = {
  /** Terminseite (21.10.2026): ansehen großzügig, Lebenslauf lesen kostet KI, Buchen höchstens 3 je E-Mail und Tag. */
  terminSeite: (ip: string | null): LimitRule[] => [
    { zweck: 'termin-seite', scope: 'ip', key: ip, limit: 120 },
  ],
  terminLebenslauf: (ip: string | null): LimitRule[] => [
    { zweck: 'termin-cv', scope: 'ai', key: ip, limit: 10 },
  ],
  terminBuchen: (ip: string | null, email: string): LimitRule[] => [
    { zweck: 'termin-buchen', scope: 'ip', key: ip, limit: 10 },
    { zweck: 'termin-buchen', scope: 'email', key: email.toLowerCase(), limit: 3, windowSeconds: 86400 },
  ],
  // Einladungs-Mails je Headhunter: individuelle Mails, keine Massenversendung.
  terminEinladen: (recruiterId: string): LimitRule[] => [
    { zweck: 'termin-einladen', scope: 'mail', key: recruiterId, limit: 30, windowSeconds: 86400 },
  ],
  /** Demo-Termine der Website (30.11.2026): ansehen großzügig, Buchen höchstens 3 je E-Mail und Tag. */
  demoSeite: (ip: string | null): LimitRule[] => [
    { zweck: 'demo-seite', scope: 'ip', key: ip, limit: 120 },
  ],
  demoBuchen: (ip: string | null, email: string): LimitRule[] => [
    { zweck: 'demo-buchen', scope: 'ip', key: ip, limit: 10 },
    { zweck: 'demo-buchen', scope: 'email', key: email.toLowerCase(), limit: 3, windowSeconds: 86400 },
  ],
  terminVerwalten: (ip: string | null): LimitRule[] => [
    { zweck: 'termin-verwalten', scope: 'ip', key: ip, limit: 60 },
  ],
  /** Link oeffnen: 30 pro IP und Stunde, 300 pro Link und Stunde. */
  start:  (ip: string | null, linkId: string): LimitRule[] => [
    { zweck: 'start', scope: 'ip',   key: ip,     limit: 30  },
    { zweck: 'start', scope: 'link', key: linkId, limit: 300 },
  ],
  /** Autosave: grosszuegig, das ist normale Tipparbeit. */
  draftPatch: (draftId: string): LimitRule[] => [
    { zweck: 'autosave', scope: 'draft', key: draftId, limit: 600 },
  ],
  /** KI-Aufrufe: die einzige Stelle, an der echtes Geld verbrannt wird. */
  ai: (draftId: string, ip: string | null): LimitRule[] => [
    { zweck: 'ki', scope: 'ai', key: draftId, limit: 60  },
    { zweck: 'ki', scope: 'ip', key: ip,      limit: 150 },
  ],
  /** Verifizierungsmail: 3 Sendungen je Entwurf und Stunde, 10 je IP. */
  /**
   * "Code senden" heisst: es kommt ein Code. Kein Deckel auf dem Entwurf.
   *
   * BEFUND (09.09.2026, an einer echten Aufnahme erlebt): 3 Codes pro STUNDE
   * je ENTWURF, bei 15 Minuten Gueltigkeit. Zwei Anlaeufe innerhalb einer
   * Viertelstunde -- die erste Mail im Spam, ein Tippfehler in der Adresse --
   * und der Kunde sass bis zur vollen Stunde mit einem abgelaufenen Code da.
   *
   * Der Deckel sass an der falschen Stelle. Wer die Aufnahme missbrauchen
   * will, oeffnet einfach einen zweiten Entwurf -- die Regel hat also nie
   * einen Angreifer gebremst, nur den Kunden an der letzten Stelle vor der
   * Beauftragung. Sie ist weg.
   *
   * Was bleibt, sitzt dort, wo der Missbrauch stattfindet: der Link ist
   * oeffentlich, jeder kann eine fremde Adresse eintippen. Ohne Deckel liesse
   * sich damit ein Fremder mit Matchunt-Mails zuschuetten -- der meldet sie
   * als Spam, und danach landen die Codes ECHTER Kunden im Spam-Ordner. Der
   * Ruf der Absenderdomain ist der Grund, warum die Mails ueberhaupt
   * ankommen. Also: pro Adresse und pro IP, mit Fenstern, die zur
   * Codelaufzeit passen statt zur Uhr.
   */
  verifySend: (_draftId: string, email: string, ip: string | null): LimitRule[] => [
    { zweck: 'code-senden', scope: 'email', key: email, limit: 4,  windowSeconds: 15 * 60 },
    { zweck: 'code-senden', scope: 'ip',    key: ip,    limit: 20, windowSeconds: 15 * 60 },
  ],
  /**
   * Code-Eingabe: der harte Zaehler sitzt auf der Code-Zeile (max_attempts = 5),
   * das hier bremst nur die Streuung ueber viele Codes hinweg.
   *
   * Grosszuegiger als vorher (20/40 pro Stunde): ein Kunde, der sich zweimal
   * vertippt und dann zwei neue Codes anfordert, kam der alten Grenze naeher
   * als jeder Angreifer -- der raet 1.000.000 Kombinationen nicht in 20
   * Versuchen, und nach fuenf ist die Zeile ohnehin tot.
   *
   * Die Grenze je Entwurf bleibt trotzdem: der Versuchszaehler der Code-Zeile
   * wird gelesen und danach geschrieben, nicht atomar. Parallele Anfragen von
   * vielen IPs koennten sonst weit mehr als fuenfmal raten.
   */
  verifyConfirm: (draftId: string, ip: string | null): LimitRule[] => [
    { zweck: 'code-eingabe', scope: 'draft', key: draftId, limit: 50  },
    { zweck: 'code-eingabe', scope: 'ip',    key: ip,      limit: 100 },
  ],
  /**
   * Weiterleiten und Fortsetzen: eng, das sind Mail-versendende Aktionen.
   *
   * EIGENER Zaehler. Vorher teilte sich das Weiterleiten den Topf `mail` mit
   * den Bestaetigungscodes -- gleicher scope, gleicher key. Ein
   * Fachbereichsleiter, der die Aufnahme zweimal an HR und den Chef schickt
   * (das Normalste der Welt), hatte danach noch EINEN Code frei, ohne je zu
   * ahnen, warum.
   */
  forward: (draftId: string, ip: string | null): LimitRule[] => [
    { zweck: 'weiterleiten', scope: 'draft',   key: draftId, limit: 3 },
    { zweck: 'weiterleiten', scope: 'ip',      key: ip,      limit: 10 },
  ],
  resume: (email: string, ip: string | null): LimitRule[] => [
    { zweck: 'fortsetzen', scope: 'email', key: email, limit: 3  },
    { zweck: 'fortsetzen', scope: 'ip',    key: ip,    limit: 10 },
  ],
  /**
   * Anmeldecode im Headhunter-Onboarding: gleiche Logik wie verifySend. Der
   * Deckel sitzt auf Adresse und IP, mit Fenstern, die zur Codelaufzeit passen.
   * Bei Einladungen geht der Code ohnehin nur an die Einladungsadresse.
   */
  recruiterCode: (email: string, ip: string | null): LimitRule[] => [
    { zweck: 'hh-code-senden', scope: 'email', key: email, limit: 4,  windowSeconds: 15 * 60 },
    { zweck: 'hh-code-senden', scope: 'ip',    key: ip,    limit: 20, windowSeconds: 15 * 60 },
  ],
  /**
   * Code-Eingabe im Headhunter-Onboarding: der harte Zaehler sitzt am Code
   * selbst (fuenf Versuche); das hier bremst nur die Streuung ueber viele Codes.
   */
  recruiterVerify: (email: string, ip: string | null): LimitRule[] => [
    { zweck: 'hh-code-eingabe', scope: 'email', key: email, limit: 30  },
    { zweck: 'hh-code-eingabe', scope: 'ip',    key: ip,    limit: 100 },
  ],
  /** Kundenanmeldung per Code (/anmelden): dieselben Deckel wie bei Headhuntern, eigener Topf. */
  clientCode: (email: string, ip: string | null): LimitRule[] => [
    { zweck: 'kunde-code-senden', scope: 'email', key: email, limit: 4,  windowSeconds: 15 * 60 },
    { zweck: 'kunde-code-senden', scope: 'ip',    key: ip,    limit: 20, windowSeconds: 15 * 60 },
  ],
  clientVerify: (email: string, ip: string | null): LimitRule[] => [
    { zweck: 'kunde-code-eingabe', scope: 'email', key: email, limit: 30  },
    { zweck: 'kunde-code-eingabe', scope: 'ip',    key: ip,    limit: 100 },
  ],
  /**
   * Öffentlicher Headhunter-Link (/…?via=kennung): Öffnen zählt einen Aufruf.
   * Großzügig wie beim Öffnen eines Aufnahme-Links; die Grenze schützt nur den Zähler.
   */
  recruiterLink: (ip: string | null, key: string): LimitRule[] => [
    { zweck: 'hh-link', scope: 'ip',   key: ip,  limit: 30  },
    { zweck: 'hh-link', scope: 'link', key: key, limit: 600 },
  ],
  /** Impressum lesen: Firecrawl und KI kosten Geld; ein Vorgang braucht das ein-, zweimal. */
  recruiterEnrich: (caseId: string, ip: string | null): LimitRule[] => [
    { zweck: 'hh-impressum', scope: 'draft', key: caseId, limit: 6  },
    { zweck: 'hh-impressum', scope: 'ip',    key: ip,     limit: 20 },
  ],
} as const;
