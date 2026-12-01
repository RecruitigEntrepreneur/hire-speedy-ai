// Demo-Termine der Website (30.11.2026): reine Werte ohne Datenbank, auch für den Admin (Admin › Demo-Termine).
import { DEFAULT_INTERVIEW_HOURS, type InterviewHoursRules } from './interview-availability.ts';

/** Vorschlag: Mo–Fr 9–12 und 14–17 Uhr, 10 Min Puffer, 12 Std Vorlauf (abends gebucht: ab morgen früh), 30 Tage im Voraus. */
const ZWEI: [string, string][] = [['09:00', '12:00'], ['14:00', '17:00']];

export const DEMO_STANDARD: InterviewHoursRules = {
  ...DEFAULT_INTERVIEW_HOURS,
  weekly: { '1': ZWEI, '2': ZWEI, '3': ZWEI, '4': ZWEI, '5': ZWEI },
  bufferMinutes: 10,
  minNoticeHours: 12,
  horizonDays: 30,
  skipHolidays: true,
  absences: [],
};

/** Erlaubte Dauern (wie in der Tabelle demo_settings). */
export const DEMO_DAUERN = [15, 20, 30, 45, 60] as const;
