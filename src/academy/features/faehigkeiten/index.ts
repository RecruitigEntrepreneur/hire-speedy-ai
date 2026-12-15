import { lazy } from 'react';
import { Target } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Stand = lazy(() => import('./Stand'));

// W22 · Deine 12 Fähigkeiten (Migration 20261210180100_academy_faehigkeiten.sql)
// Übersicht (W26): eine Zeile in „Dein Stand“.
export const feature: AkFeature = {
  key: 'faehigkeiten',
  titel: 'Deine 12 Fähigkeiten',
  wireframe: 'W22',
  bereich: 'pruefung',
  routen: [{ pfad: '/faehigkeiten', Seite }],
  nav: [{ text: 'Fähigkeiten', pfad: '/faehigkeiten', icon: Target, ort: 'mehr', reihenfolge: 20 }],
  stand: { Zeile: Stand, reihenfolge: 20 },
};
