import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { Input } from '@/components/ui/input';
import { useNutzungSuche, useNutzungZeitleiste } from '@/hooks/useNutzung';
import {
  HH_SCHRITT, aktivierungsPunkte, dauerText, heuteBerlin, quelleName, zuletztText, type Zeitleiste,
} from '@/lib/nutzung';
import { cn } from '@/lib/utils';
import { Fehler, Kasten, Kennzahl, Laden, Leer } from './teile';
import { PlattformNutzung } from './PlattformNutzung';

/** Reiter „Personen“: Firma oder Headhunter suchen, Zeitleiste ansehen. Nur für den Matchunt-Admin. */
export function PersonenReiter({ art, id, mitTest, waehle }: {
  art: 'kunde' | 'headhunter' | null;
  id: string | null;
  mitTest: boolean;
  waehle: (art: 'kunde' | 'headhunter', id: string) => void;
}) {
  const [text, setText] = useState('');
  const [suche, setSuche] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSuche(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);
  const treffer = useNutzungSuche(suche, mitTest, suche.length >= 2);
  const zeitleiste = useNutzungZeitleiste(art, id);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Firma oder Headhunter suchen" aria-label="Firma oder Headhunter suchen" />
        {suche.length >= 2 && (
          <div className="mt-2 rounded-lg border bg-card p-1">
            {treffer.isLoading ? <Leer>Sucht …</Leer>
              : (treffer.data ?? []).length === 0 ? <Leer>Nichts gefunden.</Leer>
              : (treffer.data ?? []).map((t) => (
                <button key={`${t.art}-${t.id}`} type="button"
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60"
                  onClick={() => { waehle(t.art, t.id); setText(''); setSuche(''); }}>
                  <span>{t.name}</span>
                  <span className="text-xs text-muted-foreground">{t.art === 'kunde' ? 'Kunde' : 'Headhunter'}</span>
                </button>
              ))}
          </div>
        )}
      </div>

      {!art || !id ? (
        <Kasten><Leer>Firma oder Headhunter suchen, oder in den Reitern Kunden und Headhunter auf eine Zeile klicken.</Leer></Kasten>
      ) : zeitleiste.isLoading ? <Laden /> : zeitleiste.error || !zeitleiste.data ? <Fehler fehler={zeitleiste.error} /> : (
        <Ansicht z={zeitleiste.data} />
      )}

      <p className="text-xs text-muted-foreground">
        Nur Ereignisse, die der Server ohnehin kennt. Keine Inhalte und keine Namen von Kandidaten. Diese Ansicht sieht nur der Matchunt-Admin, nie der Kunde.
      </p>
    </div>
  );
}

function Ansicht({ z }: { z: Zeitleiste }) {
  const heute = heuteBerlin();
  const k = z.kopf;
  if (!k) return <Kasten><Leer>Zu dieser Auswahl gibt es keine Daten (vielleicht ein Test-Konto oder Admin).</Leer></Kasten>;

  const istKunde = z.art === 'kunde';
  const punkte = istKunde
    ? aktivierungsPunkte({
        vertrag_at: k.vertrag_at ?? null, stelle_live_at: k.stelle_live_at ?? null, angesehen_at: k.angesehen_at ?? null,
        interview_at: k.interview_at ?? null, angebot_at: k.angebot_at ?? null, einstellung_at: k.einstellung_at ?? null,
      })
    : [
        { key: 'eingereicht', name: 'Onboarding abgeschickt', erreicht: k.eingereicht_at ?? null },
        { key: 'vertrag', name: 'Vertrag', erreicht: k.vertrag_unterschrieben_at ?? null },
        { key: 'frei', name: 'Freigeschaltet', erreicht: k.freigeschaltet_at ?? null },
        { key: 'suche', name: 'Ich suche', erreicht: k.ich_suche_at ?? null },
        { key: 'einreichung', name: 'Einreichung', erreicht: k.einreichung_at ?? null },
        { key: 'interview', name: 'Interview', erreicht: k.interview_at ?? null },
        { key: 'einstellung', name: 'Einstellung', erreicht: k.einstellung_at ?? null },
      ];
  const akte = istKunde
    ? (k.konto_id ? `/admin/clients?konto=${k.konto_id}` : null)
    : `/admin/recruiters?konto=${z.id}`;
  const zusatz = istKunde
    ? [k.quelle ? `Quelle: ${quelleName(k.quelle)}` : null, k.sprache ? `Aufnahme in ${k.sprache}` : null,
       k.personen != null ? `${k.personen} ${k.personen === 1 ? 'Person' : 'Personen'} im Team` : null]
    : [k.quelle ? `Quelle: ${quelleName(k.quelle)}` : null, k.schritt ? `Stand: ${HH_SCHRITT[k.schritt] ?? k.schritt}` : null];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{k.name}</h2>
          <p className="text-xs text-muted-foreground">{zusatz.filter(Boolean).join(' · ')}</p>
        </div>
        {akte && <Link to={akte} className="text-sm underline underline-offset-2">{istKunde ? 'Zur Kunden-Akte' : 'Zur Headhunter-Akte'}</Link>}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {punkte.map((p) => (
          <span key={p.key} className={cn('rounded-md border px-2 py-0.5 text-xs',
            p.erreicht ? 'border-transparent bg-foreground text-background' : 'text-muted-foreground')}>
            {p.name}{p.erreicht ? ` ✓ ${format(new Date(p.erreicht), 'dd.MM.', { locale: de })}` : ''}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {istKunde ? (
          <>
            <Kennzahl name="Reaktionszeit" wert={dauerText(k.reaktion_median_std)} hinweis="letzte 90 Tage, Median" />
            <Kennzahl name="Aktiv an Tagen (30 T)" wert={k.aktive_tage_30 ?? 0} />
            <Kennzahl name="Zuletzt da" wert={zuletztText(k.zuletzt_tag, heute)} />
          </>
        ) : (
          <>
            <Kennzahl name="Einreichungen" wert={k.einreichungen ?? 0} />
            <Kennzahl name="Zuletzt da" wert={zuletztText(k.zuletzt_tag, heute)} />
          </>
        )}
      </div>

      {/* Plattform-Nutzung (Etappe G): Kunde = Konto-Inhaber, Headhunter = Nutzer */}
      <PlattformNutzung userId={(k as { user_id?: string | null }).user_id ?? (k as { konto_id?: string | null }).konto_id} />

      <Kasten titel="Was passiert ist">
        {z.ereignisse.length === 0 ? <Leer>Noch nichts.</Leer> : (
          <ol className="relative ml-2 border-l">
            {z.ereignisse.map((e, i) => (
              <li key={`${e.zeit}-${i}`} className="relative grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 py-1.5 pl-4 text-sm">
                <span className="absolute -left-[4.5px] top-3 h-2 w-2 rounded-full bg-foreground" />
                <span className="text-xs tabular-nums text-muted-foreground">{zeitText(e.zeit, heute)}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ol>
        )}
      </Kasten>
    </div>
  );
}

function zeitText(iso: string, heute: string) {
  const datum = new Date(iso);
  const tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(datum);
  if (tag === heute) return `heute ${format(datum, 'HH:mm')}`;
  return format(datum, 'dd.MM.yy', { locale: de });
}
