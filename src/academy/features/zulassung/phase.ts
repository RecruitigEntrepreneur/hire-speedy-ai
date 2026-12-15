// Phase der Prüfung für die Übersicht (W26): große Kachel, „Dein Stand“ und „Diese Woche“ lesen alle
// dieselbe Eintrittskarte (academy_eintrittskarte, jüngste Arbeitsprobe) und leiten daraus die Phase ab.
import type { CourseState } from '../../lib/ausbildung';
import type { Eintrittskarte } from './daten';

/** Erst wenn alle Module bestanden sind, fragt die Übersicht die Prüfung überhaupt ab. */
export const alleModuleBestanden = (s: CourseState | null | undefined) =>
  !!s && s.modules_total > 0 && s.modules_passed >= s.modules_total;

/**
 * eintrittskarte: noch keine Arbeitsprobe · laeuft: Frist läuft · abgelaufen: Frist vorbei, nicht abgegeben ·
 * abgegeben: wartet auf Live-Prüfung oder Bescheid · bescheid: die jüngste Arbeitsprobe ist entschieden (W9 übernimmt)
 */
export type Phase = 'eintrittskarte' | 'laeuft' | 'abgelaufen' | 'abgegeben' | 'bescheid';

export function phaseVon(k: Eintrittskarte, jetzt: number): Phase {
  const p = k.arbeitsprobe;
  if (!p) return 'eintrittskarte';
  if (k.bescheid) return 'bescheid';
  if (p.abgegeben_at) return 'abgegeben';
  return new Date(p.due_at).getTime() > jetzt ? 'laeuft' : 'abgelaufen';
}

/** Drei Teile der Eintrittskarte: Modul-Tests, Trainings, Fähigkeiten. Wie viele erfüllt sind und was fehlt. */
export function karteStand(k: Eintrittskarte) {
  const fehlt: string[] = [];
  if (!(k.modul_tests.gesamt > 0 && k.modul_tests.bestanden >= k.modul_tests.gesamt)) fehlt.push('Modul-Tests');
  if (k.trainings.erfuellt < k.trainings.gesamt) fehlt.push('Trainings');
  if (k.faehigkeiten.bestaetigt < k.faehigkeiten.gesamt) fehlt.push('Fähigkeiten');
  return { erfuellt: 3 - fehlt.length, fehlt };
}

/** „Trainings fehlen noch“, „Trainings und Fähigkeiten fehlen noch“ */
export function fehltText(fehlt: string[]) {
  if (fehlt.length === 0) return '';
  const liste = fehlt.length === 1 ? fehlt[0] : `${fehlt.slice(0, -1).join(', ')} und ${fehlt[fehlt.length - 1]}`;
  return `${liste} fehlen noch`;
}

/** Ist die Live-Prüfung schon vorbei? */
export const pruefungVorbei = (b: { starts_at: string; dauer_min: number }, jetzt: number) =>
  new Date(b.starts_at).getTime() + b.dauer_min * 60_000 < jetzt;
