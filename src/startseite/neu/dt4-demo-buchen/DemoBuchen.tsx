// Neue Sektion DT4 „Demo buchen“ (30.11.2026, Marko: DT1 Kalender und DT3 Gründer-Leiste zusammenlegen, Variante A,
// „nur den Kalender und danach die restlichen Infos im Fenster, das sich öffnet, nachdem er einen Termin geklickt hat“).
// Links Überschrift, Gründer und drei Punkte. Rechts ein Kalender zum Klicken: zwei Wochen Mo–Fr, blättern, Tag wählen,
// freie Zeiten erscheinen. Ein Klick auf eine Zeit öffnet ein Fenster mit Name, Firma, E-Mail (Telefon und Stelle
// freiwillig) und „Termin buchen“.
// Anbindung über website/demoApi.ts: Im Labor Beispielzeiten (fest aus dem Datum), Buchen tut nur so. In der App fragt die
// Fassung des Übernahme-Skripts die Function demo-termin: freie Zeiten aus Markos Kalender (Admin › Demo-Termine), der
// Termin entsteht mit Teams-Link in seinem Kalender, die Firma bekommt die Einladung.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { START_URL } from "@/startseite/nachbau/basis";
import { kl } from "@/startseite/nachbau/rampTakt";
import { useTx } from "@/startseite/website/uebersetzen";
import { useSeitenSprache } from "@/startseite/website/kontext";
import { RECHT } from "@/startseite/website/texte";
import { DEMO_ECHT, demoBuchen, demoZeiten, type DemoErgebnis, type DemoTag, type DemoZeiten } from "@/startseite/website/demoApi";
import "./dt4.css";

const DAUER = 20;
/** Foto des Gründers (30.11.2026, Marko: „nimm mein Bild von LinkedIn“). null = Platzhalter. */
const GRUENDER_FOTO: string | null = "/gruender/marko-benko.jpg";
const ZEITEN = ["09:00", "09:30", "11:00", "13:30", "14:30", "16:00"];
const PUNKTE = ["Ihre Stelle in der Plattform", "So suchen die Headhunter für Sie", "Was die Besetzung kostet"];
const SEITEN = 3; // so weit lässt sich blättern: drei mal zwei Wochen

type Zeit = { iso: string; label: string };
type Tag = { d: Date; k: string; zeiten: Zeit[]; vorbei: boolean };
type Felder = { name: string; firma: string; email: string; telefon: string; stelle: string };
const LEER: Felder = { name: "", firma: "", email: "", telefon: "", stelle: "" };

const schluessel = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const montag = (d: Date) => { const m = new Date(d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; };

/** Beispiel-Zeiten je Tag, fest aus dem Datum abgeleitet, damit sie beim Neuladen gleich bleiben. */
function beispielZeiten(d: Date): Zeit[] {
  const n = d.getDate() * 7 + d.getMonth() * 3;
  if (n % 9 === 0) return [];
  return ZEITEN.filter((_, i) => (n + i * 5) % 3 !== 0).map((label) => {
    const t = new Date(d);
    t.setHours(Number(label.slice(0, 2)), Number(label.slice(3)), 0, 0);
    return { iso: t.toISOString(), label };
  });
}

/** Echte freie Zeiten nach Tag in der Ortszeit des Besuchers (die Function liefert ISO-Zeiten). */
function nachOrtstag(tage: DemoTag[], ort: string): Map<string, Zeit[]> {
  const uhr = new Intl.DateTimeFormat(ort, { hour: "2-digit", minute: "2-digit" });
  const karte = new Map<string, Zeit[]>();
  for (const iso of tage.flatMap((t) => t.zeiten).sort()) {
    const d = new Date(iso);
    const k = schluessel(d);
    karte.set(k, [...(karte.get(k) ?? []), { iso, label: uhr.format(d) }]);
  }
  return karte;
}

/** Zehn Werktage (zwei Wochen Mo–Fr) ab dem Montag der aktuellen Woche, je Seite zwei Wochen weiter. */
function werktage(heute: Date, seite: number, echt: Map<string, Zeit[]> | null): Tag[] {
  const start = montag(heute);
  start.setDate(start.getDate() + seite * 14);
  const tage: Tag[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const vorbei = d < heute || (!echt && d <= heute); // Beispiel: frühestens morgen; echt: wie die Function rechnet
    const k = schluessel(d);
    tage.push({ d, k, vorbei, zeiten: vorbei ? [] : echt ? (echt.get(k) ?? []) : beispielZeiten(d) });
  }
  return tage;
}

const Haken = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
    <path d="m2.5 6.3 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function DemoBuchen() {
  const tx = useTx();
  const code = useSeitenSprache();
  const ort = code === "en" ? "en-GB" : code ?? "de-DE";
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(ort, o).format(d);

  // Das Datum erst im Browser setzen, sonst weicht die Seite vom Server ab.
  const [heute, setHeute] = useState<Date | null>(null);
  useEffect(() => { const h = new Date(); h.setHours(0, 0, 0, 0); setHeute(h); }, []);
  const [seite, setSeite] = useState(0);
  const [wahl, setWahl] = useState<string | null>(null);
  const [zeit, setZeit] = useState<Zeit | null>(null);
  // Echte Zeiten (App) oder null (Labor: Beispielzeiten). „laedt“ bis die Antwort da ist.
  const [api, setApi] = useState<DemoZeiten | null | "laedt">(DEMO_ECHT ? "laedt" : null);
  const laden = () => demoZeiten().then(setApi).catch(() => setApi({ verbunden: false, dauer: DAUER, tage: [] }));
  // Immer fragen: In der App kommen echte Zeiten, im Labor null (Beispielzeiten) oder mit ?demo=echt die echten.
  useEffect(() => { void laden(); }, []);
  const echt = api && api !== "laedt" ? api : null;
  const dauer = echt?.dauer ?? DAUER;
  const karte = echt ? nachOrtstag(echt.tage, ort) : null;
  const keineZeiten = !!echt && (!echt.verbunden || !echt.tage.length);

  const tage = heute && api !== "laedt" ? werktage(heute, seite, karte) : [];
  const tag = tage.find((t) => t.k === wahl && t.zeiten.length) ?? tage.find((t) => t.zeiten.length) ?? null;
  // Monat des ersten buchbaren Tags (heute zählt nicht, wenn nichts mehr frei ist).
  const monat = tage.length ? fmt((tage.find((t) => t.zeiten.length) ?? tage.find((t) => !t.vorbei) ?? tage[0]).d, { month: "long", year: "numeric" }) : "";

  // Fenster
  const fenster = useRef<HTMLDialogElement>(null);
  const [felder, setFelder] = useState<Felder>(LEER);
  const [fehler, setFehler] = useState<Partial<Record<keyof Felder, string>>>({});
  const [fertig, setFertig] = useState(false);
  const [sendet, setSendet] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [falle, setFalle] = useState("");
  const kurz = (d: Date) => `${fmt(d, { weekday: "short" }).replace(/\.$/, "")}, ${fmt(d, { day: "numeric", month: "short" }).replace(/\.$/, "")}`;
  const termin = zeit ? `${kurz(new Date(zeit.iso))} · ${zeit.label}` : "";

  const oeffnen = (z: Zeit) => { setZeit(z); setFertig(false); setFehler({}); setMeldung(null); fenster.current?.showModal(); };
  const schliessen = () => fenster.current?.close();
  const setze = (k: keyof Felder, v: string) => { setFelder((f) => ({ ...f, [k]: v })); if (fehler[k]) setFehler((e) => ({ ...e, [k]: undefined })); };

  const buchen = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const neu: typeof fehler = {};
    if (!felder.name.trim()) neu.name = tx("Bitte Ihren Namen eintragen.");
    if (!felder.firma.trim()) neu.firma = tx("Bitte Ihre Firma eintragen.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(felder.email.trim())) neu.email = tx("Bitte eine gültige E-Mail eintragen.");
    setFehler(neu);
    const erster = (Object.keys(neu) as (keyof Felder)[])[0];
    const form = e.currentTarget;
    if (erster) { form.querySelector<HTMLInputElement>(`[name="${erster}"]`)?.focus(); return; }
    if (!zeit || sendet) return;
    setSendet(true);
    setMeldung(null);
    const r: DemoErgebnis = await demoBuchen({
      start: zeit.iso, name: felder.name.trim(), firma: felder.firma.trim(), email: felder.email.trim(),
      telefon: felder.telefon.trim() || undefined, stelle: felder.stelle.trim() || undefined, website: falle, lang: code ?? "de",
    }).catch((): DemoErgebnis => ({ ok: false, meldung: tx("Das hat gerade nicht geklappt. Versuchen Sie es gleich noch einmal.") }));
    setSendet(false);
    if (r.ok) { setFertig(true); void laden(); return; }
    // Ausdrücklich der Fehlerfall (die App prüft ohne strictNullChecks und engt sonst nicht ein).
    const f = r as Extract<DemoErgebnis, { ok: false }>;
    if (f.tage && echt) setApi({ ...echt, tage: f.tage }); // Zeit eben vergeben: frische Zeiten
    if (f.feld && f.feld in LEER) { setFehler({ [f.feld as keyof Felder]: f.meldung }); form.querySelector<HTMLInputElement>(`[name="${f.feld}"]`)?.focus(); return; }
    setMeldung(f.meldung);
  };

  const feld = (k: keyof Felder, titel: string, typ: string, auto: string, pflicht: boolean) => (
    <div className="dt4-feld">
      <label htmlFor={`dt4-${k}`}>{tx(titel)}{!pflicht && <small> · {tx("freiwillig")}</small>}</label>
      <input id={`dt4-${k}`} name={k} type={typ} required={pflicht} autoComplete={auto} value={felder[k]} onChange={(e) => setze(k, e.target.value)}
        aria-invalid={!!fehler[k]} aria-describedby={fehler[k] ? `dt4-f-${k}` : undefined} />
      {fehler[k] && <em id={`dt4-f-${k}`}>{fehler[k]}</em>}
    </div>
  );

  return (
    <section className="dt4">
      <div className="mu-wrap dt4-raster">
        <div className="dt4-text">
          <h2 className="mu-h1">{tx("Sehen Sie Matchunt mit Ihrer Stelle.")}</h2>
          <div className="dt4-wer">
            <span className="dt4-foto" aria-hidden="true">
              {GRUENDER_FOTO
                ? <img src={GRUENDER_FOTO} alt="" />
                : <svg viewBox="0 0 24 24"><path d="M12 4.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM5 20c.8-4 3.5-5.5 7-5.5s6.2 1.5 7 5.5" /></svg>}
            </span>
            <span>
              <b>{tx("Mit Marko Benko, Gründer")}</b>
              <small>{tx("Besetzt selbst Stellen · {n} Minuten per Video", { n: dauer })}</small>
            </span>
          </div>
          <ul className="dt4-punkte">{PUNKTE.map((p) => <li key={p}><span><Haken /></span>{tx(p)}</li>)}</ul>
          <a className="dt4-zweit" href={START_URL}>{tx("Lieber gleich die Stelle ausschreiben ›")}</a>
        </div>

        <div className="dt4-kalender mu-karte">
          <div className="dt4-kopf">
            <b>{tx("Demo buchen")}</b>
            <span className="dt4-blaettern">
              <button type="button" onClick={() => setSeite((s) => s - 1)} disabled={seite === 0} aria-label={tx("Frühere Tage")}>‹</button>
              <span aria-live="polite">{monat}</span>
              <button type="button" onClick={() => setSeite((s) => s + 1)} disabled={seite === SEITEN - 1} aria-label={tx("Spätere Tage")}>›</button>
            </span>
          </div>
          <div className="dt4-tage" role="group" aria-label={tx("Tag wählen")}>
            {["Mo", "Di", "Mi", "Do", "Fr"].map((t) => <small key={t} aria-hidden="true">{tx(t)}</small>)}
            {(tage.length ? tage : Array.from({ length: 10 }, () => null)).map((t, i) => t ? (
              <button key={t.k} type="button" disabled={!t.zeiten.length} aria-pressed={t.k === tag?.k}
                className={kl(t.zeiten.length > 0 && "frei", t.k === tag?.k && "wahl")}
                aria-label={`${fmt(t.d, { weekday: "long", day: "numeric", month: "long" })}${t.zeiten.length ? "" : ` · ${tx("keine freien Zeiten")}`}`}
                onClick={() => setWahl(t.k)}>{t.d.getDate()}</button>
            ) : <span key={i} className="dt4-platzhalter" />)}
          </div>
          <div className="dt4-zeiten-kopf">
            {api === "laedt" ? tx("Freie Zeiten werden geladen …")
              : keineZeiten ? tx("Gerade sind keine Zeiten frei.")
              : tag ? tx("Freie Zeiten am {tag}", { tag: fmt(tag.d, { weekday: "long", day: "numeric", month: "long" }) })
              : tx("In diesen zwei Wochen ist nichts mehr frei. Blättern Sie weiter.")}
          </div>
          <div className="dt4-zeiten" key={tag?.k ?? "leer"}>
            {keineZeiten
              ? <a className="dt4-zweit" href={START_URL}>{tx("Stelle kostenlos ausschreiben ›")}</a>
              : tag?.zeiten.map((z, i) => (
                <button key={z.iso} type="button" style={{ animationDelay: `${i * 40}ms` }} onClick={() => oeffnen(z)}>{tx("{z} Uhr", { z: z.label })}</button>
              ))}
          </div>
          <small className="dt4-hinweis">{tx("{n} Min · Video · Zeiten in Ihrer Ortszeit", { n: dauer })}</small>
        </div>
      </div>
      {!echt && api !== "laedt" && <div className="mu-wrap"><small className="dt4-platz">{tx(GRUENDER_FOTO ? "Buchung folgt · Zeiten nur Beispiel" : "Foto und Buchung folgen · Zeiten nur Beispiel")}</small></div>}

      <dialog ref={fenster} className="dt4-fenster" aria-labelledby="dt4-titel"
        onClose={() => { setFelder(LEER); setFehler({}); setFertig(false); setMeldung(null); setFalle(""); }}
        onClick={(e) => { if (e.target === e.currentTarget) schliessen(); }}>
        <div className="dt4-innen">
          <button type="button" className="dt4-zu" onClick={schliessen} aria-label={tx("Schließen")}>×</button>
          {!fertig ? (
            <form onSubmit={buchen} noValidate>
              <small className="dt4-oben">{tx("Ihre Demo mit dem Gründer")}</small>
              <h3 className="mu-h3" id="dt4-titel">{termin}</h3>
              <p className="dt4-unter">
                {tx("{n} Minuten per Video.", { n: dauer })}{" "}
                <button type="button" className="dt4-link" onClick={schliessen}>{tx("Andere Zeit wählen")}</button>
              </p>
              <div className="dt4-felder">
                {feld("name", "Ihr Name", "text", "name", true)}
                {feld("firma", "Firma", "text", "organization", true)}
                {feld("email", "Geschäftliche E-Mail", "email", "email", true)}
                {feld("telefon", "Telefon", "tel", "tel", false)}
                {feld("stelle", "Welche Stelle möchten Sie zeigen?", "text", "off", false)}
              </div>
              {/* Bot-Falle: für Menschen unsichtbar, Bots füllen es aus. */}
              <input className="dt4-falle" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={falle} onChange={(e) => setFalle(e.target.value)} />
              {meldung && <p className="dt4-meldung" role="alert">{meldung}</p>}
              <button type="submit" className="mu-knopf dt4-buchen" disabled={sendet} aria-busy={sendet}>{sendet ? tx("Wird gebucht …") : tx("Termin buchen")}</button>
              <p className="dt4-recht">
                {tx("Ihre Angaben nutzen wir für diesen Termin.")} <a href={RECHT.datenschutz} target="_blank" rel="noreferrer">{tx("Datenschutz")}</a>
              </p>
            </form>
          ) : (
            <div className="dt4-fertig" role="status">
              <span className="dt4-fertig-haken"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
              <h3 className="mu-h3" id="dt4-titel">{tx("Termin steht: {termin}", { termin })}</h3>
              <p className="dt4-unter">{tx("Die Einladung mit dem Teams-Link kommt an {email}.", { email: felder.email.trim() })}</p>
              {!echt && <small className="dt4-platz">{tx("Beispiel: Es wird noch nichts verschickt")}</small>}
              <button type="button" className="mu-knopf dt4-buchen" onClick={schliessen}>{tx("Fertig")}</button>
            </div>
          )}
        </div>
      </dialog>
    </section>
  );
}
