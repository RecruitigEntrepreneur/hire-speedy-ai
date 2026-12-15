// Mails der Demo-Buchung (30.11.2026, Marko: Fassung A „klassisch“, ohne Foto, professionell).
//
//   demoKunde       Bestätigung an die Firma (Sie) oder den Headhunter (Du, art „headhunter“, 03.12.2026): Termin,
//                   Variante A (03.12.2026, Marko): „Zum Kalender hinzufügen“ + „Teams beitreten“ nebeneinander, darunter
//                   Google · Outlook · Apple, im Fuß dezent „Termin verschieben“; Kalenderdatei weiter im Anhang
//   demoAbsage      Absage an die Firma (Admin › „Absagen“), mit Knopf zur neuen Buchung
//   demoGastgeber   Benachrichtigung an den Gastgeber (Marko): wer, welche Firma, welche Stelle, Link zum Admin
//   demoTerminHtml  Beschreibung des Termins im Kalender des Gastgebers (nur er sieht ihn; die Firma steht
//                   nicht als Teilnehmerin darin, sie bekommt die Bestätigung oben)
//
// Kundenmail in der Sprache der Website (de/en/sv/nb); Gastgeber-Teile auf Deutsch.
import { esc } from './intake-mail.ts';
import { formatBerlinDateLong, formatBerlinTime } from './interview-time.ts';
import { lang as langOf, m, type Lang } from './mail-i18n.ts';
import { foldLine, icsEscape } from './interview-ics.ts';

const BLAU = '#0071e3';
const TINTE = '#1d1d1f';
const LEISE = '#6e6e73';
const LINIE = '#e5e5ea';
const SCHRIFT = '-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif';
const RECHT = { impressum: 'https://matchunt.ai/impressum', datenschutz: 'https://matchunt.ai/datenschutz' };

/** „MEZ“/„MESZ“ (en: CET/CEST) zur Uhrzeit, damit niemand rätselt. */
function zone(iso: string, l: Lang | null | undefined): string {
  const ort = l === 'en' ? 'en-GB' : l === 'sv' ? 'sv-SE' : l === 'nb' ? 'nb-NO' : 'de-DE';
  try {
    const teil = new Intl.DateTimeFormat(ort, { timeZone: 'Europe/Berlin', timeZoneName: 'short' }).formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName');
    return teil?.value ?? '';
  } catch {
    return '';
  }
}

/** „Do, 3. Dezember“ für Betreffzeilen (ohne Jahr, kurzer Wochentag). */
function kurzTag(iso: string, l: Lang | null | undefined): string {
  const ort = l === 'en' ? 'en-GB' : l === 'sv' ? 'sv-SE' : l === 'nb' ? 'nb-NO' : 'de-DE';
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(ort, { timeZone: 'Europe/Berlin', ...o }).format(new Date(iso));
  return `${f({ weekday: 'short' }).replace(/\.$/, '')}, ${f({ day: 'numeric', month: 'long' })}`;
}

export interface DemoDaten {
  name: string; firma: string; email: string; telefon: string | null; stelle: string | null;
  startIso: string; dauer: number; joinUrl: string | null; gastgeber: string;
  /** „headhunter“: Gespräch mit einem Headhunter (Website-Sektion HD14), Mails in der Du-Form, mit Fachgebiet. */
  art?: 'kunde' | 'headhunter';
  fach?: string | null;
  /** Link auf die Kalenderdatei (Function demo-termin, signiert) für „Zum Kalender hinzufügen“. */
  kalenderUrl?: string | null;
  /** Adresse für „Termin verschieben“ (öffnet eine Mail dorthin). */
  antwortAn?: string | null;
}

const istHH = (d: DemoDaten) => d.art === 'headhunter';

/** Zeitstempel für Kalender-Links (UTC, ohne Trennzeichen). */
const kalStempel = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Titel des Termins im Kalender (Datei und Links). */
function kalenderTitel(d: DemoDaten, l: Lang | null | undefined): string {
  const L = langOf(l);
  return istHH(d)
    ? L({ de: m`Gespräch mit ${d.gastgeber} (Matchunt)`, en: m`Call with ${d.gastgeber} (Matchunt)`, sv: m`Samtal med ${d.gastgeber} (Matchunt)`, nb: m`Samtale med ${d.gastgeber} (Matchunt)` })
    : L({ de: m`Matchunt-Demo mit ${d.gastgeber}`, en: m`Matchunt demo with ${d.gastgeber}`, sv: m`Matchunt-demo med ${d.gastgeber}`, nb: m`Matchunt-demo med ${d.gastgeber}` });
}

/** Direkt-Links „in Google Kalender / Outlook eintragen“ (ohne Konto bei uns, öffnen das Formular des Dienstes). */
function kalenderLinks(d: DemoDaten, l: Lang | null | undefined): { google: string; outlook: string } {
  const start = Date.parse(d.startIso);
  const ende = start + d.dauer * 60000;
  const titel = kalenderTitel(d, l);
  const info = d.joinUrl ? `Microsoft Teams: ${d.joinUrl}` : 'Microsoft Teams';
  const g = new URLSearchParams({ action: 'TEMPLATE', text: titel, dates: `${kalStempel(start)}/${kalStempel(ende)}`, details: info, location: 'Microsoft Teams' });
  const o = new URLSearchParams({
    path: '/calendar/action/compose', rru: 'addevent', subject: titel, body: info, location: 'Microsoft Teams',
    startdt: new Date(start).toISOString(), enddt: new Date(ende).toISOString(),
  });
  return { google: `https://calendar.google.com/calendar/render?${g}`, outlook: `https://outlook.office.com/calendar/0/deeplink/compose?${o}` };
}

export interface MailInhalt { subject: string; html: string; text: string }

// ---------------------------------------------------------------------------
// Bestätigung an die Firma
// ---------------------------------------------------------------------------

export function demoKunde(d: DemoDaten, l: Lang | null | undefined): MailInhalt {
  const L = langOf(l);
  const du = istHH(d);
  const tag = formatBerlinDateLong(d.startIso, l);
  const von = formatBerlinTime(d.startIso, l);
  const bis = formatBerlinTime(Date.parse(d.startIso) + d.dauer * 60000, l);
  const z = zone(d.startIso, l);
  const uhr = L({ de: m`${von}–${bis} Uhr${z ? ` (${z})` : ''}`, en: m`${von}–${bis}${z ? ` (${z})` : ''}`, sv: m`kl. ${von}–${bis}${z ? ` (${z})` : ''}`, nb: m`kl. ${von}–${bis}${z ? ` (${z})` : ''}` });
  const kt = kurzTag(d.startIso, l);

  const subject = du
    ? L({
      de: m`Bestätigung: Dein Gespräch mit Matchunt am ${kt}, ${von} Uhr`,
      en: m`Confirmed: your call with Matchunt on ${kt}, ${von}`,
      sv: m`Bekräftelse: ditt samtal med Matchunt ${kt} kl. ${von}`,
      nb: m`Bekreftelse: samtalen din med Matchunt ${kt} kl. ${von}`,
    })
    : L({
      de: m`Bestätigung: Ihre Matchunt-Demo am ${kt}, ${von} Uhr`,
      en: m`Confirmed: your Matchunt demo on ${kt}, ${von}`,
      sv: m`Bekräftelse: din Matchunt-demo ${kt} kl. ${von}`,
      nb: m`Bekreftelse: din Matchunt-demo ${kt} kl. ${von}`,
    });
  const preheader = L({
    de: du ? 'Danke für deine Buchung. Hier sind alle Angaben zu deinem Termin.' : 'Vielen Dank für Ihre Buchung. Hier sind alle Angaben zu Ihrem Termin.',
    en: 'Thank you for booking. Here are all the details of your appointment.',
    sv: 'Tack för din bokning. Här är alla uppgifter om ditt möte.',
    nb: 'Takk for bookingen. Her er alle detaljene om avtalen din.',
  });
  const anrede = du
    ? L({ de: m`Hallo ${d.name},`, en: m`Hi ${d.name},`, sv: m`Hej ${d.name},`, nb: m`Hei ${d.name},` })
    : L({ de: m`Guten Tag ${d.name},`, en: m`Dear ${d.name},`, sv: m`Hej ${d.name},`, nb: m`Hei ${d.name},` });
  const dank = du
    ? L({
      de: 'danke für deine Buchung und dein Interesse an Matchunt. Hier ist dein Termin:',
      en: 'Thanks for booking and for your interest in Matchunt. Here is your appointment:',
      sv: 'tack för din bokning och ditt intresse för Matchunt. Här är ditt möte:',
      nb: 'takk for bookingen og interessen for Matchunt. Her er avtalen din:',
    })
    : L({
      de: 'vielen Dank für Ihre Buchung und Ihr Interesse an Matchunt. Hiermit bestätigen wir Ihren Termin:',
      en: 'Thank you for your booking and your interest in Matchunt. We are pleased to confirm your appointment:',
      sv: 'tack för din bokning och ditt intresse för Matchunt. Härmed bekräftar vi ditt möte:',
      nb: 'takk for bookingen og din interesse for Matchunt. Vi bekrefter herved avtalen din:',
    });
  const wie = L({ de: 'per Microsoft Teams', en: 'on Microsoft Teams', sv: 'via Microsoft Teams', nb: 'via Microsoft Teams' });
  const mit = du
    ? L({ de: m`Dein Gesprächspartner: ${d.gastgeber}, Gründer`, en: m`You will speak with: ${d.gastgeber}, founder`, sv: m`Du pratar med: ${d.gastgeber}, grundare`, nb: m`Du snakker med: ${d.gastgeber}, gründer` })
    : L({ de: m`Ihr Gesprächspartner: ${d.gastgeber}, Gründer`, en: m`You will meet: ${d.gastgeber}, founder`, sv: m`Du träffar: ${d.gastgeber}, grundare`, nb: m`Du møter: ${d.gastgeber}, gründer` });
  const stelle = du
    ? (d.fach ? L({ de: m`Dein Fachgebiet: ${d.fach}`, en: m`Your specialism: ${d.fach}`, sv: m`Ditt specialområde: ${d.fach}`, nb: m`Ditt fagområde: ${d.fach}` }) : '')
    : (d.stelle ? L({ de: m`Ihre Stelle: ${d.stelle}`, en: m`Your role: ${d.stelle}`, sv: m`Din tjänst: ${d.stelle}`, nb: m`Din stilling: ${d.stelle}` }) : '');
  const knopf = L({ de: 'Teams beitreten', en: 'Join Teams', sv: 'Anslut till Teams', nb: 'Bli med i Teams' });
  const kalKnopf = L({ de: 'Zum Kalender hinzufügen', en: 'Add to calendar', sv: 'Lägg till i kalendern', nb: 'Legg til i kalenderen' });
  const oder = L({ de: 'Oder direkt in', en: 'Or straight into', sv: 'Eller direkt i', nb: 'Eller rett i' });
  const google = L({ de: 'Google Kalender', en: 'Google Calendar', sv: 'Google Kalender', nb: 'Google Kalender' });
  const apple = L({ de: 'Apple Kalender', en: 'Apple Calendar', sv: 'Apple Kalender', nb: 'Apple Kalender' });
  const freude = du
    ? L({ de: 'Ich freue mich auf das Gespräch mit dir.', en: 'Looking forward to speaking with you.', sv: 'Jag ser fram emot samtalet med dig.', nb: 'Jeg gleder meg til samtalen med deg.' })
    : L({ de: 'Wir freuen uns auf das Gespräch mit Ihnen.', en: 'We look forward to speaking with you.', sv: 'Vi ser fram emot samtalet med dig.', nb: 'Vi gleder oss til samtalen med deg.' });
  const gruss = du
    ? L({ de: 'Viele Grüße', en: 'Best regards', sv: 'Hälsningar', nb: 'Hilsen' })
    : L({ de: 'Mit freundlichen Grüßen', en: 'Kind regards', sv: 'Med vänliga hälsningar', nb: 'Med vennlig hilsen' });
  const rolle = L({ de: 'Gründer, Matchunt', en: 'Founder, Matchunt', sv: 'Grundare, Matchunt', nb: 'Gründer, Matchunt' });
  const kalender = L({ de: 'Die Einladung liegt auch als Kalenderdatei bei.', en: 'The invitation is also attached as a calendar file.', sv: 'Inbjudan finns också bifogad som kalenderfil.', nb: 'Invitasjonen ligger også ved som kalenderfil.' });
  // Dezent im Fuß (Variante A): „Passt der Termin nicht mehr? Termin verschieben“ öffnet eine Mail an uns.
  const passt = L({ de: 'Passt der Termin nicht mehr?', en: 'Does the time no longer work?', sv: 'Passar tiden inte längre?', nb: 'Passer ikke tidspunktet lenger?' });
  const verschieben = L({ de: 'Termin verschieben', en: 'Reschedule', sv: 'Flytta mötet', nb: 'Flytt avtalen' });
  const antworten = du
    ? L({ de: 'Antworte gern auf diese E-Mail.', en: 'Simply reply to this email.', sv: 'Svara gärna på det här mejlet.', nb: 'Svar gjerne på denne e-posten.' })
    : L({ de: 'Antworten Sie gern auf diese E-Mail.', en: 'Simply reply to this email.', sv: 'Svara gärna på det här mejlet.', nb: 'Svar gjerne på denne e-posten.' });
  const betreffVerschieben = L({ de: m`Termin verschieben: ${kt}, ${von} Uhr`, en: m`Reschedule: ${kt}, ${von}`, sv: m`Flytta mötet: ${kt} kl. ${von}`, nb: m`Flytt avtalen: ${kt} kl. ${von}` });
  const verschiebenUrl = d.antwortAn ? `mailto:${d.antwortAn}?subject=${encodeURIComponent(betreffVerschieben)}` : null;
  const marke = L({ de: 'eine Marke der', en: 'a brand of', sv: 'ett varumärke från', nb: 'et merke fra' });
  const imp = L({ de: 'Impressum', en: 'Legal notice', sv: 'Juridisk information', nb: 'Juridisk informasjon' });
  const ds = L({ de: 'Datenschutz', en: 'Privacy', sv: 'Integritet', nb: 'Personvern' });
  // Kurzer Ersatz unter dem Knopf statt der langen Teams-Adresse (30.11.2026, Marko: Variante A)
  const geht = L({ de: 'Teams-Knopf funktioniert nicht?', en: 'Teams button not working?', sv: 'Fungerar inte Teams-knappen?', nb: 'Fungerer ikke Teams-knappen?' });
  const oeffnen = L({ de: 'Link im Browser öffnen', en: 'Open the link in your browser', sv: 'Öppna länken i webbläsaren', nb: 'Åpne lenken i nettleseren' });
  const links = kalenderLinks(d, l);
  const kalUrl = d.kalenderUrl ?? links.google;

  const p = (t: string, extra = '') => `<p style="margin:0 0 14px 0;${extra}">${t}</p>`;
  const kasten = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINIE};border-radius:10px;margin:4px 0 20px 0;">
    <tr><td style="padding:14px 16px;font-family:${SCHRIFT};font-size:15px;line-height:1.65;color:${TINTE};">
      <b>${esc(tag)}</b><br>${esc(uhr)}<br>${esc(wie)}<br>${esc(mit)}${stelle ? `<br><span style="color:${LEISE};">${esc(stelle)}</span>` : ''}
    </td></tr></table>`;
  // Variante A: „Zum Kalender hinzufügen“ (blau) und „Teams beitreten“ (Rand) nebeneinander; am Handy untereinander.
  const voll = `display:inline-block;background:${BLAU};color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px;font-weight:600;margin:0 8px 8px 0;`;
  const rand = `display:inline-block;background:#ffffff;color:${BLAU};text-decoration:none;padding:11px 21px;border:1px solid ${BLAU};border-radius:999px;font-size:15px;font-weight:600;margin:0 0 8px 0;`;
  const linkStil = `color:${BLAU};text-decoration:none;`;
  const knoepfe = `<p style="margin:0 0 4px 0;">
       <a href="${esc(kalUrl)}" style="${voll}">${esc(kalKnopf)}</a>${d.joinUrl ? `<a href="${esc(d.joinUrl)}" style="${rand}">${esc(knopf)}</a>` : ''}
     </p>
     <p style="margin:0 0 6px 0;font-size:12px;color:${LEISE};">${esc(oder)} <a href="${esc(links.google)}" style="${linkStil}">${esc(google)}</a> · <a href="${esc(links.outlook)}" style="${linkStil}">Outlook</a>${d.kalenderUrl ? ` · <a href="${esc(d.kalenderUrl)}" style="${linkStil}">${esc(apple)}</a>` : ''}</p>
     ${d.joinUrl ? `<p style="margin:0 0 20px 0;font-size:12px;color:${LEISE};">${esc(geht)} <a href="${esc(d.joinUrl)}" style="color:${BLAU};">${esc(oeffnen)}</a></p>` : '<div style="height:14px;"></div>'}`;
  const fussVerschieben = verschiebenUrl
    ? `${esc(passt)} <a href="${esc(verschiebenUrl)}" style="color:${LEISE};text-decoration:underline;">${esc(verschieben)}</a> · ${esc(kalender)}`
    : `${esc(passt)} ${esc(antworten)} ${esc(kalender)}`;

  const html = `<!doctype html>
<html lang="${l ?? 'de'}"><body style="margin:0;padding:0;background:#f5f5f7;">
<span style="display:none;font-size:1px;color:#f5f5f7;">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:32px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;">
    <tr><td style="padding:28px 32px 4px 32px;font-family:${SCHRIFT};">
      <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;color:${TINTE};">Matchunt</div>
    </td></tr>
    <tr><td style="padding:20px 32px 8px 32px;font-family:${SCHRIFT};font-size:15px;line-height:1.6;color:${TINTE};">
      ${p(esc(anrede))}
      ${p(esc(dank))}
      ${kasten}
      ${knoepfe}
      ${p(esc(freude))}
      <p style="margin:0;">${esc(gruss)}<br>${esc(d.gastgeber)}<br><span style="color:${LEISE};">${esc(rolle)}</span></p>
    </td></tr>
    <tr><td style="padding:24px 32px 28px 32px;font-family:${SCHRIFT};">
      <div style="font-size:12px;line-height:1.7;color:${LEISE};border-top:1px solid ${LINIE};padding-top:16px;">
        ${fussVerschieben}<br>
        Matchunt · ${esc(marke)} Bluewater &amp; Bridge GmbH · München ·
        <a href="${RECHT.impressum}" style="color:${LEISE};">${esc(imp)}</a> ·
        <a href="${RECHT.datenschutz}" style="color:${LEISE};">${esc(ds)}</a>
      </div>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    anrede, '',
    dank, '',
    tag, uhr, wie, mit, stelle, '',
    `${kalKnopf}: ${kalUrl}`,
    d.joinUrl ? `${knopf}: ${d.joinUrl}` : '', '',
    freude, '',
    gruss, d.gastgeber, rolle, '',
    `${passt} ${antworten}`, kalender,
    `Matchunt · ${marke} Bluewater & Bridge GmbH · München · ${RECHT.impressum}`,
  ].filter((z, i, a) => z !== '' || a[i - 1] !== '').join('\n');

  return { subject, html, text: text.trim() + `\n` };
}

/**
 * Kalenderdatei für die Firma als gewöhnlicher Anhang (METHOD:PUBLISH, ohne Gastgeber und Teilnehmer).
 * 30.11.2026: Als Besprechungsanfrage (METHOD:REQUEST, Gastgeber termine@matchunt.ai) konnte Outlook die Mail nicht
 * anzeigen, sobald matchunt.ai im selben Microsoft-Konto liegt; ein Anhang wird nicht als Besprechung verarbeitet.
 * Ein Klick auf die Datei trägt den Termin in den eigenen Kalender ein.
 */
export function demoIcsDatei(d: DemoDaten, l: Lang | null | undefined, uid: string, nowMs = Date.now()): string {
  const L = langOf(l);
  const stempel = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = Date.parse(d.startIso);
  const titel = kalenderTitel(d, l);
  const du = istHH(d);
  const text = [
    du
      ? L({ de: 'Dein Gespräch mit Matchunt per Microsoft Teams.', en: 'Your call with Matchunt on Microsoft Teams.', sv: 'Ditt samtal med Matchunt via Microsoft Teams.', nb: 'Samtalen din med Matchunt via Microsoft Teams.' })
      : L({ de: 'Ihre Demo bei Matchunt per Microsoft Teams.', en: 'Your Matchunt demo on Microsoft Teams.', sv: 'Din Matchunt-demo via Microsoft Teams.', nb: 'Din Matchunt-demo via Microsoft Teams.' }),
    d.joinUrl ? `Teams: ${d.joinUrl}` : '',
    du
      ? L({ de: 'Verschieben oder absagen: Antworte gern auf die Bestätigungsmail.', en: 'To reschedule or cancel, reply to the confirmation email.', sv: 'Flytta eller avboka: svara på bekräftelsemejlet.', nb: 'Flytt eller avlys: svar på bekreftelsen.' })
      : L({ de: 'Verschieben oder absagen: Antworten Sie gern auf die Bestätigungsmail.', en: 'To reschedule or cancel, reply to the confirmation email.', sv: 'Flytta eller avboka: svara på bekräftelsemejlet.', nb: 'Flytt eller avlys: svar på bekreftelsen.' }),
  ].filter(Boolean).join('\n');
  const erinnerung = du
    ? L({ de: 'Gespräch mit Matchunt in 15 Minuten', en: 'Call with Matchunt in 15 minutes', sv: 'Samtal med Matchunt om 15 minuter', nb: 'Samtale med Matchunt om 15 minutter' })
    : L({ de: 'Matchunt-Demo in 15 Minuten', en: 'Matchunt demo in 15 minutes', sv: 'Matchunt-demo om 15 minuter', nb: 'Matchunt-demo om 15 minutter' });
  const zeilen = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Matchunt//Demo//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stempel(nowMs)}`,
    `DTSTART:${stempel(start)}`,
    `DTEND:${stempel(start + d.dauer * 60000)}`,
    `SUMMARY:${icsEscape(titel)}`,
    `DESCRIPTION:${icsEscape(text)}`,
    'LOCATION:Microsoft Teams',
    ...(d.joinUrl ? [`URL:${d.joinUrl}`] : []),
    'STATUS:CONFIRMED', 'TRANSP:OPAQUE',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(erinnerung)}`, 'TRIGGER:-PT15M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return zeilen.map(foldLine).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------------------
// Absage an die Firma (30.11.2026, Marko: Admin › Demo-Termine › „Absagen“, Variante A)
// ---------------------------------------------------------------------------

/** Absage im Stil der Bestätigung, mit optionaler Nachricht des Gastgebers und Knopf zur Demo-Buchung. */
export function demoAbsage(d: DemoDaten, l: Lang | null | undefined, nachricht: string | null, buchenUrl: string): MailInhalt {
  const L = langOf(l);
  const tag = formatBerlinDateLong(d.startIso, l);
  const von = formatBerlinTime(d.startIso, l);
  const kt = kurzTag(d.startIso, l);
  const subject = L({
    de: m`Ihre Matchunt-Demo am ${kt}, ${von} Uhr entfällt`,
    en: m`Your Matchunt demo on ${kt}, ${von} is cancelled`,
    sv: m`Din Matchunt-demo ${kt} kl. ${von} är inställd`,
    nb: m`Din Matchunt-demo ${kt} kl. ${von} er avlyst`,
  });
  const preheader = L({
    de: 'Wählen Sie gern eine neue Zeit, die Ihnen passt.',
    en: 'Feel free to pick a new time that suits you.',
    sv: 'Välj gärna en ny tid som passar dig.',
    nb: 'Velg gjerne et nytt tidspunkt som passer deg.',
  });
  const anrede = L({ de: m`Guten Tag ${d.name},`, en: m`Dear ${d.name},`, sv: m`Hej ${d.name},`, nb: m`Hei ${d.name},` });
  const leider = L({
    de: m`leider müssen wir Ihre Demo am ${tag}, ${von} Uhr absagen. Bitte entschuldigen Sie die Umstände.`,
    en: m`Unfortunately we have to cancel your demo on ${tag} at ${von}. We apologise for the inconvenience.`,
    sv: m`tyvärr måste vi ställa in din demo ${tag} kl. ${von}. Vi ber om ursäkt för besväret.`,
    nb: m`dessverre må vi avlyse demoen din ${tag} kl. ${von}. Vi beklager ulempen.`,
  });
  const neueZeit = L({
    de: 'Wählen Sie gern eine neue Zeit, die Ihnen passt:',
    en: 'Feel free to pick a new time that suits you:',
    sv: 'Välj gärna en ny tid som passar dig:',
    nb: 'Velg gjerne et nytt tidspunkt som passer deg:',
  });
  const knopf = L({ de: 'Neuen Termin wählen', en: 'Choose a new time', sv: 'Välj en ny tid', nb: 'Velg et nytt tidspunkt' });
  const gruss = L({ de: 'Mit freundlichen Grüßen', en: 'Kind regards', sv: 'Med vänliga hälsningar', nb: 'Med vennlig hilsen' });
  const rolle = L({ de: 'Gründer, Matchunt', en: 'Founder, Matchunt', sv: 'Grundare, Matchunt', nb: 'Gründer, Matchunt' });
  const fragen = L({ de: 'Fragen? Antworten Sie gern auf diese E-Mail.', en: 'Questions? Simply reply to this email.', sv: 'Frågor? Svara gärna på det här mejlet.', nb: 'Spørsmål? Svar gjerne på denne e-posten.' });
  const marke = L({ de: 'eine Marke der', en: 'a brand of', sv: 'ett varumärke från', nb: 'et merke fra' });
  const imp = L({ de: 'Impressum', en: 'Legal notice', sv: 'Juridisk information', nb: 'Juridisk informasjon' });
  const ds = L({ de: 'Datenschutz', en: 'Privacy', sv: 'Integritet', nb: 'Personvern' });
  const notiz = nachricht?.trim() ? nachricht.trim() : null;

  const p = (t: string) => `<p style="margin:0 0 14px 0;">${t}</p>`;
  const html = `<!doctype html>
<html lang="${l ?? 'de'}"><body style="margin:0;padding:0;background:#f5f5f7;">
<span style="display:none;font-size:1px;color:#f5f5f7;">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:32px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;">
    <tr><td style="padding:28px 32px 4px 32px;font-family:${SCHRIFT};">
      <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;color:${TINTE};">Matchunt</div>
    </td></tr>
    <tr><td style="padding:20px 32px 8px 32px;font-family:${SCHRIFT};font-size:15px;line-height:1.6;color:${TINTE};">
      ${p(esc(anrede))}
      ${p(esc(leider))}
      ${notiz ? `<p style="margin:0 0 14px 0;padding-left:12px;border-left:3px solid ${LINIE};color:${LEISE};">${esc(notiz).replace(/\n/g, '<br>')}</p>` : ''}
      ${p(esc(neueZeit))}
      <p style="margin:0 0 22px 0;"><a href="${esc(buchenUrl)}" style="display:inline-block;background:${BLAU};color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:999px;font-size:15px;font-weight:600;">${esc(knopf)}</a></p>
      <p style="margin:0;">${esc(gruss)}<br>${esc(d.gastgeber)}<br><span style="color:${LEISE};">${esc(rolle)}</span></p>
    </td></tr>
    <tr><td style="padding:24px 32px 28px 32px;font-family:${SCHRIFT};">
      <div style="font-size:12px;line-height:1.7;color:${LEISE};border-top:1px solid ${LINIE};padding-top:16px;">
        ${esc(fragen)}<br>
        Matchunt · ${esc(marke)} Bluewater &amp; Bridge GmbH · München ·
        <a href="${RECHT.impressum}" style="color:${LEISE};">${esc(imp)}</a> ·
        <a href="${RECHT.datenschutz}" style="color:${LEISE};">${esc(ds)}</a>
      </div>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    anrede, '',
    leider, '',
    ...(notiz ? [notiz, ''] : []),
    `${neueZeit} ${buchenUrl}`, '',
    gruss, d.gastgeber, rolle, '',
    fragen,
    `Matchunt · ${marke} Bluewater & Bridge GmbH · München · ${RECHT.impressum}`,
  ].join('\n');
  return { subject, html, text: text.trim() + '\n' };
}

// ---------------------------------------------------------------------------
// Gastgeber (Deutsch)
// ---------------------------------------------------------------------------

const zeile = (k: string, v: string) => `<tr><td style="padding:3px 14px 3px 0;color:${LEISE};white-space:nowrap;vertical-align:top;">${esc(k)}</td><td style="padding:3px 0;color:${TINTE};">${v}</td></tr>`;

function eckdaten(d: DemoDaten): string {
  if (istHH(d)) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="font-family:${SCHRIFT};font-size:14px;line-height:1.5;">
    ${zeile('Wer', 'Headhunter (Website, „Gespräch mit dem Gründer“)')}
    ${zeile('Name', esc(d.name))}
    ${zeile('E-Mail', `<a href="mailto:${esc(d.email)}" style="color:${BLAU};">${esc(d.email)}</a>`)}
    ${zeile('Fachgebiet', d.fach ? esc(d.fach) : '–')}
  </table>`;
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="font-family:${SCHRIFT};font-size:14px;line-height:1.5;">
    ${zeile('Firma', esc(d.firma))}
    ${zeile('Ansprechpartner', esc(d.name))}
    ${zeile('E-Mail', `<a href="mailto:${esc(d.email)}" style="color:${BLAU};">${esc(d.email)}</a>`)}
    ${zeile('Telefon', d.telefon ? `<a href="tel:${esc(d.telefon.replace(/[^\d+]/g, ''))}" style="color:${BLAU};">${esc(d.telefon)}</a>` : '–')}
    ${zeile('Stelle', d.stelle ? esc(d.stelle) : '–')}
  </table>`;
}

/** Beschreibung des Termins im Kalender des Gastgebers. Der Teams-Link hängt Outlook selbst darunter. */
export function demoTerminHtml(d: DemoDaten, adminUrl: string): string {
  return `<div style="font-family:${SCHRIFT};font-size:14px;color:${TINTE};">
    <p style="margin:0 0 10px 0;"><b>${istHH(d) ? 'Gespräch mit einem Headhunter' : 'Matchunt-Demo'}</b> · gebucht über matchunt.ai</p>
    ${eckdaten(d)}
    <p style="margin:12px 0 0 0;"><a href="${esc(adminUrl)}" style="color:${BLAU};">Im Admin ansehen</a></p>
  </div>`;
}

export function demoGastgeber(d: DemoDaten, adminUrl: string): MailInhalt {
  const tag = formatBerlinDateLong(d.startIso, 'de');
  const von = formatBerlinTime(d.startIso, 'de');
  const bis = formatBerlinTime(Date.parse(d.startIso) + d.dauer * 60000, 'de');
  const hh = istHH(d);
  const subject = hh
    ? `Neues Gespräch: Headhunter ${d.name} · ${kurzTag(d.startIso, 'de')}, ${von} Uhr`
    : `Neue Demo: ${d.firma} · ${kurzTag(d.startIso, 'de')}, ${von} Uhr`;
  const html = `<!doctype html>
<html lang="de"><body style="margin:0;padding:0;background:#f5f5f7;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:32px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;">
    <tr><td style="padding:28px 32px 8px 32px;font-family:${SCHRIFT};">
      <div style="font-size:16px;font-weight:700;color:${TINTE};">Matchunt</div>
      <h1 style="margin:16px 0 6px 0;font-size:20px;line-height:1.3;color:${TINTE};">${hh ? 'Neues Gespräch mit einem Headhunter' : 'Neue Demo gebucht'}</h1>
      <p style="margin:0 0 16px 0;font-size:15px;color:${TINTE};">${esc(tag)}, ${esc(von)}–${esc(bis)} Uhr · Microsoft Teams</p>
      ${eckdaten(d)}
    </td></tr>
    <tr><td style="padding:20px 32px 28px 32px;font-family:${SCHRIFT};">
      <a href="${esc(adminUrl)}" style="display:inline-block;background:${BLAU};color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:999px;font-size:14px;font-weight:600;">Im Admin ansehen</a>
      ${d.joinUrl ? `<a href="${esc(d.joinUrl)}" style="display:inline-block;margin-left:10px;color:${BLAU};font-size:14px;">Teams beitreten</a>` : ''}
      <p style="margin:16px 0 0 0;font-size:12px;color:${LEISE};">Der Termin steht in Ihrem Kalender. ${hh ? 'Der Headhunter hat' : 'Die Firma hat'} eine Bestätigung mit Kalenderdatei bekommen.</p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
  const text = [
    `${hh ? 'Neues Gespräch mit einem Headhunter' : 'Neue Demo gebucht'}: ${tag}, ${von}–${bis} Uhr (Microsoft Teams)`, '',
    ...(hh
      ? [`Headhunter: ${d.name}`, `E-Mail: ${d.email}`, `Fachgebiet: ${d.fach ?? '–'}`]
      : [`Firma: ${d.firma}`, `Ansprechpartner: ${d.name}`, `E-Mail: ${d.email}`, `Telefon: ${d.telefon ?? '–'}`, `Stelle: ${d.stelle ?? '–'}`]), '',
    `Im Admin ansehen: ${adminUrl}`, d.joinUrl ? `Teams: ${d.joinUrl}` : '',
  ].join('\n');
  return { subject, html, text };
}
