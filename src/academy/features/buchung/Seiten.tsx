import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, ChevronDown, CreditCard, Package, RotateCcw, Ticket } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout } from '../../components/AcademyLayout';
import { BlattLaden as Laden, FunnelBlatt } from '../../components/FunnelBlatt';
import { WEBSITE_AKADEMIE } from '../../lib/adressen';
import {
  FUNNEL_KEY, FunnelStand, OFFEN, PAKETE, PaketKey, bezahlZiel, buchen, buchenMitGutschein, euro, gutscheinGemerkt, gutscheinMerken,
  gutscheinPruefen, gutscheinVergessen, paketGemerkt, paketVergessen, paketVon, paketWaehlen,
  rueckzahlungGelesen, useFunnelStand, zielVon,
} from '../../lib/funnel';
import './buchung.css';

const datum = (iso: string) => new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
const Fehler = ({ text }: { text: string }) => (text ? <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{text}</p> : null);

function useStandSetzen() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: FUNNEL_KEY });
}

/**
 * Paketwahl (Marko, 16.12.2026: „alle einzeln lassen, weil jedes Paket aufklappbar“): Die drei Pakete stehen immer
 * einzeln untereinander. Jedes klappt für sich auf und zeigt, was drin ist: beim Drüberfahren mit der Maus oder beim
 * Klick. Der Klick wählt das Paket zugleich und speichert sofort; das gewählte bleibt offen. Nach der Buchung fest.
 */
export function PaketZeile({ stand, titel = 'Dein Paket' }: { stand: FunnelStand; titel?: string }) {
  const neu = useStandSetzen();
  const [maus, setMaus] = useState<PaketKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const fest = !!stand.bestellung;

  const waehlen = async (key: PaketKey) => {
    if (stand.paket === key) return;
    setBusy(true); setFehler('');
    try { await paketWaehlen(key); await neu(); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  if (fest) {
    const p = paketVon(stand.paket);
    return (
      <div className="bu-zeile">
        <span><span className="ak-klein block">Dein Paket</span><span className="font-semibold">{p?.name}</span></span>
        {p && <span className="bu-preis">{euro(p.preis)}</span>}
      </div>
    );
  }
  return (
    <div>
      <fieldset className="bu-pakete" disabled={busy} onMouseLeave={() => setMaus(null)}>
        <legend className="ak-klein mb-2">{titel}</legend>
        {PAKETE.map((x) => {
          const gewaehlt = stand.paket === x.key;
          const offen = gewaehlt || maus === x.key;
          return (
            <label key={x.key} className="ak-option bu-paket" data-art={gewaehlt ? 'gewaehlt' : undefined} data-offen={offen ? 'ja' : undefined} onMouseEnter={() => setMaus(x.key)}>
              <input type="radio" name="paket" className="sr-only" checked={gewaehlt} onChange={() => void waehlen(x.key)} onFocus={() => setMaus(x.key)} />
              <span className="bu-paket-kopf">
                <span className="min-w-0 flex-1"><span className="block font-semibold">{x.name}</span><span className="ak-klein block">{x.satz}</span></span>
                <span className="bu-preis">{euro(x.preis)}</span>
                <ChevronDown className="bu-pfeil h-5 w-5" aria-hidden="true" />
              </span>
              {offen && (
                <ul className="bu-inhalt">
                  {x.davor && <li className="bu-davor">Alles aus „{x.davor}“, dazu:</li>}
                  {x.zeilen.map((z) => <li key={z}>{z}</li>)}
                </ul>
              )}
            </label>
          );
        })}
      </fieldset>
      <Fehler text={fehler} />
    </div>
  );
}

/** Bild 12 und 13: nach dem Anmelden an die eigene Stelle. Ein gemerktes Paket aus dem Knopf wird hier gespeichert. */
export function Weiter() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const { data: stand, isLoading, error, refetch } = useFunnelStand();
  const [bereit, setBereit] = useState(false);
  const [schonDabei, setSchonDabei] = useState(false);
  const lief = useRef(false);

  useEffect(() => {
    if (!stand || lief.current) return;
    lief.current = true;
    const gemerkt = paketGemerkt();
    paketVergessen();
    if (!gemerkt) { setBereit(true); return; }
    if (stand.bestellung) { setSchonDabei(true); setBereit(true); return; }
    if (stand.paket === gemerkt) { setBereit(true); return; }
    paketWaehlen(gemerkt).then(() => refetch()).catch(() => undefined).finally(() => setBereit(true));
  }, [stand, refetch]);

  if (error) {
    return <AcademyLayout><section className="ak-wrap ak-schmal ak-seite"><p className="ak-text" role="alert">Dein Stand konnte nicht geladen werden: {(error as Error).message}</p></section></AcademyLayout>;
  }
  if (!user || isLoading || !stand || !bereit) return <Laden />;

  if (schonDabei && stand.bestellung) {
    const p = paketVon(stand.bestellung.paket);
    return (
      <FunnelBlatt stufe={4} icon={Check} titel="Du bist schon dabei" text={<>Dein Paket: <b>{p?.name}</b>, gebucht am {datum(stand.bestellung.bestellt_at)}.</>}>
        <Link to="/dashboard" className="ak-knopf">Zum Lernweg <ArrowRight className="h-4 w-4" /></Link>
      </FunnelBlatt>
    );
  }
  const next = params.get('next');
  return <Navigate to={next && next.startsWith('/') && !next.startsWith('//') ? next : zielVon(stand)} replace />;
}

/** Paket gleich nach dem Check (16.12.2026): gewählt wird vor dem Warten, bezahlt erst nach der Zusage. */
export function PaketWahl() {
  const { data: stand, isLoading } = useFunnelStand();
  if (isLoading || !stand) return <Laden />;
  if (stand.bestellung) return <Navigate to="/gebucht" replace />;
  if (!stand.bewerbung || stand.bewerbung === 'entwurf') return <Navigate to="/bewerbung" replace />;
  const zugesagt = stand.bewerbung === 'zugesagt';
  const ziel = zugesagt ? bezahlZiel(stand) : '/dashboard';
  const knopf = <>{zugesagt ? 'Weiter zum Bezahlen' : 'Weiter in die Akademie'} <ArrowRight className="h-4 w-4" /></>;
  return (
    <FunnelBlatt stufe={2} icon={Package} titel="Wähl dein Paket"
      text={zugesagt ? 'Bezahlt wird im nächsten Schritt.' : 'Bezahlt wird erst nach unserer Zusage. Bis dahin kannst du das Paket noch ändern.'}>
      <PaketZeile stand={stand} titel="Drei Wege, derselbe Abschluss" />
      <div className="fb-aktion">
        {stand.paket
          ? <Link to={ziel} className="ak-knopf">{knopf}</Link>
          : <button type="button" className="ak-knopf" disabled>{knopf}</button>}
        <Link to="/rueckzahlung" className="ak-link">So bekommst du die Gebühr zurück</Link>
      </div>
    </FunnelBlatt>
  );
}

/** Bild 7a: Zusage. Wird von der Seite „Dein Platz“ (W13) gezeigt, solange nicht gebucht ist. */
export function Zusage({ begruendung, entschiedenAm }: { begruendung: string | null; entschiedenAm: string | null }) {
  const { data: stand, isLoading } = useFunnelStand();
  if (isLoading || !stand) return null;
  return (
    <>
      {entschiedenAm && <p className="ak-klein m-0">Bescheid vom {datum(entschiedenAm)}</p>}
      <h1 className="ak-h1 mt-2">Du bist dabei.</h1>
      {begruendung && (
        <div className="pl-zitat mt-6">
          <p className="ak-klein m-0">Aus unserer Begründung</p>
          <p className="mt-1 mb-0">{begruendung}</p>
        </div>
      )}
      {/* Das Paket ist seit dem Check gewählt (PaketWahl) und lässt sich hier bis zum Bezahlen noch ändern. */}
      <div className="mt-8"><PaketZeile stand={stand} titel={stand.paket ? 'Dein Paket' : 'Wähl dein Paket'} /></div>
      <p className="ak-klein mt-3 mb-0">Die Zusage läuft nicht ab. Die Akademie öffnet sich, sobald du bezahlt hast.</p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        {stand.paket ? (
          <Link to={bezahlZiel(stand)} className="ak-knopf">
            Jetzt bezahlen <ArrowRight className="h-4 w-4" />
          </Link>
        ) : (
          <button type="button" className="ak-knopf" disabled>Jetzt bezahlen <ArrowRight className="h-4 w-4" /></button>
        )}
        <Link to="/rueckzahlung" className="ak-link">So bekommst du die Gebühr zurück</Link>
      </div>
    </>
  );
}

/** Bild 8: Rückzahlung auf eigener Seite (Vorbilder: BloomTech, Springboard). Immer mit voller Bedingung. */
export function Rueckzahlung() {
  const { data: stand, isLoading } = useFunnelStand();
  const neu = useStandSetzen();
  const navigate = useNavigate();
  const [gelesen, setGelesen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  if (isLoading || !stand) return <Laden />;
  const kannBuchen = stand.bewerbung === 'zugesagt' && !stand.bestellung;
  const schon = stand.rueckzahlung_gelesen;

  const weiter = async () => {
    if (!schon && !gelesen) { setFehler('Setz bitte erst das Häkchen.'); return; }
    setBusy(true); setFehler('');
    try { if (!schon) { await rueckzahlungGelesen(); await neu(); } navigate('/buchen'); } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <FunnelBlatt stufe={kannBuchen ? 3 : 2} icon={RotateCcw} titel="So bekommst du die Gebühr zurück" zurueck={kannBuchen ? undefined : { text: 'Zurück', zu: '/weiter' }}>
        <ol className="bu-liste">
          <li className="bu-zeile bu-schritt"><span className="bu-nr" aria-hidden="true">1</span><span className="flex-1">Du schließt die Akademie ab.</span></li>
          <li className="bu-zeile bu-schritt"><span className="bu-nr" aria-hidden="true">2</span><span className="flex-1">Deine erste Einstellung über Matchunt kommt in {OFFEN.rueckzahlungFrist} zustande.</span></li>
          <li className="bu-zeile bu-schritt"><span className="bu-nr" aria-hidden="true">3</span><span className="flex-1">Wir zahlen dir die Gebühr deines Pakets zurück.</span></li>
        </ol>
        <p className="bu-offen mt-6 mb-0">{OFFEN.rueckzahlungBedingung}</p>

        {kannBuchen ? (
          <>
            {!schon && (
              <label className="bu-haken mt-8">
                <input type="checkbox" checked={gelesen} onChange={(e) => { setGelesen(e.target.checked); setFehler(''); }} />
                <span>Ich habe die Bedingung gelesen.</span>
              </label>
            )}
            <Fehler text={fehler} />
            <button type="button" className="ak-knopf mt-6" disabled={busy} onClick={() => void weiter()}>
              {busy ? 'Einen Moment …' : <>Weiter zum Bezahlen <ArrowRight className="h-4 w-4" /></>}
            </button>
          </>
        ) : (
          <div className="fb-aktion"><Link to="/weiter" className="ak-link">Zurück</Link></div>
        )}
    </FunnelBlatt>
  );
}

/** Bild 9: Buchen. ◆ Zahlung und Rechtstexte sind offen; bis dahin wird nichts abgebucht. */
export function Buchen() {
  const { user } = useAuth();
  const { data: stand, isLoading } = useFunnelStand();
  const neu = useStandSetzen();
  const navigate = useNavigate();
  const [a, setA] = useState({ name: typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '', strasse: '', plz: '', ort: '' });
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  // Gutschein (16.12.2026): deckt die ganze Gebühr. Dann fallen Adresse und Zahlung weg, es bleibt das Häkchen.
  const [gsCode, setGsCode] = useState(() => gutscheinGemerkt() ?? '');
  const [gs, setGs] = useState<{ code: string } | null>(null);
  const [gsFehler, setGsFehler] = useState('');
  const [gsBusy, setGsBusy] = useState(false);
  const [gsAuf, setGsAuf] = useState(() => !!gutscheinGemerkt());
  const kannEinloesen = stand?.bewerbung === 'zugesagt' && !stand.bestellung && !!stand.paket;
  const einloesen = async (roh: string) => {
    const code = roh.trim().toUpperCase();
    if (!code) { setGsFehler('Trag einen Code ein.'); return; }
    setGsBusy(true); setGsFehler('');
    try {
      const r = await gutscheinPruefen(code);
      if (r.ok && r.code) { setGs({ code: r.code }); gutscheinMerken(r.code); setFehler(''); } else { setGs(null); setGsFehler(r.grund ?? 'Dieser Code gilt nicht.'); }
    } catch (e) { setGs(null); setGsFehler((e as Error).message); } finally { setGsBusy(false); }
  };
  // Ein Code aus dem Link wird gleich geprüft; nach einem Paketwechsel noch einmal (ein Code kann nur für ein Paket gelten).
  const paketJetzt = stand?.paket ?? null;
  useEffect(() => {
    const code = gs?.code ?? gutscheinGemerkt();
    if (kannEinloesen && code) void einloesen(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kannEinloesen, paketJetzt]);

  if (isLoading || !stand) return <Laden />;
  if (stand.bestellung) return <Navigate to="/gebucht" replace />;
  if (stand.bewerbung !== 'zugesagt') return <Navigate to="/weiter" replace />;
  if (!stand.paket) return <Navigate to="/paket" replace />;
  // Mit Gutschein ohne die Seite „Rückzahlung“. Fällt der Gutschein weg (entfernt oder ungültig), führt der Weg wieder dorthin.
  if (!stand.rueckzahlung_gelesen && !gs && !gutscheinGemerkt()) return <Navigate to="/rueckzahlung" replace />;
  const p = paketVon(stand.paket);
  const feld = (k: keyof typeof a) => ({ value: a[k], onChange: (e: ChangeEvent<HTMLInputElement>) => { setA((v) => ({ ...v, [k]: e.target.value })); setFehler(''); } });

  const bestellen = async (e: FormEvent) => {
    e.preventDefault();
    if (!p) { setFehler('Wähl zuerst dein Paket.'); return; }
    if (!gs && !stand.rueckzahlung_gelesen) { gutscheinVergessen(); navigate('/rueckzahlung'); return; }
    if (!ok) { setFehler('Setz bitte erst das Häkchen.'); return; }
    setBusy(true); setFehler('');
    try {
      if (gs) { await buchenMitGutschein(gs.code); gutscheinVergessen(); } else { await buchen(a); }
      await neu(); navigate('/gebucht', { replace: true });
    } catch (err) { setFehler((err as Error).message); } finally { setBusy(false); }
  };

  return (
    <FunnelBlatt stufe={3} icon={gs ? Ticket : CreditCard} titel={gs ? 'Gutschein einlösen' : 'Bezahlen'}
      text={gs ? 'Dein Gutschein deckt das ganze Paket.' : undefined}>
        {!gs && <p className="bu-test mt-0 mb-6">Test-Stand: Zahlung und Rechtstexte sind noch offen. Es wird nichts abgebucht.</p>}

        <form onSubmit={bestellen} noValidate>
          <PaketZeile stand={stand} />

          <div className="mt-6">
            {gs ? (
              <div className="bu-zeile bu-gutschein">
                <span><span className="ak-klein block">Gutschein</span><span className="font-semibold">{gs.code}</span></span>
                <button type="button" className="ak-link" onClick={() => { setGs(null); setGsCode(''); gutscheinVergessen(); }}>Entfernen</button>
              </div>
            ) : gsAuf ? (
              <div>
                <label htmlFor="bu-gutschein" className="font-semibold">Gutscheincode</label>
                <div className="bu-gs-reihe mt-2">
                  <input id="bu-gutschein" className="ak-feld" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={gsCode}
                    onChange={(e) => { setGsCode(e.target.value); setGsFehler(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void einloesen(gsCode); } }} />
                  <button type="button" className="ak-knopf-rand" disabled={gsBusy} onClick={() => void einloesen(gsCode)}>{gsBusy ? 'Einen Moment …' : 'Einlösen'}</button>
                </div>
                <Fehler text={gsFehler} />
              </div>
            ) : (
              <p className="fb-mitte m-0"><button type="button" className="ak-link" onClick={() => setGsAuf(true)}>Ich habe einen Gutscheincode</button></p>
            )}
          </div>

          {!gs && <>
          <h2 className="ak-h3 mt-10">Rechnungsadresse</h2>
          <div className="bu-felder mt-4">
            <div><label htmlFor="bu-name" className="font-semibold">Vor- und Nachname</label><input id="bu-name" className="ak-feld mt-2" autoComplete="name" {...feld('name')} /></div>
            <div><label htmlFor="bu-strasse" className="font-semibold">Straße und Hausnummer</label><input id="bu-strasse" className="ak-feld mt-2" autoComplete="street-address" {...feld('strasse')} /></div>
            <div className="bu-zwei">
              <div><label htmlFor="bu-plz" className="font-semibold">PLZ</label><input id="bu-plz" className="ak-feld mt-2" inputMode="numeric" autoComplete="postal-code" {...feld('plz')} /></div>
              <div><label htmlFor="bu-ort" className="font-semibold">Ort</label><input id="bu-ort" className="ak-feld mt-2" autoComplete="address-level2" {...feld('ort')} /></div>
            </div>
          </div>

          <h2 className="ak-h3 mt-10">Zahlung</h2>
          <p className="bu-offen mt-4 mb-0">{OFFEN.zahlart}</p>
          </>}

          <label className="bu-haken mt-8">
            <input type="checkbox" checked={ok} onChange={(e) => { setOk(e.target.checked); setFehler(''); }} />
            <span>{OFFEN.agb}</span>
          </label>

          {gs && p ? (
            <>
              <div className="bu-summe bu-leise"><span>{p.name}</span><span className="bu-preis">{euro(p.preis)}</span></div>
              <div className="bu-posten"><span>Gutschein {gs.code}</span><span className="bu-preis">−{euro(p.preis)}</span></div>
              <div className="bu-posten bu-fett"><span>Zu zahlen</span><span>nichts</span></div>
            </>
          ) : (
            <div className="bu-summe"><span>Summe, einmal</span><span className="bu-preis">{p ? euro(p.preis) : '–'}</span></div>
          )}
          <Fehler text={fehler} />
          <button type="submit" className="ak-knopf mt-6" disabled={busy}>{busy ? 'Wird gebucht …' : gs ? 'Akademie starten' : 'Zahlungspflichtig bestellen'}</button>
          {!gs && <p className="ak-klein fb-mitte mt-4 mb-0"><Link to="/rueckzahlung" className="ak-link">So bekommst du die Gebühr zurück</Link></p>}
        </form>
    </FunnelBlatt>
  );
}

/** Bild 10: Bestätigung. */
export function Gebucht() {
  const { user } = useAuth();
  const { data: stand, isLoading } = useFunnelStand();
  if (isLoading || !stand) return <Laden />;
  if (!stand.bestellung) return <Navigate to="/weiter" replace />;
  const p = paketVon(stand.bestellung.paket);
  return (
    <FunnelBlatt stufe={4} icon={Check} titel="Willkommen in der Akademie" text="Deine Buchung ist da.">
        <ul className="bu-liste">
          <li className="bu-zeile"><span><span className="ak-klein block">Dein Paket</span><span className="font-semibold">{p?.name}</span></span><span className="bu-preis">{stand.bestellung.gutschein ? 'mit Gutschein' : euro(stand.bestellung.preis_cent / 100)}</span></li>
          <li className="bu-zeile"><span><span className="ak-klein block">Gebucht am</span><span className="font-semibold">{datum(stand.bestellung.bestellt_at)}</span></span></li>
        </ul>
        {/* ◆ Rechnung und Bestätigungs-Mail sind noch nicht gebaut (Rechnungsnummern, Absender offen). */}
        {!stand.bestellung.gutschein && <p className="bu-offen mt-6 mb-0">{OFFEN.rechnung} {user?.email}</p>}
        {stand.bestellung.paket === 'mentor' && <p className="bu-offen mt-4 mb-0">{OFFEN.mentor}</p>}
        <div className="fb-aktion">
          <Link to="/start" className="ak-knopf">Zu deinem Start <ArrowRight className="h-4 w-4" /></Link>
          {WEBSITE_AKADEMIE && <a href={WEBSITE_AKADEMIE} className="ak-link">Zur Akademie-Seite</a>}
        </div>
    </FunnelBlatt>
  );
}
