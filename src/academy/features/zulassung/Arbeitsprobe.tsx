import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import {
  Arbeitsprobe, TeilInhalt, TeilStatus, ZL, abgeben, kiSpeichern, teilSpeichern, useArbeitsprobe,
} from './daten';
import { Briefing, Lesen } from './Ansicht';
import { TEILE, TEIL_STATUS_TEXT, URTEILE } from './teile';
import { restText, tagMonat, terminText, uhr, useServerJetzt } from './zeit';
import './zulassung.css';

// W8 Teil A: Arbeitsprobe mit sechs Teilen. Speichern läuft automatisch; Frist und Abgabe prüft der Server
// (academy_arbeitsprobe_speichern, academy_arbeitsprobe_abgeben). Die Uhr hier zeigt nur an.
// KI darf genutzt werden, muss aber offengelegt werden (Pflichtfeld, wird mitgeprüft).

type Stand = { art: 'ok' | 'laeuft' | 'fehler'; text: string } | null;

function Quittung({ p }: { p: Arbeitsprobe }) {
  if (!p.quittung) return null;
  const q = p.quittung;
  return (
    <div className="ak-karte mt-6 p-6" role="status">
      <p className="ak-stempel m-0"><Check className="h-5 w-5" /> Abgegeben</p>
      <p className="zl-quittung mt-2 mb-0">
        <span className="zl-stueck">Eingegangen am {tagMonat(q.eingegangen_at)}, {uhr(q.eingegangen_at)}</span> · <span className="zl-stueck">Prüfnummer {q.pruefnummer}</span> · <span className="zl-stueck">Ergebnis bis {tagMonat(q.ergebnis_bis)}</span>
      </p>
      <p className="ak-klein mt-2 mb-0">Die Quittung ist fest gespeichert und lässt sich nicht mehr ändern. Den Termin für Teil B wählst du auf der Seite Zulassung.</p>
      <Link to="/zulassung" className="ak-knopf mt-4">Zur Zulassung</Link>
    </div>
  );
}

export default function ArbeitsprobeSeite() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: p, isLoading, error } = useArbeitsprobe();
  const jetzt = useServerJetzt(p?.jetzt);

  const [inhalt, setInhalt] = useState<Record<string, TeilInhalt>>({});
  const [status, setStatus] = useState<Record<string, TeilStatus>>({});
  const [ki, setKi] = useState('');
  const [auf, setAuf] = useState<number | null>(null);
  const [stand, setStand] = useState<Stand>(null);
  const [fragen, setFragen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');

  const inhaltRef = useRef<Record<string, TeilInhalt>>({});
  const statusRef = useRef<Record<string, TeilStatus>>({});
  const kiRef = useRef('');
  const timer = useRef<Record<string, number>>({});
  const kette = useRef<Promise<unknown>>(Promise.resolve());

  // Startwerte nur beim ersten Laden einer Arbeitsprobe übernehmen (danach gilt, was hier getippt wird).
  const geladen = useRef<string | null>(null);
  useEffect(() => {
    if (!p || geladen.current === p.id) return;
    geladen.current = p.id;
    const i: Record<string, TeilInhalt> = {};
    const s: Record<string, TeilStatus> = {};
    for (const [k, v] of Object.entries(p.teile ?? {})) { i[k] = v.inhalt ?? {}; s[k] = v.status; }
    inhaltRef.current = i; statusRef.current = s; kiRef.current = p.ki_nutzung ?? '';
    setInhalt(i); setStatus(s); setKi(p.ki_nutzung ?? '');
  }, [p]);

  const speichern = (schluessel: string, fertig?: boolean) => {
    window.clearTimeout(timer.current[schluessel]);
    delete timer.current[schluessel];
    kette.current = kette.current.then(async () => {
      try {
        if (schluessel === 'ki') {
          const r = await kiSpeichern(kiRef.current);
          setStand({ art: 'ok', text: `Gespeichert um ${uhr(r.gespeichert_at)}` });
          return;
        }
        const nr = Number(schluessel);
        const r = await teilSpeichern(nr, inhaltRef.current[schluessel] ?? {}, fertig ?? statusRef.current[schluessel] === 'fertig');
        statusRef.current = { ...statusRef.current, [schluessel]: r.status };
        setStatus(statusRef.current);
        setStand({ art: 'ok', text: `Gespeichert um ${uhr(r.gespeichert_at)}` });
      } catch (e) {
        setStand({ art: 'fehler', text: (e as Error).message });
      }
    });
    return kette.current;
  };

  const spaeter = (schluessel: string) => {
    window.clearTimeout(timer.current[schluessel]);
    timer.current[schluessel] = window.setTimeout(() => { void speichern(schluessel); }, 1200);
    setStand({ art: 'laeuft', text: 'Wird gespeichert …' });
  };

  // Beim Verlassen der Seite: offene Änderungen noch speichern
  useEffect(() => () => { for (const k of Object.keys(timer.current)) void speichern(k); }, []);

  if (isLoading) return <Laden />;

  if (error || !p) {
    return (
      <AcademyLayout>
        <section className="ak-wrap ak-schmal ak-seite">
          <Link to="/zulassung" className="ak-zurueck zl-zurueck"><ArrowLeft className="h-4 w-4" /> Zulassung</Link>
          <h1 className="ak-h2 mt-6">Keine Arbeitsprobe</h1>
          <p className="ak-text mt-3">{error ? (error as Error).message : 'Du hast noch keine Arbeitsprobe gestartet.'}</p>
        </section>
      </AcademyLayout>
    );
  }

  const rest = new Date(p.due_at).getTime() - jetzt;
  const bearbeitbar = !p.abgegeben_at && rest > 0;
  const fertigZahl = TEILE.filter((t) => (status[String(t.nr)] ?? 'offen') === 'fertig').length;
  const bereit = fertigZahl === 6 && ki.trim().length > 0;
  const nochLeer = Object.values(inhalt).every((x) => !x?.text && !x?.profile);

  const aendern = (nr: number, neu: TeilInhalt) => {
    const k = String(nr);
    inhaltRef.current = { ...inhaltRef.current, [k]: neu };
    setInhalt(inhaltRef.current);
    if ((statusRef.current[k] ?? 'offen') === 'offen') {
      statusRef.current = { ...statusRef.current, [k]: 'entwurf' };
      setStatus(statusRef.current);
    }
    spaeter(k);
  };

  const umschalten = (nr: number) => {
    const k = String(nr);
    const fertig = statusRef.current[k] !== 'fertig';
    statusRef.current = { ...statusRef.current, [k]: fertig ? 'fertig' : 'entwurf' };
    setStatus(statusRef.current);
    void speichern(k, fertig);
  };

  const endgueltig = async () => {
    setBusy(true); setFehler('');
    try {
      for (const k of Object.keys(timer.current)) void speichern(k);
      await kette.current;
      const neu = await abgeben();
      qc.setQueryData([...ZL, 'probe', user?.id], neu);
      await qc.invalidateQueries({ queryKey: [...ZL, 'karte'] });
      setFragen(false);
      window.scrollTo(0, 0);
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <Link to="/zulassung" className="ak-zurueck zl-zurueck"><ArrowLeft className="h-4 w-4" /> Zulassung</Link>
        <p className="ak-dach mt-6">Teil A · Arbeitsprobe · neuer Fall</p>
        <h1 className="ak-h2 mt-2">{p.fall.titel}</h1>
        <p className="ak-klein mt-2 mb-0">{p.fall.kunde}</p>

        {p.abgegeben_at ? <Quittung p={p} /> : (
          <div className="zl-uhr mt-5">
            <span className="ak-chip ak-zahl">{restText(rest)}</span>
            <span className="ak-klein">Frist: {terminText(p.due_at)} Uhr</span>
            {stand && <span className="ak-klein" role={stand.art === 'fehler' ? 'alert' : 'status'} data-art={stand.art}>{stand.text}</span>}
          </div>
        )}
        {!p.abgegeben_at && rest <= 0 && (
          <p className="ak-text mt-4">Die Frist ist abgelaufen. Die Arbeitsprobe wurde nicht abgegeben; ändern lässt sie sich nicht mehr.</p>
        )}
        {bearbeitbar && <p className="ak-klein mt-3 mb-0">Du kannst jederzeit unterbrechen. Die Frist läuft weiter. Alles wird automatisch gespeichert.</p>}

        <Briefing fall={p.fall} offen={bearbeitbar && nochLeer} />

        <ol className="ak-liste mt-6">
          {TEILE.map((t) => {
            const k = String(t.nr);
            const st = status[k] ?? 'offen';
            const offen = auf === t.nr;
            return (
              <li key={t.nr} className="zl-teil">
                <button type="button" className="ak-zeile zl-teil-kopf" aria-expanded={offen} onClick={() => setAuf(offen ? null : t.nr)}>
                  <span className="ak-nr" data-art={st === 'fertig' ? 'fertig' : st === 'entwurf' ? 'offen' : undefined} aria-hidden="true">
                    {t.nr}
                  </span>
                  <span className="ak-zeile-titel"><span className="sr-only">Teil {t.nr}: </span>{t.titel}</span>
                  <span className={`ak-chip ${st === 'fertig' ? 'ak-chip-ok' : ''}`}>{TEIL_STATUS_TEXT[st]}</span>
                  <ChevronDown className="zl-pfeil h-5 w-5" aria-hidden="true" />
                </button>
                {offen && (
                  <div className="zl-teil-inhalt">
                    <ul className="zl-punkte">
                      {t.was.map((w) => <li key={w}>{w}</li>)}
                    </ul>
                    {!bearbeitbar ? (
                      <div className="mt-4"><Lesen nr={t.nr} inhalt={inhalt[k]} fall={p.fall} /></div>
                    ) : t.nr === 5 ? (
                      <div className="mt-4 grid gap-4">
                        {p.fall.profile.map((pr) => {
                          const u = inhalt[k]?.profile?.[pr.kennung] ?? {};
                          const setze = (neu: { urteil?: string; beleg?: string }) =>
                            aendern(5, { profile: { ...(inhalt[k]?.profile ?? {}), [pr.kennung]: { ...u, ...neu } } });
                          return (
                            <fieldset key={pr.kennung} className="zl-profil">
                              <legend className="font-semibold">Profil {pr.kennung}</legend>
                              <p className="mt-1 mb-0">{pr.text}</p>
                              <div className="zl-urteile mt-3" role="radiogroup" aria-label={`Urteil zu Profil ${pr.kennung}`}>
                                {URTEILE.map((x) => (
                                  <button key={x.wert} type="button" role="radio" aria-checked={u.urteil === x.wert}
                                    className="ak-option" data-art={u.urteil === x.wert ? 'gewaehlt' : undefined}
                                    onClick={() => setze({ urteil: x.wert })}>
                                    <span className="ak-haken" data-form="rund" data-an={u.urteil === x.wert}>{u.urteil === x.wert && <Check className="h-3.5 w-3.5" />}</span>
                                    {x.text}
                                  </button>
                                ))}
                              </div>
                              <label className="ak-klein mt-3 block" htmlFor={`beleg-${pr.kennung}`}>Beleg gegen die Muss-Kriterien</label>
                              <textarea id={`beleg-${pr.kennung}`} className="ak-feld mt-1" rows={3} value={u.beleg ?? ''}
                                onChange={(e) => setze({ beleg: e.target.value })} onBlur={() => timer.current[k] && void speichern(k)} />
                            </fieldset>
                          );
                        })}
                      </div>
                    ) : (
                      <>
                        <label className="sr-only" htmlFor={`teil-${t.nr}`}>{t.titel}</label>
                        <textarea id={`teil-${t.nr}`} className="ak-feld mt-4" rows={12} value={inhalt[k]?.text ?? ''}
                          onChange={(e) => aendern(t.nr, { text: e.target.value })} onBlur={() => timer.current[k] && void speichern(k)} />
                        <p className="ak-klein ak-zahl mt-1 mb-0">{(inhalt[k]?.text ?? '').length} Zeichen</p>
                      </>
                    )}
                    {bearbeitbar && (
                      <button type="button" className="ak-knopf-rand mt-4" onClick={() => umschalten(t.nr)}
                        disabled={st === 'offen' && !inhalt[k]}>
                        {st === 'fertig' ? 'Wieder als Entwurf' : 'Als fertig markieren'}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="ak-karte mt-8 p-6">
          <label className="ak-h3 block" htmlFor="ki-nutzung">Wofür hast du KI genutzt?</label>
          <p className="ak-klein mt-1 mb-0">Pflichtfeld, wird mitgeprüft. Wenn du keine KI genutzt hast, schreib das.</p>
          {bearbeitbar ? (
            <textarea id="ki-nutzung" className="ak-feld mt-3" rows={4} value={ki}
              onChange={(e) => { kiRef.current = e.target.value; setKi(e.target.value); spaeter('ki'); }}
              onBlur={() => timer.current.ki && void speichern('ki')} />
          ) : (
            <p className="zl-text mt-3 mb-0">{ki || '–'}</p>
          )}
        </div>

        {bearbeitbar && (
          <div className="ak-rahmen mt-6 p-6">
            <h2 className="ak-h3">Abgeben</h2>
            <ul className="ak-liste mt-2">
              <li className="ak-zeile grid-cols-[minmax(0,1fr)_auto]" style={{ padding: '10px 0' }}>
                <span>Teile als fertig markiert</span><span className={`ak-chip ak-zahl ${fertigZahl === 6 ? 'ak-chip-ok' : ''}`}>{fertigZahl} / 6</span>
              </li>
              <li className="ak-zeile grid-cols-[minmax(0,1fr)_auto]" style={{ padding: '10px 0' }}>
                <span>Angabe zur KI-Nutzung</span><span className={`ak-chip ${ki.trim() ? 'ak-chip-ok' : ''}`}>{ki.trim() ? 'ausgefüllt' : 'fehlt'}</span>
              </li>
            </ul>
            <p className="ak-klein mt-3 mb-0">Nach dem Abgeben lässt sich nichts mehr ändern. Du bekommst sofort eine Quittung.</p>
            {!fragen ? (
              <button type="button" className="ak-knopf mt-4" disabled={!bereit} onClick={() => setFragen(true)}>Arbeitsprobe abgeben</button>
            ) : (
              <div className="ak-karte mt-4 p-5" role="alertdialog" aria-label="Arbeitsprobe abgeben">
                <p className="m-0 font-semibold">Endgültig abgeben?</p>
                <p className="mt-1 mb-0">Danach prüfen zwei Headhunter deine Arbeitsprobe.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="ak-knopf" onClick={endgueltig} disabled={busy}>{busy ? 'Wird abgegeben …' : 'Ja, abgeben'}</button>
                  <button type="button" className="ak-knopf-rand" onClick={() => setFragen(false)} disabled={busy}>Weiter bearbeiten</button>
                </div>
              </div>
            )}
            {fehler && <p className="mt-3 mb-0" role="alert">{fehler}</p>}
          </div>
        )}
      </section>
    </AcademyLayout>
  );
}
