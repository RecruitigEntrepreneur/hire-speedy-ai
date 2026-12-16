import { FALL } from './fall';

// Das Briefing des Übungsfalls, wie es vom Kunden kommt (erfunden).

export function Briefing() {
  return (
    <div className="uebungsmandat-briefing">
      <dl className="uebungsmandat-dl">
        <dt>Unternehmen</dt><dd>{FALL.unternehmen}</dd>
        <dt>Anlass</dt><dd>{FALL.anlass}</dd>
        <dt>Stelle</dt><dd>{FALL.stelle}. {FALL.berichtet}</dd>
        <dt>Team</dt><dd>{FALL.team}</dd>
        <dt>Aufgaben</dt><dd><ul className="uebungsmandat-punkte">{FALL.aufgaben.map((a) => <li key={a}>{a}</li>)}</ul></dd>
        <dt>Anforderungen laut Kunde</dt>
        <dd>
          <ul className="uebungsmandat-punkte">{FALL.anforderungen.map((a) => <li key={a}>{a}</li>)}</ul>
          <p className="ak-klein mt-2 mb-0">Der Kunde nennt neun Punkte. Muss-Kriterien sind höchstens fünf, der Rest ist Kann.</p>
        </dd>
        <dt>Gehalt</dt><dd>{FALL.gehalt}</dd>
        <dt>Rahmen</dt><dd>{FALL.rahmen}</dd>
        <dt>Ausschlüsse</dt><dd><ul className="uebungsmandat-punkte">{FALL.ausschluesse.map((a) => <li key={a}>{a}</li>)}</ul></dd>
        <dt>Sperrliste</dt>
        <dd>
          <p className="m-0">Bestandskunden der Krüger Antriebe GmbH. Hier sprichst du niemanden an.</p>
          <ul className="uebungsmandat-punkte mt-1">{FALL.sperrliste.map((s) => <li key={s.firma}><b className="font-semibold">{s.firma}</b> · {s.grund}</li>)}</ul>
        </dd>
        <dt>Ablauf beim Kunden</dt><dd>{FALL.ablauf}</dd>
      </dl>
    </div>
  );
}
