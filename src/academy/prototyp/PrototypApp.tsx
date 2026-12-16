/**
 * Klickbarer PROTOTYP zum Akademie-Zielbild (AKADEMIE_ZIELBILD.md).
 * Route: /prototyp/:screen in der Akademie-Oberfläche (Dev :8081).
 * Beispieldaten, kein Backend, nichts wird gespeichert.
 */
import { ComponentType, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ProtoContext, ScreenId } from './shared';
import { EignungScreen, PlatzScreen, StartScreen } from './ScreensVorDemKurs';
import { LektionScreen, LernwegScreen, TrainingScreen, UebungsmandatScreen } from './ScreensLernen';
import { BescheidScreen, PruefseiteScreen, ZulassungScreen } from './ScreensPruefung';
import { AngabenScreen, DashboardScreen, EinreichenScreen, MentorScreen } from './ScreensPlattform';
import { CockpitScreen, PrueferbogenScreen } from './ScreensAdmin';

interface Screen { id: ScreenId; code: string; title: string; who: string; status: 'neu' | 'angepasst'; hint: string; C: ComponentType }

const SCREENS: Screen[] = [
  { id: 'start', code: 'A1', title: 'Akademie-Startseite', who: 'Interessent', status: 'angepasst', C: StartScreen,
    hint: 'Ehrliche Startseite: Ablauf, offene Stellen je Bereich, Preis, Rückzahlung, „Was wir nicht versprechen“. Bisher: „Kostenlos starten“, Freemium, „anerkanntes Abschlusszertifikat“.' },
  { id: 'eignung', code: 'A2', title: 'Eignungscheck', who: 'Interessent', status: 'neu', C: EignungScreen,
    hint: 'Kostenlos, vor jeder Zahlung. Drei kleine Aufgaben, dann ein 15-Minuten-Gespräch. Probier „Anruf starten“ bei Aufgabe 3. Bisher: einfach registrieren.' },
  { id: 'platz', code: 'A3', title: 'Ergebnis und Platz buchen', who: 'Interessent', status: 'neu', C: PlatzScreen,
    hint: 'Nach dem Gespräch: Platz in einer Gruppe, bezahlen mit Pflichthinweisen (Widerruf). Oben kannst du die Variante „Noch nicht“ ansehen.' },
  { id: 'lernweg', code: 'A4', title: 'Mein Lernweg', who: 'Teilnehmerin', status: 'angepasst', C: LernwegScreen,
    hint: 'Startseite im Kurs: 8 Etappen, „Als Nächstes“, Live-Runde, Lernpartner, Weg zur Prüfung. Bisher: Kursliste mit Prozentbalken.' },
  { id: 'lektion', code: 'A5', title: 'Lektion', who: 'Teilnehmerin', status: 'angepasst', C: LektionScreen,
    hint: 'Kurzes Video, eine Vorlage, drei Fragen mit sofortiger Rückmeldung, dann direkt üben. Bisher: Text und „Abschließen und weiter“.' },
  { id: 'training', code: 'A6', title: 'Trainingsraum', who: 'Teilnehmerin', status: 'neu', C: TrainingScreen,
    hint: 'Rollenspiel mit einer KI-Person. Klick „Anruf starten“ und schau dir danach die Rückmeldung mit Belegstellen an. Nur zum Üben.' },
  { id: 'uebungsmandat', code: 'A7', title: 'Übungsmandat', who: 'Teilnehmerin', status: 'neu', C: UebungsmandatScreen,
    hint: 'Ein fiktiver Fall zieht sich durch alle Etappen, 7 Stücke. Die Trainerin antwortet, als wäre sie der Kunde. Klick links auf die Stücke 1 und 2.' },
  { id: 'zulassung', code: 'A8', title: 'Deine Zulassung', who: 'Teilnehmerin', status: 'neu', C: ZulassungScreen,
    hint: 'Eintrittskarte, Teil A Arbeitsprobe (72 Std., neuer Fall), Teil B Live-Prüfung mit 5 Stationen und zwei Prüfern.' },
  { id: 'bescheid', code: 'A9', title: 'Bescheid und Abschluss', who: 'Teilnehmerin', status: 'neu', C: BescheidScreen,
    hint: 'Ergebnis je Station, Abschluss-Karte, LinkedIn, dann weiter zur Freischaltung. Oben die Variante „noch nicht bestanden“.' },
  { id: 'pruefseite', code: 'A10', title: 'Öffentliche Prüfseite', who: 'Kunde oder Kandidat', status: 'angepasst', C: PruefseiteScreen,
    hint: 'Die bestehende Partner-Prüfseite bekommt einen zusätzlichen Block „Matchunt Akademie“.' },
  { id: 'angaben', code: 'H1', title: 'Onboarding · Deine Angaben', who: 'Neue Headhunterin', status: 'angepasst', C: AngabenScreen,
    hint: 'Der bestehende Headhunter-Ablauf, aber vorbefüllt aus der Akademie. Danach DocuSign und Freischaltung wie bei allen.' },
  { id: 'dashboard', code: 'H2', title: 'Dashboard mit Startphase', who: 'Neue Headhunterin', status: 'angepasst', C: DashboardScreen,
    hint: 'Das bestehende Headhunter-Dashboard mit einer neuen Karte „Deine Startphase“: Mentorin, Vier-Augen, eigene Zahlen. Nur in den ersten 90 Tagen.' },
  { id: 'einreichen', code: 'H3', title: 'Einreichen mit Vier-Augen', who: 'Neue Headhunterin', status: 'angepasst', C: EinreichenScreen,
    hint: 'Klick „Vorstellen“ bei Markus T. Neu: Die ersten 3 Einreichungen gehen zuerst an die Mentorin, erst dann an den Kunden.' },
  { id: 'mentor', code: 'M1', title: 'Mentor-Ansicht', who: 'Mentorin (Gold-Partnerin)', status: 'neu', C: MentorScreen,
    hint: 'Die Mentorin sieht die Einreichung wie der Kunde, hakt ab und gibt frei oder schickt sie mit Hinweis zurück.' },
  { id: 'cockpit', code: 'AD1', title: 'Admin · Akademie-Cockpit', who: 'Matchunt', status: 'angepasst', C: CockpitScreen,
    hint: '„Jetzt dran“-Kacheln und Reiter für Bewerber, Gruppen, Prüfungen, Startphase, Zahlen. Bisher: Kurse und Mitglieder.' },
  { id: 'prueferbogen', code: 'AD2', title: 'Admin · Prüferbogen', who: 'Prüfer', status: 'neu', C: PrueferbogenScreen,
    hint: 'Die KI schlägt je Pflichtpunkt eine Belegstelle vor, der Prüfer entscheidet und begründet. Zwei Prüfer unabhängig.' },
];

export default function PrototypApp() {
  const { screen } = useParams();
  const navigate = useNavigate();
  const idx = Math.max(0, SCREENS.findIndex((s) => s.id === screen));
  const cur = SCREENS[idx];
  const ctx = useMemo(() => ({ go: (id: ScreenId) => { navigate(`/prototyp/${id}`); window.scrollTo(0, 0); } }), [navigate]);
  const C = cur.C;

  return (
    <ProtoContext.Provider value={ctx}>
      {/* Eigener Wrapper: .academy-shell > * setzt position: relative und würde sticky überschreiben. */}
      <div>
      <div className="sticky top-0 z-50 border-b border-[hsl(40_30%_90%/0.12)] bg-[hsl(220_15%_12%)] text-[hsl(40_12%_92%)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
          <span className="rounded bg-[hsl(41_88%_64%)] px-2 py-0.5 text-xs font-semibold text-[hsl(30_8%_5%)]">Prototyp</span>
          <span className="text-xs text-[hsl(40_8%_65%)]">Beispieldaten · nichts wird gespeichert</span>
          <select
            value={cur.id}
            onChange={(e) => ctx.go(e.target.value as ScreenId)}
            className="ml-auto rounded-md border border-[hsl(40_30%_90%/0.2)] bg-transparent px-2 py-1 text-sm"
          >
            {SCREENS.map((s) => <option key={s.id} value={s.id} className="bg-[hsl(220_15%_12%)]">{s.code} · {s.title}</option>)}
          </select>
          <button disabled={idx === 0} onClick={() => ctx.go(SCREENS[idx - 1].id)} className="rounded-md border border-[hsl(40_30%_90%/0.2)] px-2 py-1 text-sm disabled:opacity-30"><ChevronLeft className="inline h-4 w-4" />Zurück</button>
          <button disabled={idx === SCREENS.length - 1} onClick={() => ctx.go(SCREENS[idx + 1].id)} className="rounded-md border border-[hsl(40_30%_90%/0.2)] px-2 py-1 text-sm disabled:opacity-30">Weiter<ChevronRight className="inline h-4 w-4" /></button>
        </div>
        <div className="mx-auto flex max-w-7xl flex-wrap items-baseline gap-x-2 px-4 pb-2 text-sm">
          <span className="font-semibold">{idx + 1}/{SCREENS.length} · {cur.code} {cur.title}</span>
          <span className={`rounded px-1.5 text-xs ${cur.status === 'neu' ? 'bg-[hsl(152_56%_48%/0.2)] text-[hsl(152_56%_60%)]' : 'bg-[hsl(41_88%_64%/0.2)] text-[hsl(41_88%_70%)]'}`}>{cur.status}</span>
          <span className="text-xs text-[hsl(40_8%_65%)]">Sicht: {cur.who}</span>
          <span className="w-full text-xs text-[hsl(40_8%_75%)]">{cur.hint}</span>
        </div>
      </div>
      <C key={cur.id} />
      </div>
    </ProtoContext.Provider>
  );
}
