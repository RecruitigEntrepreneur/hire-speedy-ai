import { lazy } from 'react';
import { Library } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));

// W19 · Beispiel-Bibliothek (Migration 20261210160300_academy_beispiele.sql).
// Zeigt Inhalte in der Form des Übungsmandats und übernimmt sie dorthin; braucht deshalb W5.
export const feature: AkFeature = {
  key: 'beispiele',
  titel: 'Beispiel-Bibliothek',
  wireframe: 'W19',
  bereich: 'ueben',
  routen: [{ pfad: '/beispiele', Seite }],
  nav: [{ text: 'Beispiele', pfad: '/beispiele', icon: Library, ort: 'mehr', reihenfolge: 30 }],
};
