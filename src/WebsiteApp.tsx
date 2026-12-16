import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/lib/auth';
import { Einwilligung } from '@/components/einwilligung/Einwilligung';
import { WebsiteChat } from '@/components/website/WebsiteChat';
import { ALTE_SEITEN } from './websitePfade';

/**
 * Die öffentliche Website als eigenes, leichtes Bündel (27.11.2026). Vorher lud die Startseite die ganze App
 * (alle ~90 Seiten, rund 4 MB) und alle Sprachpakete, bevor sie etwas zeigte. Hier nur: die Website-Seiten,
 * die Einwilligung (seit 01.12.2026 eigene, ohne App-Anmeldung) und die alten Umleitungen.
 * Alle Wege in die App (/start, /auth, /recruiter/…) sind gewöhnliche Links und laden die App neu.
 */
const Startseite = lazy(() => import('./pages/Startseite'));
const Headhunter = lazy(() => import('./pages/Headhunter'));
const Akademie = lazy(() => import('./pages/Akademie'));
const Karriere = lazy(() => import('./pages/Karriere'));
const Impressum = lazy(() => import('./pages/public/Impressum'));
const Datenschutz = lazy(() => import('./pages/public/Datenschutz'));
const AGB = lazy(() => import('./pages/public/AGB'));

/** Keine Website-Adresse: einmal neu laden, dann übernimmt die App (main.tsx entscheidet nach der Adresse). */
function ZurApp() {
  useEffect(() => { window.location.replace(window.location.href); }, []);
  return null;
}

/**
 * Alte Adresse (z. B. /press, /about): echte Weiterleitung statt Sprung innerhalb der Seite, damit Google die
 * alte Seite (mit alten Texten) durch die neue ersetzt (01.12.2026).
 */
function Umleiten({ nach }: { nach: string }) {
  useEffect(() => { window.location.replace(nach); }, [nach]);
  return null;
}

export default function WebsiteApp() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<div style={{ minHeight: '100vh', background: '#fff' }} />}>
          <Routes>
            <Route path="/" element={<Startseite />} />
            <Route path="/w/:sprache" element={<Startseite />} />
            <Route path="/headhunter" element={<Headhunter />} />
            <Route path="/akademie" element={<Akademie />} />
            <Route path="/karriere" element={<Karriere />} />
            <Route path="/impressum" element={<Impressum />} />
            <Route path="/datenschutz" element={<Datenschutz />} />
            <Route path="/agb" element={<AGB />} />
            {Object.entries(ALTE_SEITEN).map(([alt, neu]) => <Route key={alt} path={alt} element={<Umleiten nach={neu} />} />)}
            <Route path="*" element={<ZurApp />} />
          </Routes>
        </Suspense>
        {/* Einwilligung aus dem Labor (24.11. gewählt): erste Frage + Einstellungen, eine Wahl für Website und Aufnahme */}
        <Einwilligung ort="website" ersteFrage />
        {/* Chat (01.12.2026): nur wenn unter Nutzung & Verhalten › Steuern eingeschaltet */}
        <WebsiteChat />
      </BrowserRouter>
    </AuthProvider>
  );
}
