import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { KundenHerkunft } from '@/components/admin/KundenHerkunft';
import { useRueckfrage } from '@/components/admin/Rueckfrage';
import {
  Abschnitt, Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, SeitenKopf, Suche, TestSchalter, Werkzeuge, ZahlKachel, ZahlLeiste,
  tabelleKlasse, tdKlasse, thKlasse, type Ton,
} from '@/components/admin/seite/Seite';
import { paketName, vertragStand, type AkteVertrag } from '@/lib/zentrale/kundenakte';
import type { VertragStand } from '@/lib/zentrale/kunden';

/**
 * Admin › Kunden › Konten (neu 12.12.2026): ein Eintrag je Person mit Kunden-Zugang.
 * Firma, Rolle und Rahmenvertrag kommen aus denselben Regeln wie Kundenliste und Kundenakte;
 * alles zur Firma steht in der Akte (/admin/kunden/<Konto>).
 */

type Verifizierung = Tables<'client_verifications'>;
type Rolle = 'Inhaber' | 'Verwalter' | 'Mitglied';

interface RahmenVertrag {
  id: string; nummer: string; status: string; paket: string | null; angelegt: string; verschickt: string | null;
  unterschrieben: string | null; unterzeichner: string | null; gegengezeichnet: string | null; gegenzeichner: string | null;
  abgelehnt: string | null; beendet: string | null;
}

interface Konto {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  company_name: string | null;
  created_at: string;
  internal_notes: string | null;
  jobCount: number;
  activeJobCount: number;
  status: string;
  suspended_at: string | null;
  suspension_reason: string | null;
  verification?: Verifizierung;
  /** Firma wie in der Kundenliste: eigene Firma, sonst aktive Mitgliedschaft, sonst das Konto selbst */
  firmaName: string | null;
  /** null, wenn Firmen und Mitgliedschaften nicht lesbar waren */
  rolle: Rolle | null;
  /** Rahmenvertrag der Firma; null, wenn die Verträge nicht lesbar waren */
  vertrag: VertragStand | null;
  vertraege: RahmenVertrag[];
  istTest: boolean;
}

interface KontenStand { konten: Konto[]; hinweise: string[] }

// Dieselbe Regel wie nutzung_ist_testtext / nutzung_person_test in der Datenbank (Migration 20261130180000):
// „Test“ als eigenes Wort in Name, Firma oder E-Mail (Test GmbH, marko+test@…), nicht „Testo AG“.
const TEST_WORT = /(^|[^a-zäöüß])test([^a-zäöüß]|$)/i;
const istTestText = (v: string | null | undefined) => TEST_WORT.test(v ?? '');

// Wie vertragStand in der Kundenakte: beendete Verträge zählen nicht.
const ENDE = ['declined', 'expired', 'voided', 'superseded', 'terminated'];

async function ladeKonten(): Promise<KontenStand> {
  const { data: rollen, error: rollenFehler } = await supabase
    .from('user_roles')
    .select('user_id, status, suspended_at, suspension_reason')
    .eq('role', 'client');
  if (rollenFehler) throw new Error(rollenFehler.message);
  const ids = (rollen ?? []).map((r) => r.user_id);
  if (!ids.length) return { konten: [], hinweise: [] };

  const [verif, profile, jobs, firmen, mitglieder, vertraege] = await Promise.all([
    supabase.from('client_verifications').select('*').in('client_id', ids),
    supabase.from('profiles').select('id, user_id, email, full_name, company_name, created_at, internal_notes').in('user_id', ids),
    supabase.from('jobs').select('client_id, status').in('client_id', ids),
    supabase.from('organizations').select('id, name, owner_id, created_at').eq('type', 'client').limit(5000),
    supabase.from('organization_members').select('organization_id, user_id, role, created_at').in('user_id', ids).eq('status', 'active'),
    supabase.from('client_framework_agreements')
      .select('id, agreement_number, organization_id, client_user_id, status, package_key, created_at, envelope_sent_at, customer_signed_at, customer_signer_name, countersigned_at, countersigner_name, declined_at, terminated_at')
      .limit(5000),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  if (jobs.error) throw new Error(jobs.error.message);
  if (verif.error) throw new Error(verif.error.message);
  const hinweise: string[] = [];
  const firmenLesbar = !firmen.error && !mitglieder.error;
  if (!firmenLesbar) hinweise.push('Firmen und Rollen konnten nicht geladen werden; als Firma steht der Name aus dem Profil.');
  if (vertraege.error) hinweise.push('Die Rahmenverträge konnten nicht geladen werden.');

  const status = new Map((rollen ?? []).map((r) => [r.user_id, r]));
  const verifizierung = new Map((verif.data ?? []).map((v) => [v.client_id, v]));
  const profilVon = new Map((profile.data ?? []).map((p) => [p.user_id, p]));
  const stellen = new Map<string, { gesamt: number; veroeffentlicht: number }>();
  for (const j of jobs.data ?? []) {
    const s = stellen.get(j.client_id) ?? { gesamt: 0, veroeffentlicht: 0 };
    s.gesamt++;
    if (j.status === 'published') s.veroeffentlicht++;
    stellen.set(j.client_id, s);
  }

  // Firma je Konto wie nutzung_kunde_von: älteste eigene Kundenfirma, sonst älteste aktive Mitgliedschaft.
  type Org = { id: string; name: string; owner_id: string; created_at: string | null };
  const nachAlter = <T extends { created_at: string | null }>(xs: T[]) => [...xs].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''));
  const orgs = firmenLesbar ? ((firmen.data ?? []) as Org[]) : [];
  const orgVon = new Map(orgs.map((o) => [o.id, o]));
  const eigene = new Map<string, Org>();
  for (const o of nachAlter(orgs)) if (!eigene.has(o.owner_id)) eigene.set(o.owner_id, o);
  const mitglied = new Map<string, { org: Org; rolle: string }>();
  for (const m of nachAlter(firmenLesbar ? mitglieder.data ?? [] : [])) {
    const o = orgVon.get(m.organization_id);
    if (o && !mitglied.has(m.user_id)) mitglied.set(m.user_id, { org: o, rolle: m.role });
  }
  const firmaVon = (uid: string) => eigene.get(uid) ?? mitglied.get(uid)?.org ?? null;
  const personTest = (uid: string) => {
    const p = profilVon.get(uid);
    return !!p && (istTestText(p.full_name) || istTestText(p.company_name) || istTestText(p.email));
  };

  // Verträge je Firma: über die Firma selbst oder über das Konto einer ihrer Personen.
  const vertraegeVon = new Map<string, RahmenVertrag[]>();
  for (const v of vertraege.data ?? []) {
    const ziele = new Set<string>();
    if (v.organization_id) ziele.add(v.organization_id);
    if (v.client_user_id) ziele.add(firmaVon(v.client_user_id)?.id ?? v.client_user_id);
    const eintrag: RahmenVertrag = {
      id: v.id, nummer: v.agreement_number, status: v.status, paket: v.package_key, angelegt: v.created_at, verschickt: v.envelope_sent_at,
      unterschrieben: v.customer_signed_at, unterzeichner: v.customer_signer_name, gegengezeichnet: v.countersigned_at,
      gegenzeichner: v.countersigner_name, abgelehnt: v.declined_at, beendet: v.terminated_at,
    };
    for (const z of ziele) vertraegeVon.set(z, [...(vertraegeVon.get(z) ?? []), eintrag]);
  }

  const konten: Konto[] = (profile.data ?? []).map((p) => {
    const org = firmaVon(p.user_id);
    const firmaId = org?.id ?? p.user_id;
    const liste = vertraegeVon.get(firmaId) ?? [];
    const r = status.get(p.user_id);
    const s = stellen.get(p.user_id);
    return {
      id: p.id,
      user_id: p.user_id,
      email: p.email,
      full_name: p.full_name,
      company_name: p.company_name,
      created_at: p.created_at,
      internal_notes: p.internal_notes,
      jobCount: s?.gesamt ?? 0,
      activeJobCount: s?.veroeffentlicht ?? 0,
      status: r?.status || 'active',
      suspended_at: r?.suspended_at ?? null,
      suspension_reason: r?.suspension_reason ?? null,
      verification: verifizierung.get(p.user_id),
      firmaName: org?.name?.trim() || p.company_name?.trim() || null,
      // Wie in der Akte: Inhaber der Firma (oder Konto ohne Firma), Verwalter = Rolle „admin“, sonst Mitglied.
      rolle: !firmenLesbar ? null : !org || org.owner_id === p.user_id ? 'Inhaber' : mitglied.get(p.user_id)?.rolle === 'admin' ? 'Verwalter' : 'Mitglied',
      vertrag: vertraege.error ? null : vertragStand(liste.map((v) => ({ status: v.status, gegengezeichnet: v.gegengezeichnet }) as AkteVertrag)),
      vertraege: liste,
      istTest: personTest(p.user_id) || (!!org && (istTestText(org.name) || personTest(org.owner_id))),
    };
  });

  const rang: Record<Rolle, number> = { Inhaber: 0, Verwalter: 1, Mitglied: 2 };
  konten.sort((a, b) =>
    (a.firmaName ?? a.full_name ?? a.email).localeCompare(b.firmaName ?? b.full_name ?? b.email, 'de')
    || (rang[a.rolle ?? 'Mitglied'] - rang[b.rolle ?? 'Mitglied'])
    || (a.full_name ?? a.email).localeCompare(b.full_name ?? b.email, 'de'));
  return { konten, hinweise };
}

// ---------------------------------------------------------------------------
// Anzeige
// ---------------------------------------------------------------------------

const VERTRAG: Record<VertragStand, { kurz: string; lang: string; ton: Ton }> = {
  aktiv: { kurz: 'aktiv', lang: 'Vertrag aktiv', ton: 'neutral' },
  wartet_auf_uns: { kurz: 'wartet auf uns', lang: 'wartet auf Gegenzeichnung', ton: 'dran' },
  verschickt: { kurz: 'verschickt', lang: 'beim Kunden zur Unterschrift', ton: 'still' },
  keiner: { kurz: 'kein Vertrag', lang: 'kein Vertrag', ton: 'still' },
};
const VERTRAG_STATUS: Record<string, string> = {
  draft: 'Entwurf', pending_release: 'wartet auf Versand', sent: 'verschickt', customer_signed: 'wartet auf Gegenzeichnung', active: 'aktiv',
  declined: 'abgelehnt', expired: 'abgelaufen', voided: 'zurückgezogen', superseded: 'ersetzt', terminated: 'beendet',
};
const STATUS: Record<string, { text: string; ton: Ton }> = {
  active: { text: 'aktiv', ton: 'neutral' },
  suspended: { text: 'gesperrt', ton: 'rot' },
  inactive: { text: 'inaktiv', ton: 'still' },
};
const KYC: Record<string, { text: string; ton: Ton }> = {
  verified: { text: 'verifiziert', ton: 'neutral' },
  rejected: { text: 'abgelehnt', ton: 'still' },
  in_review: { text: 'in Prüfung', ton: 'dran' },
};
const kycVon = (s: string | null | undefined) => KYC[s ?? ''] ?? { text: 'ausstehend', ton: 'still' as Ton };
const statusVon = (s: string) => STATUS[s] ?? { text: s, ton: 'still' as Ton };

const TAG = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
const ZEIT = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const tag = (iso: string | null | undefined) => (iso ? TAG.format(new Date(iso)) : '–');
const zeit = (iso: string | null | undefined) => (iso ? ZEIT.format(new Date(iso)) : '–');
const nameVon = (k: Konto) => k.full_name?.trim() || k.email;
const firmaText = (k: Konto) => k.firmaName ?? k.company_name ?? null;

/** Der Vertrag, der den Stand bestimmt: laufend vor beendet, aktiv vor wartend vor verschickt, neuester zuerst. */
function hauptVertrag(vs: RahmenVertrag[]): RahmenVertrag | null {
  const laufend = vs.filter((v) => !ENDE.includes(v.status));
  const rang = (v: RahmenVertrag) => (v.status === 'active' || v.gegengezeichnet ? 0 : v.status === 'customer_signed' ? 1 : v.status === 'sent' ? 2 : 3);
  return [...(laufend.length ? laufend : vs)].sort((a, b) => rang(a) - rang(b) || b.angelegt.localeCompare(a.angelegt))[0] ?? null;
}

type Filter = 'alle' | 'aktiv' | 'gesperrt' | 'kyc' | 'test';
const FILTER_TITEL: Record<Filter, string> = { alle: 'Alle Konten', aktiv: 'Aktive Konten', gesperrt: 'Gesperrte Konten', kyc: 'KYC in Prüfung', test: 'Test-Konten' };
type Reiter = 'info' | 'verification' | 'notes';

function Feld({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="break-words font-medium">{children}</div>
    </div>
  );
}

export default function AdminClients() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = useQuery({ queryKey: ['admin-konten'], queryFn: ladeKonten, staleTime: 30_000 });
  const mitTests = params.get('test') === '1';
  const [filter, setFilter] = useState<Filter>('alle');
  const [suche, setSuche] = useState('');
  const [auswahl, setAuswahl] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectionDialog, setShowRejectionDialog] = useState(false);
  // 12.12.2026: Rückfrage vor Sperre und Pause, Sperre mit Grund
  const [dialogReiter, setDialogReiter] = useState<Reiter>('info');
  const [sperre, setSperre] = useState<Konto | null>(null);
  const [sperrGrund, setSperrGrund] = useState('');
  const frage = useRueckfrage();

  const konten = useMemo(() => q.data?.konten ?? [], [q.data]);
  // Nach jedem Neuladen zeigt der Dialog den frischen Stand.
  const selectedClient = konten.find((k) => k.user_id === auswahl) ?? null;
  const neuLaden = () => void q.refetch();

  const oeffne = (k: Konto, reiter: Reiter) => {
    setAuswahl(k.user_id);
    setNotes(k.internal_notes || '');
    setDialogReiter(reiter);
  };

  // ?konto=<Benutzer> (Link aus „Nutzung & Verhalten“ und der Kundenakte) öffnet die Details dieses Kontos.
  const deepLinkErledigt = useRef(false);
  useEffect(() => {
    if (deepLinkErledigt.current || !q.data) return;
    deepLinkErledigt.current = true;
    const konto = params.get('konto');
    const treffer = konto ? q.data.konten.find((c) => c.user_id === konto) : undefined;
    if (treffer) {
      setAuswahl(treffer.user_id);
      setNotes(treffer.internal_notes || '');
      setDialogReiter('info');
    }
  }, [q.data, params]);

  const setzeTests = (zeigen: boolean) => {
    const n = new URLSearchParams(params);
    if (zeigen) n.set('test', '1'); else n.delete('test');
    setParams(n, { replace: true });
  };

  const handleApproveKyc = async (client: Konto) => {
    if (!user) return;
    setProcessing(client.user_id);
    const { error } = await supabase
      .from('client_verifications')
      .update({ kyc_status: 'verified', kyc_verified_at: new Date().toISOString(), kyc_verified_by: user.id })
      .eq('client_id', client.user_id);
    if (error) toast.error('Fehler beim Genehmigen');
    else { toast.success('KYC genehmigt'); neuLaden(); }
    setProcessing(null);
  };

  const handleRejectKyc = async () => {
    if (!selectedClient || !rejectionReason.trim()) {
      toast.error('Bitte Ablehnungsgrund angeben');
      return;
    }
    setProcessing(selectedClient.user_id);
    const { error } = await supabase
      .from('client_verifications')
      .update({ kyc_status: 'rejected', kyc_rejection_reason: rejectionReason })
      .eq('client_id', selectedClient.user_id);
    if (error) toast.error('Fehler beim Ablehnen');
    else {
      toast.success('KYC abgelehnt');
      setShowRejectionDialog(false);
      setRejectionReason('');
      neuLaden();
    }
    setProcessing(null);
  };

  const handleSuspend = async (client: Konto, suspend: boolean, reason?: string) => {
    setProcessing(client.user_id);
    const { error } = await supabase
      .from('user_roles')
      .update({
        status: suspend ? 'suspended' : 'active',
        suspended_at: suspend ? new Date().toISOString() : null,
        suspension_reason: suspend ? reason : null,
      })
      .eq('user_id', client.user_id)
      .eq('role', 'client');
    if (error) toast.error('Fehler beim Aktualisieren');
    else { toast.success(suspend ? 'Konto gesperrt' : 'Konto wieder freigegeben'); neuLaden(); }
    setProcessing(null);
  };

  const handlePauseAllJobs = async (client: Konto) => {
    setProcessing(client.user_id);
    const { error } = await supabase
      .from('jobs')
      .update({ paused_at: new Date().toISOString() })
      .eq('client_id', client.user_id)
      .eq('status', 'published')
      .is('paused_at', null);
    if (error) toast.error('Fehler beim Pausieren');
    else { toast.success('Alle Stellen pausiert'); neuLaden(); }
    setProcessing(null);
  };

  const handleReactivateJobs = async (client: Konto) => {
    setProcessing(client.user_id);
    // Pausen aus der Zusammenarbeit bleiben unberührt: die hebt nur die Zusammenarbeit auf (12.12.2026)
    const { error } = await supabase
      .from('jobs')
      .update({ paused_at: null })
      .eq('client_id', client.user_id)
      .not('paused_at', 'is', null)
      .is('cooperation_paused_at', null);
    if (error) toast.error('Fehler beim Fortsetzen');
    else { toast.success('Pausierte Stellen fortgesetzt'); neuLaden(); }
    setProcessing(null);
  };

  const handleSaveNotes = async () => {
    if (!selectedClient) return;
    const { error } = await supabase.from('profiles').update({ internal_notes: notes }).eq('user_id', selectedClient.user_id);
    if (error) toast.error('Fehler beim Speichern');
    else { toast.success('Notizen gespeichert'); neuLaden(); }
  };

  // Zahlen und Liste
  const tests = konten.filter((k) => k.istTest);
  const basis = mitTests ? konten : konten.filter((k) => !k.istTest);
  const zahl = {
    alle: basis.length,
    aktiv: basis.filter((k) => k.status === 'active').length,
    gesperrt: basis.filter((k) => k.status === 'suspended').length,
    kyc: basis.filter((k) => k.verification?.kyc_status === 'in_review').length,
  };
  const s = suche.trim().toLowerCase();
  const liste = (filter === 'test' ? tests : basis)
    .filter((k) => filter === 'alle' || filter === 'test'
      || (filter === 'aktiv' && k.status === 'active')
      || (filter === 'gesperrt' && k.status === 'suspended')
      || (filter === 'kyc' && k.verification?.kyc_status === 'in_review'))
    .filter((k) => !s || k.email.toLowerCase().includes(s) || !!k.full_name?.toLowerCase().includes(s) || !!firmaText(k)?.toLowerCase().includes(s));

  const satz = q.data
    ? `${zahl.alle} ${zahl.alle === 1 ? 'Konto' : 'Konten'}, ${zahl.aktiv} aktiv, ${zahl.gesperrt} gesperrt.`
      + (zahl.kyc ? ` ${zahl.kyc} ${zahl.kyc === 1 ? 'KYC-Prüfung wartet' : 'KYC-Prüfungen warten'} auf dich.` : '')
      + (!mitTests && tests.length ? ` ${tests.length} ${tests.length === 1 ? 'Test-Konto' : 'Test-Konten'} ausgeblendet.` : '')
    : 'Ein Eintrag je Person mit Kunden-Zugang.';

  const waehle = (f: Filter) => {
    if (f === 'test' && !mitTests) setzeTests(true);
    setFilter((alt) => (alt === f && f !== 'alle' ? 'alle' : f));
  };

  const menue = (k: Konto) => {
    const name = k.company_name || k.full_name || k.email;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 md:h-9 md:w-9" disabled={processing === k.user_id} aria-label={`Aktionen für ${nameVon(k)}`}>
            {processing === k.user_id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <MoreHorizontal className="h-4 w-4" aria-hidden />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem asChild><Link to={`/admin/kunden/${k.user_id}`}>Kundenakte öffnen</Link></DropdownMenuItem>
          <DropdownMenuItem onClick={() => oeffne(k, 'info')}>Details ansehen</DropdownMenuItem>
          {k.verification?.kyc_status === 'in_review' && <DropdownMenuItem onClick={() => oeffne(k, 'verification')}>KYC-Prüfung ansehen</DropdownMenuItem>}
          <DropdownMenuItem onClick={() => oeffne(k, 'notes')}>Notizen bearbeiten</DropdownMenuItem>
          <DropdownMenuSeparator />
          {k.activeJobCount > 0 && (
            <DropdownMenuItem onClick={() => frage.stelle({
              titel: 'Alle Stellen pausieren?',
              text: `${k.activeJobCount} veröffentlichte ${k.activeJobCount === 1 ? 'Stelle' : 'Stellen'} von ${name} ${k.activeJobCount === 1 ? 'wird' : 'werden'} pausiert. Für einen Grund, den der Kunde sieht, nimm „Alle Stellen pausieren“ in der Kundenakte.`,
              knopf: 'Pausieren', los: () => handlePauseAllJobs(k),
            })}>
              Alle Stellen pausieren
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => frage.stelle({
            titel: 'Pausierte Stellen fortsetzen?',
            text: `Alle von dir oder vom Kunden pausierten Stellen von ${name} laufen wieder. Stellen, die in der Zusammenarbeit ruhen, bleiben ruhen.`,
            knopf: 'Fortsetzen', los: () => handleReactivateJobs(k),
          })}>
            Pausierte Stellen fortsetzen
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {k.status === 'active' ? (
            <DropdownMenuItem onClick={() => { setSperrGrund(''); setSperre(k); }}>Konto sperren …</DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => frage.stelle({
              titel: 'Konto wieder freigeben?',
              text: `${k.full_name || k.email} kann sich danach wieder anmelden.`,
              knopf: 'Freigeben', los: () => handleSuspend(k, false),
            })}>
              Konto wieder freigeben
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const etiketten = (k: Konto) => (
    <>
      <Etikett ton={statusVon(k.status).ton}>{statusVon(k.status).text}</Etikett>
      {k.verification?.kyc_status === 'in_review' && <Etikett ton="dran">KYC in Prüfung</Etikett>}
    </>
  );
  const vertragEtikett = (k: Konto) => (k.vertrag ? <Etikett ton={VERTRAG[k.vertrag].ton}>{VERTRAG[k.vertrag].kurz}</Etikett> : <span className="text-muted-foreground">–</span>);
  const firmaLink = (k: Konto, className?: string) => (
    <Link to={`/admin/kunden/${k.user_id}`} className={cn('underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', !firmaText(k) && 'text-muted-foreground', className)}>
      {firmaText(k) ?? 'ohne Firmenname'}
    </Link>
  );

  const vertrag = selectedClient ? hauptVertrag(selectedClient.vertraege) : null;
  const v = selectedClient?.verification;

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <SeitenKopf titel="Konten" satz={satz} />

        <ZahlLeiste>
          <ZahlKachel wert={q.data ? zahl.alle : '–'} text="Alle" aktiv={filter === 'alle'} onClick={() => waehle('alle')} />
          <ZahlKachel wert={q.data ? zahl.aktiv : '–'} text="Aktiv" aktiv={filter === 'aktiv'} onClick={() => waehle('aktiv')} />
          <ZahlKachel wert={q.data ? zahl.gesperrt : '–'} text="Gesperrt" aktiv={filter === 'gesperrt'} onClick={() => waehle('gesperrt')} />
          <ZahlKachel wert={q.data ? zahl.kyc : '–'} text="KYC in Prüfung" dran={zahl.kyc > 0} aktiv={filter === 'kyc'} onClick={() => waehle('kyc')} />
          <ZahlKachel wert={q.data ? tests.length : '–'} text="Test-Konten" aktiv={filter === 'test'} onClick={() => waehle('test')} />
        </ZahlLeiste>

        <Abschnitt titel={FILTER_TITEL[filter]} zahl={q.data ? liste.length : undefined}>
          <div className="space-y-3">
            <Werkzeuge>
              <Suche wert={suche} setze={setSuche} platzhalter="Name, E-Mail oder Firma suchen" />
              <TestSchalter ausblenden={!mitTests} setze={(an) => { setzeTests(!an); if (an && filter === 'test') setFilter('alle'); }} id="konten-tests" />
            </Werkzeuge>

            {q.isError ? (
              <FehlerZeile text="Die Konten konnten nicht geladen werden." nochmal={neuLaden} />
            ) : q.isLoading ? (
              <LadeZeilen n={6} />
            ) : liste.length === 0 ? (
              <LeerZeile>{konten.length === 0 ? 'Noch kein Konto mit Kunden-Zugang.' : 'Kein Konto passt zu Suche und Filter.'}</LeerZeile>
            ) : (
              <>
                {/* Ab md als Tabelle, am Handy je Konto eine Karte */}
                <div className={tabelleKlasse}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className={thKlasse}>Person</th>
                        <th className={thKlasse}>Firma</th>
                        <th className={thKlasse}>Rolle in der Firma</th>
                        <th className={thKlasse}>Vertrag</th>
                        <th className={thKlasse}>Status</th>
                        <th className={cn(thKlasse, 'text-right')} title="veröffentlicht / gesamt">Stellen</th>
                        <th className={thKlasse}><span className="sr-only">Aktionen</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {liste.map((k) => (
                        <tr key={k.id} className="border-b last:border-0">
                          <td className={cn(tdKlasse, 'max-w-[16rem]')}>
                            <button type="button" onClick={() => oeffne(k, 'info')} className="block max-w-full truncate text-left font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              {nameVon(k)}
                            </button>
                            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                              <span className="truncate">{k.email}</span>
                              {k.istTest && <Etikett ton="still">Test</Etikett>}
                            </span>
                          </td>
                          <td className={cn(tdKlasse, 'max-w-[14rem]')}>{firmaLink(k, 'block truncate')}</td>
                          <td className={tdKlasse}>{k.rolle ?? <span className="text-muted-foreground">–</span>}</td>
                          <td className={tdKlasse}>{vertragEtikett(k)}</td>
                          <td className={tdKlasse}><span className="flex flex-wrap gap-1.5">{etiketten(k)}</span></td>
                          <td className={cn(tdKlasse, 'whitespace-nowrap text-right tabular-nums')}>
                            {k.activeJobCount}<span className="text-muted-foreground"> / {k.jobCount}</span>
                          </td>
                          <td className={cn(tdKlasse, 'w-12 text-right')}>{menue(k)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-2 md:hidden">
                  {liste.map((k) => (
                    <div key={k.id} className="space-y-2 rounded-xl border bg-card p-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" onClick={() => oeffne(k, 'info')} className="min-h-11 min-w-0 flex-1 text-left">
                          <span className="block truncate font-medium">{nameVon(k)}</span>
                          <span className="block break-all text-xs text-muted-foreground">{k.email}</span>
                        </button>
                        {menue(k)}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {etiketten(k)}
                        {k.vertrag && <Etikett ton={VERTRAG[k.vertrag].ton}>{k.vertrag === 'keiner' ? 'kein Vertrag' : `Vertrag ${VERTRAG[k.vertrag].kurz}`}</Etikett>}
                        {k.istTest && <Etikett ton="still">Test</Etikett>}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-muted-foreground">
                        {firmaLink(k, 'inline-flex min-h-11 min-w-0 max-w-full items-center truncate font-medium text-foreground')}
                        {k.rolle && <span>· {k.rolle}</span>}
                        <span className="tabular-nums">· {k.activeJobCount} von {k.jobCount} {k.jobCount === 1 ? 'Stelle' : 'Stellen'} veröffentlicht</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            {(q.data?.hinweise ?? []).map((h) => <p key={h} className="text-sm text-destructive">{h}</p>)}
            <Fussnote>
              Ein Eintrag je Person mit Kunden-Zugang; alles zur Firma steht in der Kundenakte. „Stellen“ zeigt veröffentlicht von gesamt.
              „Vertrag“ ist der Stand des Rahmenvertrags der Firma. Die letzte Anmeldung jeder Person steht in der Kundenakte unter Personen.
              Als Test-Konto gilt, wer „Test“ als eigenes Wort in Name, Firma oder E-Mail hat.
            </Fussnote>
          </div>
        </Abschnitt>
      </div>

      {/* Details */}
      <Dialog open={!!selectedClient} onOpenChange={(o) => { if (!o) setAuswahl(null); }}>
        <DialogContent className="max-h-[90vh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl">
          {selectedClient && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 break-words">{nameVon(selectedClient)}</span>
                  <Etikett ton={statusVon(selectedClient.status).ton}>{statusVon(selectedClient.status).text}</Etikett>
                  {selectedClient.istTest && <Etikett ton="still">Test-Konto</Etikett>}
                </DialogTitle>
                <DialogDescription className="break-words">
                  {selectedClient.email}{firmaText(selectedClient) ? ` · ${firmaText(selectedClient)}` : ''}
                  {' · '}<Link to={`/admin/kunden/${selectedClient.user_id}`} className="underline underline-offset-4">Kundenakte</Link>
                </DialogDescription>
              </DialogHeader>
              <Tabs value={dialogReiter} onValueChange={(r) => setDialogReiter(r as Reiter)} className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="info">Allgemein</TabsTrigger>
                  <TabsTrigger value="verification">Verifizierung</TabsTrigger>
                  <TabsTrigger value="notes">Notizen</TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="mt-4 space-y-4">
                  <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    <Feld label="Firma">{firmaLink(selectedClient)}</Feld>
                    <Feld label="Rolle in der Firma">{selectedClient.rolle ?? '–'}</Feld>
                    <Feld label="Name">{selectedClient.full_name || '–'}</Feld>
                    <Feld label="E-Mail"><span className="break-all">{selectedClient.email}</span></Feld>
                    <Feld label="Rahmenvertrag">{selectedClient.vertrag ? VERTRAG[selectedClient.vertrag].lang : '–'}</Feld>
                    <Feld label="Stellen">{selectedClient.activeJobCount} veröffentlicht, {selectedClient.jobCount} gesamt</Feld>
                    <Feld label="Registriert">{tag(selectedClient.created_at)}</Feld>
                    <Feld label="Nutzung">
                      <Link to={`/admin/nutzung?reiter=personen&kunde=${selectedClient.user_id}`} className="underline underline-offset-4">Zeitleiste ansehen</Link>
                    </Feld>
                    <KundenHerkunft clientUserId={selectedClient.user_id} email={selectedClient.email} />
                  </div>
                  {selectedClient.suspended_at && (
                    <div className="rounded-xl border p-3 text-sm">
                      <p className="font-medium text-destructive">Gesperrt seit {tag(selectedClient.suspended_at)}</p>
                      {selectedClient.suspension_reason && <p className="text-muted-foreground">Grund: {selectedClient.suspension_reason}</p>}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="verification" className="mt-4 space-y-4">
                  {/* Maßgeblich ist der Rahmenvertrag der Firma (client_framework_agreements) */}
                  <section className="space-y-3 rounded-xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Rahmenvertrag</h3>
                      {selectedClient.vertrag
                        ? <Etikett ton={VERTRAG[selectedClient.vertrag].ton}>{VERTRAG[selectedClient.vertrag].lang}</Etikett>
                        : <span className="text-sm text-muted-foreground">nicht geladen</span>}
                    </div>
                    {vertrag ? (
                      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                        <div><dt className="text-muted-foreground">Nummer</dt><dd className="font-medium">{vertrag.nummer}</dd></div>
                        <div><dt className="text-muted-foreground">Stand</dt><dd className="font-medium">{VERTRAG_STATUS[vertrag.status] ?? vertrag.status}</dd></div>
                        <div><dt className="text-muted-foreground">Paket</dt><dd className="font-medium">{paketName(vertrag.paket) ?? '–'}</dd></div>
                        <div><dt className="text-muted-foreground">Verschickt</dt><dd className="font-medium">{tag(vertrag.verschickt)}</dd></div>
                        <div><dt className="text-muted-foreground">Vom Kunden unterschrieben</dt><dd className="font-medium">{tag(vertrag.unterschrieben)}{vertrag.unterzeichner ? ` · ${vertrag.unterzeichner}` : ''}</dd></div>
                        <div><dt className="text-muted-foreground">Gegengezeichnet</dt><dd className="font-medium">{tag(vertrag.gegengezeichnet)}{vertrag.gegenzeichner ? ` · ${vertrag.gegenzeichner}` : ''}</dd></div>
                        {vertrag.abgelehnt && <div><dt className="text-muted-foreground">Abgelehnt</dt><dd className="font-medium">{tag(vertrag.abgelehnt)}</dd></div>}
                        {vertrag.beendet && <div><dt className="text-muted-foreground">Beendet</dt><dd className="font-medium">{tag(vertrag.beendet)}</dd></div>}
                      </dl>
                    ) : selectedClient.vertrag ? (
                      <p className="text-sm text-muted-foreground">Für diese Firma gibt es noch keinen Rahmenvertrag.</p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      {selectedClient.vertrag === 'wartet_auf_uns' && (
                        <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-9"><Link to={`/admin/kunden/${selectedClient.user_id}?gegenzeichnen=1`}>Gegenzeichnen</Link></Button>
                      )}
                      <Button asChild size="sm" variant="ghost" className="min-h-11 md:min-h-9"><Link to={`/admin/kunden/${selectedClient.user_id}?reiter=vertraege`}>Verträge in der Kundenakte</Link></Button>
                    </div>
                  </section>

                  <section className="space-y-3 rounded-xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">KYC-Prüfung</h3>
                      {v && <Etikett ton={kycVon(v.kyc_status).ton}>{kycVon(v.kyc_status).text}</Etikett>}
                    </div>
                    {v ? (
                      <>
                        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                          <div><dt className="text-muted-foreground">Handelsregister-Nr.</dt><dd className="font-medium">{v.company_registration_number || '–'}</dd></div>
                          <div><dt className="text-muted-foreground">USt-IdNr.</dt><dd className="font-medium">{v.vat_id || '–'}</dd></div>
                          {v.kyc_verified_at && <div><dt className="text-muted-foreground">Verifiziert am</dt><dd className="font-medium">{zeit(v.kyc_verified_at)}</dd></div>}
                          {v.kyc_status === 'rejected' && v.kyc_rejection_reason && <div className="sm:col-span-2"><dt className="text-muted-foreground">Ablehnungsgrund</dt><dd className="font-medium">{v.kyc_rejection_reason}</dd></div>}
                        </dl>
                        {v.kyc_status === 'in_review' && (
                          <div className="flex flex-wrap gap-2">
                            <Button onClick={() => handleApproveKyc(selectedClient)} disabled={processing === selectedClient.user_id} className="min-h-11 md:min-h-10">
                              {processing === selectedClient.user_id && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                              KYC genehmigen
                            </Button>
                            <Button variant="outline" onClick={() => setShowRejectionDialog(true)} disabled={processing === selectedClient.user_id} className="min-h-11 md:min-h-10">
                              Ablehnen …
                            </Button>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">Noch keine Verifizierungsdaten. Das Konto hat das Onboarding noch nicht begonnen.</p>
                    )}
                  </section>

                  {v && (
                    <details className="group rounded-xl border p-4 text-sm">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold md:min-h-0 [&::-webkit-details-marker]:hidden">
                        Ältere Angaben
                        <span className="text-xs font-normal text-muted-foreground group-open:hidden">anzeigen</span>
                        <span className="hidden text-xs font-normal text-muted-foreground group-open:inline">ausblenden</span>
                      </summary>
                      <p className="mt-2 text-xs text-muted-foreground">Aus der Zeit vor dem Rahmenvertrag. Maßgeblich ist der Rahmenvertrag oben.</p>
                      <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                        <div><dt className="text-muted-foreground">AGB akzeptiert</dt><dd className="font-medium">{v.terms_accepted ? `ja · ${zeit(v.terms_accepted_at)}` : 'nein'}</dd></div>
                        <div><dt className="text-muted-foreground">Vertrag unterschrieben (alt)</dt><dd className="font-medium">{v.contract_signed ? `ja${v.contract_signed_at ? ` · ${zeit(v.contract_signed_at)}` : ''}` : 'nein'}</dd></div>
                        {v.digital_signature && <div className="sm:col-span-2"><dt className="text-muted-foreground">Digitale Signatur</dt><dd className="break-all font-medium">{v.digital_signature}</dd></div>}
                      </dl>
                    </details>
                  )}
                </TabsContent>

                <TabsContent value="notes" className="mt-4 space-y-2">
                  <p className="text-xs text-muted-foreground">Notiz zu dieser Person. Notizen zur Firma stehen in der Kundenakte.</p>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notizen zu diesem Konto …" rows={6} className="text-base md:text-sm" />
                  <Button onClick={handleSaveNotes} className="min-h-11 md:min-h-10">Notizen speichern</Button>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* KYC ablehnen */}
      <Dialog open={showRejectionDialog} onOpenChange={setShowRejectionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>KYC ablehnen</DialogTitle>
            <DialogDescription>Gib den Grund für die Ablehnung an. Er wird am Konto gespeichert. Eine Mail an den Kunden geht dabei nicht raus.</DialogDescription>
          </DialogHeader>
          <Textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Ablehnungsgrund …" rows={4} className="text-base md:text-sm" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectionDialog(false)}>Abbrechen</Button>
            <Button onClick={handleRejectKyc} disabled={!rejectionReason.trim() || processing !== null}>
              {processing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              Ablehnen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sperren mit Grund (12.12.2026; bisher sofort, Grund fest „Admin-Sperre“) */}
      <Dialog open={!!sperre} onOpenChange={(o) => !o && setSperre(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konto sperren</DialogTitle>
            <DialogDescription>{sperre?.full_name || sperre?.email} kann sich danach nicht mehr anmelden. Die Stellen der Firma bleiben, wie sie sind.</DialogDescription>
          </DialogHeader>
          <Textarea value={sperrGrund} onChange={(e) => setSperrGrund(e.target.value)} placeholder="Grund, z. B. Zahlung offen seit März" rows={3} className="text-base md:text-sm" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSperre(null)}>Abbrechen</Button>
            <Button disabled={sperrGrund.trim().length < 3}
              onClick={() => { const c = sperre; setSperre(null); if (c) handleSuspend(c, true, sperrGrund.trim()); }}>
              Sperren
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {frage.dialog}
    </DashboardLayout>
  );
}
