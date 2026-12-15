import { describe, expect, it } from 'vitest';
import { deriveClientTasks, type ClientTaskInput } from '../../supabase/functions/_shared/client-tasks';
import { closeJobOf, jobDecisionOf } from '../../supabase/functions/_shared/stelle-danach';
import { deriveRecruiterMailTasks, type RecruiterInput } from '../../supabase/functions/_shared/aufgaben-mail-quellen';

// Stelle nach der Besetzung (04.12.2026, Luca): besetzt oder weiter suchen?
const NOW = Date.parse('2026-12-04T12:00:00Z');
const JOB = 'j0000000-0000-4000-8000-000000000001';
const SUB = 's0000000-0000-4000-8000-000000000001';
const PL = 'p0000000-0000-4000-8000-000000000001';

const input = (over: Partial<ClientTaskInput> = {}): ClientTaskInput => ({
  now: NOW,
  jobs: [{ id: JOB, title: 'PTA (m/w/d)', status: 'published' }],
  submissions: [{ id: SUB, job_id: JOB, candidate_id: 'c1', recruiter_id: 'r1', stage: 'placed', status: 'placed', identity_unlocked: true }],
  candidates: [{ id: 'c1', full_name: 'Lukas Bartas' }],
  recruiters: [{ user_id: 'r1', full_name: 'Luca Bartosch' }],
  interviews: [], offers: [], recommendations: [],
  contracts: [{ id: 'k1', submission_id: SUB, status: 'final', start_date: '2027-02-01', job_decision: null }],
  placements: [{ id: PL, submission_id: SUB, placement_state: 'agreed', first_working_day: '2027-02-01', created_at: '2026-12-04T10:00:00Z' }],
  invoices: [], questions: [], messages: [], log: [],
  ...over,
});
const afterHire = (i: ClientTaskInput) => deriveClientTasks(i).tasks.filter((x) => x.kind === 'after_hire');

describe('Aufgabe „Ist die Stelle damit besetzt?“', () => {
  it('erscheint nach der Besetzung, solange die Stelle offen ist und niemand gewählt hat', () => {
    const t = afterHire(input({ lang: 'de' }));
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ key: `after-hire:${PL}`, jobId: JOB, title: 'Ist die Stelle damit besetzt?', ref: { placementId: PL } });
    expect(t[0].detail).toBe('Lukas Bartas fängt am 01.02.2027 an');
  });
  it('nicht, wenn die Stelle schon zu ist (z. B. Luca hat sie selbst geschlossen)', () => {
    expect(afterHire(input({ jobs: [{ id: JOB, title: 'PTA', status: 'filled' }] }))).toHaveLength(0);
    expect(afterHire(input({ jobs: [{ id: JOB, title: 'PTA', status: 'closed' }] }))).toHaveLength(0);
  });
  it('nicht, wenn der Kunde beim Vertrag gewählt hat oder schon geantwortet hat', () => {
    expect(afterHire(input({ contracts: [{ id: 'k1', submission_id: SUB, status: 'final', job_decision: 'keep' }] }))).toHaveLength(0);
    expect(afterHire(input({ log: [{ task_key: `after-hire:${PL}`, kind: 'after_hire', done_at: '2026-12-04T11:00:00Z' }] }))).toHaveLength(0);
  });
  it('nicht für Ersatzbesetzungen oder abgebrochene Besetzungen', () => {
    expect(afterHire(input({ placements: [{ id: PL, submission_id: SUB, replaces_placement_id: 'p0', created_at: 'x' }] }))).toHaveLength(0);
    expect(afterHire(input({ placements: [{ id: PL, submission_id: SUB, placement_state: 'cancelled', created_at: 'x' }] }))).toHaveLength(0);
  });
  it('ohne Freigabe kein Name; englisch', () => {
    const t = afterHire(input({ lang: 'en', submissions: [{ id: SUB, job_id: JOB, candidate_id: 'c1', stage: 'placed', status: 'placed', identity_unlocked: false }] }));
    expect(t[0].title).toBe('Is the role filled now?');
    expect(t[0].detail).toContain('Your new hire');
  });
});

describe('Wahl beim Vertrag', () => {
  it('jobDecision geht vor, ältere Oberfläche schickt nur closeJob', () => {
    expect(jobDecisionOf({ jobDecision: 'keep' })).toBe('keep');
    expect(jobDecisionOf({ jobDecision: 'irgendwas' })).toBeNull();
    expect(closeJobOf({ jobDecision: 'keep', closeJob: true })).toBe(false);
    expect(closeJobOf({ jobDecision: 'close' })).toBe(true);
    expect(closeJobOf({ closeJob: true })).toBe(true);
    expect(closeJobOf({})).toBe(false);
  });
});

describe('Aufgaben-Mail an Headhunter: eine Zeile je geschlossener Stelle', () => {
  it('„Stelle besetzt“ und „Stelle geschlossen“ zur selben Stelle ergeben eine Zeile', () => {
    const i: RecruiterInput = {
      now: NOW, subs: [{ id: 's1', candidate_id: 'c1', job_id: 'j1', status: 'submitted', submitted_at: '2026-12-03T09:00:00Z' }],
      jobs: [{ id: 'j1', title: 'PTA', status: 'filled' }], cands: [], interviews: [], myFeedback: [], nach: [], offers: [], offeredSubs: [], nudges: [], tasks: [],
      bell: [
        { id: 'n1', type: 'job_filled', title: 'Stelle besetzt', related_type: 'job', related_id: 'j1', created_at: '2026-12-04T10:00:00Z' },
        { id: 'n2', type: 'job_closed', title: 'Stelle geschlossen', related_type: 'job', related_id: 'j1', created_at: '2026-12-04T10:00:01Z' },
      ],
    };
    expect(deriveRecruiterMailTasks(i, 'de').map((x) => x.key)).toEqual(['h:n:n1']);
  });
});
