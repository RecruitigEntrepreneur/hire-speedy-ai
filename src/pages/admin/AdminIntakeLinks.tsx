import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Check, Copy, Loader2, MoreHorizontal, Plus, Power, RefreshCw, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { useIntakeLinks, useLinkAction, useTermsTemplates } from '@/hooks/useAdminIntakes';
import { IntakeLinkPanel } from '@/components/admin/intake/IntakeLinkPanel';
import { copyShortcut, copyText } from '@/lib/copyText';
import { LanguagePicker, LanguageTag } from '@/components/language/LanguagePicker';
import { Flag } from '@/components/language/Flag';
import { availableLanguages } from '@/i18n';
import type { LanguageCode } from '@/i18n/languages';
import { useRueckfrage } from '@/components/admin/Rueckfrage';
import {
  Etikett, FehlerZeile, Fussnote, LadeZeilen, LeerZeile, SeitenKopf, Suche, Werkzeuge, tabelleKlasse, tdKlasse, thKlasse, type Ton,
} from '@/components/admin/seite/Seite';

/**
 * Aufnahme-Links erzeugen und auswerten (neu gebaut 12.12.2026, Marko: Fassung „Neu“).
 *
 * Der Token liegt verschlüsselt vor (ENCRYPTION_KEY) und lässt sich wieder
 * anzeigen und per Mail versenden. Ein Klick auf eine Zeile öffnet das Panel
 * mit allem zum Link. Fehlt der Schlüssel, bleibt nur der Hash – dann gilt
 * „jetzt kopieren“, und das sagt der Anlegen-Dialog auch.
 *
 * Reiter Aktiv / Abgelaufen / Abgeschaltet ohne neue Felder: abgeschaltet = revoked_at,
 * abgelaufen = expires_at in der Vergangenheit.
 *
 * Vorbelegung über die Adresse (12.12.2026, verlinkt aus Akte, Kundenliste und Demo-Termine):
 *   /admin/intake-links?neu=1&firma=…&kontakt=…&email=…&position=…&quelle=…
 * öffnet „Neuer Aufnahme-Link“ mit Firmenname, Ansprechpartner, E-Mail, Position (Aufhänger) und Quelle.
 * Unbekannte Parameter werden ignoriert; die bekannten verschwinden nach dem Öffnen aus der Adresse.
 */

type LinkType = 'personal' | 'campaign' | 'public';
type Reiter = 'aktiv' | 'abgelaufen' | 'abgeschaltet';
const REITER: { wert: Reiter; name: string }[] = [
  { wert: 'aktiv', name: 'Aktiv' },
  { wert: 'abgelaufen', name: 'Abgelaufen' },
  { wert: 'abgeschaltet', name: 'Abgeschaltet' },
];
const STATUS: Record<Reiter, { text: string; ton: Ton }> = {
  aktiv: { text: 'aktiv', ton: 'neutral' },
  abgelaufen: { text: 'abgelaufen', ton: 'still' },
  abgeschaltet: { text: 'abgeschaltet', ton: 'still' },
};
const TYP_NAME: Record<string, string> = { personal: 'persönlich', campaign: 'Kampagne', public: 'öffentlich' };
const VORBELEGUNG = ['neu', 'firma', 'kontakt', 'email', 'position', 'quelle'] as const;

const TYPE_HELP: Record<LinkType, string> = {
  personal:
    'Für ein bekanntes Unternehmen oder einen konkreten Ansprechpartner. Vorbelegung, fester Betreuer, vorbereitete Konditionen. Mehrfach nutzbar — derselbe Kontakt darf eine zweite Stelle aufnehmen.',
  campaign:
    'Wiederverwendbar für LinkedIn, Outbound, Partner. Ohne Personenbezug, mit Kampagnenkennung für die Auswertung.',
  public:
    'Für die Website und organische Besucher. Keine Vorbelegung. Private E-Mail-Adressen werden abgelehnt, damit keine Dubletten entstehen.',
};

const EMPTY_FORM = {
  link_type: 'personal' as LinkType,
  label: '',
  internal_note: '',
  campaign_key: '',
  source: '',
  terms_template_id: '',
  fee_percentage: '',
  max_uses: '',
  expires_at: '',
  language: null as LanguageCode | null,
  allow_freemail: false,
  company_name: '',
  company_domain: '',
  industry: '',
  location: '',
  contact_name: '',
  contact_email: '',
  contact_role: '',
  seed_title: '',
  seed_text: '',
  contract_type: 'full-time',
  send_to: '',
  message: '',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LinkZeile = Record<string, any>;

const statusVon = (l: LinkZeile): Reiter =>
  l.revoked_at ? 'abgeschaltet' : l.expires_at && new Date(l.expires_at) < new Date() ? 'abgelaufen' : 'aktiv';
const tag = (iso: string) => format(new Date(iso), 'dd.MM.yyyy', { locale: de });
const quote = (l: LinkZeile) => {
  const starts = Number(l.started ?? 0);
  return starts > 0 ? `${Math.round((Number(l.submitted ?? 0) / starts) * 100)} %` : '–';
};

/** Für wen der Link vorbelegt ist: Firma und Ansprechpartner aus intake_links.prefill. */
function useFuer() {
  return useQuery({
    // Unter 'admin-intake-links', damit Anlegen, Erneuern und Abschalten diese Abfrage mit auffrischen.
    queryKey: ['admin-intake-links', 'fuer'],
    queryFn: async () => {
      const { data, error } = await supabase.from('intake_links').select('id, prefill').order('created_at', { ascending: false }).limit(200);
      if (error) return {} as Record<string, { firma: string | null; kontakt: string | null }>;
      return Object.fromEntries((data ?? []).map((l) => {
        const p = (l.prefill ?? {}) as Record<string, unknown>;
        const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
        return [l.id, { firma: text(p.company_name), kontakt: text(p.contact_name) ?? text(p.contact_email) }];
      }));
    },
    staleTime: 30_000,
    retry: false,
  });
}

export default function AdminIntakeLinks() {
  const { data: links = [], isLoading, error, refetch } = useIntakeLinks();
  const { data: templates = [] } = useTermsTemplates();
  const { data: fuer = {} } = useFuer();
  const action = useLinkAction();
  const frage = useRueckfrage();
  const [params, setParams] = useSearchParams();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  /** Quelle auch bei persönlichen Links zeigen, wenn sie über die Adresse vorbelegt wurde. */
  const [quelleZeigen, setQuelleZeigen] = useState(false);
  const [created, setCreated] = useState<{ url: string; emailSent: boolean | null; warning?: string | null } | null>(null);
  /** Der zuletzt angezeigte oder erneuerte Link, direkt in der Zeile. */
  const [shown, setShown] = useState<{ id: string; url: string; rotated: boolean } | null>(null);
  /** Wurde der frisch erzeugte Link kopiert? Steuert die Rückfrage beim Schließen. */
  const [copiedOnce, setCopiedOnce] = useState(false);
  /**
   * Setzt sich, wenn Anzeigen oder Erneuern am Backend scheitert.
   *
   * Beides braucht die Migration 20260901190000 und die neue Fassung von
   * intake-link-admin. Ohne sie tun die Menüpunkte nichts — und ein Toast, der
   * nach drei Sekunden weg ist, erklärt das niemandem. Deshalb ein stehender
   * Hinweis über der Tabelle und gesperrte Menüpunkte. Der Hinweis selbst
   * spricht Klartext statt Datei- und Funktionsnamen (10.12.2026).
   */
  const [backendOutdated, setBackendOutdated] = useState<string | null>(null);
  /** Offenes Panel (Klick auf eine Zeile) */
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [reiter, setReiter] = useState<Reiter>('aktiv');
  const [suche, setSuche] = useState('');

  // ?neu=1&firma=…&kontakt=…&email=…&position=…&quelle=… → Dialog mit Vorbelegung öffnen, Parameter danach entfernen
  useEffect(() => {
    if (params.get('neu') !== '1') return;
    const wert = (k: string, max = 300) => (params.get(k) ?? '').trim().slice(0, max);
    const firma = wert('firma');
    const kontakt = wert('kontakt');
    const quelle = wert('quelle', 60);
    setCreated(null);
    setCopiedOnce(false);
    setForm({
      ...EMPTY_FORM,
      label: [firma, kontakt].filter(Boolean).join(' · ').slice(0, 160),
      company_name: firma,
      contact_name: kontakt,
      contact_email: wert('email'),
      seed_title: wert('position'),
      source: quelle,
    });
    setQuelleZeigen(Boolean(quelle));
    setOpen(true);
    const n = new URLSearchParams(params);
    VORBELEGUNG.forEach((k) => n.delete(k));
    setParams(n, { replace: true });
  }, [params, setParams]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === form.terms_template_id) ?? templates.find((t) => t.is_active),
    [templates, form.terms_template_id],
  );

  const set = (patch: Partial<typeof EMPTY_FORM>) => setForm((f) => ({ ...f, ...patch }));

  const stats = useMemo(() => {
    const zahl: Record<Reiter, number> = { aktiv: 0, abgelaufen: 0, abgeschaltet: 0 };
    for (const l of links) zahl[statusVon(l)] += 1;
    const submitted = links.reduce((sum, l) => sum + Number(l.submitted ?? 0), 0);
    const started = links.reduce((sum, l) => sum + Number(l.started ?? 0), 0);
    return { zahl, started, submitted };
  }, [links]);

  const sichtbar = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return links.filter((l) => statusVon(l) === reiter && (!s
      || [l.label, fuer[l.link_id]?.firma, fuer[l.link_id]?.kontakt].some((x) => typeof x === 'string' && x.toLowerCase().includes(s))));
  }, [links, reiter, suche, fuer]);

  const submit = async () => {
    try {
      const res = await action.mutateAsync({
        action: 'create',
        link_type: form.link_type,
        label: form.label,
        internal_note: form.internal_note || undefined,
        campaign_key: form.campaign_key || undefined,
        source: form.source || undefined,
        terms_template_id: form.terms_template_id || undefined,
        fee_percentage: form.fee_percentage ? Number(form.fee_percentage) : undefined,
        max_uses: form.max_uses ? Number(form.max_uses) : undefined,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : undefined,
        allow_freemail: form.allow_freemail,
        language: form.language ?? undefined,
        send_to: form.send_to || undefined,
        message: form.message || undefined,
        prefill:
          form.link_type === 'public'
            ? { seed_title: form.seed_title || undefined, contract_type: form.contract_type }
            : {
                company_name: form.company_name || undefined,
                company_domain: form.company_domain || undefined,
                industry: form.industry || undefined,
                location: form.location || undefined,
                contact_name: form.contact_name || undefined,
                contact_email: form.contact_email || undefined,
                contact_role: form.contact_role || undefined,
                seed_title: form.seed_title || undefined,
                seed_text: form.seed_text || undefined,
                contract_type: form.contract_type,
              },
      });
      setCreated({
        url: res.url as string,
        emailSent: (res.email_sent ?? null) as boolean | null,
        warning: (res.warning ?? null) as string | null,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Der Link konnte nicht angelegt werden.');
    }
  };

  const copy = async (url: string) => {
    if (await copyText(url)) {
      setCopiedOnce(true);
      toast.success('Link kopiert.');
      return true;
    }
    // Zwischenablage gesperrt (z. B. eingebetteter Browser): Feld markieren, Tasten nennen.
    // Das sichtbare Feld nehmen (Tabelle und Handy-Karte tragen es beide; der Dialog liegt zuletzt im Dokument).
    const field = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-copy-field]'))
      .filter((el) => el.offsetParent !== null).pop();
    field?.focus();
    field?.select();
    toast.message(`Link ist markiert – mit ${copyShortcut()} kopieren.`);
    return false;
  };

  /** Fehler, die bedeuten "das Backend ist älter als die Oberfläche". */
  const looksUndeployed = (message: string) =>
    /unbekannte aktion|not deployed|nicht erreichbar|42703|token_encrypted|schema cache|column .* does not exist/i
      .test(message);

  /**
   * Link erneut anzeigen.
   *
   * Möglich, seit der Token verschlüsselt statt gehasht abgelegt wird. Vorher
   * war er nach dem Schließen des Anlegen-Dialogs endgültig weg — die
   * Sicherheitsmaßnahme war an der falschen Stelle: der Link trägt nur die
   * Vorbelegung, die vertraulichen Angaben hängen am Entwurfs-Token.
   */
  const reveal = async (id: string) => {
    try {
      const res = await action.mutateAsync({ action: 'reveal', link_id: id });
      setShown({ id, url: res.url as string, rotated: false });
      await copy(res.url as string);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Der Link konnte nicht angezeigt werden.';
      if (looksUndeployed(message)) setBackendOutdated(message);
      else toast.error(message);
    }
  };

  /**
   * Neuer Token auf denselben Link; der alte wird sofort ungültig.
   * Erst nach der Rückfrage. Das Versprechen erfüllt sich mit dem neuen Link;
   * bei „Abbrechen“ bleibt es offen, und es passiert nichts.
   */
  const rotate = (id: string, label: string): Promise<string | null> =>
    new Promise((resolve) => frage.stelle({
      titel: 'Neuen Link erzeugen?',
      text: `Für „${label}“ entsteht ein neuer Link. Der bisherige wird sofort ungültig. Bereits begonnene Aufnahmen bleiben erhalten – sie hängen an einem eigenen Zugang.`,
      knopf: 'Neuen Link erzeugen',
      los: () => { void rotateNow(id).then(resolve); },
    }));

  const rotateNow = async (id: string): Promise<string | null> => {
    try {
      const res = await action.mutateAsync({ action: 'rotate', link_id: id });
      setShown({ id, url: res.url as string, rotated: true });
      await copy(res.url as string);
      return res.url as string;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Der Link konnte nicht erneuert werden.';
      if (looksUndeployed(message)) setBackendOutdated(message);
      else toast.error(message);
      return null;
    }
  };

  /** Deaktivieren und wieder aktivieren, beides erst nach der Rückfrage. */
  const toggle = (id: string, revoked: boolean): Promise<void> => {
    const label = links.find((l) => l.link_id === id)?.label;
    const name = label ? `„${label}“` : 'Der Link';
    return new Promise((resolve) => frage.stelle(revoked
      ? {
          titel: 'Link wieder aktivieren?',
          text: `${name} funktioniert dann wieder: Wer ihn hat, kann darüber eine Position aufnehmen.`,
          knopf: 'Wieder aktivieren',
          los: () => { void toggleNow(id, revoked).then(resolve); },
        }
      : {
          titel: 'Link deaktivieren?',
          text: `${name} funktioniert dann nicht mehr: Wer ihn aufruft, kann keine neue Aufnahme beginnen. Bereits begonnene Aufnahmen laufen weiter. Du kannst ihn später wieder aktivieren.`,
          knopf: 'Deaktivieren',
          los: () => { void toggleNow(id, revoked).then(resolve); },
        }));
  };

  const toggleNow = async (id: string, revoked: boolean) => {
    try {
      await action.mutateAsync({ action: revoked ? 'reactivate' : 'revoke', link_id: id });
      toast.success(revoked ? 'Link wieder aktiv.' : 'Link deaktiviert.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Fehlgeschlagen.');
    }
  };

  const close = (force = false) => {
    // Der Klartext-Token verlässt den Server genau einmal. Wer hier ohne
    // Kopieren schließt, kommt an den Link nicht mehr heran — solange die
    // Anzeigen-Funktion nicht deployt ist, endgültig nicht. Genau das ist
    // dreimal passiert, deshalb die Rückfrage.
    // Nur wenn der Link wirklich nicht wieder anzeigbar ist (kein ENCRYPTION_KEY)
    if (!force && created && !copiedOnce && created.warning) {
      const ok = window.confirm(
        'Du hast den Link noch nicht kopiert.\n\n' +
        'Er wird nicht erneut angezeigt. Trotzdem schließen?',
      );
      if (!ok) return;
    }
    setOpen(false);
    setCreated(null);
    setCopiedOnce(false);
    setForm(EMPTY_FORM);
    setQuelleZeigen(false);
  };

  const neu = () => { setForm(EMPTY_FORM); setQuelleZeigen(false); setCreated(null); setOpen(true); };

  /** Zeilenmenü, unverändert: kopieren, neu erzeugen, deaktivieren / wieder aktivieren. */
  const menue = (l: LinkZeile) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-11 w-11 md:h-8 md:w-8" aria-label={`Aktionen für ${l.label}`}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {l.can_reveal && (
          <DropdownMenuItem disabled={Boolean(backendOutdated)} onClick={() => reveal(l.link_id)}>
            <Copy className="mr-2 h-4 w-4" /> Link kopieren
          </DropdownMenuItem>
        )}
        <DropdownMenuItem disabled={Boolean(backendOutdated)} onClick={() => rotate(l.link_id, l.label)}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {backendOutdated
            ? 'Erneuern — noch nicht eingerichtet'
            : l.can_reveal
            ? 'Neuen Link erzeugen'
            : 'Link erzeugen (alter wird ungültig)'}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => toggle(l.link_id, Boolean(l.revoked_at))}>
          <Power className="mr-2 h-4 w-4" />
          {l.revoked_at ? 'Wieder aktivieren' : 'Deaktivieren'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  /** Unterzeile des Links: Typ, Sprache, Kampagne, Quelle, angelegt, erneuert. */
  const unterzeile = (l: LinkZeile) => (
    <>
      {TYP_NAME[l.link_type] ?? l.link_type}
      {l.language && <> · <LanguageTag code={l.language} className="inline-flex items-center gap-1 align-middle" /></>}
      {l.campaign_key && <> · Kampagne {l.campaign_key}</>}
      {l.source && <> · {l.source}</>}
      {' · '}angelegt {tag(l.created_at)}
      {l.token_rotated_at && <> · erneuert {tag(l.token_rotated_at)}</>}
    </>
  );

  /** Der eben angezeigte oder erneuerte Link, direkt beim Eintrag. */
  const gezeigt = (l: LinkZeile) => shown?.id === l.link_id && (
    <div className="mt-2 max-w-md space-y-1" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-2">
        <Input readOnly data-copy-field value={shown.url} className="h-10 font-mono text-xs md:h-8" onFocus={(e) => e.currentTarget.select()} />
        <Button size="sm" variant="outline" className="min-h-11 shrink-0 gap-1.5 md:h-8 md:min-h-0" onClick={() => copy(shown.url)}>
          <Copy className="h-3.5 w-3.5" /> Kopieren
        </Button>
      </div>
      <LanguageAddresses url={shown.url} onCopy={copy} />
      {shown.rotated && <p className="text-xs text-muted-foreground">Der bisherige Link ist ab sofort ungültig.</p>}
    </div>
  );

  const weg = (l: LinkZeile) => `${l.opened ?? 0} → ${l.started ?? 0} → ${l.verified ?? 0} → ${l.submitted ?? 0}`;
  const wegText = (l: LinkZeile) => `${l.opened ?? 0} Aufrufe, ${l.started ?? 0} Starts, ${l.verified ?? 0} verifiziert, ${l.submitted ?? 0} Anfragen`;
  const fuerText = (l: LinkZeile) => {
    const f = fuer[l.link_id];
    return f?.firma || f?.kontakt ? [f.firma, f.kontakt].filter(Boolean).join(' · ') : null;
  };

  const satz = links.length
    ? `${stats.zahl.aktiv} ${stats.zahl.aktiv === 1 ? 'aktiver Link' : 'aktive Links'}, bisher ${stats.started} begonnene ${stats.started === 1 ? 'Aufnahme' : 'Aufnahmen'} und ${stats.submitted} ${stats.submitted === 1 ? 'Beauftragungsanfrage' : 'Beauftragungsanfragen'}.`
    : 'Über diese Links nehmen Unternehmen eine Position auf, ohne Registrierung.';

  return (
    <DashboardLayout>
      <div className="w-full space-y-6">
        <SeitenKopf
          titel="Aufnahme-Links"
          satz={satz}
          aktion={<Button onClick={neu} className="min-h-11 gap-2 md:min-h-0"><Plus className="h-4 w-4" /> Neuer Link</Button>}
        />

        {backendOutdated && (
          <div className="space-y-1.5 rounded-xl border bg-card p-4 text-sm">
            <p className="font-medium">Anzeigen und Erneuern sind in dieser Datenbank noch nicht eingerichtet.</p>
            <p className="text-muted-foreground">
              Bis dahin: über „Neuer Link“ anlegen und den Link <strong>sofort kopieren</strong> —
              er wird nur einmal angezeigt. Bestehende Links lassen sich deaktivieren.
            </p>
            <p className="text-xs text-muted-foreground">Technische Meldung: {backendOutdated}</p>
          </div>
        )}

        <section className="space-y-3">
          <Werkzeuge>
            <Tabs value={reiter} onValueChange={(v) => setReiter(v as Reiter)}>
              <TabsList>
                {REITER.map((r) => (
                  <TabsTrigger key={r.wert} value={r.wert} className="gap-1.5">
                    {r.name}
                    {links.length > 0 && <span className="tabular-nums text-xs text-muted-foreground">{stats.zahl[r.wert]}</span>}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Suche wert={suche} setze={setSuche} platzhalter="Bezeichnung oder Firma suchen" />
          </Werkzeuge>

          {isLoading ? (
            <LadeZeilen />
          ) : error ? (
            <FehlerZeile text="Die Links konnten nicht geladen werden." nochmal={() => void refetch()} />
          ) : links.length === 0 ? (
            <LeerZeile>Noch kein Link angelegt. Beginne mit einem persönlichen Link für ein Unternehmen, das du bereits kennst.</LeerZeile>
          ) : sichtbar.length === 0 ? (
            <LeerZeile>
              {suche.trim() ? 'Kein Link passt zur Suche.'
                : reiter === 'aktiv' ? 'Kein aktiver Link. Leg über „Neuer Link“ einen an.'
                : reiter === 'abgelaufen' ? 'Kein abgelaufener Link.' : 'Kein abgeschalteter Link.'}
            </LeerZeile>
          ) : (
            <>
              <div className={tabelleKlasse}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className={thKlasse}>Link</th>
                      <th className={thKlasse}>Für</th>
                      <th className={thKlasse} title="Aufrufe → Starts → verifiziert → Anfragen">Weg</th>
                      <th className={cn(thKlasse, 'text-right')}>Quote</th>
                      <th className={thKlasse}>Status</th>
                      <th className={cn(thKlasse, 'w-10')}><span className="sr-only">Aktionen</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sichtbar.map((l) => {
                      const status = STATUS[statusVon(l)];
                      const f = fuerText(l);
                      return (
                        <tr key={l.link_id} onClick={() => setSelectedLink(l.link_id)}
                          className={cn('cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40', selectedLink === l.link_id && 'bg-muted/50')}>
                          <td className={cn(tdKlasse, 'max-w-[22rem]')}>
                            <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedLink(l.link_id); }}
                              className="block max-w-full truncate text-left font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              {l.label}
                            </button>
                            <div className="text-xs text-muted-foreground">{unterzeile(l)}</div>
                            {gezeigt(l)}
                          </td>
                          <td className={cn(tdKlasse, 'max-w-[14rem]')}>
                            {f ? <span className="block truncate">{f}</span> : <span className="text-muted-foreground">{l.link_type === 'personal' ? '–' : 'alle'}</span>}
                          </td>
                          <td className={cn(tdKlasse, 'whitespace-nowrap tabular-nums')} title={wegText(l)}>
                            <span className="sr-only">{wegText(l)}</span>
                            <span aria-hidden>{weg(l)}</span>
                          </td>
                          <td className={cn(tdKlasse, 'text-right tabular-nums')}>{quote(l)}</td>
                          <td className={tdKlasse}><Etikett ton={status.ton}>{status.text}</Etikett></td>
                          <td className={cn(tdKlasse, 'py-1')} onClick={(e) => e.stopPropagation()}>{menue(l)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2 md:hidden">
                {sichtbar.map((l) => {
                  const status = STATUS[statusVon(l)];
                  const f = fuerText(l);
                  return (
                    <div key={l.link_id} className="space-y-1.5 rounded-xl border bg-card p-3 text-sm">
                      <div className="flex items-start gap-2">
                        <button type="button" onClick={() => setSelectedLink(l.link_id)} className="min-h-11 min-w-0 flex-1 text-left">
                          <span className="block truncate font-medium">{l.label}</span>
                          <span className="block break-words text-xs text-muted-foreground">{unterzeile(l)}</span>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <Etikett ton={status.ton}>{status.text}</Etikett>
                          {menue(l)}
                        </div>
                      </div>
                      {f && <p className="break-words">Für {f}</p>}
                      <p className="text-xs tabular-nums text-muted-foreground">{wegText(l)} · Quote {quote(l)}</p>
                      {gezeigt(l)}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <Fussnote>
            Über diese Links nehmen Unternehmen eine Position auf, ohne Registrierung. Weg: Aufrufe → Starts → E-Mail
            verifiziert → Beauftragungsanfragen; Quote = Anfragen geteilt durch Starts. Der Link selbst enthält keine
            vertraulichen Daten — nur die Vorbelegung. Deshalb lässt er sich über das Zeilenmenü jederzeit erneut kopieren.
            Was ein Unternehmen eingibt, hängt dagegen an einem eigenen Zugang je Aufnahme, wird nur als Hashwert gespeichert
            und ist einzeln entziehbar.
          </Fussnote>
        </section>
      </div>

      {/* ---- Anlegen ------------------------------------------------------ */}
      <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : close())}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {created ? (
            <>
              <DialogHeader>
                <DialogTitle>Link angelegt</DialogTitle>
                <DialogDescription>
                  {created.warning
                    ? 'Kopier ihn jetzt. Er wird nicht noch einmal angezeigt — gespeichert ist nur sein Hashwert.'
                    : 'Du kannst ihn jederzeit wieder anzeigen und per Mail senden: Klick auf die Zeile in der Liste.'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Input readOnly data-copy-field value={created.url} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                  <Button onClick={() => copy(created.url)} className="shrink-0 gap-2">
                    <Copy className="h-4 w-4" /> Kopieren
                  </Button>
                </div>
                <LanguageAddresses url={created.url} onCopy={copy} />
                {created.warning && (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs">{created.warning}</AlertDescription>
                  </Alert>
                )}
                {created.emailSent === true && (
                  <Alert>
                    <Check className="h-4 w-4" />
                    <AlertDescription className="text-xs">Einladung wurde versendet.</AlertDescription>
                  </Alert>
                )}
                {created.emailSent === false && (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs">
                      Der Link ist angelegt, die Einladungsmail konnte aber nicht zugestellt werden.
                      Bitte den Link manuell versenden.
                    </AlertDescription>
                  </Alert>
                )}
              </div>
              <DialogFooter>
                {!copiedOnce && created.warning && (
                  <span className="mr-auto self-center text-xs font-medium">Noch nicht kopiert</span>
                )}
                <Button onClick={() => close()} variant={copiedOnce || !created.warning ? 'default' : 'outline'}>
                  {copiedOnce || !created.warning ? 'Fertig' : 'Ohne Kopieren schließen'}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Neuer Aufnahme-Link</DialogTitle>
                <DialogDescription>{TYPE_HELP[form.link_type]}</DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Typ</Label>
                    <Select value={form.link_type} onValueChange={(v) => set({ link_type: v as LinkType })}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="personal">Persönlich</SelectItem>
                        <SelectItem value="campaign">Kampagne</SelectItem>
                        <SelectItem value="public">Öffentlich</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Field label="Bezeichnung (intern)" value={form.label} onChange={(v) => set({ label: v })}
                    placeholder="z. B. Müller GmbH · Frau Weber" />
                </div>

                {form.link_type !== 'public' && (
                  <div className="rounded-xl border p-4">
                    <p className="mb-3 text-sm font-semibold">Vorbelegung</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Firmenname" value={form.company_name} onChange={(v) => set({ company_name: v })} />
                      <Field label="Domain" value={form.company_domain} onChange={(v) => set({ company_domain: v })}
                        placeholder="muster-gmbh.de" />
                      <Field label="Branche" value={form.industry} onChange={(v) => set({ industry: v })} />
                      <Field label="Standort" value={form.location} onChange={(v) => set({ location: v })} />
                      {form.link_type === 'personal' && (
                        <>
                          <Field label="Ansprechpartner" value={form.contact_name} onChange={(v) => set({ contact_name: v })} />
                          <Field label="E-Mail" value={form.contact_email} onChange={(v) => set({ contact_email: v })} />
                          <Field label="Funktion" value={form.contact_role} onChange={(v) => set({ contact_role: v })} />
                        </>
                      )}
                      <Field label="Position (Aufhänger)" value={form.seed_title} onChange={(v) => set({ seed_title: v })}
                        placeholder="z. B. Senior Cloud Architect" />
                    </div>
                    <div className="mt-3">
                      <Label className="text-xs text-muted-foreground">Bekannter Kontext (optional)</Label>
                      <Textarea rows={2} value={form.seed_text} onChange={(e) => set({ seed_text: e.target.value })}
                        className="mt-1" placeholder="Was du über die Vakanz schon weißt — wird als Startpunkt angezeigt." />
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  {form.link_type === 'campaign' && (
                    <Field label="Kampagnenkennung" value={form.campaign_key} onChange={(v) => set({ campaign_key: v })}
                      placeholder="q4-linkedin" />
                  )}
                  {(form.link_type === 'campaign' || quelleZeigen) && (
                    <Field label="Quelle" value={form.source} onChange={(v) => set({ source: v })}
                      placeholder="linkedin, partner, messe" />
                  )}
                  <div>
                    <Label className="text-xs text-muted-foreground">Konditionsvorlage</Label>
                    <Select
                      value={form.terms_template_id || (templates.find((t) => t.is_active)?.id ?? '')}
                      onValueChange={(v) => set({ terms_template_id: v })}
                    >
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Standardvorlage" /></SelectTrigger>
                      <SelectContent>
                        {templates.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.label} (v{t.version}, {t.fee_percentage} %){t.is_active ? ' · aktiv' : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {activeTemplate && (
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Abweichendes Honorar (%)
                        {activeTemplate.min_fee_percentage != null && (
                          <> · erlaubt {activeTemplate.min_fee_percentage}–{activeTemplate.max_fee_percentage}</>
                        )}
                      </Label>
                      <Input type="number" step="0.5" value={form.fee_percentage} className="mt-1"
                        placeholder={String(activeTemplate.fee_percentage)}
                        onChange={(e) => set({ fee_percentage: e.target.value })} />
                    </div>
                  )}
                  <Field label="Maximale Nutzungen" value={form.max_uses} onChange={(v) => set({ max_uses: v })}
                    placeholder="leer = unbegrenzt" type="number" />
                  <Field label="Gültig bis" value={form.expires_at} onChange={(v) => set({ expires_at: v })} type="date" />
                </div>

                <div>
                  <Label htmlFor="link-language" className="text-xs text-muted-foreground">Sprache</Label>
                  <LanguagePicker id="link-language" className="mt-1" allowAuto value={form.language} onChange={(language) => set({ language })} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Startsprache der Aufnahme und der Mails dazu. „Automatisch“ richtet sich nach dem Browser des Besuchers.
                    Der Kunde kann jederzeit wechseln.
                  </p>
                </div>

                {form.link_type === 'public' && (
                  <label className="flex items-center gap-3 rounded-xl border p-3">
                    <Switch checked={form.allow_freemail} onCheckedChange={(v) => set({ allow_freemail: v })} />
                    <span className="text-sm">
                      Private E-Mail-Adressen zulassen
                      <span className="block text-xs text-muted-foreground">
                        Standard ist Ablehnung. Ohne Firmendomain lässt sich das Unternehmen nicht
                        zuordnen und es entstehen Dubletten.
                      </span>
                    </span>
                  </label>
                )}

                {form.link_type === 'personal' && (
                  <div className="rounded-xl border p-4">
                    <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
                      <Send className="h-3.5 w-3.5" aria-hidden /> Direkt versenden (optional)
                    </p>
                    <Field label="An" value={form.send_to} onChange={(v) => set({ send_to: v })}
                      placeholder={form.contact_email || 'name@unternehmen.de'} />
                    <div className="mt-3">
                      <Label className="text-xs text-muted-foreground">Persönliche Nachricht</Label>
                      <Textarea rows={3} value={form.message} onChange={(e) => set({ message: e.target.value })}
                        className="mt-1" placeholder="Ohne Text versenden wir unsere Standardeinladung." />
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => close(true)}>Abbrechen</Button>
                <Button onClick={submit} disabled={action.isPending || form.label.trim().length < 3} className="gap-2">
                  {action.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Link erzeugen
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      <IntakeLinkPanel
        linkId={selectedLink}
        onClose={() => setSelectedLink(null)}
        onRotate={rotate}
        onToggle={toggle}
      />
      {frage.dialog}
    </DashboardLayout>
  );
}

function Field({
  label, value, onChange, placeholder, type = 'text',
}: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input type={type} value={value} placeholder={placeholder} className="mt-1"
        onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** Derselbe Link mit festem Sprachzusatz, z. B. für einen schwedischen LinkedIn-Beitrag. */
function LanguageAddresses({ url, onCopy }: { url: string; onCopy: (url: string) => void }) {
  const withLang = (code: string) => {
    try { const u = new URL(url); u.searchParams.set('lang', code); return u.toString(); } catch { return `${url}?lang=${code}`; }
  };
  return (
    <div className="mt-2 max-w-md" onClick={(e) => e.stopPropagation()}>
      <p className="text-xs text-muted-foreground">Mit festem Sprachzusatz kopieren:</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {availableLanguages().map((l) => (
          <Button key={l.code} type="button" size="sm" variant="outline" className="h-9 gap-1.5 px-2 text-xs md:h-7" onClick={() => onCopy(withLang(l.code))}>
            <Flag code={l.flag} /> {l.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
