import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ladeWerkzeuge, seitenSprache } from '@/lib/einwilligung';

/**
 * „Was hat gefehlt?“ in der Aufnahme (Etappe D, 01.12.2026). Eigene Frage, kein fremder Dienst:
 * Die freiwillige Antwort wird am Entwurf gespeichert und erscheint im Admin beim Abbrecher.
 * Erscheint einmal je Anfrage – wenn die Maus den Bildschirm nach oben verlässt (Rechner) oder nach
 * 2 Minuten ohne Eingabe –, und nur, wenn unter Nutzung & Verhalten › Steuern „Umfragen“ an ist.
 */
const GRUENDE = ['intern_klaeren', 'kosten_unklar', 'zu_viele_fragen', 'spaeter', 'anderes'] as const;
type Grund = (typeof GRUENDE)[number];

const TEXTE = {
  de: { titel: 'Bevor Sie gehen: Was hat gefehlt?', hinweis: 'Ihre Angaben bleiben gespeichert.', senden: 'Antworten', nein: 'Schließen', danke: 'Danke! Sie können jederzeit weitermachen.', anders: 'Was genau? (freiwillig)',
    g: { intern_klaeren: 'Ich muss erst intern klären', kosten_unklar: 'Die Kosten sind mir unklar', zu_viele_fragen: 'Zu viele Fragen', spaeter: 'Ich mache später weiter', anderes: 'Anderes …' } },
  en: { titel: 'Before you go: what was missing?', hinweis: 'Your details stay saved.', senden: 'Answer', nein: 'Close', danke: 'Thank you! You can continue any time.', anders: 'What exactly? (optional)',
    g: { intern_klaeren: 'I need to check internally first', kosten_unklar: 'The costs are unclear to me', zu_viele_fragen: 'Too many questions', spaeter: 'I’ll continue later', anderes: 'Something else …' } },
  sv: { titel: 'Innan du går: vad saknades?', hinweis: 'Dina uppgifter är sparade.', senden: 'Svara', nein: 'Stäng', danke: 'Tack! Du kan fortsätta när som helst.', anders: 'Vad exakt? (frivilligt)',
    g: { intern_klaeren: 'Jag måste först stämma av internt', kosten_unklar: 'Kostnaderna är oklara', zu_viele_fragen: 'För många frågor', spaeter: 'Jag fortsätter senare', anderes: 'Annat …' } },
  nb: { titel: 'Før du går: hva manglet?', hinweis: 'Opplysningene dine er lagret.', senden: 'Svar', nein: 'Lukk', danke: 'Takk! Du kan fortsette når som helst.', anders: 'Hva nøyaktig? (frivillig)',
    g: { intern_klaeren: 'Jeg må avklare internt først', kosten_unklar: 'Kostnadene er uklare', zu_viele_fragen: 'For mange spørsmål', spaeter: 'Jeg fortsetter senere', anderes: 'Annet …' } },
} as const;

export function AbbruchFrage({ draftToken, gesperrt }: { draftToken: string | null; gesperrt: boolean }) {
  const [an, setAn] = useState(false);
  const [offen, setOffen] = useState(false);
  const [grund, setGrund] = useState<Grund | null>(null);
  const [text, setText] = useState('');
  const [fertig, setFertig] = useState(false);
  const t = TEXTE[seitenSprache()];
  const merker = draftToken ? `mu_grund_${draftToken.slice(0, 12)}` : null;

  useEffect(() => { void ladeWerkzeuge().then((w) => setAn(Boolean(w.umfragen))); }, []);

  useEffect(() => {
    if (!an || gesperrt || !merker) return;
    try { if (localStorage.getItem(merker)) return; } catch { /* ohne Speicher trotzdem einmal je Seitenaufruf */ }
    let gezeigt = false;
    const zeigen = () => {
      if (gezeigt) return;
      gezeigt = true;
      try { localStorage.setItem(merker, '1'); } catch { /* egal */ }
      setOffen(true);
    };
    let ruhe = window.setTimeout(zeigen, 120_000);
    const aktiv = () => { window.clearTimeout(ruhe); ruhe = window.setTimeout(zeigen, 120_000); };
    const raus = (e: MouseEvent) => { if (e.clientY <= 0 && !e.relatedTarget) zeigen(); };
    window.addEventListener('keydown', aktiv);
    window.addEventListener('pointerdown', aktiv);
    document.addEventListener('mouseout', raus);
    return () => {
      window.clearTimeout(ruhe);
      window.removeEventListener('keydown', aktiv);
      window.removeEventListener('pointerdown', aktiv);
      document.removeEventListener('mouseout', raus);
    };
  }, [an, gesperrt, merker]);

  if (!offen) return null;

  const senden = async () => {
    if (!grund || !draftToken) return;
    setFertig(true);
    await supabase.functions.invoke('intake-draft', { body: { action: 'grund', draft_token: draftToken, grund, text: text.trim() } }).catch(() => undefined);
    window.setTimeout(() => setOffen(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-[190] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-neutral-950/40" aria-hidden="true" onClick={() => setOffen(false)} />
      <div role="dialog" aria-modal="true" aria-label={t.titel} className="relative w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-xl">
        {fertig ? <p className="text-sm">{t.danke}</p> : (
          <>
            <h2 className="text-base font-semibold">{t.titel}</h2>
            <div className="mt-3 grid gap-1.5">
              {GRUENDE.map((g) => (
                <button key={g} type="button" onClick={() => setGrund(g)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm ${grund === g ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 hover:bg-neutral-50'}`}>
                  {t.g[g]}
                </button>
              ))}
            </div>
            {grund === 'anderes' && (
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={t.anders}
                className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            )}
            <p className="mt-3 text-xs text-neutral-500">{t.hinweis}</p>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setOffen(false)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm">{t.nein}</button>
              <button type="button" disabled={!grund} onClick={() => void senden()} className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">{t.senden}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Faden (Etappe H): schickt die PostHog-Kennung der Website einmal an den Entwurf – nur mit Schalter „Faden“
 * und nur, wenn PostHog läuft (also mit Einwilligung „Statistik“).
 */
export function FadenKennung({ draftToken }: { draftToken: string | null }) {
  useEffect(() => {
    if (!draftToken) return;
    let aus = false;
    let versuche = 0;
    const merker = `mu_faden_${draftToken.slice(0, 12)}`;
    try { if (localStorage.getItem(merker)) return; } catch { /* egal */ }
    void ladeWerkzeuge().then((w) => {
      if (!w.faden) return;
      const takt = window.setInterval(async () => {
        versuche += 1;
        const { phKennung } = await import('@/lib/posthog');
        const kennung = phKennung();
        if (aus || versuche > 20) { window.clearInterval(takt); return; }
        if (!kennung) return;
        window.clearInterval(takt);
        await supabase.functions.invoke('intake-draft', { body: { action: 'kennung', draft_token: draftToken, kennung } }).catch(() => undefined);
        try { localStorage.setItem(merker, '1'); } catch { /* egal */ }
      }, 1500);
    });
    return () => { aus = true; };
  }, [draftToken]);
  return null;
}
