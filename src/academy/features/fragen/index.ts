import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Knopf = lazy(() => import('./Knopf'));

// W17 · Frag die Akademie (Migration 20261210150300_academy_fragen.sql).
// Version 1 ohne Sprachmodell; Antwort aus den Absätzen der Lektionen, mit Quelle.
export const feature: AkFeature = {
  key: 'fragen',
  titel: 'Frag die Akademie',
  wireframe: 'W17',
  bereich: 'lernen',
  kopfzeile: Knopf,
};
