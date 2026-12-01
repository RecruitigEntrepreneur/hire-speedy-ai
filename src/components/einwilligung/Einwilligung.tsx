import { useEffect, useId, useRef, useState } from 'react';
import {
  FASSUNG, ZWECKE, aktuelle, alles, beimOeffnen, deuten, nichts, seitenSprache, speichern, useEinwilligungRoh,
  type Aktion, type Auswahl, type Ort, type Zweck,
} from '@/lib/einwilligung';
import { EINWILLIGUNG_TEXTE, fuellen } from '@/lib/einwilligungTexte';
import { startePostHog, stoppePostHog } from '@/lib/posthog';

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
 */
export function Einwilligung({ ort, ersteFrage }: { ort: Ort; ersteFrage?: boolean }) {
  const roh = useEinwilligungRoh();
  const gespeichert = deuten(roh);
  const [zentrale, setZentrale] = useState<Auswahl | null>(null);
  const [details, setDetails] = useState<Zweck | null>(null);
  const [geladen, setGeladen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const titel = useId();
  const sprache = seitenSprache();
  const t = EINWILLIGUNG_TEXTE[sprache];

  // Erst im Browser entscheiden (kein Aufblitzen vor dem Lesen des Cookies).
  useEffect(() => { setGeladen(true); }, []);
  useEffect(() => beimOeffnen(() => { setDetails(null); setZentrale(aktuelle()?.zwecke ?? nichts()); }), []);

  // Dienste folgen der gespeicherten Wahl: zustimmen startet, widerrufen stoppt.
  useEffect(() => {
    if (!geladen) return;
    if (gespeichert?.zwecke.statistik || gespeichert?.zwecke.verbessern) void startePostHog(ort, gespeichert.zwecke);
    else stoppePostHog();
  }, [geladen, roh, ort]); // eslint-disable-line react-hooks/exhaustive-deps

  const ebene1 = Boolean(ersteFrage) && geladen && gespeichert === null && !zentrale;
  const sichtbar = ebene1 || Boolean(zentrale);

  useEffect(() => {
    if (!sichtbar) return;
    box.current?.querySelector<HTMLElement>('button, a')?.focus();
    const vorher = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = vorher; };
  }, [sichtbar, ebene1]);

  useEffect(() => {
    if (!zentrale) return;
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') setZentrale(null); };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [zentrale]);

  if (!sichtbar) return null;

  const fertig = (wahl: Auswahl, aktion: Aktion) => {
    speichern(wahl, ort, sprache, aktion);
    setZentrale(null);
  };

  const knopf = 'rounded-lg px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2';
  const voll = `${knopf} bg-neutral-900 text-white hover:bg-neutral-700`;
  const leer = `${knopf} border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100`;

  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-neutral-950/45" aria-hidden="true" onClick={ebene1 ? undefined : () => setZentrale(null)} />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titel}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-xl">
        {ebene1 ? (
          <>
            <h2 id={titel} className="text-lg font-semibold tracking-tight">{t.e1.titel}</h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">{t.e1.text}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={voll} onClick={() => fertig(nichts(), 'keine')}>{t.e1.ablehnen}</button>
              <button type="button" className={leer} onClick={() => { setDetails(null); setZentrale(nichts()); }}>{t.e1.einstellungen}</button>
              <button type="button" className={voll} onClick={() => fertig(alles(), 'alle')}>{t.e1.akzeptieren}</button>
            </div>
            <p className="mt-3 text-xs text-neutral-500">
              <a href="/impressum" className="underline-offset-2 hover:underline">{t.impressum}</a>
              {' · '}
              <a href="/datenschutz" className="underline-offset-2 hover:underline">{t.datenschutz}</a>
            </p>
          </>
        ) : (
          <Zentrale wahl={zentrale!} setWahl={setZentrale} details={details} setDetails={setDetails}
            titelId={titel} gespeichert={gespeichert} sprache={sprache}
            schliessen={() => setZentrale(null)} fertig={fertig} voll={voll} leer={leer} />
        )}
      </div>
    </div>
  );
}

function Zentrale({ wahl, setWahl, details, setDetails, titelId, gespeichert, sprache, schliessen, fertig, voll, leer }: {
  wahl: Auswahl;
  setWahl: (a: Auswahl) => void;
  details: Zweck | null;
  setDetails: (z: Zweck | null) => void;
  titelId: string;
  gespeichert: ReturnType<typeof deuten>;
  sprache: keyof typeof EINWILLIGUNG_TEXTE;
  schliessen: () => void;
  fertig: (wahl: Auswahl, aktion: Aktion) => void;
  voll: string;
  leer: string;
}) {
  const z = EINWILLIGUNG_TEXTE[sprache].zentrale;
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
        {ZWECKE.map((k) => {
          const zt = z.zwecke[k];
          const auf = details === k;
          return (
            <li key={k} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0"><span className="block text-sm font-medium">{zt.name}</span><span className="block text-xs text-neutral-500">{zt.text}</span></span>
                <span className="flex shrink-0 items-center gap-1">
                  <button type="button" role="switch" aria-checked={wahl[k]} aria-label={zt.name}
                    onClick={() => setWahl({ ...wahl, [k]: !wahl[k] })}
                    className={`relative h-6 w-10 rounded-full transition-colors ${wahl[k] ? 'bg-neutral-900' : 'bg-neutral-300'}`}>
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
                  <dt className="text-neutral-500">{z.empfaenger}</dt><dd>{z.empfaengerWert}</dd>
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
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={voll} onClick={() => fertig(nichts(), 'keine')}>{z.ablehnen}</button>
        <button type="button" className={leer} onClick={() => fertig(wahl, 'auswahl')}>{z.speichern}</button>
        <button type="button" className={voll} onClick={() => fertig(alles(), 'alle')}>{z.akzeptieren}</button>
      </div>
    </>
  );
}
