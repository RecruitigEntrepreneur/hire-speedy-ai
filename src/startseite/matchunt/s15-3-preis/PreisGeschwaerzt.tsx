// Sektion 15.3 „Geschwärzt, dann aufgedeckt“ (25.11.2026): Aufbau wie 15.1 (die unverändert bleibt), aber mit dem
// Sprichwort als Einstieg im selben Bild. Erst steht „Über Geld spricht man nicht.“ da, die Säulen wachsen, und die
// Zahlen darüber sind geschwärzt. Dann kommt „Wir schon: 20 % Honorar.“, die schwarzen Balken ziehen nacheinander weg,
// und die Zahlen zählen hoch. Danach wie in 15.1: wer sucht, und die zwei Sätze links.
// Ohne Zahl der Headhunter („alle Headhunter“), Fotos = Beispiel-Gesichter.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { START_URL } from "@/startseite/nachbau/basis";
import { kl } from "@/startseite/nachbau/rampTakt";
import { hhFoto } from "@/startseite/matchunt/fotos";
import { useTx } from "@/startseite/website/uebersetzen";
import "../s15-preis/s15.css";
import "../s15-1-preis/s151.css";
import "./s153.css";

const HOECHST = 27;
// d = Start der Säule (s) · auf = die Schwärzung zieht weg, die Zahl zählt hoch (s) · w = Start der Gesichter (s)
// · wt = Start des Satzes darunter (s)
const SAEULEN = [
  { wert: 27, name: "Personal­beratung im Schnitt", d: 0.2, auf: 2.2, w: 3.9, wt: 4.0, wer: "eine Beratung sucht", n: 1 },
  { wert: 24, name: "kleine Beratungen", d: 0.5, auf: 2.5, w: 3.9, wt: 4.0, wer: "eine Beratung sucht", n: 1 },
  { wert: 20, name: "Matchunt, Grundpaket", d: 0.8, auf: 2.8, w: 4.5, wt: 5.4, wer: "alle Headhunter suchen", n: 6, wir: true },
];
// kurze Abläufe: erst steht nur „Über Geld spricht man nicht.“, dann wachsen die Säulen, die Zahlen zählen gleich hoch
// (ohne Schwärzung), danach Gesichter und Sätze. zahl = Dauer des Hochzählens (ms).
type Zeiten = { d: number; auf: number; w: number; wt: number };
const KURZ: Record<"a" | "b", { zahl: number; saeulen: Record<number, Zeiten> }> = {
  a: { zahl: 500, saeulen: { 27: { d: 1.0, auf: 1.35, w: 1.7, wt: 1.8 }, 24: { d: 1.12, auf: 1.47, w: 1.7, wt: 1.8 }, 20: { d: 1.24, auf: 1.59, w: 1.85, wt: 1.95 } } },
  b: { zahl: 500, saeulen: { 27: { d: 2.05, auf: 2.35, w: 2.8, wt: 2.9 }, 24: { d: 2.17, auf: 2.47, w: 2.8, wt: 2.9 }, 20: { d: 2.29, auf: 2.59, w: 2.9, wt: 3.0 } } },
};
const Person = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9.2" r="4" /><path d="M4 22c0-4.6 3.6-7.4 8-7.4s8 2.8 8 7.4z" /></svg>;

/** Zahl, die hochzählt, sobald ihre Säule wächst (ab = Verzug in Sekunden). Ohne Bewegung steht sie sofort da. */
function Zahl({ ziel, ab, da, dauer = 850 }: { ziel: number; ab: number; da: boolean; dauer?: number }) {
  const tx = useTx();
  const [n, setN] = useState(ziel);
  useEffect(() => {
    if (!da || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let bild = 0;
    const uhr = setTimeout(() => {
      const t0 = performance.now();
      const lauf = (t: number) => {
        const p = Math.min(1, (t - t0) / dauer);
        setN(Math.round(ziel * (1 - Math.pow(1 - p, 3))));
        if (p < 1) bild = requestAnimationFrame(lauf);
      };
      setN(0);
      bild = requestAnimationFrame(lauf);
    }, ab * 1000);
    return () => { clearTimeout(uhr); cancelAnimationFrame(bild); };
  }, [da, ziel, ab, dauer]);
  return <>{tx("{n}\u00a0%", { n })}</>;
}

// Anhalten, bis die Animation fertig ist (13.12.2026, Marko: „wenn wir in diese Sektion reinscrollen, soll die
// Animation erstmal komplett gespielt werden, und dann geht es weiter“). Nur mit `halten` (Startseite, 15.4):
// Scrollt man selbst von oben herein (Rad, Wischen, Tasten), richtet sich die Seite auf die Sektion aus, bleibt stehen,
// bis die Animation durch ist, und gibt das Scrollen dann wieder frei – einmal je Besuch. Sprünge über das Menü
// (#honorar, #demo) halten nicht an; von unten kommend, bei „weniger Bewegung“ und ohne `halten` spielt die Animation
// einfach, sobald die Säulen gut im Bild sind. Hält jemand vorher an und die Säulen sind gut zu sehen, spielt sie auch.
// 13.12.2026 (Marko: „dauert zu lange … 2,5 s“): mit `halten` läuft ein kurzer Ablauf (KURZ, s154.css / s155.css),
// die Seite hält so lange an, wie er dauert (bis der untere Block steht).
// a (15.4, 2,5 s): der Satz steht erst groß in der Mitte · b (15.5, 3,6 s): der Satz steht in Anführungszeichen erst groß
// und dunkel in der Mitte (1,4 s), gleitet dann an seinen Platz oben links und wird grau, dann folgt der Rest
// (Marko: „ein bisschen länger auf den Leser wirken lassen“, „zuerst groß, dann an seinen Platz“).
const HALTE_MS = { a: 2600, b: 3650 } as const;
const KOPF = 64;       // feste Kopfzeile der Website
const SCROLL_TASTEN = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "End", "Home"]);

function useAbspielen(kastenRef: RefObject<HTMLDivElement | null>, bildRef: RefObject<HTMLElement | null>, halten: boolean, halteMs: number): boolean {
  const [da, setDa] = useState(false);
  useEffect(() => {
    const kasten = kastenRef.current, bild = bildRef.current;
    if (!kasten || !bild) return;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gespielt = false, letzteEingabe = 0, altY = window.scrollY, rollNr = 0;
    let ruhe: ReturnType<typeof setTimeout> | undefined, frei: ReturnType<typeof setTimeout> | undefined, fest_: ReturnType<typeof setTimeout> | undefined;
    let loesen: (() => void) | null = null;

    // Was ausgerichtet wird: der ganze Kasten, wenn er unter die Kopfzeile passt, sonst die Säulen
    const ausrichtung = () => {
      const platz = window.innerHeight - KOPF;
      const el = kasten.getBoundingClientRect().height <= platz ? kasten : bild;
      const r = el.getBoundingClientRect();
      return { oben: r.top, ziel: KOPF + Math.max(0, (platz - r.height) / 2) };
    };
    const sichtbar = () => {
      const r = bild.getBoundingClientRect();
      return Math.max(0, Math.min(window.innerHeight, r.bottom) - Math.max(KOPF, r.top)) / Math.max(1, Math.min(r.height, window.innerHeight - KOPF));
    };
    const spielen = () => { gespielt = true; setDa(true); };

    const anhalten = () => {
      const { oben, ziel } = ausrichtung();
      const y = Math.round(window.scrollY + oben - ziel);
      let fest = false;
      const halt = (e: Event) => e.preventDefault();
      const tasten = (e: KeyboardEvent) => { if (SCROLL_TASTEN.has(e.key)) e.preventDefault(); };
      const zurueck = () => { if (fest && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" }); };
      window.addEventListener("wheel", halt, { passive: false });
      window.addEventListener("touchmove", halt, { passive: false });
      window.addEventListener("keydown", tasten);
      window.addEventListener("scroll", zurueck, { passive: true });
      loesen = () => {
        window.removeEventListener("wheel", halt);
        window.removeEventListener("touchmove", halt);
        window.removeEventListener("keydown", tasten);
        window.removeEventListener("scroll", zurueck);
        loesen = null;
      };
      // sanft auf die Sektion rollen, dann festhalten
      const von = window.scrollY, t0 = performance.now();
      const rollen = (t: number) => {
        if (fest) return;
        const p = Math.min(1, (t - t0) / 380);
        window.scrollTo({ top: von + (y - von) * (1 - Math.pow(1 - p, 3)), behavior: "instant" });
        if (p < 1) rollNr = requestAnimationFrame(rollen); else fest = true;
      };
      rollNr = requestAnimationFrame(rollen);
      // falls der Browser keine Bilder zeichnet (Tab im Hintergrund): spätestens nach 420 ms festhalten
      fest_ = setTimeout(() => { if (!fest) { fest = true; window.scrollTo({ top: y, behavior: "instant" }); } }, 420);
      spielen();
      frei = setTimeout(() => loesen?.(), halteMs);
    };

    const pruefe = () => {
      const y = window.scrollY, runter = y > altY;
      altY = y;
      if (gespielt) return;
      const selbst = performance.now() - letzteEingabe < 800;
      if (halten && !ruhig && runter && selbst) {
        const { oben, ziel } = ausrichtung();
        if (oben <= ziel + 24) anhalten();
        return; // von oben unterwegs: erst beim Ankommen spielen, nicht schon vorher
      }
      if (sichtbar() >= 0.4) spielen();
    };
    const scroll = () => {
      pruefe(); // direkt, nicht erst im nächsten Bild: so greift das Anhalten auch bei schnellem Wischen
      clearTimeout(ruhe);
      ruhe = setTimeout(() => { if (!gespielt && sichtbar() >= 0.5) spielen(); }, 700);
    };
    const eingabe = () => { letzteEingabe = performance.now(); };
    const taste = (e: KeyboardEvent) => { if (SCROLL_TASTEN.has(e.key)) eingabe(); };

    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("wheel", eingabe, { passive: true });
    window.addEventListener("touchmove", eingabe, { passive: true });
    window.addEventListener("keydown", taste);
    if (sichtbar() >= 0.4) spielen(); // schon beim Laden im Bild (z. B. über #honorar)
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("wheel", eingabe);
      window.removeEventListener("touchmove", eingabe);
      window.removeEventListener("keydown", taste);
      cancelAnimationFrame(rollNr);
      clearTimeout(ruhe); clearTimeout(frei); clearTimeout(fest_);
      loesen?.();
    };
  }, [kastenRef, bildRef, halten, halteMs]);
  return da;
}

/** `erfolg` = Fassung 15.4: die blaue Säule trägt das Wort „erfolgsbasiert“, der erste Satz nennt es (aus Sektion 68).
 *  `halten` = kurzer Ablauf, beim Hereinscrollen anhalten, bis er fertig ist (Startseite); `ablauf` = welcher (a/b). */
export function PreisGeschwaerzt({ erfolg = false, halten = false, ablauf = "a" }: { erfolg?: boolean; halten?: boolean; ablauf?: "a" | "b" } = {}) {
  const tx = useTx();
  const ref = useRef<HTMLElement>(null);
  const kastenRef = useRef<HTMLDivElement>(null);
  const da = useAbspielen(kastenRef, ref, halten, HALTE_MS[ablauf]);
  const kurz = halten ? KURZ[ablauf] : null;
  const zitat = !!kurz && ablauf === "b";
  // Ablauf b: die blaue Säule dreht sich beim Drüberfahren (Handy: antippen, Tastatur: Fokus) und zeigt hinten ein
  // Rechenbeispiel (13.12.2026, Marko: „dass er sich umdreht“, Rückseite 1). Gerechnet nur mit den Prozentwerten der
  // Säulen bei einem Beispielgehalt von 90.000 €: 20 % = 18.000 €, 27 % (Schnitt) = 24.300 €.
  const [gedreht, setGedreht] = useState(false);
  const satz1 = zitat ? tx("„{satz}“", { satz: tx("Über Geld spricht man nicht.") }) : tx("Über Geld spricht man nicht.");
  const z1Ref = useRef<HTMLSpanElement>(null);
  const grossRef = useRef<HTMLSpanElement>(null);
  // Ablauf b: Der Satz erscheint als Kopie groß und dunkel und geht nach 1,4 s an seinen Platz.
  // Rechner: Kopie genau über dem Platz (gleiche Breite, gleiche Umbrüche), vergrößert in der Mitte des Kastens, gleitet
  // hin; dann übernimmt der echte Satz unsichtbar. Handy (gestapelt, schmal): Kopie in größerer Schrift mittig über der
  // noch leeren Säulenfläche, gleitet zum Platz und blendet dabei in den echten Satz über (Umbrüche dürfen abweichen).
  useEffect(() => {
    const g = grossRef.current, z = z1Ref.current, k = kastenRef.current, b = ref.current;
    if (!da || !zitat || !g || !z || !k || !b || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const kr = k.getBoundingClientRect(), zr = z.getBoundingClientRect(), cs = getComputedStyle(z);
    const zx = zr.left - kr.left, zy = zr.top - kr.top;
    const handy = window.matchMedia("(max-width: 899px)").matches;
    const schrift = parseFloat(cs.fontSize);
    Object.assign(g.style, { fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing, transition: "none", opacity: "0", color: "var(--mu-tx)" });
    g.style.setProperty("text-wrap", cs.getPropertyValue("text-wrap") || "balance");
    let ziel: string;
    if (handy) {
      const br = b.getBoundingClientRect();
      Object.assign(g.style, { left: `${br.left - kr.left}px`, width: `${br.width}px`, fontSize: `${Math.round(schrift * 1.22)}px`, lineHeight: "1.08", transform: "none" });
      const gh = g.offsetHeight, gw = g.offsetWidth;
      const gy = br.top - kr.top + Math.max(0, (Math.min(br.height, window.innerHeight * 0.6) - gh) / 2);
      g.style.top = `${gy}px`;
      const mass = Math.min(1, zr.height / gh);
      ziel = `translate(${zx + zr.width / 2 - (br.left - kr.left + gw / 2)}px, ${zy + zr.height / 2 - (gy + gh / 2)}px) scale(${mass})`;
    } else {
      const gross = Math.max(1, Math.min(1.7, (kr.width * 0.78) / zr.width));
      Object.assign(g.style, {
        left: `${zx}px`, top: `${zy}px`, width: `${zr.width}px`, fontSize: cs.fontSize, lineHeight: cs.lineHeight,
        transform: `translate(${kr.width / 2 - (zx + zr.width / 2)}px, ${kr.height / 2 - (zy + zr.height / 2)}px) scale(${gross})`,
      });
      ziel = "none";
    }
    void g.offsetWidth;
    g.style.transition = "opacity 0.35s ease";
    g.style.opacity = "1";
    const gleiten = setTimeout(() => {
      g.style.transition = handy
        ? "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), color 0.55s ease, opacity 0.35s ease 0.2s"
        : "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), color 0.55s ease";
      g.style.transform = ziel;
      g.style.color = cs.color;
      if (handy) g.style.opacity = "0";
    }, 1400);
    const wechsel = setTimeout(() => { g.style.transition = "none"; g.style.opacity = "0"; }, 1960);
    return () => { clearTimeout(gleiten); clearTimeout(wechsel); };
  }, [da, zitat]);

  return (
    <section className={kl(erfolg ? "s15 s151 s153 s154" : "s15 s151 s153", kurz && (ablauf === "b" ? "s155-b" : "s154-kurz"))} data-da={da}>
      <div className="mu-wrap">
        <div className="s15-kasten" ref={kastenRef}>
          {kurz && ablauf === "a" && <span className="s154-koeder" aria-hidden="true">{tx("Über Geld spricht man nicht.")}</span>}
          {zitat && <span className="s155-gross" ref={grossRef} aria-hidden="true">{satz1}</span>}
          <div className="s15-links">
            <h2 className="mu-h2">
              <span className="mu-leise s151-z1" ref={z1Ref}>{satz1}</span>
              <span className="s151-z2">{tx("Wir schon: 20\u00a0% Honorar.")}</span>
            </h2>
            <div className="s15-unten">
              <ul className="s151-saetze">
                <li>{erfolg ? tx("Honorar erfolgsbasiert: fällig erst bei Einstellung.") : tx("Honorar als Anteil am Zielgehalt, fällig erst bei Einstellung.")}</li>
                <li>{tx("Ein Rahmenvertrag für alle Headhunter.")}</li>
              </ul>
              <p className="s15-quelle">{tx("Quelle für 27\u00a0% und 24\u00a0%: BDU, Studie Personalberatung 2023.")}</p>
              {/* 13.12.2026 (Marko): auf der Startseite (kurzer Ablauf) heißt der Knopf „Headhunter beauftragen“ */}
              <a className="mu-knopf" href={START_URL}>{kurz ? tx("Headhunter beauftragen") : tx("Stelle beschreiben")}</a>
            </div>
          </div>
          <figure className="s15-bild" ref={ref} data-da={da}>
            <ol className="s15-saeulen">
              {SAEULEN.map((s0) => { const s = kurz ? { ...s0, ...kurz.saeulen[s0.wert] } : s0; return (
                <li key={s.wert} className={s.wir ? "s15-wir" : undefined} style={{ "--h": s.wert / HOECHST, "--d": s.d, "--auf": `${s.auf}s`, "--w": `${s.w}s`, "--wt": `${s.wt}s` } as CSSProperties}>
                  <div className="s15-hoch">
                    <b className="s15-zahl"><span className="s153-zahl"><Zahl ziel={s.wert} ab={s.auf} da={da} dauer={kurz ? kurz.zahl : 850} /><i className="s153-schwarz" aria-hidden="true" /></span></b>
                    {s.wir && zitat ? (
                      <div
                        className="s15-saeule" data-gedreht={gedreht} role="button" tabIndex={0} aria-pressed={gedreht}
                        aria-label={tx("Rechenbeispiel: bei 90.000 € Jahresgehalt 18.000 € statt 24.300 € im Schnitt")}
                        onPointerEnter={(e) => { if (e.pointerType === "mouse") setGedreht(true); }}
                        onPointerLeave={(e) => { if (e.pointerType === "mouse") setGedreht(false); }}
                        onClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType !== "mouse") setGedreht((g) => !g); }}
                        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setGedreht(true); }}
                        onBlur={() => setGedreht(false)}
                      >
                        <span className="s155-seite s155-vorn"><span className="s154-wort">{tx("erfolgs\u00adbasiert")}</span></span>
                        <span className="s155-seite s155-hinten" aria-hidden="true">
                          <b>{tx("18.000 €")}</b>
                          <small>{tx("statt 24.300 € im Schnitt")}</small>
                          <small>{tx("bei 90.000 € Jahresgehalt")}</small>
                        </span>
                      </div>
                    ) : (
                      <div className="s15-saeule">{erfolg && s.wir && <span className="s154-wort">{tx("erfolgs\u00adbasiert")}</span>}</div>
                    )}
                  </div>
                  <span className="s15-name">{tx(s.name)}</span>
                  <div className="s151-wer">
                    <span className="s151-gesichter" aria-hidden="true">
                      {Array.from({ length: s.n }, (_, i) => {
                        const foto = s.wir ? hhFoto(i) : null;
                        return <i key={i} style={{ "--i": i } as CSSProperties}>{foto ? <img src={foto} alt="" loading="lazy" /> : <Person />}</i>;
                      })}
                    </span>
                    <span className="s151-text">{tx(s.wer)}</span>
                  </div>
                </li>
              ); })}
            </ol>
          </figure>
        </div>
      </div>
    </section>
  );
}
