import { describe, expect, it } from 'vitest';
import { sendAnyCode, verifyAnyCode, SIE, type AnmeldeWege } from '../../supabase/functions/_shared/login-any';
import { zielNachAnmeldung } from './clientLogin';

// Eine Anmeldung für alle (13.12.2026): Die Seite /anmelden fragt nur die Adresse ab, der Server wählt den Weg.

class Fehler extends Error { constructor(public reason: string, message: string) { super(message); } }

function welt(konten: { kunden?: string[]; headhunter?: string[] }, fehlerHH?: Fehler) {
  const aufrufe: string[] = [];
  const wege: AnmeldeWege<{ access_token: string }> = {
    findClient: async e => (konten.kunden ?? []).includes(e) ? { id: 'k' } : null,
    findRecruiter: async e => (konten.headhunter ?? []).includes(e) ? { id: 'h' } : null,
    sendClient: async e => { aufrufe.push(`kunde-code:${e}`); return { sent: true, masked_email: 'm', code_length: 6 }; },
    sendRecruiter: async e => { aufrufe.push(`hh-code:${e}`); if (fehlerHH) throw fehlerHH; return { sent: true, masked_email: 'm', code_length: 6 }; },
    verifyClient: async (e, c) => { aufrufe.push(`kunde-pruefen:${e}:${c}`); return { access_token: 'tk' }; },
    verifyRecruiter: async (e, c) => { aufrufe.push(`hh-pruefen:${e}:${c}`); if (fehlerHH) throw fehlerHH; return { access_token: 'th' }; },
    istFehler: (e): e is Fehler => e instanceof Fehler,
    fehler: (reason, message) => new Fehler(reason, message),
  };
  return { wege, aufrufe };
}

describe('gemeinsame Anmeldung: Code anfordern', () => {
  it('Kunde geht über die Kundenanmeldung (Adresse normalisiert)', async () => {
    const { wege, aufrufe } = welt({ kunden: ['luca@firma.de'] });
    await sendAnyCode('  Luca@Firma.de ', wege);
    expect(aufrufe).toEqual(['kunde-code:luca@firma.de']);
  });
  it('reines Headhunter-Konto geht über die Headhunter-Anmeldung', async () => {
    const { wege, aufrufe } = welt({ headhunter: ['danny@kmb.de'] });
    await sendAnyCode('danny@kmb.de', wege);
    expect(aufrufe).toEqual(['hh-code:danny@kmb.de']);
  });
  it('unbekannte Adresse geht über die Kundenanmeldung (antwortet neutral, verrät nichts)', async () => {
    const { wege, aufrufe } = welt({});
    await sendAnyCode('wer@auch.immer', wege);
    expect(aufrufe).toEqual(['kunde-code:wer@auch.immer']);
  });
  it('Konto mit beiden Rollen nimmt die Kundenanmeldung', async () => {
    const { wege, aufrufe } = welt({ kunden: ['beide@x.de'], headhunter: ['beide@x.de'] });
    await sendAnyCode('beide@x.de', wege);
    expect(aufrufe).toEqual(['kunde-code:beide@x.de']);
  });
  it('Meldungen aus dem Headhunter-Weg stehen im Sie', async () => {
    const du = 'Gerade wurden mehrere Codes angefordert. Bitte versuche es in einigen Minuten erneut.';
    const { wege } = welt({ headhunter: ['danny@kmb.de'] }, new Fehler('rate_limited', du));
    await expect(sendAnyCode('danny@kmb.de', wege)).rejects.toMatchObject({ reason: 'rate_limited', message: SIE[du] });
  });
  it('Meldung mit Uhrzeit (ohne Anrede) bleibt wörtlich', async () => {
    const text = 'Gerade wurden mehrere Codes angefordert. Ein neuer Code ist ab 14:30 Uhr möglich. Ein schon erhaltener Code lässt sich weiterhin eintragen.';
    const { wege } = welt({ headhunter: ['danny@kmb.de'] }, new Fehler('rate_limited', text));
    await expect(sendAnyCode('danny@kmb.de', wege)).rejects.toMatchObject({ message: text });
  });
});

describe('gemeinsame Anmeldung: Code prüfen', () => {
  it('Kunde: Sitzung mit Rolle client', async () => {
    const { wege, aufrufe } = welt({ kunden: ['luca@firma.de'] });
    expect(await verifyAnyCode('luca@firma.de', '123 456', wege)).toEqual({ access_token: 'tk', rolle: 'client' });
    expect(aufrufe).toEqual(['kunde-pruefen:luca@firma.de:123456']);
  });
  it('Headhunter: Sitzung mit Rolle recruiter', async () => {
    const { wege } = welt({ headhunter: ['danny@kmb.de'] });
    expect(await verifyAnyCode('Danny@KMB.de', '654321', wege)).toEqual({ access_token: 'th', rolle: 'recruiter' });
  });
  it('falscher Code beim Headhunter: Meldung der Kundenanmeldung', async () => {
    const { wege } = welt({ headhunter: ['danny@kmb.de'] }, new Fehler('invalid_request', 'Der Code ist falsch oder abgelaufen. Fordere einfach einen neuen an.'));
    await expect(verifyAnyCode('danny@kmb.de', '000000', wege)).rejects.toMatchObject({ message: 'Der Code stimmt nicht. Prüfen Sie ihn oder fordern Sie unten einen neuen an.' });
  });
});

describe('Ziel nach der Anmeldung', () => {
  it('nach Rolle, mit erlaubtem next', () => {
    expect(zielNachAnmeldung('client', null)).toBe('/dashboard');
    expect(zielNachAnmeldung('client', '/dashboard/jobs/1')).toBe('/dashboard/jobs/1');
    expect(zielNachAnmeldung('client', '/recruiter/jobs')).toBe('/dashboard');
    expect(zielNachAnmeldung('recruiter', null)).toBe('/recruiter');
    expect(zielNachAnmeldung('recruiter', '/recruiter/jobs/7')).toBe('/recruiter/jobs/7');
    expect(zielNachAnmeldung('recruiter', '/dashboard')).toBe('/recruiter');
    expect(zielNachAnmeldung('admin', '/dashboard')).toBe('/admin');
    expect(zielNachAnmeldung(null, null)).toBe('/dashboard');
  });
});
