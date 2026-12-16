import { lazy } from 'react';
import { Briefcase } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Kachel = lazy(() => import('./Kachel'));

// W5 · Übungsmandat: ein erfundener Fall in sieben Stücken (Migration 20261210160100_academy_uebungsmandat.sql)
export const feature: AkFeature = {
  key: 'uebungsmandat',
  titel: 'Übungsmandat',
  wireframe: 'W5',
  bereich: 'ueben',
  routen: [
    { pfad: '/uebungsmandat', Seite },
    { pfad: '/uebungsmandat/:stueck', Seite },
  ],
  nav: [{ text: 'Übungsmandat', pfad: '/uebungsmandat', icon: Briefcase, ort: 'mehr', reihenfolge: 10 }],
  // Übersicht (W26): das nächste offene Stück als Kachel
  kachel: { Kachel, reihenfolge: 30 },
};
