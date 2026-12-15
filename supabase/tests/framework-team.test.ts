import { unterzeichnerInsTeam } from '../functions/_shared/framework-activate.ts';
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

const assert = (v: unknown, msg = 'Assertion failed') => { if (!v) throw Error(msg); };
type Row = Record<string, unknown>;

/** Nur was unterzeichnerInsTeam braucht: select mit eq/ilike/is, upsert, update. */
function fixture(tables: Record<string, Row[]>) {
  const db = {
    from: (table: string) => {
      const filters: ((r: Row) => boolean)[] = [];
      let values: Row | null = null;
      const rows = () => (tables[table] ?? []).filter(r => filters.every(f => f(r)));
      const q: Record<string, unknown> = {
        select: () => q,
        eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return q; },
        ilike: (k: string, v: string) => { filters.push(r => String(r[k] ?? '').toLowerCase() === v.toLowerCase()); return q; },
        is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return q; },
        update: (v: Row) => { values = v; return q; },
        upsert: (vs: Row[], opt: { ignoreDuplicates?: boolean }) => {
          const t = (tables[table] ??= []);
          for (const v of vs) {
            const da = t.find(r => r.organization_id === v.organization_id && r.user_id === v.user_id);
            if (!da) t.push(v); else if (!opt.ignoreDuplicates) Object.assign(da, v);
          }
          return Promise.resolve({ error: null });
        },
        maybeSingle: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
        then: (resolve: (r: unknown) => unknown) => {
          if (values) for (const r of rows()) Object.assign(r, values);
          return Promise.resolve({ data: rows(), error: null }).then(resolve);
        },
      };
      return q;
    },
  } as unknown as SupabaseClient;
  return { db, tables };
}

const ORG = 'org-bluewater';
const basis = () => ({
  organizations: [{ id: ORG, owner_id: 'inhaber' }],
  profiles: [{ user_id: 'inhaber', email: 'chef@bluewater.de' }, { user_id: 'hr', email: 'HR@bluewater.de' }],
  organization_members: [] as Row[],
});

Deno.test('Zweite Person der Firma: mit der Gegenzeichnung im Team, Vertragskonto bleibt', async () => {
  const t = { ...basis(), client_framework_agreements: [{ id: 'rv', organization_id: ORG, client_user_id: 'inhaber', customer_signer_email: 'hr@bluewater.de' }] };
  const f = fixture(t);
  await unterzeichnerInsTeam(f.db, t.client_framework_agreements[0]);
  const m = f.tables.organization_members;
  assert(m.length === 1 && m[0].user_id === 'hr' && m[0].role === 'admin' && m[0].status === 'active', JSON.stringify(m));
  assert(t.client_framework_agreements[0].client_user_id === 'inhaber', 'Kundenkonto darf nicht überschrieben werden');
});

Deno.test('Ohne Kundenkonto übernimmt der Unterzeichner den Vertrag', async () => {
  const t = { ...basis(), client_framework_agreements: [{ id: 'rv', organization_id: ORG, client_user_id: null, customer_signer_email: 'hr@bluewater.de' }] };
  const f = fixture(t);
  await unterzeichnerInsTeam(f.db, t.client_framework_agreements[0]);
  assert(t.client_framework_agreements[0].client_user_id === 'hr', 'Unterzeichner nicht nachgetragen');
});

Deno.test('Inhaber und bestehende Mitglieder bleiben unverändert', async () => {
  const t = { ...basis(), client_framework_agreements: [{ id: 'rv', organization_id: ORG, client_user_id: 'inhaber', customer_signer_email: 'hr@bluewater.de' }] };
  t.organization_members.push({ organization_id: ORG, user_id: 'hr', role: 'viewer', status: 'active' });
  const f = fixture(t);
  await unterzeichnerInsTeam(f.db, t.client_framework_agreements[0]);
  const m = f.tables.organization_members;
  assert(m.length === 1 && m[0].role === 'viewer', 'Rolle darf nicht geändert werden, Inhaber nicht als Mitglied');
});

Deno.test('Ohne Firma passiert nichts', async () => {
  const t = { ...basis(), client_framework_agreements: [{ id: 'rv', organization_id: null, client_user_id: null, customer_signer_email: 'hr@bluewater.de' }] };
  const f = fixture(t);
  await unterzeichnerInsTeam(f.db, t.client_framework_agreements[0]);
  assert(f.tables.organization_members.length === 0 && t.client_framework_agreements[0].client_user_id === null);
});
