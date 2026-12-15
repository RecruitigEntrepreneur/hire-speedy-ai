import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Copy, Pause, Play, Trash2, Volume2 } from 'lucide-react';
import { AcademyLayout, Laden } from '../components/AcademyLayout';
import { RichText, plainText } from '../components/RichText';
import { addNote, deleteNote, locate, updateNote, useCourseState, useLessonContent, useNotes, zeitmarke } from '../lib/ausbildung';
import { FEATURES } from '../features';
import { useIstTrainerin } from '../lib/gruppe';

// Steckplätze der zusätzlichen Funktionen im Thema (features/typen.ts)
const VIDEO = FEATURES.find((f) => f.thema?.Video)?.thema?.Video;
const NACH_TEXT = FEATURES.flatMap((f) => (f.thema?.NachText ? [{ key: f.key, K: f.thema.NachText }] : []));
const WERKZEUGE = FEATURES.flatMap((f) => (f.thema?.Werkzeug ? [{ key: f.key, K: f.thema.Werkzeug }] : []));

// Thema (W2). Vorbilder: Masterplan (Reiter Text, Notizen; markierte Stelle wird Notiz), MasterClass
// (nur hören: Audio-Modus), Domestika und Webflow (Video oben, Material zum Mitnehmen), Trailhead (Lernziel
// oben, am Ende die Übung). Vorlesen nutzt die Stimme des Browsers, bis es eigene Aufnahmen gibt.

type Reiter = 'text' | 'vorlage' | 'notizen';

function useVorlesen(text: string) {
  const [an, setAn] = useState(false);
  const geht = typeof window !== 'undefined' && 'speechSynthesis' in window;
  useEffect(() => () => { if (geht) window.speechSynthesis.cancel(); }, [geht]);
  const umschalten = useCallback(() => {
    if (!geht) return;
    if (an) { window.speechSynthesis.cancel(); setAn(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    const stimme = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('de'));
    if (stimme) u.voice = stimme;
    u.rate = 1;
    u.onend = () => setAn(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setAn(true);
  }, [an, geht, text]);
  return { an, geht, umschalten };
}

export default function ThemaPage() {
  const { lessonId } = useParams();
  const qc = useQueryClient();
  const { data: state, isLoading: stateLoading } = useCourseState();
  const { data: lesson, isLoading } = useLessonContent(lessonId);
  const { data: notes } = useNotes(lessonId);
  // Trainerinnen öffnen jedes Thema (z. B. um eine Frage an die Gruppe zu stellen), auch ohne eigenen Fortschritt
  const { data: istTrainerin, isLoading: rolleLaedt } = useIstTrainerin();
  const { module: m, lesson: ls } = locate(state, lessonId);
  const [params] = useSearchParams();
  const start = params.get('reiter');
  const [reiter, setReiter] = useState<Reiter>(start === 'vorlage' || start === 'notizen' ? start : 'text');
  const [auswahl, setAuswahl] = useState<{ text: string; x: number; y: number } | null>(null);
  const [hinweis, setHinweis] = useState('');
  const [neu, setNeu] = useState('');
  const [kopiert, setKopiert] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);
  const vorlesen = useVorlesen(lesson ? `${lesson.title}. ${plainText(lesson.body)}` : '');

  const neuLaden = () => qc.invalidateQueries({ queryKey: ['academy', 'notes'] });

  // Markierung im Lesetext → Knopf „Als Notiz speichern“ über der Stelle
  useEffect(() => {
    const pruefen = () => {
      const sel = window.getSelection();
      const box = textRef.current;
      if (!sel || sel.isCollapsed || !box || !sel.rangeCount) { setAuswahl(null); return; }
      const range = sel.getRangeAt(0);
      if (!box.contains(range.commonAncestorContainer)) { setAuswahl(null); return; }
      const text = sel.toString().trim();
      if (text.length < 4) { setAuswahl(null); return; }
      const r = range.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      setAuswahl({ text, x: r.left - b.left + r.width / 2, y: r.top - b.top });
    };
    document.addEventListener('selectionchange', pruefen);
    return () => document.removeEventListener('selectionchange', pruefen);
  }, []);

  if (isLoading || stateLoading || (m && !m.unlocked && rolleLaedt)) return <Laden />;
  if (!lesson || !m || !ls) return <Navigate to="/dashboard" replace />;
  if (!m.unlocked && !istTrainerin) return <Navigate to={`/modul/${m.id}`} replace />;

  const merken = async () => {
    if (!auswahl) return;
    try {
      await addNote(lesson.id, auswahl.text);
      window.getSelection()?.removeAllRanges();
      setAuswahl(null);
      setHinweis('Als Notiz gespeichert.');
      neuLaden();
      setTimeout(() => setHinweis(''), 2400);
    } catch (e) { setHinweis((e as Error).message); }
  };

  const kopieren = async () => {
    if (!lesson.vorlage_body) return;
    try {
      await navigator.clipboard.writeText(`${lesson.vorlage_title ?? 'Vorlage'}\n\n${plainText(lesson.vorlage_body)}`);
      setKopiert(true);
      setTimeout(() => setKopiert(false), 2000);
    } catch { setKopiert(false); }
  };

  // Vorlesen und Werkzeuge der Funktionen (z. B. „Für unterwegs speichern“), mit und ohne Video
  const werkzeuge = (
    <span className="flex flex-wrap gap-2">
      {vorlesen.geht && (
        <button type="button" onClick={vorlesen.umschalten} className="ak-knopf-rand ak-klein-knopf" aria-pressed={vorlesen.an}>
          {vorlesen.an ? <><Pause className="h-4 w-4" /> Anhalten</> : <><Volume2 className="h-4 w-4" /> Vorlesen</>}
        </button>
      )}
      {WERKZEUGE.map(({ key, K }) => <Suspense key={key} fallback={null}><K lesson={lesson} /></Suspense>)}
    </span>
  );

  const reiterListe: [Reiter, string][] = [
    ['text', 'Text'],
    ...(lesson.vorlage_body ? [['vorlage', 'Vorlage'] as [Reiter, string]] : []),
    ['notizen', `Notizen${notes?.length ? ` (${notes.length})` : ''}`],
  ];

  return (
    <AcademyLayout>
      <article className="ak-wrap ak-schmal ak-seite">
        <Link to={`/modul/${m.id}`} className="ak-zurueck"><ArrowLeft className="h-4 w-4" /> Modul {m.sort_order} · {m.title}</Link>
        <p className="ak-dach mt-6">Thema {m.sort_order}.{ls.sort_order} · {lesson.duration_min ?? 8} Minuten</p>
        <h1 className="ak-h1 mt-2" style={{ fontSize: 'clamp(30px, 3.6vw, 44px)' }}>{lesson.title}</h1>
        {lesson.learning_goal && <p className="ak-text mt-4"><b>Lernziel:</b> {lesson.learning_goal.replace(/^Nach diesem Thema kannst du /, 'Danach kannst du ')}</p>}

        {lesson.video_url && VIDEO ? (
          <Suspense fallback={<div className="ak-karte mt-8 aspect-video" />}><div className="mt-8"><VIDEO lesson={lesson} /></div></Suspense>
        ) : lesson.video_url ? (
          <div className="mt-8 aspect-video overflow-hidden" style={{ borderRadius: 'var(--ak-r)', background: 'var(--ak-fl2)' }}>
            <iframe src={lesson.video_url} title={lesson.title} className="h-full w-full" allow="fullscreen" />
          </div>
        ) : null}
        {lesson.video_url ? (
          <div className="mt-4 flex justify-end">{werkzeuge}</div>
        ) : (
          <div className="ak-karte mt-8 flex flex-wrap items-center justify-between gap-3 p-5">
            <span className="flex items-center gap-3">
              <span className="ak-nr" style={{ width: 40, height: 40 }}><Play className="h-4 w-4" /></span>
              <span>
                <span className="block font-semibold">Das Video folgt</span>
                <span className="ak-klein">Bis dahin steht alles Wichtige im Text. Du kannst ihn dir vorlesen lassen.</span>
              </span>
            </span>
            {werkzeuge}
          </div>
        )}

        <div className="ak-reiter mt-10" role="tablist" aria-label="Inhalt des Themas">
          {reiterListe.map(([k, name]) => (
            <button key={k} type="button" role="tab" aria-selected={reiter === k} onClick={() => setReiter(k)}>{name}</button>
          ))}
        </div>

        {reiter === 'text' && (
          <div ref={textRef} className="relative mt-8" role="tabpanel">
            <RichText text={lesson.body} />
            {auswahl && (
              <button type="button" className="ak-merken" style={{ left: auswahl.x, top: auswahl.y }} onMouseDown={(e) => e.preventDefault()} onClick={merken}>
                Als Notiz speichern
              </button>
            )}
            <p className="ak-klein mt-8">Tipp: Markiere eine Stelle, um sie als Notiz zu speichern.</p>
            {NACH_TEXT.map(({ key, K }) => <Suspense key={key} fallback={null}><div className="mt-10"><K lesson={lesson} /></div></Suspense>)}
          </div>
        )}

        {reiter === 'vorlage' && lesson.vorlage_body && (
          <div className="mt-8" role="tabpanel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="ak-h2">{lesson.vorlage_title}</h2>
              <button type="button" onClick={kopieren} className="ak-knopf-rand ak-klein-knopf">
                {kopiert ? <><Check className="h-4 w-4" /> Kopiert</> : <><Copy className="h-4 w-4" /> Vorlage kopieren</>}
              </button>
            </div>
            <div className="ak-karte mt-5 p-6"><RichText text={lesson.vorlage_body} className="text-[16px]" /></div>
          </div>
        )}

        {reiter === 'notizen' && (
          <div className="mt-8 grid gap-4" role="tabpanel">
            {!notes?.length && <p className="ak-text ak-leise">Noch keine Notizen. Markiere im Text eine Stelle oder schreib unten etwas auf.</p>}
            {notes?.map((n) => (
              <div key={n.id} className="ak-rahmen p-5">
                {n.sekunde != null && <p className="ak-klein m-0 ak-zahl">im Video bei {zeitmarke(n.sekunde)}</p>}
                {n.quote && <p className="m-0 border-l-2 pl-3" style={{ borderColor: 'var(--ak-ak)' }}>„{n.quote}“</p>}
                <textarea
                  className="ak-feld mt-3"
                  rows={2}
                  defaultValue={n.body}
                  placeholder="Was willst du dir dazu merken?"
                  aria-label="Notiz"
                  onBlur={(e) => { if (e.target.value !== n.body) updateNote(n.id, e.target.value).then(neuLaden); }}
                />
                <div className="mt-2 flex justify-end">
                  <button type="button" className="ak-link ak-klein" style={{ color: 'var(--ak-ls)' }} onClick={() => deleteNote(n.id).then(neuLaden)}>
                    <Trash2 className="h-4 w-4" /> Löschen
                  </button>
                </div>
              </div>
            ))}
            <form
              className="ak-karte grid gap-3 p-5"
              onSubmit={async (e) => { e.preventDefault(); if (!neu.trim()) return; await addNote(lesson.id, null, neu.trim()); setNeu(''); neuLaden(); }}
            >
              <label htmlFor="neue-notiz" className="font-semibold">Neue Notiz</label>
              <textarea id="neue-notiz" className="ak-feld" rows={3} value={neu} onChange={(e) => setNeu(e.target.value)} placeholder="Zum Beispiel: Diese Frage stelle ich beim nächsten Briefing." />
              <button type="submit" className="ak-knopf-rand ak-klein-knopf justify-self-start" disabled={!neu.trim()}>Speichern</button>
            </form>
            <Link to="/notizen" className="ak-link">Alle Notizen ansehen</Link>
          </div>
        )}

        {hinweis && <p className="ak-klein mt-4" role="status">{hinweis}</p>}

        <div className="ak-rahmen mt-12 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="m-0 font-semibold">Abfrage zu diesem Thema</p>
            <p className="ak-klein mt-1">{ls.quiz_total} Fragen · sofort mit Begründung · bestanden ab 80 % · beliebig oft</p>
            {ls.quiz_done && <p className="ak-stempel mt-2"><Check className="h-4 w-4" /> Bestanden mit {ls.quiz_best_score} von {ls.quiz_total}</p>}
          </div>
          <Link to={`/thema/${lesson.id}/abfrage`} className="ak-knopf">{ls.quiz_done ? 'Nochmal üben' : 'Zur Abfrage'} <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </article>
    </AcademyLayout>
  );
}
