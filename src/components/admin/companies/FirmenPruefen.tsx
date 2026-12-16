import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  ROLE_LABEL, companyAddress, companyLabel,
  type ClientCompany, type CompanyData,
} from '@/hooks/useClientCompanies';
import { compareWithImpressum, type CheckReport, type FieldCheck } from '@/lib/companyCheck';
import { LogoZeile } from './FirmenLogoAdmin';
import { useRueckfrage } from '@/components/admin/Rueckfrage';
import {
  Abschnitt, Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, SeitenKopf, Suche, TestSchalter, Werkzeuge, ZahlKachel, ZahlLeiste,
  tabelleKlasse, tdKlasse, thKlasse, type Ton,
} from '@/components/admin/seite/Seite';

/**
 * Admin › Kunden › Firmen prüfen (neu 13.12.2026): Firmen, die Kunden beantragt oder geändert haben.
 * Matchunt gleicht mit dem Impressum ab und entscheidet (admin_decide_company).
 * Nur nach der Verifizierung darf ein Kunde Stellen für die Firma einreichen.
 *
 * <FirmenPruefen /> ist die ganze Seite (/admin/firmen-pruefen), <FirmenPruefen kompakt /> der
 * kurze Block im Control Center: Zahl, die drei ältesten Anträge und der Weg zur Seite.
 * Beide öffnen denselben Prüfdialog, auch per Link ?firma=<id> aus der Benachrichtigung.
 */
interface Row extends ClientCompany {
  check_report: CheckReport | null;
  checked_at: string | null;
  requested_by: string | null;
  requester: string | null;
  requesterEmail: string | null;
  /** Konto des Antragstellers, führt zur Kundenakte (12.12.2026) */
  requesterId: string;
  /** Inhaber der Firma: bekommt die Mail zur Entscheidung (company-decision-notify schreibt an owner_id) */
  inhaber: string | null;
  mainName: string | null;
  /** Antrag von einem Test-Konto (Regel wie in Admin › Konten) */
  istTest: boolean;
}

// Dieselbe Regel wie in Admin › Konten (AdminClients) und nutzung_ist_testtext / nutzung_person_test in der Datenbank
// (Migration 20261130180000): „Test“ als eigenes Wort in Name, Firma oder E-Mail (Test GmbH, marko+test@…), nicht „Testo AG“.
const TEST_WORT = /(^|[^a-zäöüß])test([^a-zäöüß]|$)/i;
const istTestText = (v: string | null | undefined) => TEST_WORT.test(v ?? '');

export async function loadQueue(): Promise<Row[]> {
  const { data, error } = await supabase
    .from('client_companies')
    .select('*')
    .or('status.eq.pending,pending_change.not.is.null')
    .order('requested_at', { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as unknown as (ClientCompany & { check_report: CheckReport | null; checked_at: string | null; requested_by: string | null })[];
  if (!rows.length) return [];
  const owners = [...new Set(rows.map((r) => r.owner_id))];
  const people = [...new Set(rows.flatMap((r) => [r.requested_by ?? r.owner_id, r.owner_id]))];
  const [{ data: mains }, { data: profiles }] = await Promise.all([
    supabase.from('client_companies').select('owner_id, name, legal_name').eq('role', 'main').in('owner_id', owners),
    supabase.from('profiles').select('user_id, full_name, company_name, email').in('user_id', people),
  ]);
  const mainOf = new Map((mains ?? []).map((m) => [m.owner_id, companyLabel(m)]));
  const profilVon = new Map((profiles ?? []).map((p) => [p.user_id, p]));
  const personTest = (uid: string) => {
    const p = profilVon.get(uid);
    return !!p && (istTestText(p.full_name) || istTestText(p.company_name) || istTestText(p.email));
  };
  return rows.map((r) => {
    const requesterId = r.requested_by ?? r.owner_id;
    const p = profilVon.get(requesterId);
    const o = profilVon.get(r.owner_id);
    return {
      ...r,
      requester: p?.full_name?.trim() || null,
      requesterEmail: p?.email ?? null,
      requesterId,
      inhaber: o?.full_name?.trim() || o?.email || null,
      mainName: r.role === 'main' ? null : mainOf.get(r.owner_id) ?? null,
      // Wie bei den Konten: die Person selbst, der Name der Firma oder der Inhaber der Firma.
      istTest: personTest(requesterId) || personTest(r.owner_id)
        || [r.name, r.legal_name, r.pending_change?.name, r.pending_change?.legal_name].some(istTestText),
    };
  });
}

// ---------------------------------------------------------------------------
// Regeln für die Anzeige
// ---------------------------------------------------------------------------

/** Ab hier wartet ein Antrag zu lange auf uns (rot). */
const UEBERFAELLIG_TAGE = 14;

const TAG = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
const TAG_JAHR = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
const ZEIT = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const tag = (iso: string | null | undefined) => {
  if (!iso) return '–';
  const d = new Date(iso);
  return (d.getFullYear() === new Date().getFullYear() ? TAG : TAG_JAHR).format(d);
};
const zeit = (iso: string | null | undefined) => (iso ? ZEIT.format(new Date(iso)) : '–');
const tageSeit = (iso: string | null | undefined) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)) : 0);
const tage = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tagen'}`;
const wann = (n: number) => (n === 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${tage(n)}`);
/** Rot nur, wenn wir dran sind: Bei offener Rückfrage wartet der Antrag auf den Kunden. */
const istUeberfaellig = (r: Row) => !r.admin_question && tageSeit(r.requested_at) > UEBERFAELLIG_TAGE;

/** Was gelten soll: bei einer Änderung die neuen Daten. */
const nextOf = (r: Row): CompanyData => r.pending_change ?? r;
const kundenakte = (r: Row) => `/admin/kunden/${r.requesterId}`;
const antragsteller = (r: Row) => r.requester ?? r.requesterEmail ?? 'unbekannt';

type FeldKey = keyof CompanyData | 'address';
const FIELDS: { key: FeldKey; label: string; kurz: string }[] = [
  { key: 'legal_name', label: 'Name laut Register', kurz: 'Name' },
  { key: 'registration_number', label: 'Handelsregister', kurz: 'Handelsregister' },
  { key: 'vat_id', label: 'USt-IdNr.', kurz: 'USt-IdNr.' },
  { key: 'address', label: 'Anschrift', kurz: 'Anschrift' },
  { key: 'website', label: 'Website', kurz: 'Website' },
];

const valueOf = (c: CompanyData, key: FeldKey) =>
  key === 'address' ? companyAddress(c) : key === 'legal_name' ? companyLabel(c) : (c[key] ?? '') || '';

/** Geänderte Felder einer beantragten Änderung, kurz benannt („Anschrift, Website“). */
function geaendert(r: Row): string[] {
  const p = r.pending_change;
  if (!p) return [];
  const liste = FIELDS.filter((f) => valueOf(r, f.key) !== valueOf(p, f.key)).map((f) => f.kurz);
  if (p.name !== r.name && !liste.includes('Name')) liste.unshift('Anzeigename');
  if (p.role && p.role !== r.role) liste.push('Rolle');
  return liste;
}

/** „Hauptfirma“, „Tochterfirma von Muster GmbH“ oder „Änderung · Anschrift, Website“. */
function artText(r: Row): string {
  if (r.pending_change) {
    const g = geaendert(r);
    return g.length ? `Änderung · ${g.join(', ')}` : 'Änderung · nur Beleg oder Verbindung';
  }
  if (r.role === 'main') return ROLE_LABEL.main;
  return r.mainName ? `${ROLE_LABEL[r.role]} von ${r.mainName}` : ROLE_LABEL[r.role];
}

function stand(r: Row): { text: string; ton: Ton } {
  if (r.admin_question) return { text: 'Rückfrage offen', ton: 'still' };
  if (r.pending_change) return { text: 'Änderung', ton: 'neutral' };
  return { text: 'neu', ton: 'dran' };
}

/** Prüfergebnis in einer Zeile, aus dem gespeicherten Abgleich (check_report). */
function pruefKurz(r: CheckReport | null): { text: string; offen: boolean } {
  if (!r) return { text: 'noch nicht geprüft', offen: true };
  if (r.checked_via === 'none') {
    const n = r.note ?? '';
    return { text: /keine website/i.test(n) ? '✗ keine Website angegeben' : /nicht gelesen/i.test(n) ? '✗ Website nicht lesbar' : '✗ Impressum fehlt', offen: false };
  }
  const f = r.fields;
  const inhalt = [['legal_name', 'Name'], ['vat_id', 'USt-IdNr.'], ['address', 'Anschrift']] as const;
  const abweichend = inhalt.filter(([k]) => f[k]?.status === 'diff').map(([, l]) => l);
  const teile = [
    abweichend.length ? `? weicht ab: ${abweichend.join(', ')}` : inhalt.some(([k]) => f[k]?.status === 'ok') ? '✓ Impressum passt' : '– keine Treffer im Impressum',
  ];
  const hr = f.registration_number?.status;
  teile.push(hr === 'ok' ? '✓ Handelsregister' : hr === 'diff' ? '? Handelsregister' : hr === 'empty' ? '– ohne Handelsregister' : '– Handelsregister nicht im Impressum');
  teile.push(f.website?.status === 'ok' ? '✓ Domain passt' : '? Impressum nicht eindeutig');
  return { text: teile.join(' · '), offen: false };
}

// ---------------------------------------------------------------------------
// Auswahl und Link ?firma=
// ---------------------------------------------------------------------------

function useFirmaAuswahl(rows: Row[], fertig: boolean) {
  const [params, setParams] = useSearchParams();
  const firmaParam = params.get('firma');
  const [openId, setOpenId] = useState<string | null>(firmaParam);

  // Benachrichtigung „Firma zur Prüfung“ öffnet direkt den Vorgang (?firma=).
  useEffect(() => {
    if (firmaParam) setOpenId(firmaParam);
  }, [firmaParam]);

  // Link auf eine Firma, die schon entschieden ist: kurz sagen, statt still nichts zu öffnen.
  useEffect(() => {
    if (!fertig || !firmaParam || rows.some((r) => r.id === firmaParam)) return;
    toast.message('Diese Firma wartet nicht mehr auf Prüfung.');
    setOpenId(null);
    const n = new URLSearchParams(params);
    n.delete('firma');
    setParams(n, { replace: true });
  }, [fertig, firmaParam, rows, params, setParams]);

  const close = () => {
    setOpenId(null);
    if (params.get('firma')) {
      const n = new URLSearchParams(params);
      n.delete('firma');
      setParams(n, { replace: true });
    }
  };
  return { open: rows.find((r) => r.id === openId) ?? null, oeffne: setOpenId, close };
}

const useQueue = () => useQuery({ queryKey: ['admin-company-queue'], queryFn: loadQueue, retry: false, staleTime: 30_000 });

export function FirmenPruefen({ kompakt = false }: { kompakt?: boolean }) {
  return kompakt ? <FirmenPruefenKurz /> : <FirmenPruefenSeite />;
}

// ---------------------------------------------------------------------------
// Ganze Seite
// ---------------------------------------------------------------------------

type Filter = 'alle' | 'haupt' | 'tochter' | 'aenderung' | 'rueckfrage' | 'test';
const FILTER_TITEL: Record<Filter, string> = {
  alle: 'Offene Anträge', haupt: 'Neue Hauptfirmen', tochter: 'Tochterfirmen', aenderung: 'Änderungen', rueckfrage: 'Rückfrage offen', test: 'Anträge von Test-Konten',
};
const RUECKFRAGE_KOPF = 'Rückfrage gestellt · wartet auf Antwort des Kunden';

function FirmenPruefenSeite() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const q = useQueue();
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const auswahl = useFirmaAuswahl(rows, q.isSuccess && !q.isFetching);
  const mitTests = params.get('test') === '1';
  const [filter, setFilter] = useState<Filter>('alle');
  const [suche, setSuche] = useState('');
  const [sammelt, setSammelt] = useState(false);
  const frage = useRueckfrage();

  const setzeTests = (zeigen: boolean) => {
    const n = new URLSearchParams(params);
    if (zeigen) n.set('test', '1'); else n.delete('test');
    setParams(n, { replace: true });
  };

  const tests = rows.filter((r) => r.istTest);
  const basis = mitTests ? rows : rows.filter((r) => !r.istTest);
  const istHaupt = (r: Row) => r.role === 'main' && !r.pending_change;
  const istTochter = (r: Row) => r.role !== 'main' && !r.pending_change;
  const zahl = {
    alle: basis.length,
    haupt: basis.filter(istHaupt).length,
    tochter: basis.filter(istTochter).length,
    aenderung: basis.filter((r) => !!r.pending_change).length,
    rueckfrage: basis.filter((r) => !!r.admin_question).length,
  };
  const s = suche.trim().toLowerCase();
  const liste = (filter === 'test' ? tests : basis)
    .filter((r) => filter === 'alle' || filter === 'test'
      || (filter === 'haupt' && istHaupt(r))
      || (filter === 'tochter' && istTochter(r))
      || (filter === 'aenderung' && !!r.pending_change)
      || (filter === 'rueckfrage' && !!r.admin_question))
    .filter((r) => !s || [companyLabel(nextOf(r)), r.name, r.mainName, r.requester, r.requesterEmail].some((v) => !!v?.toLowerCase().includes(s)));
  // Ältester zuerst (so lädt loadQueue); wo wir auf den Kunden warten, steht unten.
  const offen = liste.filter((r) => !r.admin_question);
  const rueck = liste.filter((r) => !!r.admin_question);

  const satz = [
    !q.data ? null : rows.length === 0 ? 'Kein Antrag offen.'
      : `${rows.length} ${rows.length === 1 ? 'Antrag offen, seit' : 'Anträge offen, ältester seit'} ${tag(rows[0].requested_at).replace(/\.$/, '')}.`,
    tests.length ? `${tests.length} davon von Test-Konten${mitTests ? '' : ' (ausgeblendet)'}.` : null,
    'Erst nach der Prüfung darf ein Kunde Stellen für die Firma einreichen.',
  ].filter(Boolean).join(' ');

  const waehle = (f: Filter) => {
    if (f === 'test' && !mitTests) setzeTests(true);
    setFilter((alt) => (alt === f && f !== 'alle' ? 'alle' : f));
  };

  // Testanträge gesammelt ablehnen: Vermerk „Testantrag“, ohne Mail (company-decision-notify wird nicht gerufen).
  const ablehnen = async (ziel: Row[]) => {
    setSammelt(true);
    let ok = 0;
    let fehler = 0;
    for (const r of ziel) {
      const { error } = await supabase.rpc('admin_decide_company', { p_id: r.id, p_decision: 'reject', p_note: 'Testantrag' });
      if (error) fehler++; else ok++;
    }
    setSammelt(false);
    if (ok) toast.success(`${ok} ${ok === 1 ? 'Testantrag' : 'Testanträge'} abgelehnt`);
    if (fehler) toast.error(`${fehler} ${fehler === 1 ? 'Antrag konnte' : 'Anträge konnten'} nicht abgelehnt werden.`);
    await qc.invalidateQueries({ queryKey: ['admin-company-queue'] });
  };
  const sammelAblehnen = () => {
    const ziel = tests;
    const n = ziel.length;
    const namen = ziel.slice(0, 6).map((r) => companyLabel(nextOf(r))).join(', ') + (n > 6 ? ` und ${n - 6} weitere` : '');
    frage.stelle({
      titel: `${n} ${n === 1 ? 'Testantrag' : 'Testanträge'} ablehnen?`,
      text: (
        <>
          <span className="block">
            {n === 1 ? 'Der Antrag von einem Test-Konto wird' : `Alle ${n} Anträge von Test-Konten werden`} mit dem Vermerk „Testantrag“ abgelehnt
            und {n === 1 ? 'verschwindet' : 'verschwinden'} aus der Liste. Es geht keine Mail raus; im Testkonto erscheint nur die übliche Benachrichtigung.
          </span>
          <span className="mt-2 block break-words">{namen}</span>
        </>
      ),
      knopf: 'Ablehnen',
      los: () => void ablehnen(ziel),
    });
  };

  return (
    <>
      <SeitenKopf titel="Firmen prüfen" satz={satz} />

      <ZahlLeiste>
        <ZahlKachel wert={q.data ? zahl.alle : '–'} text="Offen" aktiv={filter === 'alle'} onClick={() => waehle('alle')} />
        <ZahlKachel wert={q.data ? zahl.haupt : '–'} text="Neue Hauptfirma" aktiv={filter === 'haupt'} onClick={() => waehle('haupt')} />
        <ZahlKachel wert={q.data ? zahl.tochter : '–'} text="Tochterfirma" aktiv={filter === 'tochter'} onClick={() => waehle('tochter')} />
        <ZahlKachel wert={q.data ? zahl.aenderung : '–'} text="Änderung" aktiv={filter === 'aenderung'} onClick={() => waehle('aenderung')} />
        <ZahlKachel wert={q.data ? zahl.rueckfrage : '–'} text="Rückfrage offen" aktiv={filter === 'rueckfrage'} onClick={() => waehle('rueckfrage')} />
        <ZahlKachel wert={q.data ? tests.length : '–'} text="von Test-Konten" aktiv={filter === 'test'} onClick={() => waehle('test')} />
      </ZahlLeiste>

      <Abschnitt titel={FILTER_TITEL[filter]} zahl={q.data ? liste.length : undefined}>
        <div className="space-y-3">
          <Werkzeuge>
            <Suche wert={suche} setze={setSuche} platzhalter="Firma oder Antragsteller suchen" />
            <TestSchalter id="firmen-tests" ausblenden={!mitTests} setze={(an) => { setzeTests(!an); if (an && filter === 'test') setFilter('alle'); }} />
            {tests.length > 0 && (
              <Button size="sm" variant="outline" className="min-h-11 md:min-h-9" disabled={sammelt} onClick={sammelAblehnen}>
                {sammelt && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {tests.length} {tests.length === 1 ? 'Testantrag' : 'Testanträge'} gesammelt ablehnen
              </Button>
            )}
          </Werkzeuge>

          {q.isError ? (
            <FehlerZeile text="Die Prüfliste konnte nicht geladen werden." nochmal={() => void q.refetch()} />
          ) : q.isLoading ? (
            <LadeZeilen n={5} />
          ) : rows.length === 0 ? (
            <LeerZeile>Keine Firma wartet auf Prüfung. Neue Anträge erscheinen hier, sobald ein Kunde eine Firma anlegt oder ihre Daten ändert.</LeerZeile>
          ) : liste.length === 0 ? (
            <LeerZeile>
              {!mitTests && basis.length === 0 && filter !== 'test'
                ? 'Offen sind nur Anträge von Test-Konten. Schalte „Test-Konten ausblenden“ aus, um sie zu sehen.'
                : 'Kein Antrag passt zu Suche und Filter.'}
            </LeerZeile>
          ) : (
            <>
              {/* Ab md als Tabelle, am Handy je Antrag eine Karte */}
              <div className={tabelleKlasse}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className={thKlasse}>Firma</th>
                      <th className={thKlasse}>Antragsteller</th>
                      <th className={thKlasse}>Beantragt</th>
                      <th className={thKlasse}>Prüfergebnis</th>
                      <th className={thKlasse}>Stand</th>
                      <th className={thKlasse}><span className="sr-only">Aktion</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {offen.map((r) => <AntragZeile key={r.id} r={r} oeffne={auswahl.oeffne} />)}
                    {rueck.length > 0 && filter !== 'rueckfrage' && (
                      <tr className="border-b bg-muted/40">
                        <td colSpan={6} className="px-3 py-1.5 text-xs text-muted-foreground">{RUECKFRAGE_KOPF}</td>
                      </tr>
                    )}
                    {rueck.map((r) => <AntragZeile key={r.id} r={r} oeffne={auswahl.oeffne} />)}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2 md:hidden">
                {offen.map((r) => <AntragKarte key={r.id} r={r} oeffne={auswahl.oeffne} />)}
                {rueck.length > 0 && filter !== 'rueckfrage' && <p className="pt-2 text-xs text-muted-foreground">{RUECKFRAGE_KOPF}</p>}
                {rueck.map((r) => <AntragKarte key={r.id} r={r} oeffne={auswahl.oeffne} />)}
              </div>
            </>
          )}
          <Fussnote>
            Ältester Antrag zuerst; Anträge mit offener Rückfrage stehen unten, bis der Kunde antwortet. Rot heißt: wartet seit mehr als {UEBERFAELLIG_TAGE} Tagen auf uns.
            Das Prüfergebnis kommt aus dem automatischen Abgleich mit dem Impressum der angegebenen Website, entscheiden tust du. „Tochterfirma“ zählt auch Schwester- und Muttergesellschaften.
            Als Testantrag gilt, wenn Antragsteller oder Inhaber „Test“ als eigenes Wort in Name, Firma oder E-Mail haben oder die Firma selbst so heißt.
          </Fussnote>
        </div>
      </Abschnitt>

      {auswahl.open && <PruefDialog row={auswahl.open} onClose={auswahl.close} />}
      {frage.dialog}
    </>
  );
}

function Beantragt({ r }: { r: Row }) {
  const n = tageSeit(r.requested_at);
  return (
    <>
      <span className="block tabular-nums">{tag(r.requested_at)}</span>
      {istUeberfaellig(r) ? <Etikett ton="rot">seit {tage(n)}</Etikett> : <span className="text-xs text-muted-foreground">{wann(n)}</span>}
    </>
  );
}

function FirmaName({ r }: { r: Row }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate font-medium">{companyLabel(nextOf(r))}</span>
      {r.istTest && <Etikett ton="still">Test</Etikett>}
    </span>
  );
}

function AntragZeile({ r, oeffne }: { r: Row; oeffne: (id: string) => void }) {
  const st = stand(r);
  const pr = pruefKurz(r.check_report);
  return (
    <tr className="cursor-pointer border-b last:border-0 hover:bg-muted/40" onClick={() => oeffne(r.id)}>
      <td className={cn(tdKlasse, 'max-w-[18rem]')}>
        <FirmaName r={r} />
        <span className="block truncate text-xs text-muted-foreground">{artText(r)}</span>
      </td>
      <td className={cn(tdKlasse, 'max-w-[12rem]')}>
        <Link to={kundenakte(r)} onClick={(e) => e.stopPropagation()}
          className="block truncate underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {antragsteller(r)}
        </Link>
      </td>
      <td className={cn(tdKlasse, 'whitespace-nowrap')}><Beantragt r={r} /></td>
      <td className={cn(tdKlasse, 'max-w-[20rem]')}><span className={cn('line-clamp-2', pr.offen && 'text-muted-foreground')}>{pr.text}</span></td>
      <td className={tdKlasse}><Etikett ton={st.ton}>{st.text}</Etikett></td>
      <td className={cn(tdKlasse, 'text-right')}>
        <Button size="sm" variant={r.admin_question ? 'ghost' : 'outline'} onClick={(e) => { e.stopPropagation(); oeffne(r.id); }}>
          {r.admin_question ? 'Ansehen' : 'Prüfen'}
        </Button>
      </td>
    </tr>
  );
}

function AntragKarte({ r, oeffne }: { r: Row; oeffne: (id: string) => void }) {
  const st = stand(r);
  const pr = pruefKurz(r.check_report);
  const n = tageSeit(r.requested_at);
  return (
    <div className="space-y-2 rounded-xl border bg-card p-3 text-sm">
      <button type="button" onClick={() => oeffne(r.id)} className="block min-h-11 w-full min-w-0 text-left">
        <FirmaName r={r} />
        <span className="block break-words text-xs text-muted-foreground">{artText(r)}</span>
      </button>
      <div className="flex flex-wrap items-center gap-1.5">
        <Etikett ton={st.ton}>{st.text}</Etikett>
        <span className="text-xs text-muted-foreground">beantragt {tag(r.requested_at)}</span>
        {istUeberfaellig(r) ? <Etikett ton="rot">seit {tage(n)}</Etikett> : <span className="text-xs text-muted-foreground">· {wann(n)}</span>}
      </div>
      <p className={cn('text-xs', pr.offen && 'text-muted-foreground')}>{pr.text}</p>
      <div className="flex items-center justify-between gap-2">
        <Link to={kundenakte(r)} className="inline-flex min-h-11 min-w-0 items-center truncate text-muted-foreground underline-offset-4 hover:underline">
          <span className="truncate">von {antragsteller(r)}</span>
        </Link>
        <Button size="sm" variant={r.admin_question ? 'ghost' : 'outline'} className="min-h-11 shrink-0" onClick={() => oeffne(r.id)}>
          {r.admin_question ? 'Ansehen' : 'Prüfen'}
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kurzfassung im Control Center
// ---------------------------------------------------------------------------

function FirmenPruefenKurz() {
  const q = useQueue();
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const auswahl = useFirmaAuswahl(rows, q.isSuccess && !q.isFetching);
  if (q.isError || !rows.length) return null;

  const offen = rows.filter((r) => !r.admin_question);
  const rueck = rows.length - offen.length;
  const testOffen = offen.filter((r) => r.istTest).length;
  // Die drei ältesten, echte Anträge vor Testanträgen.
  const erste = [...offen.filter((r) => !r.istTest), ...offen.filter((r) => r.istTest)].slice(0, 3);

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          Firmen prüfen
          <span className="ml-1.5 font-normal tabular-nums text-muted-foreground">
            {offen.length} offen{testOffen ? `, davon ${testOffen} von Test-Konten` : ''}
          </span>
        </h2>
        <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-9"><Link to="/admin/firmen-pruefen">Alle prüfen</Link></Button>
      </div>
      {erste.length > 0 ? (
        <div className="divide-y rounded-lg border">
          {erste.map((r) => {
            const n = tageSeit(r.requested_at);
            return (
              <button key={r.id} type="button" onClick={() => auswahl.oeffne(r.id)}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="min-w-0">
                  <FirmaName r={r} />
                  <span className="block truncate text-xs text-muted-foreground">{artText(r)} · {antragsteller(r)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {istUeberfaellig(r) ? <Etikett ton="rot">seit {tage(n)}</Etikett> : <span className="text-xs text-muted-foreground">{wann(n)}</span>}
                  <span className="hidden text-muted-foreground sm:inline">Prüfen</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Keine Firma wartet auf dich.</p>
      )}
      {rueck > 0 && <p className="text-xs text-muted-foreground">{rueck} mit Rückfrage gestellt, {rueck === 1 ? 'wartet' : 'warten'} auf Antwort des Kunden.</p>}
      {auswahl.open && <PruefDialog row={auswahl.open} onClose={auswahl.close} />}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Prüfdialog
// ---------------------------------------------------------------------------

function Abgleich({ check, checking }: { check: FieldCheck | undefined; checking: boolean }) {
  if (checking) return <span className="text-xs text-muted-foreground">wird geprüft …</span>;
  if (!check) return <span className="text-xs text-muted-foreground">–</span>;
  return (
    <span className={cn('break-words text-xs', check.status === 'diff' ? 'font-medium text-foreground' : check.status === 'ok' ? 'text-foreground' : 'text-muted-foreground')}>
      {check.text}
    </span>
  );
}

/** Kopf einer Feldtabelle; am Handy ausgeblendet, dort steht jede Angabe untereinander. */
function TabellenKopf({ spalten, raster }: { spalten: string[]; raster: string }) {
  return (
    <div className={cn('hidden gap-x-3 border-b px-3 py-2 text-xs font-medium text-muted-foreground sm:grid', raster)}>
      {spalten.map((s) => <span key={s}>{s}</span>)}
    </div>
  );
}

function PruefDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const qc = useQueryClient();
  // Geprüft wird, was gelten soll: bei einer Änderung die neuen Daten.
  const next = nextOf(row);
  const [report, setReport] = useState<CheckReport | null>(row.check_report);
  const [checkedAt, setCheckedAt] = useState<string | null>(row.checked_at);
  const [checking, setChecking] = useState(false);
  const [mode, setMode] = useState<'question' | 'reject' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const frage = useRueckfrage();
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofFehler, setProofFehler] = useState(false);
  const proofPath = row.pending_change ? (row.pending_change as { proof_path?: string | null }).proof_path ?? row.proof_path : row.proof_path;
  const st = stand(row);

  const runCheck = async () => {
    if (!next.website) {
      setReport({ checked_via: 'none', url: null, fields: {}, note: 'Keine Website angegeben – Abgleich nicht möglich.' });
      return;
    }
    setChecking(true);
    const { data, error } = await supabase.functions.invoke('enrich-company-from-domain', { body: { domain: next.website } });
    setChecking(false);
    const res = data as { data?: Record<string, string | undefined>; impressum?: { found?: boolean; url?: string | null } } | null;
    const r: CheckReport = error || !res
      ? { checked_via: 'none', url: null, fields: {}, note: 'Website konnte nicht gelesen werden.' }
      : compareWithImpressum(next, res.data ?? {}, res.impressum?.found ? res.impressum?.url ?? null : null);
    const jetzt = new Date().toISOString();
    setReport(r);
    setCheckedAt(jetzt);
    await supabase.from('client_companies').update({ check_report: r as unknown as Json, checked_at: jetzt }).eq('id', row.id);
    // Damit die Liste das neue Prüfergebnis zeigt.
    void qc.invalidateQueries({ queryKey: ['admin-company-queue'] });
  };

  // Beim ersten Öffnen einmal automatisch abgleichen und den Beleg-Link holen.
  useEffect(() => {
    if (!row.check_report) void runCheck();
    if (proofPath) {
      void supabase.storage.from('company-proofs').createSignedUrl(proofPath, 600).then(({ data }) => {
        setProofUrl(data?.signedUrl ?? null);
        setProofFehler(!data?.signedUrl);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.id]);

  const decide = async (decision: 'verify' | 'reject' | 'question') => {
    setBusy(true);
    const { error } = await supabase.rpc('admin_decide_company', { p_id: row.id, p_decision: decision, p_note: decision === 'verify' ? undefined : note });
    if (!error) {
      // Mail an den Kunden; scheitert sie, bleibt die Benachrichtigung im Konto.
      void supabase.functions.invoke('company-decision-notify', { body: { companyId: row.id, decision } }).catch(() => undefined);
    }
    setBusy(false);
    if (error) {
      toast.error(error.message || 'Das hat nicht geklappt.');
      return;
    }
    toast.success(decision === 'verify' ? (row.pending_change ? 'Änderung übernommen' : 'Firma verifiziert') : decision === 'reject' ? 'Abgelehnt' : 'Rückfrage gesendet');
    onClose();
    await qc.invalidateQueries({ queryKey: ['admin-company-queue'] });
  };

  const kopf = row.pending_change
    ? 'Änderung einer verifizierten Firma'
    : row.role === 'main' ? ROLE_LABEL.main : row.mainName ? `${ROLE_LABEL[row.role]} von ${row.mainName}` : ROLE_LABEL[row.role];
  const pr = pruefKurz(report);
  const quelle = report?.url ? report.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : null;
  const knopf = 'min-h-11 md:min-h-10';

  // 1 · Angaben des Kunden: ohne Änderung Feld | Angabe | Abgleich, bei einer Änderung Feld | Bisher | Neu | Abgleich.
  const pc = row.pending_change;
  const rasterEinfach = 'sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,13rem)]';
  const rasterAenderung = 'sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,11rem)]';
  const zusatz: { label: string; bisher: string; neu: string }[] = pc
    ? [
        ...(pc.name !== row.name ? [{ label: 'Anzeigename', bisher: row.name, neu: pc.name }] : []),
        ...(pc.role && pc.role !== row.role ? [{ label: 'Rolle', bisher: ROLE_LABEL[row.role], neu: ROLE_LABEL[pc.role] }] : []),
      ]
    : [];
  const angaben: ReactNode = pc ? (
    <div className="rounded-xl border">
      <TabellenKopf spalten={['Feld', 'Bisher', 'Neu', 'Impressum-Abgleich']} raster={rasterAenderung} />
      <div className="divide-y">
        {zusatz.map((z) => (
          <div key={z.label} className={cn('grid gap-x-3 gap-y-0.5 px-3 py-2 text-sm', rasterAenderung)}>
            <span className="text-xs font-semibold sm:text-sm">{z.label}</span>
            <span className="break-words text-muted-foreground"><span className="sm:hidden">Bisher: </span><span className="line-through">{z.bisher || '–'}</span></span>
            <span className="break-words font-semibold"><span className="font-normal text-muted-foreground sm:hidden">Neu: </span>{z.neu || '–'}</span>
            <span className="hidden sm:block" />
          </div>
        ))}
        {FIELDS.map((f) => {
          const a = valueOf(row, f.key);
          const b = valueOf(pc, f.key);
          const anders = a !== b;
          return (
            <div key={f.key} className={cn('grid gap-x-3 gap-y-0.5 px-3 py-2 text-sm', rasterAenderung)}>
              <span className={cn('text-xs sm:text-sm', anders ? 'font-semibold' : 'text-muted-foreground')}>{f.label}</span>
              <span className={cn('break-words [overflow-wrap:anywhere]', anders ? 'text-muted-foreground' : 'max-sm:hidden')}>
                {anders && <span className="sm:hidden">Bisher: </span>}<span className={cn(anders && 'line-through')}>{a || '–'}</span>
              </span>
              <span className={cn('break-words [overflow-wrap:anywhere]', anders && 'font-semibold')}>
                {anders && <span className="font-normal text-muted-foreground sm:hidden">Neu: </span>}{b || '–'}
              </span>
              <Abgleich check={report?.fields[f.key]} checking={checking} />
            </div>
          );
        })}
      </div>
      {geaendert(row).length === 0 && <p className="border-t px-3 py-2 text-xs text-muted-foreground">Keine Änderung an den Daten (nur Beleg oder Verbindung).</p>}
    </div>
  ) : (
    <div className="rounded-xl border">
      <TabellenKopf spalten={['Feld', 'Angabe', 'Impressum-Abgleich']} raster={rasterEinfach} />
      <div className="divide-y">
        {FIELDS.map((f) => (
          <div key={f.key} className={cn('grid gap-x-3 gap-y-0.5 px-3 py-2 text-sm', rasterEinfach)}>
            <span className="text-xs text-muted-foreground sm:text-sm">{f.label}</span>
            <span className="break-words [overflow-wrap:anywhere]">{valueOf(next, f.key) || '–'}</span>
            <Abgleich check={report?.fields[f.key]} checking={checking} />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[90vh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
            <span className="min-w-0 break-words">{companyLabel(next)}</span>
            <Etikett ton={st.ton}>{st.text}</Etikett>
            {row.istTest && <Etikett ton="still">Test-Konto</Etikett>}
          </DialogTitle>
          <DialogDescription className="break-words">
            {kopf} · beantragt {tag(row.requested_at)}{row.requester ? ` von ${row.requester}` : row.requesterEmail ? ` von ${row.requesterEmail}` : ''}
            {' · '}<Link to={kundenakte(row)} className="underline underline-offset-4">Kundenakte</Link>
          </DialogDescription>
        </DialogHeader>

        {row.admin_question && (
          <div className="rounded-xl border bg-muted/40 p-3 text-sm">
            <p className="font-medium">Rückfrage gestellt, der Kunde hat noch nicht geantwortet</p>
            <p className="break-words text-muted-foreground">{row.admin_question}</p>
          </div>
        )}

        <Abschnitt titel="1 · Angaben des Kunden">{angaben}</Abschnitt>

        <Abschnitt titel="2 · Abgleich mit dem Impressum"
          rechts={(
            <Button variant="outline" size="sm" className="min-h-11 gap-1.5 md:min-h-9" disabled={checking} onClick={() => void runCheck()}>
              {checking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
              {report ? 'Erneut prüfen' : 'Jetzt prüfen'}
            </Button>
          )}>
          <div className="space-y-1 rounded-xl border p-3 text-sm">
            <p className="break-words">
              {checking ? 'Wird gerade geprüft …' : checkedAt ? `Geprüft am ${zeit(checkedAt)}` : report ? 'Geprüft' : 'Noch nicht geprüft'}
              {!checking && report?.checked_via === 'impressum' && (
                <>
                  {' · Quelle: '}
                  {report.url && quelle
                    ? <a href={report.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 [overflow-wrap:anywhere]">{quelle}</a>
                    : <span className="text-muted-foreground">{next.website ?? 'Website'}, Impressum nicht eindeutig</span>}
                </>
              )}
            </p>
            {!checking && <p className={cn(pr.offen && 'text-muted-foreground')}>{pr.text}</p>}
            {report?.note && <p className="text-xs text-muted-foreground">{report.note}</p>}
            {report?.checked_via === 'impressum' && (
              <p className="text-xs text-muted-foreground">USt-IdNr. nur auf Format und Impressum geprüft, nicht beim Bundeszentralamt.</p>
            )}
          </div>
        </Abschnitt>

        <Abschnitt titel="3 · Beleg und Logo">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Beleg</span>
              {proofPath ? (
                proofUrl
                  ? (
                    <a href={proofUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-0 items-center gap-1 underline underline-offset-2 md:min-h-0">
                      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span className="[overflow-wrap:anywhere]">{proofPath.split('/').pop()?.replace(/^\d+-/, '')}</span>
                    </a>
                  )
                  : <span className="text-muted-foreground">{proofFehler ? 'konnte nicht geladen werden' : 'wird geladen …'}</span>
              ) : <span className="text-muted-foreground">keiner hochgeladen (optional)</span>}
            </div>
            <LogoZeile row={row} />
          </div>
        </Abschnitt>

        {mode ? (
          <div className="space-y-2 border-t pt-4">
            <p className="text-sm font-medium">{mode === 'question' ? 'Rückfrage an den Kunden' : row.pending_change ? 'Änderung ablehnen' : 'Firma ablehnen'}</p>
            <Textarea
              autoFocus
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="text-base md:text-sm"
              aria-label={mode === 'question' ? 'Rückfrage an den Kunden' : 'Grund für die Ablehnung'}
              placeholder={mode === 'question' ? 'Was soll der Kunde ergänzen? Zum Beispiel: „Bitte Handelsregisterauszug hochladen.“' : 'Grund für den Kunden, z. B. „Firma laut Register nicht mit Ihrem Konto verbunden.“'}
            />
            <Fussnote>{row.inhaber ?? 'Der Kunde'} bekommt den Text als Benachrichtigung und per Mail.</Fussnote>
            <DialogFooter className="gap-2 sm:space-x-0">
              <Button variant="ghost" className={knopf} onClick={() => { setMode(null); setNote(''); }} disabled={busy}>Zurück</Button>
              <Button className={knopf} disabled={busy || !note.trim()} onClick={() => void decide(mode)}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {mode === 'question' ? 'Rückfrage senden' : row.pending_change ? 'Änderung ablehnen' : 'Ablehnen'}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-2 border-t pt-4">
            <Fussnote>Der Kunde bekommt bei jeder Entscheidung eine Benachrichtigung und eine Mail.</Fussnote>
            <DialogFooter className="gap-2 sm:space-x-0">
              <Button variant="outline" className={knopf} onClick={() => setMode('question')} disabled={busy}>Rückfrage an Kunden</Button>
              <Button variant="outline" className={knopf} onClick={() => setMode('reject')} disabled={busy}>Ablehnen …</Button>
              <Button className={knopf} disabled={busy} onClick={() => frage.stelle({
                titel: row.pending_change ? 'Änderung übernehmen?' : 'Firma verifizieren?',
                text: `${companyLabel(next)} ${row.pending_change ? 'bekommt die neuen Angaben' : 'wird freigegeben und darf danach Stellen einreichen'}. ${row.inhaber ?? row.requester ?? 'Der Kunde'} bekommt dazu eine Benachrichtigung und eine Mail.`,
                knopf: row.pending_change ? 'Übernehmen' : 'Verifizieren', los: () => void decide('verify'),
              })}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {row.pending_change ? 'Änderung übernehmen' : 'Verifizieren'}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
      {frage.dialog}
    </Dialog>
  );
}
