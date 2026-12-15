import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Held = lazy(() => import('./Held'));

// W25 · Nach dem Abschluss (Migration 20261210180400_academy_abschluss.sql, braucht W9).
// Übersicht (W26): große Kachel nur mit aktivem Abschluss.
export const feature: AkFeature = {
  key: 'abschluss',
  titel: 'Nach dem Abschluss',
  wireframe: 'W25',
  bereich: 'danach',
  routen: [{ pfad: '/abschluss', Seite }],
  held: { Held, vorrang: 10 },
};
