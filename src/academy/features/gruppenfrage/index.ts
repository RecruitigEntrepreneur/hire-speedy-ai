import { lazy } from 'react';
import type { AkFeature } from '../typen';

const NachText = lazy(() => import('./NachText'));
const Heute = lazy(() => import('./Heute'));

// W16 · Frage an die Gruppe (Migration 20261210170200_academy_gruppenfrage.sql)
// Steckplatz nach dem Lesetext: für Ausgewählte „Du bist dran“, für die Trainerin „Frage an die Gruppe stellen“.
export const feature: AkFeature = {
  key: 'gruppenfrage',
  titel: 'Frage an die Gruppe',
  wireframe: 'W16',
  bereich: 'gruppe',
  thema: { NachText },
  // Übersicht (W26): offene Frage in „Heute“, heute beantwortet abgehakt
  heute: { Zeilen: Heute, reihenfolge: 30 },
};
