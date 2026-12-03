import { describe, expect, it } from 'vitest';
import { startTheme } from '@/hooks/useTheme';

describe('Hell oder dunkel beim Öffnen', () => {
  it('ohne eigene Wahl gilt der Standard der Seite – auch wenn eine andere Seite „dunkel“ gespeichert hat (Luca, 03.12.2026)', () => {
    expect(startTheme('light', 'dark', false)).toBe('light');
    expect(startTheme('dark', 'light', false)).toBe('dark');
    expect(startTheme('light', null, false)).toBe('light');
  });

  it('eine echte Wahl gilt überall', () => {
    expect(startTheme('light', 'dark', true)).toBe('dark');
    expect(startTheme('dark', 'light', true)).toBe('light');
  });

  it('unbrauchbare Werte fallen auf den Standard zurück', () => {
    expect(startTheme('light', 'blau', true)).toBe('light');
    expect(startTheme('dark', null, true)).toBe('dark');
  });
});
