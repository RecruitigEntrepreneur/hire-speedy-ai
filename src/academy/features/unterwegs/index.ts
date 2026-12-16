import { lazy } from 'react';
import { Download } from 'lucide-react';
import type { AkFeature } from '../typen';

const Seite = lazy(() => import('./Seite'));
const Werkzeug = lazy(() => import('./Werkzeug'));

// W24 · Am Handy: offline und zum Hören. Keine Migration: gespeichert wird nur auf dem Gerät (IndexedDB).
export const feature: AkFeature = {
  key: 'unterwegs',
  titel: 'Am Handy: offline und zum Hören',
  wireframe: 'W24',
  bereich: 'lernen',
  routen: [{ pfad: '/unterwegs', Seite }],
  nav: [{ text: 'Unterwegs', pfad: '/unterwegs', icon: Download, ort: 'mehr', reihenfolge: 50 }],
  thema: { Werkzeug },
  // Beim Abmelden den Gerätespeicher leeren (gleicher Name wie in speicher.ts), damit nichts auf geteilten Geräten bleibt
  beimAbmelden: () => new Promise<void>((fertig) => {
    if (typeof indexedDB === 'undefined') return fertig();
    const r = indexedDB.deleteDatabase('matchunt-akademie-unterwegs');
    r.onsuccess = r.onerror = r.onblocked = () => fertig();
  }),
};
