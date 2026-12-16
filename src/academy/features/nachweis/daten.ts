// Bescheid und Nachweis (Migration 20261210180300_academy_nachweis.sql; Bescheide aus W8).
// Ausstellen, Einspruch und Sichtbarkeit laufen nur über Funktionen; Name, Nummer und Datum sind danach fest.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';

export type NachweisStatus = 'aktiv' | 'wartung_faellig' | 'abgelaufen' | 'widerrufen';
export interface Nachweis {
  nummer: string; name: string; ausgestellt_at: string; valid_until: string; wartung_faellig_ab: string;
  wartung_bestanden_at: string | null; oeffentlich: boolean; status: NachweisStatus; jahr: number;
}
export interface StationErgebnis {
  nr: number; titel: string; ueber: boolean;
  urteile: { pruefer: string; urteil: 'ueber' | 'unter' | null; begruendung: string }[];
}
export interface Einspruch { text: string; eingereicht_at: string; status: 'eingegangen' | 'in_pruefung' | 'entschieden'; antwort: string | null; beantwortet_at: string | null }
export interface Bescheid {
  ergebnis: 'bestanden' | 'noch_nicht';
  entschieden_at: string;
  pruefer: string[];
  stationen: StationErgebnis[];
  neue_probe_ab: string | null;
  pruefnummer: string | null;
  name_vorschlag: string;
  einspruch_bis: string;
  einspruch: Einspruch | null;
  nachweis: Nachweis | null;
}
export type PruefErgebnis = { oeffentlich: false } | { oeffentlich: true; name: string; nummer: string; jahr: number; status: NachweisStatus; gueltig_bis: string };

export const NW = ['academy', 'nachweis'] as const;

/** `an = false` lädt nichts (Übersicht vor dem Ende des Kurses) */
export function useBescheid(an = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...NW, 'bescheid', user?.id],
    enabled: !!user && an,
    staleTime: 30_000,
    queryFn: async () => unwrap<Bescheid | null>(await db.rpc('academy_bescheid')),
  });
}

/** Öffentliche Prüfseite: geht ohne Anmeldung (Funktion für „anon“ freigegeben). */
export function usePruefung(nummer: string | undefined) {
  return useQuery({
    queryKey: [...NW, 'pruefung', nummer],
    enabled: !!nummer,
    queryFn: async () => unwrap<PruefErgebnis>(await db.rpc('academy_nachweis_pruefen', { p_nummer: nummer })),
  });
}

export const einspruchEinlegen = async (text: string) => unwrap<Bescheid>(await db.rpc('academy_einspruch_einlegen', { p_text: text }));
export const ausstellen = async (name: string) => unwrap<Bescheid>(await db.rpc('academy_abschluss_ausstellen', { p_name: name }));
export const oeffentlichSetzen = async (an: boolean) => unwrap<Bescheid>(await db.rpc('academy_nachweis_oeffentlich', { p_oeffentlich: an }));

export const STATUS_TEXT: Record<NachweisStatus, string> = {
  aktiv: 'aktiv', wartung_faellig: 'Wartung fällig', abgelaufen: 'abgelaufen', widerrufen: 'nicht mehr gültig',
};

const TZ = 'Europe/Berlin';
const teile = (iso: string) => {
  const d = new Date(iso);
  return {
    jahr: Number(d.toLocaleDateString('de-DE', { year: 'numeric', timeZone: TZ })),
    monat: Number(d.toLocaleDateString('de-DE', { month: 'numeric', timeZone: TZ })),
  };
};

/** Vorbefüllter Link zum LinkedIn-Formular „Zertifikat hinzufügen“. Nur ein Link, den die Person selbst klickt. */
export function linkedinLink(n: Nachweis, origin: string) {
  const von = teile(n.ausgestellt_at);
  const bis = teile(n.valid_until);
  const werte: [string, string][] = [
    ['startTask', 'CERTIFICATION_NAME'],
    ['name', `Matchunt Akademie · Abschluss ${n.jahr}`],
    ['organizationName', 'Matchunt Akademie'],
    ['issueYear', String(von.jahr)],
    ['issueMonth', String(von.monat)],
    ['expirationYear', String(bis.jahr)],
    ['expirationMonth', String(bis.monat)],
    ['certUrl', `${origin}/nachweis/${n.nummer}`],
    ['certId', n.nummer],
  ];
  return `https://www.linkedin.com/profile/add?${werte.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
