/**
 * Eigene Geräte aus der Website-Zählung nehmen (16.12.2026): matchunt.ai/?intern=1 einmal auf dem Gerät öffnen,
 * ?intern=0 nimmt es zurück. Setzt dieselbe Markierung wie das Admin-Dashboard (localStorage „mu_intern“);
 * PostHog liest sie beim Start (src/lib/posthog.ts) und markiert die Besuche als intern. Der Parameter wird
 * sofort aus der Adresse genommen und nie an PostHog geschickt.
 */
export function internAusAdresse(): void {
  try {
    const p = new URLSearchParams(window.location.search);
    const wert = p.get('intern');
    if (wert !== '1' && wert !== '0') return;
    localStorage.setItem('mu_intern', wert === '1' ? '1' : 'aus');
    p.delete('intern');
    const rest = p.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
    hinweis(wert === '1' ? 'Dieses Gerät zählt ab jetzt nicht mehr mit.' : 'Dieses Gerät zählt wieder mit.');
  } catch { /* kein Speicher – dann bleibt alles, wie es war */ }
}

/** Kleiner Hinweis unten in der Mitte, ohne React (läuft vor jeder App). */
function hinweis(text: string) {
  const zeigen = () => {
    const el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.textContent = text;
    el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;'
      + 'background:#111;color:#fff;font:500 14px/1.4 system-ui,sans-serif;padding:10px 16px;border-radius:999px;'
      + 'box-shadow:0 4px 16px rgba(0,0,0,.2);max-width:90vw;text-align:center';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  };
  if (document.body) zeigen(); else window.addEventListener('DOMContentLoaded', zeigen, { once: true });
}
