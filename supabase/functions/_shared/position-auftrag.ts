// deno-lint-ignore-file no-explicit-any
// Auftrag einer Stelle aus dem Rahmenvertrag (05.12.2026, Marko/Luca).
//
// Kunden mit Rahmenvertrag reichen Stellen im Dashboard ein. Ihr Paket stand dabei nur vorläufig in
// jobs.intake_payload.commercial (der Browser darf commercial_mandates nicht schreiben). Ohne Auftrag zeigte die
// Freigabe die 20 % der Standardvorlage, und die Besetzung rechnete nach Core (fallbackSnapshot). Hier entsteht der
// Auftrag wie im Link-Weg unter einem bestehenden Rahmenvertrag (intake-submit, Zweig unterRahmenvertrag):
//   - Paket des Rahmenvertrags mit DESSEN Preis-Abbild (fest vereinbart, keine stille Preisänderung);
//   - hat der Kunde beim Einreichen ein teureres Paket nur für diese Stelle gewählt (Upgrade), dieses Paket in der
//     aktuellen Fassung; ein günstigeres zählt nie (kein Downgrade, auch wenn es im Browser so stünde);
//   - angenommen mit der Bestellung (ordered_*), keine Unterschrift nötig; Bestätigung des Kunden = sein Einreichen.
// Aufruf nur durch Admins: Vorschau beim Öffnen der Freigabe, Anlegen beim Klick auf „Freigeben“.
//
// Reine Teile (Paketwahl, Antwort) sind ohne Datenbank testbar: src/lib/positionAuftrag.test.ts.
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { contentHash } from './tokens.ts';
import { auftragsvorlageFassung, unterRahmenvertrag } from './contracting-mandat.ts';
import type { FailureReason } from './http.ts';

/** Fehler mit Grund; client-tasks übersetzt ihn in die übliche Antwort (eigene Klasse, damit die Datei testbar bleibt). */
export class AuftragFehler extends Error {
  constructor(public reason: FailureReason, message: string) { super(message); }
}

export type Zustand = 'vorhanden' | 'vorschau' | 'angelegt' | 'ohne_rahmenvertrag';

export interface PaketZeile {
  package_key: string; version: number; public_name: string; summary?: string | null; bullets?: unknown;
  client_fee_pct: number | string; continuity_days: number | null; payment_terms_days: number;
  recruiter_initial_pct: number | string; recruiter_retention_pct: number | string; matchunt_pct: number | string;
  research_bounty_pct: number | string; matchunt_on_claim_pct: number | string; research_max_active_days: number | null;
  claim_notice_days: number; eligible_claim_categories?: unknown; excluded_claim_categories?: unknown;
}

/** Preis-Abbild aus einer Paketzeile, gleiche Form wie intake-submit (pricingSnapshot). */
export function preisAbbild(pkg: PaketZeile, jetzt: string) {
  return {
    packageKey: pkg.package_key,
    packageVersion: pkg.version,
    publicName: pkg.public_name,
    clientFeePct: Number(pkg.client_fee_pct),
    continuityDays: pkg.continuity_days,
    recruiterInitialPct: Number(pkg.recruiter_initial_pct),
    recruiterRetentionPct: Number(pkg.recruiter_retention_pct),
    matchuntPct: Number(pkg.matchunt_pct),
    researchBountyPct: Number(pkg.research_bounty_pct),
    matchuntOnClaimPct: Number(pkg.matchunt_on_claim_pct),
    researchMaxActiveDays: pkg.research_max_active_days,
    claimNoticeDays: pkg.claim_notice_days,
    eligibleClaimCategories: pkg.eligible_claim_categories ?? [],
    excludedClaimCategories: pkg.excluded_claim_categories ?? [],
    capturedAt: jetzt,
  };
}

/**
 * Welches Paket gilt: das des Rahmenvertrags, außer der Kunde hat für diese Stelle ein teureres gewählt.
 * `gewuenscht` ist die aktive Zeile des beim Einreichen gewählten Pakets (oder null).
 */
export function paketWahl(rahmenPct: number, rahmenKey: string, gewuenscht: { package_key: string; client_fee_pct: number | string } | null) {
  if (!gewuenscht || gewuenscht.package_key === rahmenKey) return { upgrade: false };
  return Number(gewuenscht.client_fee_pct) > rahmenPct ? { upgrade: true } : { upgrade: false, abgelehnt: gewuenscht.package_key };
}

/** Antwort an die Freigabe aus einem Preis-Abbild. */
export function antwortAus(zustand: Zustand, snap: any, extra: {
  mandateId?: string | null; mandateNumber?: string | null; agreementNumber?: string | null; upgrade?: boolean;
  rahmenPaket?: { publicName: string; clientFeePct: number } | null; bestaetigtAm?: string | null; grund?: string | null;
} = {}) {
  return {
    zustand,
    mandateId: extra.mandateId ?? null,
    mandateNumber: extra.mandateNumber ?? null,
    agreementNumber: extra.agreementNumber ?? null,
    packageKey: snap?.packageKey ?? null,
    publicName: snap?.publicName ?? null,
    clientFeePct: snap?.clientFeePct != null ? Number(snap.clientFeePct) : null,
    recruiterInitialPct: snap?.recruiterInitialPct != null ? Number(snap.recruiterInitialPct) : null,
    recruiterRetentionPct: snap?.recruiterRetentionPct != null ? Number(snap.recruiterRetentionPct) : null,
    matchuntPct: snap?.matchuntPct != null ? Number(snap.matchuntPct) : null,
    continuityDays: snap?.continuityDays ?? null,
    upgrade: !!extra.upgrade,
    rahmenPaket: extra.rahmenPaket ?? null,
    bestaetigtAm: extra.bestaetigtAm ?? null,
    grund: extra.grund ?? null,
  };
}

const ohne = (grund: string) => antwortAus('ohne_rahmenvertrag', null, { grund });

async function pruefeAdmin(db: SupabaseClient, userId: string) {
  const { data } = await db.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin').maybeSingle();
  if (!data) throw new AuftragFehler('not_allowed', 'Nur für Matchunt-Admins.');
}

/** Aktiver Rahmenvertrag mit Paket für die Stelle: der beim Einreichen genannte, sonst der der Firma/des Kunden. */
async function rahmenFuer(db: SupabaseClient, job: any, gewaehltId: string | null) {
  const cols = 'id, agreement_number, status, template_version, package_key, package_version, pricing_snapshot, pricing_snapshot_sha256, organization_id, client_user_id';
  const passt = (r: any) => r && r.status === 'active' && r.package_key && r.pricing_snapshot
    && ((job.organization_id && r.organization_id === job.organization_id) || (job.client_id && r.client_user_id === job.client_id));
  if (gewaehltId) {
    const { data } = await db.from('client_framework_agreements').select(cols).eq('id', gewaehltId).maybeSingle();
    if (passt(data)) return data as any;
  }
  const filter = [job.organization_id ? `organization_id.eq.${job.organization_id}` : null, job.client_id ? `client_user_id.eq.${job.client_id}` : null].filter(Boolean).join(',');
  if (!filter) return null;
  const { data } = await db.from('client_framework_agreements').select(cols).eq('status', 'active').or(filter);
  const rows = ((data ?? []) as any[]).filter(passt);
  return rows.find((r) => job.organization_id && r.organization_id === job.organization_id) ?? rows[0] ?? null;
}

/**
 * Vorschau (anlegen=false) oder Anlegen (anlegen=true) des Auftrags einer Stelle aus dem Rahmenvertrag.
 * Hat die Stelle schon einen Auftrag, kommt dieser zurück. Nur Festanstellung; Contracting hat seinen eigenen Weg.
 */
export async function positionAuftrag(db: SupabaseClient, userId: string, body: any) {
  await pruefeAdmin(db, userId);
  const jobId = String(body?.jobId ?? '');
  if (!jobId) throw new AuftragFehler('invalid_request', 'Stelle fehlt.');
  const anlegen = body?.anlegen === true;

  const { data: job, error: jErr } = await db.from('jobs')
    .select('id, title, location, employment_type, experience_level, company_name, client_id, organization_id, mandate_id, intake_payload, submitted_at, status')
    .eq('id', jobId).maybeSingle();
  if (jErr) throw new AuftragFehler('internal_error', `Die Stelle konnte nicht gelesen werden: ${jErr.message}`);
  if (!job) throw new AuftragFehler('not_found', 'Stelle nicht gefunden.');
  const j = job as any;

  if (j.mandate_id) {
    const { data: m } = await db.from('commercial_mandates').select('id, mandate_number, pricing_snapshot, client_confirmed_at').eq('id', j.mandate_id).maybeSingle();
    return antwortAus('vorhanden', (m as any)?.pricing_snapshot, { mandateId: j.mandate_id, mandateNumber: (m as any)?.mandate_number, bestaetigtAm: (m as any)?.client_confirmed_at });
  }
  const commercial = (j.intake_payload?.commercial ?? null) as any;
  if (j.employment_type === 'freelance' || commercial?.model === 'contracting') return ohne('Contracting: Konditionen über den Tagessatz.');

  const rv = await rahmenFuer(db, j, commercial?.framework_agreement_id ?? null);
  if (!rv) return ohne('Kein aktiver Rahmenvertrag mit Paket für diesen Kunden.');
  if (!unterRahmenvertrag(rv, 'full-time')) return ohne(`Rahmenvertrag ${rv.agreement_number} deckt diese Stelle nicht ab.`);

  const rahmenPct = Number(rv.pricing_snapshot?.clientFeePct ?? 0);
  const rahmenPaket = { publicName: String(rv.pricing_snapshot?.publicName ?? rv.package_key), clientFeePct: rahmenPct };
  let gewuenscht: PaketZeile | null = null;
  if (commercial?.package_key && commercial.package_key !== rv.package_key) {
    const { data } = await db.from('commercial_packages').select('*').eq('package_key', commercial.package_key).eq('is_active', true)
      .order('version', { ascending: false }).limit(1).maybeSingle();
    gewuenscht = (data as PaketZeile) ?? null;
  }
  const wahl = paketWahl(rahmenPct, rv.package_key, gewuenscht);
  const jetzt = new Date().toISOString();

  // Paketzeile und Preis-Abbild: beim Upgrade das gewählte Paket, sonst das Abbild des Rahmenvertrags
  let pkg: PaketZeile | null;
  let snap: any;
  let sha: string;
  if (wahl.upgrade && gewuenscht) {
    pkg = gewuenscht;
    snap = preisAbbild(pkg, jetzt);
    sha = await contentHash(JSON.stringify(snap));
  } else {
    const { data } = await db.from('commercial_packages').select('*').eq('package_key', rv.package_key)
      .eq('version', Number(rv.package_version ?? rv.pricing_snapshot?.packageVersion ?? 1)).maybeSingle();
    pkg = (data as PaketZeile) ?? null;
    snap = rv.pricing_snapshot;
    sha = rv.pricing_snapshot_sha256 || await contentHash(JSON.stringify(snap));
  }
  if (!pkg) return ohne(`Das Paket ${rv.package_key} ist nicht hinterlegt.`);

  const bestaetigtAm: string = commercial?.confirmed_at ?? j.submitted_at ?? jetzt;
  const extra = { agreementNumber: rv.agreement_number, upgrade: wahl.upgrade, rahmenPaket, bestaetigtAm };
  if (!anlegen) return antwortAus('vorschau', snap, extra);

  // Nicht zweimal: ein angenommener Auftrag für diese Stelle (z. B. Doppelklick) wird wiederverwendet
  const { data: schon } = await db.from('commercial_mandates').select('id, mandate_number, pricing_snapshot')
    .eq('job_id', j.id).eq('status', 'accepted').order('created_at', { ascending: false }).limit(1).maybeSingle();
  let mandat = schon as any;

  if (!mandat) {
    const { data: tpl } = await db.from('contract_templates').select('*').eq('doc_type', 'assignment').eq('language', 'de')
      .eq('version', auftragsvorlageFassung(rv, 'full-time')).maybeSingle();
    if (!tpl) throw new AuftragFehler('conflict', 'Der Vertragstext des Auftrags ist nicht hinterlegt.');
    const werId = commercial?.confirmed_by_user_id ?? j.client_id;
    const { data: wer } = werId ? await db.from('profiles').select('full_name, email').eq('user_id', werId).maybeSingle() : { data: null };
    const email = (wer as any)?.email ?? null;
    if (!email) throw new AuftragFehler('conflict', 'Zum Kunden der Stelle ist keine E-Mail hinterlegt; der Auftrag braucht sie als Nachweis.');
    const name = (wer as any)?.full_name || email;

    const snapshot = {
      captured_at: jetzt,
      quelle: 'dashboard',
      bestaetigung: commercial?.confirmed_at ? 'beim_einreichen' : 'rahmenvertrag',
      package: { key: pkg.package_key, version: pkg.version, name: pkg.public_name, summary: pkg.summary ?? null, bullets: pkg.bullets ?? [] },
      contract: { template_id: (tpl as any).id, doc_type: 'assignment', version: (tpl as any).version, body_md: (tpl as any).body_md ?? null },
      agb: { version: (tpl as any).agb_version, sha256: (tpl as any).agb_sha256 ?? null },
      framework: { id: rv.id, agreement_number: rv.agreement_number, template_version: rv.template_version },
      client: { user_id: j.client_id, organization_id: j.organization_id, company_name: j.company_name, confirmed_by: { user_id: werId, name, email } },
      position: { job_id: j.id, title: j.title, location: j.location ?? null, employment_type: j.employment_type, seniority: j.experience_level ?? null },
      upgrade: wahl.upgrade ? { from: rv.package_key, to: pkg.package_key } : null,
    };

    const { data: neu, error: mErr } = await db.from('commercial_mandates').insert({
      job_id: j.id,
      organization_id: j.organization_id ?? null,
      contract_template_id: (tpl as any).id,
      // fee_percentage und recruiter_fee_percentage setzt der Trigger commercial_mandates_check_pricing aus dem Paket
      fee_basis: 'annual_target_salary',
      payment_terms_days: pkg.payment_terms_days,
      package_key: pkg.package_key,
      package_version: pkg.version,
      pricing_snapshot: snap,
      pricing_snapshot_sha256: sha,
      package_selected_at: bestaetigtAm,
      snapshot,
      snapshot_sha256: await contentHash(JSON.stringify(snapshot)),
      agb_version: (tpl as any).agb_version,
      agb_sha256: (tpl as any).agb_sha256 ?? null,
      client_confirmed_at: bestaetigtAm,
      client_confirmed_name: name,
      client_confirmed_email: email,
      agb_accepted_at: bestaetigtAm,
      framework_agreement_id: rv.id,
      ordered_at: bestaetigtAm,
      ordered_by_name: name,
      ordered_by_email: email,
      order_terms_version: rv.template_version,
      status: 'accepted',
      accepted_at: jetzt,
      signature_status: 'not_required',
    } as any).select('id, mandate_number, pricing_snapshot').single();
    if (mErr) throw new AuftragFehler('conflict', `Der Auftrag konnte nicht angelegt werden: ${mErr.message}`);
    mandat = neu;
  }

  const { error: lErr } = await db.from('jobs').update({
    mandate_id: mandat.id,
    fee_percentage: Number(pkg.client_fee_pct),
    recruiter_fee_percentage: Math.round((Number(pkg.recruiter_initial_pct) + Number(pkg.recruiter_retention_pct)) * 100) / 100,
  }).eq('id', j.id).is('mandate_id', null);
  if (lErr) throw new AuftragFehler('conflict', `Der Auftrag ist angelegt, aber nicht mit der Stelle verknüpft: ${lErr.message}`);

  return antwortAus('angelegt', mandat.pricing_snapshot ?? snap, { ...extra, mandateId: mandat.id, mandateNumber: mandat.mandate_number });
}
