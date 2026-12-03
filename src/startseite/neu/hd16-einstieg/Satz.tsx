// Satz mit Tinte für HD16 (02.12.2026, Marko: „Tinte bei den Sätzen und farblich ein Wort highlighten, so wie im Weg bei
// der Startseite“). Gleiches Aussehen wie die Satzteile von Sektion 18.2/18.3 (satzteil.css, Klassen sw-*): die Worte
// blenden im Lesetempo ein, das hervorgehobene Wort läuft von Schwarz in den Matchunt-Verlauf (Blau → Lila) und
// wippt ab und zu, hinter einem Wort steht ein Zeichen. Fährt man darüber, wird das Zeichen zu Tinte, die dem Zeiger
// folgt. Am Handy reicht ein Tippen, die Tinte bleibt dann ein paar Sekunden.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { TeMarke } from "@/startseite/nachbau3/te/Marke";
import type { Art } from "@/startseite/nachbau3/te/tinte";
import { Zeichen, type ZeichenArt } from "@/startseite/matchunt/s06-zeichen/Zeichen";
import "@/startseite/matchunt/s18-2-satzbild/satzteil.css";

export type Wort = { w: string; hell?: boolean; nach?: ZeichenArt; satz?: string };

const TINTE: Partial<Record<ZeichenArt, Art>> = { stelle: "stelle", suche: "suche", profil: "profil", kennen: "gespraech", gespraech: "gespraech", einstellen: "angebot" };
const START = 120, JE_WORT = 120, JE_BUCHSTABE = 18;
const TIPP_DAUER = 6000;
/** Einblendzeit jedes Worts ab Satzbeginn (Lesetempo: je Wort und je Buchstabe). */
function zeitplan(worte: Wort[]) {
  let t = START;
  return worte.map((x) => { const ab = t; t += JE_WORT + x.w.length * JE_BUCHSTABE; return ab; });
}

/** Ein Satz aus Worten; `da` startet das Einblenden. Der Text steht nur einmal im Dokument (kein doppelter Lesetext,
 *  wichtig für die H1 und Suchmaschinen); Zeichen und Tinte sind für Vorleseprogramme verborgen. */
export function Satz({ worte, da }: { worte: Wort[]; da: boolean }) {
  const [aktiv, setAktiv] = useState(-1);
  const [neu, setNeu] = useState<Record<number, number>>({});
  const [farbe, setFarbe] = useState("#0071e3");
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (uhr.current) clearTimeout(uhr.current); }, []);

  const zeiten = zeitplan(worte);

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
    <span className="sw-teil hd16-satz" data-da={da}>
      {worte.map((x, i) => (
        <span key={i}>
          <span className="sw-fest" data-tinte={x.nach ? aktiv === i : undefined}
            onPointerEnter={x.nach ? (e) => rein(i, e) : undefined}
            onPointerLeave={x.nach ? (e) => { if (e.pointerType === "mouse") raus(i); } : undefined}>
            <span className="sw-wort" data-hell={!!x.hell} style={{ "--t": `${zeiten[i]}ms` } as CSSProperties}><span>{x.w}</span></span>
            {x.nach && (
              <span className="sw-feld" aria-hidden="true">
                <Zeichen art={x.nach} an={da} verzug={zeiten[i] + 120} neu={neu[i] ?? 0} />
                {aktiv === i && <span className="sw-tinte"><TeMarke art={TINTE[x.nach] ?? "stelle"} className="sw-leinwand" spanne={2.8} hoch={2.8} farbe={farbe} /></span>}
              </span>
            )}
            {x.satz && <span className="sw-wort" style={{ "--t": `${zeiten[i] + 200}ms` } as CSSProperties}><span>{x.satz}</span></span>}
          </span>{" "}
        </span>
      ))}
    </span>
  );
}
