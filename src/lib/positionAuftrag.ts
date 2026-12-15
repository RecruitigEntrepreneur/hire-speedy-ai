// Auftrag einer Stelle aus dem Rahmenvertrag (05.12.2026, Marko/Luca).
//
// Kunden mit Rahmenvertrag reichen Stellen im Dashboard ein; ihr Paket (oder ein Upgrade nur für diese Stelle,
// nie günstiger) stand bisher nur vorläufig in jobs.intake_payload.commercial. Das Freigabe-Fenster zeigte deshalb
// die 20 % der Standardvorlage, und die Besetzung rechnete nach Core. Jetzt legt der Server bei der Freigabe den
// Auftrag aus dem Rahmenvertrag an (Edge Function client-tasks, Aktion position_auftrag); vorher zeigt er dieselben
// Konditionen als Vorschau.
import { supabase } from '@/integrations/supabase/client';

export interface PositionAuftrag {
  /** vorhanden: Stelle hat schon einen Auftrag · vorschau: würde so angelegt · angelegt: eben angelegt ·
   *  ohne_rahmenvertrag: kein aktiver Rahmenvertrag mit Paket (dann gelten die Regler wie bisher) */
  zustand: 'vorhanden' | 'vorschau' | 'angelegt' | 'ohne_rahmenvertrag';
  mandateId: string | null;
  mandateNumber: string | null;
  agreementNumber: string | null;
  packageKey: string | null;
  publicName: string | null;
  clientFeePct: number | null;
  recruiterInitialPct: number | null;
  recruiterRetentionPct: number | null;
  matchuntPct: number | null;
  continuityDays: number | null;
  /** Teureres Paket als im Rahmenvertrag, nur für diese Stelle */
  upgrade: boolean;
  /** Paket des Rahmenvertrags (für den Hinweis beim Upgrade) */
  rahmenPaket: { publicName: string; clientFeePct: number } | null;
  /** Wann der Kunde die Kondition beim Einreichen bestätigt hat */
  bestaetigtAm: string | null;
  /** Warum kein Auftrag aus dem Rahmenvertrag (bei ohne_rahmenvertrag) */
  grund: string | null;
}

async function errText(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === 'function') {
    try { const b = await ctx.clone().json(); if (b?.message) return String(b.message); } catch { /* weiter */ }
  }
  return error instanceof Error ? error.message : 'Der Auftrag konnte nicht ermittelt werden.';
}

/** Konditionen der Stelle aus dem Rahmenvertrag; mit anlegen=true wird der Auftrag angelegt und verknüpft. */
export async function positionAuftrag(jobId: string, anlegen = false): Promise<PositionAuftrag> {
  const { data, error } = await supabase.functions.invoke('client-tasks', { body: { action: 'position_auftrag', jobId, anlegen } });
  if (error) throw new Error(await errText(error));
  return data as PositionAuftrag;
}

/** Headhunter-Anteil gesamt (sofort + nach der Bindungsfrist), wie in jobs.recruiter_fee_percentage. */
export const recruiterGesamt = (a: Pick<PositionAuftrag, 'recruiterInitialPct' | 'recruiterRetentionPct'>) =>
  Math.round(((a.recruiterInitialPct ?? 0) + (a.recruiterRetentionPct ?? 0)) * 100) / 100;
