// Satz mit Tinte für HD16 (02.12.2026, Marko: „Tinte bei den Sätzen und farblich ein Wort highlighten, so wie im Weg bei
// der Startseite“). Gleiches Aussehen wie die Satzteile von Sektion 18.2/18.3 (satzteil.css, Klassen sw-*): die Worte
// blenden im Lesetempo ein, das hervorgehobene Wort läuft von Schwarz in den Matchunt-Verlauf (Blau → Lila) und
// wippt ab und zu, hinter einem Wort steht ein Zeichen. Fährt man darüber, wird das Zeichen zu Tinte, die dem Zeiger
// folgt. Am Handy reicht ein Tippen, die Tinte bleibt dann ein paar Sekunden.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { TeMarke } from "@/startseite/nachbau3/te/Marke";
import { ZEICHEN, type Art } from "@/startseite/nachbau3/te/tinte";
import { Zeichen, type ZeichenArt } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import "@/startseite/matchunt/s18-2-satzbild/satzteil.css";

export type Wort = { w: string; hell?: boolean; nach?: ZeichenArt; satz?: string };

const ARTEN: readonly string[] = ["stelle", "suche", "kennen", "einstellen", "gespraech", "profil", "termin"] satisfies ZeichenArt[];
const TEIL = /(?:\[([^\]]+)\]|([^\s[\]{}]+?))(?:\{(\w+)\})?([.,!?;:]*)(?=\s|$)/g;
/** Zerlegt einen Satz mit Markierungen in Worte, damit jede Sprache ihre eigene Wortfolge haben kann (03.12.2026,
 *  Übersetzung): `[Wort]` = hervorgehoben (auch mehrere Worte in einer Klammer), `{art}` direkt hinter dem Wort = Zeichen
 *  dahinter (ZeichenArt), Satzzeichen am Wortende hängen am Wort. Beispiel: „Du stellst vor{kennen}, die Firma [stellt]
 *  [ein]{einstellen}.“ Der markierte deutsche Satz ist der Schlüssel im Wörterbuch (website/uebersetzung/hd-a.ts). */
export function worteAus(muster: string): Wort[] {
  const worte: Wort[] = [];
  for (const m of muster.matchAll(TEIL)) {
    const hell = m[1] !== undefined;
    const teile = (m[1] ?? m[2]).split(/\s+/).filter(Boolean);
    teile.forEach((w, i) => {
      const wort: Wort = { w };
      if (hell) wort.hell = true;
      if (i === teile.length - 1) {
        if (m[3] && ARTEN.includes(m[3])) wort.nach = m[3] as ZeichenArt;
        if (m[4]) wort.satz = m[4];
      }
      worte.push(wort);
    });
  }
  return worte;
}

const TINTE: Partial<Record<ZeichenArt, Art>> = { stelle: "stelle", suche: "suche", profil: "profil", kennen: "gespraech", gespraech: "gespraech", einstellen: "angebot" };
const START = 120, JE_WORT = 120, JE_BUCHSTABE = 18;
const TIPP_DAUER = 6000;
// Von selbst (03.12.2026, Marko: „die Animation der Tinte auch automatisch zeigen, bis der Haken kommt“): Ist der Satz
// da und das Zeichen gezeichnet, spielt die Tinte ihre Geschichte einmal bis zur letzten Stellung (bei der Unterschrift
// der Haken) und bleibt dort kurz stehen; dann zeichnet sich das Zeichen neu. Nach einer Pause von vorn.
const SELBST_NACH = 1700; // so lange nach dem Einblenden des Worts hat das Zeichen Zeit, sich zu zeichnen
const SELBST_HALT = 1900; // so lange bleibt die letzte Stellung der Tinte stehen
const SELBST_PAUSE = 9000; // Pause, bevor die Tinte wieder von selbst läuft
/** Zeit in ms, bis die Tinte einer Art bei ihrer letzten Stellung angekommen ist, plus Halt. */
const tintenDauer = (art: Art) => {
  const posen = ZEICHEN[art].posen;
  return posen.slice(0, -1).reduce((a, q) => a + q.dauer, 0) * 1000 + SELBST_HALT;
};
/** Einblendzeit jedes Worts ab Satzbeginn (Lesetempo: je Wort und je Buchstabe). */
function zeitplan(worte: Wort[]) {
  let t = START;
  return worte.map((x) => { const ab = t; t += JE_WORT + x.w.length * JE_BUCHSTABE; return ab; });
}

/** Ein Satz aus Worten; `da` startet das Einblenden. Der Text steht nur einmal im Dokument (kein doppelter Lesetext,
 *  wichtig für die H1 und Suchmaschinen); Zeichen und Tinte sind für Vorleseprogramme verborgen. */
export function Satz({ worte, da }: { worte: Wort[]; da: boolean }) {
  const [aktiv, setAktiv] = useState(-1);
  const [selbst, setSelbst] = useState(-1); // Wort, dessen Tinte gerade von selbst läuft
  const wurzel = useRef<HTMLSpanElement>(null);
  const [neu, setNeu] = useState<Record<number, number>>({});
  const [farbe, setFarbe] = useState("#0071e3");
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (uhr.current) clearTimeout(uhr.current); }, []);

  const zeiten = zeitplan(worte);

  // Tinte von selbst: der Reihe nach für jedes Wort mit Zeichen, solange niemand selbst darüberfährt
  const mitZeichen = worte.map((x, i) => (x.nach ? i : -1)).filter((i) => i >= 0).join(",");
  useEffect(() => {
    if (!da || aktiv >= 0 || !mitZeichen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reihe = mitZeichen.split(",").map(Number);
    let uhrS: ReturnType<typeof setTimeout>;
    const spiele = (n: number) => {
      if (n >= reihe.length) { uhrS = setTimeout(() => spiele(0), SELBST_PAUSE); return; }
      const i = reihe[n];
      const ak = wurzel.current ? getComputedStyle(wurzel.current).getPropertyValue("--mu-ak").trim() : "";
      if (ak) setFarbe(ak);
      setSelbst(i);
      uhrS = setTimeout(() => {
        setSelbst(-1);
        setNeu((a) => ({ ...a, [i]: (a[i] ?? 0) + 1 }));
        uhrS = setTimeout(() => spiele(n + 1), 1500);
      }, tintenDauer(TINTE[worte[i].nach as ZeichenArt] ?? "stelle"));
    };
    uhrS = setTimeout(() => spiele(0), zeiten[reihe[0]] + SELBST_NACH);
    return () => { clearTimeout(uhrS); setSelbst(-1); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [da, aktiv, mitZeichen]);
  const zeigt = aktiv >= 0 ? aktiv : selbst;

  const raus = (i: number) => {
    setAktiv((a) => (a === i ? -1 : a));
    setNeu((a) => ({ ...a, [i]: (a[i] ?? 0) + 1 }));
  };
  const rein = (i: number, e: PointerEvent<HTMLSpanElement>) => {
    if (!da || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ak = getComputedStyle(e.currentTarget).getPropertyValue("--mu-ak").trim();
    if (ak) setFarbe(ak);
    setAktiv(i);
    if (uhr.current) clearTimeout(uhr.current);
    if (e.pointerType !== "mouse") uhr.current = setTimeout(() => raus(i), TIPP_DAUER);
  };

  return (
    <span ref={wurzel} className="sw-teil hd16-satz" data-da={da}>
      {worte.map((x, i) => (
        <span key={i}>
          <span className="sw-fest" data-tinte={x.nach ? zeigt === i : undefined}
            onPointerEnter={x.nach ? (e) => rein(i, e) : undefined}
            onPointerLeave={x.nach ? (e) => { if (e.pointerType === "mouse") raus(i); } : undefined}>
            <span className="sw-wort" data-hell={!!x.hell} style={{ "--t": `${zeiten[i]}ms` } as CSSProperties}><span>{x.w}</span></span>
            {x.nach && (
              <span className="sw-feld" aria-hidden="true">
                <Zeichen art={x.nach} an={da} verzug={zeiten[i] + 120} neu={neu[i] ?? 0} />
                {zeigt === i && <span className="sw-tinte"><TeMarke art={TINTE[x.nach] ?? "stelle"} className="sw-leinwand" spanne={2.8} hoch={2.8} farbe={farbe} /></span>}
              </span>
            )}
            {x.satz && <span className="sw-wort" style={{ "--t": `${zeiten[i] + 200}ms` } as CSSProperties}><span>{x.satz}</span></span>}
          </span>{" "}
        </span>
      ))}
    </span>
  );
}
