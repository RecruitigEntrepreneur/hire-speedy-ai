import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { Mail } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '@/lib/auth';
import { akademieBasis } from '@/akademiePfad';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { FunnelBlatt } from '../../components/FunnelBlatt';
import { WEBSITE_AKADEMIE } from '../../lib/adressen';
import {
  OFFEN, codePruefen, codeSenden, gutscheinAusLink, gutscheinMerken, paketAusLink, paketMerken,
} from '../../lib/funnel';
import './buchung.css';

// Bild 1 (Eingang: nur Vorname, Nachname, E-Mail; Marko, 16.12.2026: „zuerst nur die Daten des Interessenten,
// die Pakete kommen am Ende“) und Bild 2 (Code). Ein Paket aus dem Knopf der Akademie-Seite (?paket=) wird still
// gemerkt und am Ende vorgewählt. Vorbilder: Udemy (Konto nur mit E-Mail, kein Passwort),
// Laudius und OfG (Zugang per E-Mail), Maven (Preis offen sichtbar). `modus="anmelden"` ist derselbe Weg
// ohne Paket: wer ein Konto hat, landet danach an seiner Stelle im Funnel (/weiter).

const emailSchema = z.string().trim().email();
const CODE_LAENGE = 6;

/** Nur lokal: der Testcode aus dem lokalen Postfach (vite.worktree.config.ts), damit man ohne Postfach durchklicken kann. */
function useTestcode(email: string, aktiv: boolean, zaehler: number) {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (!import.meta.env.DEV || !aktiv) return;
    let weg = false;
    setCode(null);
    const holen = async (rest: number) => {
      try {
        const r = await fetch(`/__testcode?email=${encodeURIComponent(email)}`);
        const d = r.ok ? await r.json() as { code?: string } : {};
        if (weg) return;
        if (d.code) setCode(d.code); else if (rest > 0) window.setTimeout(() => void holen(rest - 1), 700);
      } catch { /* kein lokales Postfach */ }
    };
    void holen(6);
    return () => { weg = true; };
  }, [email, aktiv, zaehler]);
  return code;
}

export default function Einstieg({ modus = 'neu' }: { modus?: 'neu' | 'anmelden' }) {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const ausLink = paketAusLink(params.get('paket'));
  // Link mit Gutschein (/einstieg?code=…): im Gerät merken, eingelöst wird er nach der Zusage auf „Bezahlen“.
  const gutschein = gutscheinAusLink(params.get('code'));
  if (gutschein) gutscheinMerken(gutschein);
  const [vorname, setVorname] = useState('');
  const [nachname, setNachname] = useState('');
  const [phase, setPhase] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState('');
  const [hinweis, setHinweis] = useState('');
  const [gesendet, setGesendet] = useState(0);
  const testcode = useTestcode(email.trim(), phase === 'code', gesendet);

  const next = params.get('next');
  const weiter = `/weiter${next && next.startsWith('/') && !next.startsWith('//') ? `?next=${encodeURIComponent(next)}` : ''}`;

  if (loading) return <div className="min-h-screen" aria-busy="true" />;
  if (user) {
    // Schon angemeldet: das Paket aus dem Knopf mitnehmen, /weiter entscheidet, wohin es geht.
    if (modus === 'neu' && ausLink) paketMerken(ausLink);
    return <Navigate to={weiter} replace />;
  }

  const senden = async (nochmal = false) => {
    const adresse = email.trim();
    const name = `${vorname.trim()} ${nachname.trim()}`.trim();
    if (modus === 'neu' && (!vorname.trim() || !nachname.trim())) { setFehler('Trag bitte Vorname und Nachname ein.'); return; }
    if (!emailSchema.safeParse(adresse).success) { setFehler('Das sieht nicht nach einer E-Mail-Adresse aus.'); return; }
    setBusy(true); setFehler(''); setHinweis('');
    if (modus === 'neu' && ausLink) paketMerken(ausLink);
    const { error, unbekannt } = await codeSenden(adresse, modus === 'neu' ? name : undefined);
    setBusy(false);
    if (unbekannt) { setFehler('Zu dieser Adresse gibt es noch kein Konto. Geh unten auf „Akademie starten“.'); return; }
    if (error) { setFehler('Der Code konnte gerade nicht verschickt werden. Versuch es gleich noch einmal.'); return; }
    setCode(''); setPhase('code'); setGesendet((n) => n + 1);
    if (nochmal) setHinweis('Wir haben dir einen neuen Code geschickt.');
  };

  const pruefen = async (wert: string) => {
    setBusy(true); setFehler(''); setHinweis('');
    const { error } = await codePruefen(email.trim(), wert);
    setBusy(false);
    if (!error) return; // useAuth meldet die Sitzung, oben greift <Navigate>.
    setCode('');
    setFehler(error.code === 'otp_expired' || /expired/i.test(error.message)
      ? 'Der Code stimmt nicht oder ist abgelaufen. Schau noch einmal nach oder lass dir einen neuen schicken.'
      : 'Das hat gerade nicht geklappt. Versuch es noch einmal.');
  };

  return (
    <FunnelBlatt
      stufe={0} icon={Mail}
      zurueck={{ text: 'Zur Akademie-Seite', zu: WEBSITE_AKADEMIE ?? '/', aussen: true }}
      titel={phase === 'code' ? 'Wir haben dir einen Code geschickt' : modus === 'neu' ? 'Dein Weg in die Akademie' : 'In der Akademie anmelden'}
      text={phase === 'code'
        ? <>An <b>{email.trim()}</b>. Er gilt {OFFEN.codeDauer}.</>
        : modus === 'neu' ? 'Erst der Eignungscheck, dann dein Paket. Bezahlt wird erst nach deiner Zusage.' : 'Du landest dort, wo du aufgehört hast.'}
    >

          {phase === 'email' && (
            <form onSubmit={(e) => { e.preventDefault(); void senden(); }}>
              {gutschein && <p className="bu-gutschein mt-0 mb-5">Dein Gutschein <b>{gutschein}</b> ist dabei. Du löst ihn nach deiner Zusage ein.</p>}
              {modus === 'neu' && (
                <>
                  <div className="bu-namen mb-4">
                    <div>
                      <label htmlFor="bu-vorname" className="block font-semibold">Vorname</label>
                      <input id="bu-vorname" className="ak-feld mt-2" autoComplete="given-name" autoFocus value={vorname} onChange={(e) => { setVorname(e.target.value); setFehler(''); }} />
                    </div>
                    <div>
                      <label htmlFor="bu-nachname" className="block font-semibold">Nachname</label>
                      <input id="bu-nachname" className="ak-feld mt-2" autoComplete="family-name" value={nachname} onChange={(e) => { setNachname(e.target.value); setFehler(''); }} />
                    </div>
                  </div>
                </>
              )}

              <label htmlFor="bu-email" className="block font-semibold">E-Mail</label>
              <input
                id="bu-email" type="email" autoComplete="email" inputMode="email" className="ak-feld mt-2" placeholder="du@beispiel.de"
                value={email} onChange={(e) => { setEmail(e.target.value); setFehler(''); }} autoFocus={modus === 'anmelden'}
              />
              <p className="ak-klein mt-2 mb-0">Wir schicken dir einen Code. Ein Passwort brauchst du nicht.</p>
              {fehler && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{fehler}</p>}

              <button type="submit" className="ak-knopf mt-5 w-full" disabled={busy}>
                {busy ? 'Einen Moment …' : <><Mail className="h-4 w-4" /> Code senden</>}
              </button>

              <p className="ak-klein fb-mitte mt-5 mb-0">
                {modus === 'neu'
                  ? <>Du hast schon ein Konto? <a className="ak-link" href={`${akademieBasis()}/auth${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Anmelden</a></>
                  : <>Noch kein Konto? <a className="ak-link" href={`${akademieBasis()}/einstieg`}>Akademie starten</a></>}
              </p>
            </form>
          )}

          {phase === 'code' && (
            <div>
              <div className="bu-code">
                <InputOTP
                  autoFocus maxLength={CODE_LAENGE} value={code} pattern={REGEXP_ONLY_DIGITS} inputMode="numeric" autoComplete="one-time-code"
                  disabled={busy} aria-label="Code aus der E-Mail"
                  onChange={(wert) => { setCode(wert); setFehler(''); if (wert.length === CODE_LAENGE) void pruefen(wert); }}
                >
                  <InputOTPGroup>{Array.from({ length: CODE_LAENGE }, (_, i) => <InputOTPSlot key={i} index={i} className="bu-code-feld" />)}</InputOTPGroup>
                </InputOTP>
              </div>
              {busy && <p className="ak-klein mt-3 mb-0" aria-live="polite">Wird geprüft …</p>}
              {fehler && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{fehler}</p>}
              {hinweis && <p className="ak-klein mt-3 mb-0" role="status">{hinweis}</p>}

              <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2">
                <button type="button" className="ak-link" disabled={busy} onClick={() => void senden(true)}>Code neu senden</button>
                <button type="button" className="ak-link" disabled={busy} onClick={() => { setPhase('email'); setCode(''); setFehler(''); setHinweis(''); }}>Andere E-Mail</button>
              </div>

              {import.meta.env.DEV && testcode && (
                <p className="bu-test mt-6 mb-0">Nur lokal, Test: Dein Code ist <b>{testcode}</b>.</p>
              )}
            </div>
          )}
    </FunnelBlatt>
  );
}
