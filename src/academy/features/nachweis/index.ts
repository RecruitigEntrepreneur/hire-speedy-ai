import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Pruefseite = lazy(() => import('./Pruefseite'));
const Held = lazy(() => import('./Held'));

// W9 · Bescheid und Nachweis (Migration 20261210180300_academy_nachweis.sql, braucht W8).
// /nachweis/:nummer ist ohne Anmeldung erreichbar und zeigt nur freigegebene Nachweise.
// Übersicht (W26): große Kachel nach dem Bescheid („bestanden“ bis zum Ausstellen, „noch nicht“ bis zur neuen Probe).
export const feature: AkFeature = {
  key: 'nachweis',
  titel: 'Bescheid und Nachweis',
  wireframe: 'W9',
  bereich: 'pruefung',
  routen: [{ pfad: '/bescheid', Seite }, { pfad: '/nachweis/:nummer', Seite: Pruefseite, oeffentlich: true }],
  held: { Held, vorrang: 15 },
};
