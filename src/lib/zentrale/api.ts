import { supabase } from '@/integrations/supabase/client';
import type { KennzahlKey, Quelle, Zahlen } from './kennzahlen';

/** Zentrale: Lesen und Schreiben. Tabellen und Funktionen aus Migration 20261209100000_zentrale. */

// Neue Tabellen und Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tabelle = (name: string) => (supabase.from as any)(name);

export interface ZahlenStand { zahlen: Zahlen; stand: string; crmStand: string | null }

function lege(z: Zahlen, tag: string, key: KennzahlKey, quelle: Quelle, wert: number) {
  const t = (z[tag] ??= {});
  const k = (t[key] ??= {});
  k[quelle] = (k[quelle] ?? 0) + wert;
}

export async function ladeZahlen(von: string, bis: string, tests: boolean): Promise<ZahlenStand> {
  const [plattform, eintraege] = await Promise.all([
    rpc('admin_zentrale_zahlen', { p_von: von, p_bis: bis, p_tests: tests }),
    tabelle('zentrale_eintraege').select('tag, kennzahl, quelle, wert, updated_at').gte('tag', von).lte('tag', bis),
  ]);
  if (plattform.error) throw new Error(plattform.error.message);
  if (eintraege.error) throw new Error(eintraege.error.message);
  const z: Zahlen = {};
  const p = plattform.data as { stand: string; zeilen: { tag: string; kennzahl: KennzahlKey; wert: number }[] };
  for (const r of p.zeilen ?? []) lege(z, r.tag, r.kennzahl, 'plattform', Number(r.wert));
  let crmStand: string | null = null;
  for (const r of (eintraege.data ?? []) as { tag: string; kennzahl: KennzahlKey; quelle: Quelle; wert: number; updated_at: string }[]) {
    lege(z, r.tag, r.kennzahl, r.quelle, Number(r.wert));
    if (r.quelle === 'crm' && (!crmStand || r.updated_at > crmStand)) crmStand = r.updated_at;
  }
  return { zahlen: z, stand: p.stand, crmStand };
}

export async function zaehle(tag: string, key: KennzahlKey, delta: number, setzen = false) {
  const { error } = await rpc('admin_zentrale_zaehlen', { p_tag: tag, p_kennzahl: key, p_delta: delta, p_setzen: setzen });
  if (error) throw new Error(error.message);
}

// --- Offene Vorgänge ---------------------------------------------------------------
export interface Offen { art: string; anzahl: number; seit: string | null }
export async function ladeOffen(): Promise<Offen[]> {
  const { data, error } = await rpc('admin_zentrale_offen');
  if (error) throw new Error(error.message);
  return (data ?? []) as Offen[];
}

// --- Aufgaben ------------------------------------------------------------------------
export interface Aufgabe {
  id: string; titel: string; notiz: string | null; faellig_am: string | null;
  zustand: 'offen' | 'wartet' | 'erledigt'; wartet_auf: string | null; quelle: string; erledigt_am: string | null; created_at: string;
}
export async function ladeAufgaben(): Promise<Aufgabe[]> {
  const { data, error } = await tabelle('zentrale_aufgaben').select('*').order('faellig_am', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true }).limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as Aufgabe[];
}
export async function legeAufgabeAn(a: { titel: string; notiz?: string | null; faellig_am?: string | null; zustand?: Aufgabe['zustand']; wartet_auf?: string | null; quelle?: string }) {
  const { data: nutzer } = await supabase.auth.getUser();
  const { error } = await tabelle('zentrale_aufgaben').insert({ ...a, titel: a.titel.trim(), angelegt_von: nutzer.user?.id ?? null });
  if (error) throw new Error(error.message);
}
export async function aendereAufgabe(id: string, a: Partial<Pick<Aufgabe, 'titel' | 'notiz' | 'faellig_am' | 'zustand' | 'wartet_auf'>>) {
  const patch: Record<string, unknown> = { ...a, updated_at: new Date().toISOString() };
  if (a.zustand) patch.erledigt_am = a.zustand === 'erledigt' ? new Date().toISOString() : null;
  const { error } = await tabelle('zentrale_aufgaben').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}
export async function loescheAufgabe(id: string) {
  const { error } = await tabelle('zentrale_aufgaben').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Meilensteine ----------------------------------------------------------------------
export type MeilensteinZustand = 'offen' | 'laeuft' | 'gesperrt' | 'erledigt';
export async function ladeMeilensteine(): Promise<Record<string, { zustand: MeilensteinZustand; notiz: string | null }>> {
  const { data, error } = await tabelle('zentrale_meilensteine').select('schluessel, zustand, notiz');
  if (error) throw new Error(error.message);
  return Object.fromEntries(((data ?? []) as { schluessel: string; zustand: MeilensteinZustand; notiz: string | null }[]).map((m) => [m.schluessel, m]));
}
export async function setzeMeilenstein(schluessel: string, zustand: MeilensteinZustand) {
  const { error } = await tabelle('zentrale_meilensteine').upsert({ schluessel, zustand, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
