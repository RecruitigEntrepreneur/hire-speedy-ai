import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout, Laden } from '../../components/AcademyLayout';
import {
  ANZAHL_FIRMEN, Angaben, Aufgaben, SCHRITTE, Status, angabenFertig, aufgabenFertig, einreichen, entwurfSpeichern, firmenFertig, leereAngaben,
  leereAufgaben, naechsterSchritt, terminBuchen, terminLang, useBewerbung, useSlots, uhrzeit,
} from './daten';
import { SchrittAbsenden, SchrittAngaben, SchrittAufgaben, SchrittGespraech } from './Schritte';
import { CHECK_GESPRAECH, GESPRAECH, OFFEN } from '../../lib/funnel';
import { CheckSeite } from './Check';
import './eignung.css';

// W12 Eignungscheck. Vorbilder: YC (Statusleiste), Stripe und Check-U (später weitermachen, Entwurf
// speichert sich), Calendly (Gespräch buchen erst nach den Aufgaben). Die Aufgaben werden nicht
// automatisch bewertet; über die Zulassung zur Ausbildung entscheidet ein Mensch (EU AI Act Anh. III Nr. 3).

type Speichern = 'ruhe' | 'laeuft' | 'fehler';

export default function Seite() {
  return CHECK_GESPRAECH ? <CheckSeite /> : <AlteSeite />;
}

function AlteSeite() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: bewerbung, isLoading, error } = useBewerbung();
  const { data: slots, refetch: slotsNeu } = useSlots();
  const [params, setParams] = useSearchParams();

  const [angaben, setAngaben] = useState<Angaben | null>(null);
  const [aufgaben, setAufgaben] = useState<Aufgaben | null>(null);
  const [status, setStatus] = useState<Status>('entwurf');
  const [slotId, setSlotId] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState<Date | null>(null);
  const [speichern, setSpeichern] = useState<Speichern>('ruhe');
  const [bucht, setBucht] = useState<string | null>(null);
  const [buchFehler, setBuchFehler] = useState('');
  const [sendet, setSendet] = useState(false);
  const [sendFehler, setSendFehler] = useState('');

  // Entwurf: entprellt speichern, nacheinander, beim Verlassen sofort.
  const bearbeitet = useRef(false);
  const hatZeile = useRef(false);
  const offen = useRef<{ angaben: Angaben; aufgaben: Aufgaben } | null>(null);
  const timer = useRef<number>();
  const kette = useRef<Promise<void>>(Promise.resolve());

  // Einmal aus der Datenbank übernehmen (bei einem Ladefehler nie mit leeren Feldern überschreiben).
  useEffect(() => {
    if (isLoading || error || angaben) return;
    const a = bewerbung?.angaben ?? leereAngaben();
    const t = bewerbung?.aufgaben ?? leereAufgaben();
    setAngaben(a);
    setAufgaben(t);
    setStatus(bewerbung?.status ?? 'entwurf');
    setSlotId(bewerbung?.slot_id ?? null);
    hatZeile.current = !!bewerbung;
    if (bewerbung) setGespeichert(new Date(bewerbung.updated_at));
    if (!params.get('schritt')) {
      const start = naechsterSchritt(a, t);
      setParams({ schritt: String(start) }, { replace: true });
    }
  }, [isLoading, error, bewerbung, angaben, params, setParams]);

  const sichern = useCallback(() => {
    const daten = offen.current;
    if (!daten || !user) return kette.current;
    offen.current = null;
    setSpeichern('laeuft');
    kette.current = kette.current.then(async () => {
      try {
        await entwurfSpeichern(user.id, !hatZeile.current, daten.angaben, daten.aufgaben);
        hatZeile.current = true;
        setGespeichert(new Date());
        setSpeichern(offen.current ? 'laeuft' : 'ruhe');
      } catch {
        // Nicht verloren: beim nächsten Versuch geht derselbe Stand mit.
        offen.current = offen.current ?? daten;
        setSpeichern('fehler');
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => { void sichernRef.current(); }, 5000);
      }
    });
    return kette.current;
  }, [user]);
  const sichernRef = useRef(sichern);
  sichernRef.current = sichern;

  const jetztSichern = useCallback(async () => {
    window.clearTimeout(timer.current);
    await sichernRef.current();
    await kette.current;
  }, []);

  useEffect(() => {
    if (!bearbeitet.current || !angaben || !aufgaben) return;
    offen.current = { angaben, aufgaben };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void sichernRef.current(); }, 800);
  }, [angaben, aufgaben]);

  useEffect(() => {
    const weg = () => { if (document.visibilityState === 'hidden') { window.clearTimeout(timer.current); void sichernRef.current(); } };
    document.addEventListener('visibilitychange', weg);
    return () => {
      document.removeEventListener('visibilitychange', weg);
      window.clearTimeout(timer.current);
      void sichernRef.current();
    };
  }, []);

  if (error) {
    return (
      <AcademyLayout>
        <section className="ak-wrap ak-schmal ak-seite">
          <p className="ak-dach">Eignungscheck</p>
          <p className="ak-text mt-4" role="alert">Deine Bewerbung konnte nicht geladen werden: {(error as Error).message}</p>
        </section>
      </AcademyLayout>
    );
  }
  if (isLoading || !angaben || !aufgaben) return <Laden />;

  const gesperrt = status !== 'entwurf';
  const s1 = angabenFertig(angaben);
  const s2 = aufgabenFertig(aufgaben);
  const s3 = status !== 'entwurf';
  const fertig = [s1, s2, s3];
  const p = Number(params.get('schritt'));
  const schritt = p === 1 || p === 2 || p === 3 ? p : 1;
  const gehe = (n: number) => { setParams({ schritt: String(n) }); window.scrollTo(0, 0); };

  const aendereAngaben = (x: Partial<Angaben>) => { if (gesperrt) return; bearbeitet.current = true; setAngaben((v) => ({ ...(v as Angaben), ...x })); };
  const aendereAufgaben = (x: Partial<Aufgaben>) => { if (gesperrt) return; bearbeitet.current = true; setAufgaben((v) => ({ ...(v as Aufgaben), ...x })); };

  const meinSlot = slots?.find((s) => s.id === slotId) ?? null;
  const darfTermin = status === 'entwurf' || status === 'eingereicht';
  const fehlt = [
    !s1 && 'deine Angaben',
    !aufgaben.ansprache.trim() && 'Aufgabe 1',
    firmenFertig(aufgaben) < ANZAHL_FIRMEN && 'Aufgabe 2',
    !aufgaben.telefonat_erledigt && 'Aufgabe 3',
    GESPRAECH && !meinSlot && 'ein Termin',
  ].filter((x): x is string => !!x);

  const neuLaden = () => {
    qc.invalidateQueries({ queryKey: ['academy', 'bewerbung'] });
    qc.invalidateQueries({ queryKey: ['academy', 'platz'] });
  };

  const buchen = async (id: string) => {
    setBucht(id); setBuchFehler('');
    try {
      await jetztSichern();
      const r = await terminBuchen(id);
      setSlotId(r.slot_id);
      await slotsNeu();
      neuLaden();
    } catch (e) {
      setBuchFehler((e as Error).message);
      void slotsNeu();
    } finally { setBucht(null); }
  };

  const absenden = async () => {
    setSendet(true); setSendFehler('');
    try {
      await jetztSichern();
      const r = await einreichen();
      setStatus(r.status);
      neuLaden();
      window.scrollTo(0, 0);
    } catch (e) { setSendFehler((e as Error).message); } finally { setSendet(false); }
  };

  const speicherText = status !== 'entwurf'
    ? null
    : speichern === 'laeuft' ? 'Wird gespeichert …'
      : speichern === 'fehler' ? 'Gerade nicht gespeichert. Wir versuchen es gleich noch einmal.'
        : gespeichert ? `Entwurf gespeichert, ${uhrzeit(gespeichert)}` : 'Dein Entwurf speichert sich von selbst.';

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-seite">
        <p className="ak-dach">Eignungscheck</p>
        <h1 className="ak-h1 mt-2">Deine Bewerbung</h1>
        <p className="ak-text ak-leise mt-4">{GESPRAECH ? 'Drei Schritte: deine Angaben, drei kleine Aufgaben, ein kurzes Gespräch.' : 'Deine Angaben, drei kleine Aufgaben, absenden.'} Du kannst jederzeit pausieren.</p>

        {(status === 'eingereicht' || status === 'gespraech_gebucht') && (
          <div className="ak-rahmen mt-8 p-5" role="status">
            <p className="m-0 font-semibold">Eingereicht.</p>
            <p className="mt-1 mb-0">
              {GESPRAECH
                ? `${meinSlot ? `Dein Gespräch: ${terminLang(meinSlot.starts_at)}. ` : ''}Danach entscheidet ein Mensch und sagt dir Bescheid.`
                : `${OFFEN.leser} liest deine Aufgaben. Du bekommst die Antwort bis ${OFFEN.antwortFrist} per E-Mail.`}
            </p>
            <Link to="/platz" className="ak-link mt-3">Stand deiner Bewerbung <ArrowRight className="h-4 w-4" /></Link>
          </div>
        )}
        {(status === 'zugesagt' || status === 'noch_nicht') && (
          <div className="ak-rahmen mt-8 flex flex-wrap items-center justify-between gap-3 p-5" role="status">
            <p className="m-0 font-semibold">Dein Bescheid ist da.</p>
            <Link to="/platz" className="ak-knopf">Bescheid ansehen <ArrowRight className="h-4 w-4" /></Link>
          </div>
        )}

        <div className="eg-raster mt-10">
          <div className="min-w-0">
            <ol className="eg-schritte" aria-label="Schritte">
              {SCHRITTE.map((text, i) => {
                const n = i + 1;
                return (
                  <li key={text}>
                    <button type="button" className="eg-schritt" aria-current={schritt === n ? 'step' : undefined} onClick={() => gehe(n)}>
                      <span className="ak-nr" data-art={fertig[i] ? 'fertig' : schritt === n ? 'offen' : undefined} aria-hidden="true">
                        {fertig[i] ? <Check strokeWidth={2.5} /> : n}
                      </span>
                      <span>{text}<span className="sr-only">{fertig[i] ? ', erledigt' : ''}</span></span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {speicherText && <p className="ak-klein mt-3 mb-0" aria-live="polite">{speicherText}</p>}

            <div className="mt-6">
              {schritt === 1 && (
                <SchrittAngaben angaben={angaben} aendern={aendereAngaben} gesperrt={gesperrt} weiter={() => gehe(2)} />
              )}
              {schritt === 2 && (
                <SchrittAufgaben aufgaben={aufgaben} aendern={aendereAufgaben} gesperrt={gesperrt} weiter={() => gehe(3)} />
              )}
              {schritt === 3 && !GESPRAECH && (
                <SchrittAbsenden
                  fehlt={fehlt}
                  zuSchritt={gehe}
                  ersterOffenerSchritt={!s1 ? 1 : 2}
                  status={status}
                  sendet={sendet}
                  absenden={absenden}
                  sendFehler={sendFehler}
                />
              )}
              {schritt === 3 && GESPRAECH && (
                <SchrittGespraech
                  slots={slots ?? []}
                  slotId={slotId}
                  vorbereitet={s1 && s2}
                  fehlt={fehlt}
                  zuSchritt={gehe}
                  ersterOffenerSchritt={s1 ? 2 : 1}
                  darfTermin={darfTermin}
                  bucht={bucht}
                  buchen={buchen}
                  buchFehler={buchFehler}
                  status={status}
                  sendet={sendet}
                  absenden={absenden}
                  sendFehler={sendFehler}
                />
              )}
            </div>
          </div>

          <aside className="eg-seite grid gap-4">
            <div className="ak-karte p-5">
              <h2 className="ak-h3">Wer entscheidet?</h2>
              <p className="mt-2 mb-0">Ein Mensch aus unserem Team. Du bekommst Ja oder Noch nicht, mit Begründung.</p>
            </div>
            <div className="ak-rahmen p-5">
              <p className="m-0 font-semibold">So lange dauert es</p>
              <p className="ak-klein mt-1 mb-0">Etwa eine Stunde für Angaben und Aufgaben.{GESPRAECH ? ' Dazu 15 Minuten Gespräch per Teams.' : ''}</p>
            </div>
          </aside>
        </div>
      </section>
    </AcademyLayout>
  );
}
