// Demo buchen (Sektion DT4) – Fassung der App (vom Übernahme-Skript geschrieben, im Labor: Beispielzeiten).
// Fragt die Function demo-termin: freie Zeiten aus dem Kalender des Gastgebers (Admin › Demo-Termine), Buchen legt den
// Termin mit Teams-Link in seinem Kalender an, die Firma bekommt die Einladung.
import { supabase } from '@/integrations/supabase/client';

/** Ein Tag mit freien Startzeiten (ISO). tag = Datum in Berlin, YYYY-MM-DD. */
export interface DemoTag { tag: string; zeiten: string[] }
export interface DemoZeiten { verbunden: boolean; dauer: number; tage: DemoTag[] }
/** art „headhunter“ (HD14, 03.12.2026): ohne Firma, mit Fachgebiet; die Bestätigung kommt in der Du-Form. */
export interface DemoBuchung { art?: 'kunde' | 'headhunter'; start: string; name: string; firma?: string; email: string; telefon?: string; stelle?: string; fach?: string; website?: string; lang?: string }
export type DemoErgebnis = { ok: true } | { ok: false; meldung: string; feld?: string; tage?: DemoTag[] };

export const DEMO_ECHT = true;
const SPAETER = 'Das hat gerade nicht geklappt. Versuchen Sie es gleich noch einmal.';

type Antwortfehler = Error & { feld?: string; tage?: DemoTag[] };

async function rufe<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('demo-termin', { body });
  if (error) {
    const ctx = (error as { context?: unknown }).context;
    const d = ctx instanceof Response ? await ctx.clone().json().catch(() => null) : null;
    const f: Antwortfehler = new Error(typeof d?.message === 'string' ? d.message : SPAETER);
    if (typeof d?.feld === 'string') f.feld = d.feld;
    if (Array.isArray(d?.tage)) f.tage = d.tage;
    throw f;
  }
  return data as T;
}

export async function demoZeiten(): Promise<DemoZeiten | null> {
  return await rufe<DemoZeiten>({ action: 'zeiten' });
}

export async function demoBuchen(b: DemoBuchung): Promise<DemoErgebnis> {
  try {
    await rufe({ action: 'buchen', ...b });
    // Ziel „Demo gebucht“ für Website & Besucher (nur mit Einwilligung, ohne Angaben zur Person).
    void import('@/lib/posthog').then((m) => m.zielMelden('demo_gebucht')).catch(() => undefined);
    return { ok: true };
  } catch (e) {
    const f = e as Antwortfehler;
    return { ok: false, meldung: f.message || SPAETER, feld: f.feld, tage: f.tage };
  }
}
