import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Held = lazy(() => import('./Held'));
const Woche = lazy(() => import('./Woche'));

// W13 · Zusage und Platz (Migration 20261210140300_academy_platz.sql, braucht W12).
// Übersicht (W26): große Kachel, solange die Bewerbung nicht angenommen ist; das Gespräch in „Diese Woche“.
export const feature: AkFeature = {
  key: 'platz',
  titel: 'Zusage und Platz',
  wireframe: 'W13',
  bereich: 'vorher',
  routen: [{ pfad: '/platz', Seite }],
  held: { Held, vorrang: 30 },
  woche: Woche,
};
