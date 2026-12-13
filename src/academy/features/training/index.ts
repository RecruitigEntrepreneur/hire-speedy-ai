import { lazy } from 'react';
import { Phone } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Raum = lazy(() => import('./Raum'));
const Kachel = lazy(() => import('./Kachel'));

// W4 · Trainingsraum (Rollenspiel), Version 1 ohne KI: Gesprächsbaum mit Herrn Brandt
// (Migration 20261210160200_academy_training.sql)
export const feature: AkFeature = {
  key: 'training',
  titel: 'Trainingsraum (Rollenspiel)',
  wireframe: 'W4',
  bereich: 'ueben',
  routen: [
    { pfad: '/training', Seite },
    { pfad: '/training/:key', Seite: Raum },
  ],
  nav: [{ text: 'Üben', pfad: '/training', icon: Phone, ort: 'haupt', reihenfolge: 20 }],
  // Übersicht (W26): das nächste offene Training als Kachel
  kachel: { Kachel, reihenfolge: 20 },
};
