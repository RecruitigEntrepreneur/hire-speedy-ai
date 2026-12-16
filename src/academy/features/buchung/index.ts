import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Einstieg = lazy(() => import('./Einstieg'));
const Weiter = lazy(() => import('./Seiten').then((m) => ({ default: m.Weiter })));
const PaketWahl = lazy(() => import('./Seiten').then((m) => ({ default: m.PaketWahl })));
const Rueckzahlung = lazy(() => import('./Seiten').then((m) => ({ default: m.Rueckzahlung })));
const Buchen = lazy(() => import('./Seiten').then((m) => ({ default: m.Buchen })));
const Gebucht = lazy(() => import('./Seiten').then((m) => ({ default: m.Gebucht })));

// W27 · Funnel: Einstieg mit Paket, Konto mit Code, Rückzahlung, Buchen (16.12.2026).
// „Dein Start“ (W14) belegt schon /start, deshalb heißt der Eingang /einstieg.
export const feature: AkFeature = {
  key: 'buchung',
  titel: 'Funnel: Einstieg, Konto mit Code, Buchung',
  wireframe: 'W27',
  bereich: 'vorher',
  routen: [
    { pfad: '/einstieg', Seite: Einstieg, oeffentlich: true },
    { pfad: '/weiter', Seite: Weiter },
    { pfad: '/paket', Seite: PaketWahl },
    { pfad: '/rueckzahlung', Seite: Rueckzahlung },
    { pfad: '/buchen', Seite: Buchen },
    { pfad: '/gebucht', Seite: Gebucht },
  ],
};
