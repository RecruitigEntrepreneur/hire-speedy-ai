// Aufgaben-Mail (04.12.2026, Marko): Wer eine neue Aufgabe bekommt, bekommt eine Mail – Kunde, Headhunter
// und Admin. Hier nur Reines: welche Aufgaben neu sind (planMail) und wie die Mail aussieht (renderTaskMail),
// im Stil der App (weiße Karte, hellgraue Aufgabenkarten, das eine Blau als Pillen-Knopf). Laden und
// Versenden: aufgaben-mail-quellen.ts und die Edge Function aufgaben-mail.
import { tr, type Lang } from './i18n.ts';

export type Audience = 'client' | 'recruiter' | 'admin';

export interface MailTaskCard {
  /** Überschrift der Karte, z. B. die Rolle des Kandidaten „Controller“ (sonst der Titel der Aufgabe) */
  heading?: string | null;
  /** Zeile darunter, z. B. „PR-2C3D4E · für: Senior Controller“ (sonst das Detail der Aufgabe) */
  sub?: string | null;
  /** Eckdaten in einer Zeile, z. B. ["Senior", "8 Jahre", "70–80 Tsd."] */
  facts?: string[];
  chip?: { text: string; tone: 'good' | 'warn' | 'bad' } | null;
  quote?: { by: string; text: string } | null;
}

export interface MailTask {
  /** stabil je Aufgabe und Person, mit Präfix der Rolle (k:, h:, a:) */
  key: string;
  title: string;
  detail: string | null;
  /** Pfad in der App, z. B. /dashboard/candidates/…?aufgabe=… */
  link: string;
  /** jemand wartet: zuerst, roter Punkt */
  urgent: boolean;
  /** seit wann (ISO), für die Reihenfolge */
  at: string;
  /** Knopf der ersten Aufgabe, z. B. „Kandidat ansehen“ */
  action?: string | null;
  card?: MailTaskCard | null;
}

/**
 * Was diese Runde passiert:
 *   - Person neu im Verfahren (started=false): alles Offene nur merken, nichts schicken.
 *   - sonst: Aufgaben, deren Schlüssel noch nicht gemerkt ist, gehen raus (oder werden still gemerkt,
 *     wenn die Person die Mails abgestellt hat).
 */
export function planMail(known: Set<string>, started: boolean, enabled: boolean, tasks: MailTask[]): { seed: MailTask[]; send: MailTask[] } {
  const fresh = dedupe(tasks).filter((t) => !known.has(t.key));
  if (!started || !enabled) return { seed: fresh, send: [] };
  return { seed: [], send: sortTasks(fresh) };
}

function dedupe(tasks: MailTask[]): MailTask[] {
  const seen = new Set<string>();
  return tasks.filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)));
}

/** Wer schon wartet, zuerst; dann die älteste Aufgabe. */
export function sortTasks(tasks: MailTask[]): MailTask[] {
  return [...tasks].sort((a, b) => (a.urgent === b.urgent ? a.at.localeCompare(b.at) : a.urgent ? -1 : 1));
}

// ---------------------------------------------------------------------------
// Texte
// ---------------------------------------------------------------------------

type T = { de: string; en: string; sv: string; nb: string };
const t = (de: string, en: string, sv: string, nb: string): T => ({ de, en, sv, nb });

export const MAIL_TEXT = {
  open: t('Öffnen', 'Open', 'Öppna', 'Åpne'),
  allTasks: t('Alle Aufgaben', 'All tasks', 'Alla uppgifter', 'Alle oppgaver'),
  toAdmin: t('Zum Admin', 'Open admin', 'Till admin', 'Til admin'),
  tasksOne: t('1 Aufgabe', '1 task', '1 uppgift', '1 oppgave'),
  tasksMany: t('{n} Aufgaben', '{n} tasks', '{n} uppgifter', '{n} oppgaver'),
  more: t('und {n} weitere in Matchunt', 'and {n} more in Matchunt', 'och {n} till i Matchunt', 'og {n} til i Matchunt'),
  brand: t('Matchunt – eine Marke der Bluewater & Bridge GmbH', 'Matchunt – a brand of Bluewater & Bridge GmbH', 'Matchunt – ett varumärke från Bluewater & Bridge GmbH', 'Matchunt – et merke fra Bluewater & Bridge GmbH'),
  off: t('Mails abstellen', 'Turn off these emails', 'Stäng av mejlen', 'Slå av e-postene'),
  adminOnly: t('Nur an Admins', 'Admins only', 'Endast till admins', 'Bare til admins'),
  waits: t('wartet', 'waiting', 'väntar', 'venter'),
  fresh: t('Neu', 'New', 'Ny', 'Ny'),
  // Kunde (Sie)
  cHeadMany: t('{n} Dinge warten auf Sie', '{n} things are waiting for you', '{n} saker väntar på dig', '{n} ting venter på deg'),
  cLeadOne: t('Guten Tag {name}, bei Matchunt ist etwas für Sie zu tun.', 'Hello {name}, there is something for you to do in Matchunt.', 'Hej {name}, det finns något för dig att göra i Matchunt.', 'Hei {name}, det er noe du må gjøre i Matchunt.'),
  cLeadMany: t('Guten Tag {name}, bei Matchunt warten neue Aufgaben auf Sie.', 'Hello {name}, new tasks are waiting for you in Matchunt.', 'Hej {name}, nya uppgifter väntar på dig i Matchunt.', 'Hei {name}, nye oppgaver venter på deg i Matchunt.'),
  cLeadNoName: t('Guten Tag, bei Matchunt ist etwas für Sie zu tun.', 'Hello, there is something for you to do in Matchunt.', 'Hej, det finns något för dig att göra i Matchunt.', 'Hei, det er noe du må gjøre i Matchunt.'),
  cSubjMany: t('{n} neue Aufgaben für Sie', '{n} new tasks for you', '{n} nya uppgifter åt dig', '{n} nye oppgaver til deg'),
  // Headhunter (du)
  hHeadMany: t('{n} Dinge für dich', '{n} things for you', '{n} saker åt dig', '{n} ting til deg'),
  hLeadOne: t('Hallo {name}, hier ist etwas für dich zu tun.', 'Hi {name}, there is something for you to do.', 'Hej {name}, här är något för dig att göra.', 'Hei {name}, her er noe du må gjøre.'),
  hLeadMany: t('Hallo {name}, hier warten neue Aufgaben auf dich.', 'Hi {name}, new tasks are waiting for you.', 'Hej {name}, nya uppgifter väntar på dig.', 'Hei {name}, nye oppgaver venter på deg.'),
  hLeadNoName: t('Hallo, hier ist etwas für dich zu tun.', 'Hi, there is something for you to do.', 'Hej, här är något för dig att göra.', 'Hei, her er noe du må gjøre.'),
  hSubjMany: t('{n} neue Aufgaben für dich', '{n} new tasks for you', '{n} nya uppgifter åt dig', '{n} nye oppgaver til deg'),
  // Admin
  aHead: t('{n} neue Aufgaben', '{n} new tasks', '{n} nya uppgifter', '{n} nye oppgaver'),
  aHeadOne: t('Neue Aufgabe', 'New task', 'Ny uppgift', 'Ny oppgave'),
  aSubj: t('Admin: {n} neue Aufgaben', 'Admin: {n} new tasks', 'Admin: {n} nya uppgifter', 'Admin: {n} nye oppgaver'),
  aSubjOne: t('Admin: {title}', 'Admin: {title}', 'Admin: {title}', 'Admin: {title}'),
} as const;

export const txt = (lang: Lang | null | undefined, key: keyof typeof MAIL_TEXT, vars?: Record<string, string | number>) => tr(lang, MAIL_TEXT[key], vars);

// ---------------------------------------------------------------------------
// Mail
// ---------------------------------------------------------------------------

const FONT = `'Inter Tight',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
const INK = '#1e1e20';
const MUTED = '#6f6f73';
const CARD = '#f4f4f6';
const PILL = '#e9e9ed';
const BLUE = '#0073e6';
const MAX_LIST = 8;

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clip = (s: string | null | undefined, n: number) => {
  const v = String(s ?? '').replace(/\s+/g, ' ').trim();
  return v.length > n ? `${v.slice(0, n - 1)}…` : v;
};

export interface TaskMailInput {
  audience: Audience;
  lang: Lang | null;
  firstName: string | null;
  tasks: MailTask[];
  appUrl: string;
  /** Logo als Bild (absolut); ohne: nur Schriftzug */
  logoUrl?: string | null;
}

export interface TaskMail { subject: string; preheader: string; html: string }

const settingsPath: Record<Audience, string> = {
  client: '/dashboard/settings?bereich=konto',
  recruiter: '/recruiter/settings?bereich=benachrichtigungen',
  admin: '/admin/settings',
};
const homePath: Record<Audience, string> = { client: '/dashboard/aufgaben', recruiter: '/recruiter', admin: '/admin' };

export function renderTaskMail(input: TaskMailInput): TaskMail {
  const { audience, lang, appUrl } = input;
  const tasks = sortTasks(input.tasks);
  const n = tasks.length;
  const first = tasks[0];
  const url = (path: string) => `${appUrl.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const name = input.firstName?.trim() || null;

  // Betreff, Vorschauzeile, Überschrift, Einleitung
  let subject: string;
  let heading: string;
  let lead: string | null;
  if (audience === 'admin') {
    subject = n === 1 ? txt(lang, 'aSubjOne', { title: clip(first.title, 80) }) : txt(lang, 'aSubj', { n });
    heading = n === 1 ? txt(lang, 'aHeadOne') : txt(lang, 'aHead', { n });
    lead = null;
  } else {
    const client = audience === 'client';
    subject = n === 1 ? clip(first.title, 90) : txt(lang, client ? 'cSubjMany' : 'hSubjMany', { n });
    heading = n === 1 ? first.title : txt(lang, client ? 'cHeadMany' : 'hHeadMany', { n });
    lead = name
      ? txt(lang, client ? (n === 1 ? 'cLeadOne' : 'cLeadMany') : (n === 1 ? 'hLeadOne' : 'hLeadMany'), { name: esc(name) })
      : txt(lang, client ? 'cLeadNoName' : 'hLeadNoName');
  }
  const preheader = clip(tasks.map((x) => x.title).join(' · '), 140);

  const pill = (text: string, bg = PILL, color = '#55555a') =>
    `<span style="display:inline-block;font-size:11px;line-height:16px;background:${bg};color:${color};border-radius:999px;padding:2px 9px;">${esc(text)}</span>`;
  const button = (label: string, href: string) =>
    `<a href="${esc(href)}" style="display:inline-block;background:${BLUE};color:#ffffff;text-decoration:none;border-radius:999px;padding:9px 18px;font-size:14px;font-weight:600;">${esc(label)}</a>`;
  const dot = (urgent: boolean) => urgent
    ? `<td width="14" valign="top" style="padding-top:7px;"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#e5484d;"></span></td>`
    : '';

  // Erste Aufgabe als Karte (Kunde und Headhunter), sonst alles als Zeilen (Admin)
  const cardHtml = (x: MailTask) => {
    const c = x.card ?? null;
    const facts = (c?.facts ?? []).filter(Boolean).map(esc).join(' · ');
    const chip = c?.chip ? ` ${pill(c.chip.text, c.chip.tone === 'good' ? '#e3f4ea' : c.chip.tone === 'bad' ? '#fde8e8' : '#fdf1dc', c.chip.tone === 'good' ? '#17683a' : c.chip.tone === 'bad' ? '#9b1c1c' : '#8a5300')}` : '';
    const status = x.urgent ? pill(txt(lang, 'waits'), '#fde8e8', '#9b1c1c') : pill(txt(lang, 'fresh'));
    // Eine Aufgabe: ihr Titel ist schon die Überschrift der Mail, die Karte beginnt mit dem Kandidaten.
    // Mehrere: oben die Aufgabe, darunter Kandidat und Stelle.
    const head = n === 1 ? c?.heading || null : x.title;
    const sub = n === 1 ? c?.sub ?? x.detail : [c?.heading, c?.sub ?? (c?.heading ? null : x.detail)].filter(Boolean).join(' · ') || null;
    return `<tr><td style="background:${CARD};border-radius:14px;padding:16px 18px;">
      ${head ? `<div style="font-size:16px;font-weight:600;color:${INK};line-height:1.35;">${esc(head)}&nbsp; ${status}</div>` : ''}
      ${sub ? `<div style="font-size:${head ? 13 : 14}px;color:${head ? MUTED : INK};margin-top:${head ? 3 : 0}px;">${esc(clip(sub, 220))}${head ? '' : `&nbsp; ${status}`}</div>` : ''}
      ${facts || chip ? `<div style="font-size:13px;color:#55555a;margin-top:10px;">${facts}${chip}</div>` : ''}
      ${c?.quote ? `<div style="background:#ffffff;border-radius:10px;padding:10px 12px;margin-top:12px;font-size:13px;color:${INK};">„${esc(clip(c.quote.text, 240))}“<div style="font-size:12px;color:${MUTED};margin-top:2px;">${esc(c.quote.by)}</div></div>` : ''}
      <div style="margin-top:14px;">${button(x.action || txt(lang, 'open'), url(x.link))}</div>
    </td></tr>`;
  };
  const rowHtml = (x: MailTask) => `<tr><td style="padding-top:8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CARD};border-radius:14px;"><tr><td style="padding:12px 16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${dot(x.urgent)}
      <td valign="top"><div style="font-size:14px;font-weight:600;color:${INK};">${esc(x.title)}</div>${x.detail ? `<div style="font-size:13px;color:${MUTED};margin-top:2px;">${esc(clip(x.detail, 160))}</div>` : ''}</td>
      <td width="90" align="right" valign="middle" style="white-space:nowrap;"><a href="${esc(url(x.link))}" style="color:${BLUE};text-decoration:none;font-size:13px;font-weight:600;">${esc(x.action && audience === 'admin' ? x.action : txt(lang, 'open'))} ›</a></td>
    </tr></table></td></tr></table></td></tr>`;

  const shown = tasks.slice(0, MAX_LIST);
  const rest = n - shown.length;
  const body = audience === 'admin'
    ? shown.map(rowHtml).join('')
    : cardHtml(shown[0]) + shown.slice(1).map(rowHtml).join('');
  const moreHtml = rest > 0
    ? `<tr><td style="padding-top:12px;"><a href="${esc(url(homePath[audience]))}" style="color:${BLUE};text-decoration:none;font-size:13px;">${esc(txt(lang, 'more', { n: rest }))} ›</a></td></tr>` : '';
  const allHtml = n > 1 && audience !== 'admin'
    ? `<tr><td style="padding-top:16px;"><a href="${esc(url(homePath[audience]))}" style="display:inline-block;background:${PILL};color:${INK};text-decoration:none;border-radius:999px;padding:8px 16px;font-size:13px;">${esc(txt(lang, 'allTasks'))}</a></td></tr>` : '';

  const logo = input.logoUrl
    ? `<img src="${esc(input.logoUrl)}" width="22" height="22" alt="" style="display:inline-block;vertical-align:middle;border:0;border-radius:5px;margin-right:7px;">`
    : '';
  const countPill = pill(n === 1 ? txt(lang, 'tasksOne') : txt(lang, 'tasksMany', { n }));
  const adminPill = audience === 'admin' ? `&nbsp;${pill('Admin')}` : '';

  const html = `<!doctype html>
<html lang="${esc(lang ?? 'de')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${CARD};">
<span style="display:none;font-size:1px;color:${CARD};max-height:0;overflow:hidden;">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CARD};padding:28px 12px;font-family:${FONT};">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;">
    <tr><td style="padding:26px 28px 0 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="font-size:15px;font-weight:600;color:${INK};letter-spacing:-0.01em;">${logo}Matchunt${adminPill}</td>
        <td align="right">${countPill}</td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:20px 28px 0 28px;">
      <div style="font-size:21px;font-weight:600;color:${INK};letter-spacing:-0.02em;line-height:1.25;">${esc(heading)}</div>
      ${lead ? `<div style="font-size:14px;line-height:1.55;color:${MUTED};margin-top:6px;">${lead}</div>` : ''}
    </td></tr>
    <tr><td style="padding:18px 28px 0 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}${moreHtml}${allHtml}</table>
    </td></tr>
    <tr><td style="padding:22px 28px 24px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e4e4e8;"><tr>
        <td style="padding-top:12px;font-size:11px;color:#8a8a8f;">${esc(audience === 'admin' ? txt(lang, 'adminOnly') : txt(lang, 'brand'))}</td>
        <td align="right" style="padding-top:12px;font-size:11px;"><a href="${esc(url(settingsPath[audience]))}" style="color:${BLUE};text-decoration:none;">${esc(txt(lang, 'off'))}</a></td>
      </tr></table>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
  return { subject, preheader, html };
}
