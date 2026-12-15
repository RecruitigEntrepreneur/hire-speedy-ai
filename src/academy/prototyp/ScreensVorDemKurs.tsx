import { useEffect, useState } from 'react';
import { ArrowRight, Check, Mic, Phone, PhoneOff } from 'lucide-react';
import { AcadLayout, Muted, Panel, useProto } from './shared';

/* A1 – Startseite */
export function StartScreen() {
  const { go } = useProto();
  const steps = [
    ['1', 'Eignungscheck', 'kostenlos, ca. 60 Min.'],
    ['2', 'Ausbildung', '6 Wochen in einer Gruppe'],
    ['3', 'Prüfung', 'Arbeitsprobe + live'],
    ['4', 'Startphase', '90 Tage mit Mentor'],
    ['5', 'Partner', 'echte Stellen, wie alle'],
  ];
  const open = [['Sales und Marketing', 14], ['Engineering und Technik', 11], ['IT und Software', 9], ['Finance', 6], ['Healthcare', 4]] as const;
  return (
    <AcadLayout>
      <section className="mx-auto max-w-4xl px-5 pb-10 pt-16 text-center">
        <p className="eyebrow mb-4">Ausbildung zum Headhunter</p>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Werde Headhunter auf <span className="text-gold italic-display">Matchunt</span></h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-[hsl(40_8%_72%)]">
          6 Wochen Ausbildung in einer kleinen Gruppe, danach eine Prüfung. Wer besteht, arbeitet an echten Stellen, begleitet von einem erfahrenen Partner.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button onClick={() => go('eignung')} className="btn-gold px-6 py-3">Eignungscheck starten <ArrowRight className="ml-1 inline h-4 w-4" /></button>
          <button className="btn-ghost-acad px-6 py-3">Infoabend am 12.11., 18 Uhr*</button>
        </div>
        <button className="mt-4 text-sm text-[hsl(40_8%_65%)] underline-offset-4 hover:underline">3 Lektionen kostenlos ansehen</button>
      </section>

      <section className="mx-auto max-w-6xl px-5">
        <p className="eyebrow mb-3">So läuft es</p>
        <div className="grid gap-3 sm:grid-cols-5">
          {steps.map(([n, t, s]) => (
            <Panel key={n} className="p-4">
              <div className="course-index text-3xl">{n}</div>
              <div className="mt-2 font-semibold">{t}</div>
              <Muted>{s}</Muted>
            </Panel>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-10 grid max-w-6xl gap-4 px-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Offene Stellen auf Matchunt heute</p>
            <span className="chip chip-emerald">live gezählt*</span>
          </div>
          <div className="mt-4 space-y-2">
            {open.map(([b, n]) => (
              <div key={b} className="flex items-center gap-3">
                <span className="w-48 text-sm">{b}</span>
                <div className="h-2 flex-1 rounded-full bg-[hsl(40_30%_90%/0.08)]"><div className="h-2 rounded-full bg-gold" style={{ width: `${n * 6}%` }} /></div>
                <span className="w-8 text-right text-sm">{n}</span>
              </div>
            ))}
          </div>
          <Muted className="mt-3">Neue Gruppen gibt es nur in Bereichen mit genug offenen Stellen.</Muted>
        </Panel>
        <Panel>
          <p className="eyebrow">Preis</p>
          <div className="mt-2 font-display text-4xl">1.490 €</div>
          <Muted>Ausbildung und Prüfung</Muted>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li><Check className="mr-1 inline h-4 w-4 text-emerald" />Zwei Wiederholungen inklusive</li>
            <li><Check className="mr-1 inline h-4 w-4 text-emerald" />Startphase mit Mentor kostenlos</li>
            <li><Check className="mr-1 inline h-4 w-4 text-emerald" />Gebühr zurück mit deiner ersten Einstellung innerhalb von 12 Monaten</li>
          </ul>
        </Panel>
      </section>

      <section className="mx-auto mt-4 grid max-w-6xl gap-4 px-5 md:grid-cols-3">
        <Panel>
          <p className="font-semibold">Passt zu dir, wenn</p>
          <Muted className="mt-1">du deine Branche kennst, gern telefonierst, Absagen aushältst und 8–10 Stunden pro Woche hast.</Muted>
        </Panel>
        <Panel>
          <p className="font-semibold">Passt nicht, wenn</p>
          <Muted className="mt-1">du schnelles Geld nebenbei suchst oder nicht telefonieren willst.</Muted>
        </Panel>
        <Panel className="border-[hsl(41_88%_64%/0.35)]">
          <p className="font-semibold">Was wir nicht versprechen</p>
          <Muted className="mt-1">Das Bestehen begründet keinen Anspruch auf Stellen oder Aufträge. Das erste Honorar kommt oft erst Monate nach der Zusage, wegen der Kündigungsfristen.</Muted>
        </Panel>
      </section>
    </AcadLayout>
  );
}

/* A2 – Eignungscheck */
export function EignungScreen() {
  const { go } = useProto();
  const [step, setStep] = useState(2);
  const [secs, setSecs] = useState(15 * 60 - 216);
  const [call, setCall] = useState<'idle' | 'live' | 'done'>('idle');
  const [lines, setLines] = useState<string[]>([]);
  const script = [
    'KI-Kandidatin: Ja, Bergmann?',
    'Du: Guten Tag Frau Bergmann, mein Name ist Jana Meier, ich bin Headhunterin. Haben Sie 30 Sekunden?',
    'KI-Kandidatin: Ich bin eigentlich gerade im Büro, und ich suche auch nichts.',
    'Du: Verstehe ich. Darf ich Sie heute Abend kurz anrufen? Es geht um eine Vertriebsrolle im Maschinenbau.',
    'KI-Kandidatin: Hm. Nach 18 Uhr ginge es.',
  ];

  useEffect(() => {
    if (step !== 2) return;
    const t = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [step]);

  useEffect(() => {
    if (call !== 'live') return;
    if (lines.length >= script.length) { setCall('done'); return; }
    const t = setTimeout(() => setLines((l) => [...l, script[l.length]]), 1300);
    return () => clearTimeout(t);
  }, [call, lines]); // eslint-disable-line react-hooks/exhaustive-deps

  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');

  return (
    <AcadLayout>
      <section className="mx-auto max-w-3xl px-5 py-10">
        <p className="eyebrow">Eignungscheck</p>
        <h1 className="mt-2 font-display text-3xl">Passt der Beruf zu dir?</h1>
        <Muted className="mt-2">Kostenlos. Danach entscheidet ein Mensch in einem 15-Minuten-Gespräch, ob du einen Platz bekommst.</Muted>
        <div className="mt-6 flex gap-2 text-sm">
          {['Über dich', 'Drei kleine Aufgaben', 'Gespräch buchen'].map((t, i) => (
            <button key={t} onClick={() => setStep(i + 1)} className={`chip ${step === i + 1 ? 'chip-gold' : step > i + 1 ? 'chip-emerald' : ''}`}>
              {step > i + 1 ? '✓ ' : `${i + 1} `}{t}
            </button>
          ))}
        </div>

        {step === 1 && (
          <Panel className="mt-5 space-y-3">
            <p className="font-semibold">Über dich</p>
            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div><Muted>LinkedIn</Muted><div className="mt-1 rounded-lg border border-[hsl(40_30%_90%/0.14)] px-3 py-2">linkedin.com/in/jana-meier-*</div></div>
              <div><Muted>Fachbereich</Muted><div className="mt-1 rounded-lg border border-[hsl(40_30%_90%/0.14)] px-3 py-2">Sales und Marketing</div></div>
              <div><Muted>Stunden pro Woche</Muted><div className="mt-1 rounded-lg border border-[hsl(40_30%_90%/0.14)] px-3 py-2">10</div></div>
              <div><Muted>Dein Netzwerk in der Branche</Muted><div className="mt-1 rounded-lg border border-[hsl(40_30%_90%/0.14)] px-3 py-2">8 Jahre Außendienst Industrie</div></div>
            </div>
            <button onClick={() => setStep(2)} className="btn-gold px-5 py-2 text-sm">Weiter</button>
          </Panel>
        )}

        {step === 2 && (
          <div className="mt-5 space-y-4">
            <Panel>
              <p className="font-semibold">Aufgabe 1 · Schreibprobe</p>
              <Muted className="mt-1">Beispielstelle: Key Account Manager Industrie, Mittelstand, Raum Bielefeld*. Schreib eine erste Nachricht an eine Person, die heute zufrieden in ihrem Job ist. Höchstens 5 Sätze.</Muted>
              <textarea className="mt-3 h-24 w-full rounded-lg border border-[hsl(40_30%_90%/0.14)] bg-transparent p-3 text-sm" placeholder="Hallo Frau …" />
            </Panel>
            <Panel>
              <div className="flex items-center justify-between">
                <p className="font-semibold">Aufgabe 2 · Recherche</p>
                <span className="chip chip-gold">noch {mm}:{ss}</span>
              </div>
              <Muted className="mt-1">Nenne 5 Firmen, bei denen so eine Person heute arbeiten könnte, mit je einem Satz Begründung.</Muted>
              <div className="mt-3 space-y-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="grid grid-cols-[1.2fr_2fr] gap-2">
                    <input className="rounded-lg border border-[hsl(40_30%_90%/0.14)] bg-transparent px-3 py-1.5 text-sm" placeholder={`Firma ${n}`} />
                    <input className="rounded-lg border border-[hsl(40_30%_90%/0.14)] bg-transparent px-3 py-1.5 text-sm" placeholder="Warum dort?" />
                  </div>
                ))}
              </div>
            </Panel>
            <Panel>
              <p className="font-semibold">Aufgabe 3 · Kurzes Telefonat</p>
              <Muted className="mt-1">Eine KI-Kandidatin nimmt ab und will eigentlich nicht reden. Wie gehst du damit um? Das Gespräch sehen wir uns im Termin gemeinsam an, es wird nicht automatisch bewertet.</Muted>
              <div className="mt-3 rounded-xl border border-[hsl(40_30%_90%/0.1)] p-3 text-sm">
                {call === 'idle' && <Muted>Noch nicht gestartet. Dauer etwa 5 Minuten.</Muted>}
                {lines.map((l, i) => <p key={i} className={l.startsWith('Du') ? 'text-[hsl(40_12%_92%)]' : 'text-gold'}>{l}</p>)}
                {call === 'done' && <p className="mt-2 text-emerald">Gespräch beendet und gespeichert.</p>}
              </div>
              <div className="mt-3 flex gap-2">
                <button className="btn-ghost-acad px-4 py-1.5 text-sm"><Mic className="mr-1 inline h-4 w-4" />Mikrofon testen</button>
                {call === 'live'
                  ? <button onClick={() => setCall('done')} className="btn-ghost-acad px-4 py-1.5 text-sm"><PhoneOff className="mr-1 inline h-4 w-4" />Auflegen</button>
                  : <button onClick={() => { setLines([]); setCall('live'); }} className="btn-ghost-acad px-4 py-1.5 text-sm"><Phone className="mr-1 inline h-4 w-4" />{call === 'done' ? 'Nochmal' : 'Anruf starten'}</button>}
              </div>
            </Panel>
            <button onClick={() => setStep(3)} className="btn-gold px-6 py-2.5 text-sm">Weiter zu Schritt 3</button>
          </div>
        )}

        {step === 3 && (
          <Panel className="mt-5 space-y-3">
            <p className="font-semibold">Gespräch buchen · 15 Minuten per Video</p>
            <Muted>Bitte halte deinen Ausweis bereit. Wir sprechen über deine Aufgaben, deine Erwartungen und deine Zeit.</Muted>
            <div className="flex flex-wrap gap-2">
              {['Mo 15.03. 10:00', 'Mo 15.03. 17:30', 'Di 16.03. 12:00', 'Mi 17.03. 18:00'].map((s, i) => (
                <button key={s} className={`chip ${i === 1 ? 'chip-gold' : ''}`}>{s}</button>
              ))}
            </div>
            <button onClick={() => go('platz')} className="btn-gold px-5 py-2 text-sm">Termin buchen</button>
            <Muted>Im Prototyp springst du direkt zum Ergebnis nach dem Gespräch.</Muted>
          </Panel>
        )}
      </section>
    </AcadLayout>
  );
}

/* A3 – Ergebnis und Platz buchen */
export function PlatzScreen() {
  const { go } = useProto();
  const [variant, setVariant] = useState<'ja' | 'nein'>('ja');
  const [pay, setPay] = useState<'einmal' | 'zwei'>('einmal');
  const [agree, setAgree] = useState(false);
  const [booked, setBooked] = useState(false);
  const [err, setErr] = useState('');

  return (
    <AcadLayout>
      <section className="mx-auto max-w-3xl px-5 py-10">
        <div className="mb-4 flex gap-2 text-xs">
          <span className="text-[hsl(40_8%_60%)]">Variante im Prototyp:</span>
          <button onClick={() => setVariant('ja')} className={`chip ${variant === 'ja' ? 'chip-gold' : ''}`}>Platz bekommen</button>
          <button onClick={() => setVariant('nein')} className={`chip ${variant === 'nein' ? 'chip-gold' : ''}`}>Noch nicht</button>
        </div>

        {variant === 'nein' ? (
          <Panel>
            <h1 className="font-display text-3xl">Danke für deine Zeit, Jana</h1>
            <Muted className="mt-3">Wir haben uns gegen einen Platz in dieser Gruppe entschieden. Was uns gefehlt hat: In der Recherche passten nur 2 von 5 Firmen, und für die Ausbildung bleiben dir derzeit nur 4 Stunden pro Woche.</Muted>
            <Muted className="mt-3">Du kannst dich ab Juli 2027 erneut bewerben. Bis dahin sind die 3 freien Lektionen weiter für dich offen.</Muted>
          </Panel>
        ) : booked ? (
          <Panel>
            <span className="chip chip-emerald">Gebucht</span>
            <h1 className="mt-3 font-display text-3xl">Willkommen in der Gruppe Sales April 2027</h1>
            <Muted className="mt-2">Die Bestätigung mit Vertrag und Widerrufsbelehrung kommt gleich als PDF per E-Mail. Widerrufen kannst du 14 Tage lang über den Knopf „Vertrag widerrufen“ in deinem Konto.</Muted>
            <button onClick={() => go('lernweg')} className="btn-gold mt-5 px-6 py-2.5 text-sm">Zu meinem Lernweg</button>
          </Panel>
        ) : (
          <>
            <p className="eyebrow">Ergebnis</p>
            <h1 className="mt-2 font-display text-4xl">Du hast einen Platz, Jana</h1>
            <Muted className="mt-2">Gruppe Sales · Start Montag, 12. April 2027* · 14 Plätze, noch 3 frei · Live-Runde dienstags 18:00–19:30</Muted>
            <Panel className="mt-6">
              <p className="font-semibold">Was du bekommst</p>
              <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                {['8 Etappen mit 24 kurzen Lektionen', 'Trainings mit KI-Kandidaten und KI-Kunden', 'Ein Übungsmandat mit Rückmeldung', '6 Live-Runden mit Trainerin', 'Lernpartner aus der Gruppe', 'Prüfung mit bis zu zwei Wiederholungen'].map((t) => (
                  <li key={t}><Check className="mr-1 inline h-4 w-4 text-emerald" />{t}</li>
                ))}
              </ul>
            </Panel>
            <Panel className="mt-4 space-y-3">
              <p className="font-semibold">Bezahlen</p>
              <label className="flex items-center gap-2 text-sm"><input type="radio" checked={pay === 'einmal'} onChange={() => setPay('einmal')} /> 1.490 € zu Kursbeginn</label>
              <label className="flex items-center gap-2 text-sm"><input type="radio" checked={pay === 'zwei'} onChange={() => setPay('zwei')} /> 2 × 745 € (April und Mai)*</label>
              <label className="flex items-start gap-2 rounded-lg border border-[hsl(40_30%_90%/0.12)] p-3 text-sm">
                <input type="checkbox" className="mt-1" checked={agree} onChange={(e) => { setAgree(e.target.checked); setErr(''); }} />
                <span>Ich möchte, dass ihr sofort beginnt. Mir ist bekannt, dass mein Widerrufsrecht für bereits freigeschaltete Videos dann erlischt.</span>
              </label>
              {err && <p className="text-sm text-red-400">{err}</p>}
              <button
                onClick={() => (agree ? setBooked(true) : setErr('Bitte bestätige zuerst den sofortigen Beginn.'))}
                className="btn-gold px-6 py-2.5 text-sm"
              >
                Zahlungspflichtig buchen
              </button>
              <Muted>Gebühr zurück mit deiner ersten Einstellung innerhalb von 12 Monaten nach der Zulassung.</Muted>
            </Panel>
          </>
        )}
      </section>
    </AcadLayout>
  );
}
