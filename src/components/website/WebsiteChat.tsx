import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ladeWerkzeuge, seitenSprache } from '@/lib/einwilligung';

/**
 * Chat auf der Website (Etappe D, 01.12.2026). Eigene Lösung, kein fremder Dienst:
 * Nachrichten gehen über die Function website-chat an uns; Antworten erscheinen hier und, wenn eine
 * E-Mail angegeben ist, per Mail. Erscheint nur, wenn unter Nutzung & Verhalten › Steuern „Chat“ an ist.
 * Die Zufallskennung im Browser entsteht erst, wenn jemand schreibt (für den Dienst nötig).
 */
const SPEICHER = 'mu_chat';

const TEXTE = {
  de: { knopf: 'Fragen? Schreiben Sie uns', titel: 'Fragen an Matchunt', leer: 'Wir antworten werktags meist innerhalb weniger Stunden.', platz: 'Ihre Nachricht', name: 'Name (freiwillig)', mail: 'E-Mail für die Antwort (freiwillig)', senden: 'Senden', team: 'Matchunt', sie: 'Sie', fehler: 'Das ging nicht. Bitte später noch einmal.', hinweis: 'Mit dem Senden speichern wir Ihre Nachricht, um zu antworten (180 Tage).', datenschutz: 'Datenschutz', schliessen: 'Schließen' },
  en: { knopf: 'Questions? Write to us', titel: 'Questions for Matchunt', leer: 'We usually reply within a few hours on working days.', platz: 'Your message', name: 'Name (optional)', mail: 'Email for our reply (optional)', senden: 'Send', team: 'Matchunt', sie: 'You', fehler: 'That didn’t work. Please try again later.', hinweis: 'When you send, we store your message in order to reply (180 days).', datenschutz: 'Privacy', schliessen: 'Close' },
  sv: { knopf: 'Frågor? Skriv till oss', titel: 'Frågor till Matchunt', leer: 'Vi svarar oftast inom några timmar på vardagar.', platz: 'Ditt meddelande', name: 'Namn (frivilligt)', mail: 'E-post för svaret (frivilligt)', senden: 'Skicka', team: 'Matchunt', sie: 'Du', fehler: 'Det gick inte. Försök igen senare.', hinweis: 'När du skickar sparar vi ditt meddelande för att kunna svara (180 dagar).', datenschutz: 'Dataskydd', schliessen: 'Stäng' },
  nb: { knopf: 'Spørsmål? Skriv til oss', titel: 'Spørsmål til Matchunt', leer: 'Vi svarer vanligvis innen noen timer på hverdager.', platz: 'Din melding', name: 'Navn (frivillig)', mail: 'E-post for svar (frivillig)', senden: 'Send', team: 'Matchunt', sie: 'Du', fehler: 'Det gikk ikke. Prøv igjen senere.', hinweis: 'Når du sender, lagrer vi meldingen for å kunne svare (180 dager).', datenschutz: 'Personvern', schliessen: 'Lukk' },
} as const;

type Nachricht = { von: 'besucher' | 'team'; text: string; zeit: string };

function kennungLesen(): string | null {
  try { return localStorage.getItem(SPEICHER); } catch { return null; }
}
function kennungAnlegen(): string {
  const vorhanden = kennungLesen();
  if (vorhanden) return vorhanden;
  const roh = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 32);
  try { localStorage.setItem(SPEICHER, roh); } catch { /* ohne Speicher: Chat gilt nur für diese Seite */ }
  return roh;
}

export function WebsiteChat() {
  const [an, setAn] = useState(false);
  const [offen, setOffen] = useState(false);
  const [nachrichten, setNachrichten] = useState<Nachricht[]>([]);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [mail, setMail] = useState('');
  const [fehler, setFehler] = useState(false);
  const [sendet, setSendet] = useState(false);
  const liste = useRef<HTMLDivElement>(null);
  const t = TEXTE[seitenSprache()];

  useEffect(() => { void ladeWerkzeuge().then((w) => setAn(Boolean(w.chat))); }, []);

  const lesen = async () => {
    const kennung = kennungLesen();
    if (!kennung) return;
    const { data } = await supabase.functions.invoke('website-chat', { body: { action: 'lesen', kennung } });
    if (Array.isArray(data?.nachrichten)) setNachrichten(data.nachrichten as Nachricht[]);
  };

  useEffect(() => {
    if (!offen) return;
    void lesen();
    const takt = window.setInterval(() => void lesen(), 20_000);
    return () => window.clearInterval(takt);
  }, [offen]);

  useEffect(() => { liste.current?.scrollTo({ top: liste.current.scrollHeight }); }, [nachrichten, offen]);

  if (!an) return null;

  const senden = async () => {
    const inhalt = text.trim();
    if (!inhalt) return;
    setSendet(true); setFehler(false);
    const kennung = kennungAnlegen();
    const { error } = await supabase.functions.invoke('website-chat', {
      body: { action: 'senden', kennung, text: inhalt, name: name.trim(), email: mail.trim(), seite: window.location.pathname, sprache: seitenSprache() },
    });
    setSendet(false);
    if (error) { setFehler(true); return; }
    setText('');
    setNachrichten((n) => [...n, { von: 'besucher', text: inhalt, zeit: new Date().toISOString() }]);
  };

  const erste = nachrichten.length === 0;

  return (
    <div className="fixed bottom-4 right-4 z-[150] text-neutral-900">
      {offen ? (
        <div role="dialog" aria-label={t.titel} className="flex max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-2xl border border-neutral-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
            <p className="text-sm font-semibold">{t.titel}</p>
            <button type="button" aria-label={t.schliessen} onClick={() => setOffen(false)} className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100">✕</button>
          </div>
          <div ref={liste} className="min-h-[6rem] flex-1 space-y-2 overflow-y-auto px-4 py-3 text-sm">
            {erste && <p className="text-neutral-500">{t.leer}</p>}
            {nachrichten.map((m, i) => (
              <div key={i} className={m.von === 'team' ? 'mr-8 rounded-xl bg-neutral-100 px-3 py-2' : 'ml-8 rounded-xl bg-neutral-900 px-3 py-2 text-white'}>
                <p className="text-[11px] opacity-70">{m.von === 'team' ? t.team : t.sie}</p>
                <p className="whitespace-pre-wrap">{m.text}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-neutral-200 p-3">
            {erste && (
              <div className="grid grid-cols-2 gap-2">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.name} maxLength={120} className="rounded-lg border border-neutral-300 px-2 py-1.5 text-xs" />
                <input value={mail} onChange={(e) => setMail(e.target.value)} placeholder={t.mail} type="email" maxLength={200} className="rounded-lg border border-neutral-300 px-2 py-1.5 text-xs" />
              </div>
            )}
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t.platz} rows={2} maxLength={2000}
              className="w-full resize-none rounded-lg border border-neutral-300 px-2 py-1.5 text-sm" />
            {fehler && <p className="text-xs text-red-700">{t.fehler}</p>}
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] leading-tight text-neutral-500">{t.hinweis} <a href="/datenschutz" className="underline">{t.datenschutz}</a></p>
              <button type="button" disabled={sendet || !text.trim()} onClick={() => void senden()}
                className="shrink-0 rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">{t.senden}</button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOffen(true)} className="rounded-full bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg hover:bg-neutral-700">
          {t.knopf}
        </button>
      )}
    </div>
  );
}
