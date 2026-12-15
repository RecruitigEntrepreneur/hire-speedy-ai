// Stand der 12 Fähigkeiten (Migration 20261210180100_academy_faehigkeiten.sql). Die Stufe rechnet der Server
// aus echten Daten (Abfragen, Modul-Tests, Stücke, Trainings, Bestätigungen); die Oberfläche zeigt nur an.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';
import { STUECK_TITEL, TRAINING_TITEL, quelleName, vorname, type QuellArt } from './zuordnung';

export type Stufe = 'offen' | 'geuebt' | 'angewandt' | 'bestaetigt';

export interface QuelleStand {
  stufe: 'geuebt' | 'angewandt';
  art: QuellArt;
  schluessel: string;
  erfuellt: boolean;
  beleg_id: string | null;
  /** Thema (Abfrage) oder Modul (Modul-Test), für Links */
  ziel_id: string | null;
  /** Abfragen und Tests: abgeschlossene Versuche · Training „angewandt“: Versuche mit allen Punkten */
  anzahl: number;
  /** Abgaben: Status des Stücks */
  status: string | null;
}
export interface Bestaetigung { beleg_art: 'abgabe' | 'training' | 'abfrage'; beleg_id: string; von: string | null; at: string; notiz: string | null }
export interface FaehigkeitStand { nr: number; stufe: Stufe; bestaetigung: Bestaetigung | null; quellen: QuelleStand[] }
export interface MeineFaehigkeiten { trainerin: string | null; bestaetigt: number; faehigkeiten: FaehigkeitStand[] }

export const faehigkeitenKey = (uid?: string) => ['academy', 'faehigkeiten', uid] as const;

export function useMeineFaehigkeiten() {
  const { user } = useAuth();
  return useQuery({
    queryKey: faehigkeitenKey(user?.id),
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => unwrap<MeineFaehigkeiten>(await db.rpc('academy_meine_faehigkeiten')),
  });
}

export const STUFE_TEXT: Record<Stufe, string> = { offen: 'offen', geuebt: 'geübt', angewandt: 'angewandt', bestaetigt: 'bestätigt' };

/** Wohin der nächste Schritt führt (nur Ziele, die es in der Akademie gibt) */
export function zielPfad(q: QuelleStand, an: (key: string) => boolean): string | null {
  if (q.art === 'abgabe') return an('uebungsmandat') ? `/uebungsmandat/${q.schluessel}` : null;
  if (q.art === 'training') return an('training') ? '/training' : null;
  if (q.art === 'modultest') return q.ziel_id ? `/modul/${q.ziel_id}/test` : null;
  return q.ziel_id ? `/thema/${q.ziel_id}` : null;
}

/** Was unter einer Fähigkeit steht: der Beleg oder was fehlt, und wohin es weitergeht. */
export function belegZeile(f: FaehigkeitStand, trainerin: string | null): { text: string; ziel: QuelleStand | null } {
  const name = vorname(trainerin) ?? 'deine Trainerin';
  if (f.stufe === 'bestaetigt' && f.bestaetigung) {
    const art: QuellArt = f.bestaetigung.beleg_art === 'abfrage' ? 'modultest' : f.bestaetigung.beleg_art;
    const q = f.quellen.find((x) => x.beleg_id === f.bestaetigung!.beleg_id) ?? f.quellen.find((x) => x.stufe === 'angewandt' && x.art === art);
    const von = vorname(f.bestaetigung.von) ?? 'deiner Trainerin';
    return { text: `Beleg: ${q ? quelleName(q) : 'liegt vor'} · bestätigt von ${von}`, ziel: null };
  }
  if (f.stufe === 'angewandt') {
    const q = f.quellen.find((x) => x.stufe === 'angewandt' && x.erfuellt);
    return { text: `Beleg: ${q ? quelleName(q) : 'liegt vor'} · wartet auf ${name}`, ziel: null };
  }
  if (f.stufe === 'geuebt') {
    const q = f.quellen.find((x) => x.stufe === 'angewandt' && !x.erfuellt);
    if (!q) return { text: `wartet auf ${name}`, ziel: null };
    if (q.art === 'abgabe') {
      const titel = `Stück ${q.schluessel} ${STUECK_TITEL[q.schluessel] ?? ''}`.trim();
      if (q.status === 'entwurf') return { text: `${titel} ist ein Entwurf`, ziel: q };
      if (q.status === 'zurueck') return { text: `${titel} ist zurück zur Überarbeitung`, ziel: q };
      return { text: `${titel} fehlt`, ziel: q };
    }
    if (q.art === 'training') return { text: `${TRAINING_TITEL[q.schluessel] ?? q.schluessel} · Training ${Math.min(q.anzahl + 1, 2)} fehlt`, ziel: q };
    return { text: `${quelleName(q)} fehlt`, ziel: q };
  }
  const q = f.quellen.find((x) => x.stufe === 'geuebt' && !x.erfuellt) ?? null;
  return { text: q ? `${quelleName(q)} fehlt` : 'noch nichts dazu gemacht', ziel: q };
}
