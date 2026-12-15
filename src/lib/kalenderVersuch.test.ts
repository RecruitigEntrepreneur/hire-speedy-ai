import { describe, expect, it } from 'vitest';
import { versuchOffen } from '@/components/interview/calendar/useCalendarStatus';

// Merker beim Absprung zu Microsoft (03.12.2026, Luca): nur ein frischer Versuch führt zur IT-Erklärung
describe('versuchOffen', () => {
  const jetzt = Date.parse('2026-12-03T21:00:00Z');
  it('frischer Absprung zählt', () => expect(versuchOffen(String(jetzt - 5 * 60_000), jetzt)).toBe(true));
  it('nach 30 Minuten nicht mehr', () => expect(versuchOffen(String(jetzt - 30 * 60_000), jetzt)).toBe(false));
  it('ohne Merker oder mit Unsinn nicht', () => {
    expect(versuchOffen(null, jetzt)).toBe(false);
    expect(versuchOffen('', jetzt)).toBe(false);
    expect(versuchOffen('abc', jetzt)).toBe(false);
  });
  it('Zeit aus der Zukunft nicht', () => expect(versuchOffen(String(jetzt + 60_000), jetzt)).toBe(false));
});
