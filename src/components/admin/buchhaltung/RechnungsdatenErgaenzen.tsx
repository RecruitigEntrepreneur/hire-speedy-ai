import { useEffect, useState, type ReactNode } from 'react';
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
import { buchhaltungApi, type CountryFix } from '@/lib/buchhaltungApi';
import { errText } from './ui';

// Rechnung prüfen › Ergänzen (04.12.2026, Marko): Was für die Freigabe fehlt, direkt hier wählen oder eintragen,
// statt über Secrets. Nummernkreis per Klick (eigener Kreis für Matchunt, Anschluss an Lexware, eigenes Muster),
// Bankverbindung als Felder. Speichern prüft die Datenbank noch einmal (IBAN-Prüfziffer, Muster, Sperre).

type Weg = 'matchunt' | 'anschluss' | 'eigen';
const KIND_LABEL: Record<NumberKind, string> = { invoice: 'Rechnungen', credit_note: 'Gutschriften', cancellation: 'Storno' };

export function RechnungsdatenErgaenzen({ needNumbering, needBank, onSaved }: { needNumbering: boolean; needBank: boolean; onSaved: () => void }) {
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
      {needBank && <Bankverbindung settings={q.data?.settings ?? null} onSaved={saved} />}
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

function Bankverbindung({ settings, onSaved }: { settings: BillingSettings | null; onSaved: () => void }) {
  const [holder, setHolder] = useState(settings?.bank_holder ?? 'Bluewater & Bridge GmbH');
  const [iban, setIban] = useState(settings?.bank_iban ? ibanPretty(settings.bank_iban) : '');
  const [bic, setBic] = useState(settings?.bank_bic ?? '');
  const [bank, setBank] = useState(settings?.bank_name ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (settings?.bank_holder) setHolder(settings.bank_holder); }, [settings?.bank_holder]);

  const ibanOk = ibanValid(iban);
  const bicOk = !bic.trim() || bicValid(bic);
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
          <span className="text-muted-foreground">BIC</span>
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

// Land fehlt (04.12.2026, GHQI d.o.o.): Ohne Land kein Steuerfall, also keine Freigabe. Hier wählen; die USt-IdNr.
// schlägt ein Land vor. Je Land steht dabei, was es für die Rechnung heißt (19 % USt, Reverse Charge …).
// Gespeichert wird in den Rechnungsdaten des Kunden, damit spätere Rechnungen es auch haben.
export function KundenlandWaehlen({ invoiceId, company, fix, onSaved }: { invoiceId: string; company: string; fix: CountryFix; onSaved: () => void }) {
  const qc = useQueryClient();
  const [code, setCode] = useState(fix.suggest ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCode(fix.suggest ?? ''); }, [invoiceId, fix.suggest]);
  const opt = (c: string) => fix.options.find((o) => o.code === c);
  const chosen = opt(code);
  const fehlt = !!chosen && chosen.tax.endsWith('fehlt');

  const save = async () => {
    if (!chosen) return;
    setBusy(true);
    try {
      await buchhaltungApi.setCountry(invoiceId, chosen.code);
      toast.success(`${chosen.name} gespeichert. Die Rechnung wird neu berechnet.`);
      await qc.invalidateQueries({ queryKey: ['admin-buchhaltung'] });
      onSaved();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  const vorschlag = fix.suggest ? opt(fix.suggest) : null;
  return (
    <Rahmen title="Land des Kunden wählen">
      {fix.address && <p className="text-xs text-muted-foreground">{company} · {fix.address}</p>}
      {vorschlag && (
        <Wahl active={code === vorschlag.code} onClick={() => setCode(vorschlag.code)} title={vorschlag.name} empfohlen
          sub={`laut USt-IdNr. ${fix.vatId ?? ''} · ${vorschlag.tax}`} />
      )}
      <label className="block text-xs">
        <span className="text-muted-foreground">{vorschlag ? 'Oder anderes Land' : 'Land'}</span>
        <select value={vorschlag && code === vorschlag.code ? '' : code} onChange={(e) => setCode(e.target.value || (fix.suggest ?? ''))}
          className={cn('mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-sm', !vorschlag && !code && 'text-muted-foreground')}>
          <option value="">{vorschlag ? 'wie vorgeschlagen' : 'Bitte wählen'}</option>
          {fix.options.filter((o) => o.code !== vorschlag?.code).map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}
        </select>
      </label>
      {chosen && (
        <p className={cn('text-xs', fehlt ? 'text-destructive' : 'text-muted-foreground')}>
          Auf der Rechnung: <span className={cn('font-medium', !fehlt && 'text-foreground')}>{chosen.name} → {chosen.tax}</span>
          {!fix.vatId && !fehlt && chosen.code !== 'DE' ? ' (keine USt-IdNr. hinterlegt)' : ''}
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">Steht danach in den Rechnungsdaten von {company} und gilt auch für spätere Rechnungen.</p>
      <Button size="sm" className="w-full" disabled={busy || !chosen} onClick={save}>
        {busy && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}Land speichern
      </Button>
    </Rahmen>
  );
}
