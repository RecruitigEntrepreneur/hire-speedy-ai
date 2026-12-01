import { describe, expect, it } from 'vitest';
import { gzipSync, strFromU8, strToU8 } from 'fflate';
import { adresseOhneToken } from './posthog';
import { abbruchAnteil, aufzeichnungLesen, aufnahmeAdresse, konsolenEintraege, ladezeitUrteil, netzwerkEintraege, seitenName, wutklicks, zusammenfassung } from './nutzungPosthog';
import { deuten } from './einwilligung';

describe('adresseOhneToken – kein Zugangs-Token verlässt den Browser', () => {
  it('ersetzt den Aufnahme-Link durch den Schritt', () => {
    expect(adresseOhneToken('https://matchunt.ai/start/Z6qSgeheim123?quelle=linkedin-nov', 'stelle'))
      .toBe('https://matchunt.ai/aufnahme/stelle?quelle=linkedin-nov');
    expect(adresseOhneToken('https://matchunt.ai/aufnahme/abcDEF987', 'kontakt')).toBe('https://matchunt.ai/aufnahme/kontakt');
  });
  it('lässt feste Aufnahme-Seiten stehen, schwärzt Rückfrage-Tokens', () => {
    expect(adresseOhneToken('https://matchunt.ai/aufnahme/unterschrift-fertig?event=signing_complete')).toBe('https://matchunt.ai/aufnahme/unterschrift-fertig');
    expect(adresseOhneToken('https://matchunt.ai/aufnahme/rueckfrage/geheimerToken')).toBe('https://matchunt.ai/aufnahme/rueckfrage');
  });
  it('schwärzt Kandidaten- und Vertrags-Links', () => {
    expect(adresseOhneToken('https://matchunt.ai/t/lebenslauf/XYZ')).toBe('https://matchunt.ai/t/[token]');
    expect(adresseOhneToken('https://matchunt.ai/angebot/abc123')).toBe('https://matchunt.ai/angebot/[token]');
  });
  it('behält nur erlaubte Parameter', () => {
    expect(adresseOhneToken('https://matchunt.ai/?quelle=google&token=x&email=a@b.de&utm_source=li'))
      .toBe('https://matchunt.ai/?quelle=google&utm_source=li');
    expect(adresseOhneToken('https://matchunt.ai/w/en#abschnitt')).toBe('https://matchunt.ai/w/en');
  });
});

describe('Aufzeichnungen lesen', () => {
  const gz = (o: unknown) => strFromU8(gzipSync(strToU8(JSON.stringify(o))), true);
  it('entpackt gepackte Vollbilder und wählt das längste Fenster', () => {
    const zeilen = [
      JSON.stringify(['w1', { type: 4, timestamp: 1000, data: { href: 'https://matchunt.ai/aufnahme/stelle', width: 1440, height: 900 } }]),
      JSON.stringify(['w1', { type: 2, timestamp: 1001, cv: '2024-10', data: gz({ node: { id: 1 }, initialOffset: { top: 0, left: 0 } }) }]),
      JSON.stringify(['w1', { type: 3, timestamp: 1500, data: { source: 1, positions: [] } }]),
      JSON.stringify(['w2', { type: 4, timestamp: 1200, data: { href: 'x' } }]),
    ].join('\n');
    const { ereignisse, fenster } = aufzeichnungLesen(zeilen);
    expect(fenster).toBe(2);
    expect(ereignisse).toHaveLength(3);
    expect(ereignisse[1].data).toEqual({ node: { id: 1 }, initialOffset: { top: 0, left: 0 } });
    expect(ereignisse[1].cv).toBeUndefined();
  });
  it('findet Wutklicks (drei Klicks binnen einer Sekunde)', () => {
    const klick = (t: number) => ({ type: 3, timestamp: t, data: { source: 2, type: 2 } });
    expect(wutklicks([{ type: 4, timestamp: 0, data: {} }, klick(5000), klick(5300), klick(5600), klick(20000)])).toEqual([6]);
  });
});

describe('Namen und Adressen', () => {
  it('benennt Seiten', () => {
    expect(seitenName('/aufnahme/stelle')).toBe('Stelle');
    expect(seitenName('/')).toBe('Startseite');
    expect(seitenName('/w/en')).toBe('Startseite (en)');
  });
  it('führt vom Abbruch-Schritt zur Seite', () => {
    expect(aufnahmeAdresse('code', 'https://matchunt.ai')).toBe('https://matchunt.ai/aufnahme/start');
    expect(aufnahmeAdresse('stelle', 'https://matchunt.ai')).toBe('https://matchunt.ai/aufnahme/stelle');
  });
});

describe('Einwilligung lesen', () => {
  it('nimmt nur die aktuelle Fassung', () => {
    const roh = encodeURIComponent(JSON.stringify({ id: 'AB12-CD34', fassung: 1, zeit: '2026-12-01T10:00:00Z', zwecke: { statistik: true } }));
    expect(deuten(roh)?.zwecke).toEqual({ statistik: true, verbessern: false, marketing: false });
    expect(deuten(encodeURIComponent(JSON.stringify({ id: 'X', fassung: 99, zeit: '', zwecke: {} })))).toBeNull();
    expect(deuten('kaputt')).toBeNull();
  });
});

describe('Abbruch-Anteil', () => {
  it('teilt Abbrüche durch Sitzungen, nie über 100 %', () => {
    expect(abbruchAnteil({ ausgaenge: 1, sitzungen: 4 })).toBe(25);
    expect(abbruchAnteil({ ausgaenge: 2, sitzungen: 1 })).toBe(100);
    expect(abbruchAnteil({ ausgaenge: 0, sitzungen: 3 })).toBe(0);
  });
  it('ohne gleich gezählte Sitzungen kein Wert (alte Antwort oder Abfrage fehlgeschlagen)', () => {
    expect(abbruchAnteil({ ausgaenge: 2 })).toBeNull();
    expect(abbruchAnteil({ ausgaenge: null, sitzungen: 3 })).toBeNull();
    expect(abbruchAnteil({ ausgaenge: 1, sitzungen: 0 })).toBeNull();
  });
});

describe('Ladezeit-Urteil (Google-Grenzen)', () => {
  it('gut, mittel, langsam nach dem schlechtesten Wert', () => {
    expect(ladezeitUrteil({ lcp: 2100, inp: 120, cls: 0.02, n: 5 })).toBe('gut');
    expect(ladezeitUrteil({ lcp: 3200, inp: 120, cls: 0.02, n: 5 })).toBe('mittel');
    expect(ladezeitUrteil({ lcp: 2100, inp: 650, cls: 0.02, n: 5 })).toBe('langsam');
    expect(ladezeitUrteil({ lcp: null, inp: null, cls: 0.3, n: 2 })).toBe('langsam');
  });
  it('ohne Messung kein Urteil', () => {
    expect(ladezeitUrteil(null)).toBeNull();
    expect(ladezeitUrteil({ lcp: 1000, inp: null, cls: null, n: 0 })).toBeNull();
  });
});

describe('Abspieler: Zusammenfassung, Konsole, Netzwerk', () => {
  const t0 = 1_000_000;
  const ereignisse = [
    { type: 4, timestamp: t0, data: { href: 'https://matchunt.ai/' } },
    { type: 3, timestamp: t0 + 2000, data: { source: 2, type: 2 } },
    { type: 4, timestamp: t0 + 10_000, data: { href: 'https://matchunt.ai/headhunter' } },
    { type: 6, timestamp: t0 + 12_000, data: { plugin: 'rrweb/console@1', payload: { level: 'error', payload: ['Boom'] } } },
    { type: 6, timestamp: t0 + 13_000, data: { plugin: 'rrweb/network@1', payload: { requests: [{ name: 'https://x.supabase.co/functions/v1/demo', method: 'POST', responseStatus: 500, duration: 120 }] } } },
    { type: 3, timestamp: t0 + 30_000, data: { source: 1 } },
  ];
  it('liest Konsole und Netzwerk ohne Inhalte', () => {
    expect(konsolenEintraege(ereignisse)).toEqual([{ sekunde: 12, stufe: 'error', text: 'Boom' }]);
    expect(netzwerkEintraege(ereignisse)[0]).toMatchObject({ methode: 'POST', pfad: 'x.supabase.co/functions/v1/demo', status: 500, dauer: 120 });
  });
  it('fasst Weg, Klicks und Technik zusammen', () => {
    const s = zusammenfassung(ereignisse);
    expect(s[0]).toBe('Weg: Startseite (0:10) → Für Headhunter (0:20).');
    expect(s[1]).toContain('Für Headhunter');
    expect(s.join(' ')).toContain('1 Klick');
    expect(s.join(' ')).toContain('1 Fehlermeldung');
  });
});
