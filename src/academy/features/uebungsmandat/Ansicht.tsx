import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { PFLICHTPUNKTE_GESPRAECH } from './fall';
import { Inhalt, betrag, gefuellt } from './inhalt';
import './uebungsmandat.css';

// Ein Stück nur zum Lesen: für Beispiele (W19) und das Beispiel neben dem eigenen Entwurf.

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="uebungsmandat-abschnitt">
      <h4 className="uebungsmandat-abschnitt-titel">{titel}</h4>
      {children}
    </section>
  );
}
const Liste = ({ werte }: { werte: (string | undefined)[] }) => {
  const w = werte.filter(gefuellt) as string[];
  return w.length ? <ol className="uebungsmandat-lesliste">{w.map((x, n) => <li key={n}>{x}</li>)}</ol> : <p className="ak-klein m-0">leer</p>;
};
const Absatz = ({ text }: { text?: string }) => (gefuellt(text)
  ? <div className="grid gap-1.5">{text!.split('\n').filter(Boolean).map((z, n) => <p key={n} className="m-0">{z}</p>)}</div>
  : <p className="ak-klein m-0">leer</p>);
const euro = (s?: string) => { const n = betrag(s); return n === null ? '…' : `${n.toLocaleString('de-DE')} €`; };

export function StueckAnsicht({ stueck, inhalt }: { stueck: number; inhalt: Inhalt }) {
  switch (stueck) {
    case 1: return (
      <div className="uebungsmandat-ansicht">
        <Abschnitt titel="Muss-Kriterien"><Liste werte={inhalt.muss ?? []} /></Abschnitt>
        <Abschnitt titel="Kann-Kriterien"><Liste werte={inhalt.kann ?? []} /></Abschnitt>
        <Abschnitt titel="Gehaltsband">
          <p className="m-0">{euro(inhalt.gehalt?.von)} bis {euro(inhalt.gehalt?.bis)}</p>
          {gefuellt(inhalt.gehalt?.quelle) && <p className="ak-klein mt-1 mb-0">Quelle: {inhalt.gehalt?.quelle}</p>}
        </Abschnitt>
        <Abschnitt titel="Drei Wechselgründe"><Liste werte={inhalt.gruende ?? []} /></Abschnitt>
        <Abschnitt titel="Rückfragen an den Kunden"><Liste werte={inhalt.rueckfragen ?? []} /></Abschnitt>
      </div>
    );
    case 2: {
      const firmen = (inhalt.firmen ?? []).filter((f) => gefuellt(f.firma));
      return (
        <div className="uebungsmandat-ansicht">
          <p className="ak-klein m-0 ak-zahl">{firmen.length} Firmen</p>
          <div className="uebungsmandat-lestabelle" role="table" aria-label="Marktkarte">
            <div className="uebungsmandat-leszeile uebungsmandat-tkopf" role="row"><span role="columnheader">Nr.</span><span role="columnheader">Firma</span><span role="columnheader">Grund</span><span role="columnheader">Region</span></div>
            {firmen.map((f, n) => (
              <div key={n} className="uebungsmandat-leszeile" role="row">
                <span className="ak-klein ak-zahl" role="cell">{n + 1}</span>
                <span role="cell" className="font-medium">{f.firma}</span>
                <span role="cell">{f.grund}</span>
                <span role="cell" className="ak-klein">{f.region}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    case 3: return (
      <div className="uebungsmandat-ansicht">
        <Abschnitt titel="Suchstring"><pre className="uebungsmandat-code">{inhalt.suchstring || 'leer'}</pre></Abschnitt>
        <Abschnitt titel="X-Ray-Suche"><pre className="uebungsmandat-code">{inhalt.xray || 'leer'}</pre></Abschnitt>
        <Abschnitt titel="KI-Suchauftrag"><Absatz text={inhalt.ki} /></Abschnitt>
      </div>
    );
    case 4: return (
      <div className="uebungsmandat-ansicht">
        {(inhalt.kontakte ?? []).map((k, n) => (
          <Abschnitt key={n} titel={`Kontakt ${n + 1} · Tag ${k.tag || '?'} · ${k.kanal}`}>
            <Absatz text={k.text} />
            {n === 0 && gefuellt(k.text) && <p className="ak-klein mt-1 mb-0 ak-zahl">{[...k.text].length} Zeichen</p>}
          </Abschnitt>
        ))}
      </div>
    );
    case 5: return (
      <div className="uebungsmandat-ansicht">
        <p className="ak-klein m-0">{[inhalt.datum, inhalt.art].filter(Boolean).join(' · ') || 'Datum und Art fehlen'}</p>
        {PFLICHTPUNKTE_GESPRAECH.map((p, n) => (
          <Abschnitt key={p.key} titel={`${n + 1}. ${p.titel}`}><Absatz text={inhalt.punkte?.[p.key]} /></Abschnitt>
        ))}
      </div>
    );
    case 6: return (
      <div className="uebungsmandat-ansicht">
        <Abschnitt titel="Passung"><Absatz text={inhalt.passung} /></Abschnitt>
        <Abschnitt titel="Lücken"><Absatz text={inhalt.luecken} /></Abschnitt>
        <Abschnitt titel="Motivation"><Absatz text={inhalt.motivation} /></Abschnitt>
        <Abschnitt titel="Konditionen"><Absatz text={inhalt.konditionen} /></Abschnitt>
        <p className="m-0 flex items-center gap-2">{inhalt.zustimmung ? <><Check className="h-4 w-4" /> Zustimmung festgehalten</> : 'Zustimmung noch nicht festgehalten'}</p>
      </div>
    );
    case 7: return (
      <div className="uebungsmandat-ansicht">
        {gefuellt(inhalt.start) && <p className="m-0">{inhalt.start}</p>}
        <ol className="uebungsmandat-lesliste">
          {(inhalt.termine ?? []).filter((t) => gefuellt(t.wann) || gefuellt(t.was)).map((t, n) => (
            <li key={n}><b className="font-semibold">{t.wann}:</b> {t.was}</li>
          ))}
        </ol>
      </div>
    );
    default: return null;
  }
}
