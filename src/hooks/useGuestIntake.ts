import type { Op } from '../../supabase/functions/_shared/aufnahme-ops';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import i18n, { currentLanguage } from '@/i18n';

/**
 * Datenzugriff der login-freien Jobaufnahme.
 *
 * Alles läuft über Edge Functions mit Service-Role — es gibt bewusst keine
 * anon-Policy auf intake_links/intake_drafts. Das ausgelieferte Bundle enthält
 * den anon-Key; ein clientseitiger Filter schützt nichts.
 *
 * Der Entwurfs-Token liegt in sessionStorage: Ein Reload verliert nichts, ein
 * neuer Tab oder der nächste Besucher am selben Rechner beginnt frisch. Wer
 * später weitermachen will, nimmt „Später fortsetzen“ (Link per Mail, dann Code).
 * Er steht nie in der URL-Query — dort landet er in Browserverläufen,
 * Referrer-Headern und Server-Logs.
 */

const STORAGE_PREFIX = 'matchunt.intake.';
/** Marke aus der Code-Bestätigung: Nur dieser Browser darf sich beim Absenden anmelden (client-session-ticket.ts). */
const ticketKey = (draftToken: string | null) => `${STORAGE_PREFIX}ticket.${(draftToken ?? '').slice(0, 16)}`;

/** Fehlertexte, die im Frontend entstehen (clientFunnel: errors.*). Was der Server
 *  als Text liefert, bleibt wie es kommt: er übersetzt anhand von `lang`. */
const errorText = (key: 'generic' | 'notDeployed' | 'connection' | 'unknownLink' | 'fileUnreadable') =>
  i18n.t(`clientFunnel:errors.${key}`);

export type FailureReason =
  | 'invalid_request' | 'not_found' | 'expired' | 'revoked' | 'exhausted'
  | 'rate_limited' | 'not_allowed' | 'conflict' | 'upstream_error'
  | 'not_deployed' | 'internal_error';

export interface IntakeFailure {
  reason: FailureReason;
  message: string;
  missing?: string[];
}

/**
 * Ein Paket, so wie der Kunde es sieht.
 *
 * Was hier NICHT steht, steht auch nicht im Netzwerkverkehr: Recruiter-Anteil,
 * Marge, Einbehalt und Auslobung. Die Funktion liest dafuer die View
 * commercial_packages_public statt der Basistabelle.
 */
export interface IntakePackage {
  key: 'core' | 'continuity_90' | 'continuity_180';
  version: number;
  name: string;
  summary: string;
  bullets: string[];
  fee_percent: number;
  continuity_days: number | null;
  claim_notice_days: number;
  payment_terms_days: number;
}

/** Kurzform fuer den Seitenkopf -- Transparenz ab der ersten Sekunde. */
export interface PackageSummary {
  key: string;
  name: string;
  summary: string;
  fee_percent: number;
  continuity_days: number | null;
  payment_terms_days: number;
}

/** Die einmal vereinbarte Kondition eines Bestandskunden. */
export interface IntakeFrameworkTerms {
  agreement_number: string;
  package_key: string;
  package_version: number;
  fee_percent: number;
  name: string | null;
  continuity_days: number | null;
  agreed_at: string | null;
}

export interface IntakePackageOffer {
  packages: IntakePackage[];
  /** Gesetzt, wenn schon ein Rahmenvertrag gilt -- dann gibt es nichts zu waehlen. */
  framework?: IntakeFrameworkTerms | null;
  suggested_key: string | null;
  selected: { key: string; version: number; selected_at: string } | null;
  agb_url: string;
  notice: string;
  commercial_state: string;
}

export interface IntakeLinkInfo {
  id: string;
  link_type: 'personal' | 'campaign' | 'public';
  label: string;
  owner_name: string | null;
  allow_freemail: boolean;
  prefill: Record<string, string | null>;
  /** Sprache der Einladung (z. B. 'sv'). Vorauswahl, solange die Person nicht selbst gewählt hat. */
  language?: string | null;
}

export interface GuestDraft {
  id: string;
  contract_type: 'full-time' | 'freelance';
  built: Record<string, any> | null;
  answers: Record<string, any> | null;
  dyn: Record<string, any> | null;
  freelance: Record<string, any> | null;
  flexibility: Record<string, any> | null;
  reveal_setup: Record<string, any> | null;
  skill_requirements: any[] | null;
  completeness: number;
  title: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  contact_role: string | null;
  company_name: string | null;
  company_legal_name: string | null;
  company_domain: string | null;
  company_website: string | null;
  company_street: string | null;
  company_postal_code: string | null;
  company_city: string | null;
  company_country: string | null;
  company_vat_id: string | null;
  company_registration_number: string | null;
  company_size: string | null;
  company_industry: string | null;
  billing_email: string | null;
  /** Antwort auf „Wie sind Sie auf uns gekommen?“ (freiwillig; ältere Functions liefern das Feld nicht). */
  herkunft?: string | null;
  herkunft_von?: string | null;
  states: {
    capture: 'started' | 'in_progress' | 'complete';
    identity: 'anonymous' | 'contact_provided' | 'email_verified';
    /** Firmenpruefung. Laeuft nach der E-Mail-Bestaetigung im Hintergrund. */
    company: 'not_checked' | 'checking' | 'verified' | 'needs_review' | 'failed';
    // 'discussion_requested' entsteht seit dem Drei-Paket-Modell nicht mehr,
    // bleibt aber im Typ, weil Bestandsentwuerfe ihn noch tragen koennen.
    commercial: 'not_started' | 'presented' | 'confirmed' | 'discussion_requested' | 'declined';
    review: 'not_submitted' | 'pending_admin' | 'accepted' | 'changes_requested' | 'rejected';
  };
  /** Stand des Vertragslaufs. Null, solange keiner existiert. */
  contract: {
    number: string | null;
    /** Unter bestehendem Rahmenvertrag beauftragt -- keine Unterschrift noetig. */
    ordered?: boolean;
    has_envelope: boolean;
    customer_signed: boolean;
    countersigned: boolean;
    signer_email: string | null;
    signer_name: string | null;
  } | null;
  selected_package_key: 'core' | 'continuity_90' | 'continuity_180' | null;
  selected_package_version: number | null;
  submitted_at: string | null;
  rejection_reason: string | null;
  purge_after: string | null;
}

/** Ein einzelner Aufruf. Fehler kommen als Wert zurück, nicht als Exception —
 *  ein abgelaufener Link ist kein Programmfehler, sondern ein Zustand.
 *  Jeder Aufruf trägt die aktuelle Sprache (`lang`), damit der Server Meldungen
 *  und Mails in der Sprache des Kunden schreiben kann. */
async function call<T>(fn: string, body: Record<string, unknown>): Promise<T | IntakeFailure> {
  try {
    const { data, error } = await supabase.functions.invoke(fn, { body: { ...body, lang: currentLanguage() } });

    // supabase-js verpackt 4xx/5xx in error und legt den Rumpf in
    // error.context — ohne das Auslesen wäre jede Absage "Edge Function
    // returned a non-2xx status code" und der echte Grund unsichtbar.
    if (error) {
      const ctx = (error as any)?.context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const payload = await ctx.json();
          if (payload?.reason) {
            return { reason: payload.reason, message: payload.message ?? errorText('generic'), missing: payload.missing };
          }
        } catch { /* Rumpf nicht lesbar — unten der Sammelfall */ }
      }

      // FunctionsFetchError heißt: der Aufruf kam gar nicht an. In der Praxis
      // ist das fast immer eine noch nicht deployte Function — der Preflight
      // läuft dann in einen 404 und scheitert an CORS. Das als
      // "Verbindungsfehler" zu melden wäre irreführend: es liegt nicht am
      // Netz des Kunden, und erneutes Versuchen hilft nicht.
      if ((error as { name?: string })?.name === 'FunctionsFetchError') {
        return {
          reason: 'not_deployed',
          message: errorText('notDeployed'),
        };
      }
      return { reason: 'internal_error', message: errorText('connection') };
    }

    if (data && typeof data === 'object' && 'reason' in (data as any)) {
      return data as IntakeFailure;
    }
    return data as T;
  } catch {
    return { reason: 'internal_error', message: errorText('connection') };
  }
}

export const isFailure = (value: unknown): value is IntakeFailure =>
  Boolean(value && typeof value === 'object' && 'reason' in (value as Record<string, unknown>));

/** Pseudonym des Browsers für den Funnel. Kein Personenbezug ohne den Entwurf. */
function anonymousId(): string {
  const key = `${STORAGE_PREFIX}anon`;
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

const tokenKey = (linkToken: string) => `${STORAGE_PREFIX}draft.${linkToken.slice(0, 12)}`;

// Nur dieser Tab (27.11.2026, Marko: „jeder Besucher bekommt immer einen frischen Link“). Neuladen behält den Stand,
// ein neuer Tab oder der nächste Besucher am selben Rechner beginnt eine neue Anfrage.
const readStored = (key: string): string | null => {
  try { return sessionStorage.getItem(key); } catch { return null; }
};
const writeStored = (key: string, value: string) => {
  try { sessionStorage.setItem(key, value); } catch { /* privates Fenster */ }
};
// Bis 27.11.2026 lagen Entwurf und Marke im Speicher des ganzen Browsers. Einmal wegräumen, damit niemand
// mehr in einer fremden Anfrage landet.
try {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key && (key.startsWith(`${STORAGE_PREFIX}draft.`) || key.startsWith(`${STORAGE_PREFIX}ticket.`))) localStorage.removeItem(key);
  }
} catch { /* ohne Speicher nichts zu räumen */ }

/** Mitarbeit an einer Aufnahme (26.11.2026): wer bin ich, wen habe ich eingeladen, der Echtzeit-Kanal. */
export interface Mitarbeit {
  ich: { rolle: 'voll' | 'beschreiben'; name: string | null; email: string | null; kuerzel: string; bestaetigt: boolean; zurueckgegeben: boolean };
  helfer: { id: string; name: string; email: string; kuerzel: string; eingeladen_am: string; bestaetigt: boolean; zurueckgegeben_am: string | null; zuletzt: string | null }[];
  einladender: { name: string | null; kuerzel: string } | null;
  live: string;
}

/** Liefert beim Speichern die Änderungen je Antwort (gleichzeitiges Arbeiten). */
export type OpsQuelle = () => { ops: Op[] };
/** Bekommt den Serverstand nach dem Speichern oder Neuladen, samt der eigenen gesendeten Änderungen. */
export type NachStand = (draft: GuestDraft, eigeneOps: Op[]) => void;

export interface GuestIntakeState {
  status: 'loading' | 'ready' | 'failed';
  failure: IntakeFailure | null;
  link: IntakeLinkInfo | null;
  /** Die drei Pakete als Uebersicht im Seitenkopf. Die Auswahl kommt spaeter. */
  packages: PackageSummary[] | null;
  draft: GuestDraft | null;
  draftToken: string | null;
  locked: boolean;
  saving: boolean;
  saveError: string | null;
  lastSavedAt: Date | null;
  mitarbeit: Mitarbeit | null;
}

/**
 * @param linkToken   Token aus /start/:token — beginnt eine neue Aufnahme
 * @param draftToken  Token aus /aufnahme/:token — setzt eine bestehende fort
 */
export function useGuestIntake(linkToken?: string, resumeToken?: string) {
  const [state, setState] = useState<GuestIntakeState>({
    status: 'loading', failure: null, link: null, packages: null,
    draft: null, draftToken: null, locked: false,
    saving: false, saveError: null, lastSavedAt: null, mitarbeit: null,
  });

  const tokenRef = useRef<string | null>(null);
  /** Für welche Token-Kombination bereits geladen wurde. Ein bloßes
   *  boolean-Flag hätte einen Wechsel der Route-Parameter verschluckt: der
   *  Effekt liefe erneut, bräche aber sofort ab, und die Seite zeigte weiter
   *  die alte Aufnahme. */
  const loadedFor = useRef<string | null>(null);

  // ---- Einstieg -----------------------------------------------------------
  useEffect(() => {
    const key = `${linkToken ?? ''}|${resumeToken ?? ''}`;
    if (loadedFor.current === key) return;
    loadedFor.current = key;
    setState((s) => ({ ...s, status: 'loading', failure: null }));

    (async () => {
      // Fortsetzen aus einer Mail hat immer Vorrang.
      const existing = resumeToken ?? (linkToken ? readStored(tokenKey(linkToken)) : null);

      if (existing) {
        const res = await call<{ draft: GuestDraft; link: IntakeLinkInfo | null; packages: PackageSummary[] | null; locked: boolean; mitarbeit?: Mitarbeit }>(
          'intake-draft', { draft_token: existing, action: 'get' },
        );
        if (!isFailure(res)) {
          tokenRef.current = existing;
          if (linkToken) writeStored(tokenKey(linkToken), existing);
          setState((s) => ({
            ...s, status: 'ready', failure: null,
            draft: res.draft, link: res.link, packages: res.packages, draftToken: existing, locked: res.locked,
            mitarbeit: res.mitarbeit ?? null,
          }));
          return;
        }
        // Abgelaufen oder gelöscht: mit einem Link im Rücken beginnen wir neu,
        // ohne einen sind wir am Ende.
        if (!linkToken) {
          setState((s) => ({ ...s, status: 'failed', failure: res }));
          return;
        }
      }

      if (!linkToken) {
        setState((s) => ({
          ...s, status: 'failed',
          failure: { reason: 'not_found', message: errorText('unknownLink') },
        }));
        return;
      }

      const res = await call<{
        link: IntakeLinkInfo; packages: PackageSummary[] | null; draft_token: string; draft: GuestDraft;
      }>('intake-start', { token: linkToken, anonymous_id: anonymousId() });

      if (isFailure(res)) {
        setState((s) => ({ ...s, status: 'failed', failure: res }));
        return;
      }

      tokenRef.current = res.draft_token;
      writeStored(tokenKey(linkToken), res.draft_token);
      setState((s) => ({
        ...s, status: 'ready', failure: null,
        link: res.link, packages: res.packages, draft: res.draft, draftToken: res.draft_token, locked: false,
      }));
    })();
  }, [linkToken, resumeToken]);

  // ---- Autosave -----------------------------------------------------------
  const pending = useRef<Record<string, unknown>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  // Gleichzeitiges Arbeiten (26.11.2026): Die Stelle geht als Änderungen je Antwort raus.
  const opsQuelle = useRef<OpsQuelle | null>(null);
  const nachStand = useRef<NachStand | null>(null);
  const opsOffen = useRef(false);
  const nachholen = useRef(false);
  const verbinde = useCallback((quelle: OpsQuelle | null, nach: NachStand | null) => {
    opsQuelle.current = quelle;
    nachStand.current = nach;
  }, []);

  const holeStand = useCallback(async () => {
    if (!tokenRef.current) return;
    if (inFlight.current) { nachholen.current = true; return; }
    const res = await call<{ draft: GuestDraft; locked: boolean; mitarbeit?: Mitarbeit }>(
      'intake-draft', { draft_token: tokenRef.current, action: 'get' });
    if (isFailure(res)) return;
    if (inFlight.current) { nachholen.current = true; return; }
    nachStand.current?.(res.draft, []);
    setState((s) => ({ ...s, draft: res.draft, locked: res.locked, mitarbeit: res.mitarbeit ?? s.mitarbeit }));
  }, []);

  const flush = useCallback(async () => {
    if (!tokenRef.current || inFlight.current) return;
    const patch = pending.current;
    const ops = opsOffen.current && opsQuelle.current ? opsQuelle.current().ops : [];
    if (Object.keys(patch).length === 0 && ops.length === 0) { opsOffen.current = false; return; }

    pending.current = {};
    opsOffen.current = false;
    inFlight.current = true;
    setState((s) => ({ ...s, saving: true }));

    const res = await call<{ draft: GuestDraft; packages: PackageSummary[] | null; locked: boolean; mitarbeit?: Mitarbeit }>(
      'intake-draft', { draft_token: tokenRef.current, action: 'patch', patch, ...(ops.length ? { ops } : {}) },
    );
    inFlight.current = false;

    if (isFailure(res)) {
      // Nicht schlucken: der Kunde muss erfahren, dass nichts gespeichert wurde.
      // Die Eingaben bleiben in der Warteschlange und gehen beim nächsten
      // Versuch mit.
      pending.current = { ...patch, ...pending.current };
      if (ops.length) opsOffen.current = true;
      setState((s) => ({ ...s, saving: false, saveError: res.message }));
      return;
    }

    nachStand.current?.(res.draft, ops);
    setState((s) => ({
      ...s, saving: false, saveError: null, lastSavedAt: new Date(),
      draft: res.draft, packages: res.packages ?? s.packages, locked: res.locked,
      mitarbeit: res.mitarbeit ?? s.mitarbeit,
    }));
    if (nachholen.current) { nachholen.current = false; void holeStand(); }
    if (Object.keys(pending.current).length || opsOffen.current) void flush();
  }, [holeStand]);

  /** Sammelt Änderungen und schreibt sie gebündelt — 1,2 s nach der letzten
   *  Eingabe. Sofort schreiben hieße ein Aufruf je Tastenanschlag. */
  const save = useCallback((patch: Record<string, unknown>, immediate = false, mitOps = false) => {
    pending.current = { ...pending.current, ...patch };
    if (mitOps) opsOffen.current = true;
    if (timer.current) clearTimeout(timer.current);
    if (immediate) void flush();
    else timer.current = setTimeout(() => { void flush(); }, 1200);
  }, [flush]);

  // Beim Verlassen der Seite noch offene Änderungen wegschreiben.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') void flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  // ---- Aktionen -----------------------------------------------------------
  const withToken = <T,>(fn: string, body: Record<string, unknown>) =>
    call<T>(fn, { ...body, draft_token: tokenRef.current });

  const sendCode = useCallback(
    (email: string) => withToken<{ sent: boolean; masked_email: string; expires_in_minutes: number }>(
      'intake-verify-email', { action: 'send', email }),
    [],
  );

  const confirmCode = useCallback(
    async (code: string) => {
      const res = await withToken<{ verified: boolean; known_company: { name: string } | null; draft: GuestDraft | null; session_ticket?: string | null; mitarbeit?: Mitarbeit | null }>(
        'intake-verify-email', { action: 'confirm', code });
      if (!isFailure(res) && res.draft) setState((s) => ({ ...s, draft: res.draft!, mitarbeit: res.mitarbeit ?? s.mitarbeit }));
      if (!isFailure(res) && res.session_ticket) {
        writeStored(ticketKey(tokenRef.current), res.session_ticket);
      }
      return res;
    },
    [],
  );

  /**
   * Anmelden, bevor der Vertrag aufgeht (Entscheidung 30.10.2026): So landet der Kunde
   * danach im Dashboard, auch wenn er das Fenster schließt. Nie eine andere Sitzung
   * überschreiben, etwa wenn Matchunt in diesem Browser als Admin angemeldet ist.
   * false heißt: Der Zugang kommt per Mail.
   */
  const openSession = useCallback(async (contactEmail: string | null | undefined): Promise<boolean> => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return !!contactEmail && data.session.user.email?.toLowerCase() === contactEmail.toLowerCase();
    const ticket = readStored(ticketKey(tokenRef.current));
    if (!ticket) return false; // ohne Marke (anderer Tab, privates Fenster): Der Zugang kommt per Mail.
    const res = await withToken<{ session: { access_token: string; refresh_token: string } | null }>('client-login', { action: 'draft-session', ticket });
    if (isFailure(res) || !res.session) return false;
    const { error } = await supabase.auth.setSession(res.session);
    return !error;
  }, []);

  const loadPackages = useCallback(
    () => withToken<IntakePackageOffer>('intake-packages', { action: 'get' }),
    [],
  );

  /**
   * Ein Paket waehlen. Das ist das ANGEBOT des Kunden, nicht der
   * Vertragsschluss -- Matchunt nimmt gesondert an. "Individuelle Konditionen
   * anfragen" gibt es nicht mehr: es gibt drei Pakete und keine Verhandlung.
   */
  const selectPackage = useCallback(
    async (packageKey: string) => {
      const res = await withToken<{ ok: boolean; selected: { key: string; version: number; name: string } }>(
        'intake-packages', { action: 'select', package_key: packageKey });
      if (!isFailure(res)) {
        // Auch das gewaehlte Paket mitfuehren, nicht nur den Zustand: die
        // Zusammenfassung zeigt sonst keine Kondition an, waehrend der Kunde
        // dort bestaetigt, "die dargestellten Konditionen" zur Kenntnis
        // genommen zu haben.
        setState((s) => (s.draft
          ? { ...s, draft: {
              ...s.draft,
              selected_package_key: res.selected.key as GuestDraft['selected_package_key'],
              selected_package_version: res.selected.version,
              states: { ...s.draft.states, commercial: 'confirmed' },
            } }
          : s));
      }
      return res;
    },
    [],
  );

  /**
   * Den Vertrag zur Unterschrift geben. Zwei Wege, ein Umschlag: entweder
   * unterschreibt der Absender gleich hier (dann kommt eine sign_url zurueck),
   * oder DocuSign stellt an die benannte Person zu.
   */
  const sendContract = useCallback(
    (args: { self: boolean; name?: string; email?: string }) =>
      withToken<{
        ok: boolean;
        sign_url: string | null;
        signer: { self: boolean; name: string | null; email: string | null } | null;
        documents?: number;
        /** Bereits unterschrieben — dann ist nichts mehr zu tun. */
        customer_signed?: boolean;
      }>('docusign-send', {
        signer_self: args.self,
        signer_name: args.name,
        signer_email: args.email,
      }),
    [],
  );

  /**
   * Den Stand des Umschlags beim SERVER erfragen -- nicht beim Rahmen.
   *
   * BEFUND (09.09.2026): Ob unterschrieben wurde, erfuhr diese Seite bisher
   * ausschliesslich aus dem eingebetteten Rahmen: entweder ueber eine
   * `postMessage` von DocuSign oder ueber unsere Rueckkehrseite darin. Beides
   * setzt voraus, dass das Einbetten ueberhaupt gelingt. Unterschreibt der
   * Kunde in einem EIGENEN Fenster -- der Weg, der ohne CSP auskommt und
   * deshalb ueberall funktioniert --, ist das kein Kindfenster: es kann uns
   * nichts melden, und DocuSigns Rueckkehr landet auf der oeffentlichen
   * Adresse, nicht in diesem Tab. Der Kunde haette unterschrieben und saehe
   * hier weiter "Vertrag wird geladen".
   *
   * `docusign-status` holt denselben Stand aktiv bei DocuSign und schreibt ihn
   * an -- dieselbe Logik wie der Webhook. Damit haengt der Abschluss an
   * keinem Rahmen und an keiner Nachricht mehr.
   */
  const checkSignature = useCallback(
    () => withToken<{
      ok: boolean;
      envelope_status: string | null;
      customer_signed: boolean;
      countersigned: boolean;
      declined: boolean;
      summary: string;
    }>('docusign-status', {}),
    [],
  );

  const submit = useCallback(
    async (signerName: string) => {
      await flush();
      const res = await withToken<{
        ok: boolean; review_state: string; mandate_number: string | null;
        confirmation_sent: boolean; requires_signature: boolean; contracting?: boolean; draft: GuestDraft;
      }>('intake-submit', { accept_terms: true, accept_agb: true, signer_name: signerName });
      if (!isFailure(res) && res.draft) {
        setState((s) => ({ ...s, draft: res.draft, locked: true }));
      }
      return res;
    },
    [flush],
  );

  const forward = useCallback(
    async (toEmail: string, toName: string, message: string, rolle?: 'beschreiben') => {
      const res = await withToken<{ ok: boolean; message: string; mitarbeit?: Mitarbeit }>('intake-forward', {
        to_email: toEmail, to_name: toName, message, ...(rolle ? { rolle } : {}),
      });
      if (!isFailure(res) && res.mitarbeit) setState((s) => ({ ...s, mitarbeit: res.mitarbeit! }));
      return res;
    },
    [],
  );

  /** Einladung an eine Kollegin zurückziehen (nur wer die Aufnahme verantwortet). */
  const zurueckziehen = useCallback(async (tokenId: string) => {
    const res = await withToken<{ ok: boolean; mitarbeit?: Mitarbeit }>('intake-forward', { action: 'zurueckziehen', token_id: tokenId });
    if (!isFailure(res) && res.mitarbeit) setState((s) => ({ ...s, mitarbeit: res.mitarbeit! }));
    return res;
  }, []);

  /** Die eingeladene Kollegin ist fertig: zurück an den Einladenden. */
  const zurueckgeben = useCallback(async () => {
    await flush();
    const res = await withToken<{ ok: boolean; mitarbeit?: Mitarbeit }>('intake-forward', { action: 'zurueckgeben' });
    if (!isFailure(res) && res.mitarbeit) setState((s) => ({ ...s, mitarbeit: res.mitarbeit! }));
    return res;
  }, [flush]);

  const askAi = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await withToken<Record<string, any>>('intake-ai', {
        op: 'questions', payload,
      });
      if (isFailure(res)) throw new Error(res.message);
      return res;
    },
    [],
  );

  /**
   * Firmendaten aus Website und Impressum holen.
   *
   * Ein deutsches Impressum traegt nach Paragraph 5 TMG genau die Angaben, die
   * eine Vereinbarung braucht: vollstaendige Firmierung, Adresse,
   * Handelsregister, USt-IdNr. Der Kunde soll sie bestaetigen, nicht abtippen.
   * Uebernommen wird nichts von selbst -- ermittelt ist nicht bestaetigt.
   */
  const enrichCompany = useCallback(
    async (domain?: string) => {
      // Die Function antwortet mit { success, domain, data: {...} }, der
      // Proxy reicht das unveraendert durch. Ohne Auspacken sah der Block
      // immer leere Felder -- und meldete "kein Impressum gefunden", obwohl
      // die Daten eine Ebene tiefer lagen.
      const res = await withToken<{
        success?: boolean;
        data?: Record<string, unknown>;
        warnings?: { step: string; status?: number; detail?: string }[];
      }>('intake-ai', { op: 'enrich_company', payload: domain ? { domain } : {} });
      if (isFailure(res)) return res;
      if (res.warnings?.length) {
        // Sichtbar machen, statt als "Website gab nichts her" zu verkaufen.
        console.warn('[enrich] Firecrawl-Schritte fehlgeschlagen:', res.warnings);
      }
      return (res.data ?? {}) as {
        name?: string; legal_name?: string; industry?: string;
        street?: string; postal_code?: string; city?: string; country?: string;
        registration_number?: string; vat_id?: string; ceo_name?: string;
        headcount?: number; description?: string;
      };
    },
    [],
  );

  const parseText = useCallback(
    (jobText: string) => withToken<{ success?: boolean; data?: any }>('intake-ai', {
      op: 'parse_text', payload: { jobText },
    }),
    [],
  );

  const parseUrl = useCallback(
    (jobUrl: string) => withToken<{ success?: boolean; data?: any }>('intake-ai', {
      op: 'parse_url', payload: { jobUrl },
    }),
    [],
  );

  /**
   * PDF als base64 durch den Proxy.
   *
   * Der Gast lädt nicht selbst in den Storage: der Bucket erlaubt Uploads nur
   * Angemeldeten, und eine anon-Policy wäre ein offenes Ablageziel im Netz.
   * Die Datei geht durch intake-ai, wird dort mit Service-Role unter einem
   * Pfad abgelegt, den der Browser nicht bestimmt, und nach dem Auslesen
   * wieder entfernt.
   */
  const parsePdf = useCallback(async (file: File) => {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }).catch(() => null);

    if (!base64) {
      return { reason: 'invalid_request', message: errorText('fileUnreadable') } as IntakeFailure;
    }
    return withToken<{ success?: boolean; data?: any }>('intake-ai', {
      op: 'parse_pdf', payload: { file_base64: base64, file_name: file.name.slice(0, 120) },
    });
  }, []);

  /**
   * Firmenangaben ergaenzen und sofort neu pruefen lassen.
   *
   * Vorher lief die Firmenpruefung nur einmal still nach der E-Mail-
   * Bestaetigung; ein Befund erreichte den Kunden nie, der Vertrag wurde
   * spaeter angehalten (Live-Test 24.09.2026). Jetzt: speichern, pruefen,
   * Ergebnis zurueck -- in einem Zug.
   */
  const recheckCompany = useCallback(
    async (patch: Record<string, unknown>) => {
      pending.current = { ...pending.current, ...patch };
      if (timer.current) clearTimeout(timer.current);
      await flush();
      const res = await withToken<{
        draft: GuestDraft; packages: PackageSummary[] | null; locked: boolean;
        company: { state: GuestDraft['states']['company']; critical_fields: string[] };
      }>('intake-draft', { action: 'recheck_company' });
      if (!isFailure(res)) setState((s) => ({ ...s, draft: res.draft, packages: res.packages ?? s.packages }));
      return res;
    },
    [flush],
  );

  /** Den Entwurf neu holen -- etwa um das Ergebnis der Firmenpruefung abzuwarten. */
  const refreshDraft = useCallback(async () => {
    const res = await withToken<{ draft: GuestDraft; packages: PackageSummary[] | null; locked: boolean }>(
      'intake-draft', { action: 'get' });
    if (!isFailure(res)) setState((s) => ({ ...s, draft: res.draft, locked: res.locked }));
    return res;
  }, []);

  return { state, save, flush, sendCode, confirmCode, openSession, loadPackages, selectPackage, sendContract, checkSignature, submit, forward, askAi, parseText, parseUrl, parsePdf, enrichCompany, recheckCompany, refreshDraft, verbinde, holeStand, zurueckziehen, zurueckgeben };
}

/** „Später fortsetzen" per Mail — braucht keinen Entwurfs-Token. */
export async function requestResumeLink(email: string) {
  return call<{ ok: boolean; message: string }>('intake-resume', { email });
}
