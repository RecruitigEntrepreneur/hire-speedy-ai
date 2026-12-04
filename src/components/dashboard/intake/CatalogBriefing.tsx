import i18n from '@/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { EigeneEintraege } from './EigeneEintraege';
import {
  DIALOG_QUESTIONS, chipTreffer, completeness, nextQuestion,
  frageText, slotChipWert, slotChips, slotLabel,
  type BriefQuestion, type BriefSlot, type CatalogState, type Known,
} from '@/lib/briefCatalog';
import {
  chipLabelT, frageChapterT, frageIntroT, frageTextT, frageWhyT, slotLabelNachKeyT, slotLabelT, slotPlaceholderT, wertAnzeigeT,
} from '@/lib/briefCatalogText';
import { AlertTriangle, Check, CheckCircle2, Circle, Loader2, Sparkles } from 'lucide-react';

/**
 * Das Briefing, gefuehrt vom Katalog.
 *
 * Loest DynamicBriefing ab, das die Fragen von einem Modell erfinden liess.
 * Gemessen an einer echten Stelle: 97 Fragen ohne Abschluss, danach EIN
 * Muss-Kriterium in der Datenbank, Fortschritt 65 -> 85 -> 40 -> 85.
 *
 * Hier stellt der Katalog die Fragen -- im Wortlaut aus Markos
 * Briefing-Leitfaden. Das Modell tut nur noch zwei Dinge: es erntet aus einer
 * freien Antwort die Zeilen, die darin mitbeantwortet wurden, und stellt
 * hoechstens eine Nachfrage. Die ist sichtbar als Nachfrage gekennzeichnet,
 * damit sie nicht mit einer Katalogfrage verwechselt wird.
 *
 * Der Fortschritt wird GERECHNET. Er kann nicht mehr fallen.
 *
 * KEIN LADEBILDSCHIRM: die naechste Katalogfrage steht sofort da, weil sie
 * nicht erst erzeugt werden muss. Der KI-Aufruf laeuft im Hintergrund und
 * traegt nach -- trifft er ein, verschwinden geerntete Zeilen aus der
 * Restliste, waehrend der Kunde schon die naechste Frage liest.
 */

/** Hoechstens so viele KI-Nachfragen je Briefing (Entscheidung 24.09.2026). */
const MAX_NACHFRAGEN = 5;

interface FollowUp {
  id: string;
  question: string;
  why: string;
  chips: string[];
  multi: boolean;
  fills_slot: string | null;
}

interface Props {
  type: 'full-time' | 'freelance';
  jobDraft: Record<string, unknown>;
  state: CatalogState;
  onState: (updater: (prev: CatalogState) => CatalogState) => void;
  onDone: () => void;
  askAi?: (payload: Record<string, unknown>) => Promise<Record<string, any>>;
  /** Einreichen erst nach allen Fragen -- dann darf hier nicht "jederzeit" stehen. */
  pflichtBriefing?: boolean;
}

/**
 * Ein Wert als Text fuer die ANTWORT AN DIE KI (bleibt deutsch, wie gespeichert).
 * Auf dem Bildschirm steht stattdessen wertAnzeigeT.
 */
const zeige = (v: unknown): string => {
  if (Array.isArray(v)) return v.join(' · ');
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('min' in o || 'max' in o) {
      const a = o.min ? Number(o.min).toLocaleString('de-DE') : null;
      const b = o.max ? Number(o.max).toLocaleString('de-DE') : null;
      return a && b ? `${a} – ${b}` : (a ?? b ?? '—');
    }
  }
  return String(v ?? '');
};

// Herkunft eines Werts; die Beschriftung steht unter intake:shared.source.<quelle>.
// 'derive' heisst "aus Ihren Angaben abgeleitet -- bitte pruefen". Vorher stand
// dort "aus Ihrer Antwort abgeleitet" -- auch dann, wenn der Wert aus der
// Stellenanzeige stammte und der Kunde nichts geantwortet hatte. Eine
// Modellvermutung als Kundenaussage auszuweisen ist der schwerste
// Vertrauensfehler, den diese Oberflaeche machen kann. 'answer' hat keinen Hinweis.
const QUELLEN = ['ad', 'enrich', 'inherit', 'derive'];

export function CatalogBriefing({ type, jobDraft, state, onState, onDone, askAi, pflichtBriefing = false }: Props) {
  const { t } = useTranslation(['intake', 'intakeCatalog']);
  const quelleText = (from: string | undefined) => (from && QUELLEN.includes(from) ? t(`shared.source.${from}`) : '');
  /** Entwurf der Antworten auf die gerade sichtbaren Zeilen. */
  const [entwurf, setEntwurf] = useState<Record<string, unknown>>({});
  const [followUp, setFollowUp] = useState<FollowUp | null>(null);
  const [fuAuswahl, setFuAuswahl] = useState<string[]>([]);
  const [fuText, setFuText] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const nr = useRef(0);

  const naechste = nextQuestion(state.known, type, state.askedQuestions);

  /**
   * Vorbefuellen aus der Anzeige.
   *
   * Was der Parser gelesen hat, steht in `known` mit from='ad' -- es gilt
   * nicht als beantwortet, soll dem Kunden aber nicht vorenthalten werden.
   * Er sieht seinen eigenen Anzeigentext im Feld, korrigiert oder bestaetigt
   * mit einem Klick. Das ist der Unterschied zwischen "wir haben nicht
   * zugehoert" und "wir haben gelesen, was Sie geschrieben haben".
   */
  const vorbefuellt = useRef<string | null>(null);
  /**
   * BEFUND (08.09.2026, Contracting-Durchklick): Die Vorbefuellung lief genau
   * EINMAL je Frage. Die KI-Ernte landet aber spaeter -- ihr Wert stand danach
   * in `known`, aber nicht im Entwurf der offenen Frage. Auf dem Bildschirm
   * hiess das: "aus Ihren Angaben abgeleitet - bitte pruefen" ueber einer
   * Chipreihe, in der nichts markiert war. Der Wert war da, gesehen hat ihn
   * niemand.
   *
   * Deshalb laeuft der Effekt bei jeder Aenderung an `known` erneut. Beim
   * Fragewechsel setzt er den Entwurf neu, danach ERGAENZT er nur noch, was
   * der Kunde nicht selbst angefasst hat -- eine Ernte darf eine Eingabe nie
   * ueberschreiben.
   */
  useEffect(() => {
    if (!naechste) return;
    const neueFrage = vorbefuellt.current !== naechste.frage.key;
    vorbefuellt.current = naechste.frage.key;
    setEntwurf((bisher) => {
      const start: Record<string, unknown> = neueFrage ? {} : { ...bisher };
      for (const s of naechste.fragen) {
        if (!neueFrage && s.key in start) continue;
        const v = state.known[s.key]?.value;
        if (v !== undefined && v !== null && String(v).trim() !== '') start[s.key] = v;
      }
      return start;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naechste?.frage.key, state.known]);
  const fortschritt = completeness(state.known, type);

  // Die gerechnete Zahl wandert in den Zustand, damit der Autosave sie
  // mitnimmt -- intake_drafts.completeness und spaeter jobs.intake_completeness
  // lesen von dort. Frueher stand hier die Schaetzung des Modells.
  useEffect(() => {
    if (state.completeness !== fortschritt.pct) {
      onState((p) => ({ ...p, completeness: fortschritt.pct }));
    }
  }, [fortschritt.pct, state.completeness, onState]);

  /**
   * Ernte-Aufruf. Laeuft im Hintergrund; der Kunde wartet nie darauf.
   * Ein ueberholter Aufruf darf nichts mehr schreiben.
   */
  const ernten = useCallback(
    async (frage: BriefQuestion | null, antwort: string, offen: BriefSlot[], jetztSichtbar: string[] = []) => {
      const meine = ++nr.current;
      setLaeuft(true);
      try {
        const request = {
          contract_type: type,
          job_draft: jobDraft,
          question: frage
            ? {
                key: frage.key,
                text: frageText(frage, type),
                slots: frage.slots.map((s) => ({
                  key: s.key, label: slotLabel(s, type), form: s.form, chips: slotChips(s, type),
                })),
              }
            : undefined,
          answer: antwort,
          open_slots: offen.map((s) => ({
            key: s.key, label: slotLabel(s, type), form: s.form, chips: slotChips(s, type),
          })),
          known: Object.fromEntries(
            Object.entries(state.known).map(([k, v]) => [k, v?.value]),
          ),
          asked_followups: state.askedFollowups,
        };
        const data = askAi
          ? await askAi(request)
          : await supabase.functions.invoke('intake-questions', { body: { ...request, lang: i18n.language } })
              .then((r) => { if (r.error) throw r.error; return r.data as Record<string, any>; });

        if (meine !== nr.current) return;
        if (!data || data.error) throw new Error(data?.error ?? 'no data');

        onState((p) => {
          const known: Known = { ...p.known };
          // Geerntetes fuellt nur LEERE Zeilen. Was der Kunde selbst gesagt
          // hat, gewinnt immer -- sonst ueberschreibt eine Ableitung seine
          // ausdrueckliche Angabe.
          for (const [k, roh] of Object.entries(data.slot_values ?? {})) {
            if (known[k]) continue;
            // Dieselbe Regel wie fuer die Anzeige: was keinen Chip trifft,
            // wird verworfen. Sonst stand ueber einer leeren Chipreihe "aus
            // Ihren Angaben abgeleitet -- bitte pruefen", und die Zeile galt
            // trotzdem als gefuellt. Der Filter kennt die Vertragsart, weil
            // Contracting ein eigenes Vokabular hat.
            const v = chipTreffer(k, roh, type);
            if (v === undefined || v === null) continue;
            known[k] = { value: v, from: 'derive' };
          }
          return {
            ...p,
            known,
            aiAvailable: true,
            model: data.model ?? p.model,
            // Kein Widerspruch, wenn nur Chip (Ebene) und Wortlaut der Anzeige
            // (Rolle) auseinanderliegen -- "Werkleiter" vs. "Bereichsleitung".
            conflicts: [
              ...p.conflicts,
              ...(Array.isArray(data.conflicts) ? data.conflicts : []).filter((c: any) => {
                const w = p.known[`${c?.slot}__wortlaut`]?.value;
                if (typeof w !== 'string') return true;
                const lw = w.toLowerCase();
                return ![c?.existing, c?.neu].some((x) => String(x ?? '').toLowerCase().includes(lw));
              }),
            ],
            // ERSETZEN, nicht ergaenzen: was der Kunde uebernommen oder
            // abgelehnt hat, soll nicht wiederkommen.
            skillSuggestions: Array.isArray(data.skill_suggestions) ? data.skill_suggestions : [],
            // ERGAENZEN, nicht ersetzen: eine spaetere Runde liefert nur zu den
            // Zeilen etwas, die gerade offen sind. Wer ersetzt, loescht die
            // Vorschlaege der Zeilen davor.
            answerSuggestions: {
              ...(p.answerSuggestions ?? {}),
              ...(data.answer_suggestions && typeof data.answer_suggestions === 'object'
                ? data.answer_suggestions as Record<string, string[]>
                : {}),
            },
            envelopePatch: { ...p.envelopePatch, ...(data.reveal_envelope_patch ?? {}) },
          };
        });
        /* Nachfrage nur nach einer Antwort des Kunden -- beim Einlesen hat er
           noch nichts gesagt, worauf man nachfragen koennte. Und nie zu einer
           Zeile, die der Katalog selbst noch fragt: sonst stand "Warum ist die
           Stelle vakant?" als Nachfrage direkt unter derselben Katalogfrage
           (Durchklicken 24.09.2026). */
        // Gelockert (24.09.2026): in 8 Fragen kam keine einzige Nachfrage.
        // Gesperrt ist nur noch die Zeile der Frage, die JETZT dasteht, und
        // eine Zeile, die der Kunde schon beantwortet hat. Hoechstens fuenf
        // Nachfragen im ganzen Briefing, gezeigte und uebersprungene zaehlen.
        const fu = data.follow_up as FollowUp | null | undefined;
        const zurAktuellenFrage = !!fu?.fills_slot && jetztSichtbar.includes(fu.fills_slot);
        const schonBeantwortet = !!fu?.fills_slot && state.known[fu.fills_slot]?.from === 'answer';
        const genug = state.askedFollowups.length >= MAX_NACHFRAGEN;
        if (frage && fu && !zurAktuellenFrage && !schonBeantwortet && !genug) setFollowUp(fu);
      } catch (e) {
        if (meine !== nr.current) return;
        // Kein Abbruch: der Katalog traegt das Briefing auch ohne KI. Frueher
        // fiel hier alles auf einen statischen Fragenkatalog zurueck.
        console.warn('[CatalogBriefing] Ernte nicht moeglich — Katalog laeuft weiter:', e);
        onState((p) => ({ ...p, aiAvailable: false }));
      } finally {
        if (meine === nr.current) setLaeuft(false);
      }
    },
    [type, jobDraft, askAi, state.known, state.askedFollowups, onState],
  );

  // Erster Aufruf: aus dem Entwurf ernten, bevor die erste Frage gestellt wird.
  const geerntet = useRef(false);
  useEffect(() => {
    if (geerntet.current) return;
    geerntet.current = true;
    // "Offen" heisst hier: vom Kunden noch nicht beantwortet. Auch aus der
    // Anzeige vorbefuellte Zeilen bekommen so Vorschlaege passend zur Rolle --
    // vorher standen dort die festen Katalog-Chips ("Eigene Fertigung" bei
    // einem SaaS-Anbieter). Geerntet wird weiter nur in LEERE Zeilen.
    const offen = DIALOG_QUESTIONS.flatMap((q) => q.slots).filter((s) => state.known[s.key]?.from !== 'answer');
    void ernten(null, '', offen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Vorschlaege fuer GENAU die Frage, die gerade dasteht.
   *
   * Die erste Ernte bekommt alle offenen Zeilen auf einmal -- und das Modell
   * liefert dann nur fuer einige Vorschlaege (im Test 4 von 12). Seit die
   * festen Katalog-Chips bei Freitextzeilen weggefallen sind, stand dort sonst
   * ein leeres Feld. Deshalb je Frage ein kleiner Nachruf, nur fuer ihre
   * Freitextzeilen, ohne Nachfrage und ohne Ernte: er schreibt ausschliesslich
   * answerSuggestions und laeuft neben der Ernte, statt sie abzubrechen.
   */
  const vorschlagGeholt = useRef<Set<string>>(new Set());
  const [vorschlagLaeuft, setVorschlagLaeuft] = useState<string | null>(null);
  const aktuelleFrage = naechste?.frage.key ?? null;
  useEffect(() => {
    if (!naechste || state.aiAvailable === false) return;
    const { frage: f, fragen: zeilen } = naechste;
    if (vorschlagGeholt.current.has(f.key)) return;
    const fehlen = zeilen.filter(
      (sl) => (sl.form === 'ai' || sl.form === 'text') && !(state.answerSuggestions?.[sl.key]?.length),
    );
    if (!fehlen.length) return;
    vorschlagGeholt.current.add(f.key);
    setVorschlagLaeuft(f.key);
    const request = {
      contract_type: type,
      job_draft: jobDraft,
      question: {
        key: f.key,
        text: frageText(f, type),
        slots: f.slots.map((sl) => ({ key: sl.key, label: slotLabel(sl, type), form: sl.form, chips: slotChips(sl, type) })),
      },
      answer: '',
      open_slots: fehlen.map((sl) => ({ key: sl.key, label: slotLabel(sl, type), form: sl.form, chips: slotChips(sl, type) })),
      known: Object.fromEntries(Object.entries(state.known).map(([k, v]) => [k, v?.value])),
      asked_followups: state.askedFollowups,
    };
    (askAi
      ? askAi(request)
      : supabase.functions.invoke('intake-questions', { body: { ...request, lang: i18n.language } })
          .then((r) => { if (r.error) throw r.error; return r.data as Record<string, any>; }))
      .then((data) => {
        const neu = data?.answer_suggestions;
        if (!neu || typeof neu !== 'object') return;
        onState((p) => ({
          ...p,
          answerSuggestions: { ...(p.answerSuggestions ?? {}), ...(neu as Record<string, string[]>) },
        }));
      })
      .catch((e) => console.warn('[CatalogBriefing] Vorschlaege fuer die Frage nicht geladen:', e))
      .finally(() => setVorschlagLaeuft((k) => (k === f.key ? null : k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktuelleFrage, state.aiAvailable]);

  if (!naechste) {
    return (
      <div className="rounded-xl border bg-card p-5 text-center">
        <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-primary" />
        <p className="text-sm font-semibold">{t('briefing.completeTitle')}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('briefing.completeText', { total: fortschritt.dialogGesamt })}
        </p>
        <Button className="mt-3" size="sm" onClick={onDone}>{t('shared.next')}</Button>
      </div>
    );
  }

  const { frage, fragen, bestaetigen } = naechste;

  const setz = (key: string, v: unknown) => setEntwurf((p) => ({ ...p, [key]: v }));
  const um = (key: string, chip: string) =>
    setEntwurf((p) => {
      const cur = Array.isArray(p[key]) ? (p[key] as string[]) : [];
      return { ...p, [key]: cur.includes(chip) ? cur.filter((c) => c !== chip) : [...cur, chip] };
    });

  const gefuellt = (s: BriefSlot) => {
    const v = entwurf[s.key];
    if (Array.isArray(v)) return v.length > 0;
    if (v && typeof v === 'object') return Object.values(v).some((x) => String(x ?? '').trim());
    return String(v ?? '').trim().length > 0;
  };
  /**
   * Was noch fehlt -- benannt, nicht nur gesperrt.
   *
   * Ein ausgegrauter Knopf ohne Grund ist auf dieser Seite eine Sackgasse:
   * der Kunde sieht markierte Chips und einen toten Knopf und weiss nicht,
   * welche der drei Zeilen gemeint ist.
   */
  const fehlendePflicht = fragen.filter((s) => s.required && !gefuellt(s));
  const kannWeiter = fehlendePflicht.length === 0;

  const absenden = (unbekannt = false) => {
    const known: Known = { ...state.known };
    const worte: string[] = [];
    for (const s of fragen) {
      const v = unbekannt ? undefined : entwurf[s.key];
      if (v === undefined || (Array.isArray(v) && v.length === 0)) continue;
      known[s.key] = { value: v, from: 'answer' };
      worte.push(`${slotLabel(s, type)}: ${zeige(v)}`);
    }
    const antwort = worte.join('\n');
    const askedQuestions = [...state.askedQuestions, frage.key];
    onState((p) => ({ ...p, known, askedQuestions }));
    setEntwurf({});

    // Ernten laeuft im Hintergrund gegen die Zeilen, die DANACH noch offen
    // sind -- sonst wuerde das Modell in gerade beantwortete hineinschreiben.
    const restOffen = DIALOG_QUESTIONS.flatMap((q) => q.slots).filter((s) => known[s.key]?.from !== 'answer');
    const naechsteFrage = nextQuestion(known, type, askedQuestions);
    if (antwort) void ernten(frage, antwort, restOffen, naechsteFrage?.frage.slots.map((sl) => sl.key) ?? []);
  };

  const followUpAbsenden = () => {
    if (!followUp) return;
    const teile = [...fuAuswahl];
    if (fuText.trim()) teile.push(fuText.trim());
    const text = teile.join(' · ');
    onState((p) => {
      const known: Known = { ...p.known };
      if (followUp.fills_slot && text) known[followUp.fills_slot] = { value: text, from: 'answer' };
      return { ...p, known, askedFollowups: [...p.askedFollowups, followUp.id] };
    });
    setFollowUp(null);
    setFuAuswahl([]);
    setFuText('');
  };

  return (
    <div className="space-y-3">
      {/* ---- Fortschritt: gerechnet, in Fragen statt Prozent ---- */}
      <div className="flex items-center gap-2 text-xs">
        <span className="font-semibold">{t('briefing.title')}</span>
        <span className="text-muted-foreground">
          {t('briefing.progress', { done: fortschritt.dialogGesamt - fortschritt.dialogOffen, total: fortschritt.dialogGesamt })}
        </span>
        <div className="ml-auto flex gap-0.5">
          {DIALOG_QUESTIONS.map((q) => (
            <span
              key={q.key}
              title={frageTextT(q, type)}
              className={cn(
                'h-1 w-4 rounded-full',
                state.askedQuestions.includes(q.key) ? 'bg-primary' : 'bg-muted',
              )}
            />
          ))}
        </div>
      </div>

      {/* ---- Die Katalogfrage ---- */}
      <div className="rounded-xl border bg-card p-4">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {frageChapterT(frage)}
        </p>
        {frage.intro && (
          <p className="mb-1 text-xs italic text-muted-foreground">{frageIntroT(frage)}</p>
        )}
        <p className="mb-3 text-sm font-medium leading-snug">{frageTextT(frage, type)}</p>

        {/* Was schon dasteht — gezeigt statt gefragt. */}
        {bestaetigen.length > 0 && (
          <div className="mb-3 space-y-1 rounded-lg border border-border/60 bg-accent/30 p-2.5">
            {bestaetigen.map((s) => (
              <p key={s.key} className="flex items-start gap-1.5 text-xs">
                <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                <span className="text-muted-foreground">{slotLabelT(s, type)}:</span>
                <span className="font-medium">{wertAnzeigeT(s.key, state.known[s.key]?.value, type)}</span>
                {quelleText(state.known[s.key]?.from) && (
                  <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                    {quelleText(state.known[s.key]?.from)}
                  </span>
                )}
              </p>
            ))}
          </div>
        )}

        {/* Eine Zeile je offener Slot. */}
        <div className="space-y-3">
          {fragen.map((s) => (
            <div key={s.key}>
              <p className="mb-1.5 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
                {slotLabelT(s, type)}
                {!s.required && <span className="text-[10px]">{t('shared.optional')}</span>}
                {quelleText(state.known[s.key]?.from) && (
                  <span className="text-[10px] italic">
                    {quelleText(state.known[s.key]?.from)}
                  </span>
                )}
              </p>
              {/* Der Chip nennt die Ebene, die Anzeige die Rolle ("Werkleiter"). */}
              {typeof state.known[`${s.key}__wortlaut`]?.value === 'string' && (
                <p className="-mt-1 mb-1.5 text-[10px] text-amber-600">
                  {t('briefing.fromAd', { text: String(state.known[`${s.key}__wortlaut`]!.value) })}
                </p>
              )}
              <SlotEingabe
                contract={type} slot={s} wert={entwurf[s.key]}
                quelle={state.known[s.key]?.from}
                vorschlaege={state.answerSuggestions?.[s.key]}
                onSet={(v) => setz(s.key, v)} onToggle={(c) => um(s.key, c)}
                kiAus={state.aiAvailable === false}
                laedt={vorschlagLaeuft === frage.key} />
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2 border-t pt-3">
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={() => absenden(true)}>
            {t('shared.dontKnow')}
          </Button>
          {!kannWeiter && (
            <span className="ml-auto text-[11px] text-amber-600">
              {t('briefing.missing', { fields: fehlendePflicht.map((s) => slotLabelT(s, type)).join(', ') })}
            </span>
          )}
          <Button size="sm" className={cn('h-7 px-3 text-xs', kannWeiter && 'ml-auto')}
                  disabled={!kannWeiter} onClick={() => absenden()}>
            {t('shared.next')}
          </Button>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-muted-foreground">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary/60" /> {frageWhyT(frage)}
        </p>
      </div>

      {/* ---- Die eine Nachfrage, ausdruecklich als solche gekennzeichnet ---- */}
      {followUp && (
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-3 w-3" /> {t('briefing.followUp')}
          </p>
          <p className="mb-2.5 text-sm font-medium leading-snug">{followUp.question}</p>
          {followUp.chips.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {followUp.chips.map((c) => (
                <button key={c} type="button"
                  onClick={() => setFuAuswahl((p) =>
                    followUp.multi
                      ? (p.includes(c) ? p.filter((x) => x !== c) : [...p, c])
                      : [c])}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
                    fuAuswahl.includes(c)
                      ? 'border-primary bg-primary/10 text-foreground'
                      : 'border-input text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}>
                  {c}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Input value={fuText} onChange={(e) => setFuText(e.target.value)}
                   placeholder={t('briefing.addPlaceholder')} className="h-7 text-xs"
                   onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); followUpAbsenden(); } }} />
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs"
                    onClick={() => {
                      const id = followUp.id;
                      onState((p) => ({ ...p, askedFollowups: [...p.askedFollowups, id] }));
                      setFollowUp(null); setFuAuswahl([]); setFuText('');
                    }}>
              {t('shared.skip')}
            </Button>
            <Button size="sm" className="h-7 px-3 text-xs" onClick={followUpAbsenden}>{t('shared.ok')}</Button>
          </div>
          {followUp.why && <p className="mt-2 text-[11px] text-muted-foreground">{followUp.why}</p>}
        </div>
      )}

      {/* ---- Widersprueche: gemeldet statt still ueberschrieben ---- */}
      {state.conflicts.map((c, i) => (
        <div key={`${c.slot}-${i}`} className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-2.5 text-xs">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>{c.note || t('briefing.conflict', { slot: slotLabelNachKeyT(c.slot, type), existing: wertAnzeigeT(c.slot, c.existing, type), neu: wertAnzeigeT(c.slot, c.neu, type) })}</span>
          <button type="button" className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={() => onState((p) => ({ ...p, conflicts: p.conflicts.filter((_, j) => j !== i) }))}>
            ×
          </button>
        </div>
      ))}

      {/* ---- Was noch fehlt: das Ende ist sichtbar ---- */}
      <div className="rounded-xl border bg-card p-3">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t('briefing.stillOpen')}
          {laeuft && <Loader2 className="h-3 w-3 animate-spin" />}
        </p>
        {(() => {
          // Die gerade gestellte Frage gehoert nicht in die Restliste -- sie
          // stand sonst gleichzeitig oben als Frage und hier als "fehlt noch".
          const rest = DIALOG_QUESTIONS.filter(
            (q) =>
              !state.askedQuestions.includes(q.key) &&
              q.key !== frage.key &&
              // Was im Contracting entfaellt, darf auch nicht als "fehlt
              // noch" dastehen -- sonst kuendigt die Liste eine Frage an, die
              // nie kommt.
              (!q.only || q.only === type) &&
              // Nur Fragen, die auch kommen: mit einer Pflichtzeile, die der
              // Kunde noch nicht beantwortet hat. Die Branchenfrage (keine
              // Pflichtzeile) und Fragen, die "Alle bestaetigen" schon komplett
              // erledigt hat, standen sonst weiter als "fehlt" da.
              q.slots.some((sl) => sl.required && state.known[sl.key]?.from !== 'answer'),
          );
          return (
            <div className="space-y-1">
              {rest.slice(0, 7).map((q) => (
                <p key={q.key} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  {/* Die ersten drei tragen das Gespraech -- sie werden
                      gefuellt gezeigt, damit sichtbar ist, was Gewicht hat. */}
                  <Circle className={cn('mt-1 h-2 w-2 shrink-0',
                    q.order <= 30 ? 'fill-primary text-primary' : 'text-muted-foreground')} />
                  <span className="line-clamp-1">{frageTextT(q, type)}</span>
                </p>
              ))}
              {rest.length > 7 && (
                <p className="pl-3.5 text-xs text-muted-foreground">{t('briefing.andMore', { count: rest.length - 7 })}</p>
              )}
              {rest.length === 0 && (
                <p className="text-xs text-muted-foreground">{t('briefing.wasLast')}</p>
              )}
            </div>
          );
        })()}
        <p className="mt-2 border-t pt-2 text-[11px] text-muted-foreground">
          {pflichtBriefing
            ? t('briefing.hintRequired')
            : t('briefing.hintAnytime')}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function SlotEingabe({
  slot, contract, wert, quelle, vorschlaege, onSet, onToggle, kiAus = false, laedt = false, anzeigeWert,
}: {
  /** Was die Anzeige sagt -- die Option wird gestrichelt markiert, wenn etwas anderes gewaehlt ist (13.11.2026). */
  anzeigeWert?: unknown;
  slot: BriefSlot;
  contract: 'full-time' | 'freelance';
  wert: unknown;
  /** Woher der vorbelegte Wert stammt. 'answer' heisst: der Kunde selbst. */
  quelle?: string;
  /** KI nicht erreichbar -- dann die festen Katalog-Chips als Rueckfall. */
  kiAus?: boolean;
  /** Vorschlaege fuer diese Frage werden gerade geholt. */
  laedt?: boolean;
  /**
   * Vorschlaege aus der KI-Runde, passend zu dieser Rolle. Sie verdraengen die
   * festen Chips des Katalogs -- "Wiedervorlage im CRM am Morgen" ist fuer
   * eine Recruiter-Stelle brauchbarer als "Viel am Telefon". Fehlen sie (KI
   * nicht erreichbar, oder das Modell hatte zu dieser Zeile nichts), bleiben
   * die festen stehen.
   */
  vorschlaege?: string[];
  onSet: (v: unknown) => void;
  onToggle: (chip: string) => void;
}) {
  const { t } = useTranslation(['intake', 'intakeCatalog']);
  const gewaehlt = Array.isArray(wert) ? (wert as string[]) : [];
  /**
   * Ein markierter Chip, der nur ein Vorschlag ist, wird durch den Klick
   * BESTAETIGT -- nicht geleert.
   *
   * BEFUND (09.09.2026, im Durchlauf erlebt): Ueber der Zeile stand "aus der
   * Anzeige gelesen", der Chip war markiert. Ein Klick darauf loeschte den
   * Wert -- und weil `reports_to` Pflicht ist, wurde damit der Weiter-Knopf
   * tot. Ohne Meldung, ohne sichtbare Ursache: die Zeile sah beantwortet aus,
   * der Knopf reagierte nicht mehr. Dieselbe Regel gilt links in
   * CatalogFields; sie fehlte hier.
   */
  const nurVorschlag = !!quelle && quelle !== 'answer';

  if (slot.form === 'chips' || slot.form === 'multi') {
    const multi = slot.form === 'multi';
    // Ohne Vorgaben (z. B. die 3 Muss-Kriterien) wird getippt statt geklickt.
    if (!slotChips(slot, contract)?.length) {
      return (
        <FreieListe werte={gewaehlt} onChange={onSet} />
      );
    }
    return (
      <div className="flex flex-wrap gap-1.5">
        {slotChips(slot, contract)!.map((c) => {
          // Der Chip zeigt seine Beschriftung, schreibt aber den Spaltenwert:
          // "Ja" -> true, "2 Tage, digital" -> 2. Sonst landet Fliesstext in
          // einer Zahlenspalte und der Insert scheitert erst beim Uebergeben.
          const an = multi ? gewaehlt.includes(c) : wert === slotChipWert(slot, contract, c);
          const laut = anzeigeWert !== undefined && (multi
            ? Array.isArray(anzeigeWert) && (anzeigeWert as unknown[]).includes(c)
            : anzeigeWert === slotChipWert(slot, contract, c) || anzeigeWert === c);
          return (
            <button key={c} type="button"
              onClick={() =>
                (multi
                  ? onToggle(c)
                  : onSet(an && !nurVorschlag ? undefined : slotChipWert(slot, contract, c)))}
              title={laut && !an ? t('etappen.anzeige.optionTitle') : undefined}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs transition-colors',
                // Aus der archivierten Stelle übernommen und noch nicht angefasst: leicht blau (04.12.2026)
                an && quelle === 'vorlage' ? 'border-klick/50 bg-klick/10 text-foreground'
                : an ? 'border-primary bg-primary/10 text-foreground'
                   : laut ? 'border-dashed border-foreground/50 text-foreground hover:bg-accent'
                   : 'border-input text-muted-foreground hover:bg-accent hover:text-foreground',
              )}>
              {an && <Check className="h-2.5 w-2.5 shrink-0" />}
              {chipLabelT(slot, contract, c)}
            </button>
          );
        })}
        {multi && slot.eigene && (
          <div className="basis-full">
            <EigeneEintraege alle={gewaehlt} chips={slotChips(slot, contract) ?? []} placeholder={slotPlaceholderT(slot)} onChange={onSet} />
          </div>
        )}
      </div>
    );
  }

  if (slot.form === 'range') {
    const v = (wert ?? {}) as { min?: string; max?: string };
    return (
      <div className="flex items-center gap-2">
        <Input type="number" placeholder={t('briefing.rangeFrom')} value={v.min ?? ''} className="h-8 text-xs"
               onChange={(e) => onSet({ ...v, min: e.target.value })} />
        <span className="text-xs text-muted-foreground">{t('briefing.rangeTo')}</span>
        <Input type="number" placeholder={t('briefing.rangeTo')} value={v.max ?? ''} className="h-8 text-xs"
               onChange={(e) => onSet({ ...v, max: e.target.value })} />
      </div>
    );
  }

  if (slot.form === 'short') {
    return <Input value={String(wert ?? '')} className="h-8 text-xs"
                  placeholder={slotPlaceholderT(slot)}
                  onChange={(e) => onSet(e.target.value)} />;
  }

  if (slot.form === 'number') {
    return <Input type="number" value={String(wert ?? '')} className="h-8 text-xs"
                  placeholder={slotPlaceholderT(slot)}
                  onChange={(e) => onSet(e.target.value)} />;
  }

  if (slot.form === 'date') {
    return <Input type="date" value={String(wert ?? '')} className="h-8 text-xs"
                  onChange={(e) => onSet(e.target.value)} />;
  }

  /**
   * Freie Antwort -- aber nie ein leerer Kasten, wenn der Katalog Anlaeufe
   * mitbringt.
   *
   * "Welche negativen Auswirkungen koennte es haben, falls sie laenger
   * offenbleibt?" ist inhaltlich die richtige Frage und als leeres Feld die
   * schwerste Stelle im Gespraech: der Kunde WEISS die Antwort, kann sie aber
   * nicht aus dem Stand formulieren. Ein Klick auf einen typischen Fall setzt
   * den ersten Satz; danach schreibt es sich von selbst weiter.
   *
   * Die Chips ERSETZEN den Text nicht -- sie haengen an, und alles bleibt
   * editierbar. Wer schon getippt hat, verliert nichts.
   */
  /* Ein Array landet ueber String() als "a,b,c" im Feld -- ohne Leerzeichen,
     weil das JavaScripts Vorgabe ist. Auf dem Bildschirm stand dadurch
     "S/4HANA-Migrationsprojekt,Gestaltungsspielraum im Teilprojekt Finanzen".
     Dieselbe Trennung wie beim Anhaengen von Chips. */
  /* Die Gewichtung der Aufgaben steht als { Bereich: Anteil } in der Spalte --
     so liest sie die Karte des Recruiters. Im Feld stand dadurch
     "[object Object]" (Durchklick 13.11.2026). Jetzt als "Bereich 80 % · …";
     bleibt die Form beim Aendern erhalten, wird wieder ein Objekt daraus. */
  const anteile = !!wert && typeof wert === 'object' && !Array.isArray(wert)
    && Object.values(wert as object).length > 0
    && Object.values(wert as object).every((x) => typeof x === 'number');
  const text = Array.isArray(wert)
    ? wert.filter(Boolean).join(' · ')
    : anteile
      ? Object.entries(wert as Record<string, number>).map(([k, x]) => `${k} ${x} %`).join(' · ')
      : String(wert ?? '');
  const textSetzen = (t: string) => {
    if (anteile) {
      const teile = t.split('·').map((x) => x.trim()).filter(Boolean).map((x) => x.match(/^(.+?)\s+(\d{1,3})\s*%$/));
      if (teile.length && teile.every(Boolean)) {
        onSet(Object.fromEntries(teile.map((m) => [m![1], Number(m![2])])));
        return;
      }
    }
    onSet(t);
  };
  const anhaengen = (c: string) =>
    onSet(text.trim() ? `${text.trim().replace(/[.·\s]+$/, '')} · ${c}` : c);

  /**
   * Was der Kunde zum Anklicken bekommt.
   *
   * Die Vorschlaege aus der KI-Runde gewinnen, weil sie zu DIESER Rolle
   * passen: "Wiedervorlage im CRM am Morgen" statt "Viel am Telefon". Fehlen
   * sie -- KI nicht erreichbar, oder das Modell hatte zu dieser Zeile nichts
   * --, bleiben die festen Chips des Katalogs stehen. Vor dem Kunden steht
   * damit nie ein leerer Kasten.
   */
  // Freitextzeilen ('ai'): feste Katalog-Chips nur noch, wenn die KI nicht
  // erreichbar ist -- sonst passten sie oft nicht zur Rolle (24.09.2026).
  // Auswahlzeilen behalten ihre Chips: das sind Antworten, keine Vorschlaege.
  const angebote = vorschlaege?.length
    ? vorschlaege
    : slot.form === 'ai' && !kiAus ? [] : slotChips(slot, contract);
  const ausKi = !!vorschlaege?.length;

  return (
    <div>
      {!angebote?.length && laedt && (
        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> {t('briefing.suggestionsLoading')}
        </p>
      )}
      {angebote?.length ? (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {angebote.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => anhaengen(c)}
              disabled={text.includes(c)}
              className={cn(
                'rounded-full border border-dashed px-2.5 py-0.5 text-xs transition-colors',
                text.includes(c)
                  ? 'border-transparent text-muted-foreground/50'
                  : ausKi
                    ? 'border-primary/40 text-muted-foreground hover:bg-primary/10 hover:text-foreground'
                    : 'border-input text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              + {chipLabelT(slot, contract, c)}
            </button>
          ))}
        </div>
      ) : null}
      <Textarea value={text} rows={slot.form === 'ai' ? 3 : 2}
                placeholder={angebote?.length ? t('briefing.clickOrWrite') : t('briefing.ownWords')}
                className="text-xs"
                onChange={(e) => textSetzen(e.target.value)} />
    </div>
  );
}

/** Freie Aufzaehlung ohne Vorgaben — fuer die drei Muss-Kriterien. */
function FreieListe({ werte, onChange }: { werte: string[]; onChange: (v: string[]) => void }) {
  const { t } = useTranslation(['intake', 'intakeCatalog']);
  const [neu, setNeu] = useState('');
  const hinzu = () => {
    const eintrag = neu.trim();
    if (!eintrag || werte.includes(eintrag)) return;
    onChange([...werte, eintrag]);
    setNeu('');
  };
  return (
    <div>
      {werte.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {werte.map((w) => (
            <button key={w} type="button" onClick={() => onChange(werte.filter((x) => x !== w))}
              className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-2.5 py-0.5 text-xs">
              <Check className="h-2.5 w-2.5" /> {w} <span className="text-muted-foreground">×</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Input value={neu} onChange={(e) => setNeu(e.target.value)} placeholder={t('briefing.enterAndReturn')}
               className="h-8 text-xs"
               onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); hinzu(); } }} />
        <Button size="sm" variant="outline" className="h-8 px-2 text-xs" disabled={!neu.trim()} onClick={hinzu}>
          +
        </Button>
      </div>
    </div>
  );
}
