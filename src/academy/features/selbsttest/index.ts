import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));

// W11 · Selbsttest „Passt der Beruf zu dir?“
export const feature: AkFeature = {
  key: 'selbsttest',
  titel: 'Selbsttest „Passt der Beruf zu dir?“',
  wireframe: 'W11',
  bereich: 'vorher',
  routen: [{ pfad: '/selbsttest', Seite, oeffentlich: true }],
};
