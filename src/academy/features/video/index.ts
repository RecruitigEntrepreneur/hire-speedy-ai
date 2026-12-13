import { lazy } from 'react';
import type { AkFeature } from '../typen';

const Video = lazy(() => import('./Player'));

// W15 · Video-Lektion mit Kapiteln und Transkript (Migration 20261210150200_academy_video.sql).
// Erscheint im Thema nur, wenn die Lektion eine video_url hat.
export const feature: AkFeature = {
  key: 'video',
  titel: 'Video-Lektion mit Kapiteln und Transkript',
  wireframe: 'W15',
  bereich: 'lernen',
  thema: { Video },
};
