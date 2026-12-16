import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy } from 'lucide-react';
import { AcademyLayout, Laden } from '../components/AcademyLayout';
import { useCourseState, useNotes, zeitmarke } from '../lib/ausbildung';

// Alle Notizen als persönliches Playbook (Vorbild: Masterplan, Notizen exportieren). Privat: nur die
// eigene Person sieht sie (Row Level Security in academy_notes).

export default function NotizenPage() {
  const { data: state, isLoading: l1 } = useCourseState();
  const { data: notes, isLoading: l2 } = useNotes();
  const [kopiert, setKopiert] = useState(false);
  if (l1 || l2) return <Laden />;

  const themen = (state?.modules ?? []).flatMap((m) => m.lessons.map((l) => ({ id: l.id, nr: `${m.sort_order}.${l.sort_order}`, titel: l.title })));
  const gruppen = themen.map((t) => ({ ...t, notizen: (notes ?? []).filter((n) => n.lesson_id === t.id) })).filter((g) => g.notizen.length);

  const alsText = () => gruppen.map((g) => [`${g.nr} ${g.titel}`, ...g.notizen.map((n) => [n.quote ? `„${n.quote}“` : '', n.body].filter(Boolean).join('\n'))].join('\n\n')).join('\n\n---\n\n');
  const kopieren = async () => {
    try { await navigator.clipboard.writeText(`Mein Playbook · Matchunt Akademie\n\n${alsText()}`); setKopiert(true); setTimeout(() => setKopiert(false), 2000); } catch { setKopiert(false); }
  };

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Notizen</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="ak-h1">Dein Playbook</h1>
          {gruppen.length > 0 && (
            <button type="button" onClick={kopieren} className="ak-knopf-rand ak-klein-knopf">
              {kopiert ? <><Check className="h-4 w-4" /> Kopiert</> : <><Copy className="h-4 w-4" /> Alles kopieren</>}
            </button>
          )}
        </div>
        <p className="ak-text ak-leise mt-4">Alles, was du dir in den Themen markiert und aufgeschrieben hast. Nur du siehst es.</p>

        {gruppen.length === 0 ? (
          <div className="ak-karte mt-10 p-6">
            <p className="m-0 font-semibold">Noch keine Notizen</p>
            <p className="ak-klein mt-1">Markiere in einem Thema eine Stelle und tipp auf „Als Notiz speichern“.</p>
            <Link to="/dashboard" className="ak-knopf-rand mt-5">Zum Lernweg</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-10">
            {gruppen.map((g) => (
              <section key={g.id}>
                <Link to={`/thema/${g.id}`} className="ak-h3 no-underline" style={{ color: 'inherit' }}>{g.nr} {g.titel}</Link>
                <div className="mt-4 grid gap-3">
                  {g.notizen.map((n) => (
                    <div key={n.id} className="ak-karte p-5">
                      {n.sekunde != null && <p className="ak-klein m-0 mb-2 ak-zahl">im Video bei {zeitmarke(n.sekunde)}</p>}
                      {n.quote && <p className="m-0 border-l-2 pl-3" style={{ borderColor: 'var(--ak-ak)' }}>„{n.quote}“</p>}
                      {n.body && <p className={`m-0 ${n.quote ? 'mt-3' : ''}`}>{n.body}</p>}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </AcademyLayout>
  );
}
