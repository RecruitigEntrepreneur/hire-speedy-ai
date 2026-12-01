import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  aufzeichnungLesen, konsolenEintraege, ladeAufzeichnung, loescheAufzeichnung, netzwerkEintraege, seitenName, seitenwechsel,
  sekundenText, wutklicks, zusammenfassung, type RrwebEreignis,
} from '@/lib/nutzungPosthog';
import { Kasten, Laden, Leer } from './teile';

/** Kleine Grund-Stile für den Abspieler (Mauszeiger, Rahmen); der Rest kommt aus der Aufzeichnung. */
const STIL = `
.mu-abspieler .replayer-wrapper{position:relative;transform-origin:top left}
.mu-abspieler .replayer-wrapper>iframe{border:0;background:#fff;pointer-events:none}
.mu-abspieler .replayer-mouse{position:absolute;width:18px;height:18px;margin:-2px 0 0 -2px;transition:left .05s linear,top .05s linear;
  background:no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M4 2l16 9-7 2-3 7z' fill='%23111' stroke='%23fff' stroke-width='1.5'/%3E%3C/svg%3E");background-size:contain;z-index:3}
.mu-abspieler .replayer-mouse.active:after{content:"";position:absolute;left:-8px;top:-8px;width:30px;height:30px;border-radius:50%;border:2px solid rgba(17,17,17,.55)}
`;

type Replayer = import('posthog-js/rrweb').Replayer;

/** Aufzeichnung ansehen: geschwärzt, mit Zeitleiste und Ereignisliste. Nur Website und Aufnahme. */
export function Abspieler({ id, titel, onZurueck }: { id: string; titel?: string; onZurueck: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['nutzung', 'abspielen', id], queryFn: () => ladeAufzeichnung(id), staleTime: 30 * 60_000 });
  const gelesen = useMemo(() => (data?.jsonl ? aufzeichnungLesen(data.jsonl) : null), [data]);
  const ereignisse: RrwebEreignis[] = useMemo(() => gelesen?.ereignisse ?? [], [gelesen]);
  const buehne = useRef<HTMLDivElement>(null);
  const spieler = useRef<Replayer | null>(null);
  const [gesamt, setGesamt] = useState(0);
  const [jetzt, setJetzt] = useState(0);
  const [laeuft, setLaeuft] = useState(false);
  const [tempo, setTempo] = useState(1);
  const [fehler, setFehler] = useState('');
  const [loeschen, setLoeschen] = useState(false);

  useEffect(() => {
    if (!buehne.current || ereignisse.length < 2) return;
    let aus = false;
    let takt: number | undefined;
    void import('posthog-js/rrweb').then(({ Replayer }) => {
      if (aus || !buehne.current) return;
      buehne.current.innerHTML = '';
      try {
        const r = new Replayer(ereignisse as never[], {
          root: buehne.current, skipInactive: true, showWarning: false, mouseTail: false, speed: tempo, UNSAFE_replayCanvas: false,
        });
        spieler.current = r;
        setGesamt(r.getMetaData().totalTime);
        const anpassen = () => {
          const huelle = buehne.current?.querySelector<HTMLElement>('.replayer-wrapper');
          const iframe = huelle?.querySelector('iframe');
          if (!huelle || !iframe || !buehne.current) return;
          const breite = Number(iframe.getAttribute('width')) || iframe.clientWidth || 1;
          const hoehe = Number(iframe.getAttribute('height')) || iframe.clientHeight || 1;
          const s = Math.min(1, buehne.current.clientWidth / breite);
          huelle.style.transform = `scale(${s})`;
          buehne.current.style.height = `${hoehe * s}px`;
        };
        r.on('resize', anpassen);
        r.on('finish', () => setLaeuft(false));
        r.play();
        setLaeuft(true);
        setTimeout(anpassen, 50);
        takt = window.setInterval(() => setJetzt(r.getCurrentTime()), 250);
      } catch (e) {
        setFehler(e instanceof Error ? e.message : 'Abspielen nicht möglich.');
      }
    });
    return () => { aus = true; if (takt) clearInterval(takt); spieler.current?.destroy?.(); spieler.current = null; };
  }, [ereignisse]); // eslint-disable-line react-hooks/exhaustive-deps

  const umschalten = () => {
    const r = spieler.current;
    if (!r) return;
    if (laeuft) { r.pause(); setLaeuft(false); } else { r.play(jetzt >= gesamt ? 0 : jetzt); setLaeuft(true); }
  };
  const springen = (ms: number) => { spieler.current?.play(ms); setLaeuft(true); };
  const setzeTempo = (t: number) => { setTempo(t); spieler.current?.setConfig({ speed: t }); };

  const wechsel = useMemo(() => seitenwechsel(ereignisse), [ereignisse]);
  const wut = useMemo(() => wutklicks(ereignisse), [ereignisse]);
  const konsole = useMemo(() => konsolenEintraege(ereignisse), [ereignisse]);
  const netz = useMemo(() => netzwerkEintraege(ereignisse), [ereignisse]);
  const fassung = useMemo(() => zusammenfassung(ereignisse), [ereignisse]);
  const [seite, setSeite] = useState<'ereignisse' | 'konsole' | 'netzwerk' | 'zusammenfassung'>('zusammenfassung');

  const loeschenJetzt = async () => {
    const r = await loescheAufzeichnung(id);
    if (r.geloescht) {
      await qc.invalidateQueries({ queryKey: ['nutzung'] });
      onZurueck();
    } else setFehler(r.fehler ?? 'Löschen ging nicht (der Schlüssel braucht Schreibrecht für Aufzeichnungen).');
  };

  return (
    <div className="space-y-3">
      <style>{STIL}</style>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <button type="button" onClick={onZurueck} className="text-sm text-muted-foreground hover:text-foreground">‹ zurück</button>
        <p className="text-xs text-muted-foreground">{titel ?? 'Besucher'} · {sekundenText(gesamt / 1000)} · alle Texte und Eingaben geschwärzt</p>
      </div>
      {isLoading ? <Laden /> : data?.fehler ? <Leer>{data.fehler}</Leer> : !data?.verbunden ? <Leer>PostHog ist noch nicht verbunden.</Leer>
        : ereignisse.length < 2 ? <Leer>Diese Aufzeichnung enthält keine abspielbaren Daten.</Leer> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div>
            <div className="mu-abspieler overflow-hidden rounded-lg border bg-white" ref={buehne} />
            {fehler && <p className="mt-2 text-sm text-destructive">{fehler}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={umschalten}>{laeuft ? 'Pause' : 'Abspielen'}</Button>
              <span className="text-xs tabular-nums text-muted-foreground">{sekundenText(jetzt / 1000)} / {sekundenText(gesamt / 1000)}</span>
              <div className="ml-auto flex gap-1">
                {[1, 2, 4].map((t) => (
                  <Button key={t} size="sm" variant={tempo === t ? 'secondary' : 'ghost'} className="h-7 px-2" onClick={() => setzeTempo(t)}>{t}×</Button>
                ))}
              </div>
            </div>
            <button type="button" aria-label="Zeitleiste" className="relative mt-2 block h-2 w-full rounded-full bg-muted"
              onClick={(e) => {
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                springen(Math.round(((e.clientX - rect.left) / rect.width) * gesamt));
              }}>
              <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/60" style={{ width: `${gesamt ? (jetzt / gesamt) * 100 : 0}%` }} />
              {wut.map((s) => <span key={s} className="absolute -top-1 h-4 w-0.5 bg-foreground" style={{ left: `${gesamt ? (s * 1000 / gesamt) * 100 : 0}%` }} />)}
            </button>
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1 text-xs">
              {([['zusammenfassung', 'Zusammenfassung'], ['ereignisse', 'Ereignisse'], ['konsole', `Konsole${konsole.length ? ` ${konsole.length}` : ''}`], ['netzwerk', `Netzwerk${netz.length ? ` ${netz.length}` : ''}`]] as const).map(([k, n]) => (
                <button key={k} type="button" onClick={() => setSeite(k)}
                  className={seite === k ? 'rounded-md bg-muted px-2 py-1 font-medium' : 'rounded-md px-2 py-1 text-muted-foreground hover:text-foreground'}>{n}</button>
              ))}
            </div>
            {seite === 'zusammenfassung' && (
              <Kasten titel="Was passiert ist">
                <ul className="space-y-1 text-sm">{fassung.map((t) => <li key={t}>{t}</li>)}</ul>
                <p className="mt-2 text-xs text-muted-foreground">Automatisch aus der Aufzeichnung, ohne KI.</p>
              </Kasten>
            )}
            {seite === 'konsole' && (
              <Kasten titel="Konsole">
                {konsole.length === 0 ? <p className="text-sm text-muted-foreground">Keine Meldungen. Mitgeschnitten nur auf der Website und nur mit dem Schalter „Konsole und Netzwerk“.</p> : (
                  <ol className="space-y-1 text-xs">{konsole.slice(0, 200).map((k, i) => (
                    <li key={i}><button type="button" className="flex w-full gap-2 text-left hover:underline" onClick={() => springen(k.sekunde * 1000)}>
                      <span className="w-10 shrink-0 tabular-nums text-muted-foreground">{sekundenText(k.sekunde)}</span>
                      <span className={k.stufe === 'error' ? 'font-medium' : undefined}>{k.stufe}</span><span className="min-w-0 break-all">{k.text}</span>
                    </button></li>
                  ))}</ol>
                )}
              </Kasten>
            )}
            {seite === 'netzwerk' && (
              <Kasten titel="Netzwerk">
                {netz.length === 0 ? <p className="text-sm text-muted-foreground">Keine Anfragen. Mitgeschnitten nur auf der Website und nur mit dem Schalter „Konsole und Netzwerk“.</p> : (
                  <ol className="space-y-1 text-xs">{netz.slice(0, 200).map((n, i) => (
                    <li key={i} className="flex gap-2"><span className="w-10 shrink-0 tabular-nums text-muted-foreground">{sekundenText(n.sekunde)}</span>
                      <span className={(n.status ?? 0) >= 400 ? 'font-medium' : undefined}>{n.status ?? '–'}</span>
                      <span className="w-10 shrink-0">{n.methode}</span><span className="min-w-0 flex-1 break-all">{n.pfad}</span>
                      <span className="tabular-nums text-muted-foreground">{n.dauer != null ? `${n.dauer} ms` : ''}</span></li>
                  ))}</ol>
                )}
              </Kasten>
            )}
            {seite === 'ereignisse' && <Kasten titel="Ereignisse">
              <ol className="space-y-1 text-sm">
                {wechsel.map((w) => (
                  <li key={`s${w.sekunde}`}><button type="button" className="flex w-full gap-3 text-left hover:underline" onClick={() => springen(w.sekunde * 1000)}>
                    <span className="w-10 shrink-0 tabular-nums text-muted-foreground">{sekundenText(w.sekunde)}</span><span>Seite „{seitenName(w.pfad)}“</span>
                  </button></li>
                ))}
                {wut.map((s) => (
                  <li key={`w${s}`}><button type="button" className="flex w-full gap-3 text-left hover:underline" onClick={() => springen(Math.max(0, s - 2) * 1000)}>
                    <span className="w-10 shrink-0 tabular-nums text-muted-foreground">{sekundenText(s)}</span><span>Wutklick</span>
                  </button></li>
                ))}
                {wechsel.length === 0 && wut.length === 0 && <li className="text-muted-foreground">Keine besonderen Ereignisse.</li>}
              </ol>
            </Kasten>}
            <Kasten titel="Geschwärzt">
              <p className="text-sm text-muted-foreground">Eingaben sind immer grau; Texte auch, außer auf der Website mit dem Schalter „Texte in Aufzeichnungen sichtbar“. Sichtbar sind nur Bewegung, Klicks und der Aufbau der Seite. Keine Verbindung zu Namen; nach 30 Tagen automatisch gelöscht.</p>
              {loeschen ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="destructive" onClick={() => void loeschenJetzt()}>Endgültig löschen</Button>
                  <Button size="sm" variant="ghost" onClick={() => setLoeschen(false)}>Abbrechen</Button>
                </div>
              ) : (
                <Button size="sm" variant="ghost" className="mt-2 px-0" onClick={() => setLoeschen(true)}>Aufzeichnung löschen</Button>
              )}
            </Kasten>
          </div>
        </div>
      )}
    </div>
  );
}
