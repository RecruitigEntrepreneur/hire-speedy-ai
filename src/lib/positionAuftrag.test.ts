import { describe, expect, it } from 'vitest';
import { AuftragFehler, paketWahl, positionAuftrag, preisAbbild, type PaketZeile } from '../../supabase/functions/_shared/position-auftrag';

// Auftrag aus dem Rahmenvertrag (05.12.2026, Luca): Die nachgestellte Datenbank prüft, was die Migrationen
// prüfen (Agentenbericht): Trigger commercial_mandates_check_pricing, CHECKs zu Bestätigung/Bestellung und die
// Freigabe-Sperre in trg_jobs_guard.

const PAKETE: PaketZeile[] = [
  { package_key: 'core', version: 1, public_name: 'Matchunt Core', client_fee_pct: '20.00', continuity_days: null, payment_terms_days: 14, recruiter_initial_pct: '15.00', recruiter_retention_pct: '0.00', matchunt_pct: '5.00', research_bounty_pct: '0.00', matchunt_on_claim_pct: '5.00', research_max_active_days: null, claim_notice_days: 14 },
  { package_key: 'continuity_90', version: 1, public_name: 'Matchunt Continuity 90', client_fee_pct: '23.00', continuity_days: 90, payment_terms_days: 14, recruiter_initial_pct: '10.00', recruiter_retention_pct: '5.00', matchunt_pct: '8.00', research_bounty_pct: '8.00', matchunt_on_claim_pct: '5.00', research_max_active_days: 60, claim_notice_days: 14 },
  { package_key: 'continuity_180', version: 1, public_name: 'Matchunt Continuity 180', client_fee_pct: '26.00', continuity_days: 180, payment_terms_days: 14, recruiter_initial_pct: '10.00', recruiter_retention_pct: '5.00', matchunt_pct: '11.00', research_bounty_pct: '11.00', matchunt_on_claim_pct: '5.00', research_max_active_days: 90, claim_notice_days: 14 },
].map((p) => ({ ...p, is_active: true }) as PaketZeile);

type Row = Record<string, any>;
function welt(over: { job?: Row; rahmen?: Row | null; admin?: boolean } = {}) {
  const c90 = PAKETE[1];
  const rahmen = over.rahmen === null ? [] : [{
    id: 'rv1', agreement_number: 'RV-2026-001002', status: 'active', template_version: 2, package_key: 'continuity_90', package_version: 1,
    pricing_snapshot: preisAbbild(c90, '2026-09-25T12:00:00Z'), pricing_snapshot_sha256: 'sha-rv', organization_id: 'org1', client_user_id: 'luca', ...(over.rahmen ?? {}),
  }];
  const t: Record<string, Row[]> = {
    user_roles: over.admin === false ? [] : [{ user_id: 'admin1', role: 'admin' }],
    jobs: [{
      id: 'job1', title: 'PTA (m/w/d) Medizinalcannabis', location: 'München', employment_type: 'full-time', experience_level: 'mid', company_name: 'Beispiel Apotheken GmbH',
      client_id: 'luca', organization_id: 'org1', mandate_id: null, submitted_at: '2026-12-05T09:00:00Z', status: 'pending_approval',
      intake_payload: { commercial: { framework_agreement_id: 'rv1', agreement_number: 'RV-2026-001002', package_key: 'continuity_90', upgraded: false, confirmed_at: '2026-12-05T09:00:00Z', confirmed_by_user_id: 'luca' } },
      ...(over.job ?? {}),
    }],
    client_framework_agreements: rahmen,
    commercial_packages: PAKETE as Row[],
    contract_templates: [{ id: 'tpl2', doc_type: 'assignment', language: 'de', version: 2, agb_version: 'AGB-2026-09', agb_sha256: 'agb-sha', body_md: '# Auftragsbestätigung' }],
    profiles: [{ user_id: 'luca', full_name: 'Luca Beispiel', email: 'luca@beispiel.de' }],
    commercial_mandates: [],
  };
  const inserts: Row[] = [];
  let nr = 41;

  // Was die Datenbank beim Anlegen eines Auftrags prüft
  const pruefeAuftrag = (r: Row) => {
    const pkg = PAKETE.find((p) => p.package_key === r.package_key && p.version === r.package_version);
    if (r.package_key && !pkg) throw new Error('FK package');
    if (pkg) {
      const s = r.pricing_snapshot;
      for (const [k, col] of [['clientFeePct', 'client_fee_pct'], ['recruiterInitialPct', 'recruiter_initial_pct'], ['recruiterRetentionPct', 'recruiter_retention_pct'], ['matchuntPct', 'matchunt_pct'], ['researchBountyPct', 'research_bounty_pct']] as const) {
        if (Number(s?.[k]) !== Number((pkg as Row)[col])) throw new Error(`pricing ${k}`);
      }
      r.fee_percentage = Number(pkg.client_fee_pct);
      r.recruiter_fee_percentage = Number(pkg.recruiter_initial_pct) + Number(pkg.recruiter_retention_pct);
    }
    for (const k of ['fee_basis', 'payment_terms_days', 'snapshot', 'snapshot_sha256', 'agb_version']) if (r[k] == null) throw new Error(`NOT NULL ${k}`);
    if (r.client_confirmed_at && (!r.client_confirmed_email || !r.agb_accepted_at)) throw new Error('CHECK confirmed email/agb');
    if (r.status === 'accepted' && !r.client_confirmed_at) throw new Error('CHECK accepted needs confirmed');
    if (r.client_confirmed_at && (!r.pricing_snapshot || !r.pricing_snapshot_sha256 || !r.package_key || !r.package_version)) throw new Error('CHECK confirmed needs pricing');
    if (r.client_confirmed_at && !r.contract_template_id && !r.template_id) throw new Error('CHECK confirmed needs template');
    if (r.ordered_at && (!r.ordered_by_email || !r.framework_agreement_id)) throw new Error('CHECK ordered');
    if (!['not_required', 'pending', 'sent', 'signed', 'declined', 'expired', 'voided'].includes(r.signature_status)) throw new Error('CHECK signature');
    r.mandate_number = `MV-2026-${String(++nr).padStart(6, '0')}`;
    r.id = `m${nr}`;
    r.created_at = new Date().toISOString();
  };

  const from = (table: string) => {
    const st: { eq: [string, unknown][]; is: [string, unknown][]; or: string | null; insert: Row | null; update: Row | null; single: boolean } = { eq: [], is: [], or: null, insert: null, update: null, single: false };
    const passt = (r: Row) => st.eq.every(([k, v]) => r[k] === v) && st.is.every(([k, v]) => (r[k] ?? null) === v)
      && (!st.or || st.or.split(',').some((c) => { const [k, , v] = c.split('.'); return String(r[k]) === v; }));
    const result = () => {
      if (st.insert) {
        if (table === 'commercial_mandates') { const r = { ...st.insert }; pruefeAuftrag(r); t.commercial_mandates.push(r); inserts.push(r); return { data: r, error: null }; }
        return { data: null, error: { message: 'insert nicht nachgestellt' } };
      }
      if (st.update) { for (const r of t[table].filter(passt)) Object.assign(r, st.update); return { data: null, error: null }; }
      const rows = (t[table] ?? []).filter(passt).sort((a, b) => Number(b.version ?? 0) - Number(a.version ?? 0) || String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
      return st.single ? { data: rows[0] ?? null, error: null } : { data: rows, error: null };
    };
    const q: any = new Proxy({}, {
      get(_, p) {
        if (p === 'then') return (res: any, rej: any) => Promise.resolve(result()).then(res, rej);
        if (p === 'eq') return (k: string, v: unknown) => { st.eq.push([k, v]); return q; };
        if (p === 'is') return (k: string, v: unknown) => { st.is.push([k, v]); return q; };
        if (p === 'or') return (f: string) => { st.or = f; return q; };
        if (p === 'insert') return (r: Row) => { st.insert = r; return q; };
        if (p === 'update') return (r: Row) => { st.update = r; return q; };
        if (p === 'maybeSingle' || p === 'single') return () => { st.single = true; return q; };
        return () => q;
      },
    });
    return q;
  };
  return { db: { from } as any, t, inserts };
}

/** Die Freigabe-Sperre aus trg_jobs_guard (status → published) für eine Stelle mit Auftrag. */
function freigabeErlaubt(t: Record<string, Row[]>, job: Row) {
  if (!job.mandate_id) return true;
  const m = t.commercial_mandates.find((x) => x.id === job.mandate_id);
  const rv = t.client_framework_agreements.find((x) => x.id === m?.framework_agreement_id);
  return !!m && m.status === 'accepted' && !!m.pricing_snapshot && !!m.package_key && rv?.status === 'active' && !!m.ordered_at && !!m.ordered_by_email;
}

describe('Auftrag aus dem Rahmenvertrag', () => {
  it('Vorschau für Lucas Stelle: Continuity 90 mit 23 %, nichts angelegt', async () => {
    const w = welt();
    const r = await positionAuftrag(w.db, 'admin1', { jobId: 'job1' });
    expect(r).toMatchObject({ zustand: 'vorschau', agreementNumber: 'RV-2026-001002', packageKey: 'continuity_90', clientFeePct: 23, recruiterInitialPct: 10, recruiterRetentionPct: 5, matchuntPct: 8, continuityDays: 90, upgrade: false, bestaetigtAm: '2026-12-05T09:00:00Z' });
    expect(w.inserts).toHaveLength(0);
  });

  it('Anlegen: Auftrag besteht alle Prüfungen der Datenbank, Stelle verknüpft, Freigabe erlaubt', async () => {
    const w = welt();
    const r = await positionAuftrag(w.db, 'admin1', { jobId: 'job1', anlegen: true });
    expect(r.zustand).toBe('angelegt');
    expect(w.inserts).toHaveLength(1);
    const m = w.inserts[0];
    expect(m).toMatchObject({ job_id: 'job1', framework_agreement_id: 'rv1', package_key: 'continuity_90', status: 'accepted', signature_status: 'not_required', fee_percentage: 23, recruiter_fee_percentage: 15, ordered_by_email: 'luca@beispiel.de', pricing_snapshot_sha256: 'sha-rv' });
    const job = w.t.jobs[0];
    expect(job).toMatchObject({ mandate_id: m.id, fee_percentage: 23, recruiter_fee_percentage: 15 });
    expect(freigabeErlaubt(w.t, job)).toBe(true);
    expect(r.mandateNumber).toBe(m.mandate_number);
  });

  it('Upgrade nur für diese Stelle: Continuity 180 mit 26 %', async () => {
    const w = welt({ job: { intake_payload: { commercial: { framework_agreement_id: 'rv1', package_key: 'continuity_180', upgraded: true, confirmed_at: '2026-12-05T09:00:00Z', confirmed_by_user_id: 'luca' } } } });
    const v = await positionAuftrag(w.db, 'admin1', { jobId: 'job1' });
    expect(v).toMatchObject({ zustand: 'vorschau', packageKey: 'continuity_180', clientFeePct: 26, upgrade: true, rahmenPaket: { publicName: 'Matchunt Continuity 90', clientFeePct: 23 } });
    await positionAuftrag(w.db, 'admin1', { jobId: 'job1', anlegen: true });
    expect(w.inserts[0]).toMatchObject({ package_key: 'continuity_180', fee_percentage: 26 });
    expect(w.t.jobs[0].fee_percentage).toBe(26);
  });

  it('kein Downgrade: ein günstigeres Paket zählt nicht, es bleibt beim Rahmenvertrag', async () => {
    const w = welt({ job: { intake_payload: { commercial: { framework_agreement_id: 'rv1', package_key: 'core', confirmed_at: '2026-12-05T09:00:00Z', confirmed_by_user_id: 'luca' } } } });
    const v = await positionAuftrag(w.db, 'admin1', { jobId: 'job1' });
    expect(v).toMatchObject({ packageKey: 'continuity_90', clientFeePct: 23, upgrade: false });
    expect(paketWahl(23, 'continuity_90', { package_key: 'core', client_fee_pct: '20.00' })).toEqual({ upgrade: false, abgelehnt: 'core' });
  });

  it('ohne Angabe beim Einreichen: Rahmenvertrag der Firma gilt', async () => {
    const w = welt({ job: { intake_payload: {} } });
    const v = await positionAuftrag(w.db, 'admin1', { jobId: 'job1' });
    expect(v).toMatchObject({ zustand: 'vorschau', clientFeePct: 23, bestaetigtAm: '2026-12-05T09:00:00Z' });
  });

  it('Contracting, ohne Rahmenvertrag, fremder Rahmenvertrag: keine Vorschau, die Regler bleiben', async () => {
    expect((await positionAuftrag(welt({ job: { employment_type: 'freelance' } }).db, 'admin1', { jobId: 'job1' })).zustand).toBe('ohne_rahmenvertrag');
    expect((await positionAuftrag(welt({ rahmen: null }).db, 'admin1', { jobId: 'job1' })).zustand).toBe('ohne_rahmenvertrag');
    expect((await positionAuftrag(welt({ rahmen: { organization_id: 'andere', client_user_id: 'jemand' } }).db, 'admin1', { jobId: 'job1' })).zustand).toBe('ohne_rahmenvertrag');
  });

  it('schon ein Auftrag: kommt zurück; doppelt Anlegen legt keinen zweiten an', async () => {
    const w = welt();
    await positionAuftrag(w.db, 'admin1', { jobId: 'job1', anlegen: true });
    expect((await positionAuftrag(w.db, 'admin1', { jobId: 'job1' })).zustand).toBe('vorhanden');
    w.t.jobs[0].mandate_id = null; // Verknüpfung fehlgeschlagen, zweiter Klick
    await positionAuftrag(w.db, 'admin1', { jobId: 'job1', anlegen: true });
    expect(w.inserts).toHaveLength(1);
    expect(w.t.jobs[0].mandate_id).toBe(w.inserts[0].id);
  });

  it('nur Admins', async () => {
    await expect(positionAuftrag(welt({ admin: false }).db, 'luca', { jobId: 'job1' })).rejects.toBeInstanceOf(AuftragFehler);
  });
});
