import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
let refreshFails = false;
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: async (fn: string) => {
      calls.push(fn);
      if (fn === 'liga_refresh' && refreshFails) return { data: null, error: { message: 'function liga_refresh() does not exist' } };
      return { data: fn === 'liga_me' ? { season: null } : [], error: null };
    },
  },
}));

describe('Liga: vor dem Lesen neu rechnen', () => {
  beforeEach(() => { calls.length = 0; refreshFails = false; vi.resetModules(); });

  it('rechnet vor „Meine Punkte“ und der Tabelle, aber nur einmal je Minute', async () => {
    const { ligaMe, ligaTable } = await import('./liga');
    await Promise.all([ligaMe(null), ligaTable(null)]);
    expect(calls.filter((c) => c === 'liga_refresh')).toHaveLength(1);
    expect(calls.indexOf('liga_refresh')).toBeLessThan(calls.indexOf('liga_me'));
    expect(calls).toContain('liga_table');
  });

  it('nach einer Minute wieder', async () => {
    const { ligaRefresh } = await import('./liga');
    await ligaRefresh(1_000_000);
    await ligaRefresh(1_030_000);
    await ligaRefresh(1_061_000);
    expect(calls.filter((c) => c === 'liga_refresh')).toHaveLength(2);
  });

  it('ein Fehler beim Neurechnen hält das Lesen nicht auf', async () => {
    refreshFails = true;
    const { ligaMe, adminLigaTable } = await import('./liga');
    await expect(ligaMe(null)).resolves.toEqual({ season: null });
    await expect(adminLigaTable('s1')).resolves.toEqual([]);
  });
});
