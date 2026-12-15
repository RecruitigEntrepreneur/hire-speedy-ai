import { describe, expect, it } from 'vitest';
import {
  abbruchName, dauerText, groessterVerlust, handlungsbedarf, heuteBerlin, monatName, sortiereKunden,
  tageZwischen, wegSpalten, wegZeilen, zuletztText, type KundeWerte, type Weg,
} from './nutzung';

const kunde = (teil: Partial<KundeWerte>): KundeWerte => ({
  kunde_id: 'k', name: 'Test GmbH', vertrag_at: '2026-11-01', stelle_live_at: '2026-11-02', angesehen_at: null,
  entscheidung_at: null, interview_at: null, angebot_at: null, einstellung_at: null, reaktion_median_std: null,
  ungesehen: 0, aeltestes_ungesehen_at: null, offene_stellen: 1, zuletzt_tag: '2026-11-29', aktive_tage_30: 3, personen: 1,
  ...teil,
});

describe('dauerText', () => {
  it('zeigt Stunden unter einem Tag', () => {
    expect(dauerText(0.2)).toBe('1 Std.');
    expect(dauerText(5.4)).toBe('5 Std.');
  });
  it('zeigt Tage mit einer Nachkommastelle', () => {
    expect(dauerText(57.6)).toBe('2,4 Tage');
    expect(dauerText(24)).toBe('1 Tag');
  });
  it('zeigt einen Strich ohne Wert', () => {
    expect(dauerText(null)).toBe('–');
  });
});

describe('zuletztText', () => {
  it('nennt heute, gestern und Tage', () => {
    expect(zuletztText('2026-11-30', '2026-11-30')).toBe('heute');
    expect(zuletztText('2026-11-29', '2026-11-30')).toBe('gestern');
    expect(zuletztText('2026-11-21', '2026-11-30')).toBe('vor 9 Tagen');
    expect(zuletztText(null, '2026-11-30')).toBe('–');
  });
  it('rechnet über Monatsgrenzen', () => {
    expect(tageZwischen('2026-10-31', '2026-11-02')).toBe(2);
  });
});

describe('heuteBerlin', () => {
  it('nimmt den deutschen Kalendertag', () => {
    expect(heuteBerlin(new Date('2026-11-30T23:30:00Z'))).toBe('2026-12-01');
  });
});

describe('handlungsbedarf', () => {
  const heute = '2026-11-30';
  it('ungesehene Bewerbungen zuerst', () => {
    expect(handlungsbedarf(kunde({ ungesehen: 2 }), heute)).toEqual({ rang: 0, grund: '2 Bewerbungen ungesehen' });
  });
  it('dann fehlender Vertrag und fehlende Stelle', () => {
    expect(handlungsbedarf(kunde({ vertrag_at: null }), heute).grund).toBe('Vertrag fehlt');
    expect(handlungsbedarf(kunde({ stelle_live_at: null }), heute).grund).toBe('noch keine Stelle live');
  });
  it('still mit offener Stelle', () => {
    expect(handlungsbedarf(kunde({ zuletzt_tag: '2026-11-10' }), heute)).toEqual({ rang: 3, grund: 'seit 20 Tagen nicht da' });
  });
  it('sonst läuft es', () => {
    expect(handlungsbedarf(kunde({}), heute).grund).toBe('läuft');
  });
  it('sortiert dringende Firmen nach oben', () => {
    const liste = sortiereKunden([
      kunde({ name: 'Läuft AG' }),
      kunde({ name: 'Wartet GmbH', ungesehen: 1, aeltestes_ungesehen_at: '2026-11-20' }),
      kunde({ name: 'Ohne Vertrag KG', vertrag_at: null }),
    ], heute);
    expect(liste.map((x) => x.kunde.name)).toEqual(['Wartet GmbH', 'Ohne Vertrag KG', 'Läuft AG']);
  });
});

describe('Weg', () => {
  const weg: Weg = {
    rolle: 'kunden',
    quellen: ['direkt', 'linkedin', 'google', 'empfehlung', 'kampagne'],
    schritte: [
      { key: 'begonnen', gesamt: 50, werte: { direkt: 20, linkedin: 15, google: 10, empfehlung: 3, kampagne: 2 } },
      { key: 'abgeschickt', gesamt: 20, werte: { direkt: 8, linkedin: 6, google: 4, empfehlung: 1, kampagne: 1 } },
      { key: 'einstellung', gesamt: 2, werte: { direkt: 1, linkedin: 1, google: 0, empfehlung: 0, kampagne: 0 } },
    ],
  };
  it('fasst seltene Quellen als „Andere“ zusammen', () => {
    expect(wegSpalten(weg)).toEqual(['direkt', 'linkedin', 'google', 'andere']);
    const zeilen = wegZeilen(weg, wegSpalten(weg));
    expect(zeilen[0].werte.andere).toBe(5);
    expect(zeilen[0].name).toBe('Aufnahme begonnen');
  });
  it('rechnet „Weiter“ zum Schritt davor', () => {
    const zeilen = wegZeilen(weg, wegSpalten(weg));
    expect(zeilen.map((z) => z.weiter)).toEqual([null, 40, 10]);
  });
  it('findet den größten Verlust', () => {
    const v = groessterVerlust(wegZeilen(weg, wegSpalten(weg)));
    expect(v?.von.key).toBe('begonnen');
    expect(v?.nach.key).toBe('abgeschickt');
  });
});

describe('Texte', () => {
  it('benennt Abbrüche', () => {
    expect(abbruchName({ bereich: 'aufnahme', schritt: 'stelle', anzahl: 3 })).toBe('Aufnahme · Stelle');
    expect(abbruchName({ bereich: 'headhunter', schritt: 'unterschrift', anzahl: 1 })).toBe('HH-Onboarding · Unterschrift');
  });
  it('benennt Monate', () => {
    expect(monatName('2026-10-01')).toBe('Oktober');
  });
});
