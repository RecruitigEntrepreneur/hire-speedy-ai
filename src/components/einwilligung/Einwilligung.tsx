import { useEffect, useId, useRef, useState } from 'react';
import {
  FASSUNG, ZWECKE, aktuelle, alles, beimOeffnen, deuten, ladeWerkzeuge, marketingAktiv, nichts, seitenSprache, speichern,
  useEinwilligungRoh, type Aktion, type Auswahl, type Ort, type Werkzeuge, type Zweck,
} from '@/lib/einwilligung';
import { EINWILLIGUNG_TEXTE, fuellen, type ZweckText } from '@/lib/einwilligungTexte';
import { ZUSATZ_TEXTE } from '@/lib/einwilligungZusatz';
import { startePostHog, stoppePostHog } from '@/lib/posthog';
import { zusatzLaeuft, zusatzStarten } from '@/lib/zusatzWerkzeuge';
import { MatchuntLogo } from '@/components/ui/MatchuntLogo';


/**
 * Einwilligung in zwei Ebenen (Design aus dem Website-Labor, 24.11.2026):
 * Ebene 1 – die erste Frage, nur auf der Website und nur beim ersten Besuch: „Alle ablehnen“ · „Einstellungen“ ·
 * „Alle akzeptieren“, Ablehnen und Akzeptieren gleich gestaltet.
 * Ebene 2 – die Einstellungen: Notwendig (immer an) + Statistik + Seite verbessern, mit Details. Öffnet über
 * „Einstellungen“ und jederzeit über „Cookie-Einstellungen“ im Fuß (Widerruf so leicht wie die Zustimmung).
 * In der Aufnahme (Variante C, 01.12.) gibt es nur Ebene 2 über den Fuß-Link.
 *
 * Eigene, feste Farben (weiß, dunkle Schrift): Website und Aufnahme haben verschiedene Designs, das Fenster soll
 * auf beiden gleich aussehen.
 *
 * Variante A „Markenkopf“ (03.12.2026, Marko): oben das Matchunt-Logo, neutral in Schwarz auf Weiß (das blaue Band
 * davor war Marko zu viel: „ohne die blaue Farbe im Hintergrund, dass es neutral bleibt“); Ablehnen und Zustimmen
 * als zwei gleich große, gleich blaue Knöpfe („Nein, danke“ · „Ja, gern helfen“, rechtlich gleichwertig), die
 * Einstellungen als Link darunter. Nach „Ja“ bedankt sich das Fenster kurz und schließt dann.
 * 16.12.2026 (Marko: „ja gerne blau und nein danke weiss“): in der ersten Frage ist „Nein, danke“ jetzt weiß mit
 * blauem Rahmen, „Ja, gern helfen“ bleibt blau. Hinweis vorher gegeben: Behörden (DSK, EDPB) werten ungleich
 * gestaltete Knöpfe als Lenkung zur Zustimmung. In den Einstellungen bleiben Ablehnen und Akzeptieren gleich.
 */
export function Einwilligung({ ort, ersteFrage }: { ort: Ort; ersteFrage?: boolean }) {
  const roh = useEinwilligungRoh();
  const gespeichert = deuten(roh);
  const [zentrale, setZentrale] = useState<Auswahl | null>(null);
  const [details, setDetails] = useState<Zweck | null>(null);
  const [geladen, setGeladen] = useState(false);
  // Kurzer Dank nach „Ja, gern helfen“: das Fenster bleibt noch einen Augenblick offen und schließt dann von selbst.
  const [dank, setDank] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const titel = useId();
  const sprache = seitenSprache();
  const t = EINWILLIGUNG_TEXTE[sprache];
  const zt = ZUSATZ_TEXTE[sprache];
  // Eingeschaltete Werkzeuge (Steuern); bestimmen, ob „Marketing“ überhaupt gefragt wird (Fassung 2, 01.12.2026).
  const [werkzeuge, setWerkzeuge] = useState<Werkzeuge | null>(null);
  useEffect(() => { void ladeWerkzeuge().then(setWerkzeuge); }, []);
  const mitMarketing = werkzeuge ? marketingAktiv(werkzeuge) : false;
  const zusatzNamen = werkzeuge ? [
    werkzeuge.ga4?.kennung && zt.dienste.ga4, werkzeuge.clarity?.kennung && zt.dienste.clarity, werkzeuge.linkedin?.kennung && zt.dienste.linkedin,
    werkzeuge.werbung?.google_ads && zt.dienste.googleAds, werkzeuge.werbung?.meta_pixel && zt.dienste.meta,
  ].filter((x): x is string => Boolean(x)) : [];

  // Erst im Browser entscheiden (kein Aufblitzen vor dem Lesen des Cookies).
  useEffect(() => { setGeladen(true); }, []);
  useEffect(() => beimOeffnen(() => { setDetails(null); setZentrale(aktuelle()?.zwecke ?? nichts()); }), []);

  // Dienste folgen der gespeicherten Wahl: zustimmen startet, widerrufen stoppt.
  useEffect(() => {
    if (!geladen || werkzeuge === null) return;
    if (gespeichert?.zwecke.statistik || gespeichert?.zwecke.verbessern) void startePostHog(ort, gespeichert.zwecke, { umfragen: Boolean(werkzeuge.umfragen), texteSichtbar: Boolean(werkzeuge.texte_sichtbar), konsole: Boolean(werkzeuge.konsole), faden: Boolean(werkzeuge.faden) });
    else stoppePostHog();
    // Fremde Werkzeuge nur auf der Website; nach einem Widerruf neu laden, damit nichts weiterläuft.
    if (ort === 'website') {
      const z = gespeichert?.zwecke ?? nichts();
      const laeuftSchon = zusatzLaeuft();
      const laeuftJetzt = zusatzStarten(z, werkzeuge);
      if (laeuftSchon && !z.statistik && !z.verbessern && !z.marketing) window.location.reload();
      void laeuftJetzt;
    }
  }, [geladen, roh, ort, werkzeuge]); // eslint-disable-line react-hooks/exhaustive-deps

  const ebene1 = Boolean(ersteFrage) && geladen && gespeichert === null && !zentrale;
  // Einmalige Nachfrage: Wahl aus Fassung 1, inzwischen gibt es ein Marketing-Werkzeug.
  const nachfrage = Boolean(ersteFrage) && geladen && !zentrale && mitMarketing && gespeichert !== null && gespeichert.fassung === 1;
  const sichtbar = ebene1 || nachfrage || Boolean(zentrale) || dank;

  useEffect(() => {
    if (!sichtbar) return;
    // Fokus aufs Fenster selbst, nicht auf einen Knopf (03.12.2026): sonst trug „Nein, danke“ den Fokusring wie eine
    // Hervorhebung, und ein vorfokussiertes „Ja“ wäre eine Vorauswahl (Enter = Zustimmung). Vorleseprogramme sagen so
    // die Überschrift an; mit Tab geht es zu den Knöpfen.
    box.current?.focus({ preventScroll: true });
    const vorher = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = vorher; };
  }, [sichtbar, ebene1, nachfrage]);

  useEffect(() => {
    if (!zentrale) return;
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') setZentrale(null); };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [zentrale]);

  useEffect(() => {
    if (!dank) return;
    const uhr = window.setTimeout(() => setDank(false), 1600);
    return () => window.clearTimeout(uhr);
  }, [dank]);

  if (!sichtbar) return null;

  const fertig = (wahl: Auswahl, aktion: Aktion) => {
    speichern(wahl, ort, sprache, aktion);
    setZentrale(null);
  };

  // Erste Frage: „Nein, danke“ hell, „Ja, gern helfen“ voll (16.12.2026). Einstellungen: Ablehnen und Zustimmen voll,
  // „Auswahl speichern“ hell.
  const knopf = 'min-h-11 rounded-full px-5 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:ring-offset-2';
  const voll = `${knopf} bg-[#0071e3] text-white hover:bg-[#0062c4]`;
  const leer = `${knopf} border border-[#0071e3]/40 bg-white text-[#0071e3] hover:bg-[#0071e3]/5`;

  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center p-3 pb-[max(1.75rem,calc(env(safe-area-inset-bottom)+1rem))] sm:items-center sm:p-6">
      {/* Handy: unten in Daumenhöhe, aber mit Abstand zum Rand und zum Home-Balken (03.12.2026); ab sm in der Mitte */}
      <div className="absolute inset-0 bg-neutral-950/45" aria-hidden="true" onClick={ebene1 || nachfrage ? undefined : () => setZentrale(null)} />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titel} tabIndex={-1}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-xl outline-none">
        {/* Markenkopf: das Logo neutral über dem Inhalt */}
        <div className="flex items-center gap-2 px-5 pt-5 text-[15px] font-semibold tracking-tight text-neutral-900">
          <MatchuntLogo size={28} />
          <span>Matchunt</span>
        </div>
        <div className="px-5 pb-5 pt-3">
        {dank ? (
          <div className="flex items-center gap-3 py-2" role="status">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#0071e3]/10 text-[#0071e3]" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="16" height="16"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            <p className="text-base font-medium">{t.e1.danke}</p>
          </div>
        ) : nachfrage && gespeichert ? (
          <>
            <h2 id={titel} className="text-lg font-semibold tracking-tight">{zt.nachfrage.titel}</h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">{zt.nachfrage.text}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={voll} onClick={() => fertig({ ...gespeichert.zwecke, marketing: false }, 'auswahl')}>{zt.nachfrage.nein}</button>
              <button type="button" className={leer} onClick={() => { setDetails(null); setZentrale(gespeichert.zwecke); }}>{zt.nachfrage.einstellungen}</button>
              <button type="button" className={voll} onClick={() => fertig({ ...gespeichert.zwecke, marketing: true }, 'auswahl')}>{zt.nachfrage.ja}</button>
            </div>
          </>
        ) : ebene1 ? (
          <>
            <h2 id={titel} className="text-lg font-semibold tracking-tight">{t.e1.titel}</h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              {t.e1.text}
              {zusatzNamen.length > 0 && <> {zt.ausserdem} {zusatzNamen.join(', ')}.</>}
            </p>
            {/* Zwei gleich große Knöpfe: Nein links (weiß), Ja rechts (blau, wo der Blick beim Lesen endet) */}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" className={leer} onClick={() => fertig(nichts(), 'keine')}>{t.e1.ablehnen}</button>
              <button type="button" className={voll} onClick={() => { fertig(alles(werkzeuge ?? {}), 'alle'); setDank(true); }}>{t.e1.akzeptieren}</button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
              <button type="button" onClick={() => { setDetails(null); setZentrale(nichts()); }}
                className="rounded-md px-1 py-1 text-sm font-medium text-[#0071e3] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]">
                {t.e1.einstellungen} →
              </button>
              <span>
                <a href="/impressum" className="underline-offset-2 hover:underline">{t.impressum}</a>
                {' · '}
                <a href="/datenschutz" className="underline-offset-2 hover:underline">{t.datenschutz}</a>
              </span>
            </div>
          </>
        ) : (
          <Zentrale wahl={zentrale!} setWahl={setZentrale} details={details} setDetails={setDetails}
            titelId={titel} gespeichert={gespeichert} sprache={sprache} werkzeuge={werkzeuge ?? {}}
            schliessen={() => setZentrale(null)} fertig={fertig} voll={voll} leer={leer} />
        )}
        </div>
      </div>
    </div>
  );
}

function Zentrale({ wahl, setWahl, details, setDetails, titelId, gespeichert, sprache, werkzeuge, schliessen, fertig, voll, leer }: {
  wahl: Auswahl;
  setWahl: (a: Auswahl) => void;
  details: Zweck | null;
  setDetails: (z: Zweck | null) => void;
  titelId: string;
  gespeichert: ReturnType<typeof deuten>;
  sprache: keyof typeof EINWILLIGUNG_TEXTE;
  werkzeuge: Werkzeuge;
  schliessen: () => void;
  fertig: (wahl: Auswahl, aktion: Aktion) => void;
  voll: string;
  leer: string;
}) {
  const z = EINWILLIGUNG_TEXTE[sprache].zentrale;
  const zu = ZUSATZ_TEXTE[sprache];
  // Zwecke und Dienste so, wie sie gerade eingeschaltet sind (Steuern).
  const zwecke = ZWECKE.filter((k) => k !== 'marketing' || marketingAktiv(werkzeuge));
  const zweckText = (k: Zweck): ZweckText => {
    const dienste = (basis: string, extra: (string | false | null | undefined)[]) => [basis, ...extra].filter(Boolean).join(' · ');
    if (k === 'marketing') {
      return { ...zu.marketing, dienst: dienste('', [werkzeuge.linkedin?.kennung && zu.dienste.linkedin, werkzeuge.werbung?.google_ads && zu.dienste.googleAds, werkzeuge.werbung?.meta_pixel && zu.dienste.meta]).replace(/^ · /, '') };
    }
    const basis = z.zwecke[k];
    if (k === 'statistik') return { ...basis, dienst: dienste(basis.dienst, [werkzeuge.ga4?.kennung && zu.dienste.ga4]) };
    return { ...basis, dienst: dienste(basis.dienst, [werkzeuge.clarity?.kennung && zu.dienste.clarity, (werkzeuge.umfragen || werkzeuge.chat) && zu.dienste.umfragen]) };
  };
  const zeit = gespeichert
    ? new Intl.DateTimeFormat(sprache === 'nb' ? 'nb-NO' : sprache, { dateStyle: 'medium' }).format(new Date(gespeichert.zeit))
    : '';
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 id={titelId} className="text-lg font-semibold tracking-tight">{z.titel}</h2>
        <button type="button" aria-label={z.schliessen} onClick={schliessen}
          className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
          <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </div>
      <p className="mt-1 text-sm text-neutral-600">{z.intro}</p>
      <ul className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200">
        <li className="flex items-center justify-between gap-3 py-3">
          <span><span className="block text-sm font-medium">{z.notwendig}</span><span className="block text-xs text-neutral-500">{z.notwendigText}</span></span>
          <span className="text-xs text-neutral-500">{z.immerAn}</span>
        </li>
        {zwecke.map((k) => {
          const zt = zweckText(k);
          const auf = details === k;
          return (
            <li key={k} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0"><span className="block text-sm font-medium">{zt.name}</span><span className="block text-xs text-neutral-500">{zt.text}</span></span>
                <span className="flex shrink-0 items-center gap-1">
                  <button type="button" role="switch" aria-checked={wahl[k]} aria-label={zt.name}
                    onClick={() => setWahl({ ...wahl, [k]: !wahl[k] })}
                    className={`relative h-6 w-10 rounded-full transition-colors ${wahl[k] ? 'bg-[#0071e3]' : 'bg-neutral-300'}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${wahl[k] ? 'left-[18px]' : 'left-0.5'}`} />
                  </button>
                  <button type="button" aria-expanded={auf} aria-label={`${z.details}: ${zt.name}`} onClick={() => setDetails(auf ? null : k)}
                    className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100">
                    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" style={{ transform: auf ? 'rotate(180deg)' : undefined }}><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                </span>
              </div>
              {auf && (
                <dl className="mt-2 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-lg bg-neutral-100 p-3 text-xs">
                  <dt className="text-neutral-500">{z.dienst}</dt><dd>{zt.dienst}</dd>
                  <dt className="text-neutral-500">{z.zweck}</dt><dd>{zt.zweck}</dd>
                  <dt className="text-neutral-500">{z.dauer}</dt><dd>{zt.dauer}</dd>
                  <dt className="text-neutral-500">{z.empfaenger}</dt><dd>{k === 'marketing' || zt.dienst !== z.zwecke[k as 'statistik' | 'verbessern']?.dienst ? zt.dienst : z.empfaengerWert}</dd>
                </dl>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-neutral-500">
        {gespeichert ? fuellen(z.idZeile, { id: gespeichert.id, zeit, f: FASSUNG }) : z.nochKeine}
        {' · '}<a href="/datenschutz" className="underline underline-offset-2">{z.mehr}</a>
      </p>
      {/* Wie in der ersten Ebene: Ablehnen und Akzeptieren gleich stark nebeneinander, „Auswahl speichern“ darunter */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className={voll} onClick={() => fertig(nichts(), 'keine')}>{z.ablehnen}</button>
        <button type="button" className={voll} onClick={() => fertig(alles(werkzeuge), 'alle')}>{z.akzeptieren}</button>
        <button type="button" className={`${leer} col-span-2`} onClick={() => fertig(wahl, 'auswahl')}>{z.speichern}</button>
      </div>
    </>
  );
}
