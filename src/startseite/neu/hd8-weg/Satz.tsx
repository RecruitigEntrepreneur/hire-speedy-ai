// HD8: der Satz an den fünf Knoten, Teil für Teil (Fassung von SatzTeil aus Sektion 18.2/18.3 für Headhunter).
// Lesetempo, Zeichen und der Tinten-Effekt (Zeichen wird beim Überfahren zu Tropfen) wie im Original.
// Übersetzt wird jeder Teil als Ganzes (Schlüssel = TEXT[n], website/uebersetzung/hd-b.ts) und neu in Worte zerlegt,
// siehe inSprache (wie SatzTeil in 18.2).
// „Du wählst eine Stelle, du sprichst mit der Kandidatin, du stellst sie vor, sie gibt ihren Namen frei und die Firma stellt ein.“
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Zeichen, type ZeichenArt } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import { TeMarke } from "@/startseite/nachbau3/te/Marke";
import type { Art } from "@/startseite/nachbau3/te/tinte";
import { useTx, type Tx } from "@/startseite/website/uebersetzen";
import "./hd8-satz.css";

type Wort = { w: string; teil: number; hell?: boolean; nach?: ZeichenArt; satz?: string; halt?: number };
const WORTE: Wort[] = [
  { w: "Du", teil: 0 }, { w: "wählst", teil: 0 }, { w: "eine", teil: 0 }, { w: "Stelle", teil: 0, hell: true, nach: "stelle", satz: ",", halt: 420 },
  { w: "du", teil: 1 }, { w: "sprichst", teil: 1 }, { w: "mit", teil: 1 }, { w: "der", teil: 1 }, { w: "Kandidatin", teil: 1, hell: true, nach: "gespraech", satz: ",", halt: 420 },
  { w: "du", teil: 2 }, { w: "stellst", teil: 2 }, { w: "sie", teil: 2 }, { w: "vor", teil: 2, nach: "profil", satz: ",", halt: 420 },
  { w: "sie", teil: 3 }, { w: "gibt", teil: 3 }, { w: "ihren", teil: 3 }, { w: "Namen", teil: 3, hell: true }, { w: "frei", teil: 3, nach: "kennen", halt: 260 },
  { w: "und", teil: 4 }, { w: "die", teil: 4 }, { w: "Firma", teil: 4, hell: true }, { w: "stellt", teil: 4 }, { w: "ein", teil: 4, nach: "einstellen", satz: "." },
];
const TEILE = [0, 1, 2, 3, 4];
const TINTE: Partial<Record<ZeichenArt, Art>> = { stelle: "stelle", gespraech: "gespraech", profil: "profil", kennen: "paar", einstellen: "angebot" };
const START = 250, JE_WORT = 150, JE_BUCHSTABE = 22;
/** Einblendzeit jedes Worts ab Satzbeginn und Beginn jedes Teils (Lesetempo: je Wort, je Buchstabe, Pausen). */
function zeitplan(worte: Wort[]) {
  let t = START;
  const zeiten = worte.map((x) => { const ab = t; t += JE_WORT + x.w.length * JE_BUCHSTABE + (x.halt ?? 0); return ab; });
  return { zeiten, teilAb: TEILE.map((n) => zeiten[worte.findIndex((x) => x.teil === n)]) };
}
const TIPP_DAUER = 7000;
// Die Teile im Ganzen (für Vorleser) – zugleich die Schlüssel der Übersetzung
const TEXT = TEILE.map((n) => WORTE.filter((x) => x.teil === n).map((x) => x.w + (x.satz ?? "")).join(" "));

/** Die Worte in der Seitensprache. Deutsch (oder ohne Übersetzung): WORTE wie oben. Sonst wird jeder Teil als Ganzes
 *  übersetzt und neu in Worte zerlegt: *…* markiert das hervorgehobene Wort; Zeichen, Pause und ein Satzzeichen am
 *  Ende hängen wie im Deutschen am letzten Wort des Teils. */
function inSprache(tx: Tx): Wort[] {
  return TEILE.flatMap((n) => {
    const de = WORTE.filter((x) => x.teil === n);
    const satz = tx(TEXT[n]);
    if (satz === TEXT[n]) return de;
    const ende = de[de.length - 1];
    const teile = satz.split(/\s+/).filter(Boolean);
    return teile.map((roh, i): Wort => {
      const letztes = i === teile.length - 1;
      const m = letztes ? /^(.+?)([,.;:!?…]+)$/.exec(roh) : null;
      const w = m ? m[1] : roh;
      const wort: Wort = { w: w.replace(/\*/g, ""), teil: n, hell: w.includes("*") };
      return letztes ? { ...wort, nach: ende.nach, halt: ende.halt, satz: m?.[2] } : wort;
    });
  });
}

/** Ein Teil des Satzes. einzeln: der Teil blendet für sich ein (ohne auf die Teile davor zu warten). */
export function Teil({ n, da, einzeln }: { n: number; da: boolean; einzeln?: boolean }) {
  const tx = useTx();
  const [aktiv, setAktiv] = useState(-1);
  const [neu, setNeu] = useState<Record<number, number>>({});
  const [farbe, setFarbe] = useState("#0071e3");
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (uhr.current) clearTimeout(uhr.current); }, []);
  const worte = inSprache(tx);
  const { zeiten, teilAb } = zeitplan(worte);
  const ab = einzeln ? teilAb[n] - 150 : 0;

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
    <span className="hd8-s-teil" data-da={da}>
      <span className="hd8-s-nur-leser">{tx(TEXT[n]).replace(/\*/g, "")}</span>
      {worte.map((x, i) => x.teil !== n ? null : (
        <span key={i} aria-hidden="true">
          <span className="hd8-s-fest" data-tinte={x.nach ? aktiv === i : undefined}
            onPointerEnter={x.nach ? (e) => rein(i, e) : undefined}
            onPointerLeave={x.nach ? (e) => { if (e.pointerType === "mouse") raus(i); } : undefined}>
            <span className="hd8-s-wort" data-hell={!!x.hell} style={{ "--t": `${zeiten[i] - ab}ms` } as CSSProperties}><span>{x.w}</span></span>
            {x.nach && (
              <span className="hd8-s-feld">
                <Zeichen art={x.nach} an={da} verzug={zeiten[i] - ab + 120} neu={neu[i] ?? 0} />
                {aktiv === i && <span className="hd8-s-tinte"><TeMarke art={TINTE[x.nach] ?? "stelle"} className="hd8-s-leinwand" spanne={2.8} hoch={2.8} farbe={farbe} /></span>}
              </span>
            )}
            {x.satz && <span className="hd8-s-wort" style={{ "--t": `${zeiten[i] - ab + 200}ms` } as CSSProperties}><span>{x.satz}</span></span>}
          </span>{" "}
        </span>
      ))}
    </span>
  );
}
