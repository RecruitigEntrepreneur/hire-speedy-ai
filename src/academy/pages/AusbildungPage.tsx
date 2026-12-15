import { Suspense, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Check, ChevronRight, Flag, Lock, PlayCircle, Sun } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { AcademyLayout, Laden } from '../components/AcademyLayout';
import { HeldKachel, HeuteZeile, Kachel, KachelFarbe, KachelGeruest, StandZeile, WocheKopf } from '../components/Bento';
import { FARBE_VON } from '../components/AcademyLayout';
import { CourseState, ModuleState, nextStep, useCourseState, useReviewToday, wannWieder } from '../lib/ausbildung';
import { useMeineGruppe } from '../lib/gruppe';
import { FEATURES, featureAn } from '../features';

// Lernweg als Übersicht im Bento-Stil (W26, V2, freigegeben am 12.12.2026).
// Aufbau: Kopf mit Datum und Woche · A große Kachel (Phase oder „Weiter“) · B Heute · C Diese Woche ·
// Kacheln der Funktionen · G Dein Stand (ab Modul 2) · Weg zur Prüfung (wenn alle Module bestanden) · Lehrplan.
// Jede Funktion steuert ihre Teile über features/typen.ts bei; abgeschaltet verschwinden sie samt Platz.

const nachReihenfolge = <T extends { reihenfolge: number }>(a: T, b: T) => a.reihenfolge - b.reihenfolge;
const HELDEN = FEATURES.flatMap((f) => (f.held ? [{ key: f.key, farbe: FARBE_VON[f.bereich], ...f.held }] : [])).sort((a, b) => a.vorrang - b.vorrang);
const HEUTE = FEATURES.flatMap((f) => (f.heute ? [{ key: f.key, ...f.heute }] : [])).sort(nachReihenfolge);
const WOCHE = FEATURES.flatMap((f) => (f.woche ? [{ key: f.key, Termine: f.woche }] : []));
const KACHELN = FEATURES.flatMap((f) => (f.kachel ? [{ key: f.key, farbe: FARBE_VON[f.bereich], ...f.kachel }] : [])).sort(nachReihenfolge);
const STAND = FEATURES.flatMap((f) => (f.stand ? [{ key: f.key, ...f.stand }] : [])).sort(nachReihenfolge);
const PRUEFUNGSWEG = FEATURES.find((f) => f.pruefungsweg)?.pruefungsweg;

const db = supabase as unknown as { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

function gruss(jetzt = new Date()) {
  const h = jetzt.getHours();
  if (h >= 5 && h < 11) return 'Guten Morgen';
  if (h >= 11 && h < 18) return 'Guten Tag';
  return 'Guten Abend';
}

/** „Woche 2 von 6“ oder „Start am 9. Januar“, nur mit Gruppe */
function wocheText(starts?: string | null, ends?: string | null) {
  if (!starts) return null;
  const start = new Date(`${starts}T00:00:00`);
  const heute = new Date();
  if (heute < start) return `Start am ${start.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}`;
  const gesamt = ends ? Math.max(1, Math.round((new Date(`${ends}T00:00:00`).getTime() - start.getTime()) / (7 * 86_400_000))) : 6;
  const woche = Math.floor((heute.getTime() - start.getTime()) / (7 * 86_400_000)) + 1;
  return woche > gesamt ? null : `Woche ${woche} von ${gesamt}`;
}

/** Heute schon wiederholte Fragen (für die abgehakte Zeile in „Heute“) */
function useHeuteWiederholt() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'review', 'heute-erledigt', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const ab = new Date();
      ab.setHours(0, 0, 0, 0);
      const { count, error } = await db.from('academy_review_items').select('question_id', { count: 'exact', head: true }).gte('last_answered_at', ab.toISOString());
      if (error) throw error;
      return (count as number | null) ?? 0;
    },
  });
}

/** A · „Weiter“: das nächste Thema oder der nächste Modul-Test, rechts der Weg durchs Modul */
function Weiter({ state }: { state: CourseState }) {
  const step = nextStep(state);
  if (!step || step.kind === 'done') {
    return (
      <HeldKachel
        icon={Flag}
        bereich="Alle acht Module bestanden"
        titel="Als Nächstes kommt die Zulassung"
        text="Arbeitsprobe in 72 Stunden und Live-Prüfung mit zwei Prüfenden."
        knopf={featureAn('zulassung') ? { text: 'Zur Zulassung', to: '/zulassung' } : { text: 'Lehrplan ansehen', to: '#lehrplan' }}
      />
    );
  }
  const m = step.module;
  const naechstesModul = state.modules.find((x) => x.sort_order === m.sort_order + 1);
  const begonnen = state.modules.some((x) => x.lessons.some((l) => l.learned || l.quiz_done));
  const weg = (
    <>
      <p className="bn-bereich">Dein Weg in Modul {m.sort_order}</p>
      <ol className="bn-weg">
        {m.lessons.map((l) => {
          const jetzt = step.kind === 'lesson' && step.lesson.id === l.id;
          return (
            <li key={l.id}>
              <Link to={`/thema/${l.id}`} className="bn-vorne">
                <span className="bn-punkt" data-art={l.quiz_done ? 'fertig' : jetzt ? 'jetzt' : undefined} aria-hidden="true">{l.quiz_done && <Check strokeWidth={3} />}</span>
                <span className="bn-weg-text">{m.sort_order}.{l.sort_order} {l.title}</span>
                {jetzt && <span className="bn-leise">jetzt</span>}
                {l.quiz_done && <span className="sr-only">(bestanden)</span>}
              </Link>
            </li>
          );
        })}
        <li>
          <Link to={`/modul/${m.id}`} className="bn-vorne">
            <span className="bn-punkt" data-art={step.kind === 'test' ? 'jetzt' : undefined} aria-hidden="true" />
            <span className="bn-weg-text">Modul-Test · {m.test_question_count} Fragen</span>
            {step.kind === 'test' && <span className="bn-leise">jetzt</span>}
          </Link>
        </li>
      </ol>
      <p className="bn-meta bn-unten">{state.modules_passed} von {state.modules_total} Modulen bestanden</p>
    </>
  );
  if (step.kind === 'lesson') {
    const l = step.lesson;
    return (
      <HeldKachel
        icon={PlayCircle}
        bereich={`Weiter · Modul ${m.sort_order} · ${m.title}`}
        titel={`${m.sort_order}.${l.sort_order} ${l.title}`}
        text={`${l.duration_min ?? 8} Minuten lesen · ${l.quiz_total} Fragen`}
        ziel={l.learning_goal ? l.learning_goal.replace(/^Nach diesem Thema kannst du /, 'Danach kannst du ') : undefined}
        knopf={{ text: begonnen ? 'Weiterlernen' : 'Starten', to: `/thema/${l.id}` }}
        zweit={{ text: 'Modul ansehen', to: `/modul/${m.id}` }}
        rechts={weg}
      />
    );
  }
  return (
    <HeldKachel
      icon={PlayCircle}
      bereich={`Weiter · Modul ${m.sort_order} · ${m.title}`}
      titel={`Modul-Test: ${m.title}`}
      text={`${m.test_question_count} Fragen aus allen drei Themen · bestanden ab ${m.test_pass_pct} % · beliebig oft`}
      ziel={naechstesModul ? `Danach ist Modul ${naechstesModul.sort_order} offen: ${naechstesModul.title}.` : 'Danach hast du alle Module bestanden.'}
      knopf={{ text: 'Test starten', to: `/modul/${m.id}` }}
      rechts={weg}
    />
  );
}

/** B · Heute: Wiederholen aus dem Kurs, dazu die Zeilen der Funktionen */
function Heute() {
  const { data: review } = useReviewToday();
  const { data: erledigt } = useHeuteWiederholt();
  const faellig = review?.due_count ?? 0;
  const wiederholt = erledigt ?? 0;
  return (
    <section className="bn-kachel bn-heute">
      <h2 className="bn-bereich"><Sun className="h-4 w-4" aria-hidden="true" />Heute</h2>
      <ul className="bn-heute-liste">
        {faellig > 0 && (
          <HeuteZeile text={`${faellig} ${faellig === 1 ? 'Frage' : 'Fragen'} wiederholen`} meta={`${Math.max(1, Math.round(Math.min(faellig, 5) * 0.7))} Min`} to="/wiederholen" />
        )}
        {HEUTE.map(({ key, Zeilen }) => <Suspense key={key} fallback={null}><Zeilen /></Suspense>)}
        {faellig === 0 && wiederholt > 0 && <HeuteZeile text={`${wiederholt} ${wiederholt === 1 ? 'Frage' : 'Fragen'} wiederholt`} erledigt />}
      </ul>
      <p className="bn-leer bn-meta">
        Für heute ist alles erledigt.{review?.next_due_at ? ` Die nächsten Fragen kommen ${wannWieder(review.next_due_at)}.` : ''}
      </p>
      <p className="bn-meta bn-unten bn-heute-fuss">Erledigtes bleibt bis morgen abgehakt stehen.</p>
    </section>
  );
}

/** C · Diese Woche: Wochenleiste mit den Terminen der Funktionen */
function DieseWoche({ woche, mitGruppe }: { woche: string | null; mitGruppe: boolean }) {
  return (
    <section className="bn-kachel bn-gross bn-woche-kachel">
      <h2 className="bn-bereich"><CalendarDays className="h-4 w-4" aria-hidden="true" />Diese Woche{woche ? ` · ${woche}` : ''}</h2>
      <ol className="bn-woche">
        <WocheKopf />
        {WOCHE.map(({ key, Termine }) => <Suspense key={key} fallback={null}><Termine /></Suspense>)}
      </ol>
      <p className="bn-leer bn-meta">Diese Woche steht noch nichts an.{featureAn('start') && mitGruppe ? ' Leg in „Dein Start“ deine Lernblöcke fest.' : ''}</p>
      {featureAn('start') && mitGruppe && <Link to="/start" className="bn-aktion">Woche planen<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>}
    </section>
  );
}

/** G · Dein Stand: Module aus dem Kurs, dazu Fähigkeiten und Prüfung aus den Funktionen */
function Stand({ state }: { state: CourseState }) {
  return (
    <Kachel icon={Flag} bereich="Dein Stand" aktion={featureAn('zulassung') ? 'Weg zur Prüfung' : 'Lehrplan'} to={featureAn('zulassung') ? '/zulassung' : '#lehrplan'}>
      <div className="bn-stand">
        <StandZeile text={`${state.modules_passed} von ${state.modules_total} Modulen`} gesamt={state.modules_total} gefuellt={state.modules_passed} />
        {STAND.map(({ key, Zeile }) => <Suspense key={key} fallback={null}><Zeile /></Suspense>)}
      </div>
    </Kachel>
  );
}

function ModulZeile({ m }: { m: ModuleState }) {
  const done = m.lessons.filter((l) => l.quiz_done).length;
  const inhalt = (
    <>
      <span className="bn-punkt" data-art={m.passed ? 'fertig' : m.unlocked ? 'jetzt' : undefined} aria-hidden="true">
        {m.passed ? <Check strokeWidth={3} /> : !m.unlocked ? <Lock className="h-3 w-3" /> : null}
      </span>
      <span className="bn-weg-text">{m.sort_order} {m.title}</span>
      <span className={m.passed ? 'bn-ok' : 'bn-leise'}>
        {m.passed ? 'bestanden' : !m.unlocked ? 'gesperrt' : done < m.lessons.length ? `${done} von ${m.lessons.length} Themen` : 'Modul-Test offen'}
      </span>
    </>
  );
  return <li data-gesperrt={!m.unlocked || undefined}>{m.unlocked ? <Link to={`/modul/${m.id}`}>{inhalt}</Link> : <span>{inhalt}</span>}</li>;
}

/** Am Handy: Leiste „Weiter“ unten, sobald die große Kachel aus dem Bild ist */
function WeiterLeiste({ state, ziel }: { state: CourseState; ziel: RefObject<HTMLDivElement> }) {
  const [zeigen, setZeigen] = useState(false);
  useEffect(() => {
    const el = ziel.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    // Nur wenn oben wirklich „Weiter“ steht (keine Phase wie Bewerbung oder Zulassung davor)
    const o = new IntersectionObserver(([e]) => setZeigen(!e.isIntersecting && e.boundingClientRect.top < 0 && el.firstElementChild === el.lastElementChild));
    o.observe(el);
    return () => o.disconnect();
  }, [ziel]);
  const step = nextStep(state);
  if (!step || step.kind === 'done') return null;
  const text = step.kind === 'lesson' ? `${step.module.sort_order}.${step.lesson.sort_order} ${step.lesson.title}` : `Modul-Test ${step.module.sort_order}`;
  const to = step.kind === 'lesson' ? `/thema/${step.lesson.id}` : `/modul/${step.module.id}`;
  return (
    <div className="bn-leiste" data-zeigen={zeigen || undefined} aria-hidden={!zeigen}>
      <span className="bn-leiste-text"><span className="bn-leise">Weiter:</span> {text}</span>
      <Link to={to} className="ak-knopf ak-klein-knopf" tabIndex={zeigen ? 0 : -1}>Starten</Link>
    </div>
  );
}

export default function AusbildungPage() {
  const { user } = useAuth();
  const { data: state, isLoading, error } = useCourseState();
  const { data: gruppe } = useMeineGruppe();
  const heldRef = useRef<HTMLDivElement>(null);
  const vorname = (user?.user_metadata?.full_name as string | undefined)?.trim().split(' ')[0];
  const woche = gruppe ? wocheText(gruppe.gruppe.starts_on, gruppe.gruppe.ends_on) : null;
  const heute = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

  if (isLoading) return <Laden />;

  // Gerüst als Platzhalter, bis der Code der Phase geladen ist: sonst blitzt „Weiter“ kurz auf
  const helden = HELDEN.map(({ key, farbe, Held }) => (
    <KachelFarbe.Provider key={key} value={farbe}><Suspense fallback={<KachelGeruest gross />}><Held /></Suspense></KachelFarbe.Provider>
  ));

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-seite bn-seite">
        <div className="bn-kopf">
          <div>
            <p className="bn-meta">{heute}{woche ? ` · ${woche}` : ''}</p>
            <h1 className="ak-h1 bn-gruss">{vorname ? `${gruss()}, ${vorname}` : gruss()}</h1>
          </div>
          {gruppe && featureAn('gruppe') && <Link to="/gruppe" className="ak-chip bn-gruppe-chip">{gruppe.gruppe.name}</Link>}
        </div>

        {error ? (
          <p className="ak-text mt-8">Die Ausbildung konnte nicht geladen werden: {(error as Error).message}</p>
        ) : !state ? (
          <div className="bn-raster mt-8">
            <div className="bn-held">
              {helden}
              {featureAn('eignung') ? (
                <HeldKachel bereich="Ausbildung zum Headhunter" titel="Die Ausbildung ist noch nicht freigeschaltet." text="Der Weg hinein: drei kleine Aufgaben und ein Gespräch von 15 Minuten. Am Ende entscheidet ein Mensch." knopf={{ text: 'Eignungscheck starten', to: '/bewerbung' }} />
              ) : (
                <section className="bn-kachel bn-held-kachel"><p className="bn-held-titel">Die Ausbildung ist noch nicht freigeschaltet.</p></section>
              )}
            </div>
            <Heute />
          </div>
        ) : (
          <>
            <div className="bn-raster mt-8">
              <div className="bn-held" ref={heldRef}>
                {helden}
                <KachelFarbe.Provider value="lernen"><Weiter state={state} /></KachelFarbe.Provider>
              </div>
              <Heute />
              <DieseWoche woche={woche} mitGruppe={!!gruppe} />
              {/* Die erste Kachel steht neben „Diese Woche“; fehlt sie, wird die Woche breit. */}
              <div className="bn-paar">
                {KACHELN.slice(0, 1).map(({ key, farbe, Kachel: K }) => <KachelFarbe.Provider key={key} value={farbe}><Suspense fallback={null}><K /></Suspense></KachelFarbe.Provider>)}
              </div>
              {/* Die übrigen teilen sich eine Reihe gleichmäßig, damit keine Lücke bleibt. */}
              <div className="bn-reihe">
                {KACHELN.slice(1).map(({ key, farbe, Kachel: K }) => <KachelFarbe.Provider key={key} value={farbe}><Suspense fallback={null}><K /></Suspense></KachelFarbe.Provider>)}
                {state.modules_passed >= 1 && <KachelFarbe.Provider value="pruefung"><Stand state={state} /></KachelFarbe.Provider>}
              </div>
            </div>

            {PRUEFUNGSWEG && state.modules_passed === state.modules_total && (
              <Suspense fallback={null}><div className="mt-10"><PRUEFUNGSWEG /></div></Suspense>
            )}

            <section id="lehrplan" className="bn-lehrplan" style={{ scrollMarginTop: 80 }}>
              <h2 className="ak-h3">Lehrplan · alle {state.modules_total} Module</h2>
              <ol className="bn-weg bn-module">{state.modules.map((m) => <ModulZeile key={m.id} m={m} />)}</ol>
            </section>

            <WeiterLeiste state={state} ziel={heldRef} />
          </>
        )}
      </section>
    </AcademyLayout>
  );
}
