import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// Bausteine der Übersicht im Bento-Stil (W26, V2). Funktionen liefern ihre Teile über die Steckplätze
// in features/typen.ts (kachel, heute, woche, stand, held) und nutzen dafür nur diese Bausteine.
// Vorbilder: Maven „This week“, Things „Heute“, Linear Inbox, Apple Fitness (eine Aussage je Kachel).

/** Farbe der Kacheln einer Funktion (lernen, ueben, gruppe, pruefung); die Übersicht setzt sie je Funktion. */
export const KachelFarbe = createContext<string | undefined>(undefined);

const WOCHENTAG_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WOCHENTAG_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

/** Montag 0:00 der laufenden Woche (Ortszeit). */
export function wochenAnfang(jetzt = new Date()) {
  const d = new Date(jetzt);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** 0 = Montag … 6 = Sonntag */
export function wochentagIndex(d = new Date()) {
  return (d.getDay() + 6) % 7;
}

/**
 * Kachel im Raster. Die ganze Fläche ist über die Aktion anklickbar (der Link legt sich über die Kachel);
 * weitere Links oder Knöpfe in der Kachel bekommen die Klasse `bn-vorne`, damit sie darüber liegen.
 */
export function Kachel({
  icon: Icon, bereich, titel, children, aktion, to, gross, className,
}: {
  icon?: LucideIcon;
  bereich: string;
  titel?: ReactNode;
  children?: ReactNode;
  aktion?: string;
  to?: string;
  /** 8 statt 4 Spalten */
  gross?: boolean;
  className?: string;
}) {
  const farbe = useContext(KachelFarbe);
  return (
    <section className={`bn-kachel ${gross ? 'bn-gross' : ''} ${className ?? ''}`} data-farbe={farbe}>
      <h2 className="bn-bereich">{Icon && <Icon className="h-4 w-4" aria-hidden="true" />}{bereich}</h2>
      {titel && <p className="bn-titel">{titel}</p>}
      {children}
      {aktion && to && <Link to={to} className="bn-aktion">{aktion}<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>}
    </section>
  );
}

/** Eine Zeile in „Heute“. Erledigtes bleibt bis zum nächsten Tag abgehakt stehen. */
export function HeuteZeile({ text, meta, to, erledigt }: { text: string; meta?: string; to?: string; erledigt?: boolean }) {
  const inhalt = (
    <>
      <span className="bn-haken" aria-hidden="true">{erledigt && <Check strokeWidth={3} />}</span>
      <span className="bn-heute-text">{text}{erledigt && <span className="sr-only"> (erledigt)</span>}</span>
      {meta && <span className="bn-heute-meta">{meta}</span>}
    </>
  );
  return (
    <li className="bn-heute-zeile" data-erledigt={erledigt || undefined}>
      {to && !erledigt ? <Link to={to}>{inhalt}</Link> : <span>{inhalt}</span>}
    </li>
  );
}

/**
 * Ein Termin in „Diese Woche“. Entweder `wann` (Datum mit Uhrzeit; reine Datumsangaben bitte als
 * lokales Date übergeben, nicht als „2026-12-15“) oder `tag` (0 = Montag) für wiederkehrende Termine.
 * Termine außerhalb der laufenden Woche erscheinen nicht.
 */
export function WocheTermin({ wann, tag, titel, zeit, to }: { wann?: Date | string; tag?: number; titel: string; zeit?: string; to?: string }) {
  let t = tag;
  if (t === undefined && wann) {
    const d = typeof wann === 'string' ? new Date(wann) : wann;
    t = Math.floor((d.getTime() - wochenAnfang().getTime()) / 86_400_000);
  }
  if (t === undefined || t < 0 || t > 6) return null;
  const inhalt = (
    <>
      <span className="bn-termin-tag">{WOCHENTAG_KURZ[t]}</span>
      <span className="sr-only">{WOCHENTAG_LANG[t]}: </span>
      <span className="bn-termin-titel">{titel}</span>
      {zeit && <span className="bn-termin-zeit">{zeit}</span>}
    </>
  );
  return (
    <li className="bn-termin" style={{ gridColumn: t + 1, ['--tag' as string]: t }} data-heute={t === wochentagIndex() || undefined} title={zeit ? `${titel} · ${zeit}` : titel}>
      {to ? <Link to={to} className="bn-vorne">{inhalt}</Link> : inhalt}
    </li>
  );
}

/** Kopfzeile der Wochenleiste: Mo 9. … So 15., heute hervorgehoben. */
export function WocheKopf() {
  const start = wochenAnfang();
  const heute = wochentagIndex();
  return (
    <>
      {WOCHENTAG_KURZ.map((k, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return (
          <li key={k} className="bn-tag" style={{ gridColumn: i + 1, gridRow: 1 }} data-heute={i === heute || undefined} aria-hidden="true">
            {k} {d.getDate()}.{i === heute && <span> · heute</span>}
          </li>
        );
      })}
    </>
  );
}

/**
 * Segmentleiste: 'voll' = grün (bestanden, bestätigt, angenommen), 'teil' = schwarz (eingereicht, angewandt),
 * leer = grau. Nur zur Anzeige; die Zahl steht immer als Text daneben.
 */
export function Segmente({ werte }: { werte: ('voll' | 'teil' | undefined)[] }) {
  return <span className="bn-segmente" aria-hidden="true">{werte.map((w, i) => <i key={i} data-voll={w === 'voll' || undefined} data-teil={w === 'teil' || undefined} />)}</span>;
}

/** Eine Zeile in „Dein Stand“: Text und Segmente oder ein Hinweis. */
export function StandZeile({ text, gesamt, gefuellt = 0, teil = 0, hinweis }: { text: string; gesamt?: number; gefuellt?: number; teil?: number; hinweis?: string }) {
  return (
    <div className="bn-stand-zeile">
      <span>{text}</span>
      {gesamt
        ? <Segmente werte={Array.from({ length: gesamt }, (_, i) => (i < gefuellt ? 'voll' : i < gefuellt + teil ? 'teil' : undefined))} />
        : <span className="bn-leise">{hinweis}</span>}
    </div>
  );
}

/**
 * Große Kachel oben links. Es gibt genau einen blauen Knopf auf der Seite, und der steht hier.
 * Funktionen mit einer eigenen Phase (Bewerbung, Zulassung, Abschluss) nutzen sie über den Steckplatz `held`.
 */
export function HeldKachel({
  icon: Icon, bereich, titel, text, ziel, knopf, zweit, rechts,
}: {
  icon?: LucideIcon;
  bereich: string;
  titel: ReactNode;
  text?: ReactNode;
  ziel?: ReactNode;
  knopf: { text: string; to: string };
  zweit?: { text: string; to: string };
  /** rechte Spalte, z. B. der Weg durchs Modul (am Handy ausgeblendet) */
  rechts?: ReactNode;
}) {
  const farbe = useContext(KachelFarbe);
  return (
    <section className="bn-kachel bn-held-kachel" data-zwei={rechts ? true : undefined} data-farbe={farbe}>
      <div className="bn-held-links">
        <h2 className="bn-bereich">{Icon && <Icon className="h-4 w-4" aria-hidden="true" />}{bereich}</h2>
        <p className="bn-held-titel">{titel}</p>
        {text && <p className="bn-meta">{text}</p>}
        {ziel && <p className="bn-ziel">{ziel}</p>}
        <div className="bn-held-knoepfe">
          <Link to={knopf.to} className="ak-knopf">{knopf.text} <ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>
          {zweit && <Link to={zweit.to} className="ak-knopf-rand">{zweit.text}</Link>}
        </div>
      </div>
      {rechts && <div className="bn-held-rechts">{rechts}</div>}
    </section>
  );
}

/** Platzhalter in fester Höhe, solange eine Kachel lädt (nichts springt). */
export function KachelGeruest({ gross }: { gross?: boolean }) {
  return <div className={`bn-kachel bn-geruest ${gross ? 'bn-gross' : ''}`} aria-hidden="true"><i /><i /><i /></div>;
}
