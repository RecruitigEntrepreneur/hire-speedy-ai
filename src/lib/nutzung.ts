import { supabase } from '@/integrations/supabase/client';

/**
 * Nutzung & Verhalten, Etappe 1 (30.11.2026).
 *
 * Alle Zahlen kommen aus Daten, die der Server ohnehin hat (Migration
 * 20261130180000_nutzung_etappe1.sql): Aufnahme, Onboarding, Verträge, Stellen,
 * Einreichungen, „Kunde hat geöffnet“, Interviews, Anmeldungen. Im Browser wird
 * nichts gemessen. Admin-Texte sind deutsch.
 *
 * Leitplanken: keine Stunden je Headhunter, keine Rangliste, keine Inhalte von
 * Kandidaten. Kunden sehen diese Zahlen nie.
 */

// ---------------------------------------------------------------------------
// Daten vom Server
// ---------------------------------------------------------------------------

export interface Zaehler { schritt: string; anzahl: number }
export interface Abbruch { bereich: 'aufnahme' | 'headhunter'; schritt: string; anzahl: number }

export interface Uebersicht {
  kennzahlen: {
    kunden_aktiv_woche: number;
    headhunter_aktiv_woche: number;
    reaktionszeit_median_std: number | null;
    ungesehen: number;
  };
  aktivierung_kunden: Zaehler[];
  aktivierung_headhunter: Zaehler[];
  abbrueche: Abbruch[];
  aufmerksamkeit: {
    stellen_ohne_suchende: { job_id: string; titel: string; firma: string | null; tage: number }[];
    kunden_ohne_antwort: { kunde_id: string; name: string; ungesehen: number; tage: number }[];
    ruhende_partner: number;
  };
}

export interface WegSchritt { key: string; gesamt: number; werte: Record<string, number> }
export interface Weg { rolle: 'kunden' | 'headhunter'; quellen: string[]; schritte: WegSchritt[]; link_geoeffnet?: number }

export interface KundeWerte {
  kunde_id: string;
  name: string;
  vertrag_at: string | null;
  stelle_live_at: string | null;
  angesehen_at: string | null;
  entscheidung_at: string | null;
  interview_at: string | null;
  angebot_at: string | null;
  einstellung_at: string | null;
  reaktion_median_std: number | null;
  ungesehen: number;
  aeltestes_ungesehen_at: string | null;
  offene_stellen: number;
  zuletzt_tag: string | null;
  aktive_tage_30: number;
  personen: number;
}

export interface StelleWerte {
  job_id: string; titel: string; firma: string; kunde_id: string; live_seit: string | null;
  ich_suche: number; eingereicht: number; interviews: number;
}

export interface AbgebrocheneAufnahme {
  draft_id: string; firma: string | null; schritt: string; quelle: string; seit: string; kontakt: boolean;
}

export interface KundenDaten { kunden: KundeWerte[]; stellen: StelleWerte[]; abgebrochen: AbgebrocheneAufnahme[] }

export interface HeadhunterDaten {
  haengen: { user_id: string | null; case_id: string | null; name: string; schritt: string; seit: string }[];
  wartet_freigabe: { user_id: string; case_id: string; name: string; seit: string }[];
  wartezeit_freigabe_median_std: number | null;
  kohorten: {
    monat: string; anzahl: number;
    woche1: number | null; woche1_von: number;
    woche4: number | null; woche4_von: number;
    woche12: number | null; woche12_von: number;
  }[];
  ruhend: { user_id: string; name: string; zuletzt: string | null }[];
  werkzeuge: Record<string, number>;
}

export interface Treffer { art: 'kunde' | 'headhunter'; id: string; name: string }

export interface Zeitleiste {
  art: 'kunde' | 'headhunter';
  id: string;
  kopf: (Partial<KundeWerte> & Partial<HeadhunterKopf> & { konto_id?: string; quelle?: string | null; sprache?: string | null }) | null;
  ereignisse: { zeit: string; text: string }[];
}

export interface HeadhunterKopf {
  user_id: string; name: string; case_id: string | null; case_state: string | null; quelle: string; schritt: string;
  eingereicht_at: string | null; vertrag_unterschrieben_at: string | null; freigeschaltet_at: string | null;
  ich_suche_at: string | null; einreichung_at: string | null; interview_at: string | null; einstellung_at: string | null;
  einreichungen: number; zuletzt_tag: string | null; case_angelegt_at: string | null;
}

type RpcResult<T> = { data: T | null; error: { message: string } | null };
async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase.rpc as unknown as (f: string, a?: Record<string, unknown>) => Promise<RpcResult<T>>)(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const ladeUebersicht = (tage: number, mitTest: boolean) =>
  rpc<Uebersicht>('admin_nutzung_uebersicht', { p_tage: tage, p_mit_test: mitTest });
export const ladeWeg = (rolle: 'kunden' | 'headhunter', tage: number, mitTest: boolean) =>
  rpc<Weg>('admin_nutzung_weg', { p_rolle: rolle, p_tage: tage, p_mit_test: mitTest });
export const ladeKunden = (tage: number, mitTest: boolean) =>
  rpc<KundenDaten>('admin_nutzung_kunden', { p_tage: tage, p_mit_test: mitTest });
export const ladeHeadhunter = (tage: number, mitTest: boolean) =>
  rpc<HeadhunterDaten>('admin_nutzung_headhunter', { p_tage: tage, p_mit_test: mitTest });
export const sucheNutzung = (text: string, mitTest: boolean) =>
  rpc<Treffer[]>('admin_nutzung_suche', { p_text: text, p_mit_test: mitTest });
export const ladeZeitleiste = (art: 'kunde' | 'headhunter', id: string) =>
  rpc<Zeitleiste>('admin_nutzung_zeitleiste', { p_art: art, p_id: id });

// ---------------------------------------------------------------------------
// Texte
// ---------------------------------------------------------------------------

export const QUELLE_NAME: Record<string, string> = {
  linkedin: 'LinkedIn',
  google: 'Google',
  empfehlung: 'Empfehlung',
  nachricht: 'Nachricht / Mail',
  veranstaltung: 'Messe',
  ki: 'KI-Assistent',
  sonstiges: 'Sonstiges',
  kampagne: 'Kampagne',
  persoenlich: 'Persönl. Link',
  direkt: 'Direkt',
  einladung: 'Einladung',
  website: 'Website',
  unbekannt: 'Unbekannt',
  andere: 'Andere',
};
export const quelleName = (q: string) => QUELLE_NAME[q] ?? q;

export const WEG_KUNDEN: Record<string, string> = {
  begonnen: 'Aufnahme begonnen',
  email: 'E-Mail bestätigt',
  stelle: 'Stelle beschrieben',
  abgeschickt: 'Aufnahme abgeschickt',
  vertrag: 'Vertrag unterschrieben',
  bestaetigt: 'Von Matchunt bestätigt',
  stelle_live: 'Stelle live',
  angesehen: 'Erste Bewerbung angesehen',
  einstellung: 'Einstellung',
};

export const WEG_HEADHUNTER: Record<string, string> = {
  begonnen: 'Onboarding begonnen',
  angaben: '„Was du besetzt“ ausgefüllt',
  firma: 'Firma angegeben',
  unterschrift: 'Unterschrift angegeben',
  eingereicht: 'Abgeschickt',
  vertrag: 'Vertrag unterschrieben',
  freigeschaltet: 'Freigeschaltet',
  ich_suche: 'Erstes „Ich suche“',
  einreichung: 'Erste Einreichung',
  interview: 'Erstes Interview',
  einstellung: 'Erste Einstellung',
};
/** Ab diesem Schritt ist der Headhunter auf der Plattform. */
export const WEG_HEADHUNTER_PLATTFORM_AB = 'ich_suche';

export const AUFNAHME_SCHRITT: Record<string, string> = {
  start: 'Start (E-Mail)',
  code: 'E-Mail-Code',
  stelle: 'Stelle',
  kontakt: 'Kontakt',
  paket: 'Paket',
  anfragen: 'Anfragen',
  vertrag: 'Vertrag',
  pruefung: 'Prüfung bei Matchunt',
  angenommen: 'angenommen',
  abgeschlossen: 'abgeschlossen',
};

export const HH_SCHRITT: Record<string, string> = {
  einladung: 'Einladung nicht geöffnet',
  angaben: 'Was du besetzt',
  firma: 'Firma',
  unterschrift: 'Unterschrift',
  fragen: 'Fragen',
  absenden: 'Absenden',
  pruefung: 'wartet auf Freigabe',
  vertrag: 'Vertrag unterschreiben',
  freigeschaltet: 'freigeschaltet',
  ohne_vorgang: 'ohne Onboarding',
};

export const AKTIVIERUNG_KUNDEN: Record<string, string> = {
  vertrag: 'Vertrag gegengezeichnet',
  stelle_live: 'Erste Stelle live',
  angesehen: 'Erste Bewerbung angesehen',
  interview: 'Erstes Interview',
  angebot: 'Erstes Angebot',
  einstellung: 'Erste Einstellung',
};

export const AKTIVIERUNG_HEADHUNTER: Record<string, string> = {
  freigeschaltet: 'Freigeschaltet',
  ich_suche: 'Erstes „Ich suche“',
  einreichung: 'Erste Einreichung',
  interview: 'Erstes Interview',
  einstellung: 'Erste Einstellung',
};

export const WERKZEUGE: [string, string][] = [
  ['live_gestartet', 'Live-Interview gestartet'],
  ['live_beendet', 'Live-Interview beendet'],
  ['lebenslauf_hochgeladen', 'Lebenslauf hochgeladen'],
  ['termine_gebucht', 'Termine über die Terminseite gebucht'],
  ['aufgaben_erledigt', 'Aufgaben erledigt'],
  ['kurse_begonnen', 'Akademie-Kurse begonnen'],
  ['kurse_fertig', 'Akademie-Kurse abgeschlossen'],
];

// ---------------------------------------------------------------------------
// Rechnen
// ---------------------------------------------------------------------------

/** Stunden als „5 Std.“ oder „2,4 Tage“. */
export function dauerText(stunden: number | null | undefined): string {
  if (stunden == null || !Number.isFinite(stunden)) return '–';
  if (stunden < 24) return `${Math.max(1, Math.round(stunden))} Std.`;
  const tage = Math.round((stunden / 24) * 10) / 10;
  return `${tage.toLocaleString('de-DE')} ${tage === 1 ? 'Tag' : 'Tage'}`;
}

const tagZahl = (iso: string) => {
  const [j, m, t] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(j, m - 1, t) / 86_400_000;
};

/** Ganze Tage zwischen zwei Kalendertagen (YYYY-MM-DD oder ISO). */
export function tageZwischen(von: string, bis: string): number {
  return Math.round(tagZahl(bis) - tagZahl(von));
}

/** „heute“, „gestern“, „vor 9 Tagen“, „–“. */
export function zuletztText(tag: string | null | undefined, heute: string): string {
  if (!tag) return '–';
  const d = tageZwischen(tag, heute);
  if (d <= 0) return 'heute';
  if (d === 1) return 'gestern';
  return `vor ${d} Tagen`;
}

/** Heutiger Kalendertag in Deutschland als YYYY-MM-DD. */
export function heuteBerlin(jetzt = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(jetzt);
}

export interface Handlungsbedarf { rang: number; grund: string }

/** Warum eine Firma oben in der Liste steht. Kleinerer Rang = dringender. */
export function handlungsbedarf(k: KundeWerte, heute: string): Handlungsbedarf {
  if (k.ungesehen > 0) return { rang: 0, grund: `${k.ungesehen} ${k.ungesehen === 1 ? 'Bewerbung' : 'Bewerbungen'} ungesehen` };
  if (!k.vertrag_at) return { rang: 1, grund: 'Vertrag fehlt' };
  if (!k.stelle_live_at) return { rang: 2, grund: 'noch keine Stelle live' };
  if (k.offene_stellen > 0 && (!k.zuletzt_tag || tageZwischen(k.zuletzt_tag, heute) > 14)) {
    return { rang: 3, grund: k.zuletzt_tag ? `seit ${tageZwischen(k.zuletzt_tag, heute)} Tagen nicht da` : 'noch nie da' };
  }
  if (k.offene_stellen === 0) return { rang: 4, grund: 'keine offene Stelle' };
  return { rang: 9, grund: 'läuft' };
}

/** Firmen nach Handlungsbedarf, dann älteste ungesehene Bewerbung, dann Name. */
export function sortiereKunden(kunden: KundeWerte[], heute: string) {
  return kunden
    .map((k) => ({ kunde: k, bedarf: handlungsbedarf(k, heute) }))
    .sort((a, b) =>
      a.bedarf.rang - b.bedarf.rang
      || (a.kunde.aeltestes_ungesehen_at ?? '9').localeCompare(b.kunde.aeltestes_ungesehen_at ?? '9')
      || a.kunde.name.localeCompare(b.kunde.name, 'de'));
}

/** Die sechs Punkte der Aktivierung einer Firma. */
export function aktivierungsPunkte(k: Pick<KundeWerte, 'vertrag_at' | 'stelle_live_at' | 'angesehen_at' | 'interview_at' | 'angebot_at' | 'einstellung_at'>) {
  return [
    { key: 'vertrag', name: 'Vertrag', erreicht: k.vertrag_at },
    { key: 'stelle_live', name: 'Stelle live', erreicht: k.stelle_live_at },
    { key: 'angesehen', name: 'Bewerbung angesehen', erreicht: k.angesehen_at },
    { key: 'interview', name: 'Interview', erreicht: k.interview_at },
    { key: 'angebot', name: 'Angebot', erreicht: k.angebot_at },
    { key: 'einstellung', name: 'Einstellung', erreicht: k.einstellung_at },
  ];
}

/** Spalten des Wegs: die häufigsten Quellen, der Rest als „Andere“. */
export function wegSpalten(weg: Weg, max = 4): string[] {
  if (weg.quellen.length <= max) return weg.quellen;
  return [...weg.quellen.slice(0, max - 1), 'andere'];
}

export interface WegZeile { key: string; name: string; gesamt: number; werte: Record<string, number>; weiter: number | null }

/** Zeilen des Wegs mit „Weiter“ in Prozent zum Schritt davor. */
export function wegZeilen(weg: Weg, spalten: string[]): WegZeile[] {
  const namen = weg.rolle === 'headhunter' ? WEG_HEADHUNTER : WEG_KUNDEN;
  const eigene = new Set(spalten.filter((s) => s !== 'andere'));
  return weg.schritte.map((s, i) => {
    const werte: Record<string, number> = {};
    for (const q of spalten) {
      werte[q] = q === 'andere'
        ? Object.entries(s.werte).filter(([k]) => !eigene.has(k)).reduce((summe, [, n]) => summe + n, 0)
        : s.werte[q] ?? 0;
    }
    const davor = i > 0 ? weg.schritte[i - 1].gesamt : null;
    return {
      key: s.key,
      name: namen[s.key] ?? s.key,
      gesamt: s.gesamt,
      werte,
      weiter: davor ? Math.round((s.gesamt / davor) * 100) : null,
    };
  });
}

/** Der Übergang mit dem größten Verlust (nur, wenn davor mindestens drei waren). */
export function groessterVerlust(zeilen: WegZeile[]): { von: WegZeile; nach: WegZeile } | null {
  let best: { von: WegZeile; nach: WegZeile; verlust: number } | null = null;
  for (let i = 1; i < zeilen.length; i++) {
    const von = zeilen[i - 1];
    const nach = zeilen[i];
    if (von.gesamt < 3) continue;
    const verlust = von.gesamt - nach.gesamt;
    if (verlust > 0 && (!best || verlust > best.verlust)) best = { von, nach, verlust };
  }
  return best ? { von: best.von, nach: best.nach } : null;
}

/** Abbrüche als Text: „Aufnahme · Stelle“. */
export function abbruchName(a: Abbruch): string {
  return a.bereich === 'aufnahme'
    ? `Aufnahme · ${AUFNAHME_SCHRITT[a.schritt] ?? a.schritt}`
    : `HH-Onboarding · ${HH_SCHRITT[a.schritt] ?? a.schritt}`;
}

/** Monat „2026-10-01“ als „Oktober“. */
export function monatName(iso: string): string {
  const [j, m] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('de-DE', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(j, m - 1, 1)));
}
