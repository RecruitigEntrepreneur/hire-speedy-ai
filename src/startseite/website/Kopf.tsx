// Kopfzeile der Website (Kopf A, 27.11.2026): Logo, Navigation, „Anmelden“, Sprache, Knopf.
// 13.12.2026 (Marko, Variante A): bei den Kunden-Seiten fallen „Ablauf“ und „Honorar“ weg, dazu kommt „Akademie“.
// „Anmelden“ ist ein einziger Link ohne Auswahl – auf allen Seiten zur gemeinsamen Anmeldung (/anmelden), die
// selbst erkennt, ob es ein Kunden- oder Headhunter-Konto ist (13.12.2026).
// 13.12.2026 (Marko: „wieso haben wir oben zwei Leisten – wir wollen die transparente, ohne Ablauf und Verdienst“):
// Headhunter-Seiten zeigen nur noch Akademie und Für Unternehmen. Beginnt die Seite mit einem Einstieg, der das kann
// (data-kopf-durch, z. B. HD16), liegt die Leiste durchsichtig darüber und bekommt ihren Grund erst, wenn darunter
// etwas anderes als der Einstieg liegt. Der Einstieg lässt dann seine eigene Leiste weg (KopfImRahmen).
// 15.12.2026 (Marko: „bei Deutsch auf Deutsch und der Rest auch angepasst“): auf den Akademie-Seiten steht neben dem Logo
// „Akademie“ in der Sprache der Seite (Akademie, Academy, Akademi) – dasselbe Wort wie der Menüpunkt.
// Unter 1100 px statt der Einträge ein Menü (☰), das alles enthält – auch den Knopf. Der Rahmen hält die
// Leiste beim Scrollen oben fest. `art`: Kunden-Seiten oder Headhunter-Seite (andere Einträge und anderer Knopf).
import { useEffect, useRef, useState, type RefObject } from "react";
import { MatchuntLogo } from "@/startseite/seite/Logo";
import { BEWERBEN_URL, START_URL } from "@/startseite/nachbau/basis";
import { texte } from "./texte";
import { useSeitenSprache } from "./kontext";
import { SprachMenue } from "./SprachMenue";
import { AKADEMIE_ANMELDEN, SEITEN } from "./adressen";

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

/** true, solange ein Einstieg mit data-kopf-durch unter der Leiste liegt – dann ohne Grund und ohne Linie. */
function useDurchsichtig(ref: RefObject<HTMLElement | null>) {
  const [durch, setDurch] = useState(false);
  useEffect(() => {
    const pruefe = () => {
      const einstieg = document.querySelector("[data-kopf-durch]");
      const kopf = ref.current?.getBoundingClientRect();
      if (!einstieg || !kopf) return setDurch(false);
      const r = einstieg.getBoundingClientRect();
      setDurch(r.top <= kopf.bottom && r.bottom > kopf.bottom + 1);
    };
    pruefe();
    // Die Sektionen laden nach dem Kopf; wächst die Seite, wird neu geprüft.
    const beob = new ResizeObserver(pruefe);
    beob.observe(document.body);
    addEventListener("scroll", pruefe, { passive: true });
    addEventListener("resize", pruefe);
    return () => { beob.disconnect(); removeEventListener("scroll", pruefe); removeEventListener("resize", pruefe); };
  }, [ref]);
  return durch;
}

export function Kopf({ art = "kunde", aktiv }: { art?: "kunde" | "headhunter"; aktiv?: "headhunter" | "akademie" }) {
  const code = useSeitenSprache() ?? "de";
  const t = texte(code).kopf;
  const hh = art === "headhunter";
  const nav: [string, string][] = hh
    // „Ablauf“ und „Verdienst“ fallen weg (13.12.2026), „Akademie“ hat eine eigene Seite (09.12.2026).
    ? [[t.akademie, SEITEN.akademie], [t.unternehmen, SEITEN.start]]
    // Kunden-Seiten: „Akademie“ wieder raus (13.12.2026, Marko: „hier raus“) – die Akademie ist für Headhunter.
    : [[t.headhunter, SEITEN.headhunter]];
  // Gemeinsame Anmeldung für alle (/anmelden); auf den Akademie-Seiten die Anmeldung der Akademie (13.12.2026).
  const anmelden = aktiv === "akademie" ? AKADEMIE_ANMELDEN : SEITEN.anmeldenUnternehmen;
  const knopf: [string, string] = hh ? [t.bewerben, BEWERBEN_URL] : [t.knopf, START_URL];
  const [menueAuf, setMenueAuf, menueRef] = useAuf<HTMLElement>();
  const durch = useDurchsichtig(menueRef) && !menueAuf;

  return (
    <header className={`mw-kopf${durch ? " mw-kopf-durch" : ""}`} ref={menueRef}>
      <div className="mu-wrap mw-kopf-innen">
        <a className="mw-kopf-logo" href={SEITEN.start} aria-label={t.startseite}><MatchuntLogo size={30} />Matchunt{aktiv === "akademie" && <span className="mw-kopf-zusatz">{t.akademie}</span>}</a>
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
