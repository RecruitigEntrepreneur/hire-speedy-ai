import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));

// W12 · Eignungscheck mit Aufgaben und Gespräch
export const feature: AkFeature = {
  key: 'eignung',
  titel: 'Eignungscheck mit Aufgaben und Gespräch',
  wireframe: 'W12',
  bereich: 'vorher',
  routen: [{ pfad: '/bewerbung', Seite }],
};
