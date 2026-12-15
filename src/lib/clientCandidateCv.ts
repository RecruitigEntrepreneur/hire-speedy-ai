// Original-Lebenslauf für den Kunden (04.12.2026, Luca): Der Speicher cv-documents ist für Kunden gesperrt, und
// candidates.cv_url bleibt bei neuen Uploads leer (die Datei steht in candidate_documents). Darum war der Knopf
// in der Kandidatenansicht immer ausgegraut. Den Link gibt die Edge Function client-candidate-cv: Sie prüft
// Freigabe und Team, gilt eine Stunde und vermerkt den Abruf im Verlauf des Headhunters.
import { supabase } from '@/integrations/supabase/client';

export type ClientCvResult =
  | { ok: true; url: string; fileName: string }
  | { ok: false; reason: 'none' | 'failed' };

/** Antwort der Function einordnen: Link, kein Lebenslauf oder Fehler (auch „nicht erlaubt“: abgelaufene Anmeldung). */
export function readClientCvAnswer(data: unknown, status: number | null, detail: unknown): ClientCvResult {
  const d = data as { url?: unknown; fileName?: unknown } | null;
  if (status === null && d && typeof d.url === 'string' && d.url.startsWith('https://')) {
    return { ok: true, url: d.url, fileName: typeof d.fileName === 'string' ? d.fileName : '' };
  }
  const reason = (detail as { reason?: unknown } | null)?.reason;
  if (reason === 'not_found') return { ok: false, reason: 'none' };
  return { ok: false, reason: 'failed' };
}

export async function loadClientCv(submissionId: string): Promise<ClientCvResult> {
  try {
    const { data, error } = await supabase.functions.invoke('client-candidate-cv', { body: { submissionId } });
    if (!error) return readClientCvAnswer(data, null, null);
    const ctx = (error as { context?: unknown }).context;
    const detail = ctx instanceof Response ? await ctx.clone().json().catch(() => null) : null;
    return readClientCvAnswer(null, ctx instanceof Response ? ctx.status : 0, detail);
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
