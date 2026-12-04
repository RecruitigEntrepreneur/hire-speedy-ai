import { describe, expect, it } from 'vitest';
import { alsVorlage, vorlageAusStelle, wieVorlage } from './stelleVorlage';

describe('Stelle aus dem Archiv als Vorlage', () => {
  it('übernimmt alle Antworten als „vorlage“, ohne Ablauf-Stand und Anzeigen-Zitate; Merker bleiben', () => {
    const k = alsVorlage({
      vacancy_reason: { value: 'Wachstum', from: 'answer' },
      salary_band: { value: [42000, 48000], from: 'ad' },
      remote_type__gewaehlt: { value: true, from: 'answer' },
      vacancy_reason__wortlaut: { value: 'laut Anzeige …', from: 'ad' },
      __schritt: { value: 'verguetung', from: 'answer' },
      __weitester: { value: 'kriterien', from: 'answer' },
    });
    expect(k).toEqual({
      vacancy_reason: { value: 'Wachstum', from: 'vorlage' },
      salary_band: { value: [42000, 48000], from: 'vorlage' },
      remote_type__gewaehlt: { value: true, from: 'answer' },
    });
  });

  it('mit gespeicherter Aufnahme: alles drin, Start vorne, keine Spuren der Anzeige', () => {
    const { draftState, vorlage } = vorlageAusStelle({
      id: 'j1', title: 'PTA', closed_at: '2026-12-04T10:00:00Z',
      intake_payload: { draft_state: {
        type: 'full-time', built: { title: 'PTA (m/w/d)', location: 'München', remote_type: 'onsite', experience_level: 'mid', industry: 'Apotheke' },
        answers: { a: 1 }, dyn: { anzeigeText: 'alt', anzeigeWerte: { remote_type: 'onsite' }, catalog: { known: { team_size: { value: 4, from: 'answer' }, __schritt: { value: 'firma', from: 'answer' } } } },
      } },
    });
    expect(draftState.built.title).toBe('PTA (m/w/d)');
    expect(draftState.answers).toEqual({ a: 1 });
    expect(draftState.dyn.catalog.known).toEqual({ team_size: { value: 4, from: 'vorlage' } });
    expect(draftState.dyn.anzeigeText).toBeNull();
    expect(draftState.dyn.anzeigeWerte).toEqual({});
    expect(vorlage).toMatchObject({ jobId: 'j1', title: 'PTA (m/w/d)', closedAt: '2026-12-04T10:00:00Z', eck: { remote_type: 'onsite', location: 'München' } });
    expect(draftState.dyn.vorlage).toEqual(vorlage);
  });

  it('ältere Stelle ohne Aufnahme: Eckdaten aus den Spalten', () => {
    const { draftState } = vorlageAusStelle({ id: 'j2', title: 'Controller', location: 'Berlin', remote_type: 'hybrid', experience_level: 'senior', salary_min: 70000, salary_max: 80000, employment_type: 'freelance', must_haves: ['SAP'] });
    expect(draftState.type).toBe('freelance');
    expect(draftState.built).toMatchObject({ title: 'Controller', location: 'Berlin', remote_type: 'hybrid', experience_level: 'senior', salary_min: 70000, must_haves: ['SAP'] });
    expect(draftState.dyn.catalog.known).toEqual({});
  });

  it('Eckdaten unverändert?', () => {
    const { vorlage } = vorlageAusStelle({ id: 'j3', title: 'X', location: 'Berlin' });
    expect(wieVorlage(vorlage, 'location', 'Berlin')).toBe(true);
    expect(wieVorlage(vorlage, 'location', 'Hamburg')).toBe(false);
    expect(wieVorlage(null, 'location', 'Berlin')).toBe(false);
    expect(wieVorlage(vorlage, 'industry', '')).toBe(false);
  });
});
