import { lazy } from 'react';
import type { AkFeature } from '../typen';

// W20 · Hinweise zum Entwurf (keine eigene Seite).
// Das Übungsmandat (W5) zeigt den Baustein bei Stück 1, 4 und 6, nur wenn featureAn('hinweise').
export { hinweiseFuer } from './regeln';
export type { Hinweis, HinweisFall } from './regeln';
export const Hinweise = lazy(() => import('./Hinweise'));

export const feature: AkFeature = {
  key: 'hinweise',
  titel: 'Hinweise zum Entwurf',
  wireframe: 'W20',
  bereich: 'ueben',
  entwurf: { Hinweise: Hinweise as unknown as NonNullable<NonNullable<AkFeature['entwurf']>['Hinweise']> },
};
