// Gemeinsame Ansichten der Arbeitsprobe: Briefing des Falls und ein Teil zum Lesen
// (für die Person nach Abgabe oder Fristende und für die Prüfenden).
import type { Fall, TeilInhalt } from './daten';
import { URTEILE } from './teile';

export function Briefing({ fall, offen }: { fall: Fall; offen: boolean }) {
  return (
    <details className="zl-briefing mt-6" open={offen}>
      <summary>Briefing des Kunden</summary>
      <dl className="zl-dl mt-2">
        {fall.briefing.map((b) => (
          <div key={b.titel}><dt>{b.titel}</dt><dd>{b.text}</dd></div>
        ))}
      </dl>
    </details>
  );
}

export function Lesen({ nr, inhalt, fall }: { nr: number; inhalt: TeilInhalt | undefined; fall: Fall }) {
  if (nr === 5) {
    return (
      <div className="grid gap-3">
        {fall.profile.map((pr) => {
          const u = inhalt?.profile?.[pr.kennung];
          return (
            <div key={pr.kennung} className="zl-profil">
              <p className="m-0 font-semibold">Profil {pr.kennung} · {URTEILE.find((x) => x.wert === u?.urteil)?.text ?? 'ohne Urteil'}</p>
              <p className="ak-klein mt-1 mb-0">{pr.text}</p>
              <p className="zl-text mt-2 mb-0">{u?.beleg || '–'}</p>
            </div>
          );
        })}
      </div>
    );
  }
  return <p className="zl-text m-0">{inhalt?.text || '–'}</p>;
}
