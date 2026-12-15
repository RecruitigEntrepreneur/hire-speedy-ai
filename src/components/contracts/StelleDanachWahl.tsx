import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

// Stelle nach der Unterschrift (04.12.2026, Luca): statt eines schon angehakten Kästchens eine Pflicht-Wahl
// ohne Vorauswahl. close = besetzt (Stelle schließt, Headhunter erfahren es), keep = weiter suchen.
export type JobDecision = 'close' | 'keep';

export function StelleDanachWahl({ value, onChange }: { value: JobDecision | null; onChange: (v: JobDecision) => void }) {
  const { t } = useTranslation('contracts');
  const option = (v: JobDecision, label: string, hint: string) => (
    <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v} data-job-decision={v}
      className={cn('flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
        value === v ? 'border-klick ring-1 ring-klick' : 'border-input hover:border-muted-foreground/50')}>
      <span className={cn('mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border', value === v ? 'border-klick bg-klick' : 'border-muted-foreground/60')}>
        {value === v && <span className="h-1.5 w-1.5 rounded-full bg-background" />}
      </span>
      <span><span className="font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
    </button>
  );
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{t('jobAfter.question')} <span className="font-normal text-muted-foreground">{t('jobAfter.hint')}</span></p>
      {option('close', t('jobAfter.close'), t('jobAfter.closeHint'))}
      {option('keep', t('jobAfter.keep'), t('jobAfter.keepHint'))}
    </div>
  );
}
