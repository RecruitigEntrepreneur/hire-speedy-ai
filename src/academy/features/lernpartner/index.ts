import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Heute = lazy(() => import('./Heute'));

// W21 · Feedback für den Lernpartner (Migration 20261210170300_academy_lernpartner.sql)
// Erst eichen an zwei Musterbeispielen, dann Feedback zum Stück des Lernpartners nach der Rubrik, ohne Note.
export const feature: AkFeature = {
  key: 'lernpartner',
  titel: 'Feedback für den Lernpartner',
  wireframe: 'W21',
  bereich: 'gruppe',
  routen: [{ pfad: '/feedback', Seite }],
  // Übersicht (W26): „Feedback für Murat“ in „Heute“, nur wenn ein Stück auf Feedback wartet
  heute: { Zeilen: Heute, reihenfolge: 40 },
};
