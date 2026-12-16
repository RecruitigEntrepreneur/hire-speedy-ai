import { X } from 'lucide-react';
import { KANAL_NAME, type Filter } from '@/lib/nutzungPosthog';
import { stadtName } from '@/components/admin/website/ortsdaten';
import { EigeneGeraete } from './EigeneGeraete';

const LAENDER: [string, string][] = [['DE', 'Deutschland'], ['AT', 'Österreich'], ['CH', 'Schweiz'], ['HR', 'Kroatien'], ['NL', 'Niederlande'], ['SE', 'Schweden'], ['NO', 'Norwegen']];
const KANAELE = ['Organic Search', 'Organic Social', 'AI', 'Direct', 'Referral', 'Email', 'Kampagnen-Link', 'Paid Search', 'Paid Social'];
const GERAETE: [string, string][] = [['Desktop', 'Rechner'], ['Mobile', 'Handy'], ['Tablet', 'Tablet']];
const BEREICHE: [string, string][] = [['website', 'Website'], ['aufnahme', 'Aufnahme'], ['plattform', 'Plattform']];

function Wahl({ name, wert, optionen, onWahl }: { name: string; wert?: string; optionen: [string, string][]; onWahl: (v: string | undefined) => void }) {
  return (
    <label className="flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs">
      <span className="text-muted-foreground">{name}</span>
      <select className="bg-transparent text-xs outline-none" value={wert ?? ''} onChange={(e) => onWahl(e.target.value || undefined)}>
        <option value="">alle</option>
        {optionen.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
    </label>
  );
}

/** Filter für Seiten, Aufzeichnungen und Herkunft (Etappe C, 01.12.2026; Stadt + eigene Geräte 16.12.2026). Eigene Besuche sind immer ausgeblendet. */
export function FilterLeiste({ filter, setFilter, mitBereich = true }: { filter: Filter; setFilter: (f: Filter) => void; mitBereich?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {mitBereich && <Wahl name="Bereich" wert={filter.bereich} optionen={BEREICHE} onWahl={(bereich) => setFilter({ ...filter, bereich })} />}
      <Wahl name="Land" wert={filter.land} optionen={LAENDER} onWahl={(land) => setFilter({ ...filter, land, stadt: undefined })} />
      {filter.stadt && (
        <button type="button" onClick={() => setFilter({ ...filter, stadt: undefined })}
          className="inline-flex items-center gap-1 rounded-md border bg-muted px-2 py-1 text-xs hover:bg-muted/60">
          <span className="text-muted-foreground">Stadt</span> {stadtName(filter.stadt)} <X className="h-3 w-3" aria-hidden />
          <span className="sr-only">Filter entfernen</span>
        </button>
      )}
      <Wahl name="Kanal" wert={filter.kanal} optionen={KANAELE.map((k) => [k, KANAL_NAME[k] ?? k])} onWahl={(kanal) => setFilter({ ...filter, kanal })} />
      <Wahl name="Gerät" wert={filter.geraet} optionen={GERAETE} onWahl={(geraet) => setFilter({ ...filter, geraet })} />
      <EigeneGeraete />
    </div>
  );
}
