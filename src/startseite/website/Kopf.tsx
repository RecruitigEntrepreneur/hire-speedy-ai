// Kopfzeile der Website (Kopf A, 27.11.2026): Logo, Navigation, „Anmelden“, Sprache, Knopf.
// 13.12.2026 (Marko, Variante A): bei den Kunden-Seiten fallen „Ablauf“ und „Honorar“ weg, dazu kommt „Akademie“.
// „Anmelden“ ist ein einziger Link ohne Auswahl: auf Kunden-Seiten zur Anmeldung für Unternehmen, auf den
// Headhunter-Seiten zur Anmeldung für Headhunter (die Anmeldeseiten verweisen jeweils auf die andere).
// Unter 1100 px statt der Einträge ein Menü (☰), das alles enthält – auch den Knopf. Der Rahmen hält die
// Leiste beim Scrollen oben fest. `art`: Kunden-Seiten oder Headhunter-Seite (andere Einträge und anderer Knopf).
import { useEffect, useRef, useState, type RefObject } from "react";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { BEWERBEN_URL, START_URL } from "@/startseite/nachbau/basis";
import { texte } from "./texte";
import { useSeitenSprache } from "./kontext";
import { SprachMenue } from "./SprachMenue";
import { SEITEN } from "./adressen";

/** Schließt bei Klick daneben und bei Escape. */
function useAuf<T extends HTMLElement>(): [boolean, (v: boolean) => void, RefObject<T | null>] {
  const [auf, setAuf] = useState(false);
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!auf) return;
    const draussen = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAuf(false); };
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape") setAuf(false); };
    document.addEventListener("mousedown", draussen);
    document.addEventListener("keydown", taste);
    return () => { document.removeEventListener("mousedown", draussen); document.removeEventListener("keydown", taste); };
  }, [auf]);
  return [auf, setAuf, ref];
}

export function Kopf({ art = "kunde", aktiv }: { art?: "kunde" | "headhunter"; aktiv?: "headhunter" | "akademie" }) {
  const code = useSeitenSprache() ?? "de";
  const t = texte(code).kopf;
  const hh = art === "headhunter";
  const nav: [string, string][] = hh
    // „Akademie“ hat eine eigene Seite (09.12.2026). Dort führen „Ablauf“ und „Verdienst“ zurück auf die Headhunter-Seite.
    ? [[t.ablauf, aktiv === "akademie" ? `${SEITEN.headhunter}#ablauf` : "#ablauf"], [t.verdienst, aktiv === "akademie" ? `${SEITEN.headhunter}#verdienst` : "#verdienst"], [t.akademie, SEITEN.akademie], [t.unternehmen, SEITEN.start]]
    : [[t.headhunter, SEITEN.headhunter], [t.akademie, SEITEN.akademie]];
  const anmelden = hh ? SEITEN.anmeldenHeadhunter : SEITEN.anmeldenUnternehmen;
  const knopf: [string, string] = hh ? [t.bewerben, BEWERBEN_URL] : [t.knopf, START_URL];
  const [menueAuf, setMenueAuf, menueRef] = useAuf<HTMLElement>();

  return (
    <header className="mw-kopf" ref={menueRef}>
      <div className="mu-wrap mw-kopf-innen">
        <a className="mw-kopf-logo" href={SEITEN.start} aria-label={t.startseite}><MatchuntLogo size={30} />Matchunt</a>
        <nav className="mw-kopf-nav" aria-label={t.navigation}>
          {nav.map(([n, h]) => (
            <a key={h} href={h} aria-current={(!hh && aktiv === "headhunter" && h === SEITEN.headhunter) || (aktiv === "akademie" && h === SEITEN.akademie) ? "page" : undefined}>{n}</a>
          ))}
          <a href={anmelden}>{t.anmelden}</a>
        </nav>
        <SprachMenue art="kopf" />
        <a className="mu-knopf mw-kopf-knopf" href={knopf[1]}>{knopf[0]}</a>
        <button type="button" className="mw-kopf-menue" aria-expanded={menueAuf} aria-label={menueAuf ? t.menueZu : t.menueAuf} onClick={() => setMenueAuf(!menueAuf)}>
          <span /><span />
        </button>
      </div>
      {menueAuf && (
        <div className="mw-kopf-blatt">
          <nav className="mu-wrap" aria-label={t.navigation}>
            {nav.map(([n, h]) => <a key={h} href={h} onClick={() => setMenueAuf(false)}>{n}</a>)}
            <a href={anmelden} onClick={() => setMenueAuf(false)}>{t.anmelden}</a>
            <a className="mu-knopf" href={knopf[1]}>{knopf[0]}</a>
          </nav>
        </div>
      )}
    </header>
  );
}
