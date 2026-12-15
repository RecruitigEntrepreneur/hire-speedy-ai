// Neue Sektion AK16 „Einstieg: Probier den ersten Anruf“ (Akademie-Startseite, Wireframe H1 vom 13.12.2026).
// Zeigt: links Plättchen, Überschrift mit Verlaufswort „Jetzt.“, ein Satz, Knopf Eignungscheck und Link zum Selbsttest;
// rechts eine Karte mit Herrn Brandt (erfundene Übungsfigur aus dem Trainingsraum der Akademie). Der Besucher wählt
// seinen ersten Satz, Herr Brandt antwortet, ein Hinweis sagt, was der Satz erfüllt. Zwei bis drei Züge, dann der
// Verweis auf die Akademie.
// Gesprächstexte: sinngemäß aus hire-speedy-ai, src/academy/features/training/baum.ts (Erstanruf, Stufe 1). Gekürzt
// und „Personalberatung“ durch „Headhunterin“ ersetzt; Brandts erste Antwort ohne „Ehrlich gesagt“.
// Bewegung: beim Sichtbarwerden „tippt“ Herr Brandt (drei Punkte), dann erscheint sein Satz und die drei Antworten
// nacheinander. Nach jeder Wahl wieder Tippen, dann Antwort und Hinweis. Nur transform/opacity; bei „weniger Bewegung“
// steht alles sofort da.
// Status der Aussagen:
// ◆ „In sechs Wochen“ (Dauer der Ausbildung, wie ak1)
// ✔ Herr Brandt, Anna Weber, Zeitrahmen 3:00 und die Hinweise „Name und Zweck in 20 Sekunden“ usw. gibt es so in der Akademie
// ⚠ Knopf „Eignungscheck starten“: führt bis zur Klärung in die App (AKADEMIE_START)
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { AKADEMIE_APP, AKADEMIE_START } from "../ak-gemeinsam";
import "./ak16.css";

type Guete = "gut" | "mittel" | "schlecht";
type ZugName = "einstieg" | "nachholen" | "zweck";
type Wahl = { guete: Guete; text: string; antwort: string; hinweis: string; weiter: ZugName | null };

const START = "Brandt, guten Tag.";
const ZUEGE: Record<ZugName, Wahl[]> = {
  einstieg: [
    { guete: "mittel", text: "Hallo! Wie geht es Ihnen denn heute?",
      antwort: "Danke, gut. Wer ist denn da, und worum geht es?", hinweis: "Kein Name, kein Zweck, nur Höflichkeit.", weiter: "nachholen" },
    { guete: "gut", text: "Guten Tag, Herr Brandt. Anna Weber, ich bin Headhunterin. Es geht um eine Vertriebsrolle. Passt es kurz?",
      antwort: "Eine Minute geht. Ich sitze aber im Großraumbüro. Worum geht es?", hinweis: "Name und Zweck in 20 Sekunden", weiter: "zweck" },
    { guete: "schlecht", text: "Ich habe eine Stelle, die Sie nicht ablehnen können.",
      antwort: "So etwas höre ich jede Woche. Wer sind Sie überhaupt?", hinweis: "Druck statt einer Frage.", weiter: "nachholen" },
  ],
  nachholen: [
    { guete: "gut", text: "Entschuldigung. Anna Weber, ich bin Headhunterin. Es geht um eine Vertriebsrolle, die zu Ihrem Werdegang passen könnte. Passt es kurz?",
      antwort: "Kurz. Ich sitze im Großraumbüro, also bitte knapp.", hinweis: "Name und Zweck nachgeholt.", weiter: "zweck" },
    { guete: "mittel", text: "Anna Weber. Ich hätte da etwas für Sie. Haben Sie zehn Minuten?",
      antwort: "Zehn Minuten habe ich hier nicht. Worum geht es, kurz bitte.", hinweis: "Name ja, aber kein Zweck.", weiter: "zweck" },
  ],
  zweck: [
    { guete: "mittel", text: "Es geht um die Leitung Vertrieb bei einem Mittelständler. Acht Leute im Team, das Fixgehalt liegt bei 120.000 Euro …",
      antwort: "Moment, Moment. Das ist mir gerade zu viel auf einmal.", hinweis: "Details zur Stelle statt einer Frage nach dem Interesse.", weiter: null },
    { guete: "gut", text: "Ein Antriebshersteller aus der Region Stuttgart sucht eine Leitung Vertrieb. Wäre ein Wechsel grundsätzlich ein Thema für Sie?",
      antwort: "Grundsätzlich … kommt drauf an. Was ist das für eine Firma?", hinweis: "Direkt nach dem Interesse gefragt.", weiter: null },
    { guete: "schlecht", text: "Schicken Sie mir doch einfach Ihren Lebenslauf, dann sehen wir weiter.",
      antwort: "Einfach so meinen Lebenslauf? Nein. Worum geht es denn konkret?", hinweis: "Lebenslauf verlangt, bevor das Interesse geklärt ist.", weiter: null },
  ],
};

type Eintrag = { wer: "brandt" | "du"; text: string; hinweis?: { gut: boolean; text: string } };
type Stand = { verlauf: Eintrag[]; zug: ZugName | null; gewaehlt: number | null; tippt: boolean; zeit: number; runde: number };
const ANFANG: Stand = { verlauf: [{ wer: "brandt", text: START }], zug: "einstieg", gewaehlt: null, tippt: false, zeit: 4, runde: 0 };
const GRENZE = 180; // höchstens 3:00, wie im Trainingsraum
const uhr = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** Gesprächszeit je Zug: Lesetempo am Telefon, etwa 15 Zeichen je Sekunde für beide Sätze. */
const dauer = (w: Wahl) => Math.ceil(w.text.length / 15) + Math.ceil(w.antwort.length / 15) + 1;
const ruhig = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Wählbare Texte (15.12.2026, für „Akademie B“). Ohne Angabe bleibt alles wie bisher. */
export type AnrufTexte = { plaette: string; titel: string; farbwort: string; satz: string; knopf: string; link: string; linkZiel: string; ende: string; eigeneZeile?: boolean };
const STANDARD: AnrufTexte = { plaette: "Matchunt Akademie · Ausbildung zum Headhunter", titel: "Probier den ersten Anruf.", farbwort: "Jetzt.",
  satz: "Herr Brandt ist Vertriebsleiter und hat wenig Zeit. In sechs Wochen lernst du, was du ihm in 20 Sekunden sagst.",
  knopf: "Eignungscheck starten", link: "Erst der Selbsttest", linkZiel: `${AKADEMIE_APP}/selbsttest`, ende: "Das ganze Gespräch übst du in der Akademie." };

export default function AnrufProbieren({ texte = STANDARD }: { texte?: AnrufTexte } = {}) {
  const ref = useRef<HTMLElement>(null);
  const verlaufRef = useRef<HTMLDivElement>(null);
  const wahlRef = useRef<HTMLDivElement>(null);
  const uhren = useRef<number[]>([]);
  const fokusFolgt = useRef(false);
  const [stand, setStand] = useState<Stand>(ANFANG);

  // Einstieg: Startlage erst setzen, wenn JavaScript läuft (ohne JS steht der Endzustand), dann einmal beim Sichtbarwerden.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || ruhig()) return;
    el.dataset.da = "nein";
    const b = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      el.dataset.da = "ja";
      b.disconnect();
    }, { threshold: 0.25 });
    b.observe(el);
    return () => { b.disconnect(); delete el.dataset.da; };
  }, []);
  useEffect(() => () => { uhren.current.forEach(clearTimeout); }, []);

  // Der Verlauf rollt zum neuesten Satz (innerhalb der Karte, die Seite bleibt stehen).
  useEffect(() => {
    const v = verlaufRef.current;
    if (v) v.scrollTo({ top: v.scrollHeight, behavior: ruhig() ? "auto" : "smooth" });
  }, [stand.verlauf.length, stand.tippt]);
  // Tastatur: wer mit der Tastatur gewählt hat, landet auf der ersten neuen Antwort (oder dem Knopf am Ende).
  useEffect(() => {
    if (!fokusFolgt.current || stand.gewaehlt !== null || stand.tippt) return;
    const ziel = wahlRef.current?.querySelector<HTMLElement>("button, a");
    if (ziel) { ziel.focus({ preventScroll: true }); fokusFolgt.current = false; }
  }, [stand.zug, stand.gewaehlt, stand.tippt, stand.runde]);

  const spaeter = (fn: () => void, ms: number) => { uhren.current.push(window.setTimeout(fn, ms)); };

  const waehle = (i: number) => {
    if (!stand.zug || stand.gewaehlt !== null) return;
    const w = ZUEGE[stand.zug][i];
    fokusFolgt.current = !!wahlRef.current?.contains(document.activeElement);
    const antwort: Eintrag = { wer: "brandt", text: w.antwort, hinweis: { gut: w.guete === "gut", text: w.hinweis } };
    const zeit = Math.min(GRENZE, stand.zeit + dauer(w));
    if (ruhig()) {
      setStand((s) => ({ ...s, verlauf: [...s.verlauf, { wer: "du", text: w.text }, antwort], zug: w.weiter, gewaehlt: null, zeit }));
      return;
    }
    setStand((s) => ({ ...s, verlauf: [...s.verlauf, { wer: "du", text: w.text }], gewaehlt: i }));
    spaeter(() => setStand((s) => ({ ...s, tippt: true })), 450);
    spaeter(() => setStand((s) => ({ ...s, tippt: false, verlauf: [...s.verlauf, antwort], zeit })), 450 + 1300);
    spaeter(() => setStand((s) => ({ ...s, zug: w.weiter, gewaehlt: null })), 450 + 1300 + 700);
  };

  const nochmal = () => {
    uhren.current.forEach(clearTimeout);
    uhren.current = [];
    fokusFolgt.current = true;
    setStand((s) => ({ ...ANFANG, runde: s.runde + 1 }));
  };

  const optionen = stand.zug ? ZUEGE[stand.zug] : [];
  const ende = !stand.zug && stand.gewaehlt === null && !stand.tippt;
  const begonnen = stand.verlauf.length > 1;

  return (
    <section ref={ref} className="ak16" aria-labelledby="ak16-titel">
      <div className="mu-wrap ak16-raster">
        <div className="ak16-text">
          <p className="ak16-plaette">{texte.plaette}</p>
          <h2 id="ak16-titel" className="mu-h1 ak16-titel">{texte.titel} <span className="ak16-farbwort" style={texte.eigeneZeile ? { display: "block" } : undefined}>{texte.farbwort}</span></h2>
          <p className="mu-text ak16-satz">{texte.satz}</p>
          <div className="ak16-wege">
            <a className="mu-knopf" href={AKADEMIE_START}>{texte.knopf}</a>
            <a className="mu-link ak16-link" href={texte.linkZiel}>{texte.link}</a>
          </div>
        </div>

        <div className="ak16-karte" role="group" aria-label="Übung: der erste Anruf bei Herrn Brandt">
          <div className="ak16-kopf">
            <span className="ak16-bild" aria-hidden="true">HB</span>
            <span className="ak16-wer"><b>Herr Brandt</b><span>Vertriebsleiter</span></span>
            <span className="ak16-zeit"><i aria-hidden="true" /><span className="ak16-uhr">{uhr(stand.zeit)}</span> von 3:00</span>
          </div>

          <div ref={verlaufRef} className="ak16-verlauf" role="log" aria-label="Gesprächsverlauf">
            <p className="ak16-lage">Dienstag, 10:40 Uhr · Du rufst Herrn Brandt im Büro an.</p>
            {stand.verlauf.map((e, i) => (
              <div key={i === 0 ? "start" : `${stand.runde}-${i}`} className={i === 0 ? "ak16-eintrag ak16-start" : "ak16-eintrag"} data-wer={e.wer}>
                {i === 0 && <span className="ak16-blase ak16-punkte ak16-start-punkte" data-wer="brandt" aria-hidden="true"><i /><i /><i /></span>}
                <p className="ak16-blase" data-wer={e.wer}><span className="ak16-unsichtbar">{e.wer === "du" ? "Du: " : "Herr Brandt: "}</span>{e.text}</p>
                {e.hinweis && (
                  <p className="ak16-hinweis" data-gut={e.hinweis.gut}>
                    <span className="ak16-zeichen" aria-hidden="true">{e.hinweis.gut ? "✓" : "!"}</span>
                    <span><span className="ak16-unsichtbar">Hinweis: </span>{e.hinweis.text}</span>
                  </p>
                )}
              </div>
            ))}
            {stand.tippt && <span className="ak16-blase ak16-punkte" data-wer="brandt" aria-label="Herr Brandt antwortet"><i /><i /><i /></span>}
          </div>

          <div ref={wahlRef} className="ak16-wahl" data-erst={stand.runde === 0 && !begonnen}>
            {ende ? (
              <div key={`ende-${stand.runde}`} className="ak16-ende">
                <p className="ak16-ende-satz">{texte.ende}</p>
                <a className="mu-knopf ak16-knopf-ruhig" href={AKADEMIE_START}>{texte.knopf}</a>
              </div>
            ) : (
              <>
                <p className="ak16-frage" id="ak16-frage">{begonnen ? "Und jetzt?" : "Was sagst du?"}</p>
                <div className="ak16-optionen" role="group" aria-labelledby="ak16-frage">
                  {optionen.map((w, i) => (
                    <button key={`${stand.runde}-${stand.zug}-${i}`} type="button" className="ak16-option"
                      style={{ "--i": i } as CSSProperties}
                      data-gewaehlt={stand.gewaehlt === null ? undefined : stand.gewaehlt === i}
                      disabled={stand.gewaehlt !== null && stand.gewaehlt !== i}
                      aria-pressed={stand.gewaehlt === i}
                      onClick={() => waehle(i)}>
                      „{w.text}“
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="ak16-fuss">
            <span>Übung · Es wird niemand angerufen</span>
            {begonnen && <button type="button" className="ak16-nochmal" onClick={nochmal}>Noch einmal</button>}
          </div>
        </div>
      </div>
    </section>
  );
}
