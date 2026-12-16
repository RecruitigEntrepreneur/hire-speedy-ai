import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

/**
 * Admin-Bereiche (09.12.2026, neu geordnet 10.12.2026): Ein Bereich des Menüs ist eine Seite mit Reitern.
 * Jede bisherige Seite bleibt unter ihrer Adresse und mit ihrem Inhalt; sie steht hier nur als Reiter.
 * Der erste Reiter ist die Übersicht des Bereichs, auf der alles zusammenläuft.
 */
export interface BereichReiterDef {
  label: string;
  href: string;
  /** nur genau diese Adresse (ohne Unterseiten) */
  genau?: boolean;
  /** weitere Adress-Anfänge, die zu diesem Reiter gehören (z. B. Akten) */
  auch?: string[];
  /** Arten aus admin_zentrale_offen, deren Summe am Reiter steht */
  offen?: string[];
  /** Beschriftung vor dem ersten Reiter einer Gruppe (12.12.2026, Kunden: Gewinnen · Aufnehmen · Betreuen) */
  gruppe?: string;
}
export interface Bereich { name: string; start: string; reiter: BereichReiterDef[] }

export const ADMIN_BEREICHE: Bereich[] = [
  {
    name: 'Heute', start: '/admin',
    reiter: [
      { label: 'Heute', href: '/admin', genau: true },
      { label: 'Kennzahlen', href: '/admin?reiter=kennzahlen', genau: true },
      { label: 'Aufgaben', href: '/admin?reiter=aufgaben', genau: true },
      { label: 'Plan', href: '/admin?reiter=plan', genau: true },
      { label: 'Control Center', href: '/admin/uebersicht' },
    ],
  },
  {
    name: 'Kunden', start: '/admin/kunden',
    reiter: [
      // 12.12.2026, Variante 1: in der Reihenfolge des Kunden-Wegs, nichts fällt weg
      { label: 'Übersicht', href: '/admin/kunden', genau: true },
      { label: 'Akquise', href: '/admin/outreach', gruppe: 'Gewinnen' },
      { label: 'Demo-Termine', href: '/admin/demo-termine' },
      { label: 'Aufnahme-Links', href: '/admin/intake-links' },
      { label: 'Jobaufnahmen', href: '/admin/intakes', offen: ['aufnahmen'], gruppe: 'Aufnehmen' },
      { label: 'Firmen prüfen', href: '/admin/firmen-pruefen', offen: ['firmen_pruefen'] },
      { label: 'Kundenliste', href: '/admin/kunden/liste', auch: ['/admin/kunden/'], offen: ['kundenvertraege'], gruppe: 'Betreuen' },
      { label: 'Konten', href: '/admin/clients' },
      { label: 'Stellen', href: '/admin/jobs', offen: ['stellen'] },
      { label: 'Zusammenarbeit', href: '/admin/zusammenarbeit' },
    ],
  },
  {
    name: 'Headhunter', start: '/admin/headhunter',
    reiter: [
      { label: 'Übersicht', href: '/admin/headhunter', genau: true },
      { label: 'Netzwerk', href: '/admin/recruiters', offen: ['headhunter_pruefen', 'headhunter_zeichnen'] },
      { label: 'Liga', href: '/admin/liga' },
      { label: 'Akademie', href: '/admin/academy' },
    ],
  },
  {
    name: 'Vermittlung', start: '/admin/vermittlung',
    reiter: [
      { label: 'Übersicht', href: '/admin/vermittlung', genau: true },
      { label: 'Kandidaten', href: '/admin/candidates' },
      { label: 'Interviews', href: '/admin/interviews' },
      { label: 'Unterschriften', href: '/admin/vertraege' },
      { label: 'Vorgänge', href: '/admin/deal-health' },
    ],
  },
  {
    // Besetzungen behält seine eigenen sechs Reiter (Fahrplan … Export) unverändert auf der Seite.
    name: 'Geld', start: '/admin/geld',
    reiter: [
      { label: 'Übersicht', href: '/admin/geld', genau: true },
      { label: 'Besetzungen', href: '/admin/besetzungen', offen: ['rechnungen'] },
      { label: 'Pakete & Konditionen', href: '/admin/pakete' },
    ],
  },
  {
    name: 'Auswertung', start: '/admin/auswertung',
    reiter: [
      { label: 'Übersicht', href: '/admin/auswertung', genau: true },
      { label: 'Nutzung & Verhalten', href: '/admin/nutzung' },
      { label: 'Website & Besucher', href: '/admin/website' },
      { label: 'Auswertung', href: '/admin/analytics' },
      { label: 'Feedback', href: '/admin/feedback' },
      { label: 'Verdachtsfälle', href: '/admin/fraud' },
      { label: 'Protokoll', href: '/admin/activity' },
    ],
  },
  {
    name: 'System', start: '/admin/system',
    reiter: [
      { label: 'Übersicht', href: '/admin/system', genau: true },
      { label: 'Benutzer', href: '/admin/users' },
      { label: 'Matching', href: '/admin/matching-config' },
      { label: 'Fachgebiete', href: '/admin/domains' },
      { label: 'Skill-Synonyme', href: '/admin/skill-synonyms' },
      { label: 'Einstellungen', href: '/admin/settings' },
    ],
  },
];

/** Wie gut passt die aktuelle Adresse zu einem Reiter? 0 = gar nicht, sonst Länge des Treffers (länger = genauer). */
function treffer(r: BereichReiterDef, pathname: string, search: string): number {
  const [pfad, abfrage] = r.href.split('?');
  const reiterIst = new URLSearchParams(search).get('reiter');
  const reiterSoll = abfrage ? new URLSearchParams(abfrage).get('reiter') : null;
  if (r.genau) return pathname === pfad && reiterIst === reiterSoll ? r.href.length + 1000 : 0;
  if (pathname === pfad || pathname.startsWith(`${pfad}/`)) return pfad.length + 500;
  const auch = (r.auch ?? []).filter((a) => pathname.startsWith(a)).map((a) => a.length);
  return auch.length ? Math.max(...auch) : 0;
}

export function aktiverReiter(b: Bereich, pathname: string, search = '') {
  let best: BereichReiterDef | undefined; let punkte = 0;
  for (const r of b.reiter) { const p = treffer(r, pathname, search); if (p > punkte) { punkte = p; best = r; } }
  return best;
}

export const bereichVon = (pathname: string, search = '') => ADMIN_BEREICHE.find((b) => !!aktiverReiter(b, pathname, search));

export function BereichReiter({ offen }: { offen: (...arten: string[]) => number }) {
  const { pathname, search } = useLocation();
  const bereich = bereichVon(pathname, search);
  if (!bereich) return null;
  const aktiv = aktiverReiter(bereich, pathname, search);
  return (
    <nav aria-label={`Bereich ${bereich.name}`} className="mb-5">
      <div className="handy-wischen -mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex shrink-0 flex-nowrap items-center gap-1 rounded-full bg-muted p-1 md:max-w-full md:shrink md:flex-wrap md:rounded-2xl">
          {bereich.reiter.map((r) => {
            const hier = r === aktiv;
            const zahl = r.offen ? offen(...r.offen) : 0;
            return (
              <span key={r.href} className="inline-flex shrink-0 items-center gap-1">
              {r.gruppe && <span className="mx-1 h-5 w-px bg-border 2xl:hidden" aria-hidden />}
              {r.gruppe && <span className="hidden select-none whitespace-nowrap pl-2 pr-0.5 text-xs text-muted-foreground/70 2xl:inline" aria-hidden>{r.gruppe}</span>}
              <Link
                to={r.href}
                aria-current={hier ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  hier ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {r.label}
                {zahl > 0 && <span className="tabular-nums text-xs text-muted-foreground" aria-label={`${zahl} offen`}>{zahl}</span>}
              </Link>
              </span>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
