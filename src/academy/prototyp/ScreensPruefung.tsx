import { useState } from 'react';
import { BadgeCheck, Download, Linkedin, ShieldCheck } from 'lucide-react';
import { MatchuntLogo } from '@/components/ui/MatchuntLogo';
import { AcadLayout, Muted, Ok, Panel, useProto } from './shared';

/* A8 – Deine Zulassung */
export function ZulassungScreen() {
  const [started, setStarted] = useState(false);
  const [slot, setSlot] = useState<string | null>(null);
  const slots = ['Mi 02.06. 10:00', 'Do 03.06. 17:00', 'Fr 04.06. 14:00'];
  return (
    <AcadLayout member>
      <section className="mx-auto max-w-4xl px-5 py-10">
        <p className="eyebrow">Woche 7</p>
        <h1 className="mt-2 font-display text-4xl">Deine Zulassung</h1>
        <Muted className="mt-2">Die Zulassung kann man nicht kaufen, nur bestehen. Es entscheiden zwei Menschen, nicht deine Trainerin. Die KI schreibt nur Protokoll und markiert Stellen.</Muted>

        <Panel className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <div><p className="font-semibold"><Ok /> Eintrittskarte</p><Muted className="mt-1">Alle 8 Etappen-Checks bestanden · jedes Training zweimal mit allen Pflichtpunkten</Muted></div>
            <span className="chip chip-emerald">erfüllt</span>
          </div>
        </Panel>

        <Panel className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">Teil A · Arbeitsprobe</p>
            <span className={`chip ${started ? 'chip-gold' : ''}`}>{started ? 'läuft · noch 71:58 Std.' : '72 Stunden'}</span>
          </div>
          {started ? (
            <div className="mt-3 space-y-2 text-sm">
              <p>Dein Fall: <b>Leiter Controlling (m/w/d)</b> · Familienunternehmen Lebensmittel, 1.200 Mitarbeitende, Raum Hannover*</p>
              <Muted>Liefere: Suchstrategie · Marktkarte · Suchaufträge · Ansprache-Folge · Urteil über 5 Profile · eine Einreichung. Schreib dazu, wofür du KI genutzt hast.</Muted>
              <button className="btn-ghost-acad px-4 py-1.5 text-sm">Fall öffnen</button>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              <Muted>Beim Start ziehst du einen neuen Fall, nicht dein Übungsmandat. Ab dann laufen 72 Stunden.</Muted>
              <button onClick={() => setStarted(true)} className="btn-gold px-5 py-2 text-sm">Arbeitsprobe starten</button>
            </div>
          )}
        </Panel>

        <Panel className="mt-4">
          <p className="font-semibold">Teil B · Live-Prüfung</p>
          <Muted className="mt-1">75 Minuten per Video, zwei Prüfer. 5 Stationen à 10 Minuten:</Muted>
          <ol className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {['Erstanruf', 'Kandidatengespräch mit verdeckten Fakten', 'Rückfrage beim Kunden', 'Angebot und Gegenangebot', 'Verteidigung deiner Arbeitsprobe'].map((s, i) => <li key={s}><span className="text-gold">{i + 1}</span> {s}</li>)}
          </ol>
          <p className="mt-3 text-sm">Termin wählen</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {slots.map((s) => <button key={s} onClick={() => setSlot(s)} className={`chip ${slot === s ? 'chip-gold' : ''}`}>{s}</button>)}
          </div>
          {slot && <p className="mt-2 text-sm text-emerald">Gebucht: {slot}. Einladung mit Link kommt per E-Mail.</p>}
          <Muted className="mt-2">Bitte Ausweis, Kamera und einen ruhigen Raum bereithalten. Bis zu zwei Wiederholungen sind im Preis.</Muted>
        </Panel>
      </section>
    </AcadLayout>
  );
}

/* A9 – Bescheid und Abschluss */
export function BescheidScreen() {
  const { go } = useProto();
  const [ok, setOk] = useState(true);
  const stations: [string, 'sicher' | 'knapp' | 'fehlt', string][] = [
    ['Erstanruf', 'sicher', ''],
    ['Kandidatengespräch', 'sicher', 'Wechselgrund sauber herausgearbeitet'],
    ['Rückfrage beim Kunden', ok ? 'knapp' : 'fehlt', ok ? 'Gehaltsband nicht hinterfragt' : 'Gehaltsband nicht hinterfragt, Reisebereitschaft nicht geklärt'],
    ['Angebot und Gegenangebot', 'sicher', ''],
    ['Verteidigung der Arbeitsprobe', 'sicher', 'Marktkarte überzeugend begründet'],
  ];
  return (
    <AcadLayout member>
      <section className="mx-auto max-w-4xl px-5 py-10">
        <div className="mb-4 flex gap-2 text-xs">
          <span className="text-[hsl(40_8%_60%)]">Variante im Prototyp:</span>
          <button onClick={() => setOk(true)} className={`chip ${ok ? 'chip-gold' : ''}`}>bestanden</button>
          <button onClick={() => setOk(false)} className={`chip ${!ok ? 'chip-gold' : ''}`}>noch nicht bestanden</button>
        </div>
        <p className="eyebrow">Bescheid vom 08.06.2027</p>
        <h1 className="mt-2 font-display text-4xl">{ok ? 'Bestanden. Glückwunsch, Jana.' : 'Noch nicht bestanden, Jana.'}</h1>

        <Panel className="mt-6 space-y-2">
          {stations.map(([s, r, note]) => (
            <div key={s} className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`chip ${r === 'sicher' ? 'chip-emerald' : r === 'knapp' ? 'chip-gold' : 'border-red-400/50 text-red-300'}`}>{r}</span>
              <span>{s}</span>
              {note && <span className="text-[hsl(40_8%_60%)]">· „{note}“</span>}
            </div>
          ))}
          <div className="rule my-2" />
          <Muted>Prüfer: Sabine R., Tobias W.* · Begründung je Station als PDF · Einspruch innerhalb von 14 Tagen</Muted>
        </Panel>

        {ok ? (
          <>
            <div className="mt-6 grid gap-4 md:grid-cols-[320px_1fr]">
              <div className="rounded-2xl bg-[hsl(40_20%_96%)] p-6 text-[hsl(30_8%_10%)]">
                <div className="flex items-center gap-2"><MatchuntLogo size={22} /><span className="text-sm font-semibold">Matchunt</span></div>
                <div className="mt-6 font-display text-2xl">Matchunt Akademie</div>
                <div className="text-sm">Abschluss 2027</div>
                <div className="mt-4 text-sm font-semibold">Jana Meier</div>
                <div className="mt-6 text-[11px] text-[hsl(30_8%_35%)]">Nr. MA-27-0042* · prüfen auf matchunt.ai/partner/…</div>
              </div>
              <Panel className="space-y-2">
                <p className="font-semibold">Dein Abschluss</p>
                <Muted>Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</Muted>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost-acad px-4 py-1.5 text-sm"><Download className="mr-1 inline h-4 w-4" />Urkunde</button>
                  <button className="btn-ghost-acad px-4 py-1.5 text-sm"><Linkedin className="mr-1 inline h-4 w-4" />Zu LinkedIn hinzufügen</button>
                  <button onClick={() => go('pruefseite')} className="btn-ghost-acad px-4 py-1.5 text-sm"><ShieldCheck className="mr-1 inline h-4 w-4" />Prüfseite ansehen</button>
                </div>
              </Panel>
            </div>
            <Panel className="mt-4 flex flex-wrap items-center justify-between gap-3 border-[hsl(41_88%_64%/0.4)]">
              <div><p className="font-semibold">Dein nächster Schritt</p><Muted>Vertrag und Freischaltung als Headhunter. Deine Angaben aus der Akademie sind schon eingetragen.</Muted></div>
              <button onClick={() => go('angaben')} className="btn-gold px-6 py-2.5 text-sm">Weiter zur Freischaltung</button>
            </Panel>
          </>
        ) : (
          <Panel className="mt-4 space-y-2">
            <p className="font-semibold">So geht es weiter</p>
            <Muted>Nur Station 3 fehlt. Du wiederholst nur diese Station, mit einem neuen Fall. Wiederholung 1 von 2, im Preis enthalten, frühestens ab 22.06.</Muted>
            <div className="flex flex-wrap gap-2">
              <button className="btn-gold px-5 py-2 text-sm">Termin wählen</button>
              <button className="btn-ghost-acad px-4 py-2 text-sm">Training für Station 3</button>
            </div>
          </Panel>
        )}
      </section>
    </AcadLayout>
  );
}

/* A10 – Öffentliche Prüfseite (bestehende Partner-Prüfseite, ergänzt) */
export function PruefseiteScreen() {
  return (
    <div className="min-h-[calc(100vh-88px)] bg-background px-5 py-12 text-foreground">
      <div className="mx-auto max-w-lg rounded-2xl border border-border/50 bg-card p-6">
        <div className="flex items-center gap-2"><MatchuntLogo size={24} /><span className="font-semibold">Matchunt</span><span className="ml-auto text-xs text-muted-foreground">Status prüfen</span></div>
        <div className="mt-6 flex items-center gap-2 text-emerald-500"><BadgeCheck className="h-5 w-5" /><span className="font-semibold">Gültig</span></div>
        <h1 className="mt-2 text-2xl font-bold">Jana Meier</h1>
        <p className="text-sm text-muted-foreground">Matchunt Partner seit 06/2027 · Nr. MP-7KQ4-HX9D*</p>
        <p className="mt-1 text-sm text-muted-foreground">Gilt, solange der Vertrag läuft.</p>
        <div className="mt-5 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">neu</span>
          <p className="mt-2 font-semibold">Matchunt Akademie · Abschluss 2027</p>
          <p className="text-sm text-muted-foreground">Nr. MA-27-0042* · bestanden am 08.06.2027</p>
          <p className="mt-2 text-xs text-muted-foreground">Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung.</p>
        </div>
        <p className="mt-5 text-xs text-muted-foreground">Bisher steht auf dieser Seite nur der Partnerstatus. Neu ist der Block „Matchunt Akademie“.</p>
      </div>
    </div>
  );
}
