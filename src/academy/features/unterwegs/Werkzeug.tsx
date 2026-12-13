import { useState } from 'react';
import { Check, Download } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { locate, useCourseState, type LessonContent } from '../../lib/ausbildung';
import { entfernen, speichern, useGespeichert } from './speicher';

// W24 · Werkzeug im Thema: Titel, Lesetext und Vorlage auf dem Gerät ablegen (IndexedDB).
export default function Werkzeug({ lesson }: { lesson: LessonContent }) {
  const { user } = useAuth();
  const { data: kurs } = useCourseState();
  const { liste } = useGespeichert(user?.id);
  const [fehler, setFehler] = useState('');
  const da = !!liste?.some((g) => g.id === lesson.id);
  const { module: m, lesson: l } = locate(kurs, lesson.id);

  const klick = async () => {
    if (!user) return;
    setFehler('');
    try {
      if (da) await entfernen(lesson.id);
      else await speichern({
        id: lesson.id,
        user_id: user.id,
        nummer: m && l ? `${m.sort_order}.${l.sort_order}` : null,
        titel: lesson.title,
        body: lesson.body,
        vorlage_title: lesson.vorlage_title,
        vorlage_body: lesson.vorlage_body,
      });
    } catch (e) { setFehler((e as Error).message); }
  };

  return (
    <>
      <button type="button" className="ak-knopf-rand ak-klein-knopf" aria-pressed={da} disabled={liste === null} onClick={klick}>
        {da ? <><Check className="h-4 w-4" aria-hidden="true" /> Gespeichert</> : <><Download className="h-4 w-4" aria-hidden="true" /> Für unterwegs speichern</>}
      </button>
      {fehler && <span className="ak-klein" role="alert">{fehler}</span>}
    </>
  );
}
