import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { WEBSITE } from '../lib/adressen';
import { useAuth } from '@/lib/auth';
import { AkademieMarke } from './AcademyLayout';

/**
 * Rahmen für den Weg in die Akademie (Marko, 16.12.2026: „orientiere dich vom Design an unseren bisherigen … bei
 * Kunde und Headhunter“). Wie dort (components/onboarding/OnboardingFrame, Fassung M3): grauer Grund, ein weißes
 * Blatt in der Mitte, Marke oben, rundes Zeichen, Titel mittig, ein Knopf über die volle Breite, darunter Punkte
 * für die Kapitel. Die Akademie selbst (Lernweg, auch gesperrt) behält AcademyLayout.
 */
export const KAPITEL = ['Anmelden', 'Eignungscheck', 'Paket', 'Bezahlen'] as const;

export function FunnelBlatt({ stufe, icon: Icon, titel, text, zurueck, children }: {
  /** 0 bis 3 = Kapitel, 4 = alles erledigt */
  stufe: number; icon: LucideIcon; titel: string; text?: ReactNode;
  zurueck?: { text: string; zu: string; aussen?: boolean };
  children?: ReactNode;
}) {
  const { user, signOut } = useAuth();
  return (
    <div className="fb">
      <header className="fb-kopf">
        <div>
          {zurueck && (zurueck.aussen
            ? <a href={zurueck.zu} className="fb-zurueck"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{zurueck.text}</a>
            : <Link to={zurueck.zu} className="fb-zurueck"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{zurueck.text}</Link>)}
        </div>
        <span className="ak-marke"><AkademieMarke /></span>
        <div>{user && <button type="button" className="fb-zurueck" onClick={() => signOut()}>Abmelden</button>}</div>
      </header>
      <main className="fb-haupt">
        <div className="fb-blatt">
          <span className="fb-zeichen" aria-hidden="true"><Icon className="h-5 w-5" /></span>
          <h1 className="fb-titel">{titel}</h1>
          {text && <p className="fb-text">{text}</p>}
          {children && <div className="fb-inhalt">{children}</div>}
        </div>
        <ol className="fb-punkte" aria-label="Dein Weg in die Akademie">
          {KAPITEL.map((k, i) => (
            <li key={k} title={k} aria-current={stufe === i ? 'step' : undefined} data-art={i < stufe ? 'war' : undefined}>
              <span className="sr-only">{k}{i < stufe ? ', erledigt' : ''}</span>
            </li>
          ))}
        </ol>
      </main>
      <footer className="fb-fuss">
        <span>Matchunt Akademie · Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</span>
        <a href={`${WEBSITE}/impressum`}>Impressum</a>
        <a href={`${WEBSITE}/datenschutz`}>Datenschutz</a>
      </footer>
    </div>
  );
}

/** Ladeanzeige im selben Rahmen, damit der Weg beim Laden nicht kurz das Menü der Akademie zeigt. */
export function BlattLaden() {
  return (
    <div className="fb" aria-busy="true">
      <header className="fb-kopf"><div /><span className="ak-marke"><AkademieMarke /></span><div /></header>
      <main className="fb-haupt">
        <div className="fb-blatt">
          <div className="ak-balken mx-auto" style={{ maxWidth: 240 }}><i style={{ ['--wert' as string]: 0.4 }} /></div>
          <p className="fb-text">Wird geladen …</p>
        </div>
      </main>
    </div>
  );
}
