/**
 * PROTOTYP der Akademie-Zielbilds (AKADEMIE_ZIELBILD.md, 21.10.2026).
 * Nur zum Ansehen und Durchklicken: Beispieldaten, nichts wird gespeichert,
 * kein Backend. Erreichbar nur in der Akademie-Oberfläche unter /prototyp.
 */
import { createContext, ReactNode, useContext } from 'react';
import {
  Activity, Briefcase, Calendar, CheckSquare, DollarSign, FileText, GraduationCap,
  LayoutDashboard, MessageSquare, Trophy, UserCheck, Users, UsersRound, Wallet, Inbox, Building2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MatchuntLogo } from '@/components/ui/MatchuntLogo';

export type ScreenId =
  | 'start' | 'eignung' | 'platz' | 'lernweg' | 'lektion' | 'training' | 'uebungsmandat'
  | 'zulassung' | 'bescheid' | 'pruefseite' | 'angaben' | 'dashboard' | 'einreichen'
  | 'mentor' | 'cockpit' | 'prueferbogen';

export const ProtoContext = createContext<{ go: (id: ScreenId) => void }>({ go: () => {} });
export const useProto = () => useContext(ProtoContext);

/* ---------- Akademie-Seite (dunkel, Gold) ---------- */

export function AcadLayout({ children, member = false }: { children: ReactNode; member?: boolean }) {
  const { go } = useProto();
  if (member) {
    return (
      <div className="flex min-h-[calc(100vh-88px)] flex-col">
        <header className="border-b border-[hsl(40_30%_90%/0.08)] bg-[hsl(30_8%_5%/0.7)]">
          <div className="mx-auto flex h-[64px] max-w-6xl items-center justify-between px-5">
            <button onClick={() => go('lernweg')} className="flex items-baseline gap-2.5">
              <span className="font-display text-xl font-semibold tracking-tight text-[hsl(40_12%_94%)]">Matchunt</span>
              <span className="eyebrow">Akademie</span>
            </button>
            <nav className="flex items-center gap-1 text-sm text-[hsl(40_8%_70%)]">
              <button onClick={() => go('lernweg')} className="px-3 py-2 hover:text-[hsl(40_12%_94%)]">Mein Lernweg</button>
              <button onClick={() => go('training')} className="hidden px-3 py-2 hover:text-[hsl(40_12%_94%)] sm:block">Trainingsraum</button>
              <button onClick={() => go('uebungsmandat')} className="hidden px-3 py-2 hover:text-[hsl(40_12%_94%)] sm:block">Übungsmandat</button>
              <button onClick={() => go('zulassung')} className="px-3 py-2 hover:text-[hsl(40_12%_94%)]">Zulassung</button>
              <span className="ml-2 flex h-8 w-8 items-center justify-center rounded-full bg-[hsl(41_88%_64%/0.15)] text-xs text-gold">JM</span>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    );
  }
  return (
    <div className="flex min-h-[calc(100vh-88px)] flex-col">
      <header className="border-b border-[hsl(40_30%_90%/0.08)] bg-[hsl(30_8%_5%/0.7)]">
        <div className="mx-auto flex h-[64px] max-w-6xl items-center justify-between px-5">
          <button onClick={() => go('start')} className="flex items-baseline gap-2.5">
            <span className="font-display text-xl font-semibold tracking-tight text-[hsl(40_12%_94%)]">Matchunt</span>
            <span className="eyebrow">Akademie</span>
          </button>
          <nav className="flex items-center gap-1 text-sm text-[hsl(40_8%_70%)]">
            <span className="hidden px-3 py-2 sm:block">So läuft es</span>
            <span className="hidden px-3 py-2 sm:block">Preis</span>
            <span className="hidden px-3 py-2 sm:block">Infoabend</span>
            <button onClick={() => go('lernweg')} className="px-3 py-2 hover:text-[hsl(40_12%_94%)]">Anmelden</button>
            <button onClick={() => go('eignung')} className="btn-gold ml-1 px-4 py-2 text-sm">Eignungscheck starten</button>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-16 border-t border-[hsl(40_30%_90%/0.08)]">
        <div className="mx-auto max-w-6xl px-5 py-8 text-xs text-[hsl(40_8%_55%)]">
          Abschluss der Matchunt Akademie, keine staatliche oder IHK-Prüfung · ZFU-Zulassungsnummer: folgt nach Zulassung* · Impressum · Datenschutz · AGB
        </div>
      </footer>
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('acad-panel p-5', className)}>{children}</div>;
}

export function Muted({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-sm text-[hsl(40_8%_65%)]', className)}>{children}</p>;
}

export function Ok() {
  return <span className="chip chip-emerald">✓</span>;
}

/* ---------- Matchunt-Plattform (App-Design) ---------- */

type Role = 'recruiter' | 'admin';

const NAV: Record<Role, { label: string; icon: ReactNode; screen?: ScreenId }[]> = {
  recruiter: [
    { label: 'Übersicht', icon: <LayoutDashboard className="h-4 w-4" />, screen: 'dashboard' },
    { label: 'Aufgaben', icon: <CheckSquare className="h-4 w-4" /> },
    { label: 'Interviews', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Offene Jobs', icon: <Briefcase className="h-4 w-4" /> },
    { label: 'Meine Kandidaten', icon: <Users className="h-4 w-4" /> },
    { label: 'Pipeline', icon: <FileText className="h-4 w-4" />, screen: 'einreichen' },
    { label: 'Meine Neuen', icon: <GraduationCap className="h-4 w-4" />, screen: 'mentor' },
    { label: 'Matchunt Liga', icon: <Trophy className="h-4 w-4" /> },
    { label: 'Verdienste', icon: <DollarSign className="h-4 w-4" /> },
    { label: 'Auszahlungen', icon: <Wallet className="h-4 w-4" /> },
    { label: 'Nachrichten', icon: <MessageSquare className="h-4 w-4" /> },
    { label: 'Profil', icon: <UserCheck className="h-4 w-4" /> },
  ],
  admin: [
    { label: 'Übersicht', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Benutzer', icon: <UsersRound className="h-4 w-4" /> },
    { label: 'Kunden', icon: <Building2 className="h-4 w-4" /> },
    { label: 'Recruiter', icon: <Users className="h-4 w-4" /> },
    { label: 'Matchunt Liga', icon: <Trophy className="h-4 w-4" /> },
    { label: 'Akademie', icon: <GraduationCap className="h-4 w-4" />, screen: 'cockpit' },
    { label: 'Prüferbogen', icon: <CheckSquare className="h-4 w-4" />, screen: 'prueferbogen' },
    { label: 'Alle Jobs', icon: <Briefcase className="h-4 w-4" /> },
    { label: 'Jobaufnahmen', icon: <Inbox className="h-4 w-4" /> },
    { label: 'Activity', icon: <Activity className="h-4 w-4" /> },
  ],
};

export function MatchuntFrame({ role, active, children }: { role: Role; active: string; children: ReactNode }) {
  const { go } = useProto();
  return (
    <div className="flex min-h-[calc(100vh-88px)] bg-background text-foreground">
      <aside className="hidden w-56 shrink-0 border-r border-border/40 bg-card/40 p-3 md:block">
        <div className="mb-4 flex items-center gap-2 px-2 py-1">
          <MatchuntLogo size={26} />
          <span className="font-semibold">Matchunt</span>
        </div>
        <nav className="space-y-0.5">
          {NAV[role].map((item) => (
            <button
              key={item.label}
              onClick={() => item.screen && go(item.screen)}
              className={cn(
                'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                item.label === active ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground',
                item.screen ? 'hover:bg-muted/60' : 'cursor-default opacity-70',
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
