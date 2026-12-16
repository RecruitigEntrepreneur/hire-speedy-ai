import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import {
  ANZAHL_FIRMEN, Angaben, Aufgaben, FACHBEREICHE, STUNDEN, Slot, Status, firmenFertig, saetzeZaehlen, tagLang, terminKurz, terminLang,
} from './daten';
import { GESPRAECH, OFFEN } from '../../lib/funnel';

// Die drei Schritte des Eignungschecks (W12). Zustand und Speichern liegen in Seite.tsx.

function Wahl({ an, text, onClick, gesperrt }: { an: boolean; text: string; onClick: () => void; gesperrt: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={an} className="ak-option" data-art={an ? 'gewaehlt' : undefined} disabled={gesperrt} onClick={onClick}>
      <span className="ak-haken" data-form="rund" data-an={an}>{an && <Check className="h-3.5 w-3.5" />}</span>
      <span className="min-w-0 flex-1">{text}</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Schritt 1: Angaben
// ---------------------------------------------------------------------------
export function SchrittAngaben({ angaben: a, aendern, gesperrt, weiter }: {
  angaben: Angaben; aendern: (x: Partial<Angaben>) => void; gesperrt: boolean; weiter: () => void;
}) {
  const linkedinUnklar = a.linkedin.trim().length > 0 && !/linkedin\.com\//i.test(a.linkedin);
  return (
    <div className="ak-karte p-6">
      <h2 className="ak-h2">Deine Angaben</h2>

      <fieldset className="mt-6">
        <legend className="eg-feldname">Dein Fachbereich</legend>
        <span className="eg-hilfe">Hier willst du später Stellen besetzen. Wähl einen.</span>
        <div role="radiogroup" aria-label="Fachbereich" className="eg-wahl mt-3">
          {FACHBEREICHE.map((fb) => (
            <Wahl key={fb} an={a.fachbereich === fb} text={fb} gesperrt={gesperrt} onClick={() => aendern({ fachbereich: fb })} />
          ))}
        </div>
      </fieldset>

      <label htmlFor="eg-netzwerk" className="mt-8 block">
        <span className="eg-feldname">Wo kennst du Leute beim Vornamen?</span>
        <span className="eg-hilfe">Branche, Region, frühere Firmen. Stichworte reichen.</span>
      </label>
      <textarea
        id="eg-netzwerk" className="ak-feld mt-2" rows={3} maxLength={1200} readOnly={gesperrt}
        placeholder="z. B. Lebensmittelindustrie in Niedersachsen, frühere Kollegen aus dem Werkscontrolling"
        value={a.netzwerk} onChange={(e) => aendern({ netzwerk: e.target.value })}
      />

      <fieldset className="mt-8">
        <legend className="eg-feldname">Wie viele Stunden pro Woche hast du?</legend>
        <div role="radiogroup" aria-label="Stunden pro Woche" className="eg-wahl eg-wahl-eins mt-3">
          {STUNDEN.map((s) => (
            <Wahl key={s.id} an={a.stunden === s.id} text={s.text} gesperrt={gesperrt} onClick={() => aendern({ stunden: s.id })} />
          ))}
        </div>
        {a.stunden === 'unter_8' && (
          <p className="ak-rueck mb-0">Die Ausbildung braucht 8 bis 10 Stunden pro Woche.{GESPRAECH ? ' Sprich das im Gespräch an.' : ''}</p>
        )}
      </fieldset>

      <label htmlFor="eg-linkedin" className="mt-8 block">
        <span className="eg-feldname">LinkedIn-Adresse <span className="ak-klein" style={{ fontWeight: 400 }}>· freiwillig</span></span>
      </label>
      <input
        id="eg-linkedin" type="url" inputMode="url" autoComplete="url" className="ak-feld mt-2" maxLength={300} readOnly={gesperrt}
        placeholder="linkedin.com/in/…" value={a.linkedin} onChange={(e) => aendern({ linkedin: e.target.value })}
      />
      {linkedinUnklar && <p className="ak-klein mt-1 mb-0">Das sieht nicht nach einer LinkedIn-Adresse aus.</p>}

      <button type="button" className="ak-knopf mt-8" onClick={weiter}>Weiter: drei Aufgaben <ArrowRight className="h-4 w-4" /></button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schritt 2: Drei Aufgaben zur Beispielstelle (erfunden)
// ---------------------------------------------------------------------------
export function SchrittAufgaben({ aufgaben: t, aendern, gesperrt, weiter }: {
  aufgaben: Aufgaben; aendern: (x: Partial<Aufgaben>) => void; gesperrt: boolean; weiter: () => void;
}) {
  const saetze = saetzeZaehlen(t.ansprache);
  const zeichen = t.ansprache.length;
  const firmen = firmenFertig(t);
  const setzeFirma = (i: number, feld: 'firma' | 'grund', wert: string) =>
    aendern({ firmen: t.firmen.map((f, j) => (j === i ? { ...f, [feld]: wert } : f)) });

  return (
    <div className="grid gap-4">
      <div>
        <h2 className="ak-h2">Drei Aufgaben</h2>
        <p className="mt-2 mb-0">{GESPRAECH ? 'Die Aufgaben sind ein Eindruck für das Gespräch.' : 'Ein Mensch aus unserem Team liest deine Aufgaben.'} Sie werden nicht automatisch bewertet.</p>
      </div>

      <div className="ak-rahmen eg-stelle p-6">
        <p className="ak-klein m-0">Beispielstelle für alle drei Aufgaben · erfunden</p>
        <h3 className="ak-h3 mt-1">Leitung Controlling</h3>
        <p className="mt-1 mb-0">Familienunternehmen, Lebensmittel, Raum Hannover</p>
        <ul>
          <li>rund 450 Mitarbeitende, zwei Werke, in zweiter Generation geführt</li>
          <li>berichtet an die kaufmännische Geschäftsführung, führt ein Team von vier</li>
          <li>der bisherige Leiter geht nach 20 Jahren in Rente</li>
          <li>gesucht: Erfahrung im Werkscontrolling, gern aus Lebensmitteln oder Konsumgütern, SAP</li>
        </ul>
      </div>

      {/* Aufgabe 1 */}
      <div className="ak-karte p-6">
        <p className="ak-klein m-0">Aufgabe 1 · Schreibprobe</p>
        <h3 className="ak-h3 mt-1">Eine Ansprache in höchstens fünf Sätzen</h3>
        <p className="mt-2 mb-0">
          Schreib die erste Nachricht an eine Controllerin, die heute bei einem anderen Lebensmittelhersteller arbeitet.
          Sie sucht nicht. Du schreibst ihr über LinkedIn.
        </p>
        <label htmlFor="eg-ansprache" className="sr-only">Deine Ansprache</label>
        <textarea
          id="eg-ansprache" className="ak-feld mt-4" rows={7} maxLength={1500} readOnly={gesperrt}
          value={t.ansprache} onChange={(e) => aendern({ ansprache: e.target.value })}
        />
        <p className="ak-klein ak-zahl mt-2 mb-0" aria-live="polite">
          {zeichen} Zeichen · {saetze} {saetze === 1 ? 'Satz' : 'Sätze'}
        </p>
        {saetze > 5 && <p className="mt-1 mb-0" style={{ fontSize: 15, fontWeight: 500 }}>Das sind mehr als fünf Sätze. Was lässt sich streichen?</p>}
      </div>

      {/* Aufgabe 2 */}
      <div className="ak-karte p-6">
        <p className="ak-klein m-0">Aufgabe 2 · Recherche</p>
        <h3 className="ak-h3 mt-1">Fünf Firmen, je ein Satz warum</h3>
        <p className="mt-2 mb-0">Finde fünf Firmen, in denen diese Person heute arbeiten könnte. Je Firma ein Satz, warum.</p>
        <p className="mt-3 mb-0 flex flex-wrap items-center gap-2">
          <span className="ak-chip">Richtwert etwa 15 Minuten</span>
          <span className="ak-klein">Es läuft keine Uhr.</span>
        </p>
        <div className="mt-5 grid gap-2">
          <div className="eg-firma eg-firma-kopf ak-klein" aria-hidden="true"><span /><span>Firma</span><span>Warum dort?</span></div>
          {t.firmen.map((f, i) => (
            <div key={i} className="eg-firma">
              <span className="eg-firma-nr ak-zahl" aria-hidden="true">{i + 1}</span>
              <input
                className="ak-feld" aria-label={`Firma ${i + 1}`} placeholder="Firma" maxLength={120} readOnly={gesperrt}
                value={f.firma} onChange={(e) => setzeFirma(i, 'firma', e.target.value)}
              />
              <textarea
                className="ak-feld eg-grund" rows={1} aria-label={`Warum Firma ${i + 1}`} placeholder="Ein Satz, warum" maxLength={300} readOnly={gesperrt}
                value={f.grund} onChange={(e) => setzeFirma(i, 'grund', e.target.value.replace(/\n/g, ' '))}
              />
            </div>
          ))}
        </div>
        <p className="ak-klein ak-zahl mt-3 mb-0">{firmen} von {ANZAHL_FIRMEN} vollständig</p>
      </div>

      {/* Aufgabe 3 */}
      <div className="ak-karte p-6">
        <p className="ak-klein m-0">Aufgabe 3 · Telefon</p>
        <h3 className="ak-h3 mt-1">Ein kurzes Übungstelefonat</h3>
        <p className="mt-2 mb-0">Im Trainingsraum rufst du eine KI-Kandidatin an. Sie wimmelt dich zuerst ab. Wähl den Erstanruf, Stufe 1.</p>
        <p className="ak-klein mt-2 mb-0">Die KI übt nur mit dir. Sie bewertet dich nicht und entscheidet nichts.</p>
        <Link to="/training" className="ak-knopf-rand mt-4">Zum Trainingsraum <ArrowRight className="h-4 w-4" /></Link>
        <label className="eg-haken mt-2">
          <input type="checkbox" checked={t.telefonat_erledigt} disabled={gesperrt} onChange={(e) => aendern({ telefonat_erledigt: e.target.checked })} />
          <span>Erledigt: Ich habe das Übungstelefonat geführt.</span>
        </label>
      </div>

      <button type="button" className="ak-knopf justify-self-start" onClick={weiter}>Weiter: {GESPRAECH ? 'Gespräch' : 'Absenden'} <ArrowRight className="h-4 w-4" /></button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schritt 3: Gespräch buchen und einreichen
// ---------------------------------------------------------------------------
export function SchrittGespraech(p: {
  slots: Slot[];
  slotId: string | null;
  vorbereitet: boolean;
  fehlt: string[];
  zuSchritt: (n: number) => void;
  ersterOffenerSchritt: number;
  darfTermin: boolean;
  bucht: string | null;
  buchen: (id: string) => void;
  buchFehler: string;
  status: Status;
  sendet: boolean;
  absenden: () => void;
  sendFehler: string;
}) {
  const [aendern, setAendern] = useState(false);
  const meinSlot = p.slots.find((s) => s.id === p.slotId) ?? null;
  const frei = p.slots.filter((s) => !s.gebucht_von || s.id === p.slotId);
  const tage: [string, Slot[]][] = [];
  for (const s of frei) {
    const tag = tagLang(s.starts_at);
    const letzter = tage[tage.length - 1];
    if (letzter && letzter[0] === tag) letzter[1].push(s); else tage.push([tag, [s]]);
  }
  const listeZeigen = p.darfTermin && (!meinSlot || aendern);

  return (
    <div className="grid gap-4">
      <div className="ak-karte p-6">
        <h2 className="ak-h2">Ein Gespräch, 15 Minuten</h2>
        <p className="mt-2 mb-0">Per Teams, mit einem Menschen aus unserem Team. Es geht um deine Aufgaben, deine Ziele und deine Fragen. Halte bitte einen Ausweis bereit.</p>

        {!p.vorbereitet && p.status === 'entwurf' && (
          <div className="ak-rueck">
            <p className="m-0">Erst die Angaben und die drei Aufgaben, dann der Termin.</p>
            <button type="button" className="ak-link mt-1" onClick={() => p.zuSchritt(p.ersterOffenerSchritt)}>
              Zu Schritt {p.ersterOffenerSchritt} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {meinSlot && (
          <div className="ak-rahmen mt-5 p-4">
            <p className="m-0 font-semibold">Dein Termin: {terminLang(meinSlot.starts_at)}</p>
            {/* ◆ später: Versand der Bestätigung mit Teams-Link (E-Mail gibt es noch nicht) */}
            <p className="ak-klein mt-1 mb-0">{meinSlot.dauer_min} Minuten per Teams. Den Link schicken wir dir vor dem Gespräch.</p>
            {p.darfTermin && !aendern && (
              <button type="button" className="ak-link mt-2" onClick={() => setAendern(true)}>Anderen Termin wählen</button>
            )}
          </div>
        )}

        {listeZeigen && (
          <div className="mt-6">
            <p className="eg-feldname m-0">{meinSlot ? 'Anderen Termin wählen' : 'Freie Termine'}</p>
            <p className="eg-hilfe">Deutsche Zeit. Ein Klick bucht den Termin, ändern geht bis zum Gespräch.</p>
            {tage.length === 0 ? (
              <p className="mt-3 mb-0">Gerade ist kein Termin frei. Neue kommen jede Woche dazu.</p>
            ) : (
              <div className="mt-2">
                {tage.map(([tag, liste]) => (
                  <div key={tag} className="eg-tag">
                    <p className="ak-klein m-0">{tag}</p>
                    <div className="eg-zeiten">
                      {liste.map((s) => {
                        const meiner = s.id === p.slotId;
                        return (
                          <button
                            key={s.id} type="button" className="eg-zeit" aria-pressed={meiner}
                            aria-label={`${terminLang(s.starts_at)}${meiner ? ', dein Termin' : ''}`}
                            disabled={!p.vorbereitet || !!p.bucht}
                            onClick={() => { if (!meiner) p.buchen(s.id); setAendern(false); }}
                          >
                            {p.bucht === s.id ? 'Wird gebucht …' : terminKurz(s.starts_at)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {meinSlot && <button type="button" className="ak-link mt-4" onClick={() => setAendern(false)}>Termin behalten</button>}
          </div>
        )}
        {p.buchFehler && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{p.buchFehler}</p>}
      </div>

      {p.status === 'entwurf' && (
        <div className="ak-rahmen p-6">
          <h3 className="ak-h3">Bewerbung einreichen</h3>
          <p className="ak-klein mt-1 mb-0">
            {p.fehlt.length > 0
              ? `Es fehlt noch: ${p.fehlt.join(', ')}.`
              : 'Alles da. Danach lassen sich Angaben und Aufgaben nicht mehr ändern, der Termin schon.'}
          </p>
          <button type="button" className="ak-knopf mt-4" disabled={p.fehlt.length > 0 || p.sendet} onClick={p.absenden}>
            {p.sendet ? 'Wird eingereicht …' : 'Bewerbung einreichen'}
          </button>
          {p.sendFehler && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{p.sendFehler}</p>}
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// Schritt 3 ohne Gespräch: Absenden (16.12.2026)
// ----------------------------------------------------------------------------
export function SchrittAbsenden(p: {
  fehlt: string[];
  zuSchritt: (n: number) => void;
  ersterOffenerSchritt: number;
  status: Status;
  sendet: boolean;
  absenden: () => void;
  sendFehler: string;
}) {
  const offen = p.status === 'entwurf';
  return (
    <div className="ak-karte p-6">
      <h2 className="ak-h2">{offen ? 'Alles fertig? Dann schick es ab.' : 'Deine Bewerbung ist da.'}</h2>
      {offen ? (
        <p className="mt-2 mb-0">Ein Mensch aus unserem Team liest deine Aufgaben. Du bekommst Ja oder Noch nicht, mit Begründung.</p>
      ) : (
        // Wer liest und bis wann, steht schon im Band „Eingereicht.“ darüber; hier nicht noch einmal.
        <p className="mt-2 mb-0">An Angaben und Aufgaben lässt sich jetzt nichts mehr ändern.</p>
      )}

      {offen && (
        <div className="mt-6">
          {p.fehlt.length > 0 ? (
            <>
              <p className="ak-rueck mb-0">Es fehlt noch: {p.fehlt.join(', ')}.</p>
              <button type="button" className="ak-knopf-rand mt-4" onClick={() => p.zuSchritt(p.ersterOffenerSchritt)}>Dorthin</button>
            </>
          ) : (
            <p className="ak-klein m-0">Alles da. Danach lassen sich Angaben und Aufgaben nicht mehr ändern.</p>
          )}
          <div>
            <button type="button" className="ak-knopf mt-4" disabled={p.fehlt.length > 0 || p.sendet} onClick={p.absenden}>
              {p.sendet ? 'Wird eingereicht …' : 'Bewerbung einreichen'}
            </button>
          </div>
          {p.sendFehler && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{p.sendFehler}</p>}
        </div>
      )}
    </div>
  );
}
