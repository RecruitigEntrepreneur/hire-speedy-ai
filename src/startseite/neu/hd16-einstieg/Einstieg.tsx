/* eslint-disable @next/next/no-img-element */

// Neue Sektion HD16 „Einstieg für Headhunter“ (02.12.2026, Marko: „nicht das gleiche Hero wie für Kunden, es soll sich
// abheben, die Suchleiste brauchen wir hier nicht“). Fassung von Sektion 1 „Wolke“ (three.js, scroll-gekoppelt, angeheftet):
// lose Wolke aus STELLEN statt Profilen → geordneter Kasten (deine Bereiche) → Wand → die eine Suche, die du übernimmst.
// Hell und dunkel folgen dem Schalter wie jede Sektion (02.12.2026, Marko). Matchunt-Branding: das Logo steht in der Mitte
// der Box, sobald die Stellen sie bilden, mit einem weichen Schein in der Akzentfarbe; Gitter in der Akzentfarbe; jede
// Stellenkarte trägt das Matchunt-Zeichen; die Schlusskarte zeigt das Logo statt Initialen.
// Prüfpunkte: 15 % mit dem Recruiter-Vertrag abgleichen (P7); 90.000 € / 13.500 € sind Beispiele.
import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "@/startseite/shims/link";
import * as THREE from "three";
import { BEWERBEN_URL, HH_ANMELDEN_URL } from "@/startseite/nachbau/basis";
import { useKopfImRahmen, useSeitenSprache } from "@/startseite/website/kontext";
import { uebersetzer, useTx } from "@/startseite/website/uebersetzen";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { Schluss } from "./Schluss";
import { Satz, worteAus } from "./Satz";
import { hhFoto } from "@/startseite/matchunt/fotos";
import "./hd16.css";

// Die vier Schritte beim Scrollen, passend zum Bild: Stellen fliegen in die Matchunt-Box (Logo in der Mitte) → die Box
// dreht sich, deine Bereiche leuchten auf → die Wand, eine Stelle trägt den Akzent (übernehmen) → die eine Suche bis zum
// Honorar (vorstellen, einstellen). Texte: die ★-Empfehlungen vom 02.12.2026 (Suchbegriff „Mandate für Headhunter“; 02.12.2026 Marko: „Mandate statt Aufträge“).
// Je Schritt ein hervorgehobenes Wort (Matchunt-Verlauf) und ein Zeichen, das beim Überfahren zu Tinte wird – wie im Weg.
// Die Überschriften stehen als Satz mit Markierungen (siehe worteAus in Satz.tsx): [Wort] = hervorgehoben, {art} = Zeichen
// hinter dem Wort. Der markierte Satz ist der Schlüssel für die Übersetzung, jede Sprache hat so ihre eigene Wortfolge.
const STATIONEN: { muster: string; satz: string }[] = [
  { muster: "[Mandate]{stelle} ohne Kaltakquise.",
    satz: "Jede Stelle kommt von einer Firma mit Rahmenvertrag. Du rufst niemanden an, pitchst nicht, verhandelst nicht." },
  { muster: "Stellen in deinem [Fachgebiet]{profil}.",
    satz: "Technik, Vertrieb, Finanzen, IT und vier weitere Bereiche. Aufgabe, Gehalt und Region siehst du sofort, dein Honorar in Euro auch." },
  { muster: "Du übernimmst die [Suche]{suche}.",
    satz: "Mit der Übernahme siehst du den Firmennamen. Briefing, Anzeige, Ansprache-Texte und Gesprächsleitfaden liegen bereit." },
  { muster: "Du stellst vor{kennen}, die Firma [stellt] [ein]{einstellen}.",
    satz: "Deine Kandidatin gibt ihren Namen selbst frei. Bei Einstellung bekommst du 15 % vom Jahresgehalt, die Rechnung schreibt Matchunt." },
];
const EINSTIEG = "[Besetzen]{einstellen} statt akquirieren.";

const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ss = (a: number, b: number, v: number) => {
  const x = kl((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
function zufall(saat: number) {
  let a = saat;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Farben = { bg: string; fl: string; fl2: string; tx: string; ln: string; ak: string; akt: string; ls: string };
function liesFarben(el: Element): Farben {
  const cs = getComputedStyle(el);
  const v = (n: string, ersatz: string) => cs.getPropertyValue(n).trim() || ersatz;
  return { bg: v("--mu-bg", "#ffffff"), fl: v("--mu-fl", "#f5f5f7"), fl2: v("--mu-fl2", "#e8e8ed"), tx: v("--mu-tx", "#1d1d1f"), ln: v("--mu-ln", "#d2d2d7"), ak: v("--mu-ak", "#0071e3"), akt: v("--mu-akt", "#ffffff"), ls: v("--mu-ls", "#6e6e73") };
}
/** Anteil des Scrollwegs für die Flugphase am Anfang, bevor die Kiste entsteht. */
const VOR = 0.22;
const ANZAHL = 8; // Kachel-Arten; Nr. 8 (Index ANZAHL) ist die eine Karte mit Akzent

/** 2) Karten mit echtem Inhalt (02.12.2026): einige Karten vorn in der Wolke tragen Titel, Branche, Region und das
 *  Honorar (15 % vom Jahresgehalt, Beispielwerte). Firmenname bleibt verwischt. */
const TITEL_KARTEN = [
  { titel: "Leitung Konstruktion", wo: "Maschinenbau · Stuttgart", euro: "13.500 €" },
  { titel: "Leitung Vertrieb", wo: "Anlagenbau · München", euro: "16.500 €" },
  { titel: "IT-Leitung", wo: "Logistik · Hamburg", euro: "18.000 €" },
  { titel: "Leitung Controlling", wo: "Elektrotechnik · Köln", euro: "12.000 €" },
  { titel: "Leitung Einkauf", wo: "Medizintechnik · Nürnberg", euro: "13.500 €" },
  { titel: "Key-Account-Management", wo: "Software · Berlin", euro: "12.000 €" },
  // für die zwei Karten in den Lücken der Wolke (03.12.2026), Beispielwerte: 15 % von 88.000 € und 105.000 €
  { titel: "SAP-Beratung FI/CO", wo: "Industrie · München", euro: "13.200 €" },
  { titel: "Produktionsleitung", wo: "Kunststoff · Bielefeld", euro: "15.750 €" },
];
/** So viele Titelkarten liegen vorn in der Wolke; die übrigen füllen Lücken (siehe LUECKEN). */
const WOLKE_TITEL = 6;
/** Lücken der Wolke in Gruppenmaßen (x, y, z): rechts neben dem Text, und rechts außen neben den vorderen Titelkarten.
 *  Gemessen am 03.12.2026 bei 1440 und 2064 px Breite, mit dem langsamen Schwenken der Wolke. */
const LUECKEN: [number, number, number][] = [
  [1.0, 0.25, 0.4],
  [3.0, 0.75, 1.2],
];

/** Zeichnet eine Stellenkarte mit Text (512 px, in 256er-Maßen) in den Farben und der Schrift des Stils. Die Texte in
 *  `d` und `honorar` kommen schon übersetzt. */
function titelBild(c: HTMLCanvasElement, d: (typeof TITEL_KARTEN)[number], honorar: string, f: Farben, schrift: string, logo: HTMLImageElement | null) {
  const g = c.getContext("2d")!;
  const k = c.width / 256;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, 256, 256);
  const rund = (x: number, y: number, w: number, h: number, r: number, deck = 1) => {
    g.globalAlpha = deck;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
    g.globalAlpha = 1;
  };
  g.fillStyle = f.fl;
  rund(4, 4, 248, 248, 30);
  g.strokeStyle = f.ln;
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(5, 5, 246, 246, 29);
  g.stroke();
  // Kopfband mit Titel und Ort
  g.fillStyle = f.tx;
  rund(24, 26, 208, 66, 12, 0.07);
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  let groesse = 19;
  g.font = `600 ${groesse}px ${schrift}`;
  while (g.measureText(d.titel).width > 148 && groesse > 13) g.font = `600 ${--groesse}px ${schrift}`;
  g.fillStyle = f.tx;
  g.fillText(d.titel, 38, 54);
  let klein = 12.5;
  g.font = `400 ${klein}px ${schrift}`;
  // nur für längere Übersetzungen; die deutschen Zeilen passen in voller Größe
  while (g.measureText(d.wo).width > 186 && klein > 10) g.font = `400 ${(klein -= 0.5)}px ${schrift}`;
  g.fillStyle = f.ls;
  g.fillText(d.wo, 38, 76);
  // Firmenname verwischt, Zeilen
  g.fillStyle = f.tx;
  g.save();
  g.filter = "blur(4px)";
  rund(24, 108, 92, 13, 6, 0.4);
  g.restore();
  rund(24, 134, 180, 9, 5, 0.16);
  rund(24, 152, 140, 9, 5, 0.16);
  // Honorar
  g.font = `400 12px ${schrift}`;
  g.fillStyle = f.ls;
  g.fillText(honorar, 24, 190);
  g.font = `600 24px ${schrift}`;
  g.fillStyle = f.ak;
  g.fillText(d.euro, 24, 218);
  if (logo) {
    g.globalAlpha = 0.55;
    g.drawImage(getoent(logo, f.ak, 80, 48), 190, 40, 30, 18);
    g.globalAlpha = 1;
  }
}

/** Färbt das schwarze Logo-Bild in einer Farbe ein (Maske). */
function getoent(img: HTMLImageElement, farbe: string, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, w, h);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = farbe;
  g.fillRect(0, 0, w, h);
  return c;
}

/** Zeichnet eine kleine Stellenkarte ohne Firmennamen in den Farben des Stils: Kopfband mit Titel und Matchunt-Zeichen,
 *  verwischter Firmenname, Zeilen, unten Bereich und das Euro-Schild (Verdienst sichtbar). Die eine Karte trägt den Akzent. */
function kartenBild(c: HTMLCanvasElement, art: number, f: Farben, logo: HTMLImageElement | null) {
  const g = c.getContext("2d")!;
  const wahl = art === ANZAHL;
  g.clearRect(0, 0, 256, 256);
  const rund = (x: number, y: number, w: number, h: number, r: number, deck = 1) => {
    g.globalAlpha = deck;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
    g.globalAlpha = 1;
  };
  g.fillStyle = art % 3 === 2 ? f.fl2 : f.fl;
  rund(4, 4, 248, 248, 30);
  g.strokeStyle = f.ln;
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(5, 5, 246, 246, 29);
  g.stroke();
  // Kopfband mit Stellentitel
  g.fillStyle = wahl ? f.ak : f.tx;
  rund(24, 26, 208, 62, 12, wahl ? 1 : 0.14);
  g.fillStyle = wahl ? f.akt : f.tx;
  rund(40, 42, 96 + (art % 3) * 22, 11, 5, wahl ? 1 : 0.6);
  rund(40, 62, 64 + (art % 2) * 20, 8, 4, wahl ? 0.7 : 0.3);
  // Firmenname verwischt
  g.fillStyle = f.tx;
  g.save();
  g.filter = "blur(4px)";
  rund(24, 104, 92, 13, 6, 0.45);
  g.restore();
  [130, 150].forEach((y, i) => rund(24, y, [190 - (art % 4) * 14, 150 + (art % 3) * 16][i], 9, 5, 0.2));
  // unten: Bereich und Euro-Schild
  rund(24, 190, 70 + (art % 2) * 16, 28, 10, 0.1);
  g.fillStyle = wahl ? f.ak : f.tx;
  rund(160, 190, 72, 28, 10, wahl ? 1 : 0.16);
  g.fillStyle = wahl ? f.akt : f.tx;
  g.globalAlpha = wahl ? 1 : 0.7;
  g.font = "600 19px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("€", 196, 205);
  g.globalAlpha = 1;
  // Matchunt-Zeichen oben rechts im Kopfband
  if (logo) {
    g.globalAlpha = wahl ? 1 : 0.4;
    g.drawImage(getoent(logo, wahl ? f.akt : f.ak, 80, 48), 186, 40, 34, 20.4);
    g.globalAlpha = 1;
  }
}

export function EinstiegHH() {
  const kopfImRahmen = useKopfImRahmen();
  const tx = useTx();
  // Für die Texte auf der Leinwand: die Sprache ist je Seitenaufruf fest. useTx() liefert bei jedem Rendern eine neue
  // Funktion und gehört darum nicht in die Abhängigkeiten der Szene; der Sprach-Code ist ein fester Wert.
  const sprache = useSeitenSprache();
  const ref = useRef<HTMLElement>(null);
  const bild = useRef<HTMLCanvasElement>(null);
  const anker = useRef<HTMLDivElement>(null);
  const eine = useRef<HTMLDivElement>(null);
  const [schritt, setSchritt] = useState(-1);
  const [statisch, setStatisch] = useState(false);
  const [ende, setEnde] = useState(false);
  // Sätze mit Tinte: der Einstieg blendet nach dem Laden ein, jeder Schritt beim ersten Erscheinen und bleibt dann stehen
  const [bereit, setBereit] = useState(false);
  const [gezeigt, setGezeigt] = useState<boolean[]>([false, false, false, false]);
  useEffect(() => { const u = setTimeout(() => setBereit(true), 250); return () => clearTimeout(u); }, []);
  useEffect(() => {
    if (schritt < 0) return;
    const u = setTimeout(() => setGezeigt((g) => (g[schritt] ? g : g.map((x, i) => x || i === schritt))), 0);
    return () => clearTimeout(u);
  }, [schritt]);

  useEffect(() => {
    const sek = ref.current;
    const leinwand = bild.current;
    const ank = anker.current;
    if (!sek || !leinwand || !ank) return;
    const buehne = leinwand.parentElement as HTMLElement;
    const mu = sek.closest(".mu") ?? sek;
    const fest = () => {
      const s = setTimeout(() => setStatisch(true), 0);
      return () => clearTimeout(s);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return fest();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, alpha: true });
    } catch {
      return fest();
    }
    // Texte der Stellenkarten in der Sprache der Seite (einmal je Aufbau der Szene)
    const txBild = uebersetzer(sprache);
    const titelTexte = TITEL_KARTEN.map((d) => ({ titel: txBild(d.titel), wo: txBild(d.wo), euro: txBild(d.euro) }));
    const honorarText = txBild("Dein Honorar");
    const szene = new THREE.Scene();
    const kamera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    kamera.position.set(0, 0, 10);
    const gruppe = new THREE.Group();
    szene.add(gruppe);

    // ── Kachelbilder in den Farben des Stils
    const flaechen = Array.from({ length: ANZAHL + 1 }, () => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      return c;
    });
    const bilder = flaechen.map((c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
    const titelFlaechen = TITEL_KARTEN.map(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 512;
      return c;
    });
    const titelBilder = titelFlaechen.map((c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    });
    const gitterMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false });

    // ── Matchunt in der Box: das Logo in der Akzentfarbe, dahinter ein weicher Schein. Das Logo kommt als Bild aus dem
    //    SVG der Kopfleiste (MatchuntLogo), damit es keine zweite Fassung der Pfade gibt.
    let logo: HTMLImageElement | null = null;
    const logoFlaeche = document.createElement("canvas");
    logoFlaeche.width = 1000;
    logoFlaeche.height = 600;
    const logoBild = new THREE.CanvasTexture(logoFlaeche);
    logoBild.colorSpace = THREE.SRGBColorSpace;
    logoBild.anisotropy = 4;
    const logoMat = new THREE.MeshBasicMaterial({ map: logoBild, transparent: true, depthWrite: false, opacity: 0 });
    const logoForm = new THREE.PlaneGeometry(2.7, 1.62);
    const logoNetz = new THREE.Mesh(logoForm, logoMat);
    logoNetz.position.set(0, 0, 0.25);
    logoNetz.renderOrder = 6; // über allen Karten, auch über der einen Karte (5); das Logo geht vor der Wand
    gruppe.add(logoNetz);
    const scheinFlaeche = document.createElement("canvas");
    scheinFlaeche.width = scheinFlaeche.height = 256;
    const scheinBild = new THREE.CanvasTexture(scheinFlaeche);
    const scheinMat = new THREE.MeshBasicMaterial({ map: scheinBild, transparent: true, depthWrite: false, opacity: 0 });
    const scheinForm = new THREE.PlaneGeometry(6.4, 4.4);
    const scheinNetz = new THREE.Mesh(scheinForm, scheinMat);
    scheinNetz.position.set(0, 0, 0.1);
    scheinNetz.renderOrder = 3;
    gruppe.add(scheinNetz);

    const faerben = () => {
      const f = liesFarben(mu);
      flaechen.forEach((c, i) => kartenBild(c, i, f, logo));
      bilder.forEach((b) => (b.needsUpdate = true));
      const schrift = getComputedStyle(mu).fontFamily || "system-ui, sans-serif";
      titelFlaechen.forEach((c, i) => titelBild(c, titelTexte[i], honorarText, f, schrift, logo));
      titelBilder.forEach((b) => (b.needsUpdate = true));
      gitterMat.color.set(f.ak);
      const lg = logoFlaeche.getContext("2d")!;
      lg.clearRect(0, 0, 1000, 600);
      if (logo) lg.drawImage(getoent(logo, f.ak, 1000, 600), 0, 0);
      logoBild.needsUpdate = true;
      const sg = scheinFlaeche.getContext("2d")!;
      sg.clearRect(0, 0, 256, 256);
      const verlauf = sg.createRadialGradient(128, 128, 0, 128, 128, 128);
      verlauf.addColorStop(0, f.ak);
      verlauf.addColorStop(1, "transparent");
      sg.fillStyle = verlauf;
      sg.fillRect(0, 0, 256, 256);
      scheinBild.needsUpdate = true;
    };
    faerben();
    // Titelkarten neu zeichnen, sobald die Schrift der Seite geladen ist
    document.fonts?.ready.then(() => faerben()).catch(() => {});
    const logoQuelle = sek.querySelector(".hd16-logo svg");
    if (logoQuelle) {
      const kopie = logoQuelle.cloneNode(true) as SVGElement;
      kopie.setAttribute("width", "1000");
      kopie.setAttribute("height", "600");
      const img = new Image();
      img.onload = () => {
        logo = img;
        faerben();
      };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(kopie).replace(/currentColor/g, "#000"));
    }

    // ── Kacheln: fünf Wände eines Raums (6 × 4 × 4 Zellen)
    const z = zufall(7);
    type K = { raumP: THREE.Vector3; raumQ: THREE.Quaternion; wolkeP: THREE.Vector3; wolkeQ: THREE.Quaternion; wandP: THREE.Vector3; rang: number; versatz: number; netz: THREE.Mesh; mat: THREE.MeshBasicMaterial;
      /** Anstupsen mit der Maus: Versatz und Tempo in Weltkoordinaten, Drehung um Hoch- und Querachse mit Tempo */
      stoss: THREE.Vector3; tempo: THREE.Vector3; drehY: number; drehYT: number; drehX: number; drehXT: number;
      /** Titelkarte in einer Lücke: deckend statt halb durchsichtig wie die übrigen Randkarten */
      titel?: boolean };
    const kacheln: K[] = [];
    const form = new THREE.PlaneGeometry(0.9, 0.9);
    const lege = (p: THREE.Vector3, e: THREE.Euler, normale: THREE.Vector3) => {
      const raumQ = new THREE.Quaternion().setFromEuler(e);
      const wolkeP = p
        .clone()
        .addScaledVector(normale, 0.1 + z() * 1.1)
        .add(new THREE.Vector3((z() - 0.5) * 0.7, (z() - 0.5) * 0.7, (z() - 0.5) * 0.7));
      const wolkeQ = raumQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((z() - 0.5) * 0.7, (z() - 0.5) * 0.7, (z() - 0.5) * 0.4)));
      const mat = new THREE.MeshBasicMaterial({ map: bilder[Math.floor(z() * ANZAHL)], transparent: true, side: THREE.DoubleSide, depthWrite: false });
      const netz = new THREE.Mesh(form, mat);
      gruppe.add(netz);
      kacheln.push({ raumP: p, raumQ, wolkeP, wolkeQ, wandP: new THREE.Vector3(), rang: z(), versatz: z(), netz, mat, stoss: new THREE.Vector3(), tempo: new THREE.Vector3(), drehY: 0, drehYT: 0, drehX: 0, drehXT: 0 });
    };
    for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) lege(new THREE.Vector3(x - 2.5, y - 1.5, -2), new THREE.Euler(0, 0, 0), new THREE.Vector3(0, 0, 1));
    for (let d = 0; d < 4; d++) for (let y = 0; y < 4; y++) lege(new THREE.Vector3(-3, y - 1.5, d - 1.5), new THREE.Euler(0, Math.PI / 2, 0), new THREE.Vector3(1, 0, 0));
    for (let d = 0; d < 4; d++) for (let y = 0; y < 4; y++) lege(new THREE.Vector3(3, y - 1.5, d - 1.5), new THREE.Euler(0, -Math.PI / 2, 0), new THREE.Vector3(-1, 0, 0));
    for (let x = 0; x < 6; x++) for (let d = 0; d < 4; d++) lege(new THREE.Vector3(x - 2.5, -2, d - 1.5), new THREE.Euler(-Math.PI / 2, 0, 0), new THREE.Vector3(0, 1, 0));
    for (let x = 0; x < 6; x++) for (let d = 0; d < 4; d++) lege(new THREE.Vector3(x - 2.5, 2, d - 1.5), new THREE.Euler(Math.PI / 2, 0, 0), new THREE.Vector3(0, -1, 0));
    // Wand: 13 × 8, gemischt belegt
    const plaetze = kacheln.map((_, i) => i).sort(() => z() - 0.5);
    const WAND = 0.62;
    kacheln.forEach((k, i) => {
      const pl = plaetze[i];
      k.wandP.set(((pl % 13) - 6) * WAND, (Math.floor(pl / 13) - 3.5) * WAND, 0);
    });
    // die eine Karte: Rückwand oben rechts statt Mitte, damit sie in der Box nicht hinter dem Logo liegt – immer voll
    // sichtbar, mit Akzent (02.12.2026: in der Mitte überlappte sie das Logo)
    const wahl = kacheln[5 * 4 + 3];
    wahl.rang = 0;
    wahl.mat.map = bilder[ANZAHL];
    gruppe.remove(wahl.netz);
    szene.add(wahl.netz);
    wahl.netz.renderOrder = 5;
    // die Titelkarten: die vordersten Karten der Wolke rechts vom Text, schauen ungefähr zum Betrachter
    const zt = zufall(11);
    kacheln
      .filter((ka) => ka !== wahl && ka.wolkeP.x > -0.5)
      .sort((a, b) => b.wolkeP.z - a.wolkeP.z)
      .slice(0, WOLKE_TITEL)
      .forEach((ka, i) => {
        ka.mat.map = titelBilder[i];
        ka.rang = 0.02;
        ka.wolkeQ.setFromEuler(new THREE.Euler((zt() - 0.5) * 0.5, (zt() - 0.5) * 0.7, (zt() - 0.5) * 0.25));
      });

    // ── Randkarten (02.12.2026, Marko: „mehr Karten am Rand, dass es da nicht so leer ist“): fliegen nur in der Wolke
    //    links und rechts neben dem Kasten mit, lassen sich anstupsen und blenden aus, sobald die Kiste entsteht.
    const rand: K[] = [];
    for (let i = 0; i < 34; i++) {
      const seite = i % 2 ? 1 : -1;
      const p = new THREE.Vector3(seite * (3.6 + z() * 4.6), (z() - 0.5) * 6.4, (z() - 0.5) * 5);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((z() - 0.5) * 0.9, (z() - 0.5) * 1.1 - seite * 0.25, (z() - 0.5) * 0.5));
      const mat = new THREE.MeshBasicMaterial({ map: bilder[Math.floor(z() * ANZAHL)], transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0 });
      const netz = new THREE.Mesh(form, mat);
      gruppe.add(netz);
      rand.push({ raumP: p, raumQ: q, wolkeP: p, wolkeQ: q, wandP: p, rang: z(), versatz: z(), netz, mat, stoss: new THREE.Vector3(), tempo: new THREE.Vector3(), drehY: 0, drehYT: 0, drehX: 0, drehXT: 0 });
    }
    // ── Zwei Titelkarten in Lücken der Wolke (03.12.2026, Marko: „hier vielleicht noch ein, zwei Karten mit anderen
    //    Jobs“): fliegen wie die Randkarten mit, lassen sich anstupsen und gehen, sobald die Kiste entsteht.
    LUECKEN.forEach(([lx, ly, lz], i) => {
      const p = new THREE.Vector3(lx, ly, lz);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((zt() - 0.5) * 0.5, (zt() - 0.5) * 0.7 - 0.12, (zt() - 0.5) * 0.25));
      const mat = new THREE.MeshBasicMaterial({ map: titelBilder[WOLKE_TITEL + i], transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0 });
      const netz = new THREE.Mesh(form, mat);
      netz.renderOrder = 4; // liegt beim Überlappen über den Nachbarkarten, deren Text scheint sonst durch
      gruppe.add(netz);
      rand.push({ raumP: p, raumQ: q, wolkeP: p, wolkeQ: q, wandP: p, rang: 0.5, versatz: zt(), netz, mat, stoss: new THREE.Vector3(), tempo: new THREE.Vector3(), drehY: 0, drehYT: 0, drehX: 0, drehXT: 0, titel: true });
    });

    // ── Gitterlinien des Kastens
    const pkt: number[] = [];
    const linie = (a: number[], b: number[]) => pkt.push(...a, ...b);
    for (let x = -3; x <= 3; x++) {
      linie([x, -2, -2], [x, 2, -2]);
      linie([x, -2, -2], [x, -2, 2]);
      linie([x, 2, -2], [x, 2, 2]);
    }
    for (let y = -2; y <= 2; y++) {
      linie([-3, y, -2], [3, y, -2]);
      linie([-3, y, -2], [-3, y, 2]);
      linie([3, y, -2], [3, y, 2]);
    }
    for (let d = -2; d <= 2; d++) {
      linie([-3, -2, d], [3, -2, d]);
      linie([-3, 2, d], [3, 2, d]);
      linie([-3, -2, d], [-3, 2, d]);
      linie([3, -2, d], [3, 2, d]);
    }
    const gitterForm = new THREE.BufferGeometry();
    gitterForm.setAttribute("position", new THREE.Float32BufferAttribute(pkt, 3));
    gruppe.add(new THREE.LineSegments(gitterForm, gitterMat));

    // ── Maße
    let breite = 1;
    let hoehe = 1;
    let proEinheit = 1; // Pixel je Welteinheit in der Ebene z = 0
    const ankerWelt = new THREE.Vector3();
    let kastenMass = 0.65;
    let startMass = 1.6;
    let eineMass = 3;
    const eineZiel = new THREE.Vector3();
    // Handy (hochkant): die Wolke sitzt im oberen Teil über dem Text und ist leicht gekippt, damit Boden- und Deckenkarten
    // nicht als flache Streifen erscheinen (02.12.2026, Marko: „der Start schaut mobil komisch aus“).
    const wolkeVersatz = new THREE.Vector3();
    let hochkant = 0;
    const messen = () => {
      breite = buehne.clientWidth;
      hoehe = buehne.clientHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(breite, hoehe, false);
      kamera.aspect = breite / hoehe;
      kamera.updateProjectionMatrix();
      const sichtH = 2 * 10 * Math.tan((25 * Math.PI) / 180);
      const sichtB = sichtH * kamera.aspect;
      proEinheit = hoehe / sichtH;
      const b = buehne.getBoundingClientRect();
      const a = ank.getBoundingClientRect();
      ankerWelt.set((a.left + a.width / 2 - b.left - breite / 2) / proEinheit, -(a.top + a.height / 2 - b.top - hoehe / 2) / proEinheit, 0);
      kastenMass = (a.width / proEinheit / 6) * (kamera.aspect < 1 ? 0.92 : 0.74); // Handy: Box größer
      const wFit = (sichtB * 10) / (60 + 2 * sichtB);
      const hFit = (sichtH * 10) / (40 + 2 * sichtH);
      // Handy: Wolke kleiner, damit nahe Karten nicht zu langen Streifen verzerrt werden (02.12.2026)
      hochkant = kamera.aspect < 1 ? 1 : 0;
      startMass = hochkant ? Math.max(wFit, hFit * 0.8) : Math.max(wFit, hFit * 0.72);
      wolkeVersatz.set(0, hochkant ? sichtH * 0.2 : 0, 0);
      const e = eine.current;
      if (e) {
        const er = e.getBoundingClientRect();
        eineMass = er.width / proEinheit / 0.9;
        eineZiel.set((er.left + er.width / 2 - b.left - breite / 2) / proEinheit, -(er.top + er.height / 2 - b.top - hoehe / 2) / proEinheit, 0);
      }
    };

    // ── Zeitachse
    const DREH: [number, number, number][] = [
      [0, 0, 0],
      [0.2, 0, 0],
      [0.31, -0.56, 0.24],
      [0.49, 0.5, 0.33],
      [0.62, 0, 0],
      [1, 0, 0],
    ];
    const dreh = (t: number) => {
      for (let i = 0; i < DREH.length - 1; i++) {
        const [a, ya, pa] = DREH[i];
        const [b, yb, pb] = DREH[i + 1];
        if (t <= b) {
          const u = ss(a, b, t);
          return [ya + (yb - ya) * u, pa + (pb - pa) * u];
        }
      }
      return [0, 0];
    };
    const hP = new THREE.Vector3();
    const hQ = new THREE.Quaternion();
    const hQ2 = new THREE.Quaternion();
    const achseY = new THREE.Vector3(0, 1, 0);
    const hS = new THREE.Vector3();
    const hM = new THREE.Matrix4();
    const eins = new THREE.Quaternion();
    const maus = { x: 0, y: 0 };
    let mausZiel = { x: 0, y: 0 };
    // Zeiger für das Anstupsen (02.12.2026, Marko: „wenn wir mit der Maus über sie wischen, bewegen sie sich natürlich,
    // als würden wir sie anstupsen“): Lage in Bildschirmpunkten, Bewegung je Bild.
    const zeiger = { x: -9999, y: -9999 };
    const zeigerAlt = { x: -9999, y: -9999 };
    const welt = new THREE.Vector3();
    const versatzLokal = new THREE.Vector3();
    const qUmkehr = new THREE.Quaternion();
    const achseX = new THREE.Vector3(1, 0, 0);
    const REICHWEITE = 160; // Pixel um den Zeiger, in denen Karten angestupst werden
    /** Stößt eine Karte an, wenn der Zeiger über ihr wischt, und lässt sie gefedert zurückschwingen. */
    const stupsen = (ka: K, weltLage: THREE.Vector3, lose: number, z: { x: number; y: number; vx: number; vy: number; da: boolean; b: number; h: number }) => {
      if (z.da && lose > 0) {
        welt.copy(weltLage).project(kamera);
        const sx = (welt.x * 0.5 + 0.5) * z.b;
        const sy = (-welt.y * 0.5 + 0.5) * z.h;
        const d = Math.hypot(sx - z.x, sy - z.y);
        if (d < REICHWEITE && welt.z < 1) {
          const f = (1 - d / REICHWEITE) ** 2 * lose;
          const tempo = Math.min(Math.hypot(z.vx, z.vy), 60);
          ka.tempo.x += (z.vx / proEinheit) * f * 0.11 + ((sx - z.x) / REICHWEITE) * f * 0.03;
          ka.tempo.y += (-z.vy / proEinheit) * f * 0.11 - ((sy - z.y) / REICHWEITE) * f * 0.03;
          ka.tempo.z -= (tempo / proEinheit) * f * 0.06;
          ka.drehYT += z.vx * f * 0.003;
          ka.drehXT += z.vy * f * 0.003;
        }
      }
      // Feder zurück an den Platz, gedämpft
      ka.tempo.addScaledVector(ka.stoss, -0.03).multiplyScalar(0.9);
      ka.stoss.add(ka.tempo);
      if (ka.stoss.length() > 1.8) ka.stoss.setLength(1.8);
      ka.drehYT = (ka.drehYT - ka.drehY * 0.03) * 0.9;
      ka.drehY = Math.max(-1.4, Math.min(1.4, ka.drehY + ka.drehYT));
      ka.drehXT = (ka.drehXT - ka.drehX * 0.03) * 0.9;
      ka.drehX = Math.max(-1.2, Math.min(1.2, ka.drehX + ka.drehXT));
    };
    let letzterSchritt = -2;
    let letztesEnde = false;
    let letztesT = -1;

    const zeichne = (zeit: number) => {
      const r = sek.getBoundingClientRect();
      // Flugphase (02.12.2026, Marko: „mehr am Anfang zeigen und rumfliegen, bevor es zur Kiste wird“): die ersten
      // VOR Anteile des Scrollwegs fliegen die Karten auseinander, kreisen und kommen wieder zusammen; erst danach
      // läuft die bisherige Zeitachse t (Kiste → Wand → die eine Karte).
      const roh = kl(-r.top / Math.max(1, r.height - buehne.clientHeight));
      const flug = ss(0, VOR, roh);
      const bogen = Math.sin(flug * Math.PI);
      const t = kl((roh - VOR) / (1 - VOR));
      const k = ss(0.04, 0.2, t);
      // Überschrift, Text und Knöpfe bleiben während der ganzen Flugphase stehen und gehen erst, wenn die Kiste entsteht
      const h = 1 - ss(0.18, 0.25, roh);
      const u2 = ss(0.57, 0.67, t);
      const u3 = ss(0.8, 0.9, t);
      // nach roh, nicht nach t prüfen: in der Flugphase bleibt t = 0, sonst blieb beim Hochscrollen --h (Einstieg) halb
      // ausgeblendet stehen (02.12.2026)
      if (roh !== letztesT) {
        letztesT = roh;
        sek.style.setProperty("--t", t.toFixed(4));
        sek.style.setProperty("--k", k.toFixed(4));
        sek.style.setProperty("--h", h.toFixed(4));
        sek.style.setProperty("--e", ss(0.865, 0.905, t).toFixed(4));
        sek.dataset.kopf = h < 0.05 ? "weg" : "da";
        const amEnde = t > 0.9;
        if (amEnde !== letztesEnde) {
          letztesEnde = amEnde;
          setEnde(amEnde);
        }
        // Schritt 1 erst, wenn die Karten fast in der Kiste sind – vorher flogen sie quer über den Text (02.12.2026)
        const s = t < 0.17 ? -1 : t < 0.4 ? 0 : t < 0.585 ? 1 : t < 0.79 ? 2 : 3;
        if (s !== letzterSchritt) {
          letzterSchritt = s;
          setSchritt(s);
        }
      }
      maus.x += (mausZiel.x - maus.x) * 0.06;
      maus.y += (mausZiel.y - maus.y) * 0.06;
      const sek1 = zeit / 1000;
      const [gier, nick] = dreh(t);
      const ruhe = 1 - u2;
      const kipp = hochkant * (1 - k);
      const frei = 1 - k; // Anteil „Wolke“: in der Kiste 0
      gruppe.rotation.set(
        nick + Math.sin(sek1 * 0.5) * 0.025 * ruhe + maus.y * 0.05 + kipp * 0.38 + frei * bogen * 0.28,
        gier + Math.sin(sek1 * 0.33) * 0.05 * ruhe + maus.x * 0.09 + kipp * 0.34 + frei * (flug * 1.25 + Math.sin(sek1 * 0.11) * 0.12),
        0,
      );
      const mass = startMass + (kastenMass - startMass) * k;
      gruppe.scale.setScalar(mass);
      gruppe.position.copy(ankerWelt).multiplyScalar(k).addScaledVector(wolkeVersatz, 1 - k);
      gruppe.position.z += frei * bogen * 2;
      gruppe.updateMatrix();

      // Zeiger relativ zur Bühne und seine Bewegung seit dem letzten Bild
      const br = buehne.getBoundingClientRect();
      const zx = zeiger.x - br.left;
      const zy = zeiger.y - br.top;
      const zDaten = { x: zx, y: zy, vx: zeiger.x - zeigerAlt.x, vy: zeiger.y - zeigerAlt.y, da: false, b: br.width, h: br.height };
      zDaten.da = zeigerAlt.x > -9000 && zx >= 0 && zy >= 0 && zx <= br.width && zy <= br.height && Math.hypot(zDaten.vx, zDaten.vy) > 0.4;
      zeigerAlt.x = zeiger.x;
      zeigerAlt.y = zeiger.y;
      qUmkehr.copy(gruppe.quaternion).invert();

      const lichtAnteil = 0.36 + 0.3 * ss(0.4, 0.46, t) + 0.34 * u2;
      const kachelMass = 1 - (1 - WAND / 1.0) * u2 * 0.12;
      for (const ka of kacheln) {
        const v = ka.versatz * 0.035;
        const a = ss(0.05 + v, 0.19 + v, t);
        const w = ss(0.57 + v, 0.66 + v, t);
        hP.copy(ka.wolkeP).multiplyScalar(1 + 0.45 * bogen).lerp(ka.raumP, a).lerp(ka.wandP, w);
        hQ.copy(ka.wolkeQ).slerp(ka.raumQ, a).slerp(eins, w);
        if (a < 1) {
          // jede Karte fliegt in der Wolke auf ihrer eigenen kleinen Bahn und dreht sich dabei
          const lose = 1 - a;
          const ph = ka.versatz * 40;
          const tempo = 0.22 + ka.rang * 0.3;
          hP.x += Math.sin(sek1 * tempo + ph) * 0.3 * lose;
          hP.z += Math.cos(sek1 * tempo * 0.8 + ph) * 0.3 * lose;
          hP.y += Math.sin(sek1 * 0.7 + ka.versatz * 20) * 0.12 * lose;
          hQ.multiply(hQ2.setFromAxisAngle(achseY, lose * (Math.sin(sek1 * 0.4 + ph) * 0.3 + bogen * (ka.rang - 0.5) * 1.8)));
        }
        const lose = 1 - a;
        if (ka !== wahl) {
          // angestupst: Lage auf dem Bildschirm prüfen, Versatz (Welt) in die Gruppe umrechnen
          stupsen(ka, welt.copy(hP).applyMatrix4(gruppe.matrix), lose, zDaten);
          hP.add(versatzLokal.copy(ka.stoss).applyQuaternion(qUmkehr).divideScalar(mass).multiplyScalar(lose));
          hQ.multiply(hQ2.setFromAxisAngle(achseY, ka.drehY * lose)).multiply(hQ2.setFromAxisAngle(achseX, ka.drehX * lose));
        }
        if (ka === wahl) {
          hS.setScalar(kachelMass);
          hM.compose(hP, hQ, hS).premultiply(gruppe.matrix);
          hM.decompose(hP, hQ, hS);
          stupsen(ka, versatzLokal.copy(hP), lose, zDaten);
          hP.addScaledVector(ka.stoss, lose);
          hQ.multiply(hQ2.setFromAxisAngle(achseY, ka.drehY * lose)).multiply(hQ2.setFromAxisAngle(achseX, ka.drehX * lose));
          hP.lerp(eineZiel, u3);
          hQ.slerp(eins, u3);
          hS.setScalar(hS.x + (eineMass - hS.x) * u3);
          ka.netz.position.copy(hP);
          ka.netz.quaternion.copy(hQ);
          ka.netz.scale.copy(hS);
          ka.mat.opacity = 1 - ss(0.89, 0.92, t);
        } else {
          const hell = kl((lichtAnteil - ka.rang) / 0.08 + 0.5);
          ka.netz.position.copy(hP);
          ka.netz.quaternion.copy(hQ);
          ka.netz.scale.setScalar(kachelMass * (1 - 0.38 * w));
          // nur die blassesten Karten der Wolke etwas deckender (02.12.2026: wirkten wie Geister); in der Kiste wie bisher
          ka.mat.opacity = Math.max((0.16 + 0.84 * hell) * (0.72 + 0.28 * a), 0.36 * (1 - a)) * (1 - u3 * 0.93);
        }
      }
      // Randkarten: nur in der Wolke, gleiche Bahnen und Anstupsen wie die Karten des Kastens
      for (const ka of rand) {
        const ph = ka.versatz * 40;
        const tempo = 0.2 + ka.rang * 0.3;
        hP.copy(ka.wolkeP).multiplyScalar(1 + 0.45 * bogen + 0.6 * k);
        const bahn = ka.titel ? 0.15 : 0.35; // Titelkarten in Lücken: kleinere Bahn, damit sie in ihrer Lücke bleiben
        hP.x += Math.sin(sek1 * tempo + ph) * bahn;
        hP.z += Math.cos(sek1 * tempo * 0.8 + ph) * bahn;
        hP.y += Math.sin(sek1 * 0.7 + ka.versatz * 20) * 0.14;
        hQ.copy(ka.wolkeQ).multiply(hQ2.setFromAxisAngle(achseY, Math.sin(sek1 * 0.4 + ph) * 0.3 + bogen * (ka.rang - 0.5) * 1.8));
        stupsen(ka, welt.copy(hP).applyMatrix4(gruppe.matrix), frei, zDaten);
        hP.add(versatzLokal.copy(ka.stoss).applyQuaternion(qUmkehr).divideScalar(mass));
        hQ.multiply(hQ2.setFromAxisAngle(achseY, ka.drehY)).multiply(hQ2.setFromAxisAngle(achseX, ka.drehX));
        ka.netz.position.copy(hP);
        ka.netz.quaternion.copy(hQ);
        const sicht = (ka.titel ? 0.97 : 0.5 + 0.35 * ka.rang) * (1 - ss(0.0, 0.12, t));
        ka.mat.opacity = sicht;
        ka.netz.visible = sicht > 0.003;
      }
      gitterMat.opacity = 0.3 * k * (1 - u2);
      // Logo und Schein: erscheinen, sobald die Stellen den Kasten bilden, gehen vor der Wand wieder
      const kasten = ss(0.08, 0.2, t) * (1 - ss(0.5, 0.6, t));
      logoMat.opacity = kasten;
      scheinMat.opacity = 0.22 * kasten;
      logoNetz.scale.setScalar(0.82 + 0.18 * ss(0.08, 0.2, t) + Math.sin(sek1 * 1.4) * 0.012 * kasten);
      renderer.render(szene, kamera);
    };

    let lauf = 0;
    let sichtbar = false;
    const schleife = (zeit: number) => {
      zeichne(zeit);
      lauf = sichtbar ? requestAnimationFrame(schleife) : 0;
    };
    const wache = new IntersectionObserver(([e]) => {
      sichtbar = e.isIntersecting;
      if (sichtbar && !lauf) lauf = requestAnimationFrame(schleife);
    });
    wache.observe(sek);
    const beiMaus = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      mausZiel = { x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 };
      zeiger.x = e.clientX;
      zeiger.y = e.clientY;
    };
    const beiGroesse = () => {
      messen();
      if (!lauf) zeichne(performance.now());
    };
    // Stil- oder Modus-Wechsel: Kacheln neu zeichnen (Schrift kann die Maße ändern)
    const stilWache = new MutationObserver(() => {
      faerben();
      beiGroesse();
    });
    stilWache.observe(mu, { attributes: true, attributeFilter: ["data-stil", "data-modus", "class", "style"] });
    messen();
    zeichne(0);
    window.addEventListener("resize", beiGroesse);
    // Auch Größenwechsel ohne resize-Ereignis (Ansicht-Umschalter, Leiste am Handy) messen, sonst wird das Bild verzogen
    const groessenWache = new ResizeObserver(() => beiGroesse());
    groessenWache.observe(buehne);
    window.addEventListener("pointermove", beiMaus, { passive: true });
    return () => {
      wache.disconnect();
      stilWache.disconnect();
      cancelAnimationFrame(lauf);
      window.removeEventListener("resize", beiGroesse);
      groessenWache.disconnect();
      window.removeEventListener("pointermove", beiMaus);
      kacheln.forEach((ka) => ka.mat.dispose());
      rand.forEach((ka) => ka.mat.dispose());
      bilder.forEach((b) => b.dispose());
      titelBilder.forEach((b) => b.dispose());
      form.dispose();
      gitterForm.dispose();
      gitterMat.dispose();
      logoMat.dispose();
      logoBild.dispose();
      logoForm.dispose();
      scheinMat.dispose();
      scheinBild.dispose();
      scheinForm.dispose();
      renderer.dispose();
    };
  }, [sprache]);

  const zumAblauf = (e: MouseEvent) => {
    e.preventDefault();
    document.getElementById("hd16-ablauf")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section ref={ref} className={`hd16${statisch ? " hd16-statisch" : ""}${kopfImRahmen ? " hd16-mit-kopf" : ""}`} data-kopf-durch={kopfImRahmen && !statisch ? "" : undefined}>
      <span id="hd16-ablauf" className="hd16-marke" aria-hidden="true" />
      <div className="hd16-buehne">
        <canvas ref={bild} className="hd16-bild" aria-hidden="true" />
        <div className="hd16-innen mu-wrap">
          {/* Auf der Website bringt der Rahmen den Kopf mit Menü und Sprachwahl mit (03.12.2026, Marko: „hier fehlt das
              Menü“); die eigene Leiste steht nur im Labor-Baukasten. */}
          {/* Die Box und die Karten holen ihr Matchunt-Zeichen aus dem Logo der Leiste (.hd16-logo svg). Fällt die Leiste
              weg, liegt es hier unsichtbar bereit – sonst fehlt das Logo in der Box (Fehler 03.12.2026). Mit display: none,
              nicht mit `hidden`: die Klasse .hd16-logo setzt selbst ein display und machte es wieder sichtbar. */}
          {kopfImRahmen && <span className="hd16-logo" style={{ display: "none" }} aria-hidden="true"><MatchuntLogo size={38} /></span>}
          {!kopfImRahmen && <header className="hd16-leiste">
            <Link className="hd16-logo" href="/" aria-label={tx("Matchunt, Startseite")}>
              <MatchuntLogo size={38} />
              Matchunt
            </Link>
            <nav className="hd16-nav">
              <a className="hd16-anmelden" href={HH_ANMELDEN_URL}>{tx("Anmelden")}</a>
              <a className="mu-knopf hd16-knopf-klein" href={BEWERBEN_URL}>
                {tx("Als Headhunter bewerben")}
              </a>
            </nav>
          </header>}

          <div className="hd16-kopf">
            {/* Dachzeile im h1, damit der Suchbegriff „Mandate für Headhunter“ in der Hauptüberschrift steht. */}
            <h1 className="mu-h1 hd16-h1">
              <span className="hd16-dach">{tx("Mandate für Headhunter")}</span>{" "}
              <span className="hd16-zeile"><Satz worte={worteAus(tx(EINSTIEG))} da={bereit || statisch} /></span>
            </h1>
            <p className="mu-text">{tx("Führende Unternehmen suchen bei Matchunt ihre Fach- und Führungskräfte. Du besetzt und bekommst 15 % vom Jahresgehalt.")}</p>
            <div className="hd16-wahl">
              <a className="mu-knopf" href={BEWERBEN_URL}>
                {tx("Als Headhunter bewerben")}
              </a>
              <a className="mu-link hd16-ablauf" href="#hd16-ablauf" onClick={zumAblauf}>
                {tx("So läuft eine Suche")}
              </a>
              {/* Gesichter: KI-Beispielfotos (matchunt/fotos.ts), vor dem Livegang echte Fotos mit Zustimmung.
                  Dahinter das Logo von KMB Partners (03.12.2026, Variante A; Logo von Danny Kostic-Bagci für die Website
                  geschickt, siehe neu/hd2-leiste). */}
              <div className="hd16-dabei">
                <span className="hd16-gesichter" aria-hidden="true">
                  {[0, 1, 2, 3].map((i) => {
                    const src = hhFoto(i);
                    return src ? <img key={i} src={src} alt="" width={36} height={36} /> : <i key={i} />;
                  })}
                </span>
                <i className="hd16-dabei-trenn" aria-hidden="true" />
                <img className="hd16-dabei-logo" src="/logos/headhunter/kmb-partners.svg" alt="" width={64} height={34} aria-hidden="true" />
                <span className="hd16-dabei-text">{tx("Schon dabei: KMB Partners und selbstständige Headhunter")}</span>
              </div>
            </div>
          </div>

          <div className="hd16-weiter" aria-hidden="true">
            <span>{tx("Scrollen")}</span>
            <i />
          </div>

          <div className="hd16-stationen">
            {STATIONEN.map((s, i) => (
              <div key={s.muster} className={`hd16-station${schritt === i ? " hd16-an" : ""}`}>
                <h2 className="mu-h2"><Satz worte={worteAus(tx(s.muster))} da={gezeigt[i] || statisch} /></h2>
                <p className="mu-text">{tx(s.satz)}</p>
              </div>
            ))}
          </div>

          <div ref={anker} className="hd16-platz">
            <div ref={eine} className="hd16-eine mu-karte">
              <Schluss an={ende || statisch} sofort={statisch} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
