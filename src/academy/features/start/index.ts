import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Held = lazy(() => import('./Held'));
const Heute = lazy(() => import('./Heute'));
const Woche = lazy(() => import('./Woche'));

// W14 · Dein Start: Ziel, Woche, Kalender (Tabelle academy_plans, Migration 20261210150100_academy_start.sql)
// Übersicht (W26): große Kachel vor dem Start ohne Plan, Lernblöcke in „Heute“ und „Diese Woche“.
export const feature: AkFeature = {
  key: 'start',
  titel: 'Dein Start: Ziel, Woche, Kalender',
  wireframe: 'W14',
  bereich: 'lernen',
  routen: [{ pfad: '/start', Seite }],
  held: { Held, vorrang: 40 },
  heute: { Zeilen: Heute, reihenfolge: 50 },
  woche: Woche,
};
