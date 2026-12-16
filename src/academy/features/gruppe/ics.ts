// W7 · Kalender-Datei (.ics, RFC 5545) mit allen Live-Runden der Gruppe, im Browser gebaut.
// Zeiten in Europe/Berlin mit eigener VTIMEZONE, damit auch Kalender ohne Zeitzonen-Datenbank die
// Sommerzeit richtig setzen.
// ◆ Ein Abo (webcal://), das sich selbst aktualisiert, folgt; dafür braucht es eine Edge Function.
import { ablaufText, sicher, type Runde } from './daten';

const zwei = (n: number) => String(n).padStart(2, '0');

/** „20261215T180000“ als Wanduhrzeit in Berlin */
function berlin(iso: string) {
  const teile = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const t = (typ: string) => teile.find((p) => p.type === typ)?.value ?? '00';
  return `${t('year')}${t('month')}${t('day')}T${t('hour')}${t('minute')}${t('second')}`;
}

function stempelUtc(d = new Date()) {
  return `${d.getUTCFullYear()}${zwei(d.getUTCMonth() + 1)}${zwei(d.getUTCDate())}T${zwei(d.getUTCHours())}${zwei(d.getUTCMinutes())}${zwei(d.getUTCSeconds())}Z`;
}

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Zeilen länger als 75 Byte falten (RFC 5545, 3.1), ohne ein Zeichen zu zerschneiden. */
function falten(zeile: string) {
  const enc = new TextEncoder();
  if (enc.encode(zeile).length <= 75) return zeile;
  const teile: string[] = [];
  let aktuell = '';
  let bytes = 0;
  for (const z of zeile) {
    const n = enc.encode(z).length;
    if (bytes + n > (teile.length === 0 ? 75 : 74)) { teile.push(aktuell); aktuell = ''; bytes = 0; }
    aktuell += z;
    bytes += n;
  }
  teile.push(aktuell);
  return teile.join('\r\n ');
}

export function rundenKalender(gruppe: string, runden: Runde[], trainerin: string | null, gruppenLink: string | null, jetzt = new Date()) {
  const stempel = stempelUtc(jetzt);
  const z: string[] = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Matchunt//Akademie Live-Runden//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escape(`Live-Runden · ${gruppe}`)}`, 'X-WR-TIMEZONE:Europe/Berlin',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
  ];
  for (const r of runden) {
    const link = sicher(r.join_url) ?? sicher(gruppenLink);
    z.push(
      'BEGIN:VEVENT',
      `UID:live-runde-${r.id}@akademie.matchunt.de`,
      `DTSTAMP:${stempel}`,
      `DTSTART;TZID=Europe/Berlin:${berlin(r.starts_at)}`,
      `DTEND;TZID=Europe/Berlin:${berlin(r.ends_at)}`,
      `SUMMARY:${escape(`Live-Runde ${r.nr} · ${r.titel}`)}`,
      `DESCRIPTION:${escape(`${ablaufText(r, trainerin)}\n${link ? `Beitreten: ${link}` : 'Den Link zum Beitreten findest du in der Akademie unter Gruppe.'}`)}`,
      ...(link ? [`URL:${link}`, `LOCATION:${escape(link)}`] : []),
      'END:VEVENT',
    );
  }
  z.push('END:VCALENDAR');
  return z.map(falten).join('\r\n') + '\r\n';
}

export function dateiLaden(inhalt: string, name: string) {
  const url = URL.createObjectURL(new Blob([inhalt], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
