import { useEffect, useState } from 'react';
import { CalendarClock, Download, Lock, Phone, PhoneOff, Play, Users } from 'lucide-react';
import { AcadLayout, Muted, Ok, Panel, useProto } from './shared';

const ETAPPEN = [
  'Das Spielfeld', 'Die Stelle verstehen', 'Markt kartieren und finden', 'Ansprechen',
  'Das Kandidatengespräch', 'Vorstellen, das überzeugt', 'Begleiten bis zum Start', 'Sauber und selbstständig arbeiten',
];

/* A4 – Mein Lernweg */
export function LernwegScreen() {
  const { go } = useProto();
  const [sel, setSel] = useState(3);
  return (
    <AcadLayout member>
      <section className="mx-auto max-w-6xl px-5 py-10">
        <p className="eyebrow">Gruppe Sales April 2027 · Woche 3 von 6</p>
        <h1 className="mt-2 font-display text-4xl">Hallo Jana</h1>
        <Muted className="mt-1">Prüfung ab 24. Mai* · Lernpartner Murat K.</Muted>

        <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {ETAPPEN.map((t, i) => (
            <button
              key={t}
              onClick={() => setSel(i)}
              className={`rounded-xl border p-2 text-left text-xs transition ${i < 3 ? 'border-[hsl(152_56%_48%/0.4)] text-emerald' : i === 3 ? 'border-[hsl(41_88%_64%/0.6)] text-gold' : 'border-[hsl(40_30%_90%/0.1)] text-[hsl(40_8%_55%)]'} ${sel === i ? 'ring-1 ring-[hsl(41_88%_64%/0.6)]' : ''}`}
            >
              <div className="font-display text-lg">{i}</div>
              {i < 3 ? '✓ ' : i > 3 ? <Lock className="mr-1 inline h-3 w-3" /> : ''}{t}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Panel className="lg:col-span-2">
            <p className="eyebrow">Als Nächstes · Etappe {sel} · {ETAPPEN[sel]}</p>
            {sel === 3 ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="font-semibold">Lektion 12 · Der erste Anruf: 60 Sekunden, die erlaubt sind</p><Muted>Video 8 Min · Vorlage · 3 Fragen</Muted></div>
                  <button onClick={() => go('lektion')} className="btn-gold shrink-0 px-5 py-2 text-sm">Weiterlernen</button>
                </div>
                <div className="rule" />
                <div className="flex items-center justify-between gap-3">
                  <div><p className="font-semibold">Training · Kaltanruf, Stufe 2</p><Muted>1 von 2 geschafft · zählt für die Eintrittskarte</Muted></div>
                  <button onClick={() => go('training')} className="btn-ghost-acad shrink-0 px-4 py-1.5 text-sm">Üben</button>
                </div>
                <div className="rule" />
                <div className="flex items-center justify-between gap-3">
                  <div><p className="font-semibold">Übungsmandat · Stück 3 Suchaufträge</p><Muted>fällig Freitag</Muted></div>
                  <button onClick={() => go('uebungsmandat')} className="btn-ghost-acad shrink-0 px-4 py-1.5 text-sm">Öffnen</button>
                </div>
              </div>
            ) : sel < 3 ? (
              <Muted className="mt-3">Abgeschlossen: 3 Lektionen, Training mit allen Pflichtpunkten, Etappen-Check bestanden. Die Fragen dazu kommen nach 7 und 21 Tagen noch einmal.</Muted>
            ) : (
              <Muted className="mt-3">Öffnet sich, sobald Etappe 3 mit dem Etappen-Check abgeschlossen ist.</Muted>
            )}
          </Panel>

          <div className="space-y-4">
            <Panel>
              <p className="flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4 text-gold" />Live-Runde</p>
              <Muted className="mt-1">Dienstag 18:00 · Telefon-Rollenspiele in Paaren, mit Trainerin Lea</Muted>
              <button className="btn-ghost-acad mt-3 px-4 py-1.5 text-sm">Teilnehmen</button>
            </Panel>
            <Panel>
              <p className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4 text-gold" />Lernpartner</p>
              <Muted className="mt-1">Murat K. · gemeinsames Rollenspiel Donnerstag 19:00</Muted>
            </Panel>
            <Panel>
              <p className="font-semibold">Abruffragen</p>
              <Muted className="mt-1">4 Fragen aus früheren Etappen · etwa 3 Minuten</Muted>
              <button className="btn-ghost-acad mt-3 px-4 py-1.5 text-sm">Starten</button>
            </Panel>
          </div>
        </div>

        <Panel className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-semibold">Weg zur Prüfung</p><Muted>Eintrittskarte: alle 8 Etappen-Checks und jedes Training zweimal mit allen Pflichtpunkten</Muted></div>
            <div className="flex gap-6 text-sm">
              <div><div className="font-display text-2xl">3 / 8</div><Muted>Etappen-Checks</Muted></div>
              <div><div className="font-display text-2xl">5 / 12</div><Muted>Trainings</Muted></div>
            </div>
          </div>
        </Panel>
      </section>
    </AcadLayout>
  );
}

/* A5 – Lektion */
export function LektionScreen() {
  const { go } = useProto();
  const [answer, setAnswer] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [err, setErr] = useState('');
  const options = ['Ich stelle die Stelle in Ruhe ausführlich vor', 'Ich schlage einen Termin außerhalb der Arbeitszeit vor', 'Ich schicke sofort die Anzeige an seine Firmen-Mail'];
  const lessons = ['10 Die Nachricht, die beantwortet wird', '11 Drei Kontakte, zwei Kanäle, zehn Tage', '12 Der erste Anruf'];
  return (
    <AcadLayout member>
      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-10 lg:grid-cols-[1fr_280px]">
        <div>
          <p className="eyebrow">Etappe 3 · Ansprechen</p>
          <h1 className="mt-2 font-display text-3xl">Lektion 12 · Der erste Anruf: 60 Sekunden, die erlaubt sind</h1>
          <div className="mt-5 flex aspect-video items-center justify-center rounded-2xl border border-[hsl(40_30%_90%/0.1)] bg-[hsl(30_8%_8%)]">
            <div className="text-center"><Play className="mx-auto h-10 w-10 text-gold" /><Muted className="mt-2">Video 7:40 · ein echter Anruf, Satz für Satz kommentiert</Muted></div>
          </div>
          <Panel className="mt-4">
            <div className="flex items-center justify-between gap-3">
              <div><p className="font-semibold">Vorlage · Leitfaden Erstanruf</p><Muted>1 Seite: Name, Zweck, Interessefrage, Termin nach Feierabend, drei Einwände mit Antworten</Muted></div>
              <button className="btn-ghost-acad shrink-0 px-4 py-1.5 text-sm"><Download className="mr-1 inline h-4 w-4" />PDF</button>
            </div>
          </Panel>
          <Panel className="mt-4 space-y-2">
            <p className="font-semibold">Drei Fragen zum Abschluss · Frage 1 von 3</p>
            <Muted>Du rufst am Arbeitsplatz an. Der Kandidat sagt: „Erzählen Sie mal mehr.“ Was tust du?</Muted>
            {options.map((o, i) => (
              <label key={o} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${checked && i === 1 ? 'border-[hsl(152_56%_48%/0.6)]' : checked && answer === i ? 'border-red-400/60' : 'border-[hsl(40_30%_90%/0.12)]'}`}>
                <input type="radio" checked={answer === i} onChange={() => { setAnswer(i); setChecked(false); setErr(''); }} /> {o}
              </label>
            ))}
            {err && <p className="text-sm text-red-400">{err}</p>}
            {checked && (
              <p className={`text-sm ${answer === 1 ? 'text-emerald' : 'text-red-300'}`}>
                {answer === 1 ? 'Richtig. Am Arbeitsplatz nur kurz: Interesse klären, dann ein Termin nach Feierabend (BGH-Regeln).' : 'Nicht ganz. Am Arbeitsplatz darfst du nur kurz Interesse klären. Details gehören in einen Termin außerhalb der Arbeitszeit.'}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <button onClick={() => (answer === null ? setErr('Wähle zuerst eine Antwort.') : setChecked(true))} className="btn-gold px-5 py-2 text-sm">Antwort prüfen</button>
              <button onClick={() => go('training')} className="btn-ghost-acad px-5 py-2 text-sm">Jetzt üben: Kaltanruf</button>
            </div>
            <Muted>Diese Fragen kommen nach 2, 7 und 21 Tagen wieder.</Muted>
          </Panel>
        </div>
        <aside>
          <Panel className="p-4">
            <p className="eyebrow mb-2">Etappe 3</p>
            {lessons.map((l, i) => <p key={l} className={`py-1.5 text-sm ${i === 2 ? 'text-gold' : 'text-[hsl(40_8%_70%)]'}`}>{i < 2 ? '✓ ' : '▸ '}{l}</p>)}
            <div className="rule my-2" />
            <p className="py-1 text-sm text-[hsl(40_8%_70%)]">Training: Kaltanruf</p>
            <p className="py-1 text-sm text-[hsl(40_8%_70%)]">Übungsmandat: Ansprache-Folge</p>
            <p className="py-1 text-sm text-[hsl(40_8%_55%)]"><Lock className="mr-1 inline h-3 w-3" />Etappen-Check (ab 80 %)</p>
          </Panel>
        </aside>
      </section>
    </AcadLayout>
  );
}

/* A6 – Trainingsraum */
const CALL = [
  ['Thomas', 'Brandt.'],
  ['Du', 'Hallo Herr Brandt, mein Name ist Jana Meier, ich bin Headhunterin. Haben Sie eine halbe Minute?'],
  ['Thomas', 'Ich sitze im Großraumbüro. Worum geht es?'],
  ['Du', 'Um eine Vertriebsrolle bei einem Antriebshersteller. Wäre ein Wechsel für Sie grundsätzlich ein Thema?'],
  ['Thomas', 'Kommt drauf an. Erzählen Sie mal mehr.'],
  ['Du', 'Gern. Die Firma hat 800 Mitarbeitende, die Rolle betreut die großen OEM-Kunden, das Gehalt liegt …'],
  ['Thomas', 'Moment, mein Chef kommt gerade. Ich muss Schluss machen.'],
] as const;

export function TrainingScreen() {
  const [state, setState] = useState<'prep' | 'live' | 'done'>('prep');
  const [n, setN] = useState(0);
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    if (state !== 'live') return;
    if (n >= CALL.length) { const t = setTimeout(() => setState('done'), 900); return () => clearTimeout(t); }
    const t = setTimeout(() => setN((x) => x + 1), 1400);
    return () => clearTimeout(t);
  }, [state, n]);
  useEffect(() => {
    if (state !== 'live') return;
    const t = setInterval(() => setSecs((s) => s + 23), 1000);
    return () => clearInterval(t);
  }, [state]);

  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const start = () => { setN(0); setSecs(0); setState('live'); };

  return (
    <AcadLayout member>
      <section className="mx-auto max-w-6xl px-5 py-10">
        <p className="eyebrow">Trainingsraum · Etappe 3</p>
        <h1 className="mt-2 font-display text-3xl">Kaltanruf · Stufe 2 von 3</h1>
        <Muted className="mt-1">Nur zum Üben. Zählt nicht für die Zulassung. Keine Auswertung von Stimme oder Stimmung.</Muted>

        <div className="mt-6 grid gap-4 lg:grid-cols-[300px_1fr]">
          <Panel>
            <p className="eyebrow">Dein Gesprächspartner</p>
            <p className="mt-2 font-display text-2xl">Thomas, 41</p>
            <Muted className="mt-1">Key Account Manager bei einem Zulieferer · sitzt im Großraumbüro, hat wenig Zeit</Muted>
            <div className="rule my-3" />
            <p className="text-sm font-semibold">Dein Ziel</p>
            <Muted>Interesse klären und einen Termin außerhalb der Arbeitszeit vereinbaren. Höchstens 3 Minuten.</Muted>
            <div className="rule my-3" />
            <Muted>Was Thomas nur auf gute Fragen verrät, siehst du erst nach dem Gespräch.</Muted>
          </Panel>

          <Panel>
            {state === 'prep' && (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                <Phone className="h-10 w-10 text-gold" />
                <p className="mt-3 font-semibold">Bereit?</p>
                <Muted>Thomas nimmt nach dem zweiten Klingeln ab.</Muted>
                <button onClick={start} className="btn-gold mt-5 px-6 py-2.5 text-sm">Anruf starten</button>
              </div>
            )}
            {state !== 'prep' && (
              <>
                <div className="flex items-center justify-between">
                  <span className={`chip ${state === 'live' ? 'chip-gold' : 'chip-emerald'}`}>{state === 'live' ? `Anruf läuft · ${time}` : 'Beendet · 3:12'}</span>
                  {state === 'live' && <button onClick={() => setState('done')} className="btn-ghost-acad px-4 py-1.5 text-sm"><PhoneOff className="mr-1 inline h-4 w-4" />Auflegen</button>}
                </div>
                <div className="mt-3 space-y-1.5 text-sm">
                  {CALL.slice(0, state === 'done' ? CALL.length : n).map(([who, text], i) => (
                    <p key={i}><span className={who === 'Du' ? 'text-[hsl(40_8%_65%)]' : 'text-gold'}>{who}:</span> {text}</p>
                  ))}
                </div>
              </>
            )}
            {state === 'done' && (
              <div className="mt-5 space-y-3">
                <div className="rule" />
                <p className="font-semibold">Rückmeldung · Dauer 3:12 (Ziel höchstens 3:00)</p>
                <div className="space-y-2 text-sm">
                  <p><Ok /> Name und Zweck genannt <span className="text-[hsl(40_8%_60%)]">· „mein Name ist Jana Meier, ich bin Headhunterin“ 0:04</span></p>
                  <p><Ok /> Interesse geklärt <span className="text-[hsl(40_8%_60%)]">· „Wäre ein Wechsel grundsätzlich ein Thema?“ 0:41</span></p>
                  <p><span className="chip border-red-400/50 text-red-300">✗</span> Termin außerhalb der Arbeitszeit <span className="text-[hsl(40_8%_60%)]">· ab 1:50 hast du Details zur Stelle erzählt, statt einen Termin vorzuschlagen</span></p>
                  <p><Ok /> Kein Kundenname genannt</p>
                </div>
                <div className="rounded-xl border border-[hsl(41_88%_64%/0.3)] p-3 text-sm">
                  <span className="text-gold">Was Thomas verschwiegen hat:</span> Er ist seit zwei Monaten in einem anderen Prozess. Frag nächstes Mal: „Schauen Sie sich gerade woanders um?“
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={start} className="btn-gold px-5 py-2 text-sm">Nochmal, Stufe 2</button>
                  <button className="btn-ghost-acad px-4 py-2 text-sm">An Lernpartner schicken</button>
                  <button className="btn-ghost-acad px-4 py-2 text-sm">Aufnahme anhören</button>
                </div>
                <Muted>Geschafft zählt erst, wenn alle Pflichtpunkte erfüllt sind. Du brauchst 2 davon für die Eintrittskarte.</Muted>
              </div>
            )}
          </Panel>
        </div>
      </section>
    </AcadLayout>
  );
}

/* A7 – Übungsmandat */
const STUECKE = ['Suchstrategie', 'Marktkarte (30 Firmen)', 'Suchaufträge', 'Ansprache-Folge', 'Gespräch erfassen', 'Einreichung', 'Übergabeplan'];

export function UebungsmandatScreen() {
  const [open, setOpen] = useState(2);
  const [submitted, setSubmitted] = useState(false);
  const status = (i: number) => (i < 2 ? 'fertig' : i === 2 ? (submitted ? 'abgegeben' : 'offen') : 'später');
  return (
    <AcadLayout member>
      <section className="mx-auto max-w-6xl px-5 py-10">
        <p className="eyebrow">Übungsmandat · fiktive Firma</p>
        <h1 className="mt-2 font-display text-3xl">Wendt Antriebstechnik GmbH* · Key Account Manager Industrie</h1>
        <Muted className="mt-1">Gesucht wird im Übungsmarkt mit 1.000 erfundenen Profilen. So sammelt niemand echte Personendaten für Übungen.</Muted>

        <div className="mt-6 grid gap-4 lg:grid-cols-[280px_1fr]">
          <Panel className="p-3">
            {STUECKE.map((s, i) => (
              <button key={s} onClick={() => i <= 2 && setOpen(i)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${open === i ? 'bg-[hsl(41_88%_64%/0.08)] text-gold' : ''} ${i > 2 ? 'cursor-default text-[hsl(40_8%_50%)]' : ''}`}>
                <span>{i + 1} {s}</span>
                <span className={`chip ${status(i) === 'fertig' ? 'chip-emerald' : status(i) === 'offen' ? 'chip-gold' : ''}`}>{status(i)}</span>
              </button>
            ))}
          </Panel>

          {open < 2 ? (
            <Panel>
              <p className="font-semibold">{open + 1} {STUECKE[open]}</p>
              <Muted className="mt-1">Abgegeben am {open === 0 ? '14.04.' : '21.04.'} · Rückmeldung von Trainerin Lea, als würde der Kunde lesen:</Muted>
              <div className="mt-3 rounded-xl border border-[hsl(41_88%_64%/0.3)] p-3 text-sm">
                {open === 0
                  ? '„Muss-Kriterium 4 (SAP-Kenntnisse) ist ein Wunsch, kein Muss. Dafür fehlt die Reisebereitschaft, die steht im Briefing. Wechselargumente gut, besonders das zweite.“'
                  : '„30 Firmen, sauber begründet. Zwei davon sind Kunden der Übungsfirma, die hättest du streichen müssen (Kundenschutz).“'}
              </div>
            </Panel>
          ) : (
            <Panel className="space-y-3">
              <div className="flex items-center justify-between"><p className="font-semibold">3 Suchaufträge</p><span className="chip chip-gold">fällig Freitag</span></div>
              <div>
                <Muted>Boolean-String für LinkedIn</Muted>
                <div className="mt-1 rounded-lg border border-[hsl(40_30%_90%/0.14)] px-3 py-2 font-mono text-xs">("Key Account" OR KAM) AND (Antrieb* OR Getriebe OR Motoren) NOT (Praktikant OR Werkstudent)</div>
              </div>
              <div>
                <Muted>X-Ray-Suche für XING über Google</Muted>
                <div className="mt-1 rounded-lg border border-[hsl(40_30%_90%/0.14)] px-3 py-2 font-mono text-xs">site:xing.com/profile "Key Account" Antriebstechnik Bielefeld</div>
              </div>
              <div>
                <Muted>KI-Suchauftrag in Alltagssprache</Muted>
                <div className="mt-1 rounded-lg border border-[hsl(40_30%_90%/0.14)] px-3 py-2 text-sm">Vertriebler, die Großkunden im Maschinenbau betreuen, 5–12 Jahre Erfahrung, Raum Ostwestfalen, gern mit Technik-Ausbildung</div>
              </div>
              <div className="rounded-xl border border-[hsl(40_30%_90%/0.1)] p-3 text-sm">
                Im Übungsmarkt gefunden: <b>38 Profile</b> · Wie viele davon zu deinen Muss-Kriterien passen, siehst du nach der Abgabe.
              </div>
              {submitted ? (
                <p className="text-sm text-emerald">Abgegeben. Lea antwortet bis Montag, als wäre sie der Kunde.</p>
              ) : (
                <div className="flex gap-2">
                  <button onClick={() => setSubmitted(true)} className="btn-gold px-5 py-2 text-sm">Abgeben</button>
                  <button className="btn-ghost-acad px-4 py-2 text-sm">Entwurf speichern</button>
                </div>
              )}
            </Panel>
          )}
        </div>
      </section>
    </AcadLayout>
  );
}
