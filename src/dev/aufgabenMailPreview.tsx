import { createRoot } from 'react-dom/client';
import { renderTaskMail, type Audience, type MailTask } from '../../supabase/functions/_shared/aufgaben-mail-view';
import type { Lang } from '../../supabase/functions/_shared/i18n';

// Vite-Entwicklungsseite (04.12.2026): die Aufgaben-Mail genau so, wie aufgaben-mail sie baut (gleicher Code).
//   ?wer=kunde|headhunter|admin  &n=1  &lang=en
if (!import.meta.env.DEV) throw new Error('This preview is only available in development.');
const p = new URLSearchParams(location.search);
const wer: Audience = p.get('wer') === 'headhunter' ? 'recruiter' : p.get('wer') === 'admin' ? 'admin' : 'client';
const lang = (p.get('lang') ?? 'de') as Lang;
const n = Number(p.get('n') ?? 0);

const T: Record<Audience, MailTask[]> = {
  client: [
    { key: 'k:1', title: 'Neuen Kandidaten prüfen', detail: 'PR-2C3D4E · Senior Controller (m/w/d)', link: '/dashboard/candidates/s1?aufgabe=review%3As1', urgent: false, at: '2026-12-04T08:00:00Z', action: 'Kandidat ansehen',
      card: { heading: 'PR-2C3D4E', sub: 'für: Senior Controller (m/w/d)', facts: ['Senior', '8 Jahre', '70–80 Tsd.', '3 Monate Kündigungsfrist'], chip: { text: 'im Budget', tone: 'good' }, quote: { by: 'Lukas Barta, Headhunter', text: 'Will mehr Verantwortung, kennt Konzernreporting aus der Praxis.' } } },
    { key: 'k:2', title: 'Feedback zum Interview geben', detail: 'Alex Beispiel · Senior Controller (m/w/d)', link: '/dashboard/candidates/s2?aufgabe=feedback%3Aiv1', urgent: true, at: '2026-12-03T14:00:00Z', action: 'Feedback geben',
      card: { heading: 'Alex Beispiel', sub: 'für: Senior Controller (m/w/d) · Lukas Barta wartet', facts: ['Interview gestern 14:00', 'Runde 1'] } },
    { key: 'k:3', title: 'Rechnung bezahlen', detail: 'Senior Controller (m/w/d)', link: '/dashboard/aufgaben?aufgabe=invoice%3Ai1', urgent: false, at: '2026-12-04T09:00:00Z', action: 'Rechnung ansehen' },
  ],
  recruiter: [
    { key: 'h:1', title: 'Angebotsfrist für Alex abgelaufen', detail: 'Alex Beispiel · PTA (m/w/d) Medizinalcannabis', link: '/recruiter/candidates/c1?vorgang=s1&angebot=1', urgent: true, at: '2026-12-02T22:59:59Z', action: 'Angebot öffnen' },
    { key: 'h:2', title: 'Nachgespräch mit Maria führen', detail: 'Maria Muster · Head of Finance', link: '/recruiter/candidates/c2?vorgang=s2&nachgespraech=1', urgent: false, at: '2026-12-04T11:00:00Z', action: 'Nachgespräch eintragen' },
    { key: 'h:3', title: 'Kunde meldet sich seit 6 Tagen nicht', detail: 'Jonas Probe · Senior Controller', link: '/recruiter/candidates/c3?vorgang=s3', urgent: false, at: '2026-11-28T09:00:00Z', action: 'Nachhaken' },
  ],
  admin: [
    { key: 'a:1', title: 'Rechnung prüfen und freigeben', detail: 'Kanna Medics GmbH · 12.590,20 € · Frist 18. Dez.', link: '/admin/besetzungen?reiter=rechnungen', urgent: false, at: '2026-12-04T08:00:00Z' },
    { key: 'a:2', title: 'Neue Jobaufnahme', detail: 'Muster AG · Head of Finance', link: '/admin', urgent: false, at: '2026-12-04T09:00:00Z' },
    { key: 'a:3', title: 'Nachweis prüfen', detail: 'Headhunter Danny Kostic · Handelsregister', link: '/admin/recruiters#pruefungen', urgent: false, at: '2026-12-04T10:00:00Z' },
  ],
};
const tasks = n > 0 ? T[wer].slice(0, n) : T[wer];
const mail = renderTaskMail({ audience: wer, lang, firstName: wer === 'recruiter' ? 'Lukas' : 'Luca', tasks, appUrl: 'https://matchunt.ai', logoUrl: '/favicon-96x96.png' });

function Seite() {
  const link = (q: string, label: string) => <a href={`?${q}`} style={{ marginRight: 12, color: '#0073e6' }}>{label}</a>;
  return <div style={{ fontFamily: 'Inter Tight, Inter, sans-serif', padding: 16 }}>
    <div style={{ fontSize: 13, marginBottom: 8 }}>
      {link('wer=kunde', 'Kunde, 3')}{link('wer=kunde&n=1', 'Kunde, 1')}{link('wer=headhunter', 'Headhunter, 3')}{link('wer=headhunter&n=1', 'Headhunter, 1')}{link('wer=admin', 'Admin')}{link('wer=kunde&lang=en', 'Kunde, englisch')}
    </div>
    <div style={{ fontSize: 13, background: '#fff', borderRadius: 10, padding: '8px 12px', marginBottom: 10 }}><b>{mail.subject}</b> <span style={{ color: '#6f6f73' }}>· {mail.preheader}</span></div>
    <iframe title="Mail" srcDoc={mail.html} style={{ width: '100%', height: 1000, border: 0, borderRadius: 12, background: '#f4f4f6' }} />
  </div>;
}
createRoot(document.getElementById('root')!).render(<Seite />);
