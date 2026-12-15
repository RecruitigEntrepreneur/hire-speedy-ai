import { Suspense, useEffect } from 'react';
import { FEATURES } from './features';
import { Laden } from './components/AcademyLayout';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/lib/auth';
import './academy.css';

import { WEBSITE_AKADEMIE } from './lib/adressen';
import AcademyLanding from './pages/AcademyLanding';
import AcademyAuth from './pages/AcademyAuth';
import AusbildungPage from './pages/AusbildungPage';
import ModulPage from './pages/ModulPage';
import ThemaPage from './pages/ThemaPage';
import AbfragePage from './pages/AbfragePage';
import ModulTestPage from './pages/ModulTestPage';
import WiederholenPage from './pages/WiederholenPage';
import NotizenPage from './pages/NotizenPage';

const queryClient = new QueryClient();

/** Matchunt-Stil für die ganze Akademie, auch für Toasts und Dialoge im Portal (academy.css). */
// Farbe je Bereich (Lernen, Üben, Gruppe, Prüfung), freigegeben am 12.12.2026 als Ausnahme vom
// Matchunt-Leitfaden nur für die Akademie. Auf false: alles wieder neutral (nur Blau-Knopf und Grün).
const BEREICHSFARBEN = true;

/** „/“: angemeldet auf den Lernweg. Abgemeldet zur Akademie-Seite der Website, wenn ihre Adresse bekannt ist
 *  (WEBSITE_AKADEMIE), sonst die eigene Startseite der App, damit nie auf eine Seite geleitet wird, die es nicht gibt. */
function StartWeiterleitung() {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!loading && !user && WEBSITE_AKADEMIE) window.location.replace(WEBSITE_AKADEMIE);
  }, [loading, user]);
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return WEBSITE_AKADEMIE ? null : <AcademyLanding />;
}

function useAkademieStil() {
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('akademie');
    html.classList.remove('dark');
    if (BEREICHSFARBEN) html.dataset.farben = 'an';
    return () => { html.classList.remove('akademie'); delete html.dataset.farben; };
  }, []);
}

/** Akademie-Zugang nur mit Anmeldung. Die Akademie vergibt nie eine Plattform-Rolle
 *  und ist vom Matchunt-Dashboard getrennt; dorthin geht es erst nach Zulassung,
 *  Vertrag und Freischaltung. */
function AcademyProtected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="min-h-screen" aria-busy="true" />;
  if (!user) return <Navigate to={`/auth?next=${encodeURIComponent(location.pathname)}`} replace />;
  return <>{children}</>;
}

const guard = (el: React.ReactNode) => <AcademyProtected>{el}</AcademyProtected>;

/** Jede neue Seite beginnt oben (außer bei Sprungmarken wie #lehrplan). */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash]);
  return null;
}

function AcademyRoutes() {
  useAkademieStil();
  return (
    <>
    <ScrollToTop />
    <Routes>
      <Route path="/" element={<StartWeiterleitung />} />
      <Route path="/auth" element={<AcademyAuth />} />
      <Route path="/dashboard" element={guard(<AusbildungPage />)} />
      <Route path="/modul/:moduleId" element={guard(<ModulPage />)} />
      <Route path="/modul/:moduleId/test" element={guard(<ModulTestPage />)} />
      <Route path="/thema/:lessonId" element={guard(<ThemaPage />)} />
      <Route path="/thema/:lessonId/abfrage" element={guard(<AbfragePage />)} />
      <Route path="/wiederholen" element={guard(<WiederholenPage />)} />
      <Route path="/notizen" element={guard(<NotizenPage />)} />
      {/* Zusätzliche Funktionen (W4–W25), abschaltbar in features/index.ts */}
      {FEATURES.flatMap((f) => (f.routen ?? []).map(({ pfad, Seite, oeffentlich }) => {
        const seite = <Suspense fallback={<Laden />}><Seite /></Suspense>;
        return <Route key={`${f.key}:${pfad}`} path={pfad} element={oeffentlich ? seite : guard(seite)} />;
      }))}
      <Route path="/kurs/*" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}

const AcademyApp = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <div className="academy-shell">
            <AcademyRoutes />
          </div>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default AcademyApp;
