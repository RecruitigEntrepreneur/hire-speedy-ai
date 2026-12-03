// Neue Sektion HD14 „Gespräch mit dem Gründer“ (Für Headhunter, 02.12.2026): Fassung von DT4 „Demo buchen“
// (neu/dt4-demo-buchen) mit Inhalten für Headhunter. Aussehen, Maße und Bewegung wie DT4: links Überschrift, Gründer
// und drei Punkte; rechts ein Kalender zum Klicken (zwei Wochen Mo–Fr, blättern, Tag wählen, freie Zeiten erscheinen).
// Ein Klick auf eine Zeit öffnet ein Fenster mit Name, E-Mail und Fachgebiet und „Gespräch buchen“.
// Anders als DT4 ohne Anbindung (kein website/demoApi): Die Zeiten sind Beispiele (fest aus dem Datum abgeleitet wie in
// DT4), Buchen tut nur so, es wird nichts verschickt. Der Hinweis „Zeiten nur Beispiel“ steht unter der Sektion.
// Offene Prüfpunkte:
// - Echte Buchung: eigene Anbindung für Gespräche mit Headhuntern (Kalender des Gründers, Teams-Link) oder die
//   Demo-Termin-Function von DT4 mitnutzen? Bis dahin nur Beispiel.
// - Fachgebiet Pflicht oder freiwillig? (Hier Pflicht, wie Name und E-Mail.)
// - Dauer 20 Minuten aus DT4 übernommen; für das Gespräch mit Headhuntern bestätigen.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { BEWERBEN_URL } from "@/startseite/nachbau/basis";
import { kl } from "@/startseite/nachbau/rampTakt";
import { useTx } from "@/startseite/website/uebersetzen";
import { useSeitenSprache } from "@/startseite/website/kontext";
import { RECHT } from "@/startseite/website/texte";
import "./hd14.css";

const DAUER = 20;
/** Foto des Gründers (wie DT4). null = Platzhalter. */
const GRUENDER_FOTO: string | null = "/gruender/marko-benko.jpg";
const ZEITEN = ["09:00", "09:30", "11:00", "13:30", "14:30", "16:00"];
const PUNKTE = ["Wie eine Suche bei Matchunt abläuft", "Was du verdienst und wie du geschützt bist", "Ob Matchunt zu deiner Arbeit passt"];
const SEITEN = 3; // so weit lässt sich blättern: drei mal zwei Wochen

type Zeit = { iso: string; label: string };
type Tag = { d: Date; k: string; zeiten: Zeit[]; vorbei: boolean };
type Felder = { name: string; email: string; fach: string };
const LEER: Felder = { name: "", email: "", fach: "" };

/** Heutiges Datum nur im Browser (auf dem Server null), damit die Seite nicht vom Server abweicht. */
const keinAbo = () => () => {};
const heuteImBrowser = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const aufDemServer = () => null;

const schluessel = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const montag = (d: Date) => { const m = new Date(d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; };

/** Beispiel-Zeiten je Tag, fest aus dem Datum abgeleitet, damit sie beim Neuladen gleich bleiben (wie DT4). */
function beispielZeiten(d: Date): Zeit[] {
  const n = d.getDate() * 7 + d.getMonth() * 3;
  if (n % 9 === 0) return [];
  return ZEITEN.filter((_, i) => (n + i * 5) % 3 !== 0).map((label) => {
    const t = new Date(d);
    t.setHours(Number(label.slice(0, 2)), Number(label.slice(3)), 0, 0);
    return { iso: t.toISOString(), label };
  });
}

/** Zehn Werktage (zwei Wochen Mo–Fr) ab dem Montag der aktuellen Woche, je Seite zwei Wochen weiter; frühestens morgen. */
function werktage(heute: Date, seite: number): Tag[] {
  const start = montag(heute);
  start.setDate(start.getDate() + seite * 14);
  const tage: Tag[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const vorbei = d <= heute;
    tage.push({ d, k: schluessel(d), vorbei, zeiten: vorbei ? [] : beispielZeiten(d) });
  }
  return tage;
}

const Haken = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
    <path d="m2.5 6.3 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function Gruender() {
  const tx = useTx();
  const code = useSeitenSprache();
  const ort = code === "en" ? "en-GB" : code ?? "de-DE";
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(ort, o).format(d);

  // Das Datum erst im Browser setzen, sonst weicht die Seite vom Server ab.
  const heuteText = useSyncExternalStore(keinAbo, heuteImBrowser, aufDemServer);
  const heute = useMemo(() => { if (!heuteText) return null; const [j, m, t] = heuteText.split("-").map(Number); return new Date(j, m - 1, t); }, [heuteText]);
  const [seite, setSeite] = useState(0);
  const [wahl, setWahl] = useState<string | null>(null);
  const [zeit, setZeit] = useState<Zeit | null>(null);

  const tage = heute ? werktage(heute, seite) : [];
  const tag = tage.find((t) => t.k === wahl && t.zeiten.length) ?? tage.find((t) => t.zeiten.length) ?? null;
  // Monat des ersten buchbaren Tags (heute zählt nicht, wenn nichts mehr frei ist).
  const monat = tage.length ? fmt((tage.find((t) => t.zeiten.length) ?? tage.find((t) => !t.vorbei) ?? tage[0]).d, { month: "long", year: "numeric" }) : "";

  // Fenster
  const fenster = useRef<HTMLDialogElement>(null);
  const [felder, setFelder] = useState<Felder>(LEER);
  const [fehler, setFehler] = useState<Partial<Record<keyof Felder, string>>>({});
  const [fertig, setFertig] = useState(false);
  const [sendet, setSendet] = useState(false);
  const warte = useRef(0);
  useEffect(() => () => window.clearTimeout(warte.current), []);
  const kurz = (d: Date) => `${fmt(d, { weekday: "short" }).replace(/\.$/, "")}, ${fmt(d, { day: "numeric", month: "short" }).replace(/\.$/, "")}`;
  const termin = zeit ? `${kurz(new Date(zeit.iso))} · ${zeit.label}` : "";

  const oeffnen = (z: Zeit) => { setZeit(z); setFertig(false); setFehler({}); fenster.current?.showModal(); };
  const schliessen = () => fenster.current?.close();
  const setze = (k: keyof Felder, v: string) => { setFelder((f) => ({ ...f, [k]: v })); if (fehler[k]) setFehler((e) => ({ ...e, [k]: undefined })); };

  // Beispiel: prüft die Angaben wie DT4, verschickt aber nichts (keine Anbindung).
  const buchen = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const neu: typeof fehler = {};
    if (!felder.name.trim()) neu.name = tx("Bitte deinen Namen eintragen.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(felder.email.trim())) neu.email = tx("Bitte eine gültige E-Mail eintragen.");
    if (!felder.fach.trim()) neu.fach = tx("Bitte dein Fachgebiet eintragen.");
    setFehler(neu);
    const erster = (Object.keys(neu) as (keyof Felder)[])[0];
    if (erster) { e.currentTarget.querySelector<HTMLInputElement>(`[name="${erster}"]`)?.focus(); return; }
    if (!zeit || sendet) return;
    setSendet(true);
    warte.current = window.setTimeout(() => { setSendet(false); setFertig(true); }, 600);
  };

  const feld = (k: keyof Felder, titel: string, typ: string, auto: string) => (
    <div className="hd14-feld">
      <label htmlFor={`hd14-${k}`}>{tx(titel)}</label>
      <input id={`hd14-${k}`} name={k} type={typ} required autoComplete={auto} value={felder[k]} onChange={(e) => setze(k, e.target.value)}
        aria-invalid={!!fehler[k]} aria-describedby={fehler[k] ? `hd14-f-${k}` : undefined} />
      {fehler[k] && <em id={`hd14-f-${k}`}>{fehler[k]}</em>}
    </div>
  );

  return (
    <section className="hd14">
      <div className="mu-wrap hd14-raster">
        <div className="hd14-text">
          <h2 className="mu-h1">{tx("Sprich mit dem Gründer. Er ist selbst Headhunter.")}</h2>
          <div className="hd14-wer">
            <span className="hd14-foto" aria-hidden="true">
              {GRUENDER_FOTO
                ? <img src={GRUENDER_FOTO} alt="" />
                : <svg viewBox="0 0 24 24"><path d="M12 4.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM5 20c.8-4 3.5-5.5 7-5.5s6.2 1.5 7 5.5" /></svg>}
            </span>
            <span>
              <b>{tx("Mit Marko Benko, Gründer")}</b>
              <small>{tx("Besetzt selbst Stellen · {n} Minuten per Video", { n: DAUER })}</small>
            </span>
          </div>
          <ul className="hd14-punkte">{PUNKTE.map((p) => <li key={p}><span><Haken /></span>{tx(p)}</li>)}</ul>
          <a className="hd14-zweit" href={BEWERBEN_URL}>{tx("Lieber gleich als Headhunter bewerben ›")}</a>
        </div>

        <div className="hd14-kalender mu-karte">
          <div className="hd14-kopf">
            {/* „Zeit wählen“ statt „Gespräch buchen“: Der längere Titel passt am Handy (375 px) nicht neben das Blättern. */}
            <b>{tx("Zeit wählen")}</b>
            <span className="hd14-blaettern">
              <button type="button" onClick={() => setSeite((s) => s - 1)} disabled={seite === 0} aria-label={tx("Frühere Tage")}>‹</button>
              <span aria-live="polite">{monat}</span>
              <button type="button" onClick={() => setSeite((s) => s + 1)} disabled={seite === SEITEN - 1} aria-label={tx("Spätere Tage")}>›</button>
            </span>
          </div>
          <div className="hd14-tage" role="group" aria-label={tx("Tag wählen")}>
            {["Mo", "Di", "Mi", "Do", "Fr"].map((t) => <small key={t} aria-hidden="true">{tx(t)}</small>)}
            {(tage.length ? tage : Array.from({ length: 10 }, () => null)).map((t, i) => t ? (
              <button key={t.k} type="button" disabled={!t.zeiten.length} aria-pressed={t.k === tag?.k}
                className={kl(t.zeiten.length > 0 && "frei", t.k === tag?.k && "wahl")}
                aria-label={`${fmt(t.d, { weekday: "long", day: "numeric", month: "long" })}${t.zeiten.length ? "" : ` · ${tx("keine freien Zeiten")}`}`}
                onClick={() => setWahl(t.k)}>{t.d.getDate()}</button>
            ) : <span key={i} className="hd14-platzhalter" />)}
          </div>
          <div className="hd14-zeiten-kopf">
            {tag ? tx("Freie Zeiten am {tag}", { tag: fmt(tag.d, { weekday: "long", day: "numeric", month: "long" }) })
              : heute ? tx("In diesen zwei Wochen ist nichts mehr frei. Blättere weiter.") : " "}
          </div>
          <div className="hd14-zeiten" key={tag?.k ?? "leer"}>
            {tag?.zeiten.map((z, i) => (
              <button key={z.iso} type="button" style={{ animationDelay: `${i * 40}ms` }} onClick={() => oeffnen(z)}>{tx("{z} Uhr", { z: z.label })}</button>
            ))}
          </div>
          <small className="hd14-hinweis">{tx("{n} Min · Video · Zeiten in deiner Ortszeit", { n: DAUER })}</small>
        </div>
      </div>
      <div className="mu-wrap"><small className="hd14-platz">{tx(GRUENDER_FOTO ? "Buchung folgt · Zeiten nur Beispiel" : "Foto und Buchung folgen · Zeiten nur Beispiel")}</small></div>

      <dialog ref={fenster} className="hd14-fenster" aria-labelledby="hd14-titel"
        onClose={() => { window.clearTimeout(warte.current); setSendet(false); setFelder(LEER); setFehler({}); setFertig(false); }}
        onClick={(e) => { if (e.target === e.currentTarget) schliessen(); }}>
        <div className="hd14-innen">
          <button type="button" className="hd14-zu" onClick={schliessen} aria-label={tx("Schließen")}>×</button>
          {!fertig ? (
            <form onSubmit={buchen} noValidate>
              <small className="hd14-oben">{tx("Dein Gespräch mit dem Gründer")}</small>
              <h3 className="mu-h3" id="hd14-titel">{termin}</h3>
              <p className="hd14-unter">
                {tx("{n} Minuten per Video.", { n: DAUER })}{" "}
                <button type="button" className="hd14-link" onClick={schliessen}>{tx("Andere Zeit wählen")}</button>
              </p>
              <div className="hd14-felder">
                {feld("name", "Dein Name", "text", "name")}
                {feld("email", "E-Mail", "email", "email")}
                {feld("fach", "Dein Fachgebiet", "text", "off")}
              </div>
              <button type="submit" className="mu-knopf hd14-buchen" disabled={sendet} aria-busy={sendet}>{sendet ? tx("Wird gebucht …") : tx("Gespräch buchen")}</button>
              <p className="hd14-recht">
                {tx("Deine Angaben nutzen wir für dieses Gespräch.")} <a href={RECHT.datenschutz} target="_blank" rel="noreferrer">{tx("Datenschutz")}</a>
              </p>
            </form>
          ) : (
            <div className="hd14-fertig" role="status">
              <span className="hd14-fertig-haken"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
              <h3 className="mu-h3" id="hd14-titel">{tx("Gespräch steht: {termin}", { termin })}</h3>
              <p className="hd14-unter">{tx("Die Einladung mit dem Teams-Link kommt an {email}.", { email: felder.email.trim() })}</p>
              <small className="hd14-platz">{tx("Beispiel: Es wird noch nichts verschickt")}</small>
              <button type="button" className="mu-knopf hd14-buchen" onClick={schliessen}>{tx("Fertig")}</button>
            </div>
          )}
        </div>
      </dialog>
    </section>
  );
}
