// Ablauf und Hinweise des Rollenspiels nach festen Regeln (keine KI, keine Note).
// Aus den gewählten Sätzen wird das Gespräch Satz für Satz nachgespielt; jede Antwort zählt Sprechzeit.
import { PUNKTE, PunktKey, Guete, Training } from './baum';

export interface Schritt { zug: string; wahl: number }
export interface Zeile { wer: 'brandt' | 'du'; text: string; t: number; schritt?: number; guete?: Guete }
export interface Lauf {
  zeilen: Zeile[];
  /** offener Zug; null, wenn das Gespräch zu Ende ist */
  zug: string | null;
  ende: null | 'fertig' | 'aufgelegt';
  dauer: number;
  schritte: (Schritt & { t: number })[];
}
export type PunktStatus = 'erfuellt' | 'nicht' | 'kam_nicht_vor';
export interface Beleg { zitat: string; t: number; schritt: number }
export interface PunktErgebnis {
  status: PunktStatus;
  grund: string;
  beleg?: Beleg;
  /** bei „nicht erfüllt“: der gute Satz an derselben Stelle */
  besser?: string;
  /** bei „nicht erfüllt“: später doch noch erfüllt */
  spaeter?: Beleg;
}

/** Sprechzeit eines Satzes in Sekunden (etwa 2,5 Wörter pro Sekunde) */
export const sekunden = (text: string) => Math.max(2, Math.round(text.split(/\s+/).filter(Boolean).length / 2.5));
export const zeit = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export const einsetzen = (text: string, name: string) => text.split('{name}').join(name);

export function abspielen(tr: Training, schritte: Schritt[], name: string): Lauf {
  const zeilen: Zeile[] = [{ wer: 'brandt', text: tr.start, t: 0 }];
  let t = sekunden(tr.start);
  let zug: string | null = tr.erster;
  let ende: Lauf['ende'] = null;
  const mitZeit: Lauf['schritte'] = [];
  for (let i = 0; i < schritte.length; i++) {
    const s = schritte[i];
    const w = zug && s.zug === zug ? tr.zuege[zug]?.[s.wahl] : undefined;
    if (!w) break;
    const text = einsetzen(w.text, name);
    zeilen.push({ wer: 'du', text, t, schritt: i, guete: w.guete });
    mitZeit.push({ ...s, t });
    t += sekunden(text);
    zeilen.push({ wer: 'brandt', text: w.antwort, t });
    t += sekunden(w.antwort);
    zug = w.weiter;
    if (!zug) { ende = w.aufgelegt ? 'aufgelegt' : 'fertig'; break; }
  }
  return { zeilen, zug, ende, dauer: t, schritte: mitZeit };
}

function besserAn(tr: Training, zug: string, punkt: PunktKey, name: string) {
  const wahl = tr.zuege[zug] ?? [];
  const w = wahl.find((x) => x.guete === 'gut' && x.wirkung?.[punkt]?.ok) ?? wahl.find((x) => x.guete === 'gut');
  return w ? einsetzen(w.text, name) : undefined;
}

/** Je Pflichtpunkt: erfüllt · nicht erfüllt · kam nicht vor, mit dem auslösenden Satz und der Zeitmarke. */
export function auswerten(tr: Training, schritte: Schritt[], name: string): Record<PunktKey, PunktErgebnis> {
  const lauf = abspielen(tr, schritte, name);
  const out = {} as Record<PunktKey, PunktErgebnis>;
  for (const p of PUNKTE) {
    let nein: (Beleg & { grund: string; zug: string }) | null = null;
    let ja: (Beleg & { grund: string }) | null = null;
    let spaeter: Beleg | null = null;
    for (let i = 0; i < lauf.schritte.length; i++) {
      const s = lauf.schritte[i];
      const wk = tr.zuege[s.zug][s.wahl].wirkung?.[p.key];
      if (!wk) continue;
      const beleg = { zitat: einsetzen(tr.zuege[s.zug][s.wahl].text, name), t: s.t, schritt: i };
      if (!wk.ok) { if (!nein) nein = { ...beleg, grund: wk.grund, zug: s.zug }; }
      else if (nein) { if (!spaeter) spaeter = beleg; }
      else if (!ja) ja = { ...beleg, grund: wk.grund };
    }
    // Name und Zweck zählen nur, wenn sie in den ersten 20 Sekunden fallen
    if (p.key === 'name_zweck' && ja && !nein) {
      const fertig = ja.t + sekunden(ja.zitat);
      if (fertig > 20) {
        const zug = lauf.schritte[ja.schritt].zug;
        nein = { ...ja, zug, grund: `Name und Zweck waren erst bei ${zeit(fertig)} gesagt.` };
        ja = null;
      }
    }
    if (nein) {
      out[p.key] = {
        status: 'nicht', grund: nein.grund, beleg: { zitat: nein.zitat, t: nein.t, schritt: nein.schritt },
        besser: besserAn(tr, nein.zug, p.key, name), spaeter: spaeter ?? undefined,
      };
    } else if (ja) out[p.key] = { status: 'erfuellt', grund: ja.grund, beleg: { zitat: ja.zitat, t: ja.t, schritt: ja.schritt } };
    else out[p.key] = { status: 'kam_nicht_vor', grund: p.kamNichtVor };
  }
  return out;
}
