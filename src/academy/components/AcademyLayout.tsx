import { ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { Link, matchPath, useLocation } from 'react-router-dom';
import { ArrowRight, ListChecks, LogOut, Menu, NotebookPen, Repeat } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { WEBSITE } from '../lib/adressen';
import { useAuth } from '@/lib/auth';
import { akademieBasis } from '@/akademiePfad';
import { MatchuntLogo } from '@/components/ui/MatchuntLogo';
import { useReviewToday } from '../lib/ausbildung';
import { useIstTrainerin } from '../lib/gruppe';
import { bandVon, istFunnelSeite, istGesperrt, useFunnelStand } from '../lib/funnel';
import { FEATURES } from '../features';
import type { AkNav, Bereich } from '../features/typen';

/** Farbe je Bereich (academy.css, [data-bereich]): Lernen, Üben, Gruppe, Prüfung; sonst neutral. */
export type Farbe = 'lernen' | 'ueben' | 'gruppe' | 'pruefung';
export const FARBE_VON: Record<Bereich, Farbe | undefined> = {
  vorher: 'lernen', lernen: 'lernen', ueben: 'ueben', gruppe: 'gruppe', pruefung: 'pruefung', danach: 'pruefung', trainerin: 'gruppe',
};
const KERN_LERNEN = ['/modul/:id', '/thema/:id', '/thema/:id/abfrage', '/wiederholen', '/notizen'];

function useSeitenFarbe(): Farbe | undefined {
  const { pathname } = useLocation();
  if (KERN_LERNEN.some((p) => matchPath(p, pathname))) return 'lernen';
  for (const f of FEATURES) {
    if ((f.routen ?? []).some((r) => matchPath(r.pfad, pathname))) return FARBE_VON[f.bereich];
  }
  return undefined;
}

/** Marke wie auf der Website: Matchunt-Zeichen, „Matchunt“ und leise „Akademie“. */
export function AkademieMarke() {
  return (
    <>
      <MatchuntLogo size={28} className="ak-marke-zeichen" />
      <b>Matchunt</b><span>Akademie</span>
    </>
  );
}

export function AcademyLogo() {
  return (
    <Link to="/" className="ak-marke" aria-label="Matchunt Akademie, Startseite">
      <AkademieMarke />
    </Link>
  );
}

/** Menüpunkt: am Rechner als Wort, am Handy als Symbol (das Wort bleibt für Screenreader). */
function NavLink({ to, icon: Icon, text, klasse, children }: { to: string; icon: LucideIcon; text: string; klasse?: string; children?: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <Link to={to} aria-current={pathname === to ? 'page' : undefined} aria-label={text} className={klasse}>
      <span className="ak-nav-icon" aria-hidden="true"><Icon className="h-5 w-5" /></span>
      <span className="ak-nav-text">{text}</span>
      {children}
    </Link>
  );
}

// Feste Punkte der Akademie und Punkte der zusätzlichen Funktionen (features/index.ts)
const FEST_HAUPT: AkNav[] = [
  { text: 'Lernweg', pfad: '/dashboard', icon: ListChecks, ort: 'haupt', reihenfolge: 10 },
  { text: 'Wiederholen', pfad: '/wiederholen', icon: Repeat, ort: 'haupt', reihenfolge: 40 },
];
const FEST_MEHR: AkNav[] = [
  { text: 'Notizen', pfad: '/notizen', icon: NotebookPen, ort: 'mehr', reihenfolge: 5 },
];

function Mehr({ eintraege, auchKlein }: { eintraege: AkNav[]; auchKlein: AkNav[] }) {
  const { signOut } = useAuth();
  const [auf, setAuf] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => { setAuf(false); }, [pathname]);
  // Funktionen räumen beim Abmelden auf (z. B. Gerätespeicher von „Unterwegs“)
  const abmelden = async () => {
    await Promise.allSettled(FEATURES.map((f) => f.beimAbmelden?.()));
    signOut();
  };
  useEffect(() => {
    if (!auf) return;
    const zu = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setAuf(false);
    };
    document.addEventListener('mousedown', zu);
    document.addEventListener('keydown', zu);
    return () => { document.removeEventListener('mousedown', zu); document.removeEventListener('keydown', zu); };
  }, [auf]);
  return (
    <div className="ak-mehr" ref={ref}>
      <button type="button" aria-expanded={auf} aria-haspopup="menu" onClick={() => setAuf((x) => !x)} aria-label="Mehr">
        <span className="ak-nav-icon" aria-hidden="true"><Menu className="h-5 w-5" /></span>
        <span className="ak-nav-text">Mehr</span>
      </button>
      {auf && (
        <div className="ak-mehr-liste" role="menu">
          {auchKlein.map((n) => (
            <Link key={n.pfad} to={n.pfad} role="menuitem" className="ak-nur-klein"><n.icon className="h-4 w-4" aria-hidden="true" />{n.text}</Link>
          ))}
          {eintraege.map((n) => (
            <Link key={n.pfad} to={n.pfad} role="menuitem"><n.icon className="h-4 w-4" aria-hidden="true" />{n.text}</Link>
          ))}
          <button type="button" role="menuitem" onClick={abmelden}><LogOut className="h-4 w-4" aria-hidden="true" />Abmelden</button>
        </div>
      )}
    </div>
  );
}

/** `inert` nimmt Klick und Tastatur weg. React 18 kennt das Attribut noch nicht als Eigenschaft, deshalb als Text. */
const ohneKlick = (an: boolean) => (an ? { inert: '' } as Record<string, string> : {});

/** Wer wartet (lib/funnel SPERRE), sieht das Menü blass und ohne Klick. Abmelden bleibt möglich. */
function useSperre() {
  const { user } = useAuth();
  const { data: stand } = useFunnelStand(true);
  return user && istGesperrt(stand) ? stand! : null;
}

function Eingeloggt({ gesperrt }: { gesperrt: boolean }) {
  const { signOut } = useAuth();
  const { data: review } = useReviewToday();
  const { data: istTrainerin } = useIstTrainerin();
  const faellig = review?.due_count ?? 0;
  const sichtbar = (n: AkNav) => !n.nurTrainerin || !!istTrainerin;
  const alle = [...FEST_HAUPT, ...FEST_MEHR, ...FEATURES.flatMap((f) => f.nav ?? [])].filter(sichtbar).sort((a, b) => a.reihenfolge - b.reihenfolge);
  const haupt = alle.filter((n) => n.ort === 'haupt');
  const mehr = alle.filter((n) => n.ort === 'mehr');
  // Am Handy bleiben nur Lernweg und Wiederholen oben, der Rest steht im Menü „Mehr“.
  const immerOben = new Set(['/dashboard', '/wiederholen']);
  if (gesperrt) {
    return (
      <>
        <span className="ak-nav-zu" aria-hidden="true" {...ohneKlick(true)}>
          {haupt.map((n) => <span key={n.pfad} className={immerOben.has(n.pfad) ? undefined : 'ak-nur-gross'}>{n.text}</span>)}
        </span>
        <button type="button" onClick={() => signOut()}>Abmelden</button>
      </>
    );
  }
  return (
    <>
      {FEATURES.filter((f) => f.kopfzeile).map((f) => {
        const K = f.kopfzeile!;
        return <Suspense key={f.key} fallback={null}><K /></Suspense>;
      })}
      {haupt.map((n) => (
        <NavLink key={n.pfad} to={n.pfad} icon={n.icon} text={n.text} klasse={immerOben.has(n.pfad) ? undefined : 'ak-nur-gross'}>
          {n.pfad === '/wiederholen' && faellig > 0 && <span className="ak-zaehler" aria-label={`${faellig} fällig`}>{faellig}</span>}
        </NavLink>
      ))}
      <Mehr eintraege={mehr} auchKlein={haupt.filter((n) => !immerOben.has(n.pfad))} />
    </>
  );
}

export function AcademyLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const farbe = useSeitenFarbe();
  const { pathname } = useLocation();
  const stand = useSperre();
  // Auf den Seiten des Funnels (Check, Platz, Buchen) wird gearbeitet; überall sonst ist der Inhalt für Wartende blass.
  const zu = !!stand && !istFunnelSeite(pathname);
  const band = stand ? bandVon(stand) : null;

  return (
    <div className="flex min-h-screen flex-col" data-bereich={farbe}>
      <header className="ak-kopf">
        <div className="ak-wrap ak-kopf-innen">
          <AcademyLogo />
          <nav className="ak-nav" aria-label="Akademie">
            {loading ? null : user ? <Eingeloggt gesperrt={!!stand} /> : (
              <>
                <a href={`${akademieBasis()}/#lehrplan`} className="ak-nav-text">Lehrplan</a>
                <Link to="/auth">Anmelden</Link>
                <Link to="/einstieg" className="ak-knopf ak-klein-knopf" style={{ color: 'var(--ak-akt)', background: 'var(--ak-ak)' }}>Akademie starten</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {zu && band && (
        <div className="ak-band" role="status" data-stark={band.stark ? 'ja' : undefined}>
          <div className="ak-wrap ak-band-innen">
            <p className="m-0">{band.text}</p>
            <Link to={band.ziel} className={band.stark ? 'ak-knopf ak-klein-knopf' : 'ak-link'}>{band.knopf} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
        </div>
      )}

      <main className={zu ? 'flex-1 ak-zu' : 'flex-1'} aria-hidden={zu || undefined} {...ohneKlick(zu)}>{children}</main>

      <footer className="ak-fuss">
        <div className="ak-wrap ak-fuss-innen">
          <p className="m-0 max-w-xl">Matchunt Akademie · Ausbildung zum Headhunter auf Matchunt. Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</p>
          <div className="flex gap-5">
            <a href={`${WEBSITE}/impressum`}>Impressum</a>
            <a href={`${WEBSITE}/datenschutz`}>Datenschutz</a>
            <a href={`${WEBSITE}/agb`}>AGB</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Ladeanzeige im Stil der Akademie: ein Balken, der fährt. */
export function Laden() {
  return (
    <AcademyLayout>
      <div className="ak-wrap ak-seite" aria-busy="true">
        <div className="ak-balken" style={{ maxWidth: 240 }}><i style={{ ['--wert' as string]: 0.4 }} /></div>
        <p className="ak-klein mt-3">Wird geladen …</p>
      </div>
    </AcademyLayout>
  );
}
