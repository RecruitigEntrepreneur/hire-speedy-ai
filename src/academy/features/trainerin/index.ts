import { lazy } from 'react';
import { ClipboardCheck } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Bereich = lazy(() => import('./Bereich'));
const Person = lazy(() => import('./Person'));
const Nachrichten = lazy(() => import('./Nachrichten'));
const Heute = lazy(() => import('./Heute'));

// W10 · Ansicht der Trainerin (Migration 20261210190100_academy_trainerin.sql)
// Übersicht mit drei Signalen und der Gruppe nach Name, Bereiche Abgaben, Fähigkeiten, Nicht aktiv,
// Bewerbungen, Seite je Person. Direktnachrichten der Trainerin an eine Person: in „Heute“ (W26) und auf
// /nachrichten (für alle Angemeldeten, jede Person sieht nur die eigenen).
export const feature: AkFeature = {
  key: 'trainerin',
  titel: 'Ansicht der Trainerin',
  wireframe: 'W10',
  bereich: 'trainerin',
  routen: [
    { pfad: '/trainerin', Seite },
    { pfad: '/trainerin/person/:person', Seite: Person },
    { pfad: '/trainerin/:bereich', Seite: Bereich },
    { pfad: '/nachrichten', Seite: Nachrichten },
  ],
  nav: [{ text: 'Trainerin', pfad: '/trainerin', icon: ClipboardCheck, ort: 'haupt', reihenfolge: 90, nurTrainerin: true }],
  heute: { Zeilen: Heute, reihenfolge: 10 },
};
