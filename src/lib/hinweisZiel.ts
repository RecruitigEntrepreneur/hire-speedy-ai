/**
 * Wohin ein Hinweis aus der Glocke führt (15.11.2026, Etappe 1). Eine Liste für Glocke und
 * „Alle ansehen“, bisher gab es zwei verschiedene. Ziel ist immer die Seite, auf der man
 * weitermacht, und wo möglich liegt das passende Fenster gleich offen darüber
 * (Parameter wie ?angebot=1, die die Seite beim Laden auswertet).
 *
 * Die Tabelle `notifications` hat kein Link-Feld: Das Ziel ergibt sich aus Art, related_type und
 * related_id. Angebot, Vertrag, Nachgespräch und Einsatz tragen nur die Kandidaten-ID; welcher
 * Vorgang gemeint ist, sucht die Profilseite dann selbst.
 */

import { supabase } from '@/integrations/supabase/client';
import { hinweisZiel, type HinweisRef } from '../../supabase/functions/_shared/hinweis-ziel';

export { hinweisZiel, type HinweisRef, type HinweisZiel } from '../../supabase/functions/_shared/hinweis-ziel';

type Rolle = string | null | undefined;

/** Pfad zum Hinweis; schlägt bei Einreichungen den Kandidaten nach (Profil statt Prozess-Seite). */
export async function hinweisPfad(n: HinweisRef, rolle: Rolle): Promise<string | null> {
  const ziel = hinweisZiel(n, rolle);
  if (!ziel) return null;
  if ('pfad' in ziel) return ziel.pfad;
  const { data } = await supabase.from('submissions').select('candidate_id').eq('id', ziel.vorgang).maybeSingle();
  const kandidat = (data as { candidate_id?: string | null } | null)?.candidate_id;
  return kandidat ? `/recruiter/candidates/${kandidat}?vorgang=${ziel.vorgang}` : `/recruiter/submissions/${ziel.vorgang}`;
}
