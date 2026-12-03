// Neue Sektion HD8 „Ein Weg von der Stelle bis zum Honorar.“ (Für Headhunter, 02.12.2026): Fassung von Sektion 18.4
// „Satzweg blau“ (18.3 mit vonOben, gebaut auf Sektion 18 „Weg“) mit Inhalten für Headhunter. Aufbau, Linie, Knoten,
// Satzteile mit Zeichen und Tinte und die bewegten Fenster wie dort; die blaue Linie kommt schon an der Oberkante
// heraus, läuft links neben der Überschrift herunter und schießt beim Scrollen von Knoten zu Knoten (stufen). Statt
// vier Stationen sind es fünf: Du wählst eine Stelle, du sprichst mit der Kandidatin, du stellst sie vor, sie gibt
// ihren Namen frei und die Firma stellt ein. Klassen mit eigenem Präfix hd8- (Satz: hd8-s-, Fenster: hd8-v-).
// Prüfpunkte:
// - 18.4 ist dafür gedacht, direkt nach einer blauen Fläche zu stehen (dort kommt die Linie her). Auf der Seite für
//   Headhunter prüfen, was davor steht; sonst wirkt der Trichter an der Oberkante ohne Anschluss.
// - Fenster 1 und 5: 13.500 € bei 90.000 € Jahresgehalt ist ein Beispiel (15 %, P7 mit dem Vertrag abgleichen).
// - Fenster 2: die vier Fragen des Gesprächsleitfadens sind Beispiele; mit dem echten Leitfaden abgleichen.
// - Fenster 4: Wortlaut der Freigabe-Anfrage an die Kandidatin mit der App abgleichen.
import { useEffect, useRef, useState } from "react";
import { BEWERBEN_URL } from "@/startseite/nachbau/basis";
import { useTx } from "@/startseite/website/uebersetzen";
import "./hd8.css";
import { BILDER } from "./Bilder";
import { Teil } from "./Satz";

const STATIONEN = ["Du wählst eine Stelle", "Du sprichst mit der Kandidatin", "Du stellst sie vor", "Sie gibt ihren Namen frei", "Die Firma stellt ein"];
const KNOPF = "Als Headhunter bewerben";
// wie 18.4: Linie kommt von oben, Spitze auf 62 % der Bildschirmhöhe, schießt von Knoten zu Knoten
const VON_OBEN = true;
const SPITZE = 0.62;
const STUFEN = true;

type Punkt = { x: number; y: number };
/** Geschwungene Linie durch alle Punkte: zwischen zwei Punkten ein S-Bogen mit senkrechtem Ein- und Auslauf. */
function bahn(p: Punkt[]) {
  let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], m = ((a.y + b.y) / 2).toFixed(1);
    d += `C${a.x.toFixed(1)} ${m} ${b.x.toFixed(1)} ${m} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  return d;
}

export function HonorarWeg() {
  const tx = useTx();
  const buehne = useRef<HTMLDivElement>(null);
  const spur = useRef<SVGPathElement>(null);
  const ende = useRef<HTMLDivElement>(null);
  const quelle = useRef<SVGPathElement>(null);
  const [start, setStart] = useState<Punkt | null>(null);
  const [knoten, setKnoten] = useState<Punkt[]>([]);
  const [d, setD] = useState("");
  const [aktiv, setAktiv] = useState(-1);
  const [bereit, setBereit] = useState(false);

  // Knoten aus der Lage der Stationen messen (Desktop: abwechselnd links und rechts der Mitte; Handy: links).
  useEffect(() => {
    const st = buehne.current;
    if (!st) return;
    const mess = () => {
      const w = st.clientWidth, mobil = window.matchMedia("(max-width: 899px)").matches;
      const aus = Math.min(110, w * 0.1);
      const k = Array.from(st.querySelectorAll<HTMLElement>(".hd8-station")).map((el, i) => {
        const oben = el.offsetTop + (el.offsetParent === st ? 0 : (el.offsetParent as HTMLElement).offsetTop); // Lage in der Bühne
        return mobil ? { x: i % 2 ? 30 : 16, y: oben + 16 } : { x: w / 2 + (i % 2 ? aus : -aus), y: oben + el.offsetHeight / 2 };
      });
      const unten = ende.current ? ende.current.offsetTop - (mobil ? 4 : 14) : st.clientHeight;
      setKnoten(k);
      const sr = st.getBoundingClientRect();
      const los: Punkt = { x: mobil ? 16 : w / 2, y: VON_OBEN ? (st.closest("section")?.getBoundingClientRect().top ?? sr.top) - sr.top : 0 };
      const vorbei: Punkt[] = [];
      const h2 = VON_OBEN && !mobil ? st.parentElement?.querySelector(".hd8-h2") : null;
      if (h2) {
        const b = document.createRange();
        b.selectNodeContents(h2);
        const hr = b.getBoundingClientRect();
        // gerade neben der Überschrift herunter, erst darunter schwingt die Linie zum ersten Knoten
        los.x = Math.max(34, hr.left - sr.left - 48);
        vorbei.push({ x: los.x, y: hr.bottom - sr.top });
      }
      setStart(VON_OBEN ? los : null);
      setD(bahn([los, ...vorbei, ...k, { x: mobil ? 16 : w / 2, y: unten }]));
      setBereit(true);
    };
    mess();
    const b = new ResizeObserver(mess);
    b.observe(st);
    document.fonts?.ready.then(mess);
    return () => b.disconnect();
  }, []);

  // Die Spitze der farbigen Linie folgt der Bildschirmhöhe (weich nachgezogen).
  useEffect(() => {
    const st = buehne.current, pf = spur.current;
    if (!st || !pf || !d || !knoten.length) return;
    const laenge = pf.getTotalLength();
    pf.style.strokeDasharray = `${laenge} ${laenge}`;
    const N = 400;
    const tafel: number[] = [];
    for (let i = 0; i <= N; i++) tafel.push(pf.getPointAtLength((laenge * i) / N).y);
    const zuLaenge = (y: number) => {
      if (y <= tafel[0]) return 0;
      for (let i = 1; i <= N; i++) if (tafel[i] >= y) return (laenge * (i - (tafel[i] - y) / Math.max(0.001, tafel[i] - tafel[i - 1]))) / N;
      return laenge;
    };
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ist = ruhig ? laenge : Math.max(0, laenge - parseFloat(pf.style.strokeDashoffset || String(laenge)));
    if (!isFinite(ist) || ist > laenge) ist = 0;
    let soll = 0, bild = 0, letzter = -2;
    const zeichne = () => {
      bild = 0;
      ist += (soll - ist) * (ruhig ? 1 : STUFEN ? 0.07 : 0.14);
      if (Math.abs(soll - ist) < 0.5) ist = soll;
      pf.style.strokeDashoffset = String(laenge - ist);
      if (quelle.current) quelle.current.style.opacity = ist > 1 ? "1" : "0";
      const y = ist <= 0 ? -1 : pf.getPointAtLength(ist).y;
      let n = -1;
      knoten.forEach((k, i) => { if (y >= k.y - 4) n = i; });
      if (n !== letzter) { letzter = n; setAktiv(n); }
      if (ist !== soll) bild = requestAnimationFrame(zeichne);
    };
    const mess = () => {
      const r = st.getBoundingClientRect();
      // steht das Ende der Bühne schon im Bild, läuft die Linie ganz durch
      const y = window.innerHeight * SPITZE - r.top;
      if (ruhig || r.bottom <= window.innerHeight) soll = laenge;
      else if (STUFEN) {
        // zum nächsten Knoten geht es, sobald die Spitze die Hälfte des Stücks davor hinter sich hat (beim ersten: drei Viertel)
        // VON_OBEN: bis kurz vor den ersten Knoten läuft die Linie stufenlos mit (sie kommt sichtbar aus der Sektion davor)
        let z = VON_OBEN ? Math.min(zuLaenge(y), zuLaenge(knoten[0].y)) : 0;
        knoten.forEach((k, i) => { if (y >= (i ? (knoten[i - 1].y + k.y) / 2 : k.y * 0.75)) z = zuLaenge(k.y); });
        if (y >= (knoten[knoten.length - 1].y + tafel[N]) / 2) z = laenge;
        soll = z;
      } else soll = zuLaenge(y);
      if (!bild) bild = requestAnimationFrame(zeichne);
    };
    mess();
    window.addEventListener("scroll", mess, { passive: true });
    window.addEventListener("resize", mess);
    return () => { window.removeEventListener("scroll", mess); window.removeEventListener("resize", mess); cancelAnimationFrame(bild); };
  }, [d, knoten]);

  return (
    <section className="hd8 hd8-satzweg hd8-blau" data-bereit={bereit}>
      <div className="mu-wrap">
        <h2 className="mu-h2 hd8-h2">{tx("Ein Weg von der Stelle")} <span className="mu-leise">{tx("bis zum Honorar.")}</span></h2>

        <div className="hd8-buehne" ref={buehne}>
          <svg className="hd8-linie" aria-hidden="true">
            <path className="hd8-linie-grund" d={d || undefined} />
            <path className="hd8-linie-farbe" d={d || undefined} ref={spur} />
            {start && <path className="hd8-quelle" ref={quelle} d={`M${start.x - 30} ${start.y}C${start.x - 9} ${start.y} ${start.x - 2} ${start.y + 10} ${start.x - 2} ${start.y + 30}L${start.x + 2} ${start.y + 30}C${start.x + 2} ${start.y + 10} ${start.x + 9} ${start.y} ${start.x + 30} ${start.y}Z`} />}
          </svg>
          <ol className="hd8-stationen">
            {STATIONEN.map((name, i) => (
              <li key={name} className="hd8-station" data-da={i <= aktiv} data-seite={i % 2 ? "rechts" : "links"}>
                <div className="hd8-text">
                  <h3 className="mu-h3"><Teil n={i} da={i <= aktiv} einzeln /></h3>
                </div>
                <div className="hd8-bild mu-karte" aria-hidden="true">{BILDER[i]}</div>
              </li>
            ))}
          </ol>
          <div className="hd8-knoten" aria-hidden="true">
            {knoten.map((k, i) => (
              <span key={i} data-an={i <= aktiv} data-jetzt={i === aktiv} style={{ left: k.x, top: k.y }}>{i + 1}</span>
            ))}
          </div>
          <div className="hd8-ende" ref={ende}>
            <a className="mu-knopf" href={BEWERBEN_URL}>{tx(KNOPF)}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
