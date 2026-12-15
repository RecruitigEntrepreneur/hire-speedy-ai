import { lazy } from 'react';
import { Users } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Kachel = lazy(() => import('./Kachel'));
const Heute = lazy(() => import('./Heute'));
const Woche = lazy(() => import('./Woche'));

// W7 · Gruppe und Live-Runde (Migration 20261210170100_academy_gruppe_raum.sql)
// Live-Runden mit Aufzeichnung und Nacharbeit, Kanäle, Reflexionen, Lernpartner, Bedienung der Trainerin.
export const feature: AkFeature = {
  key: 'gruppe',
  titel: 'Gruppe und Live-Runde',
  wireframe: 'W7',
  bereich: 'gruppe',
  routen: [{ pfad: '/gruppe', Seite }],
  nav: [{ text: 'Gruppe', pfad: '/gruppe', icon: Users, ort: 'haupt', reihenfolge: 30 }],
  // Übersicht (W26): nächste Live-Runde als Kachel, Live-Runde und Reflexion in „Heute“, Termine in „Diese Woche“
  kachel: { Kachel, reihenfolge: 10 },
  heute: { Zeilen: Heute, reihenfolge: 20 },
  woche: Woche,
};
