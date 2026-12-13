// W17 · Frag die Akademie: Daten (Migration 20261210150300_academy_fragen.sql).
// Version 1 ohne Sprachmodell: academy_frag gibt die drei passendsten Absätze aus Lektionen und
// Vorlagen zurück, mit Quelle. Während eines offenen Modultests lehnt der Server ab.
import type { PublicQuestion } from '../../lib/ausbildung';
import { db, unwrap } from '../../lib/gruppe';

export interface Absatz {
  id: number;
  lesson_id: string;
  nummer: string;
  lektion: string;
  art: 'lektion' | 'vorlage';
  vorlage: string | null;
  abschnitt: string | null;
  text: string;
  /** Modul der Quelle ist für die Person noch zu (Üben geht dann noch nicht) */
  gesperrt: boolean;
}
export interface Antwort {
  frage: string;
  absaetze: Absatz[];
  /** Später: true, wenn eine Edge Function die Antwort aus genau diesen Absätzen formuliert hat. */
  ki: boolean;
}
export type Uebung = PublicQuestion & { lesson_id: string; lektion: string };

export const MODULTEST_AUS = 'Während des Modultests ist die Hilfe aus.';

export async function frag(frage: string): Promise<Antwort> {
  // KI-Stelle (◆ erst nach Entscheidung): Hier kann später zusätzlich eine Edge Function
  // „academy-frag-ki“ aufgerufen werden. Sie bekommt NUR die Frage und antwort.absaetze, formuliert eine
  // kurze Antwort mit Pflichtquelle je Aussage und wird als „von KI formuliert“ gekennzeichnet.
  // Sie bewertet nichts und schaltet nichts frei; im Modultest bleibt sie aus (der Server prüft das).
  return unwrap<Antwort>(await db.rpc('academy_frag', { p_frage: frage }));
}

export async function uebungHolen(lessonId: string, frage: string): Promise<Uebung> {
  return unwrap<Uebung>(await db.rpc('academy_frag_ueben', { p_lesson: lessonId, p_frage: frage }));
}

/** Daumen hoch oder runter. Gibt die ID zurück, damit ein Umentscheiden dieselbe Zeile ändert. */
export async function rueckmeldung(frage: string, absatzIds: number[], hilfreich: boolean, id?: string): Promise<string> {
  if (id) {
    const { error } = await db.from('academy_frag_feedback').update({ hilfreich }).eq('id', id);
    if (error) throw new Error(error.message);
    return id;
  }
  const { data, error } = await db.from('academy_frag_feedback')
    .insert({ frage: frage.slice(0, 500), absatz_ids: absatzIds, hilfreich }).select('id').single();
  if (error) throw new Error(error.message);
  return data.id as string;
}
