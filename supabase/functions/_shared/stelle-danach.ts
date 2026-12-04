// Stelle nach der Unterschrift (04.12.2026, Luca): ausdrückliche Wahl des Kunden.
// close = besetzt (Stelle schließt nach der Besetzung), keep = weiter suchen. Spalte employment_contracts.job_decision
// (20261204140000). Ohne Wahl fragt nach der Besetzung die Kunden-Aufgabe „Ist die Stelle damit besetzt?“.

// deno-lint-ignore-file no-explicit-any
export type JobDecision = 'close' | 'keep';

export const jobDecisionOf = (body: any): JobDecision | null =>
  (body?.jobDecision === 'close' || body?.jobDecision === 'keep' ? body.jobDecision : null);

/** Neue Oberfläche schickt jobDecision; ältere nur closeJob. */
export const closeJobOf = (body: any): boolean => (jobDecisionOf(body) ? jobDecisionOf(body) === 'close' : body?.closeJob === true);
