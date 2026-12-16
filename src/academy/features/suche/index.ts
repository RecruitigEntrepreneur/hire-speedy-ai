import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Knopf = lazy(() => import('./Knopf'));

// W18 · Suche über alles (Migration 20261210150400_academy_suche.sql; nutzt die Absätze aus W17).
// Lupe in der Kopfzeile, ⌘K / Strg+K öffnet die Suche.
export const feature: AkFeature = {
  key: 'suche',
  titel: 'Suche über alles',
  wireframe: 'W18',
  bereich: 'lernen',
  kopfzeile: Knopf,
};
