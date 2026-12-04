import { describe, expect, it } from 'vitest';
import { planMail, renderTaskMail, sortTasks, type MailTask } from '../../supabase/functions/_shared/aufgaben-mail-view';
import {
  adminBellToMail, clientTaskLink, deriveRecruiterMailTasks, hasClientFeedback, workdaysBetween, type RecruiterInput,
} from '../../supabase/functions/_shared/aufgaben-mail-quellen';

const task = (key: string, extra: Partial<MailTask> = {}): MailTask => ({ key, title: `Aufgabe ${key}`, detail: 'PR-1 · Controller', link: '/dashboard/aufgaben', urgent: false, at: '2026-12-04T08:00:00Z', ...extra });
const APP = 'https://matchunt.ai';

describe('Aufgaben-Mail: was rausgeht', () => {
  it('neu im Verfahren: alles Offene still merken, nichts senden', () => {
    const p = planMail(new Set(), false, true, [task('k:a'), task('k:b')]);
    expect(p.send).toEqual([]);
    expect(p.seed.map((x) => x.key)).toEqual(['k:a', 'k:b']);
  });
  it('danach nur Neues, wer wartet zuerst, doppelte Schlüssel einmal', () => {
    const p = planMail(new Set(['k:a']), true, true, [task('k:a'), task('k:b', { at: '2026-12-01T00:00:00Z' }), task('k:c', { urgent: true }), task('k:c', { urgent: true })]);
    expect(p.send.map((x) => x.key)).toEqual(['k:c', 'k:b']);
    expect(p.seed).toEqual([]);
  });
  it('abgestellt: neue Aufgaben still merken (kein Nachschicken beim Einschalten)', () => {
    const p = planMail(new Set(), true, false, [task('k:a')]);
    expect(p.send).toEqual([]);
    expect(p.seed.map((x) => x.key)).toEqual(['k:a']);
  });
  it('Reihenfolge: dringend vor alt vor neu', () => {
    expect(sortTasks([task('x', { at: '2026-12-03' }), task('y', { urgent: true, at: '2026-12-04' }), task('z', { at: '2026-12-01' })]).map((x) => x.key)).toEqual(['y', 'z', 'x']);
  });
});

describe('Aufgaben-Mail: Aussehen und Texte', () => {
  it('Kunde, zwei Aufgaben: Betreff, Anrede, Karte, Links, Abstellen', () => {
    const m = renderTaskMail({ audience: 'client', lang: 'de', firstName: 'Luca', appUrl: APP, tasks: [
      task('k:review:1', { title: 'Neuen Kandidaten prüfen', link: '/dashboard/candidates/s1?aufgabe=review%3As1', action: 'Kandidat ansehen', card: { heading: 'PR-2C3D4E', sub: 'für: Senior Controller', facts: ['Senior', '8 Jahre'], chip: { text: 'im Budget', tone: 'good' }, quote: { by: 'Lukas Barta', text: 'Passt <gut>' } } }),
      task('k:feedback:2', { title: 'Feedback geben', urgent: true }),
    ] });
    expect(m.subject).toBe('2 neue Aufgaben für Sie');
    expect(m.html).toContain('Guten Tag Luca');
    expect(m.html).toContain('2 Dinge warten auf Sie');
    // Wer wartet, kommt zuerst: die Feedback-Aufgabe ist die Karte, der Kandidat eine Zeile
    expect(m.html.indexOf('Feedback geben')).toBeLessThan(m.html.indexOf('Neuen Kandidaten prüfen'));
    expect(m.html).toContain(`${APP}/dashboard/candidates/s1?aufgabe=review%3As1`);
    expect(m.html).toContain(`${APP}/dashboard/settings?bereich=konto`);
    expect(m.html).toContain('Mails abstellen');
    expect(m.html).not.toContain('<gut>');
  });
  it('Kunde, eine Aufgabe: Betreff = Aufgabe, Karte mit Eckdaten und Zitat', () => {
    const m = renderTaskMail({ audience: 'client', lang: 'de', firstName: null, appUrl: APP, tasks: [
      task('k:review:1', { title: 'Neuen Kandidaten prüfen', action: 'Kandidat ansehen', card: { heading: 'PR-2C3D4E', facts: ['Senior', '8 Jahre'], chip: { text: 'im Budget', tone: 'good' }, quote: { by: 'Lukas Barta', text: 'Kennt das Reporting.' } } }),
    ] });
    expect(m.subject).toBe('Neuen Kandidaten prüfen');
    expect(m.html).toContain('Guten Tag, bei Matchunt ist etwas für Sie zu tun.');
    expect(m.html).toContain('PR-2C3D4E');
    expect(m.html).toContain('im Budget');
    expect(m.html).toContain('Kennt das Reporting.');
    expect(m.html).toContain('Kandidat ansehen');
  });
  it('Headhunter: Du-Form, englisch', () => {
    expect(renderTaskMail({ audience: 'recruiter', lang: 'de', firstName: 'Lukas', appUrl: APP, tasks: [task('h:a'), task('h:b')] }).html).toContain('Hallo Lukas, hier warten neue Aufgaben auf dich.');
    const en = renderTaskMail({ audience: 'recruiter', lang: 'en', firstName: 'Lukas', appUrl: APP, tasks: [task('h:a'), task('h:b')] });
    expect(en.subject).toBe('2 new tasks for you');
    expect(en.html).toContain('Turn off these emails');
    expect(en.html).toContain(`${APP}/recruiter/settings?bereich=benachrichtigungen`);
  });
  it('Admin: knappe Liste ohne Anrede, Betreff mit Titel', () => {
    const one = renderTaskMail({ audience: 'admin', lang: 'de', firstName: 'Marko', appUrl: APP, tasks: [task('a:n:1', { title: 'Rechnung prüfen' })] });
    expect(one.subject).toBe('Admin: Rechnung prüfen');
    expect(one.html).not.toContain('Hallo Marko');
    expect(one.html).toContain('Nur an Admins');
    const many = renderTaskMail({ audience: 'admin', lang: 'de', firstName: null, appUrl: APP, tasks: Array.from({ length: 11 }, (_, i) => task(`a:n:${i}`)) });
    expect(many.subject).toBe('Admin: 11 neue Aufgaben');
    expect(many.html).toContain('und 3 weitere in Matchunt');
  });
});

describe('Aufgaben-Mail: Quellen', () => {
  const NOW = Date.parse('2026-12-04T12:00:00Z'); // Freitag
  const base = (): RecruiterInput => ({
    now: NOW, subs: [], jobs: [{ id: 'j1', title: 'Senior Controller', status: 'active' }], cands: [{ id: 'c1', full_name: 'Alex Beispiel' }],
    interviews: [], myFeedback: [], nach: [], offers: [], offeredSubs: [], nudges: [], tasks: [], bell: [],
  });
  const keys = (i: RecruiterInput) => deriveRecruiterMailTasks(i, 'de').map((x) => x.key);

  it('Kunde reagiert 5 Tage nicht → Aufgabe; nach Nachhaken oder bei ruhender Stelle nicht', () => {
    const i = base();
    i.subs = [{ id: 's1', candidate_id: 'c1', job_id: 'j1', status: 'submitted', submitted_at: '2026-11-28T09:00:00Z' }];
    expect(keys(i)).toEqual(['h:stalled:s1:2026-11-28']);
    expect(deriveRecruiterMailTasks(i, 'de')[0].title).toBe('Kunde meldet sich seit 6 Tagen nicht');
    expect(keys({ ...i, nudges: [{ related_submission_id: 's1', created_at: '2026-12-02T09:00:00Z', metadata: { kind: 'client_nudge' } }] })).toEqual([]);
    expect(keys({ ...i, jobs: [{ id: 'j1', status: 'paused' }] })).toEqual([]);
    expect(keys({ ...i, subs: [{ ...i.subs[0], submitted_at: '2026-12-01T09:00:00Z' }] })).toEqual([]);
  });

  it('Interview vorbei: Nachgespräch; nach 2 Werktagen ohne Eindruck auch Kunde fragen', () => {
    const i = base();
    i.subs = [{ id: 's1', candidate_id: 'c1', job_id: 'j1', status: 'interview', stage: 'interview_scheduled' }];
    i.interviews = [{ id: 'iv1', submission_id: 's1', scheduled_at: '2026-12-01T10:00:00Z', duration_minutes: 60, feedback: null }];
    expect(keys(i).sort()).toEqual(['h:debrief:iv1', 'h:kfeedback:iv1']);
    expect(keys({ ...i, myFeedback: ['iv1'], interviews: [{ ...i.interviews[0], feedback: '{"recommendation":"next_round"}' }] })).toEqual([]);
    expect(keys({ ...i, offeredSubs: ['s1'] })).toEqual([]);
    // gestern: nur Nachgespräch (noch keine 2 Werktage)
    expect(keys({ ...i, interviews: [{ ...i.interviews[0], scheduled_at: '2026-12-03T10:00:00Z' }] })).toEqual(['h:debrief:iv1']);
  });

  it('Angebote: Frist vorbei, Zusage unbestätigt, keine Antwort, Gegenwunsch hängt', () => {
    const i = base();
    i.subs = [{ id: 's1', candidate_id: 'c1', job_id: 'j1', status: 'offer' }];
    i.offers = [
      { id: 'o1', submission_id: 's1', status: 'with_recruiter', response_due: '2026-12-02' },
      { id: 'o2', submission_id: 's1', status: 'with_recruiter', response_due: '2026-12-02', candidate_response: { extension_asked: true } },
      { id: 'o3', submission_id: 's1', status: 'accept_reported', accept_reported_at: '2026-12-03T08:00:00Z' },
      { id: 'o4', submission_id: 's1', status: 'with_recruiter', response_due: '2026-12-10', candidate_reminder_due_at: '2026-12-04T08:00:00Z' },
      { id: 'o5', submission_id: 's1', status: 'countered', counter_offer_at: '2026-12-01T08:00:00Z' },
      { id: 'o6', submission_id: 's1', status: 'with_recruiter', response_due: '2026-12-10', candidate_reminder_due_at: '2026-12-04T08:00:00Z', callback_requested_at: '2026-12-04T09:00:00Z' },
    ];
    expect(keys(i)).toEqual(['h:offer-expired:o1', 'h:offer-unconfirmed:o3', 'h:offer-noanswer:o4', 'h:counter:o5:2026-12-01']);
  });

  it('System-Aufgaben erst ab Fälligkeit; Glocke „Stelle besetzt“ nur mit offener Einreichung', () => {
    const i = base();
    i.subs = [{ id: 's1', candidate_id: 'c1', job_id: 'j1', status: 'submitted', submitted_at: '2026-12-03T09:00:00Z' }];
    i.tasks = [
      { id: 't1', title: 'Hat Alex angefangen?', submission_id: 's1', candidate_id: 'c1', due_at: '2026-12-04T07:00:00Z', priority: 'high' },
      { id: 't2', title: 'Wie läuft es bei Alex?', submission_id: 's1', candidate_id: 'c1', due_at: '2026-12-09T07:00:00Z' },
    ];
    i.bell = [
      { id: 'n1', type: 'job_filled', title: 'Stelle besetzt', related_type: 'job', related_id: 'j1', created_at: '2026-12-04T10:00:00Z' },
      { id: 'n2', type: 'job_closed', title: 'Stelle geschlossen', related_type: 'job', related_id: 'j9', created_at: '2026-12-04T10:00:00Z' },
      { id: 'n3', type: 'candidate_rejected', title: 'Absage mitteilen', related_type: 'candidate', related_id: 'c1', created_at: '2026-12-04T10:00:00Z' },
    ];
    const out = deriveRecruiterMailTasks(i, 'de');
    expect(out.map((x) => x.key)).toEqual(['h:task:t1', 'h:n:n1', 'h:n:n3']);
    expect(out.find((x) => x.key === 'h:n:n3')?.link).toBe('/recruiter/candidates/c1');
    expect(out.find((x) => x.key === 'h:n:n1')?.link).toBe('/recruiter/jobs/j1');
  });

  it('Links und Hilfen', () => {
    expect(clientTaskLink({ key: 'review:s1', submissionId: 's1' })).toBe('/dashboard/candidates/s1?aufgabe=review%3As1');
    expect(clientTaskLink({ key: 'invoice:i1', submissionId: null })).toBe('/dashboard/aufgaben?aufgabe=invoice%3Ai1');
    expect(adminBellToMail({ id: 'n1', type: 'invoice_draft', title: 'Rechnung prüfen', related_type: 'invoice', related_id: 'i1', created_at: 'x' }).link).toBe('/admin/besetzungen?reiter=rechnungen');
    expect(hasClientFeedback('{"recommendation":"offer"}')).toBe(true);
    expect(hasClientFeedback('kaputt')).toBe(false);
    // Fr 12:00 → Di: Mo, Di = 2 Werktage
    expect(workdaysBetween(Date.parse('2026-12-04T12:00:00Z'), Date.parse('2026-12-08T09:00:00Z'))).toBe(2);
  });
});
