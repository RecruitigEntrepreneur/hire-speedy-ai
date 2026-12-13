import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AcademyLayout } from '../components/AcademyLayout';
import { AUSBILDUNG_SLUG } from '../lib/ausbildung';
import { featureAn } from '../features';

const db = supabase as unknown as { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

interface PublicModule { id: string; title: string; description: string; sort_order: number; lessons: { title: string; sort_order: number }[] }

/** Öffentlicher Lehrplan (veröffentlichte Module und Themen sind auch ohne Login lesbar). */
function useLehrplan() {
  return useQuery({
    queryKey: ['academy', 'lehrplan'],
    queryFn: async (): Promise<PublicModule[]> => {
      const { data: course } = await db.from('academy_courses').select('id').eq('slug', AUSBILDUNG_SLUG).eq('published', true).maybeSingle();
      if (!course) return [];
      const { data: modules } = await db.from('academy_modules').select('id,title,description,sort_order')
        .eq('course_id', course.id).order('sort_order', { ascending: true });
      const ids = (modules ?? []).map((m: { id: string }) => m.id);
      const { data: lessons } = ids.length
        ? await db.from('academy_lessons').select('module_id,title,sort_order').in('module_id', ids).order('sort_order', { ascending: true })
        : { data: [] };
      return (modules ?? []).map((m: PublicModule & { id: string }) => ({
        ...m,
        lessons: (lessons ?? []).filter((l: { module_id: string }) => l.module_id === m.id),
      }));
    },
  });
}

// Reihenfolge ist echt: so läuft die Ausbildung in der App heute.
const SCHRITTE: [string, string][] = [
  ['Lesen', 'Acht Module mit je drei Themen. Jedes beginnt mit einem Lernziel.'],
  ['Abfragen', 'Nach jedem Thema Fallfragen, sofort mit Begründung.'],
  ['Wiederholen', 'Die Fragen kommen nach 2, 7 und 21 Tagen wieder.'],
  ['Modul-Test', 'Das nächste Modul öffnet sich erst nach dem Test.'],
  ['Zulassung', 'Arbeitsprobe und Live-Prüfung vor zwei Headhuntern. Danach echte Stellen.'],
];

export default function AcademyLanding() {
  const { data: modules, isLoading } = useLehrplan();

  return (
    <AcademyLayout>
      <section className="ak-wrap" style={{ paddingTop: 'clamp(48px, 8vw, 112px)', paddingBottom: 'clamp(40px, 6vw, 80px)' }}>
        <p className="ak-dach">Ausbildung zum Headhunter</p>
        <h1 className="ak-h1 mt-3" style={{ fontSize: 'clamp(40px, 6vw, 80px)', maxWidth: '12em' }}>Das Schwerste bringst du schon mit.</h1>
        <p className="ak-text ak-leise mt-5">Wer seine Branche kennt, lernt hier das Handwerk der Besetzung. Die Kunden bringt Matchunt.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {featureAn('eignung')
            ? <Link to="/auth?mode=signup&next=%2Fbewerbung" className="ak-knopf">Eignungscheck starten <ArrowRight className="h-4 w-4" /></Link>
            : <Link to="/auth?mode=signup" className="ak-knopf">Konto erstellen <ArrowRight className="h-4 w-4" /></Link>}
          <a href="#lehrplan" className="ak-knopf-rand">Lehrplan ansehen</a>
        </div>
      </section>

      <section id="ablauf" className="ak-wrap">
        <h2 className="ak-h2">So läuft die Ausbildung</h2>
        <ol className="ak-liste mt-6 grid gap-3 md:grid-cols-5">
          {SCHRITTE.map(([t, s], i) => (
            <li key={t} className="ak-karte grid content-start gap-3 p-5">
              <span className="ak-nr" data-art="offen">{i + 1}</span>
              <span className="font-semibold">{t}</span>
              <span className="ak-klein">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="lehrplan" className="ak-wrap mt-16" style={{ scrollMarginTop: 80 }}>
        <h2 className="ak-h2">Der Lehrplan</h2>
        <p className="ak-text ak-leise mt-3">Akquise lernst du hier nicht. Die Kunden bringt Matchunt, alle 24 Themen drehen sich ums Besetzen.</p>
        {isLoading ? (
          <div className="ak-balken mt-8 max-w-[240px]"><i style={{ ['--wert' as string]: 0.4 }} /></div>
        ) : modules && modules.length ? (
          <ol className="ak-liste mt-6">
            {modules.map((m) => (
              <li key={m.id} className="ak-zeile grid-cols-[32px_minmax(0,1fr)]">
                <span className="ak-nr">{m.sort_order}</span>
                <span className="min-w-0">
                  <span className="ak-zeile-titel">{m.title}</span>
                  <span className="ak-klein mt-1 block">{m.lessons.map((l) => l.title).join(' · ')}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="ak-text mt-6">Der Lehrplan wird gerade veröffentlicht.</p>
        )}
      </section>

      <section className="ak-wrap mt-16 grid gap-4 md:grid-cols-2">
        <div className="ak-karte p-6">
          <h2 className="ak-h3">Gut, wenn du</h2>
          <ul className="mt-3 grid gap-1.5 pl-5" style={{ listStyle: 'disc' }}>
            <li>Leute deiner Branche beim Vornamen kennst</li>
            <li>nach einem Nein weitertelefonierst</li>
            <li>acht Stunden pro Woche freihältst</li>
          </ul>
        </div>
        <div className="ak-karte p-6">
          <h2 className="ak-h3">Lass es, wenn du</h2>
          <ul className="mt-3 grid gap-1.5 pl-5" style={{ listStyle: 'disc' }}>
            <li>schnelles Geld nebenbei suchst</li>
            <li>ungern telefonierst</li>
            <li>in drei Monaten davon leben musst</li>
          </ul>
        </div>
      </section>

      {featureAn('selbsttest') && (
        <section className="ak-wrap mt-4">
          <Link to="/selbsttest" className="ak-zeile ak-rahmen grid-cols-[minmax(0,1fr)_auto] px-6 no-underline" style={{ color: 'inherit' }}>
            <span>
              <span className="ak-zeile-titel">Unsicher, ob der Beruf zu dir passt?</span>
              <span className="ak-klein mt-1 block">Zwölf Fragen, etwa vier Minuten, ohne Konto.</span>
            </span>
            <span className="ak-link">Selbsttest <ArrowRight className="h-4 w-4" /></span>
          </Link>
        </section>
      )}

      <section className="ak-wrap mt-4">
        <div className="ak-rahmen p-6">
          <h2 className="ak-h3">Was wir nicht versprechen</h2>
          <p className="ak-text mt-2">
            Das Bestehen begründet keinen Anspruch auf Stellen oder Aufträge, und niemand kann dir ein Einkommen zusagen.
            Das erste Honorar kommt oft erst Monate nach einer Zusage, weil Kündigungsfristen laufen.
          </p>
        </div>
      </section>
    </AcademyLayout>
  );
}
