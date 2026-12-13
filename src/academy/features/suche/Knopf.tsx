import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { FileText, NotebookPen, Search, X, BookOpen } from 'lucide-react';
import { OFT_GESUCHT, ohneMarken, teile, useSuche } from './daten';
import './suche.css';

// W18 · Suche über alles. Lupe in der Kopfzeile und ⌘K / Strg+K öffnen einen Dialog
// (Fokus im Feld, Pfeiltasten und Enter, Escape schließt). Vorbild: Befehlspaletten wie in Linear,
// Notion und Raycast. Gesucht wird serverseitig mit deutscher Volltextsuche.

const istMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export default function SucheKnopf() {
  const [auf, setAuf] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const schliessen = useCallback(() => { setAuf(false); requestAnimationFrame(() => knopf.current?.focus()); }, []);
  const ziel = typeof document !== 'undefined' ? document.querySelector('.academy-shell') ?? document.body : null;

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
      // Ist schon ein anderer Dialog offen (z. B. „Frag die Akademie“), bleibt die Suche zu.
      if (document.querySelector('[aria-modal="true"]:not(.suche-dialog)')) return;
      e.preventDefault();
      setAuf((x) => !x);
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, []);

  return (
    <>
      <button
        ref={knopf}
        type="button"
        className="suche-knopf"
        aria-label="Suchen"
        title={istMac ? 'Suchen (⌘K)' : 'Suchen (Strg+K)'}
        aria-keyshortcuts="Meta+K Control+K"
        aria-haspopup="dialog"
        aria-expanded={auf}
        onClick={() => setAuf(true)}
      >
        <Search className="h-5 w-5" aria-hidden="true" />
      </button>
      {auf && ziel && createPortal(<Dialog onClose={schliessen} />, ziel)}
    </>
  );
}

interface Eintrag {
  key: string;
  gruppe: 'oft' | 'lektionen' | 'vorlagen' | 'notizen';
  los: () => void;
  inhalt: ReactNode;
  vorlesen: string;
}

function Markiert({ text }: { text: string }) {
  return <>{teile(text).map((t, i) => (t.treffer ? <mark key={i} className="suche-mark">{t.text}</mark> : <span key={i}>{t.text}</span>))}</>;
}

const GRUPPEN: { key: Eintrag['gruppe']; titel: string }[] = [
  { key: 'oft', titel: 'Oft gesucht' },
  { key: 'lektionen', titel: 'Themen' },
  { key: 'vorlagen', titel: 'Vorlagen' },
  { key: 'notizen', titel: 'Deine Notizen' },
];

function Dialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const feld = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [begriff, setBegriff] = useState('');
  const [aktiv, setAktiv] = useState(0);
  const leer = q.trim().length < 2;

  useEffect(() => { const t = setTimeout(() => setBegriff(q), 180); return () => clearTimeout(t); }, [q]);
  const { data, isFetching, error } = useSuche(begriff);

  useEffect(() => {
    feld.current?.focus();
    const html = document.documentElement;
    const vorher = html.style.overflow;
    html.style.overflow = 'hidden';
    const taste = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const ziele = [...box.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
      if (!ziele.length) return;
      const erstes = ziele[0];
      const letztes = ziele[ziele.length - 1];
      if (e.shiftKey && document.activeElement === erstes) { e.preventDefault(); letztes.focus(); }
      else if (!e.shiftKey && document.activeElement === letztes) { e.preventDefault(); erstes.focus(); }
    };
    document.addEventListener('keydown', taste);
    return () => { document.removeEventListener('keydown', taste); html.style.overflow = vorher; };
  }, [onClose]);

  const oeffnen = useCallback((pfad: string) => { onClose(); navigate(pfad); }, [navigate, onClose]);

  const eintraege: Eintrag[] = useMemo(() => {
    if (leer) {
      return OFT_GESUCHT.map((w) => ({
        key: `oft-${w}`, gruppe: 'oft' as const, vorlesen: w,
        los: () => { setQ(w); feld.current?.focus(); },
        inhalt: <span className="suche-zeile-titel"><Search className="h-4 w-4 suche-symbol" aria-hidden="true" />{w}</span>,
      }));
    }
    if (!data) return [];
    return [
      ...data.lektionen.map((l) => ({
        key: `l-${l.lesson_id}`, gruppe: 'lektionen' as const, vorlesen: `${l.nummer} ${ohneMarken(l.titel)}`,
        los: () => oeffnen(`/thema/${l.lesson_id}`),
        inhalt: (
          <>
            <span className="suche-zeile-titel">
              <BookOpen className="h-4 w-4 suche-symbol" aria-hidden="true" />
              <span className="min-w-0"><span className="ak-zahl suche-nr">{l.nummer}</span> <Markiert text={l.titel} /></span>
              {l.gesperrt && <span className="ak-chip suche-chip">noch gesperrt</span>}
            </span>
            {l.ausschnitt && <span className="suche-ausschnitt">… <Markiert text={l.ausschnitt} /> …</span>}
            {l.stellen > 1 && <span className="suche-mehr">{l.stellen} Stellen in diesem Thema</span>}
          </>
        ),
      })),
      ...data.vorlagen.map((v) => ({
        key: `v-${v.lesson_id}`, gruppe: 'vorlagen' as const, vorlesen: `Vorlage ${ohneMarken(v.titel)} aus Thema ${v.nummer}`,
        los: () => oeffnen(`/thema/${v.lesson_id}`),
        inhalt: (
          <>
            <span className="suche-zeile-titel">
              <FileText className="h-4 w-4 suche-symbol" aria-hidden="true" />
              <span className="min-w-0"><Markiert text={v.titel} /> <span className="suche-nr">· Thema {v.nummer}</span></span>
              {v.gesperrt && <span className="ak-chip suche-chip">noch gesperrt</span>}
            </span>
            {v.ausschnitt && <span className="suche-ausschnitt"><Markiert text={v.ausschnitt} /></span>}
          </>
        ),
      })),
      ...data.notizen.map((n) => ({
        key: `n-${n.id}`, gruppe: 'notizen' as const, vorlesen: `Notiz zu ${n.nummer} ${n.lektion}`,
        los: () => oeffnen(`/thema/${n.lesson_id}`),
        inhalt: (
          <>
            <span className="suche-zeile-titel">
              <NotebookPen className="h-4 w-4 suche-symbol" aria-hidden="true" />
              <span className="min-w-0"><span className="ak-zahl suche-nr">{n.nummer}</span> {n.lektion}</span>
            </span>
            <span className="suche-ausschnitt"><Markiert text={n.ausschnitt} /></span>
          </>
        ),
      })),
    ];
  }, [data, leer, oeffnen]);

  useEffect(() => { setAktiv(0); }, [eintraege]);
  useEffect(() => {
    liste.current?.querySelector<HTMLElement>(`#suche-opt-${aktiv}`)?.scrollIntoView({ block: 'nearest' });
  }, [aktiv]);

  const tasten = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!eintraege.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setAktiv((a) => (a + 1) % eintraege.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAktiv((a) => (a - 1 + eintraege.length) % eintraege.length); }
    else if (e.key === 'Enter') { e.preventDefault(); eintraege[aktiv]?.los(); }
  };

  const keineTreffer = !leer && data && begriff === q && eintraege.length === 0;
  let index = -1;

  return (
    <>
      <div className="suche-schleier" onMouseDown={onClose} aria-hidden="true" />
      <div ref={box} className="suche-dialog" role="dialog" aria-modal="true" aria-label="Suche">
        <div className="suche-kopf">
          <Search className="h-5 w-5 suche-lupe" aria-hidden="true" />
          <input
            ref={feld}
            className="suche-feld"
            type="search"
            role="combobox"
            aria-expanded={eintraege.length > 0}
            aria-controls="suche-liste"
            aria-autocomplete="list"
            aria-activedescendant={eintraege.length ? `suche-opt-${aktiv}` : undefined}
            aria-label="Themen, Vorlagen und Notizen durchsuchen"
            placeholder="Themen, Vorlagen, Notizen"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={tasten}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          <button type="button" className="suche-zu" onClick={onClose} aria-label="Suche schließen"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>

        <div ref={liste} id="suche-liste" className="suche-liste" role="listbox" aria-label={leer ? 'Oft gesucht' : 'Ergebnisse'} aria-busy={isFetching}>
          {GRUPPEN.map((g) => {
            const teil = eintraege.filter((e) => e.gruppe === g.key);
            if (!teil.length) return null;
            return (
              <div key={g.key} role="group" aria-labelledby={`suche-gruppe-${g.key}`} className="suche-gruppe">
                <p id={`suche-gruppe-${g.key}`} className="suche-gruppe-titel">{g.titel}</p>
                {teil.map((e) => {
                  index += 1;
                  const i = index;
                  return (
                    <div
                      key={e.key}
                      id={`suche-opt-${i}`}
                      role="option"
                      aria-selected={i === aktiv}
                      aria-label={e.vorlesen}
                      className="suche-option"
                      onMouseMove={() => { if (i !== aktiv) setAktiv(i); }}
                      onClick={e.los}
                    >
                      {e.inhalt}
                    </div>
                  );
                })}
              </div>
            );
          })}
          {keineTreffer && <p className="suche-leer">Nichts gefunden für „{q.trim()}“. Versuch ein anderes Wort.</p>}
          {error && <p className="suche-leer" role="alert">{(error as Error).message}</p>}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {!leer && data && begriff === q ? `${eintraege.length} ${eintraege.length === 1 ? 'Treffer' : 'Treffer'}` : ''}
        </p>
        <p className="suche-fuss ak-klein">
          <span><kbd>↑</kbd> <kbd>↓</kbd> auswählen</span>
          <span><kbd>Enter</kbd> öffnen</span>
          <span><kbd>Esc</kbd> schließen</span>
        </p>
      </div>
    </>
  );
}
