import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { de } from 'date-fns/locale';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import {
  Abschnitt, Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, SeitenKopf, Suche, Werkzeuge, ZahlKachel, ZahlLeiste,
  tabelleKlasse, tdKlasse, thKlasse, type Ton,
} from '@/components/admin/seite/Seite';
import { nextStepFor } from '@/components/admin/IntakeStateBadges';
import { useIntakeCounts, type AdminIntakeRow } from '@/hooks/useAdminIntakes';
import { useHerkunftFuer, useLinksKurz } from '@/hooks/useHerkunft';
import { herkunftText, type HerkunftDaten, type LinkKurz } from '@/lib/herkunft';
import { AbbrecherListe } from '@/components/admin/abbrecher/AbbrecherListe';
import { ladeAbbrecher } from '@/lib/abbrecher';

/**
 * Jobaufnahmen aus den Aufnahme-Links (neu gebaut 12.12.2026, Marko: Fassung „Neu“).
 *
 * Eine Zahlenleiste, deren Kacheln zugleich die Filter sind:
 *   Zur Prüfung           — eingereichte Beauftragungsanfragen, auch mit offener Konditionsklärung.
 *   Abbrecher             — gestartet, nicht abgeschickt (eigene Liste, Vertriebsarbeit statt Prüfarbeit).
 *   Konditionen offen     — der Kunde hat bei den Konditionen um ein Gespräch gebeten
 *                           (intake_drafts.commercial_state = 'discussion_requested', wie in useIntakeCounts).
 *   Vertrag gegenzeichnen — Rahmenvertrag (client_framework_agreements.status = 'customer_signed', über
 *                           origin_draft_id) oder Einzelauftrag (commercial_mandates: vom Kunden unterschrieben,
 *                           nicht gegengezeichnet, über draft_id) wartet auf Matchunt.
 *   Neu in 7 Tagen, Alle  — wie bisher.
 * Der gewählte Filter steht in der Adresse (?filter=…), damit „Zurück“ aus einer Aufnahme dorthin führt.
 */

const FILTER = ['pruefung', 'abbrecher', 'konditionen', 'vertrag', 'neu', 'alle'] as const;
type Filter = (typeof FILTER)[number];
const TITEL: Record<Filter, string> = {
  pruefung: 'Zur Prüfung', abbrecher: 'Abbrecher', konditionen: 'Konditionen offen', vertrag: 'Vertrag gegenzeichnen',
  neu: 'Neu in den letzten 7 Tagen', alle: 'Alle Jobaufnahmen',
};
const LEER: Record<Filter, string> = {
  pruefung: 'Keine offenen Beauftragungsanfragen.',
  abbrecher: '',
  konditionen: 'Kein Kunde wartet auf ein Gespräch über die Konditionen.',
  vertrag: 'Kein Vertrag wartet auf deine Gegenzeichnung.',
  neu: 'In den letzten 7 Tagen kam keine Aufnahme dazu.',
  alle: 'Noch keine Aufnahmen über Links.',
};

// Dieselben Spalten wie die Liste in useAdminIntakes (dort nicht exportiert).
const SPALTEN =
  'id, link_id, title, company_name, company_domain, contact_name, contact_email, contact_role,' +
  ' is_freemail, completeness, contract_type, capture_state, identity_state, commercial_state,' +
  ' review_state, created_at, last_activity_at, submitted_at, job_id, owner_user_id,' +
  ' matched_organization_id, matched_outreach_company_id, match_confidence, rejection_reason,' +
  ' admin_note, purge_after';

const sauber = (s: string) => s.trim().replace(/[,()%*\\]/g, ' ').trim();
const passt = (r: AdminIntakeRow, s: string) =>
  !s || [r.company_name, r.contact_email, r.title, r.contact_name].some((x) => x?.toLowerCase().includes(s.toLowerCase()));

async function ladeListe(filter: Exclude<Filter, 'abbrecher' | 'vertrag'>, suche: string): Promise<AdminIntakeRow[]> {
  let q = supabase.from('intake_drafts').select(SPALTEN);
  if (filter === 'pruefung') q = q.eq('review_state', 'pending_admin').order('submitted_at', { ascending: true });
  else if (filter === 'konditionen') q = q.eq('commercial_state', 'discussion_requested').order('last_activity_at', { ascending: false });
  else if (filter === 'neu') q = q.gte('created_at', new Date(Date.now() - 7 * 86_400_000).toISOString()).order('created_at', { ascending: false });
  else q = q.order('last_activity_at', { ascending: false });
  const s = sauber(suche);
  if (s) {
    const t = `%${s}%`;
    q = q.or(`company_name.ilike.${t},contact_email.ilike.${t},title.ilike.${t},contact_name.ilike.${t}`);
  }
  const { data, error } = await q.limit(200);
  if (error) throw error;
  return (data ?? []) as unknown as AdminIntakeRow[];
}

type VertragArt = 'Rahmenvertrag' | 'Einzelauftrag';
/** Aufnahmen, bei denen der Kunde unterschrieben hat und die Gegenzeichnung von Matchunt fehlt. */
async function ladeVertragOffen(): Promise<{ zeilen: AdminIntakeRow[]; art: Record<string, VertragArt[]> }> {
  const lebend = '(declined,superseded,withdrawn)';
  const [rv, ea] = await Promise.all([
    supabase.from('client_framework_agreements').select('id, origin_draft_id').eq('status', 'customer_signed').limit(500),
    supabase.from('commercial_mandates').select('draft_id').not('customer_signed_at', 'is', null).is('countersigned_at', null)
      .not('draft_id', 'is', null).not('status', 'in', lebend).limit(500),
  ]);
  if (rv.error) throw rv.error;
  if (ea.error) throw ea.error;
  const art: Record<string, VertragArt[]> = {};
  const merke = (id: string | null, a: VertragArt) => {
    if (!id) return;
    const l = (art[id] ??= []);
    if (!l.includes(a)) l.push(a);
  };
  for (const r of rv.data ?? []) merke(r.origin_draft_id, 'Rahmenvertrag');
  // Ein zweiter Auftrag desselben Kunden hängt am selben Rahmenvertrag: über den Auftrag finden.
  const rvIds = (rv.data ?? []).map((r) => r.id);
  if (rvIds.length) {
    const { data, error } = await supabase.from('commercial_mandates').select('draft_id')
      .in('framework_agreement_id', rvIds).not('draft_id', 'is', null).not('status', 'in', lebend);
    if (error) throw error;
    for (const m of data ?? []) merke(m.draft_id, 'Rahmenvertrag');
  }
  for (const m of ea.data ?? []) merke(m.draft_id, 'Einzelauftrag');
  const ids = Object.keys(art);
  if (!ids.length) return { zeilen: [], art };
  const { data, error } = await supabase.from('intake_drafts').select(SPALTEN).in('id', ids).order('last_activity_at', { ascending: false });
  if (error) throw error;
  return { zeilen: (data ?? []) as unknown as AdminIntakeRow[], art };
}

const vor = (iso: string | null) => (iso ? formatDistanceToNow(new Date(iso), { addSuffix: true, locale: de }) : '–');
const vertragsart = (r: AdminIntakeRow) => (r.contract_type === 'freelance' ? 'Contracting' : 'Festanstellung');

/** Stand der Aufnahme: offene Punkte aus Erfassung, Kontakt, Konditionen als ruhige Etiketten. */
function stand(r: AdminIntakeRow): { text: string; ton: Ton }[] {
  const prozent = Math.round(Number(r.completeness ?? 0));
  const erfassung: { text: string; ton: Ton } = r.capture_state === 'complete'
    ? { text: 'vollständig', ton: 'still' }
    : r.capture_state === 'in_progress' ? { text: `in Arbeit${prozent ? ` · ${prozent} %` : ''}`, ton: 'neutral' } : { text: 'begonnen', ton: 'neutral' };
  const kontakt: { text: string; ton: Ton } = r.identity_state === 'email_verified'
    ? { text: 'E-Mail bestätigt', ton: 'still' }
    : r.identity_state === 'contact_provided' ? { text: 'E-Mail unbestätigt', ton: 'neutral' } : { text: 'anonym', ton: 'still' };
  const konditionen: { text: string; ton: Ton } =
    r.commercial_state === 'confirmed' ? { text: 'Konditionen bestätigt', ton: 'still' }
    : r.commercial_state === 'discussion_requested' ? { text: 'Konditionen offen', ton: 'dran' }
    : r.commercial_state === 'declined' ? { text: 'Konditionen abgelehnt', ton: 'neutral' }
    : r.commercial_state === 'presented' ? { text: 'Konditionen gezeigt', ton: 'neutral' }
    : { text: 'Konditionen nicht gezeigt', ton: 'still' };
  // 12.12.2026: Nur zeigen, was noch offen ist; ist alles erledigt, steht dort ein einziges „vollständig“.
  const offen = [
    r.capture_state === 'complete' ? null : erfassung,
    r.identity_state === 'email_verified' ? null : kontakt,
    r.commercial_state === 'confirmed' ? null : konditionen,
  ].filter(Boolean) as { text: string; ton: Ton }[];
  return offen.length ? offen : [{ text: 'vollständig', ton: 'still' }];
}

/** Nächster Schritt: wartet ein Vertrag auf uns, steht das vorn; sonst die feste Regel aus nextStepFor. */
function schritt(r: AdminIntakeRow, art: VertragArt[] | undefined): { text: string; still: boolean; betont: boolean } {
  if (art?.length) return { text: `${art.join(' und ')} gegenzeichnen`, still: false, betont: true };
  const n = nextStepFor(r);
  return { text: n.text, still: n.tone === 'neutral', betont: false };
}

export default function AdminIntakes() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter: Filter = (FILTER as readonly string[]).includes(params.get('filter') ?? '') ? (params.get('filter') as Filter) : 'pruefung';
  const setzeFilter = (f: Filter) => {
    const n = new URLSearchParams(params);
    if (f === 'pruefung') n.delete('filter'); else n.set('filter', f);
    setParams(n, { replace: true });
  };
  const [suche, setSuche] = useState('');

  const { data: counts } = useIntakeCounts();
  const gesamt = useQuery({
    queryKey: ['admin-intakes', 'gesamt'],
    queryFn: async () => {
      const { count, error } = await supabase.from('intake_drafts').select('id', { count: 'exact', head: true });
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60_000,
  });
  const vertrag = useQuery({ queryKey: ['admin-intakes', 'vertrag-offen'], queryFn: ladeVertragOffen, staleTime: 30_000, retry: false });
  // Abbrecher (01.12.2026): alle, die gestartet und nicht abgeschickt haben; „neu“ = mit Kontakt, noch nicht bearbeitet.
  const abbrecher = useQuery({ queryKey: ['abbrecher', 'liste'], queryFn: () => ladeAbbrecher(90), staleTime: 30_000 });
  const abbrecherNeu = (abbrecher.data ?? []).filter((a) => !a.bearbeitet && !a.ist_test && (a.email || a.telefon)).length;

  const listenFilter = filter === 'abbrecher' || filter === 'vertrag' ? null : filter;
  const liste = useQuery({
    queryKey: ['admin-intakes', 'liste', listenFilter, suche],
    queryFn: () => ladeListe(listenFilter!, suche),
    enabled: !!listenFilter,
    staleTime: 30_000,
  });

  const zeilen = useMemo(
    () => (filter === 'vertrag' ? (vertrag.data?.zeilen ?? []).filter((r) => passt(r, suche.trim())) : liste.data ?? []),
    [filter, vertrag.data, liste.data, suche],
  );
  const aktiv = filter === 'vertrag' ? vertrag : liste;

  // Herkunft (24.11.2026): eigene kleine Abfragen, damit die Liste auch ohne die neuen Spalten lädt
  const { data: herkunft = {} } = useHerkunftFuer(zeilen.map((r) => r.id));
  const { data: links = {} } = useLinksKurz(zeilen.map((r) => r.link_id ?? ''));
  const art = vertrag.data?.art ?? {};

  const zahlVertrag = vertrag.data?.zeilen.length;
  const satz = counts
    ? `${counts.queue === 0 ? 'Keine Anfrage' : counts.queue === 1 ? 'Eine Anfrage' : `${counts.queue} Anfragen`} zur Prüfung`
      + (zahlVertrag ? `, ${zahlVertrag} ${zahlVertrag === 1 ? 'Vertrag' : 'Verträge'} zum Gegenzeichnen` : '')
      + (abbrecherNeu ? `, ${abbrecherNeu === 1 ? 'ein neuer Abbrecher' : `${abbrecherNeu} neue Abbrecher`} mit Kontakt` : '') + '.'
    : 'Beauftragungsanfragen aus den Aufnahme-Links: prüfen, annehmen, nachfassen.';

  const zahl = (n: number | undefined) => (n == null ? '–' : n);

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <SeitenKopf titel="Jobaufnahmen" satz={satz} />

        <ZahlLeiste>
          <ZahlKachel wert={zahl(counts?.queue)} text="Zur Prüfung" dran={(counts?.queue ?? 0) > 0} aktiv={filter === 'pruefung'} onClick={() => setzeFilter('pruefung')} />
          <ZahlKachel wert={zahl(abbrecher.data?.length)} text={abbrecherNeu ? `Abbrecher · ${abbrecherNeu} neu` : 'Abbrecher'} dran={abbrecherNeu > 0} aktiv={filter === 'abbrecher'} onClick={() => setzeFilter('abbrecher')} />
          <ZahlKachel wert={zahl(counts?.termsOpen)} text="Konditionen offen" dran={(counts?.termsOpen ?? 0) > 0} aktiv={filter === 'konditionen'} onClick={() => setzeFilter('konditionen')} />
          <ZahlKachel wert={vertrag.isError ? '–' : zahl(zahlVertrag)} text="Vertrag gegenzeichnen" dran={(zahlVertrag ?? 0) > 0} aktiv={filter === 'vertrag'} onClick={() => setzeFilter('vertrag')} />
          <ZahlKachel wert={zahl(counts?.thisWeek)} text="Neu in 7 Tagen" aktiv={filter === 'neu'} onClick={() => setzeFilter('neu')} />
          <ZahlKachel wert={zahl(gesamt.data)} text="Alle" aktiv={filter === 'alle'} onClick={() => setzeFilter('alle')} />
        </ZahlLeiste>

        <Abschnitt titel={TITEL[filter]} zahl={filter !== 'abbrecher' && aktiv.data ? zeilen.length : undefined}>
          {filter === 'abbrecher' ? (
            <>
              <AbbrecherListe suche={suche} vorne={<Suche wert={suche} setze={setSuche} platzhalter="Firma, Kontakt oder Position" />} />
              <Fussnote>
                Begonnene Aufnahmen werden 30 Tage nach der letzten Aktivität gelöscht. Wer hier mit Kontakt steht, hat
                Kontaktdaten hinterlassen: Ein Anruf ist erlaubt und meistens der schnellere Weg.
              </Fussnote>
            </>
          ) : (
            <>
              <Werkzeuge><Suche wert={suche} setze={setSuche} platzhalter="Firma, Kontakt oder Position" /></Werkzeuge>
              {aktiv.isError ? (
                <FehlerZeile text="Die Jobaufnahmen konnten nicht geladen werden." nochmal={() => void aktiv.refetch()} />
              ) : aktiv.isLoading ? (
                <LadeZeilen />
              ) : zeilen.length === 0 ? (
                <LeerZeile>{suche.trim() ? 'Keine Aufnahme passt zur Suche.' : LEER[filter]}</LeerZeile>
              ) : (
                <>
                  <div className={tabelleKlasse}>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className={thKlasse}>Unternehmen</th>
                          <th className={thKlasse}>Position</th>
                          <th className={thKlasse}>Gekommen über</th>
                          <th className={thKlasse}>Stand</th>
                          <th className={thKlasse}>Nächster Schritt</th>
                          <th className={cn(thKlasse, 'text-right')}>Zuletzt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {zeilen.map((r) => (
                          <Zeile key={r.id} r={r} art={art[r.id]} herkunft={herkunft[r.id]} link={r.link_id ? links[r.link_id] : null}
                            oeffne={() => navigate(`/admin/intakes/${r.id}`)} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="space-y-2 md:hidden">
                    {zeilen.map((r) => (
                      <Karte key={r.id} r={r} art={art[r.id]} herkunft={herkunft[r.id]} link={r.link_id ? links[r.link_id] : null} />
                    ))}
                  </div>
                </>
              )}
              <Fussnote>
                {filter === 'konditionen' && 'Konditionen offen: Der Kunde hat bei den Konditionen um ein Gespräch gebeten. '}
                {filter === 'vertrag' && 'Vertrag gegenzeichnen: Der Kunde hat Rahmenvertrag oder Einzelauftrag unterschrieben, deine Gegenzeichnung fehlt. Gegenzeichnen kannst du in der Aufnahme. '}
                „Zuletzt“ ist die Einreichung, sonst die letzte Aktivität. Ein Klick auf die Zeile öffnet die Aufnahme.
              </Fussnote>
            </>
          )}
        </Abschnitt>
      </div>
    </DashboardLayout>
  );
}

interface ZeileProps { r: AdminIntakeRow; art: VertragArt[] | undefined; herkunft: HerkunftDaten | undefined; link: LinkKurz | null | undefined }

/** 12.12.2026: Wege zur Akte und zur Akquise, ohne die Zeile zu öffnen. */
function Wege({ r, gross }: { r: AdminIntakeRow; gross?: boolean }) {
  const akte = r.matched_organization_id ?? r.owner_user_id;
  if (!akte && !r.matched_outreach_company_id) return null;
  const klasse = cn('underline underline-offset-4 hover:text-foreground', gross && 'inline-flex min-h-11 items-center');
  return (
    <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground" onClick={(e) => e.stopPropagation()}>
      {akte && <Link to={`/admin/kunden/${akte}`} className={klasse}>Kundenakte</Link>}
      {r.matched_outreach_company_id && <Link to={`/admin/outreach/company/${r.matched_outreach_company_id}`} className={klasse}>in der Akquise</Link>}
    </div>
  );
}

function Zeile({ r, art, herkunft, link, oeffne }: ZeileProps & { oeffne: () => void }) {
  const n = schritt(r, art);
  return (
    <tr className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40" onClick={oeffne}>
      <td className={cn(tdKlasse, 'max-w-[18rem]')}>
        <Link to={`/admin/intakes/${r.id}`} onClick={(e) => e.stopPropagation()}
          className="block truncate font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {r.company_name || 'Unbenannt'}
        </Link>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
          <span className="truncate">{r.contact_name || '–'}{r.contact_email && <> · {r.contact_email}</>}</span>
          {r.is_freemail && <Etikett>private Adresse</Etikett>}
        </div>
        <Wege r={r} />
      </td>
      <td className={tdKlasse}>
        <div className="max-w-[14rem] truncate">{r.title || '–'}</div>
        <div className="text-xs text-muted-foreground">{vertragsart(r)}</div>
      </td>
      <td className={tdKlasse}>
        <div className="max-w-[14rem]">{herkunftText(herkunft, link) ?? <span className="text-muted-foreground">–</span>}</div>
        {link && <div className="max-w-[14rem] truncate text-xs text-muted-foreground">{link.label}</div>}
      </td>
      <td className={tdKlasse}>
        <div className="flex max-w-[16rem] flex-wrap gap-1">{stand(r).map((e) => <Etikett key={e.text} ton={e.ton}>{e.text}</Etikett>)}</div>
      </td>
      <td className={cn(tdKlasse, n.still && 'text-muted-foreground', n.betont && 'font-medium')}>{n.text}</td>
      <td className={cn(tdKlasse, 'whitespace-nowrap text-right text-xs text-muted-foreground')}>{vor(r.submitted_at ?? r.last_activity_at)}</td>
    </tr>
  );
}

function Karte({ r, art, herkunft, link }: ZeileProps) {
  const n = schritt(r, art);
  const ueber = herkunftText(herkunft, link);
  return (
    <div className="space-y-1.5 rounded-xl border bg-card p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/admin/intakes/${r.id}`} className="flex min-h-11 min-w-0 items-center font-medium underline-offset-4 hover:underline">
          <span className="truncate">{r.company_name || 'Unbenannt'}</span>
        </Link>
        <span className="shrink-0 pt-3 text-xs text-muted-foreground">{vor(r.submitted_at ?? r.last_activity_at)}</span>
      </div>
      <p className="break-words">{r.title || 'Ohne Position'}<span className="text-muted-foreground"> · {vertragsart(r)}</span></p>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{r.contact_name || 'ohne Kontakt'}{r.contact_email && <> · {r.contact_email}</>}</span>
        {r.is_freemail && <Etikett>private Adresse</Etikett>}
      </div>
      {(ueber || link) && <p className="break-words text-xs text-muted-foreground">über {ueber ?? link?.label}</p>}
      <div className="flex flex-wrap gap-1">{stand(r).map((e) => <Etikett key={e.text} ton={e.ton}>{e.text}</Etikett>)}</div>
      <p className={cn(n.still && 'text-muted-foreground', n.betont && 'font-medium')}>{n.text}</p>
      <Wege r={r} gross />
    </div>
  );
}
