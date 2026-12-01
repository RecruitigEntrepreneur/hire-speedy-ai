import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { APP_EINWILLIGUNG_EREIGNIS as EREIGNIS, ladeWerkzeuge, seitenSprache } from '@/lib/einwilligung';

/**
 * App-Einwilligung für Kunden und Headhunter (Etappe G, 01.12.2026).
 * Erscheint beim ersten Login, wenn unter Nutzung & Verhalten › Steuern „Plattform-Messung“ an ist.
 * Änderbar jederzeit über „Datenschutz-Einstellungen“ im Profilmenü (Ereignis mu-app-einwilligung).
 * Ablehnen hat keine Nachteile; Kandidatendaten, Verträge und Rechnungen werden nie aufgezeichnet.
 */

type Wahl = { statistik: boolean; verbessern: boolean; mails: boolean };

const TEXTE = {
  de: { titel: 'Helfen Sie uns, Matchunt besser zu machen', text: 'Wir möchten sehen, wo die Plattform hakt: welche Seiten Sie nutzen und wo Klicks ins Leere gehen. Eingaben sowie Kandidaten-, Vertrags- und Rechnungsdaten werden nie aufgezeichnet. Sie entscheiden – jederzeit änderbar unter „Datenschutz-Einstellungen“ im Profilmenü.', statistik: 'Nutzung zählen', statistikText: 'Seiten, Klicks, Ladezeit', verbessern: 'Aufzeichnungen zur Verbesserung', verbessernText: 'geschwärzt, nach 30 Tagen gelöscht', mails: 'Wirkung unserer Mails messen', mailsText: 'ob Mails geöffnet und Links geklickt werden', ablehnen: 'Ablehnen', speichern: 'Auswahl speichern', alle: 'Alle erlauben' },
  en: { titel: 'Help us make Matchunt better', text: 'We would like to see where the platform gets stuck: which pages you use and where clicks go nowhere. Inputs as well as candidate, contract and invoice data are never recorded. It’s your choice – change it any time under “Privacy settings” in the profile menu.', statistik: 'Count usage', statistikText: 'pages, clicks, load times', verbessern: 'Recordings for improvement', verbessernText: 'masked, deleted after 30 days', mails: 'Measure our emails', mailsText: 'whether emails are opened and links clicked', ablehnen: 'Decline', speichern: 'Save selection', alle: 'Allow all' },
} as const;

// Neue Datenbank-Funktionen sind in den erzeugten Typen noch nicht bekannt.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase.rpc as any)(name, args) as Promise<{ data: unknown; error: { message: string } | null }>;

export function AppEinwilligung({ userId, rolle }: { userId: string | null | undefined; rolle: string | null | undefined }) {
  const [an, setAn] = useState(false);
  const [offen, setOffen] = useState(false);
  const [wahl, setWahl] = useState<Wahl>({ statistik: false, verbessern: false, mails: false });
  const t = seitenSprache() === 'de' ? TEXTE.de : TEXTE.en;
  const passend = Boolean(userId) && (rolle === 'client' || rolle === 'recruiter');

  useEffect(() => {
    if (!passend) return;
    let aus = false;
    void (async () => {
      const w = await ladeWerkzeuge();
      if (aus || !w.plattform) return;
      setAn(true);
      const { data } = await rpc('meine_app_einwilligung');
      const gespeichert = data as (Wahl & { zeit: string }) | null;
      if (aus) return;
      if (gespeichert) {
        setWahl({ statistik: gespeichert.statistik, verbessern: gespeichert.verbessern, mails: gespeichert.mails });
        if (gespeichert.statistik || gespeichert.verbessern) {
          const { startePlattform } = await import('@/lib/posthog');
          void startePlattform(userId!, rolle!, { statistik: gespeichert.statistik, verbessern: gespeichert.verbessern, marketing: false });
        }
      } else {
        setOffen(true);
      }
    })();
    return () => { aus = true; };
  }, [passend, userId, rolle]);

  useEffect(() => {
    const auf = () => setOffen(true);
    window.addEventListener(EREIGNIS, auf);
    return () => window.removeEventListener(EREIGNIS, auf);
  }, []);

  if (!an || !offen || !passend) return null;

  const fertig = async (w: Wahl) => {
    setOffen(false);
    setWahl(w);
    await rpc('app_einwilligung_speichern', { p_statistik: w.statistik, p_verbessern: w.verbessern, p_mails: w.mails });
    const posthog = await import('@/lib/posthog');
    if (w.statistik || w.verbessern) void posthog.startePlattform(userId!, rolle!, { statistik: w.statistik, verbessern: w.verbessern, marketing: false });
    else posthog.stoppePostHog();
  };

  const schalter = (k: keyof Wahl, name: string, text: string) => (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span><span className="block text-sm font-medium">{name}</span><span className="block text-xs text-neutral-500">{text}</span></span>
      <button type="button" role="switch" aria-checked={wahl[k]} aria-label={name} onClick={() => setWahl({ ...wahl, [k]: !wahl[k] })}
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${wahl[k] ? 'bg-neutral-900' : 'bg-neutral-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${wahl[k] ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
    </li>
  );

  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-neutral-950/45" aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={t.titel} className="relative w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-xl">
        <h2 className="text-lg font-semibold tracking-tight">{t.titel}</h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">{t.text}</p>
        <ul className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200">
          {schalter('statistik', t.statistik, t.statistikText)}
          {schalter('verbessern', t.verbessern, t.verbessernText)}
          {schalter('mails', t.mails, t.mailsText)}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white" onClick={() => void fertig({ statistik: false, verbessern: false, mails: false })}>{t.ablehnen}</button>
          <button type="button" className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium" onClick={() => void fertig(wahl)}>{t.speichern}</button>
          <button type="button" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white" onClick={() => void fertig({ statistik: true, verbessern: true, mails: true })}>{t.alle}</button>
        </div>
        <p className="mt-3 text-xs text-neutral-500"><a href="/datenschutz" className="underline underline-offset-2">Datenschutz</a></p>
      </div>
    </div>
  );
}
