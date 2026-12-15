import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Copy } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AcademyLayout } from '../../components/AcademyLayout';
import { db, unwrap } from '../../lib/gruppe';
import { featureAn } from '../index';
import { StueckAnsicht } from '../uebungsmandat/Ansicht';
import type { Inhalt } from '../uebungsmandat/inhalt';
import './beispiele.css';

// Beispiel-Bibliothek (W19). Vorbilder: Webflow Showcase und Notion-Vorlagen (Ansehen, dann als Vorlage
// übernehmen), HubSpot Academy (Notiz der Erstellerin zum Warum). Noch gibt es keine echten, freigegebenen
// Beispiele: Die Einträge sind Musterbeispiele der Akademie, erfunden, und stehen als solche da.

type Art = 'suchstrategie' | 'marktkarte' | 'suchauftraege' | 'ansprache' | 'gespraech' | 'vorstellung' | 'uebergabeplan';
interface Beispiel { id: string; art: Art; etappe: number | null; titel: string; inhalt: Inhalt; notiz: string | null; herkunft: string; freigabe: string | null; sort_order: number }

const ARTEN: { art: Art; text: string; stueck: number }[] = [
  { art: 'suchstrategie', text: 'Suchstrategie', stueck: 1 },
  { art: 'marktkarte', text: 'Marktkarte', stueck: 2 },
  { art: 'suchauftraege', text: 'Suchaufträge', stueck: 3 },
  { art: 'ansprache', text: 'Ansprache', stueck: 4 },
  { art: 'gespraech', text: 'Gespräch', stueck: 5 },
  { art: 'vorstellung', text: 'Vorstellung', stueck: 6 },
  { art: 'uebergabeplan', text: 'Übergabeplan', stueck: 7 },
];
const FILTER: Art[] = ['suchstrategie', 'marktkarte', 'ansprache', 'vorstellung', 'uebergabeplan'];
const artInfo = (a: Art) => ARTEN.find((x) => x.art === a)!;

function useBeispiele() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'beispiele', user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Beispiel[]> => {
      const { data, error } = await db.from('academy_examples')
        .select('id,art,etappe,titel,inhalt,notiz,herkunft,freigabe,sort_order')
        .eq('aktiv', true)
        .order('sort_order', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Beispiel[];
    },
  });
}

type Ergebnis = { ok: true; stueck: number } | { ok: false; grund: 'hat_inhalt'; stueck: number };

function Karte({ b, offen, umschalten }: { b: Beispiel; offen: boolean; umschalten: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [hatInhalt, setHatInhalt] = useState<number | null>(null);
  const [fehler, setFehler] = useState('');
  const info = artInfo(b.art);
  const muster = !b.freigabe;
  const mitMandat = featureAn('uebungsmandat');

  const uebernehmen = async () => {
    setBusy(true); setFehler(''); setHatInhalt(null);
    try {
      const r = unwrap<Ergebnis>(await db.rpc('academy_beispiel_uebernehmen', { p_beispiel: b.id }));
      if (r.ok) {
        await qc.invalidateQueries({ queryKey: ['academy', 'uebungsmandat', user?.id] });
        navigate(`/uebungsmandat/${r.stueck}?uebernommen=1`);
      } else setHatInhalt(r.stueck);
    } catch (e) { setFehler((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <li className="ak-rahmen beispiele-karte">
      <p className="ak-klein m-0">{info.text}{b.etappe !== null ? ` · Modul ${b.etappe + 1}` : ''}</p>
      <h2 className="ak-h3 mt-1">{b.titel}</h2>
      <p className="ak-klein mt-1 mb-0">{b.herkunft}{b.freigabe ? ` · ${b.freigabe}` : ''}</p>

      {b.notiz && (
        <div className="ak-karte beispiele-notiz">
          <p className="m-0 font-semibold">{muster ? 'Notiz der Akademie' : 'Notiz der Person, die es erstellt hat'}</p>
          <p className="mt-1 mb-0">{b.notiz}</p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="ak-knopf-rand" aria-expanded={offen} aria-controls={`beispiel-${b.id}`} onClick={umschalten}>
          <ChevronDown className={`h-4 w-4 beispiele-pfeil${offen ? ' offen' : ''}`} /> {offen ? 'Zuklappen' : 'Ansehen'}
        </button>
        {mitMandat && (
          <button type="button" className="ak-knopf-rand" onClick={uebernehmen} disabled={busy}>
            <Copy className="h-4 w-4" /> {busy ? 'Wird übernommen …' : 'Als Vorlage übernehmen'}
          </button>
        )}
      </div>

      {hatInhalt !== null && (
        <div className="ak-rueck" role="status">
          <p className="m-0">Dein Stück hat schon Inhalt. Beispiel daneben öffnen?</p>
          <Link to={`/uebungsmandat/${hatInhalt}?beispiel=${b.id}`} className="ak-knopf-rand mt-3">Beispiel daneben öffnen</Link>
        </div>
      )}
      {fehler && <p className="mt-3 mb-0" role="alert" style={{ color: 'var(--ak-fehler)' }}>{fehler}</p>}

      {offen && (
        <div id={`beispiel-${b.id}`} className="beispiele-inhalt">
          <StueckAnsicht stueck={info.stueck} inhalt={b.inhalt} />
        </div>
      )}
    </li>
  );
}

export default function Seite() {
  const [params, setParams] = useSearchParams();
  const { data, isLoading, error } = useBeispiele();
  const filter = (params.get('art') as Art | null) ?? null;
  const [offen, setOffen] = useState<string | null>(params.get('id'));
  const waehlen = (a: Art | null) => {
    const p = new URLSearchParams(params);
    if (a) p.set('art', a); else p.delete('art');
    p.delete('id');
    setParams(p, { replace: true });
  };
  const liste = (data ?? []).filter((b) => !filter || b.art === filter);

  return (
    <AcademyLayout>
      <section className="ak-wrap ak-schmal ak-seite">
        <p className="ak-dach">Beispiele</p>
        <h1 className="ak-h1 mt-2">So sieht gute Arbeit aus</h1>
        <p className="ak-text mt-4">Sieh dir an, wie ein gutes Stück aufgebaut ist. Freigegebene Beispiele aus den Gruppen gibt es noch nicht. Bis dahin stehen hier Musterbeispiele der Akademie, erfunden, zu einer zweiten Stelle.</p>

        <div className="beispiele-filter mt-8" role="group" aria-label="Nach Art filtern">
          <button type="button" aria-pressed={!filter} onClick={() => waehlen(null)}>Alle</button>
          {FILTER.map((a) => (
            <button key={a} type="button" aria-pressed={filter === a} onClick={() => waehlen(a)}>{artInfo(a).text}</button>
          ))}
        </div>

        {isLoading ? (
          <div className="ak-balken mt-10 max-w-[240px]"><i style={{ ['--wert' as string]: 0.4 }} /></div>
        ) : error ? (
          <p className="ak-text mt-8">Die Beispiele konnten nicht geladen werden: {(error as Error).message}</p>
        ) : liste.length === 0 ? (
          <div className="ak-karte mt-8 p-6">
            <p className="m-0 font-semibold">Dazu gibt es noch kein Beispiel.</p>
            <button type="button" className="ak-link mt-2" onClick={() => waehlen(null)}>Alle Beispiele zeigen</button>
          </div>
        ) : (
          <ul className="beispiele-liste mt-6">
            {liste.map((b) => <Karte key={b.id} b={b} offen={offen === b.id} umschalten={() => setOffen((o) => (o === b.id ? null : b.id))} />)}
          </ul>
        )}
      </section>
    </AcademyLayout>
  );
}
