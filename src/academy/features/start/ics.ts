// W14 · Kalender-Datei (.ics, RFC 5545) im Browser bauen: Lernblöcke wöchentlich wiederkehrend,
// dazu die Live-Runde der Gruppe. Zeitzone Europe/Berlin mit eigener VTIMEZONE, damit auch Kalender
// ohne Zeitzonen-Datenbank die Sommerzeit richtig setzen.
// ◆ Ein Abo (webcal://), das sich selbst aktualisiert, folgt; dafür braucht es eine Edge Function.
import { TAGE_KURZ, type Block } from './plan';

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
/** Ohne Enddatum der Gruppe laufen die Termine acht Wochen (sechs Wochen Ausbildung, dazu Reserve). */
export const WOCHEN_OHNE_ENDE = 8;

export interface LiveRunde {
  gruppe: string;
  wochentag: number; // 1 = Montag
  zeit: string; // „18:00:00“
  link: string | null;
}

export interface KalenderEingabe {
  bloecke: Block[];
  live: LiveRunde | null;
  /** Gruppe startet (YYYY-MM-DD), sonst heute */
  ab: string | null;
  /** Gruppe endet (YYYY-MM-DD), sonst WOCHEN_OHNE_ENDE */
  bis: string | null;
}

const zwei = (n: number) => String(n).padStart(2, '0');
const datumText = (d: Date) => `${d.getFullYear()}${zwei(d.getMonth() + 1)}${zwei(d.getDate())}`;
const zeitText = (hhmm: string) => (hhmm === '24:00' ? '235900' : `${hhmm.slice(0, 2)}${hhmm.slice(3, 5)}00`);

function stempelUtc(d = new Date()) {
  return `${d.getUTCFullYear()}${zwei(d.getUTCMonth() + 1)}${zwei(d.getUTCDate())}T${zwei(d.getUTCHours())}${zwei(d.getUTCMinutes())}${zwei(d.getUTCSeconds())}Z`;
}

function escape(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Zeilen länger als 75 Byte falten (RFC 5545, 3.1), ohne ein Zeichen zu zerschneiden. */
function falten(zeile: string) {
  const enc = new TextEncoder();
  if (enc.encode(zeile).length <= 75) return zeile;
  const teile: string[] = [];
  let aktuell = '';
  let bytes = 0;
  for (const z of zeile) {
    const n = enc.encode(z).length;
    const grenze = teile.length === 0 ? 75 : 74; // Folgezeilen beginnen mit einem Leerzeichen
    if (bytes + n > grenze) { teile.push(aktuell); aktuell = ''; bytes = 0; }
    aktuell += z;
    bytes += n;
  }
  teile.push(aktuell);
  return teile.join('\r\n ');
}

/** Erster Termin dieses Wochentags am oder nach dem Startdatum. */
function ersterTag(ab: Date, wochentag: number) {
  const d = new Date(ab.getFullYear(), ab.getMonth(), ab.getDate());
  const heute = ((d.getDay() + 6) % 7) + 1; // 1 = Montag
  d.setDate(d.getDate() + ((wochentag - heute + 7) % 7));
  return d;
}

function lokalesDatum(iso: string | null) {
  if (!iso) return null;
  const [j, m, t] = iso.slice(0, 10).split('-').map(Number);
  return new Date(j, m - 1, t);
}

export function endeText(eingabe: KalenderEingabe) {
  const bis = lokalesDatum(eingabe.bis);
  return bis
    ? `bis ${bis.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}`
    : `${WOCHEN_OHNE_ENDE} Wochen lang`;
}

export function kalenderDatei(eingabe: KalenderEingabe, jetzt = new Date()): string {
  const heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  const start = lokalesDatum(eingabe.ab);
  const ab = start && start > heute ? start : heute;
  const bis = lokalesDatum(eingabe.bis);
  const wiederholung = (tag: number) =>
    `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[tag - 1]};${bis ? `UNTIL=${datumText(bis)}T235959Z` : `COUNT=${WOCHEN_OHNE_ENDE}`}`;
  const stempel = stempelUtc(jetzt);

  const z: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Matchunt//Akademie Lernplan//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Matchunt Akademie',
    'X-WR-TIMEZONE:Europe/Berlin',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Berlin',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  for (const b of eingabe.bloecke) {
    const tag = datumText(ersterTag(ab, b.tag));
    z.push(
      'BEGIN:VEVENT',
      `UID:lernblock-${b.tag}-${b.von.replace(':', '')}-${b.bis.replace(':', '')}@akademie.matchunt.de`,
      `DTSTAMP:${stempel}`,
      `DTSTART;TZID=Europe/Berlin:${tag}T${zeitText(b.von)}`,
      `DTEND;TZID=Europe/Berlin:${tag}T${zeitText(b.bis)}`,
      wiederholung(b.tag),
      `SUMMARY:${escape('Lernblock · Matchunt Akademie')}`,
      `DESCRIPTION:${escape(`Dein Lernblock am ${TAGE_KURZ[b.tag - 1]}. Lernweg: https://matchunt.ai/akademie/dashboard`)}`,
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }

  if (eingabe.live) {
    const l = eingabe.live;
    const tag = datumText(ersterTag(ab, l.wochentag));
    const von = l.zeit.slice(0, 5);
    // ◆ Die Dauer der Live-Runde steht noch nicht in academy_groups; angenommen: 60 Minuten.
    const [h, m] = von.split(':').map(Number);
    const ende = `${zwei(Math.min(23, h + 1))}:${zwei(m)}`;
    z.push(
      'BEGIN:VEVENT',
      `UID:live-runde-${l.wochentag}-${von.replace(':', '')}@akademie.matchunt.de`,
      `DTSTAMP:${stempel}`,
      `DTSTART;TZID=Europe/Berlin:${tag}T${zeitText(von)}`,
      `DTEND;TZID=Europe/Berlin:${tag}T${zeitText(ende)}`,
      wiederholung(l.wochentag),
      `SUMMARY:${escape(`Live-Runde · ${l.gruppe}`)}`,
      `DESCRIPTION:${escape(l.link ? `Beitreten: ${l.link}` : 'Den Link zum Beitreten findest du in der Akademie unter Gruppe.')}`,
      ...(l.link ? [`URL:${l.link}`, `LOCATION:${escape(l.link)}`] : []),
      'END:VEVENT',
    );
  }

  z.push('END:VCALENDAR');
  return z.map(falten).join('\r\n') + '\r\n';
}

export function kalenderLaden(inhalt: string, name = 'matchunt-akademie-lernplan.ics') {
  const url = URL.createObjectURL(new Blob([inhalt], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
