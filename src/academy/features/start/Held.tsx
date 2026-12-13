import { Link } from 'react-router-dom';
import { CalendarCheck, Check } from 'lucide-react';
import { HeldKachel, KachelGeruest } from '../../components/Bento';
import { useCourseState } from '../../lib/ausbildung';
import { useMeineGruppe, wochentag } from '../../lib/gruppe';
import { usePlan } from './plan';

// Große Kachel der Übersicht (W26) vor dem Start der Gruppe (W14), solange noch keine Lernwoche festgelegt ist.
// Rechts „Bis zum Start“ im Stil des Wegs durchs Modul: Ziel und Woche aus dem Plan (academy_plans), die
// Kalender-Datei nur als Hinweis, Modul 1 freiwillig (Link aufs erste offene Thema, erledigt mit bestandenem Modul 1).

/** DATE der Datenbank („2027-01-09“) als lokaler Tagesbeginn */
const tag = (d: string) => {
  const [j, m, t] = d.split('-').map(Number);
  return new Date(j, m - 1, t);
};
/** „18:00:00“ → „18 Uhr“, „18:30:00“ → „18:30 Uhr“ */
const uhrText = (t: string) => {
  const [h, m] = t.split(':');
  return m && m !== '00' ? `${Number(h)}:${m}\u00a0Uhr` : `${Number(h)}\u00a0Uhr`;
};

function Punkt({ art }: { art?: 'fertig' | 'jetzt' }) {
  return <span className="bn-punkt" data-art={art} aria-hidden="true">{art === 'fertig' && <Check strokeWidth={3} />}</span>;
}

function Schritt({ text, art, leise, to }: { text: string; art?: 'fertig' | 'jetzt'; leise?: string; to?: string }) {
  const inhalt = (
    <>
      <Punkt art={art} />
      <span className="bn-weg-text">{text}</span>
      {leise && <span className="bn-leise">{leise}</span>}
      {art === 'fertig' && <span className="sr-only">(erledigt)</span>}
    </>
  );
  return <li>{to ? <Link to={to} className="bn-vorne">{inhalt}</Link> : <span>{inhalt}</span>}</li>;
}

export default function Held() {
  const { data: gruppe, isLoading } = useMeineGruppe();
  const { data: plan, isLoading: planLaedt } = usePlan();
  const { data: state } = useCourseState();

  if (isLoading) return <KachelGeruest gross />;
  const g = gruppe?.gruppe;
  if (!g?.starts_on || tag(g.starts_on).getTime() <= Date.now()) return null;
  if (planLaedt) return <KachelGeruest gross />;
  if (plan && plan.bloecke.length > 0) return null;

  const ziel = !!plan?.bereich;
  const modul1 = state?.modules.find((m) => m.sort_order === 1);
  const thema = modul1?.lessons.find((l) => !l.quiz_done) ?? modul1?.lessons[0];
  const leute = gruppe.mitglieder.filter((m) => m.rolle === 'teilnehmer').length;
  const live = [
    g.live_weekday && g.live_time ? `Live-Runde ${wochentag(g.live_weekday).toLowerCase()}s ${uhrText(g.live_time)}` : null,
    `${leute} ${leute === 1 ? 'Person' : 'Leute'} in der Gruppe`,
  ].filter(Boolean).join(' · ');

  const rechts = (
    <>
      <p className="bn-bereich">Bis zum Start</p>
      <ol className="bn-weg">
        <Schritt text="Ziel festlegen" art={ziel ? 'fertig' : 'jetzt'} />
        <Schritt text="Lernwoche planen" art={ziel ? 'jetzt' : undefined} />
        <Schritt text="Kalender-Datei laden" />
        {modul1 && (
          modul1.passed
            ? <Schritt text="Modul 1 schon lesen" art="fertig" leise="freiwillig" />
            : <Schritt text="Modul 1 schon lesen" leise="freiwillig" to={thema ? `/thema/${thema.id}` : `/modul/${modul1.id}`} />
        )}
      </ol>
      <p className="bn-meta bn-unten">{live}</p>
    </>
  );

  return (
    <HeldKachel
      icon={CalendarCheck}
      bereich="Vor dem Start"
      titel={`Start am ${tag(g.starts_on).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}`}
      text="Leg dein Ziel und deine Lernwoche fest. Etwa 5 Minuten."
      knopf={{ text: 'Dein Start', to: '/start' }}
      rechts={rechts}
    />
  );
}
