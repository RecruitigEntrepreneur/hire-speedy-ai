import { useId } from 'react';
import { Plus, X } from 'lucide-react';
import { FALL, PFLICHTPUNKTE_GESPRAECH } from './fall';
import { GESPRAECHSARTEN, Inhalt, KANAELE, gefuellt } from './inhalt';
import { sperrTreffer } from './pruefen';

// Eingabefelder der sieben Stücke. „aus“ = nur lesen (eingereicht).

type Setze = (f: (alt: Inhalt) => Inhalt) => void;
export interface EditorProps { inhalt: Inhalt; setze: Setze; aus: boolean }

function Feld({ label, hilfe, wert, aendern, aus, zeilen = 2, mono, platzhalter, zaehler }: {
  label: string; hilfe?: string; wert: string; aendern: (v: string) => void; aus: boolean;
  zeilen?: number; mono?: boolean; platzhalter?: string; zaehler?: string;
}) {
  const id = useId();
  return (
    <div className="uebungsmandat-feld">
      <label htmlFor={id} className="uebungsmandat-label">
        <span>{label}</span>
        {zaehler && <span className="ak-klein ak-zahl">{zaehler}</span>}
      </label>
      {hilfe && <p className="ak-klein uebungsmandat-hilfe" id={`${id}-h`}>{hilfe}</p>}
      {zeilen === 1 ? (
        <input id={id} className={`ak-feld${mono ? ' uebungsmandat-mono' : ''}`} value={wert} readOnly={aus} placeholder={platzhalter}
          aria-describedby={hilfe ? `${id}-h` : undefined} onChange={(e) => aendern(e.target.value)} />
      ) : (
        <textarea id={id} className={`ak-feld${mono ? ' uebungsmandat-mono' : ''}`} rows={zeilen} value={wert} readOnly={aus} placeholder={platzhalter}
          aria-describedby={hilfe ? `${id}-h` : undefined} onChange={(e) => aendern(e.target.value)} />
      )}
    </div>
  );
}

/** Liste einzelner Zeilen (Kriterien, Rückfragen) mit Hinzufügen und Entfernen */
function Liste({ titel, hilfe, werte, aendern, aus, neu, platzhalter, zaehler, min = 1 }: {
  titel: string; hilfe?: string; werte: string[]; aendern: (f: (alt: string[]) => string[]) => void; aus: boolean;
  neu: string; platzhalter?: string; zaehler?: string; min?: number;
}) {
  const id = useId();
  return (
    <fieldset className="uebungsmandat-feld">
      <legend className="uebungsmandat-label"><span>{titel}</span>{zaehler && <span className="ak-klein ak-zahl">{zaehler}</span>}</legend>
      {hilfe && <p className="ak-klein uebungsmandat-hilfe">{hilfe}</p>}
      <ol className="uebungsmandat-liste">
        {werte.map((w, n) => (
          <li key={n} className="uebungsmandat-listenzeile">
            <span className="ak-klein ak-zahl" aria-hidden="true">{n + 1}</span>
            <input className="ak-feld" value={w} readOnly={aus} placeholder={n === 0 ? platzhalter : undefined}
              aria-label={`${titel}, Zeile ${n + 1}`} id={`${id}-${n}`}
              onChange={(e) => { const v = e.target.value; aendern((alt) => alt.map((x, i) => (i === n ? v : x))); }} />
            {!aus && werte.length > min && (
              <button type="button" className="uebungsmandat-weg" aria-label={`Zeile ${n + 1} entfernen`} onClick={() => aendern((alt) => alt.filter((_, i) => i !== n))}>
                <X className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ol>
      {!aus && <button type="button" className="ak-link uebungsmandat-neu" onClick={() => aendern((alt) => [...alt, ''])}><Plus className="h-4 w-4" /> {neu}</button>}
    </fieldset>
  );
}

function Suchstrategie({ inhalt, setze, aus }: EditorProps) {
  const muss = inhalt.muss ?? [];
  const gehalt = inhalt.gehalt ?? { von: '', bis: '', quelle: '' };
  const gruende = inhalt.gruende ?? ['', '', ''];
  const zahl = muss.filter(gefuellt).length;
  return (
    <div className="grid gap-7">
      <Liste titel="Muss-Kriterien" hilfe="Höchstens fünf. Jedes lässt sich im Gespräch mit einem Beispiel prüfen." werte={muss} aus={aus}
        zaehler={`${zahl} von höchstens 5`} neu="Muss-Kriterium hinzufügen" platzhalter="Zum Beispiel: Führung eines Vertriebsteams mit mindestens fünf Personen"
        aendern={(f) => setze((a) => ({ ...a, muss: f(a.muss ?? []) }))} />
      <Liste titel="Kann-Kriterien" werte={inhalt.kann ?? []} aus={aus} neu="Kann-Kriterium hinzufügen"
        aendern={(f) => setze((a) => ({ ...a, kann: f(a.kann ?? []) }))} />
      <fieldset className="uebungsmandat-feld">
        <legend className="uebungsmandat-label"><span>Gehaltsband</span></legend>
        <p className="ak-klein uebungsmandat-hilfe">Brutto pro Jahr, fix. Mit Quelle: Woher weißt du, dass das Band marktfähig ist?</p>
        <div className="uebungsmandat-gehalt">
          <label className="grid gap-1"><span className="ak-klein">von (€)</span>
            <input className="ak-feld ak-zahl" inputMode="numeric" value={gehalt.von} readOnly={aus} placeholder="115000"
              onChange={(e) => setze((a) => ({ ...a, gehalt: { ...gehalt, von: e.target.value } }))} />
          </label>
          <label className="grid gap-1"><span className="ak-klein">bis (€)</span>
            <input className="ak-feld ak-zahl" inputMode="numeric" value={gehalt.bis} readOnly={aus} placeholder="135000"
              onChange={(e) => setze((a) => ({ ...a, gehalt: { ...gehalt, bis: e.target.value } }))} />
          </label>
          <label className="grid gap-1 uebungsmandat-quelle"><span className="ak-klein">Quelle</span>
            <input className="ak-feld" value={gehalt.quelle} readOnly={aus} placeholder="Briefing, Gehaltsreport, Gespräche"
              onChange={(e) => setze((a) => ({ ...a, gehalt: { ...gehalt, quelle: e.target.value } }))} />
          </label>
        </div>
      </fieldset>
      <fieldset className="uebungsmandat-feld">
        <legend className="uebungsmandat-label"><span>Drei Wechselgründe</span><span className="ak-klein ak-zahl">{gruende.filter(gefuellt).length} von 3</span></legend>
        <p className="ak-klein uebungsmandat-hilfe">Warum sollte jemand wechseln, dem es heute gut geht?</p>
        <div className="grid gap-2">
          {[0, 1, 2].map((n) => (
            <textarea key={n} className="ak-feld" rows={2} value={gruende[n] ?? ''} readOnly={aus} aria-label={`Wechselgrund ${n + 1}`}
              placeholder={`Grund ${n + 1}`}
              onChange={(e) => setze((a) => { const g = [...(a.gruende ?? ['', '', ''])]; g[n] = e.target.value; return { ...a, gruende: g }; })} />
          ))}
        </div>
      </fieldset>
      <Liste titel="Rückfragen an den Kunden" hilfe="So gestellt, dass der Kunde mit einem Satz antworten kann." werte={inhalt.rueckfragen ?? []} aus={aus}
        neu="Rückfrage hinzufügen" aendern={(f) => setze((a) => ({ ...a, rueckfragen: f(a.rueckfragen ?? []) }))} />
    </div>
  );
}

function Marktkarte({ inhalt, setze, aus }: EditorProps) {
  const firmen = inhalt.firmen ?? [];
  const zahl = firmen.filter((f) => gefuellt(f.firma)).length;
  const aendern = (n: number, feld: 'firma' | 'grund' | 'region', v: string) =>
    setze((a) => ({ ...a, firmen: (a.firmen ?? []).map((f, i) => (i === n ? { ...f, [feld]: v } : f)) }));
  const dazu = (k: number) => setze((a) => ({ ...a, firmen: [...(a.firmen ?? []), ...Array.from({ length: k }, () => ({ firma: '', grund: '', region: '' }))] }));
  return (
    <div className="grid gap-4">
      <div className="uebungsmandat-sperre">
        <p className="m-0 font-semibold">Sperrliste des Kunden</p>
        <p className="ak-klein mt-1 mb-0">Bestandskunden der Krüger Antriebe GmbH. Hier sprichst du niemanden an.</p>
        <ul className="uebungsmandat-sperre-liste">{FALL.sperrliste.map((s) => <li key={s.firma}>{s.firma}</li>)}</ul>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 font-semibold">Zielfirmen</p>
        <p className="ak-klein ak-zahl m-0">{zahl} von 30</p>
      </div>
      <div className="uebungsmandat-tabelle" role="table" aria-label="Marktkarte">
        <div className="uebungsmandat-tzeile uebungsmandat-tkopf" role="row">
          <span role="columnheader">Nr.</span><span role="columnheader">Firma</span><span role="columnheader">Grund</span><span role="columnheader">Region</span><span />
        </div>
        {firmen.map((f, n) => {
          const gesperrt = f.firma ? sperrTreffer(f.firma, FALL) : null;
          return (
            <div key={n} className="uebungsmandat-tzeile" role="row" data-gesperrt={gesperrt ? 'ja' : undefined}>
              <span className="ak-klein ak-zahl uebungsmandat-tnr" role="cell">{n + 1}</span>
              <span role="cell" className="uebungsmandat-tfirma">
                <input className="ak-feld" value={f.firma} readOnly={aus} aria-label={`Firma, Zeile ${n + 1}`} placeholder="Firma" onChange={(e) => aendern(n, 'firma', e.target.value)} />
                {gesperrt && <span className="uebungsmandat-tsperre">Steht auf der Sperrliste</span>}
              </span>
              <span role="cell" className="uebungsmandat-tgrund">
                <input className="ak-feld" value={f.grund} readOnly={aus} aria-label={`Grund, Zeile ${n + 1}`} placeholder={n === 0 ? 'Warum sitzen dort passende Leute?' : 'Grund'} onChange={(e) => aendern(n, 'grund', e.target.value)} />
              </span>
              <span role="cell" className="uebungsmandat-tregion">
                <input className="ak-feld" value={f.region} readOnly={aus} aria-label={`Region, Zeile ${n + 1}`} placeholder="Region" onChange={(e) => aendern(n, 'region', e.target.value)} />
              </span>
              <span role="cell" className="uebungsmandat-tweg">
                {!aus && firmen.length > 1 && (
                  <button type="button" className="uebungsmandat-weg" aria-label={`Zeile ${n + 1} entfernen`} onClick={() => setze((a) => ({ ...a, firmen: (a.firmen ?? []).filter((_, i) => i !== n) }))}>
                    <X className="h-4 w-4" />
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
      {!aus && (
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <button type="button" className="ak-link uebungsmandat-neu" onClick={() => dazu(1)}><Plus className="h-4 w-4" /> Zeile hinzufügen</button>
          <button type="button" className="ak-link uebungsmandat-neu" onClick={() => dazu(5)}><Plus className="h-4 w-4" /> 5 Zeilen hinzufügen</button>
        </div>
      )}
    </div>
  );
}

function Suchauftraege({ inhalt, setze, aus }: EditorProps) {
  return (
    <div className="grid gap-6">
      <p className="ak-klein m-0">Du schreibst die Suchaufträge nur auf. Für die Übung sammelst du keine echten Profile.</p>
      <Feld label="Suchstring für LinkedIn oder XING" hilfe="Mit AND, OR, NOT, Klammern und Anführungszeichen." mono zeilen={3} wert={inhalt.suchstring ?? ''} aus={aus}
        platzhalter='("Leitung Vertrieb" OR Vertriebsleiter) AND (Antriebstechnik OR Getriebe)' aendern={(v) => setze((a) => ({ ...a, suchstring: v }))} />
      <Feld label="X-Ray-Suche über Google" hilfe="Mit site: und den wichtigsten Begriffen." mono zeilen={2} wert={inhalt.xray ?? ''} aus={aus}
        platzhalter='site:linkedin.com/in "Vertriebsleiter" Antriebstechnik Stuttgart' aendern={(v) => setze((a) => ({ ...a, xray: v }))} />
      <Feld label="KI-Suchauftrag in Alltagssprache" hilfe="So, wie du es einer Kollegin erklären würdest. Ohne Alter, Geschlecht oder Herkunft." zeilen={4} wert={inhalt.ki ?? ''} aus={aus}
        aendern={(v) => setze((a) => ({ ...a, ki: v }))} />
    </div>
  );
}

function Ansprache({ inhalt, setze, aus }: EditorProps) {
  const kontakte = inhalt.kontakte ?? [];
  const aendern = (n: number, feld: 'tag' | 'kanal' | 'text', v: string) =>
    setze((a) => ({ ...a, kontakte: (a.kontakte ?? []).map((k, i) => (i === n ? { ...k, [feld]: v } : k)) }));
  return (
    <div className="grid gap-6">
      {kontakte.map((k, n) => {
        const zeichen = [...(k.text ?? '')].length;
        return (
          <fieldset key={n} className="uebungsmandat-kontakt">
            <legend className="uebungsmandat-label"><span>Kontakt {n + 1}</span>{n === 0 && <span className={`ak-klein ak-zahl${zeichen >= 400 ? ' uebungsmandat-zuviel' : ''}`}>{zeichen} von 400 Zeichen</span>}</legend>
            <div className="uebungsmandat-kontakt-kopf">
              <label className="grid gap-1"><span className="ak-klein">Tag</span>
                <input className="ak-feld ak-zahl" inputMode="numeric" value={k.tag} readOnly={aus} onChange={(e) => aendern(n, 'tag', e.target.value)} />
              </label>
              <label className="grid gap-1"><span className="ak-klein">Kanal</span>
                <select className="ak-auswahl" value={k.kanal} disabled={aus} onChange={(e) => aendern(n, 'kanal', e.target.value)}>
                  {KANAELE.map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>
            </div>
            <textarea className="ak-feld mt-2" rows={n === 0 ? 6 : 4} value={k.text} readOnly={aus} aria-label={`Text von Kontakt ${n + 1}`}
              placeholder={k.kanal === 'Anruf' ? 'Was sagst du? Stichworte reichen.' : 'Deine Nachricht'}
              onChange={(e) => aendern(n, 'text', e.target.value)} />
          </fieldset>
        );
      })}
    </div>
  );
}

function Gespraech({ inhalt, setze, aus }: EditorProps) {
  const punkte = inhalt.punkte ?? {};
  const zahl = PFLICHTPUNKTE_GESPRAECH.filter((p) => gefuellt(punkte[p.key])).length;
  return (
    <div className="grid gap-6">
      <div className="uebungsmandat-kontakt-kopf">
        <label className="grid gap-1"><span className="ak-klein">Gesprächsdatum</span>
          <input type="date" className="ak-feld" value={inhalt.datum ?? ''} readOnly={aus} onChange={(e) => setze((a) => ({ ...a, datum: e.target.value }))} />
        </label>
        <label className="grid gap-1"><span className="ak-klein">Gesprächsart</span>
          <select className="ak-auswahl" value={inhalt.art ?? ''} disabled={aus} onChange={(e) => setze((a) => ({ ...a, art: e.target.value }))}>
            <option value="">Bitte wählen</option>
            {GESPRAECHSARTEN.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 font-semibold">Die zehn Pflichtpunkte</p>
        <p className="ak-klein ak-zahl m-0">{zahl} von 10 ausgefüllt</p>
      </div>
      {PFLICHTPUNKTE_GESPRAECH.map((p, n) => (
        <Feld key={p.key} label={`${n + 1}. ${p.titel}`} hilfe={p.hilfe} wert={punkte[p.key] ?? ''} aus={aus}
          aendern={(v) => setze((a) => ({ ...a, punkte: { ...(a.punkte ?? {}), [p.key]: v } }))} />
      ))}
    </div>
  );
}

function Vorstellung({ inhalt, setze, aus }: EditorProps) {
  const teile: { key: 'passung' | 'luecken' | 'motivation' | 'konditionen'; titel: string; hilfe: string }[] = [
    { key: 'passung', titel: 'Passung', hilfe: 'Je Muss-Kriterium ein Beleg in einem Satz.' },
    { key: 'luecken', titel: 'Lücken', hilfe: 'Was fehlt, und wie lässt es sich ausgleichen?' },
    { key: 'motivation', titel: 'Motivation', hilfe: 'Weg von, hin zu, warum jetzt.' },
    { key: 'konditionen', titel: 'Konditionen', hilfe: 'Gehaltserwartung, Verfügbarkeit, laufende Prozesse, Gegenangebots-Risiko.' },
  ];
  const woerter = teile.map((t) => inhalt[t.key] ?? '').join(' ').split(/\s+/).filter(Boolean).length;
  const minuten = Math.max(1, Math.round((woerter / 200) * 2) / 2);
  return (
    <div className="grid gap-6">
      {teile.map((t) => (
        <Feld key={t.key} label={t.titel} hilfe={t.hilfe} zeilen={4} wert={inhalt[t.key] ?? ''} aus={aus}
          aendern={(v) => setze((a) => ({ ...a, [t.key]: v }))} />
      ))}
      <p className="ak-klein ak-zahl m-0">{woerter} Wörter · etwa {minuten.toLocaleString('de-DE')} {minuten === 1 ? 'Minute' : 'Minuten'} Lesezeit</p>
      <label className="uebungsmandat-haken">
        <input type="checkbox" checked={!!inhalt.zustimmung} disabled={aus} onChange={(e) => setze((a) => ({ ...a, zustimmung: e.target.checked }))} />
        <span><b>Zustimmung festgehalten.</b> Katrin Berger hat der Vorstellung bei diesem Kunden zugestimmt.</span>
      </label>
    </div>
  );
}

function Uebergabeplan({ inhalt, setze, aus }: EditorProps) {
  const kontakte = inhalt.termine ?? [];
  const aendern = (n: number, feld: 'wann' | 'was', v: string) =>
    setze((a) => ({ ...a, termine: (a.termine ?? []).map((k, i) => (i === n ? { ...k, [feld]: v } : k)) }));
  const zahl = kontakte.filter((k) => gefuellt(k.wann) && gefuellt(k.was)).length;
  return (
    <div className="grid gap-5">
      <Feld label="Unterschrift und Start" zeilen={1} wert={inhalt.start ?? ''} aus={aus} platzhalter="Unterschrift am 15. Januar, Start am 1. Mai"
        aendern={(v) => setze((a) => ({ ...a, start: v }))} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 font-semibold">Kontaktpunkte</p>
        <p className="ak-klein ak-zahl m-0">{zahl} von mindestens 5</p>
      </div>
      <ol className="uebungsmandat-liste">
        {kontakte.map((k, n) => (
          <li key={n} className="uebungsmandat-plan">
            <span className="ak-klein ak-zahl uebungsmandat-tnr" aria-hidden="true">{n + 1}</span>
            <input className="ak-feld" value={k.wann} readOnly={aus} aria-label={`Wann, Kontaktpunkt ${n + 1}`} placeholder={n === 0 ? 'Wann' : undefined} onChange={(e) => aendern(n, 'wann', e.target.value)} />
            <input className="ak-feld" value={k.was} readOnly={aus} aria-label={`Was, Kontaktpunkt ${n + 1}`} placeholder={n === 0 ? 'Was passiert, wer ist dabei?' : undefined} onChange={(e) => aendern(n, 'was', e.target.value)} />
            {!aus && kontakte.length > 1 ? (
              <button type="button" className="uebungsmandat-weg" aria-label={`Kontaktpunkt ${n + 1} entfernen`}
                onClick={() => setze((a) => ({ ...a, termine: (a.termine ?? []).filter((_, i) => i !== n) }))}>
                <X className="h-4 w-4" />
              </button>
            ) : <span />}
          </li>
        ))}
      </ol>
      {!aus && (
        <button type="button" className="ak-link uebungsmandat-neu justify-self-start"
          onClick={() => setze((a) => ({ ...a, termine: [...(a.termine ?? []), { wann: '', was: '' }] }))}>
          <Plus className="h-4 w-4" /> Kontaktpunkt hinzufügen
        </button>
      )}
    </div>
  );
}

export function Editor({ stueck, ...p }: EditorProps & { stueck: number }) {
  switch (stueck) {
    case 1: return <Suchstrategie {...p} />;
    case 2: return <Marktkarte {...p} />;
    case 3: return <Suchauftraege {...p} />;
    case 4: return <Ansprache {...p} />;
    case 5: return <Gespraech {...p} />;
    case 6: return <Vorstellung {...p} />;
    case 7: return <Uebergabeplan {...p} />;
    default: return null;
  }
}
