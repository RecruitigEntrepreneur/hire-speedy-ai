// W24 · „Nur hören“: Lesetext Satz für Satz mit der Stimme des Browsers (Web Speech).
// Satzweise, damit „Satz zurück / Satz vor“ geht und Chrome lange Texte nicht nach 15 Sekunden abbricht.
import { useCallback, useEffect, useRef, useState } from 'react';
import { plainText } from '../../components/RichText';

const PUNKT = ''; // Platzhalter für Punkte, an denen kein Satz endet
const ABKUERZUNGEN = ['z. B.', 'd. h.', 'u. a.', 'o. Ä.', 'bzw.', 'ca.', 'Nr.', 'Abs.', 'Art.', 'vgl.', 'etc.', 'evtl.', 'ggf.', 'inkl.', 'Mio.', 'Mrd.', 'Dr.', 'Std.', 'Min.'];

/** Lesetext → Absätze → Sätze (Überschriften und Listenpunkte sind eigene Sätze). */
export function zerlegen(body: string): string[][] {
  return plainText(body)
    .split(/\n\s*\n/)
    .map((absatz) => absatz.split('\n').flatMap((zeile) => {
      let z = zeile.trim();
      if (!z) return [];
      for (const a of ABKUERZUNGEN) z = z.split(a).join(a.split('.').join(PUNKT));
      z = z.replace(/(\d)\.(\s)/g, `$1${PUNKT}$2`); // „1. April“, „3. Monat“
      return z.split(/(?<=[.!?…:])\s+(?=[„"A-ZÄÖÜ0-9])/).map((s) => s.split(PUNKT).join('.').trim()).filter(Boolean);
    }))
    .filter((a) => a.length > 0);
}

export function useSatzweise(saetze: string[]) {
  const geht = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [index, setIndexState] = useState(0);
  const [spielt, setSpielt] = useState(false);
  const lauf = useRef(0);
  const aktuell = useRef(0); // immer der neueste Satz, auch bei schnellen Klicks hintereinander
  const setIndex = useCallback((i: number) => { aktuell.current = i; setIndexState(i); }, []);
  const sprechenRef = useRef<(i: number) => void>(() => undefined);

  const sprechen = useCallback((i: number) => {
    if (!geht) return;
    if (i < 0 || i >= saetze.length) { setSpielt(false); return; }
    const nr = ++lauf.current;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(saetze[i]);
    u.lang = 'de-DE';
    const stimme = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('de'));
    if (stimme) u.voice = stimme;
    u.onend = () => {
      if (lauf.current !== nr) return;
      if (i + 1 < saetze.length) sprechenRef.current(i + 1);
      else { setSpielt(false); setIndex(0); }
    };
    u.onerror = (e) => {
      if (lauf.current !== nr || e.error === 'interrupted' || e.error === 'canceled') return;
      setSpielt(false);
    };
    setIndex(i);
    setSpielt(true);
    window.speechSynthesis.speak(u);
  }, [geht, saetze, setIndex]);
  sprechenRef.current = sprechen;

  const anhalten = useCallback(() => {
    lauf.current++;
    if (geht) window.speechSynthesis.cancel();
    setSpielt(false);
  }, [geht]);

  useEffect(() => () => { lauf.current++; if (geht) window.speechSynthesis.cancel(); }, [geht]);
  // Neuer Text: von vorn
  useEffect(() => { anhalten(); setIndex(0); }, [saetze, anhalten, setIndex]);

  const gehe = (i: number) => {
    const ziel = Math.max(0, Math.min(saetze.length - 1, i));
    if (spielt) sprechen(ziel); else setIndex(ziel);
  };

  return {
    geht,
    index,
    spielt,
    umschalten: () => (spielt ? anhalten() : sprechen(aktuell.current)),
    zurueck: () => gehe(aktuell.current - 1),
    vor: () => gehe(aktuell.current + 1),
    gehe,
    anhalten,
  };
}
