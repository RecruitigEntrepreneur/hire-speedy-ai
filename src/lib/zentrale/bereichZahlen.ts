import { supabase } from '@/integrations/supabase/client';
import { onboardingApi, type StoredOnboarding } from '@/lib/recruiterOnboardingApi';

/**
 * Zahlen für die Übersichten der Bereiche Headhunter und Vermittlung (10.12.2026).
 * Nur Zählungen und kleine Lesungen, nichts wird geändert. Fällt eine aus, steht dort „–“.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tab = (name: string) => (supabase.from as any)(name);
type Z = number | null;
const kopf = { count: 'exact' as const, head: true };

async function zahl(q: PromiseLike<{ count: number | null; error: unknown }>): Promise<Z> {
  try { const r = await q; return r.error ? null : r.count ?? 0; } catch { return null; }
}
async function zeilen<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[] | null> {
  try { const r = await q; return r.error ? null : ((r.data ?? []) as T[]); } catch { return null; }
}

// ---------------------------------------------------------------------------
export interface HeadhunterBereich {
  imOnboarding: Z; inPruefung: Z; aktiv: Z; nachweise: Z;
  saison: { label: string; endet: string } | null; naechsteSaison: string | null; ligaEvents: Z;
  kurse: Z; kurseVeroeffentlicht: Z; mitglieder: Z; einschreibungen: Z;
}

export async function ladeHeadhunterBereich(): Promise<HeadhunterBereich> {
  const heute = new Date().toISOString().slice(0, 10);
  const [faelle, aktiv, nachweise, saisons, ligaEvents, kurse, kurseVeroeffentlicht, mitglieder, einschreibungen] = await Promise.all([
    // Onboarding-Fälle liest nur die Edge Function (wie die Seite „Netzwerk“), nicht der Browser direkt.
    onboardingApi<{ cases: StoredOnboarding[] }>(true, { action: 'list' }).then((r) => r.cases).catch(() => null),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'recruiter')),
    zahl(tab('recruiter_evidence').select('id', kopf).eq('status', 'pending')),
    zeilen<{ label: string; starts_on: string; ends_on: string }>(tab('liga_seasons').select('label, starts_on, ends_on').gte('ends_on', heute).order('starts_on', { ascending: true }).limit(3)),
    zahl(tab('liga_events').select('id', kopf)),
    zahl(tab('academy_courses').select('id', kopf)),
    zahl(tab('academy_courses').select('id', kopf).eq('published', true)),
    zahl(tab('academy_profiles').select('id', kopf)),
    zahl(tab('academy_enrollments').select('id', kopf)),
  ]);
  const offen = faelle?.filter((c) => !c.revoked_at && !c.activated && !['declined', 'voided'].includes(c.state)) ?? null;
  const laufend = saisons?.find((x) => x.starts_on <= heute && x.ends_on >= heute) ?? null;
  const naechste = saisons?.find((x) => x.starts_on > heute) ?? null;
  return {
    imOnboarding: offen ? offen.length : null,
    inPruefung: offen ? offen.filter((c) => c.state === 'review').length : null,
    aktiv, nachweise,
    saison: laufend ? { label: laufend.label, endet: laufend.ends_on } : null,
    naechsteSaison: naechste?.label ?? null, ligaEvents,
    kurse, kurseVeroeffentlicht, mitglieder, einschreibungen,
  };
}

// ---------------------------------------------------------------------------
export interface VermittlungBereich {
  kandidaten: Z; vorstellungen: Z;
  interviews: Z; interviewsHeute: Z; interviewsKommend: Z; interviewsDurchgefuehrt: Z; interviewsOhneErgebnis: Z;
  vorgaenge: Z; vorgaengeRisiko: Z; schnittScore: number | null;
}

export async function ladeVermittlungBereich(): Promise<VermittlungBereich> {
  const jetzt = new Date();
  const tagAnfang = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()).toISOString();
  const tagEnde = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1).toISOString();
  const vor2 = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const [kandidaten, vorstellungen, interviews, interviewsHeute, interviewsKommend, interviewsDurchgefuehrt, interviewsOhneErgebnis, vorgaenge, vorgaengeRisiko, scores] = await Promise.all([
    zahl(tab('candidates').select('id', kopf)),
    zahl(tab('submissions').select('id', kopf).not('submitted_at', 'is', null)),
    zahl(tab('interviews').select('id', kopf)),
    zahl(tab('interviews').select('id', kopf).gte('scheduled_at', tagAnfang).lt('scheduled_at', tagEnde).neq('status', 'cancelled')),
    zahl(tab('interviews').select('id', kopf).gte('scheduled_at', jetzt.toISOString()).neq('status', 'cancelled')),
    zahl(tab('interviews').select('id', kopf).eq('status', 'completed')),
    // Termin vorbei, aber weder durchgeführt noch abgesagt
    zahl(tab('interviews').select('id', kopf).lt('scheduled_at', vor2).in('status', ['scheduled', 'confirmed'])),
    zahl(tab('deal_health').select('id', kopf)),
    zahl(tab('deal_health').select('id', kopf).in('risk_level', ['high', 'critical'])),
    zeilen<{ health_score: number | null }>(tab('deal_health').select('health_score').limit(1000)),
  ]);
  const werte = (scores ?? []).map((s) => Number(s.health_score)).filter((x) => Number.isFinite(x));
  return {
    kandidaten, vorstellungen, interviews, interviewsHeute, interviewsKommend, interviewsDurchgefuehrt, interviewsOhneErgebnis,
    vorgaenge, vorgaengeRisiko, schnittScore: werte.length ? Math.round(werte.reduce((a, b) => a + b, 0) / werte.length) : null,
  };
}

// ---------------------------------------------------------------------------
export interface AuswertungBereich {
  aufnahmen30: Z; demos30: Z;
  feedbackOffen: Z; feedbackNeu: Z; feedbackDringend: Z;
  verdachtOffen: Z; verdachtBestaetigt: Z;
  protokollHeute: Z; protokoll7: Z;
}

export async function ladeAuswertungBereich(): Promise<AuswertungBereich> {
  const vor30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const vor7 = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const offen = ['new', 'in_progress', 'built'];
  const [aufnahmen30, demos30, feedbackOffen, feedbackNeu, feedbackDringend, verdachtOffen, verdachtBestaetigt, protokollHeute, protokoll7] = await Promise.all([
    zahl(tab('intake_drafts').select('id', kopf).gte('created_at', vor30)),
    zahl(tab('demo_bookings').select('id', kopf).gte('created_at', vor30)),
    zahl(tab('product_feedback').select('id', kopf).in('status', offen)),
    zahl(tab('product_feedback').select('id', kopf).eq('status', 'new')),
    zahl(tab('product_feedback').select('id', kopf).in('status', offen).in('priority', ['p0', 'p1'])),
    zahl(tab('fraud_signals').select('id', kopf).in('status', ['pending', 'investigating'])),
    zahl(tab('fraud_signals').select('id', kopf).eq('status', 'confirmed')),
    zahl(tab('activity_logs').select('id', kopf).gte('created_at', heute.toISOString())),
    zahl(tab('activity_logs').select('id', kopf).gte('created_at', vor7)),
  ]);
  return { aufnahmen30, demos30, feedbackOffen, feedbackNeu, feedbackDringend, verdachtOffen, verdachtBestaetigt, protokollHeute, protokoll7 };
}

// ---------------------------------------------------------------------------
export interface SystemBereich {
  zugaenge: Z; kunden: Z; headhunter: Z; admins: Z; unbestaetigt: Z; gesperrt: Z;
  matching: { name: string; version: string | null; geaendert: string | null } | null;
  fachgebiete: Z; fachgebieteAktiv: Z; synonyme: Z; synonymeAktiv: Z;
}

export async function ladeSystemBereich(): Promise<SystemBereich> {
  const [zugaenge, kunden, headhunter, admins, unbestaetigt, gesperrt, matching, fachgebiete, fachgebieteAktiv, synonyme, synonymeAktiv] = await Promise.all([
    zahl(tab('user_roles').select('id', kopf)),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'client')),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'recruiter')),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'admin')),
    zahl(tab('user_roles').select('id', kopf).eq('verified', false)),
    zahl(tab('user_roles').select('id', kopf).eq('status', 'suspended')),
    zeilen<{ name: string; version: string | null; updated_at: string | null }>(tab('matching_config').select('name, version, updated_at').eq('active', true).limit(1)),
    zahl(tab('tech_domains').select('id', kopf)),
    zahl(tab('tech_domains').select('id', kopf).eq('active', true)),
    zahl(tab('skill_synonyms').select('id', kopf)),
    zahl(tab('skill_synonyms').select('id', kopf).eq('active', true)),
  ]);
  const m = matching?.[0];
  return {
    zugaenge, kunden, headhunter, admins, unbestaetigt, gesperrt,
    matching: m ? { name: m.name, version: m.version, geaendert: m.updated_at } : null,
    fachgebiete, fachgebieteAktiv, synonyme, synonymeAktiv,
  };
}

// ---------------------------------------------------------------------------
// Heute (10.12.2026, Variante A „Mein Tag“): Termine heute und Neues seit gestern.
export interface Termin { zeit: string; art: 'interview' | 'demo'; text: string; href: string }
export interface HeuteThemen {
  termine: Termin[] | null;
  neu: { aufnahmen: Z; vorstellungen: Z; kundenKonten: Z; headhunterKonten: Z; feedback: Z };
  saisonEnde: { label: string; endet: string } | null;
}

export async function ladeHeuteThemen(): Promise<HeuteThemen> {
  const jetzt = new Date();
  const tagAnfang = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  const tagEnde = new Date(tagAnfang.getTime() + 86_400_000);
  const gestern = new Date(tagAnfang.getTime() - 86_400_000).toISOString();
  const heute = tagAnfang.toISOString().slice(0, 10);
  const [interviews, demos, aufnahmen, vorstellungen, kundenKonten, headhunterKonten, feedback, saisons] = await Promise.all([
    zeilen<{ id: string; scheduled_at: string; submission: { candidate: { full_name: string | null } | null; job: { title: string | null; company_name: string | null } | null } | null }>(
      tab('interviews').select('id, scheduled_at, submission:submissions(candidate:candidates(full_name), job:jobs(title, company_name))')
        .gte('scheduled_at', tagAnfang.toISOString()).lt('scheduled_at', tagEnde.toISOString()).neq('status', 'cancelled').order('scheduled_at').limit(20)),
    zeilen<{ id: string; starts_at: string; company: string; name: string }>(
      tab('demo_bookings').select('id, starts_at, company, name').eq('status', 'booked')
        .gte('starts_at', tagAnfang.toISOString()).lt('starts_at', tagEnde.toISOString()).order('starts_at').limit(20)),
    zahl(tab('intake_drafts').select('id', kopf).gte('submitted_at', gestern)),
    zahl(tab('submissions').select('id', kopf).gte('submitted_at', gestern)),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'client').gte('created_at', gestern)),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'recruiter').gte('created_at', gestern)),
    zahl(tab('product_feedback').select('id', kopf).gte('created_at', gestern)),
    zeilen<{ label: string; starts_on: string; ends_on: string }>(tab('liga_seasons').select('label, starts_on, ends_on').lte('starts_on', heute).gte('ends_on', heute).limit(1)),
  ]);
  const termine: Termin[] | null = interviews == null && demos == null ? null : [
    ...(interviews ?? []).map((i) => ({
      zeit: i.scheduled_at, art: 'interview' as const, href: '/admin/interviews',
      text: `Interview · ${i.submission?.job?.title ?? 'Stelle'}${i.submission?.job?.company_name ? ` · ${i.submission.job.company_name}` : ''}`,
    })),
    ...(demos ?? []).map((d) => ({ zeit: d.starts_at, art: 'demo' as const, href: '/admin/demo-termine', text: `Demo · ${d.company}` })),
  ].sort((a, b) => a.zeit.localeCompare(b.zeit));
  const s = saisons?.[0];
  return {
    termine,
    neu: { aufnahmen, vorstellungen, kundenKonten, headhunterKonten, feedback },
    saisonEnde: s ? { label: s.label, endet: s.ends_on } : null,
  };
}

// ---------------------------------------------------------------------------
// Plattform-Warnungen wie im Control Center (10.12.2026), aber begrenzt und als Zählung.
export interface PlattformWarnungen { doppelte: Z; stellenOhneAktivitaet: Z; headhunterUnverifiziert: Z; kritisch: Z }

export async function ladePlattformWarnungen(): Promise<PlattformWarnungen> {
  const vor14 = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const [mails, stellenOhneAktivitaet, headhunterUnverifiziert, kritisch] = await Promise.all([
    zeilen<{ email: string | null }>(tab('candidates').select('email').not('email', 'is', null).limit(5000)),
    // Dieselbe Regel wie im Control Center: veröffentlicht und seit 14 Tagen nicht geändert
    zahl(tab('jobs').select('id', kopf).eq('status', 'published').lt('updated_at', vor14)),
    zahl(tab('user_roles').select('id', kopf).eq('role', 'recruiter').eq('verified', false)),
    zahl(tab('deal_health').select('id', kopf).in('risk_level', ['high', 'critical'])),
  ]);
  let doppelte: Z = null;
  if (mails) {
    const zaehler = new Map<string, number>();
    for (const m of mails) { const e = (m.email ?? '').trim().toLowerCase(); if (e) zaehler.set(e, (zaehler.get(e) ?? 0) + 1); }
    doppelte = [...zaehler.values()].filter((n) => n > 1).length;
  }
  return { doppelte, stellenOhneAktivitaet, headhunterUnverifiziert, kritisch };
}
