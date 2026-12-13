import { lazy } from 'react';
import { GraduationCap } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Arbeitsprobe = lazy(() => import('./Arbeitsprobe'));
const Pruefen = lazy(() => import('./Pruefen'));
const WegZurPruefung = lazy(() => import('./WegZurPruefung'));
const Held = lazy(() => import('./Held'));
const Stand = lazy(() => import('./Stand'));
const Woche = lazy(() => import('./Woche'));

// W8 · Zulassung und Arbeitsprobe (Migration 20261210180200_academy_zulassung.sql, braucht W22).
// /pruefen ist nur für Prüfende: kein Menüpunkt, ein Link auf /zulassung, die Seite prüft die Rolle selbst.
// Übersicht (W26): große Kachel von Modul 8 bis zum Bescheid, Zeile „Prüfung“ in „Dein Stand“, Frist und
// Live-Prüfung in „Diese Woche“. Darunter der Block „Weg zur Prüfung“ (WegZurPruefung.tsx), wenn alle Module bestanden sind.
export const feature: AkFeature = {
  key: 'zulassung',
  titel: 'Zulassung und Arbeitsprobe',
  wireframe: 'W8',
  bereich: 'pruefung',
  routen: [
    { pfad: '/zulassung', Seite },
    { pfad: '/arbeitsprobe', Seite: Arbeitsprobe },
    { pfad: '/pruefen', Seite: Pruefen },
  ],
  nav: [{ text: 'Zulassung', pfad: '/zulassung', icon: GraduationCap, ort: 'mehr', reihenfolge: 40 }],
  held: { Held, vorrang: 20 },
  stand: { Zeile: Stand, reihenfolge: 90 },
  woche: Woche,
  pruefungsweg: WegZurPruefung,
};
