import { lazy } from 'react';
import { Bell } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));

// W23 · Erinnerungen (Migration 20261210150500_academy_erinnerungen.sql). Versand ist noch nicht gebaut,
// geplant als Edge Function „academy-erinnerungen“ über send-email (siehe daten.ts).
export const feature: AkFeature = {
  key: 'erinnerungen',
  titel: 'Erinnerungen',
  wireframe: 'W23',
  bereich: 'lernen',
  routen: [{ pfad: '/einstellungen', Seite }],
  nav: [{ text: 'Erinnerungen', pfad: '/einstellungen', icon: Bell, ort: 'mehr', reihenfolge: 60 }],
};
