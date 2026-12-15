import { describe, expect, it } from 'vitest';
import { readClientCvAnswer } from './clientCandidateCv';

describe('readClientCvAnswer', () => {
  it('gibt den Link weiter', () => {
    expect(readClientCvAnswer({ url: 'https://x.supabase.co/storage/v1/object/sign/cv-documents/a.pdf?token=t', fileName: 'CV.pdf' }, null, null))
      .toEqual({ ok: true, url: 'https://x.supabase.co/storage/v1/object/sign/cv-documents/a.pdf?token=t', fileName: 'CV.pdf' });
  });
  it('kein Lebenslauf hinterlegt (404 not_found)', () => {
    expect(readClientCvAnswer(null, 404, { error: 'not_found', reason: 'not_found', message: 'Zu diesem Kandidaten liegt kein Lebenslauf vor.' }))
      .toEqual({ ok: false, reason: 'none' });
  });
  it('nicht erlaubt, Serverfehler oder kaputte Antwort: Fehler', () => {
    expect(readClientCvAnswer(null, 403, { reason: 'not_allowed', message: 'Bitte melden Sie sich an.' })).toEqual({ ok: false, reason: 'failed' });
    expect(readClientCvAnswer(null, 502, { reason: 'upstream_error' })).toEqual({ ok: false, reason: 'failed' });
    expect(readClientCvAnswer(null, 0, null)).toEqual({ ok: false, reason: 'failed' });
    expect(readClientCvAnswer({ url: 'javascript:alert(1)' }, null, null)).toEqual({ ok: false, reason: 'failed' });
    expect(readClientCvAnswer(null, null, null)).toEqual({ ok: false, reason: 'failed' });
  });
});
