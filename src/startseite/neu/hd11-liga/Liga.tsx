// Neue Sektion HD11 „Die Liga“ (Für Headhunter, 02.12.2026): Fassung von Kreisbahn 63.3 (src/neu/kb3-bahnen) mit
// Inhalten für Headhunter. Bühne, Abstände und Bewegung wie 63.3: angeheftete Bühne, die im Seiten-Grund beginnt;
// beim Scrollen wächst das blaue Feld aus der Mitte, bis es den Bildschirm füllt. Darin die Kreisbahnen, auf denen
// Headhunter ruhig kreisen; reihum leuchtet einer auf und schickt einen Punkt zur Mitte (eine Vorstellung). Das Bild
// liegt zweimal übereinander (Grund und Blau), das blaue ist ausgeschnitten. Hinter der Überschrift die Lupe mit Tinte.
// Neu: die drei Bahnen sind die drei Stufen (außen Partner, dann Silber Partner, innen Gold Partner), jede mit ihrem
// Namen oben auf der Bahn; in der Mitte „Neue Stelle“. Die blasse vierte Bahn aus 63.3 bleibt als Linie, aber ohne
// Personen, damit keine vierte Stufe zu sehen ist. Über der Überschrift die Überzeile „Die Liga“.
// Alle Klassen mit hd11- statt s63-, s631- und kb3-, damit nichts mit dem Vorbild zusammenstößt.
// Fotos sind die Beispiel-Gesichter aus matchunt/fotos.ts (Platzhalter, keine echten Headhunter).
// Offene Prüfpunkte:
// - P4: Ist das Regelwerk für Plätze und Stufen live (aufsteigen bei passenden, Plätze verlieren bei wahllosen
//   Einreichungen)? Wie viele Suchen gleichzeitig je Stufe, ist offen; darum hier keine Zahlen.
// - Sieht die Firma die Stufe wirklich an jeder Vorstellung (heute bestätigt: Name und Stufe des Headhunters)?
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { TeMarke } from "@/startseite/nachbau3/te/Marke";
import { Zeichen } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import { hhFoto } from "@/startseite/matchunt/fotos";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd11.css";

// je Bahn: Halbmesser, Umlaufzeit, Name der Stufe und je Knoten Winkel und Foto-Nummer (null = Personen-Zeichen).
// Innen Gold Partner, außen Partner. Jedes der acht Beispiel-Fotos kommt nur einmal vor.
const BAHNEN: { r: number; dauer: number; stufe?: string; knoten: [number, number | null][] }[] = [
  { r: 150, dauer: 80, stufe: "Gold Partner", knoten: [[300, 0], [110, 1], [200, null]] },
  { r: 250, dauer: 110, stufe: "Silber Partner", knoten: [[20, 2], [95, null], [150, 3], [215, null], [290, 4]] },
  { r: 360, dauer: 140, stufe: "Partner", knoten: [[10, null], [62, 5], [130, null], [200, 6], [260, null], [318, 7]] },
  { r: 490, dauer: 170, knoten: [] },
  { r: 640, dauer: 0, knoten: [] },
];
// Reihenfolge des Aufleuchtens: [Bahn, Knoten]
const FOLGE: [number, number][] = [[1, 0], [0, 1], [2, 3], [1, 2], [0, 0], [2, 1], [1, 4], [2, 5], [2, 2], [1, 1], [2, 0], [0, 2]];
const TAKT = 2600;

function Person() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="3.6" />
      <path d="M4.8 20.5c.7-4.2 3.5-6.300 7.200-6.300s6.500 2.100 7.200 6.300z" />
    </svg>
  );
}

// Lupe hinter der Überschrift (wie 63.1/63.3): im Wechsel wird sie zu Tinte – die Stelle in der Mitte, Tropfen im Kreis
// darum, die zusammenkommen – und zeichnet sich danach neu. Fährt man darüber, zeigt sie Tinte, solange die Maus
// darauf ist (am Handy: antippen). hell = die Lage auf dem blauen Feld: dort sind Zeichen und Tinte weiß.
// Beide Lagen liegen deckungsgleich übereinander; der Zustand kommt von außen (ein Takt für beide).
const ZEICHEN_ZEIT = 4200, TINTE_ZEIT = 7000, TIPP_DAUER = 7000;
type LupeStand = { zeigt: boolean; neu: number; rein: (e: PointerEvent<HTMLSpanElement>) => void; raus: () => void };
function LupeTinte({ lauf, hell, stand }: { lauf: boolean; hell: boolean; stand: LupeStand }) {
  const [farbe, setFarbe] = useState(hell ? "#ffffff" : "#0071e3");
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const f = getComputedStyle(el).getPropertyValue(hell ? "--mu-feld-tx" : "--mu-ak").trim();
    if (f) setFarbe(f);
  }, [hell]);
  return (
    <span ref={ref} className="hd11-feld" data-tinte={stand.zeigt} aria-hidden="true" onPointerEnter={stand.rein} onPointerLeave={(e) => { if (e.pointerType === "mouse") stand.raus(); }}>
      <Zeichen art="suche" an={lauf} verzug={500} neu={stand.neu} />
      {stand.zeigt && <span className="hd11-tinte"><TeMarke art="suche" className="hd11-leinwand" spanne={2.8} hoch={2.8} farbe={farbe} immer /></span>}
    </span>
  );
}

function Lage({ an, echt, lauf, lupe }: { an: number; echt: boolean; lauf: boolean; lupe: LupeStand }) {
  const tx = useTx();
  const [ab, ak] = an < 0 ? [-1, -1] : FOLGE[an % FOLGE.length];
  // Überschrift als ein Satz übersetzt; das letzte Wort bleibt mit der Lupe zusammen.
  const satz = tx("Gute Arbeit bringt dich nach innen.");
  const bruch = satz.lastIndexOf(" ") + 1;
  return (
    <div className="hd11-lage" aria-hidden={echt ? undefined : true}>
      <div className="hd11-netz" role={echt ? "img" : undefined} aria-label={echt ? tx("Drei Kreisbahnen um eine neue Stelle: außen Partner, dann Silber Partner, innen Gold Partner. Darauf die Headhunter, die Kandidaten vorstellen.") : undefined}>
        <div className="hd11-halt">
          {BAHNEN.map((b, bi) => (
            <div key={b.r} className={`hd11-bahn${bi % 2 ? " hd11-gegenlauf" : ""}`} style={{ "--r": b.r, "--t": `${b.dauer}s` } as CSSProperties}>
              {b.knoten.map(([w, foto], ki) => {
                const aktiv = bi === ab && ki === ak;
                return (
                  <div key={ki} className="hd11-arm" style={{ transform: `rotate(${w}deg)` }}>
                    {aktiv && <i key={an} className="hd11-punkt" />}
                    <div className="hd11-sitz" style={{ transform: `rotate(${-w}deg)` }}>
                      <div className="hd11-aufrecht">
                        {/* Außerhalb des blauen Felds stehen anonyme Zeichen. Das Foto liegt nur in der blauen Lage –
                            wächst das Blau beim Scrollen über einen Headhunter, erscheint dort sein Bild. */}
                        <div className="hd11-knoten" data-an={aktiv} data-foto={foto !== null}>{echt && foto !== null && hhFoto(foto) ? <img src={hhFoto(foto)!} alt="" /> : <Person />}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          {/* Name jeder Stufe oben auf ihrer Bahn; dreht sich nicht mit */}
          {BAHNEN.map((b) => b.stufe && <span key={b.stufe} className="hd11-stufe" style={{ "--r": b.r } as CSSProperties}>{tx(b.stufe)}</span>)}
          <div className="hd11-mitte">
            {an >= 0 && <i key={an} className="hd11-welle" />}
            <span>{tx("Neue Stelle")}</span>
          </div>
        </div>
      </div>
      <div className="mu-wrap hd11-innen">
        <div className="hd11-kopf">
          <p className="hd11-dach">{tx("Die Liga")}</p>
          <h2 className="mu-h2">{satz.slice(0, bruch)}<span className="hd11-fest">{satz.slice(bruch)}<LupeTinte lauf={lauf} hell={echt} stand={lupe} /></span></h2>
          <p className="mu-text">{tx("Drei Stufen: Partner, Silber Partner, Gold Partner. Wer passend einreicht, rückt nach innen und bekommt mehr Suchen gleichzeitig. Wer wahllos einreicht, verliert Plätze.")}</p>
          {/* Reihe aus Headhunter-Bildern (Platzhalter) und der Satz zur Stufe */}
          <div className="hd11-reihe" data-da={lauf}>
            <span className="hd11-gesichter" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} style={{ "--i": i } as CSSProperties}>{echt && hhFoto(i) ? <img src={hhFoto(i)!} alt="" /> : <Person />}</i>
              ))}
              <i className="hd11-mehr" style={{ "--i": 8 } as CSSProperties}>+</i>
            </span>
            <span className="hd11-zahl"><b>{tx("Die Firma sieht deine Stufe")}</b><small>{tx("an jeder Vorstellung.")}</small></span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Liga() {
  const ref = useRef<HTMLElement>(null);
  const [an, setAn] = useState(-1);
  const [imBild, setImBild] = useState(false);

  // Fortschritt des Farbübergangs: 0 = Seiten-Grund, 1 = volles blaues Feld
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let bild = 0;
    const mess = () => {
      bild = 0;
      const r = el.getBoundingClientRect();
      const t = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight)));
      const x = Math.min(1, t / 0.72);
      el.style.setProperty("--f", (x * x * (3 - 2 * x) * 0.6 + x * 0.4).toFixed(4));
    };
    const los = () => { if (!bild) bild = requestAnimationFrame(mess); };
    mess();
    window.addEventListener("scroll", los, { passive: true });
    window.addEventListener("resize", los);
    const wache = new IntersectionObserver(([e]) => setImBild(e.isIntersecting), { threshold: 0.05 });
    wache.observe(el);
    return () => {
      window.removeEventListener("scroll", los);
      window.removeEventListener("resize", los);
      cancelAnimationFrame(bild);
      wache.disconnect();
    };
  }, []);

  // Neu in HD11: der Text ist länger als in 63.3. Am Handy stehen die Kreise darum unter dem Text: seine Unterkante
  // (gemessen ab der Bühne, unabhängig vom Scrollen) geht als --kopf an das CSS. Am großen Bildschirm ungenutzt.
  useEffect(() => {
    const el = ref.current;
    const kopf = el?.querySelector<HTMLElement>(".hd11-blau .hd11-kopf");
    const buehne = el?.querySelector<HTMLElement>(".hd11-buehne");
    if (!el || !kopf || !buehne) return;
    const miss = () => el.style.setProperty("--kopf", `${Math.round(kopf.getBoundingClientRect().bottom - buehne.getBoundingClientRect().top)}px`);
    miss();
    const ro = new ResizeObserver(miss);
    ro.observe(kopf);
    ro.observe(buehne);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!imBild || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAn((n) => n + 1), TAKT);
    const s = setTimeout(() => setAn((n) => (n < 0 ? 0 : n)), 600);
    return () => { clearInterval(t); clearTimeout(s); };
  }, [imBild]);

  // Lupe und Tinte: ein Takt für beide Lagen. Im Wechsel Zeichen und Tinte, solange die Sektion im Bild ist;
  // beim Drüberfahren Tinte, solange die Maus darauf ist (am Handy antippen, einige Sekunden).
  const [tinte, setTinte] = useState(false);
  const [drauf, setDrauf] = useState(false);
  const [lupeNeu, setLupeNeu] = useState(0);
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (uhr.current) clearTimeout(uhr.current); }, []);
  useEffect(() => {
    if (!imBild || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let schleife: ReturnType<typeof setTimeout>;
    const anT = () => { setTinte(true); schleife = setTimeout(ausT, TINTE_ZEIT); };
    const ausT = () => { setTinte(false); setLupeNeu((n) => n + 1); schleife = setTimeout(anT, ZEICHEN_ZEIT); };
    schleife = setTimeout(anT, ZEICHEN_ZEIT);
    return () => { clearTimeout(schleife); setTinte(false); };
  }, [imBild]);
  const lupeRaus = () => { setDrauf(false); setLupeNeu((n) => n + 1); };
  const lupe: LupeStand = {
    zeigt: tinte || drauf, neu: lupeNeu, raus: lupeRaus,
    rein: (e) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setDrauf(true);
      if (uhr.current) clearTimeout(uhr.current);
      if (e.pointerType !== "mouse") uhr.current = setTimeout(lupeRaus, TIPP_DAUER);
    },
  };

  return (
    <section ref={ref} className="hd11" data-ruht={!imBild}>
      <div className="hd11-buehne">
        <Lage an={an} echt={false} lauf={imBild} lupe={lupe} />
        <div className="hd11-blau mu-feld">
          <Lage an={an} echt lauf={imBild} lupe={lupe} />
        </div>
      </div>
    </section>
  );
}
