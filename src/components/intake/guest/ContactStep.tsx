import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { M3Kopf } from './m3';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { isFreemailAddress, isPlausibleEmail } from '@/lib/domain';
import { Info, Building2, User, ArrowRight, Check, Loader2, UserRound } from 'lucide-react';
import { isFailure, type GuestDraft } from '@/hooks/useGuestIntake';
import {
  fehlendeFirmenangaben, hatRechtsform,
} from '../../../../supabase/functions/_shared/firma-pflicht';

/**
 * Kontakt und Unternehmen.
 *
 * Zwei Blöcke statt eines langen Formulars: die Kontaktangaben brauchen wir,
 * um zu antworten, die Firmenangaben stehen später im Vertrag.
 *
 * Firmierung und Anschrift sind seit 25.09.2026 PFLICHT. Vorher hieß es hier
 * „kann später ergänzt werden“, während die Firmenprüfung ohne sie den Vertrag
 * anhielt -- der Kunde erfuhr davon nichts und konnte den Vertrag weder öffnen
 * noch weiterleiten (Live-Test mit ASMPT, 24.09.2026). Damit das nicht zum
 * Nachschlagen zwingt, holt der Impressum-Leser die Anschrift von der Domain
 * der E-Mail-Adresse und schlägt sie vor; ein Firmenname mit Rechtsform zählt
 * als Firmierung (_shared/firma-pflicht.ts, dieselbe Regel wie die Prüfung).
 */

type Anreicherung = {
  legal_name?: string; street?: string; postal_code?: string; city?: string;
  registration_number?: string; vat_id?: string;
};

interface Props {
  draft: GuestDraft;
  freemailBlocked: boolean;
  onChange: (patch: Record<string, unknown>) => void;
  onNext: () => void;
  /** Impressum-Leser: Firmierung, Anschrift, Register von der Firmendomain. */
  onEnrich?: (domain?: string) => Promise<Anreicherung | { reason: string; message: string }>;
  /** Seit 26.11.2026 wird die Adresse am Anfang bestätigt: dann steht hier nur noch „bestätigt“. */
  verifiedEmail?: string | null;
}

const REQUIRED = ['contact_name', 'contact_email', 'company_name'] as const;

/** Sind Kontakt und Firmendaten so weit, dass der Schritt „Kontakt“ weitergehen würde? */
export function kontaktVollstaendig(draft: Record<string, unknown> | object): boolean {
  const werte = Object.fromEntries(
    Object.entries(draft as Record<string, unknown>).map(([k, v]) => [k, v == null ? '' : String(v)]),
  ) as Record<string, string>;
  if (REQUIRED.some((k) => !String(werte[k] ?? '').trim())) return false;
  return fehlendeFirmenangaben(werte).length === 0;
}

/** „Wie sind Sie auf uns gekommen?“ – freiwillig, ein Klick (24.11.2026). Gleiche Liste wie in intake-draft. */
const HERKUNFT = ['linkedin', 'google', 'empfehlung', 'nachricht', 'veranstaltung', 'ki', 'sonstiges'] as const;

export function ContactStep({ draft, freemailBlocked, onChange, onNext, onEnrich, verifiedEmail }: Props) {
  const { t } = useTranslation('clientFunnel');
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  /**
   * Eingaben leben lokal, nicht am gespeicherten Entwurf.
   *
   * Der Entwurf kommt erst nach dem gebündelten Autosave zurück (1,2 s nach der
   * letzten Eingabe). Hinge das Feld direkt daran, spränge es bei jedem
   * Tastenanschlag auf den vorigen Wert zurück — das Formular wäre unbenutzbar.
   * Der Entwurf bleibt die Wahrheit auf dem Server; hier steht die Wahrheit im
   * Feld, solange jemand tippt.
   */
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      [...REQUIRED, 'contact_role', 'contact_phone', 'company_legal_name', 'company_website',
       'company_industry', 'company_street', 'company_postal_code', 'company_city',
       'company_vat_id', 'company_registration_number']
        .map((k) => [k, String((draft as unknown as Record<string, unknown>)[k] ?? '')]),
    ),
  );

  // Wechselt der Entwurf (weitergeleiteter Zugang, anderer Token), wird neu
  // aufgesetzt — aber nicht bei jedem Autosave-Rücklauf.
  const seededFor = useRef(draft.id);
  useEffect(() => {
    if (seededFor.current === draft.id) return;
    seededFor.current = draft.id;
    setValues(
      Object.fromEntries(
        Object.keys(values).map((k) => [k, String((draft as unknown as Record<string, unknown>)[k] ?? '')]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.id]);

  const update = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    onChange({ [key]: value });
  };

  // Herkunft: ein Klick wählt, ein zweiter Klick nimmt die Wahl zurück.
  const [herkunft, setHerkunft] = useState(draft.herkunft ?? '');
  const [herkunftVon, setHerkunftVon] = useState(draft.herkunft_von ?? '');
  const waehleHerkunft = (wert: string) => {
    const neu = herkunft === wert ? '' : wert;
    setHerkunft(neu);
    onChange({ herkunft: neu || null });
  };

  const email = values.contact_email ?? '';
  const emailInvalid = Boolean(email) && !isPlausibleEmail(email);
  const freemail = Boolean(email) && isPlausibleEmail(email) && isFreemailAddress(email);
  const freemailRejected = freemail && freemailBlocked;

  const missing = [
    ...REQUIRED.filter((k) => !String(values[k] ?? '').trim()),
    ...(String(values.company_name ?? '').trim() ? fehlendeFirmenangaben(values) : []),
  ];
  const canProceed = missing.length === 0 && !emailInvalid && !freemailRejected;

  // ---- Die Firma aus der E-Mail-Adresse -----------------------------------
  const domain = !emailInvalid && !freemail && email.includes('@')
    ? email.split('@')[1].trim().toLowerCase() : '';
  const rechtsformImNamen = hatRechtsform(values.company_name) && !String(values.company_legal_name ?? '').trim();

  /** Eine Suche je Domain; der Kunde soll nicht zweimal gefragt werden. */
  const gesucht = useRef<string | null>(null);
  const [impressum, setImpressum] = useState<
    { stand: 'aus' } | { stand: 'laeuft' } | { stand: 'nichts' } | { stand: 'gefunden'; daten: Anreicherung }
  >({ stand: 'aus' });
  const anschriftLeer = ['company_street', 'company_postal_code', 'company_city']
    .every((k) => !String(values[k] ?? '').trim());

  const sucheImpressum = async () => {
    if (!onEnrich || !domain || gesucht.current === domain || !anschriftLeer) return;
    gesucht.current = domain;
    setImpressum({ stand: 'laeuft' });
    const res = await onEnrich(domain);
    if (isFailure(res)) { setImpressum({ stand: 'nichts' }); return; }
    const d = res as Anreicherung;
    const hatAnschrift = [d.street, d.postal_code, d.city].some((x) => String(x ?? '').trim());
    setImpressum(hatAnschrift ? { stand: 'gefunden', daten: d } : { stand: 'nichts' });
  };

  const uebernehmen = (d: Anreicherung) => {
    const patch: Record<string, string> = {};
    const setz = (key: string, v?: string) => { if (String(v ?? '').trim()) patch[key] = String(v).trim(); };
    setz('company_legal_name', d.legal_name);
    setz('company_street', d.street);
    setz('company_postal_code', d.postal_code);
    setz('company_city', d.city);
    setz('company_registration_number', d.registration_number);
    setz('company_vat_id', d.vat_id);
    setValues((v) => ({ ...v, ...patch }));
    onChange(patch);
    setImpressum({ stand: 'aus' });
  };

  /** Beim Verlassen des E-Mail-Felds: Website ableiten, Impressum lesen. */
  const nachEmail = () => {
    setTouched((t) => ({ ...t, contact_email: true }));
    if (!domain) return;
    if (!String(values.company_website ?? '').trim()) update('company_website', domain);
    void sucheImpressum();
  };

  // Kommt der Kunde mit schon eingetragener E-Mail zurück, gleich nachsehen.
  useEffect(() => {
    if (domain && anschriftLeer) void sucheImpressum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const field = (
    key: string,
    label: string,
    opts: { required?: boolean; type?: string; placeholder?: string; hint?: string; span?: boolean } = {},
  ) => {
    const value = values[key] ?? '';
    const showError = opts.required && touched[key] && !value.trim();
    return (
      <div className={opts.span ? 'sm:col-span-2' : undefined}>
        <Label htmlFor={key} className="text-xs text-muted-foreground">
          {label} {opts.required && <span className="text-muted-foreground">*</span>}
        </Label>
        <Input
          id={key}
          type={opts.type ?? 'text'}
          value={value}
          placeholder={opts.placeholder}
          onChange={(e) => update(key, e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, [key]: true }))}
          className="mt-1.5 h-11"
          aria-invalid={showError || undefined}
        />
        {opts.hint && <p className="mt-1 text-[11px] text-muted-foreground">{opts.hint}</p>}
      </div>
    );
  };

  return (
    /* Stil M3 (26.11.2026): Kopf mittig, zwei Gruppen ohne Karten, graue Felder, Weiter über die volle Breite. */
    <div className="space-y-6">
      <M3Kopf icon={UserRound} titel={t('contact.title')} lead={t('contact.lead')} />

      <section className="space-y-4">
          <p className="text-[15px] font-semibold tracking-tight">{t('contact.person')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('contact_name', t('contact.name'), { required: true, placeholder: t('common.namePlaceholder') })}
            {field('contact_role', t('contact.role'), { placeholder: t('contact.rolePlaceholder') })}
            <div className="sm:col-span-2">
              <Label htmlFor="contact_email" className="text-xs text-muted-foreground">
                {t('common.businessEmail')} <span className="text-muted-foreground">*</span>
              </Label>
              <Input
                id="contact_email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                placeholder={t('common.emailPlaceholder')}
                onChange={(e) => update('contact_email', e.target.value)}
                onBlur={nachEmail}
                className="mt-1.5 h-11"
                aria-invalid={emailInvalid || freemailRejected || undefined}
              />
              {emailInvalid && (
                <p className="mt-1 text-[11px] text-destructive">{t('contact.emailInvalid')}</p>
              )}
              {freemailRejected && (
                <p className="mt-1 text-[11px] text-destructive">
                  {t('contact.freemailRejected')}
                </p>
              )}
              {freemail && !freemailRejected && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {t('contact.freemailHint')}
                </p>
              )}
              {verifiedEmail && email.trim().toLowerCase() === verifiedEmail.trim().toLowerCase() ? (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Check className="h-3 w-3" /> {t('verify.confirmedTitle')}
                </p>
              ) : !emailInvalid && !freemail && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {t('contact.codeHint')}
                </p>
              )}
            </div>
            {field('contact_phone', t('contact.phone'), { placeholder: t('contact.phonePlaceholder') })}
          </div>
      </section>

      <section className="space-y-4 border-t pt-6">
          <p className="text-[15px] font-semibold tracking-tight">{t('contact.company')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('company_name', t('contact.companyName'), {
              required: true, placeholder: t('contact.companyNamePlaceholder'),
              hint: rechtsformImNamen ? t('contact.legalFormDetected') : undefined,
            })}
            {field('company_legal_name', t('contact.legalName'), {
              required: !rechtsformImNamen,
              placeholder: rechtsformImNamen ? String(values.company_name) : t('contact.legalNamePlaceholder'),
              hint: t('contact.legalNameHint'),
            })}
            {field('company_website', t('contact.website'), {
              placeholder: t('contact.websitePlaceholder'),
              hint: domain && values.company_website === domain ? t('contact.websiteFromEmail') : undefined,
            })}
            {field('company_industry', t('contact.industry'), { placeholder: t('contact.industryPlaceholder') })}

            {impressum.stand === 'laeuft' && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('contact.imprintSearching', { domain })}
              </p>
            )}
            {impressum.stand === 'gefunden' && (
              <div className="rounded-[14px] bg-secondary p-4 text-sm sm:col-span-2">
                <p className="text-xs text-muted-foreground">{t('contact.imprintFound', { domain })}</p>
                {impressum.daten.legal_name && <p className="mt-1 font-medium">{impressum.daten.legal_name}</p>}
                <p className="text-muted-foreground">
                  {[impressum.daten.street, [impressum.daten.postal_code, impressum.daten.city].filter(Boolean).join(' ')]
                    .filter(Boolean).join(', ')}
                </p>
                {(impressum.daten.registration_number || impressum.daten.vat_id) && (
                  <p className="text-xs text-muted-foreground">
                    {[impressum.daten.registration_number, impressum.daten.vat_id ? t('contact.vatWithId', { id: impressum.daten.vat_id }) : '']
                      .filter(Boolean).join(' · ')}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  <Button type="button" size="sm" onClick={() => impressum.stand === 'gefunden' && uebernehmen(impressum.daten)}>
                    {t('contact.imprintAccept')}
                  </Button>
                  <button type="button" className="text-sm text-klick hover:underline" onClick={() => setImpressum({ stand: 'aus' })}>
                    {t('contact.imprintManual')} ›
                  </button>
                </div>
              </div>
            )}
            {impressum.stand === 'nichts' && anschriftLeer && (
              <p className="text-xs text-muted-foreground sm:col-span-2">
                {t('contact.imprintNotFound')}
              </p>
            )}

            {field('company_street', t('contact.street'), { required: true, span: true, placeholder: t('contact.streetPlaceholder') })}
            {field('company_postal_code', t('contact.postalCode'), { required: true })}
            {field('company_city', t('contact.city'), { required: true })}
            {field('company_vat_id', t('contact.vatId'), { placeholder: t('common.optional') })}
            {field('company_registration_number', t('contact.registration'), { placeholder: t('common.optional') })}
          </div>
      </section>

      <section className="space-y-3 border-t pt-6">
          <p className="text-[15px] font-semibold tracking-tight">
            {t('contact.source.title')}{' '}
            <span className="text-xs font-normal text-muted-foreground">{t('contact.source.optional')}</span>
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('contact.source.title')}>
            {HERKUNFT.map((wert) => {
              const an = herkunft === wert;
              return (
                <button
                  key={wert}
                  type="button"
                  aria-pressed={an}
                  onClick={() => waehleHerkunft(wert)}
                  className={
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ' +
                    (an ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted')
                  }
                >
                  {an && <Check className="h-3.5 w-3.5" />}
                  {t(`contact.source.options.${wert}`)}
                </button>
              );
            })}
          </div>
          {herkunft === 'empfehlung' && (
            <div>
              <Label htmlFor="herkunft_von" className="text-xs text-muted-foreground">{t('contact.source.fromWhom')}</Label>
              <Input
                id="herkunft_von"
                value={herkunftVon}
                maxLength={120}
                placeholder={t('contact.source.fromWhomPlaceholder')}
                onChange={(e) => { setHerkunftVon(e.target.value); onChange({ herkunft_von: e.target.value }); }}
                className="mt-1"
              />
            </div>
          )}
      </section>

      <p className="text-center text-xs leading-relaxed text-muted-foreground">{t('contact.anonymityNote')}</p>

      <div className="space-y-2.5 text-center">
        {missing.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {t('common.missing', { fields: missing.map((k) => t(`fieldLabel.${k}`, { defaultValue: k })).join(', ') })}
          </p>
        )}
        <Button size="lg" className="w-full rounded-full" onClick={onNext} disabled={!canProceed}>{t('common.next')}</Button>
      </div>
    </div>
  );
}
