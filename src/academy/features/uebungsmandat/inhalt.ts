// Form des Inhalts je Stück (academy_submissions.inhalt und academy_examples.inhalt haben dieselbe Form).
// Zahlen bleiben Text, damit halbe Eingaben („115.0“) beim Tippen nicht verloren gehen.

export interface Suchstrategie { muss: string[]; kann: string[]; gehalt: { von: string; bis: string; quelle: string }; gruende: string[]; rueckfragen: string[] }
export interface Firma { firma: string; grund: string; region: string }
export interface Marktkarte { firmen: Firma[] }
export interface Suchauftraege { suchstring: string; xray: string; ki: string }
export interface Kontakt { tag: string; kanal: string; text: string }
export interface Ansprache { kontakte: Kontakt[] }
export interface Gespraech { datum: string; art: string; punkte: Record<string, string> }
export interface Vorstellung { passung: string; luecken: string; motivation: string; konditionen: string; zustimmung: boolean }
export interface Kontaktpunkt { wann: string; was: string }
export interface Uebergabeplan { start: string; termine: Kontaktpunkt[] }

export type Inhalt = Partial<Suchstrategie & Marktkarte & Suchauftraege & Ansprache & Gespraech & Vorstellung & Uebergabeplan> & {
  /** gesetzt, wenn der Entwurf aus einem Beispiel (W19) übernommen wurde */
  _vorlage?: string;
};

const leer = (n: number) => Array.from({ length: n }, () => '');
const firmen = (n: number): Firma[] => Array.from({ length: n }, () => ({ firma: '', grund: '', region: '' }));

/** Startinhalt eines leeren Stücks */
export function leererInhalt(stueck: number): Inhalt {
  switch (stueck) {
    case 1: return { muss: leer(3), kann: leer(2), gehalt: { von: '', bis: '', quelle: '' }, gruende: leer(3), rueckfragen: leer(2) };
    case 2: return { firmen: firmen(10) };
    case 3: return { suchstring: '', xray: '', ki: '' };
    case 4: return { kontakte: [
      { tag: '1', kanal: 'Netzwerk-Nachricht', text: '' },
      { tag: '4', kanal: 'Anruf', text: '' },
      { tag: '9', kanal: 'Netzwerk-Nachricht', text: '' },
    ] };
    case 5: return { datum: '', art: '', punkte: {} };
    case 6: return { passung: '', luecken: '', motivation: '', konditionen: '', zustimmung: false };
    case 7: return { start: '', termine: Array.from({ length: 5 }, () => ({ wann: '', was: '' })) };
    default: return {};
  }
}

/** Gespeicherten Inhalt mit dem Startinhalt auffüllen (fehlende Felder, ältere Fassungen). */
export function vervollstaendigen(stueck: number, inhalt: Inhalt | null | undefined): Inhalt {
  const basis = leererInhalt(stueck);
  if (!inhalt) return basis;
  const out: Inhalt = { ...basis, ...inhalt };
  if (stueck === 1) out.gehalt = { ...basis.gehalt!, ...(inhalt.gehalt ?? {}) };
  if (stueck === 5) out.punkte = { ...(inhalt.punkte ?? {}) };
  return out;
}

export const text = (s: unknown) => (typeof s === 'string' ? s.trim() : '');
export const gefuellt = (s: unknown) => text(s).length > 0;

/** „115.000“, „115000 €“, „115 T€“ → 115000 */
export function betrag(s: string | undefined): number | null {
  if (!s) return null;
  const t = s.replace(/\s/g, '').toLowerCase();
  const m = t.match(/^(\d{1,3}(?:[.,]?\d{3})*|\d+)(?:[.,](\d+))?(t€|t|k)?€?$/);
  if (!m) return null;
  let n = Number(m[1].replace(/[.,]/g, ''));
  if (m[3]) n *= 1000;
  return Number.isFinite(n) ? n : null;
}

export const KANAELE = ['Netzwerk-Nachricht', 'Anruf', 'E-Mail nach Einwilligung'];
export const GESPRAECHSARTEN = ['Telefon', 'Video', 'Vor Ort'];
