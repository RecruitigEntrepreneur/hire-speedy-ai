import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Captions, Headphones, Pause, Play, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import type { LessonContent } from '../../lib/ausbildung';
import {
  standMerken, useVideoDaten, useVideoStand, useZeitNotizen, zeit, zeitGesprochen, zeitNotizAnlegen, zeitNotizLoeschen,
  type Kapitel,
} from './daten';
import './video.css';

// W15 · Video-Lektion. Vorbilder (AKADEMIE_UX_KNIFFE.md L2): Coursera und LinkedIn Learning (Kapitel,
// mitlaufende Mitschrift, Notiz mit Zeitmarke), MasterClass (nur hören), WCAG 1.2.2 (Untertitel).
// Abgespielt wird mit dem <video> des Browsers: mp4 überall, HLS (.m3u8) nur, wo der Browser es selbst kann
// (Safari, iOS). Produktiv: Mux oder Bunny Stream mit WebVTT-Untertiteln; beide liefern auch mp4-Fassungen.
// Für HLS in Chrome und Firefox bräuchte es hls.js – bewusst nicht eingebaut.

const TEMPI = [1, 1.25, 1.5];
const tempoText = (t: number) => `${t.toLocaleString('de-DE')}×`;
const istDatei = (url: string) => /\.(mp4|m4v|webm|mov|m3u8)(\?|#|$)/i.test(url) || url.startsWith('/');
const istHls = (url: string) => /\.m3u8(\?|#|$)/i.test(url);
let hlsGeht: boolean | null = null;
const kannHls = () => (hlsGeht ??= document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== '');

function gemerktesTempo() {
  try { const t = Number(localStorage.getItem('ak-video-tempo')); return TEMPI.includes(t) ? t : 1; } catch { return 1; }
}

export default function Player({ lesson }: { lesson: LessonContent }) {
  const url = lesson.video_url ?? '';
  if (!istDatei(url)) {
    // Eingebettete Fremdseite (z. B. Vimeo): wie bisher, ohne Kapitel und Transkript
    return (
      <div className="video-bild">
        <iframe src={url} title={lesson.title} className="h-full w-full" allow="fullscreen" />
      </div>
    );
  }
  return <DateiPlayer lesson={lesson} url={url} />;
}

function aktuellerIndex<T extends { sek: number }>(liste: T[], t: number) {
  let i = -1;
  for (let j = 0; j < liste.length; j++) { if (liste[j].sek <= t + 0.25) i = j; else break; }
  return i;
}

function DateiPlayer({ lesson, url }: { lesson: LessonContent; url: string }) {
  const qc = useQueryClient();
  const { data: daten } = useVideoDaten(lesson.id);
  const { data: stand } = useVideoStand(lesson.id);
  const { data: notizen } = useZeitNotizen(lesson.id);
  const video = useRef<HTMLVideoElement>(null);
  const transkriptBox = useRef<HTMLDivElement>(null);
  const manuellGescrollt = useRef(0);
  const gemerkt = useRef({ sek: -1, um: 0 });

  const [t, setT] = useState(0);
  const [dauer, setDauer] = useState(0);
  const [spielt, setSpielt] = useState(false);
  const [gestartet, setGestartet] = useState(false);
  const [tempo, setTempo] = useState(gemerktesTempo);
  const [untertitel, setUntertitel] = useState(false);
  const [hoeren, setHoeren] = useState(false);
  const [reiter, setReiter] = useState<'transkript' | 'notizen'>('transkript');
  const [notiz, setNotiz] = useState('');
  const [notizSek, setNotizSek] = useState<number | null>(null);
  const [hinweis, setHinweis] = useState('');
  const spielbar = !istHls(url) || kannHls();

  const kapitel: Kapitel[] = daten?.kapitel ?? [];
  const transkript = daten?.transkript ?? [];
  const aktKapitel = aktuellerIndex(kapitel, t);
  const aktZeile = aktuellerIndex(transkript, t);

  // Stand merken: höchstens alle 5 Sekunden, beim Anhalten und beim Verlassen
  const merken = useCallback((sek: number, sofort = false) => {
    if (sek < 1) return;
    const jetzt = Date.now();
    if (!sofort && (jetzt - gemerkt.current.um < 5000 || Math.abs(sek - gemerkt.current.sek) < 2)) return;
    gemerkt.current = { sek, um: jetzt };
    standMerken(lesson.id, sek).catch(() => undefined);
  }, [lesson.id]);

  useEffect(() => {
    const v = video.current;
    return () => { if (v && v.currentTime >= 1) standMerken(lesson.id, v.currentTime).catch(() => undefined); };
  }, [lesson.id]);

  useEffect(() => {
    if (video.current) video.current.playbackRate = tempo;
    try { localStorage.setItem('ak-video-tempo', String(tempo)); } catch { /* privat: Tempo gilt nur jetzt */ }
  }, [tempo]);

  useEffect(() => {
    const spuren = video.current?.textTracks;
    if (!spuren) return;
    for (let i = 0; i < spuren.length; i++) spuren[i].mode = untertitel ? 'showing' : 'hidden';
  }, [untertitel, daten?.untertitel]);

  // Transkript läuft mit, außer man hat gerade selbst darin gescrollt
  useEffect(() => {
    const box = transkriptBox.current;
    if (!box || aktZeile < 0 || Date.now() - manuellGescrollt.current < 4000) return;
    const zeile = box.querySelector<HTMLElement>(`[data-zeile="${aktZeile}"]`);
    if (!zeile) return;
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: Math.max(0, zeile.offsetTop - box.clientHeight / 3), behavior: ruhig ? 'auto' : 'smooth' });
  }, [aktZeile, reiter]);

  const springen = (sek: number, abspielen = true) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = sek;
    setT(sek);
    if (abspielen) v.play().catch(() => undefined);
  };
  const umschalten = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => undefined); else v.pause();
  };

  const weiterAb = !gestartet && stand && stand.sekunden >= 5 && (!dauer || stand.sekunden < dauer - 5) ? stand.sekunden : null;

  const notizSpeichern = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = notiz.trim();
    if (!text) return;
    const sek = notizSek ?? t;
    try {
      await zeitNotizAnlegen(lesson.id, sek, text);
      setNotiz('');
      setNotizSek(null);
      setHinweis(`Notiz bei ${zeit(sek)} gespeichert.`);
      qc.invalidateQueries({ queryKey: ['academy', 'notes'] });
    } catch (err) { setHinweis((err as Error).message); }
  };

  const gesamt = dauer || (kapitel.length ? kapitel[kapitel.length - 1].sek + 60 : 0);

  return (
    <div className="video">
      {!spielbar ? (
        <div className="ak-karte p-5">
          <p className="m-0 font-semibold">Dieses Video läuft in deinem Browser noch nicht</p>
          <p className="ak-klein mt-1">In Safari geht es schon. Alles Wichtige steht auch im Text und im Transkript unten.</p>
        </div>
      ) : (
        <div className="video-bild" data-aus={hoeren}>
          <video
            ref={video}
            src={url}
            controls={!hoeren}
            playsInline
            preload="metadata"
            aria-label={`Video: ${lesson.title}`}
            onLoadedMetadata={(e) => { setDauer(e.currentTarget.duration || 0); e.currentTarget.playbackRate = tempo; }}
            onTimeUpdate={(e) => { setT(e.currentTarget.currentTime); merken(e.currentTarget.currentTime); }}
            onPlay={() => { setSpielt(true); setGestartet(true); }}
            onPause={(e) => { setSpielt(false); merken(e.currentTarget.currentTime, true); }}
            onEnded={(e) => merken(e.currentTarget.currentTime, true)}
          >
            {daten?.untertitel && <track kind="subtitles" srcLang="de" label="Deutsch" src={daten.untertitel} />}
          </video>
        </div>
      )}

      {hoeren && spielbar && (
        <div className="video-hoeren">
          <button type="button" className="video-rund" onClick={() => springen(Math.max(0, t - 15), spielt)} aria-label="15 Sekunden zurück">
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" className="video-rund video-rund-gross" onClick={umschalten} aria-label={spielt ? 'Anhalten' : 'Abspielen'}>
            {spielt ? <Pause className="h-6 w-6" aria-hidden="true" /> : <Play className="h-6 w-6" aria-hidden="true" />}
          </button>
          <button type="button" className="video-rund" onClick={() => springen(Math.min(gesamt, t + 15), spielt)} aria-label="15 Sekunden vor">
            <RotateCw className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate font-semibold">{aktKapitel >= 0 ? kapitel[aktKapitel].titel : lesson.title}</p>
            <p className="ak-klein ak-zahl m-0">{zeit(t)} / {zeit(gesamt)} · nur Ton</p>
          </div>
        </div>
      )}

      {weiterAb !== null && spielbar && (
        <button type="button" className="ak-knopf-rand ak-klein-knopf mt-3" onClick={() => springen(weiterAb)}>
          <Play className="h-4 w-4" aria-hidden="true" /> Weiterschauen ab {zeit(weiterAb)}
        </button>
      )}

      {kapitel.length > 0 && (
        <>
          <div className="video-leiste" aria-hidden="true">
            {kapitel.map((k, i) => {
              const ende = i + 1 < kapitel.length ? kapitel[i + 1].sek : gesamt;
              const anteil = gesamt ? Math.max(0.02, (ende - k.sek) / gesamt) : 1 / kapitel.length;
              return (
                <span key={k.sek} className="video-segment" data-jetzt={i === aktKapitel} style={{ flexGrow: anteil }} onClick={() => springen(k.sek)} title={`${zeit(k.sek)} ${k.titel}`}>
                  <i />
                </span>
              );
            })}
          </div>
          <ol className="video-kapitel" aria-label="Kapitel">
            {kapitel.map((k, i) => (
              <li key={k.sek}>
                <button type="button" aria-current={i === aktKapitel ? 'true' : undefined} onClick={() => springen(k.sek)} aria-label={`Kapitel ${i + 1}: ${k.titel}, ab ${zeitGesprochen(k.sek)}`}>
                  <span className="ak-zahl">{zeit(k.sek)}</span> {k.titel}
                </button>
              </li>
            ))}
          </ol>
        </>
      )}

      {spielbar && (
        <div className="video-werkzeuge">
          <div className="video-tempo" role="group" aria-label="Tempo">
            {TEMPI.map((x) => (
              <button key={x} type="button" aria-pressed={tempo === x} onClick={() => setTempo(x)}>{tempoText(x)}</button>
            ))}
          </div>
          {daten?.untertitel && (
            <button type="button" className="video-schalter" aria-pressed={untertitel} onClick={() => setUntertitel((x) => !x)}>
              <Captions className="h-4 w-4" aria-hidden="true" /> Untertitel
            </button>
          )}
          <button type="button" className="video-schalter" aria-pressed={hoeren} onClick={() => setHoeren((x) => !x)}>
            <Headphones className="h-4 w-4" aria-hidden="true" /> Nur hören
          </button>
        </div>
      )}

      <div className="ak-reiter mt-6" role="tablist" aria-label="Zum Video">
        <button type="button" role="tab" id="video-reiter-transkript" aria-controls="video-feld-transkript" aria-selected={reiter === 'transkript'} onClick={() => setReiter('transkript')}>Transkript</button>
        <button type="button" role="tab" id="video-reiter-notizen" aria-controls="video-feld-notizen" aria-selected={reiter === 'notizen'} onClick={() => setReiter('notizen')}>
          Notizen{notizen?.length ? ` (${notizen.length})` : ''}
        </button>
      </div>

      {reiter === 'transkript' && (
        <div
          id="video-feld-transkript"
          role="tabpanel"
          aria-labelledby="video-reiter-transkript"
          className="video-transkript"
          ref={transkriptBox}
          onWheel={() => { manuellGescrollt.current = Date.now(); }}
          onTouchMove={() => { manuellGescrollt.current = Date.now(); }}
        >
          {transkript.length === 0 ? (
            <p className="ak-klein m-0 p-4">Zu diesem Video gibt es noch kein Transkript. Alles Wichtige steht im Text unten.</p>
          ) : transkript.map((z, i) => (
            <button key={`${z.sek}-${i}`} type="button" data-zeile={i} className="video-zeile" aria-current={i === aktZeile ? 'true' : undefined} onClick={() => springen(z.sek, spielt)}>
              <span className="ak-zahl video-zeit">{zeit(z.sek)}</span>
              <span>{z.text}</span>
            </button>
          ))}
        </div>
      )}

      {reiter === 'notizen' && (
        <div id="video-feld-notizen" role="tabpanel" aria-labelledby="video-reiter-notizen" className="mt-5 grid gap-3">
          <form className="ak-karte grid gap-3 p-4" onSubmit={notizSpeichern}>
            <label htmlFor="video-notiz" className="font-semibold">
              Notiz bei <span className="ak-zahl">{zeit(notizSek ?? t)}</span>
            </label>
            <textarea
              id="video-notiz"
              className="ak-feld"
              rows={2}
              value={notiz}
              maxLength={4000}
              onFocus={() => { if (notizSek === null) setNotizSek(video.current?.currentTime ?? t); }}
              onChange={(e) => setNotiz(e.target.value)}
              placeholder="Was willst du dir an dieser Stelle merken?"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="ak-knopf-rand ak-klein-knopf" disabled={!notiz.trim()}>Speichern</button>
              {notizSek !== null && (
                <button type="button" className="ak-link ak-klein" onClick={() => setNotizSek(video.current?.currentTime ?? t)}>Zeit auf jetzt setzen</button>
              )}
            </div>
          </form>
          {hinweis && <p className="ak-klein m-0" role="status">{hinweis}</p>}
          {notizen?.map((n) => (
            <div key={n.id} className="ak-rahmen flex items-start gap-3 p-4">
              <button type="button" className="ak-chip ak-zahl video-marke" onClick={() => springen(n.sekunde)} aria-label={`Zu ${zeitGesprochen(n.sekunde)} springen`}>
                {zeit(n.sekunde)}
              </button>
              <p className="m-0 min-w-0 flex-1 whitespace-pre-line">{n.body}</p>
              <button
                type="button"
                className="video-weg"
                aria-label="Notiz löschen"
                onClick={() => zeitNotizLoeschen(n.id).then(() => qc.invalidateQueries({ queryKey: ['academy', 'notes'] }))}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          <p className="ak-klein m-0">Alle Notizen stehen auch in <Link to="/notizen" className="ak-link">deinem Playbook</Link>.</p>
        </div>
      )}
    </div>
  );
}
