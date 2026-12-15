import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Loader2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  NUMBER_PRESETS, bicValid, billingSettingsApi, exampleNumber, ibanClean, ibanPretty, ibanValid, templateValid, yearly,
  type BillingSettings, type NumberKind,
} from '@/lib/billingSettingsApi';
import { buchhaltungApi, type DocLang, type TaxData } from '@/lib/buchhaltungApi';
import {
  DOC_LANGS, DOC_LANG_NAMES, REGION_LABEL, TOP_COUNTRIES, cleanTaxId, countryName, countryOptions, taxIdSpec, taxRuleFor, taxRuleText,
} from '@/lib/laender';
import { errText } from './ui';

// Rechnung prüfen › Ergänzen (04.12.2026, Marko): Was für die Freigabe fehlt, direkt hier wählen oder eintragen,
// statt über Secrets. Nummernkreis per Klick (eigener Kreis für Matchunt, Anschluss an Lexware, eigenes Muster),
// Bankverbindung als Felder. Speichern prüft die Datenbank noch einmal (IBAN-Prüfziffer, Muster, Sperre).

type Weg = 'matchunt' | 'anschluss' | 'eigen';
const KIND_LABEL: Record<NumberKind, string> = { invoice: 'Rechnungen', credit_note: 'Gutschriften', cancellation: 'Storno' };

export function RechnungsdatenErgaenzen({ needNumbering, needBank, needBic = false, onSaved }: { needNumbering: boolean; needBank: boolean; needBic?: boolean; onSaved: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['admin-buchhaltung', 'rechnungsdaten'],
    queryFn: async () => ({ settings: await billingSettingsApi.load(), inUse: await billingSettingsApi.inUse() }),
    retry: false,
  });
  const saved = async () => { await qc.invalidateQueries({ queryKey: ['admin-buchhaltung'] }); onSaved(); };

  if (!needNumbering && !needBank) return null;
  if (q.isLoading) return <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Rechnungsdaten laden …</p>;
  if (q.error) return <p className="text-xs text-destructive">Rechnungsdaten nicht ladbar: {errText(q.error)}</p>;
  return (
    <div className="space-y-3">
      {needNumbering && <Nummernkreis settings={q.data?.settings ?? null} inUse={q.data?.inUse ?? []} onSaved={saved} />}
      {needBank && <Bankverbindung settings={q.data?.settings ?? null} requireBic={needBic} onSaved={saved} />}
    </div>
  );
}

function Rahmen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5 rounded-lg border bg-muted/30 p-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Wahl({ active, onClick, title, sub, empfohlen }: { active: boolean; onClick: () => void; title: string; sub: string; empfohlen?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn('w-full rounded-md border bg-background px-3 py-2 text-left transition-colors', active ? 'border-klick ring-1 ring-klick' : 'hover:border-muted-foreground/40')}>
      <span className="flex items-center gap-2 text-sm font-medium">
        <span className={cn('flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border', active ? 'border-klick bg-klick' : 'border-muted-foreground/50')}>
          {active && <span className="h-1.5 w-1.5 rounded-full bg-background" />}
        </span>
        {title}
        {empfohlen && <span className="rounded-full bg-klick/10 px-1.5 py-px text-[10px] font-medium text-klick">empfohlen</span>}
      </span>
      <span className="mt-0.5 block pl-5 text-xs text-muted-foreground">{sub}</span>
    </button>
  );
}

function Nummernkreis({ settings, inUse, onSaved }: { settings: BillingSettings | null; inUse: NumberKind[]; onSaved: () => void }) {
  const [weg, setWeg] = useState<Weg>('matchunt');
  const [next, setNext] = useState('13');
  const [eigen, setEigen] = useState<Record<NumberKind, string>>({
    invoice: settings?.number_invoice ?? '', credit_note: settings?.number_credit_note ?? '', cancellation: settings?.number_cancellation ?? '',
  });
  const [eigenStart, setEigenStart] = useState(String(settings?.number_invoice_start ?? 1));
  const [busy, setBusy] = useState(false);
  const year = new Date().getFullYear();

  const templates: Record<NumberKind, string> = weg === 'eigen' ? eigen : NUMBER_PRESETS[weg];
  const invoiceStart = weg === 'anschluss' ? Number(next) : weg === 'eigen' ? Number(eigenStart) : 1;
  const startOk = Number.isInteger(invoiceStart) && invoiceStart >= 1;
  // Ein Kreis, der schon Nummern vergeben hat, bleibt unverändert
  const kinds = (['invoice', 'credit_note', 'cancellation'] as NumberKind[]).filter((k) => !inUse.includes(k));
  const valid = startOk && kinds.every((k) => templateValid(templates[k]));

  const save = async () => {
    setBusy(true);
    try {
      const p: Record<string, unknown> = {};
      for (const k of kinds) {
        p[`number_${k}`] = templates[k].trim();
        p[`number_${k}_start`] = k === 'invoice' ? invoiceStart : 1;
      }
      await billingSettingsApi.save(p);
      toast.success(`Nummernkreis gespeichert. Die nächste Rechnung bekommt ${exampleNumber(templates.invoice, invoiceStart, year)}.`);
      onSaved();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  return (
    <Rahmen title="Nummernkreis wählen">
      <div className="space-y-1.5">
        <Wahl active={weg === 'matchunt'} onClick={() => setWeg('matchunt')} empfohlen title="Eigener Kreis für Matchunt"
          sub={`${exampleNumber(NUMBER_PRESETS.matchunt.invoice, 1, year)}, jedes Jahr neu. Lexware bleibt unberührt.`} />
        <Wahl active={weg === 'anschluss'} onClick={() => setWeg('anschluss')} title="Anschluss an Lexware"
          sub="RE0013 usw., fortlaufend ohne Jahr. Nur wenn über Lexware keine Rechnungen mehr entstehen." />
        <Wahl active={weg === 'eigen'} onClick={() => setWeg('eigen')} title="Eigenes Muster" sub="{YYYY} = Jahr, {NNNN} = laufende Nummer" />
      </div>

      {weg === 'anschluss' && (
        <label className="block text-xs">
          <span className="text-muted-foreground">Nächste Rechnungsnummer</span>
          <span className="mt-1 flex items-center gap-2">
            <span className="text-sm">RE</span>
            <Input value={next} onChange={(e) => setNext(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" className="h-8 w-24" />
            <span className="text-muted-foreground">→ {startOk ? exampleNumber('RE{NNNN}', invoiceStart, year) : '–'}</span>
          </span>
          <span className="mt-1 block text-muted-foreground">Letzte gefundene Lexware-Rechnung: RE0012 (02.03.2026).</span>
        </label>
      )}

      {weg === 'eigen' && (
        <div className="space-y-1.5">
          {(['invoice', 'credit_note', 'cancellation'] as NumberKind[]).map((k) => (
            <label key={k} className="block text-xs">
              <span className="text-muted-foreground">{KIND_LABEL[k]}</span>
              <Input value={eigen[k]} disabled={inUse.includes(k)} onChange={(e) => setEigen({ ...eigen, [k]: e.target.value })}
                placeholder={NUMBER_PRESETS.matchunt[k]} className={cn('mt-1 h-8', eigen[k] && !templateValid(eigen[k]) && 'border-destructive')} />
            </label>
          ))}
          <label className="block text-xs">
            <span className="text-muted-foreground">Erste Rechnungsnummer</span>
            <Input value={eigenStart} onChange={(e) => setEigenStart(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" className="mt-1 h-8 w-24" />
          </label>
        </div>
      )}

      <ul className="space-y-0.5 text-xs text-muted-foreground">
        {(['invoice', 'credit_note', 'cancellation'] as NumberKind[]).map((k) => (
          <li key={k} className="flex justify-between gap-2">
            <span>{KIND_LABEL[k]}</span>
            {inUse.includes(k)
              ? <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />schon in Benutzung</span>
              : <span className="font-medium text-foreground tabular-nums">{exampleNumber(templates[k], k === 'invoice' ? invoiceStart : 1, year)}{templateValid(templates[k]) && !yearly(templates[k]) ? ' fortlaufend' : ''}</span>}
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-muted-foreground">Sobald die erste Nummer vergeben ist, lässt sich der Kreis nicht mehr ändern.</p>
      <Button size="sm" className="w-full" disabled={busy || !valid || kinds.length === 0} onClick={save}>
        {busy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}Nummernkreis speichern
      </Button>
    </Rahmen>
  );
}

function Bankverbindung({ settings, requireBic, onSaved }: { settings: BillingSettings | null; requireBic: boolean; onSaved: () => void }) {
  const [holder, setHolder] = useState(settings?.bank_holder ?? 'Bluewater & Bridge GmbH');
  const [iban, setIban] = useState(settings?.bank_iban ? ibanPretty(settings.bank_iban) : '');
  const [bic, setBic] = useState(settings?.bank_bic ?? '');
  const [bank, setBank] = useState(settings?.bank_name ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (settings?.bank_holder) setHolder(settings.bank_holder); }, [settings?.bank_holder]);

  const ibanOk = ibanValid(iban);
  // BIC ist Pflicht, sobald ein Kunde im Ausland sitzt (Länderregel 04.12.2026)
  const bicOk = bic.trim() ? bicValid(bic) : !requireBic;
  const valid = holder.trim().length >= 2 && ibanOk && bicOk;

  const save = async () => {
    setBusy(true);
    try {
      await billingSettingsApi.save({ bank_holder: holder.trim(), bank_iban: ibanClean(iban), bank_bic: bic.trim() || null, bank_name: bank.trim() || null });
      toast.success('Bankverbindung gespeichert. Sie steht jetzt auf der Rechnung.');
      onSaved();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  return (
    <Rahmen title="Bankverbindung eintragen">
      <label className="block text-xs">
        <span className="text-muted-foreground">Kontoinhaber</span>
        <Input value={holder} onChange={(e) => setHolder(e.target.value)} className="mt-1 h-8" />
      </label>
      <label className="block text-xs">
        <span className="text-muted-foreground">IBAN</span>
        <Input value={iban} onChange={(e) => setIban(e.target.value.toUpperCase())} onBlur={() => { if (ibanOk) setIban(ibanPretty(iban)); }}
          placeholder="DE00 0000 0000 0000 0000 00" autoComplete="off" spellCheck={false}
          className={cn('mt-1 h-8 font-mono', iban.trim() && !ibanOk && 'border-destructive')} />
        {iban.trim() && (ibanOk
          ? <span className="mt-1 inline-flex items-center gap-1 text-muted-foreground"><Check className="h-3 w-3" />Prüfziffer stimmt</span>
          : <span className="mt-1 block text-destructive">Prüfziffer stimmt nicht. Bitte mit der Rechnung vergleichen.</span>)}
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs">
          <span className="text-muted-foreground">BIC{requireBic ? ' · Pflicht bei Kunden im Ausland' : ''}</span>
          <Input value={bic} onChange={(e) => setBic(e.target.value.toUpperCase())} autoComplete="off" spellCheck={false}
            className={cn('mt-1 h-8 font-mono', !bicOk && 'border-destructive')} />
        </label>
        <label className="block text-xs">
          <span className="text-muted-foreground">Bank</span>
          <Input value={bank} onChange={(e) => setBank(e.target.value)} className="mt-1 h-8" />
        </label>
      </div>
      <Button size="sm" className="w-full" disabled={busy || !valid} onClick={save}>
        {busy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}Bankverbindung speichern
      </Button>
    </Rahmen>
  );
}

// Land und Steuer (Länderregel 04.12.2026): Fehlt das Land oder passt die Steuernummer nicht, hier wählen bzw.
// eintragen. Vorschlag aus der Steuernummer oder der Sprache des Kontos, nie aus der PLZ. Alle Länder der Welt;
// zu jeder Wahl steht, was sie für die Rechnung heißt (19 % USt, Reverse Charge, nicht steuerbar, ZM).
// Gespeichert wird in den Rechnungsdaten des Kunden, damit spätere Rechnungen es auch haben.
export function KundeSteuerdaten({ invoiceId, data, onSaved, onCancel }: { invoiceId: string; data: TaxData; onSaved: () => void; onCancel?: () => void }) {
  const qc = useQueryClient();
  const start = data.country ?? data.suggest?.code ?? '';
  const [code, setCode] = useState(start);
  const [taxId, setTaxId] = useState(data.taxId ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCode(data.country ?? data.suggest?.code ?? ''); setTaxId(data.taxId ?? ''); }, [invoiceId, data.country, data.suggest?.code, data.taxId]);
  const options = useMemo(() => countryOptions('de'), []);
  const spec = taxIdSpec(code || null);
  const tidOk = taxId.trim() ? spec.check(taxId) : null;
  const rule = code ? taxRuleFor(code, taxId) : null;
  const vorschlag = !data.country && data.suggest ? data.suggest : null;

  const save = async () => {
    if (!code) return;
    setBusy(true);
    try {
      await buchhaltungApi.setCustomerTax(invoiceId, code, cleanTaxId(taxId));
      toast.success(`${countryName(code)} gespeichert. Die Rechnung wird neu berechnet.`);
      await qc.invalidateQueries({ queryKey: ['admin-buchhaltung'] });
      onSaved();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  return (
    <Rahmen title="Land und Steuer">
      {data.address && <p className="text-xs text-muted-foreground">{data.company} · {data.address}</p>}
      {vorschlag && (
        <Wahl active={code === vorschlag.code} onClick={() => setCode(vorschlag.code)} title={countryName(vorschlag.code)} empfohlen
          sub={vorschlag.from === 'taxId' ? `laut Steuernummer ${data.taxId ?? ''}` : 'laut Sprache des Kundenkontos'} />
      )}
      <label className="block text-xs">
        <span className="text-muted-foreground">Land</span>
        <select value={code} onChange={(e) => setCode(e.target.value)} aria-label="Land des Kunden"
          className={cn('mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-sm', !code && 'text-muted-foreground')}>
          <option value="" disabled>Bitte wählen</option>
          <optgroup label="Häufig">{options.slice(0, TOP_COUNTRIES.length).map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}</optgroup>
          <optgroup label="Alle Länder">{options.slice(TOP_COUNTRIES.length).map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}</optgroup>
        </select>
      </label>
      {code && (
        <label className="block text-xs">
          <span className="text-muted-foreground">{spec.label.de}{spec.required ? ' · Pflicht' : ''}</span>
          <Input value={taxId} onChange={(e) => setTaxId(e.target.value.toUpperCase())} placeholder={spec.placeholder} autoComplete="off" spellCheck={false}
            className={cn('mt-1 h-8 font-mono', tidOk === false && 'border-destructive')} />
          {tidOk === true && <span className="mt-1 inline-flex items-center gap-1 text-muted-foreground"><Check className="h-3 w-3" />Format stimmt</span>}
          {tidOk === false && <span className="mt-1 block text-destructive">Format stimmt nicht{spec.placeholder ? `, Beispiel ${spec.placeholder}` : ''}.</span>}
        </label>
      )}
      {rule && (
        <div className={cn('rounded-md px-2.5 py-2 text-xs', rule.missing ? 'bg-destructive/10 text-destructive' : 'bg-background text-muted-foreground')}>
          <p>Auf der Rechnung: <span className={cn('font-medium', !rule.missing && 'text-foreground')}>{countryName(code)} · {REGION_LABEL[rule.region]} → {taxRuleText(rule)}</span></p>
          {!rule.missing && rule.legalRef && <p className="mt-0.5">Vermerk nach {rule.legalRef}{rule.zm ? ' · kommt in die Zusammenfassende Meldung' : ''}</p>}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">Steht danach in den Rechnungsdaten von {data.company} und gilt auch für spätere Rechnungen.</p>
      <div className="flex gap-2">
        {onCancel && <Button size="sm" variant="ghost" onClick={onCancel}>Abbrechen</Button>}
        <Button size="sm" className="flex-1" disabled={busy || !code || tidOk === false} onClick={save}>
          {busy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}Speichern
        </Button>
      </div>
    </Rahmen>
  );
}

/** Sprache von PDF und Mail; vorgewählt aus dem Konto des Kunden, sonst aus dem Land. */
export function RechnungSprache({ value, suggested, onChange }: { value: DocLang; suggested: DocLang; onChange: (l: DocLang) => void }) {
  return (
    <div className="text-xs">
      <span className="text-muted-foreground">Rechnung und Mail auf</span>
      <div className="mt-1 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Sprache der Rechnung">
        {DOC_LANGS.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={value === l} onClick={() => onChange(l)}
            className={cn('rounded-full border px-2.5 py-1 text-xs transition-colors', value === l ? 'border-klick text-klick ring-1 ring-klick' : 'border-input hover:border-muted-foreground/50')}>
            {DOC_LANG_NAMES[l]}
          </button>
        ))}
      </div>
      <span className="mt-1 block text-[11px] text-muted-foreground">{value === suggested ? 'vorgewählt aus Konto bzw. Land des Kunden' : `vorgeschlagen war ${DOC_LANG_NAMES[suggested]}`}</span>
    </div>
  );
}
