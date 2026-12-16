// Fassung 60.4 „Plattform“ (26.11.2026, Markos Wunsch): wie 60.3 (blaues Feld, dritte Karte „Läuft mit Ihren
// Werkzeugen“), aber an der Stelle der fünften Karte „Vom Angebot zur Unterschrift“ steht jetzt die Geschichte aus
// Sektion 100 (neu/k14): Die passende Person hat einen Job und liest keine Anzeigen; ein Headhunter spricht sie an.
// Karten 1, 2 und 4 sind aus 60.2 übernommen (dort privat, darum hier kopiert); 60.2 und 60.3 bleiben unverändert.
// 27.11.2026: Texte laufen über tx() (Wörterbuch website/uebersetzung/plattform.ts); Schlüssel, Klassen, data-stufe bleiben deutsch.
import type { CSSProperties, ReactNode } from "react";
import { START_URL, useSichtbar } from "@/startseite/nachbau/basis";
import { kl, useSchritte } from "@/startseite/nachbau/rampTakt";
import { hhFoto } from "@/startseite/matchunt/fotos";
import { Karte } from "@/startseite/matchunt/s60-2-plattform/Plattform";
import { Werkzeuge } from "@/startseite/matchunt/s60-3-plattform/Werkzeuge";
import { Vergleich } from "./Vergleich";
import { useTx } from "@/startseite/website/uebersetzen";
import "./pf4.css";

const STELLE = "Leitung Controlling";

const Haken = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
    <path d="m2.5 6.3 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Person = ({ klasse, foto }: { klasse?: string; foto?: number }) => {
  const bild = foto == null ? null : hhFoto(foto);
  return (
    <span className={kl("s602-person", klasse)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {bild ? <img src={bild} alt="" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9.2" r="4" /><path d="M4 22c0-4.6 3.6-7.4 8-7.4s8 2.8 8 7.4z" /></svg>}
    </span>
  );
};

/* 1 · Aufnahme aus Ihrer Anzeige */
const ETAPPEN = ["Eckdaten", "Vergütung", "Konditionen", "Anforderungen", "Rahmendaten"];
const FELDER: [string, string][] = [["Arbeitsmodell", "Hybrid"], ["Erfahrung", "ab 8 Jahren"], ["Führung", "Team von 6"], ["Aufgaben", "Abschluss, Planung, Reporting"]];
const TAKT_1 = [900, 750, 750, 750, 750, 1500, 2800, 500] as const;
/** `mehr` (Galerie 60.8, 12.12.2026): dieselbe Karte, dazu die eingelesene Anzeige, Fortschritt, Gehalt mit einem Klick
 *  und was nach dem Einreichen passiert. Ohne Angabe wie bisher (60.4). */
export function Aufnahme({ mehr }: { mehr?: boolean } = {}) {
  if (mehr) return <AufnahmeMehr />;
  return <AufnahmeEinfach />;
}
function AufnahmeEinfach() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_1, 6);
  const weg = s === 7;
  return (
    <Karte gross titel={tx("Aufnahme aus Ihrer Anzeige")} innenRef={ref} weg={weg}>
      <div className="s602-app">
        <div className="s602-etappen">{ETAPPEN.map((e, i) => <span key={e} className={kl(i === 0 && "da")}>{tx(e)}</span>)}</div>
        <strong className="s602-titel">{tx(STELLE)}</strong>
        <p className={kl("s602-hinweis s602-ein", s >= 5 && "an")}>{tx("Aus Ihrer Anzeige übernommen")} · <b>{tx("3 noch zu prüfen")}</b></p>
        <dl className="s602-felder">
          {FELDER.map(([n, w], i) => (
            <div key={n}>
              <dt>{tx(n)} <span className={kl("s602-ein", s >= i + 1 && "an")}>· {tx("aus der Anzeige")}</span></dt>
              <dd className={kl("s602-ein", s >= i + 1 && "an")}>{tx(w)}</dd>
            </div>
          ))}
          <div>
            <dt>{tx("Gehalt")}</dt>
            <dd className={kl(s >= 6 ? "s602-voll" : "s602-fehlt")}>{s >= 6 ? tx("95.000 – 110.000 €") : tx("fehlt noch")}</dd>
          </div>
        </dl>
        <span className={kl("s602-knopf", s >= 6 && "bereit")}>{tx("Weiter")}</span>
      </div>
    </Karte>
  );
}

/* 1b · Galerie: Aufnahme mit dem ganzen Weg (12.12.2026, Marko: „was will der Kunde hier sehen?“)
   Beantwortet drei Fragen: Wie fange ich an (Anzeige rutscht hinein), wie viel Arbeit ist das (Fortschritt, Gehalt mit
   einem Klick), was passiert danach (drei Schritte unter dem Knopf, leiten zur Karte „Wer sucht“ über).
   12.12.2026 (Marko: „wo sind die anderen Details der Stelle?“): statt drei Zeilen ein Raster mit allem, was aus der
   Anzeige übernommen wurde (Desktop acht Angaben + „6 weitere“, Handy sieben + „7 weitere“; zusammen immer 14), offen
   bleibt nur das Gehalt.
   0 Ablage leer · 1 Anzeige kommt · 2–4 Angaben füllen sich in Dreiergruppen · 5 Pause · 6 Gehalt fragen · 7 gewählt ·
   8 Schritte danach haken sich ab · 9 aus */
const TAKT_1M = [1000, 1100, 650, 650, 650, 900, 1000, 900, 3200, 500] as const;
// Reihenfolge zählt: die ersten sieben stehen auch auf dem Handy, die letzte nur ab 481 px
const ERKANNT: [string, string][] = [
  ["Standort", "München"], ["Arbeitsmodell", "Hybrid"], ["Erfahrung", "ab 8 Jahren"], ["Führung", "Team von 6"],
  ["Vertrag", "Unbefristet"], ["Start", "ab April"], ["Sprachen", "Deutsch, Englisch"], ["Systeme", "SAP S/4HANA"],
];
const ERKANNT_GESAMT = 14;
// [lang, kurz]: auf dem Handy die Kurzform, damit die Vorschläge in eine Zeile passen (sonst würden alle Karten länger)
const GEHALT_M: [string, string][] = [["80.000 – 95.000 €", "80–95 T€"], ["95.000 – 110.000 €", "95–110 T€"], ["über 110.000 €", "110+ T€"]];
const DANACH = ["Wir prüfen die Stelle", "Headhunter suchen, Ihr Firmenname bleibt verborgen", "Sie sehen, wer für Sie sucht"];
function AufnahmeMehr() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_1M, 8);
  const gruppe = Math.min(Math.max(s - 1, 0), 3); // so viele Dreiergruppen sind gefüllt
  const gehalt = s >= 7;
  const angaben = [0, 8, 11, ERKANNT_GESAMT][gruppe] + (gehalt ? 1 : 0);
  const sichtbar = (i: number) => gruppe > Math.floor(i / 3);
  return (
    <Karte gross titel={tx("Aufnahme aus Ihrer Anzeige")} innenRef={ref} weg={s === 9}>
      <div className="s602-app pf4-am">
        <div className={kl("pf4-am-quelle", s >= 1 && "da")}>
          <span className="pf4-am-leer">{tx("Anzeige ablegen, einfügen oder Link")}</span>
          <span className="pf4-am-datei">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
            <span>Leitung_Controlling.pdf · {tx("eingelesen")}</span>
            <em>{tx("noch etwa 3 Min.")}</em>
          </span>
        </div>
        <div className="s602-etappen pf4-am-etappen">{ETAPPEN.map((e, i) => <span key={e} className={kl(i === 0 && "da")}>{tx(e)}</span>)}</div>
        <strong className="s602-titel">{tx(STELLE)}</strong>
        <div className="pf4-am-fort" aria-hidden="true"><i style={{ width: `${Math.round((angaben / 18) * 100)}%` }} /></div>
        <p className={kl("s602-hinweis s602-ein", s >= 2 && "an")}>{tx("{n} von 18 Angaben aus Ihrer Anzeige", { n: angaben })}</p>
        <ul className="pf4-am-raster">
          {ERKANNT.map(([n, w], i) => (
            <li key={n} className={kl("s602-ein", i >= 7 && "pf4-am-gross", sichtbar(i) && "an")} style={{ transitionDelay: `${(i % 3) * 140}ms` }}>
              <small><Haken />{tx(n)}</small><b>{tx(w)}</b>
            </li>
          ))}
          <li className={kl("s602-ein pf4-am-weitere", sichtbar(8) && "an")} style={{ transitionDelay: "280ms" }}>
            <small>
              <span className="pf4-am-lang">{tx("+{n} weitere", { n: ERKANNT_GESAMT - ERKANNT.length })}</span>
              <span className="pf4-am-kurz">{tx("+{n} weitere", { n: ERKANNT_GESAMT - 7 })}</span>
            </small>
            <b>{tx("Aufgaben, Profil …")}</b>
          </li>
        </ul>
        <dl className="s602-felder pf4-am-offen">
          <div>
            <dt>{tx("Gehalt")}</dt>
            <dd className="pf4-am-gehalt">
              {s >= 6
                ? GEHALT_M.map(([g, k], i) => <span key={g} className={kl("pf4-am-chip", gehalt && i === 1 && "da", gehalt && i !== 1 && "weg")}><span className="pf4-am-lang">{tx(g)}</span><span className="pf4-am-kurz">{tx(k)}</span></span>)
                : <span className="s602-fehlt">{tx("fehlt noch")}</span>}
            </dd>
          </div>
        </dl>
        <span className={kl("s602-knopf", gehalt && "bereit")}>{tx("Weiter")}</span>
        <div className="pf4-am-danach">
          <small>{tx("Nach dem Einreichen")}</small>
          <ol>{DANACH.map((d, i) => <li key={d} className={kl(s >= 8 && "an")} style={{ transitionDelay: s >= 8 ? `${i * 450}ms` : "0ms" }}><i><Haken /></i>{tx(d)}</li>)}</ol>
        </div>
      </div>
    </Karte>
  );
}

/* 2 · Sie sehen, wer für Ihre Stelle sucht (Jobkarte aus „Meine Stellen“) */
const STAPEL: { name: string; stufe: string; note: string }[] = [
  { name: "Headhunter 1", stufe: "Gold Partner", note: "4,9" },
  { name: "Headhunter 2", stufe: "Silber Partner", note: "4,8" },
  { name: "Headhunter 3", stufe: "Partner", note: "4,7" },
];
const WEG = ["Suche", "Vorschläge", "Interviews", "Angebot", "Besetzt"];
// 0–4 wie 60.2 · 5–7 je eine Headhunter-Karte auf den Stapel · 8 stehen lassen · 9 blasser, dann von vorn
const TAKT_2 = [1000, 950, 950, 1300, 3200, 1000, 1000, 1000, 2600, 500] as const;
// 30.11.2026 (Marko: „nur 1 Kandidat im Rennen sieht mau aus“): Mit jedem Headhunter kommen Kandidaten dazu.
// [neu, im Rennen] ab Schritt 4; Beispielwerte, keine echten Daten (steht unter der Sektion).
const RENNEN: [number, number][] = [[1, 2], [2, 4], [3, 5], [4, 7]];
const NEUE = ["Leiter Controlling · 12 Jahre", "Controllerin · 9 Jahre", "Head of Finance · 15 Jahre", "Leiterin Controlling · 11 Jahre"];
/** `unten` (Galerie 60.8, 10.12.2026): ersetzt die ruhige zweite Stelle unten; ohne Angabe wie bisher (60.4). */
export function Suche({ unten }: { unten?: ReactNode } = {}) {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_2, 8);
  const weg = s === 9;
  const k = Math.max(0, s - 4); // angehängt: so viele Headhunter-Karten liegen schon auf dem Stapel
  const n = Math.min(s, 3);
  const stufe = s >= 7 ? 2 : s >= 4 ? 1 : 0;
  const r = Math.min(Math.max(s - 4, 0), 3); // wie weit das Rennen ist
  return (
    <Karte gross titel={tx("Sie sehen, wer für Ihre Stelle sucht")} innenRef={ref} weg={weg}>
      <div className="s602-app pf4-mit-stapel" data-stapel={k > 0}>
        <div className="s602-jobkopf">
          <span>
            <strong className="s602-titel">{tx(STELLE)}</strong>
            <small>{tx("Festanstellung · Hybrid · seit 3 Tagen")}</small>
          </span>
          <span className={kl("s602-rennen s602-ein", s >= 4 && "an")}>
            <Person klasse="neu" />
            <small key={r}><b>{tx("{n} neu", { n: RENNEN[r][0] })}</b> · {tx("{k} im Rennen", { k: RENNEN[r][1] })}</small>
          </span>
        </div>
        <div className="s602-weg">{WEG.map((w, i) => <i key={w} className={kl(i <= stufe && "an")} />)}</div>
        <div className="s602-wegnamen">{WEG.map((w, i) => <span key={w} className={kl(i === stufe && "da")}>{tx(w)}</span>)}</div>
        <div className="s602-fuss">
          <span className="s602-neues">
            {s >= 4 ? <><i className="s602-punkt" /><b>{tx("Neu:")}</b> <span key={r} className="pf4-neu-name">{tx(NEUE[r])}</span></> : n > 0 ? tx("Headhunter suchen gerade.") : " "}
          </span>
          <span className="s602-sucher">
            <span className="s602-gesichter">{[0, 1, 2].map((i) => <Person key={i} foto={i} klasse={kl("s602-ein", n > i && "an")} />)}</span>
            {n === 0 ? tx("Noch sucht kein Headhunter") : n === 1 ? tx("1 Headhunter sucht") : tx("{n} Headhunter suchen", { n })}
          </span>
        </div>
        {/* 26.11.2026 (Markos Wunsch): erst läuft alles wie in 60.2; danach schieben sich die Headhunter als Karten
            übereinander, mit Stufe und Bewertung. ACHTUNG: Eine Bewertung von Headhuntern für Kunden gibt es in der
            App noch nicht; die Werte sind Beispiele. */}
        <div className="pf4-stapel" data-an={k > 0} aria-hidden="true">
          {STAPEL.map((h, i) => {
            const da = k > i;
            return (
              <div key={h.name} className="pf4-sh" data-da={da} style={{ "--pos": da ? k - 1 - i : 0 } as CSSProperties}>
                <Person foto={i} />
                <span className="pf4-sh-wer"><b>{h.name}</b><small><em data-stufe={h.stufe}>{tx(h.stufe)}</em><span className="pf4-note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z" /></svg>{tx(h.note)}</span></small></span>
                <span className="pf4-sh-neu">{tx("sucht")}</span>
              </div>
            );
          })}
        </div>
      </div>
      {unten ?? (
        <div className="s602-app s602-ruhig">
          <div className="s602-jobkopf"><span><strong className="s602-titel">{tx("Bilanzbuchhaltung")}</strong><small>{tx("Festanstellung · Vor Ort · seit heute")}</small></span></div>
          <div className="s602-fuss">
            <span className="s602-neues">{tx("Headhunter suchen gerade.")}</span>
            <span className="s602-sucher"><span className="s602-gesichter"><Person foto={3} /></span>{tx("1 Headhunter sucht")}</span>
          </div>
        </div>
      )}
    </Karte>
  );
}

/* 4 · Interviews mit Terminvorschlag */
const TERMINE = [["Di", "10:00"], ["Mi", "14:30"], ["Do", "09:00"]];
const TAKT_4 = [1000, 1100, 1000, 900, 2800, 500] as const;
export function Interview() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_4, 4);
  const weg = s === 5;
  const gewaehlt = s >= 1;
  const fest = s >= 4;
  return (
    <Karte titel={tx("Interviews mit Terminvorschlag")} innenRef={ref} weg={weg}>
      <div className="s602-app">
        <div className="s602-jobkopf s602-mitte">
          <span className="s602-wer"><Person /><strong className="s602-titel">{tx("Interview · Kandidat {n}", { n: 1 })}</strong></span>
        </div>
        <em className="s602-stand s602-links">{tx("Im Interviewprozess")}</em>
        <div className="s602-termine">
          {TERMINE.map(([tag, zeit], i) => (
            <div key={tag} className={kl(gewaehlt && i === 1 && "wahl", fest && i !== 1 && "blass")}>
              <b>{tx(tag)}</b><span>{tx("{z} Uhr", { z: zeit })}</span>
              {i === 1 && <i className={kl("s602-ein", fest && "an")}><Haken /></i>}
            </div>
          ))}
        </div>
        <span className={kl("s602-knopf", gewaehlt && "bereit", s === 3 && "druck", fest && "fest")}>{fest ? tx("Termin steht") : tx("Termin bestätigen")}</span>
      </div>
    </Karte>
  );
}

/* 5 · Die passende Person liest keine Anzeigen (aus Sektion 100) */
// 0 Person bei der Arbeit · 1 Anzeige zieht ungelesen vorbei · 2 Headhunter schreibt · 3 Antwort · 4 stehen lassen · 5 blasser, von vorn
const TAKT_5 = [1000, 1800, 1400, 1200, 3200, 500] as const;
const STAND = ["Bei der Arbeit", "Liest keine Anzeigen", "Liest keine Anzeigen", "Gespräch vereinbart", "Gespräch vereinbart", "Gespräch vereinbart"];
export function SuchtNicht() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_5, 4);
  const weg = s === 5;
  return (
    <Karte titel={tx("Die passende Person liest keine Anzeigen.")} innenRef={ref} weg={weg}>
      <div className="s602-app pf4-app">
        <div className="s602-jobkopf s602-mitte">
          <span className="s602-wer"><Person /><span><strong className="s602-titel">{tx(STELLE)}</strong><small>{tx("Hat einen Job · Beispiel")}</small></span></span>
          <span className={kl("pf4-stand", s >= 3 && "gut")} key={STAND[s]}>{tx(STAND[s])}</span>
        </div>
        <div className={kl("pf4-anzeige", s === 1 && "vorbei", s >= 2 && "fort")}><small>{tx("Stellenanzeige")}</small><i /><i /><em>{tx("ungelesen")}</em></div>
        <div className="pf4-chat">
          <p className={kl("pf4-hh s602-ein", s >= 2 && "an")}><small>{tx("Headhunter")}</small>{tx("Darf ich Ihnen eine Stelle zeigen?")}</p>
          <p className={kl("pf4-antwort s602-ein", s >= 3 && "an")}>{tx("Gern, rufen Sie mich an.")}</p>
        </div>
      </div>
    </Karte>
  );
}

/* 6 · Bis zur Unterschrift ohne Mail-Pingpong (30.11.2026, Marko: Fassung 1 „Fortschritt einer Kandidatin“).
   Gleicher Balken wie in „Sie sehen, wer für Ihre Stelle sucht“, hier füllt er sich von links. 0 leer · 1 Feedback ·
   2 Gespräch · 3 Angebot · 4 Vertrag unterschrieben (stehen lassen) · 5 ganz ausblenden, dann von vorn (kein
   halb blasser Zwischenstand mehr). Vertrag ohne DocuSign-Namen, solange DocuSign im Demo-Modus läuft. */
const TAKT_6 = [900, 1700, 1700, 1700, 2900, 600] as const;
const WEG_F = ["Feedback", "Gespräch", "Angebot", "Vertrag"];
const STAND_F = ["", "Ihr Feedback: passt", "Gespräch Mi, 14:30", "Zusage zum Angebot", "Vertrag unterschrieben"];
/** Details der senkrechten Schritte (Galerie 60.8): dort stehen die vier Schritte untereinander. */
const DETAIL_F = ["Ihr Feedback: passt", "Mi, 14:30 per Teams", "Zusage zum Angebot", "Über Matchunt unterschrieben"];
export function FeedbackVertrag() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLElement>(0.35);
  const s = useSchritte(da, TAKT_6, 4);
  const voll = s === 5 ? 4 : s;
  return (
    <Karte titel={tx("Bis zur Unterschrift ohne Mail-Pingpong.")} innenRef={ref} weg={false}>
      <div className={kl("s602-app pf4-f", s === 5 && "aus", s === 0 && "neu")}>
        <div className="s602-jobkopf s602-mitte">
          <span className="s602-wer"><Person /><span><strong className="s602-titel">{tx("Kandidatin 1")}</strong><small>{tx(STELLE)}</small></span></span>
          {voll > 0 && <em className={kl("s602-stand pf4-f-stand", voll === 4 && "fertig")} key={voll}>{voll === 4 && <Haken />}{tx(STAND_F[voll])}</em>}
        </div>
        <div className="s602-weg pf4-f-weg">{WEG_F.map((w, i) => <i key={w} className={kl(i < voll && "an")} />)}</div>
        <div className="s602-wegnamen">{WEG_F.map((w, i) => <span key={w} className={kl(i === voll - 1 && "da")}>{tx(w)}</span>)}</div>
        <ol className="pf4-f-liste">
          {WEG_F.map((w, i) => (
            <li key={w} className={kl(i < voll && "an", i === voll - 1 && "da")}>
              <i>{i < voll ? <Haken /> : i + 1}</i>
              <span><b>{tx(w)}</b><small>{tx(DETAIL_F[i])}</small></span>
            </li>
          ))}
        </ol>
      </div>
    </Karte>
  );
}

/** Galerie 60.8 (10.12.2026, Marko: „das hier in die Karte mit rein“): der Weg bis zur Unterschrift als Kasten unten in
 *  „Sie sehen, wer für Ihre Stelle sucht“. Gleicher Takt wie FeedbackVertrag, waagerecht (Balken und Namen), ohne Liste.
 *  Die Kandidatin gehört zur zweiten Stelle (Bilanzbuchhaltung): oben läuft „Leitung Controlling“ erst bis „Interviews“. */
export function UnterschriftKurz() {
  const tx = useTx();
  const [ref, da] = useSichtbar<HTMLDivElement>(0.35);
  const s = useSchritte(da, TAKT_6, 4);
  const voll = s === 5 ? 4 : s;
  return (
    <div ref={ref} className={kl("s602-app pf4-uk", s === 5 && "aus", s === 0 && "neu")}>
      <div className="s602-jobkopf s602-mitte">
        <span className="s602-wer"><Person /><span><strong className="s602-titel">{tx("Kandidatin 1")}</strong><small>{tx("Bilanzbuchhaltung")} · {tx("ohne Mail-Pingpong")}</small></span></span>
        {voll > 0 && <em className={kl("s602-stand pf4-f-stand", voll === 4 && "fertig")} key={voll}>{voll === 4 && <Haken />}{tx(STAND_F[voll])}</em>}
      </div>
      <div className="s602-weg pf4-f-weg">{WEG_F.map((w, i) => <i key={w} className={kl(i < voll && "an")} />)}</div>
      <div className="s602-wegnamen">{WEG_F.map((w, i) => <span key={w} className={kl(i === voll - 1 && "da")}>{tx(w)}</span>)}</div>
    </div>
  );
}

/** wie 60.3, fünfte Karte aus Sektion 100 */
export function Plattform4({ fuenfte }: { fuenfte?: ReactNode } = {}) {
  const tx = useTx();
  return (
    <section className="s602 s603-quer">
      <div className="mu-wrap">
        {/* 30.11.2026 (Marko, Kombination 4): Überschrift aus Sicht des Kunden, die Plattform steht in der Zeile darunter.
            Bisher: „Die Headhunter-Plattform für die ganze Besetzung.“ (in 60.2, pf5–pf7 unverändert). */}
        <h2 className="mu-h2 s602-h2">{tx("Ihr Arbeitsplatz für jede Besetzung.")}</h2>
        <p className="pf4-unter">{tx("Eine Plattform für alles: Anzeige hochladen, Headhunter suchen lassen, Kandidaten ansehen, Interviews planen, Feedback geben, Vertrag schicken.")}</p>
        <div className="s602-knoepfe">
          <a className="mu-knopf" href={START_URL}>{tx("Stelle beschreiben")}</a>
          <a className="mu-knopf s602-zweit" href="#s602-ablauf">{tx("Ablauf ansehen")}</a>
        </div>
        <div className="s602-raster" id="s602-ablauf">
          <Aufnahme />
          <Suche />
          <Werkzeuge />
          {/* 30.11.2026 (Marko, Variante B): Vergleich statt „Interviews mit Terminvorschlag“ und „Die passende Person
              liest keine Anzeigen.“ (beide bleiben exportiert, pf5–pf7 nutzen sie weiter). */}
          {fuenfte ?? <Vergleich />}
          <FeedbackVertrag />
        </div>
        <p className="mu-klein s602-note">{tx("Beispiel, keine echten Daten.")}</p>
      </div>
    </section>
  );
}
