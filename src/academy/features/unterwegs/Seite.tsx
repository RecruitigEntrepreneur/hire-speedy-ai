import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Headphones, Pause, Play, SkipBack, SkipForward, WifiOff } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout } from '../../components/AcademyLayout';
import { RichText } from '../../components/RichText';
import { entfernen, kb, useGespeichert, type Gespeichert } from './speicher';
import { useSatzweise, zerlegen } from './hoeren';
import './unterwegs.css';

// W24 · Am Handy: offline lesen und hören. Vorbilder (AKADEMIE_UX_KNIFFE.md L3): MasterClass (nur hören),
// Pocket und Readwise (offline lesen). Alles auf dieser Seite kommt aus dem Speicher des Geräts (IndexedDB),
// nicht aus dem Netz. Ein Service Worker, mit dem die App ganz ohne Netz startet, folgt.

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const an = () => setOnline(true);
    const aus = () => setOnline(false);
    window.addEventListener('online', an);
    window.addEventListener('offline', aus);
    return () => { window.removeEventListener('online', an); window.removeEventListener('offline', aus); };
  }, []);
  return online;
}

const datum = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });

export default function Seite() {
  const { user } = useAuth();
  const { liste, fehler } = useGespeichert(user?.id);
  const [params, setParams] = useSearchParams();
  const online = useOnline();
  const gewaehlt = liste?.find((g) => g.id === params.get('thema')) ?? null;
  const summe = (liste ?? []).reduce((s, g) => s + g.bytes, 0);

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        {gewaehlt ? (
          <Leser eintrag={gewaehlt} onZurueck={() => setParams({})} />
        ) : (
          <>
            <p className="ak-dach">Unterwegs</p>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
              <h1 className="ak-h1">Auf dem Gerät gespeichert</h1>
              {!online && <span className="ak-chip"><WifiOff className="h-3.5 w-3.5" aria-hidden="true" /> ohne Netz</span>}
            </div>
            <p className="ak-text ak-leise mt-4">
              Gespeicherte Themen lesen und hören geht ohne Netz, solange die Akademie geöffnet ist. Die App ganz ohne Netz zu starten, folgt.
            </p>

            {fehler && <p className="ak-rueck" role="alert">{fehler}</p>}

            {liste === null ? (
              <p className="ak-klein mt-8">Wird geladen …</p>
            ) : liste.length === 0 ? (
              <div className="ak-karte mt-10 p-6">
                <p className="m-0 font-semibold">Noch nichts gespeichert</p>
                <p className="ak-klein mt-1">Öffne ein Thema und tipp auf „Für unterwegs speichern“.</p>
                <Link to="/dashboard" className="ak-knopf-rand mt-5">Zum Lernweg</Link>
              </div>
            ) : (
              <>
                <p className="ak-klein ak-zahl mt-10 mb-0">{liste.length} {liste.length === 1 ? 'Thema' : 'Themen'} · zusammen {kb(summe)}</p>
                <ul className="ak-liste mt-2">
                  {liste.map((g) => (
                    <li key={g.id} className="ak-zeile grid-cols-[minmax(0,1fr)_auto]">
                      <Link to={`?thema=${g.id}`} className="unterwegs-eintrag">
                        <span className="ak-zeile-titel">{g.nummer ? `${g.nummer} ` : ''}{g.titel}</span>
                        <span className="ak-klein ak-zahl block">{kb(g.bytes)} · gespeichert am {datum(g.gespeichert_am)}{g.vorlage_body ? ' · mit Vorlage' : ''}</span>
                      </Link>
                      <button type="button" className="unterwegs-weg" onClick={() => entfernen(g.id)} aria-label={`${g.titel} vom Gerät entfernen`}>
                        entfernen
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>
    </AcademyLayout>
  );
}

function Leser({ eintrag, onZurueck }: { eintrag: Gespeichert; onZurueck: () => void }) {
  const [hoeren, setHoeren] = useState(false);
  const absaetze = useMemo(() => zerlegen(`${eintrag.titel}\n\n${eintrag.body}`), [eintrag]);
  const saetze = useMemo(() => absaetze.flat(), [absaetze]);
  const s = useSatzweise(saetze);
  const textRef = useRef<HTMLDivElement>(null);

  // Der aktuelle Satz bleibt im Blick
  useEffect(() => {
    if (!hoeren) return;
    const el = textRef.current?.querySelector<HTMLElement>(`[data-satz="${s.index}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > window.innerHeight - 140) {
      const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'center', behavior: ruhig ? 'auto' : 'smooth' });
    }
  }, [s.index, hoeren]);

  let nr = -1;
  return (
    <>
      <button type="button" className="ak-zurueck unterwegs-zurueck" onClick={() => { s.anhalten(); onZurueck(); }}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Gespeicherte Themen
      </button>
      <p className="ak-dach mt-6">{eintrag.nummer ? `Thema ${eintrag.nummer} · ` : ''}vom Gerät, ohne Netz</p>
      <h1 className="ak-h1 mt-2" style={{ fontSize: 'clamp(30px, 3.6vw, 44px)' }}>{eintrag.titel}</h1>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Ansicht">
        <button type="button" className="unterwegs-modus" aria-pressed={!hoeren} onClick={() => { s.anhalten(); setHoeren(false); }}>
          <BookOpen className="h-4 w-4" aria-hidden="true" /> Lesen
        </button>
        {s.geht && (
          <button type="button" className="unterwegs-modus" aria-pressed={hoeren} onClick={() => setHoeren(true)}>
            <Headphones className="h-4 w-4" aria-hidden="true" /> Nur hören
          </button>
        )}
      </div>
      {!s.geht && <p className="ak-klein mt-3">Dieser Browser kann nicht vorlesen.</p>}

      {!hoeren ? (
        <div className="mt-8">
          <RichText text={eintrag.body} />
          {eintrag.vorlage_body && (
            <div className="mt-12">
              <h2 className="ak-h2">{eintrag.vorlage_title ?? 'Vorlage'}</h2>
              <div className="ak-karte mt-5 p-6"><RichText text={eintrag.vorlage_body} className="text-[16px]" /></div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div ref={textRef} className="unterwegs-hoertext mt-8">
            {absaetze.map((a, ai) => (
              <p key={ai}>
                {a.map((satz) => {
                  nr += 1;
                  const i = nr;
                  return (
                    <span key={i} data-satz={i} className="unterwegs-satz" data-jetzt={i === s.index} onClick={() => s.gehe(i)}>
                      {satz}{' '}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
          <div className="unterwegs-spieler" role="group" aria-label="Vorlesen">
            <div className="ak-balken" aria-hidden="true"><i style={{ ['--wert' as string]: (s.index + 1) / Math.max(1, saetze.length) }} /></div>
            <div className="unterwegs-tasten">
              <span className="ak-klein ak-zahl unterwegs-stand" aria-live="off">Satz {s.index + 1} von {saetze.length}</span>
              <button type="button" className="unterwegs-rund" onClick={s.zurueck} disabled={s.index === 0} aria-label="Satz zurück">
                <SkipBack className="h-5 w-5" aria-hidden="true" />
              </button>
              <button type="button" className="unterwegs-rund unterwegs-rund-gross" onClick={s.umschalten} aria-label={s.spielt ? 'Anhalten' : 'Vorlesen'}>
                {s.spielt ? <Pause className="h-6 w-6" aria-hidden="true" /> : <Play className="h-6 w-6" aria-hidden="true" />}
              </button>
              <button type="button" className="unterwegs-rund" onClick={s.vor} disabled={s.index >= saetze.length - 1} aria-label="Satz vor">
                <SkipForward className="h-5 w-5" aria-hidden="true" />
              </button>
              <span className="unterwegs-stand" aria-hidden="true" />
            </div>
          </div>
        </>
      )}
    </>
  );
}
