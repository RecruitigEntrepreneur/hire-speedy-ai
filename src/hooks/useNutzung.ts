import { useQuery } from '@tanstack/react-query';
import {
  ladeHeadhunter, ladeKunden, ladeUebersicht, ladeWeg, ladeZeitleiste, sucheNutzung,
} from '@/lib/nutzung';

/** Nutzung & Verhalten (Admin): eine Abfrage je Reiter, nur geladen, wenn der Reiter offen ist. */

const FRISCH = 60_000;

export const useNutzungUebersicht = (tage: number, mitTest: boolean, aktiv = true) =>
  useQuery({ queryKey: ['nutzung', 'uebersicht', tage, mitTest], queryFn: () => ladeUebersicht(tage, mitTest), enabled: aktiv, staleTime: FRISCH });

export const useNutzungWeg = (rolle: 'kunden' | 'headhunter', tage: number, mitTest: boolean, aktiv = true) =>
  useQuery({ queryKey: ['nutzung', 'weg', rolle, tage, mitTest], queryFn: () => ladeWeg(rolle, tage, mitTest), enabled: aktiv, staleTime: FRISCH });

export const useNutzungKunden = (tage: number, mitTest: boolean, aktiv = true) =>
  useQuery({ queryKey: ['nutzung', 'kunden', tage, mitTest], queryFn: () => ladeKunden(tage, mitTest), enabled: aktiv, staleTime: FRISCH });

export const useNutzungHeadhunter = (tage: number, mitTest: boolean, aktiv = true) =>
  useQuery({ queryKey: ['nutzung', 'headhunter', tage, mitTest], queryFn: () => ladeHeadhunter(tage, mitTest), enabled: aktiv, staleTime: FRISCH });

export const useNutzungSuche = (text: string, mitTest: boolean, aktiv = true) =>
  useQuery({ queryKey: ['nutzung', 'suche', text, mitTest], queryFn: () => sucheNutzung(text, mitTest), enabled: aktiv, staleTime: FRISCH });

export const useNutzungZeitleiste = (art: 'kunde' | 'headhunter' | null, id: string | null) =>
  useQuery({
    queryKey: ['nutzung', 'zeitleiste', art, id],
    queryFn: () => ladeZeitleiste(art as 'kunde' | 'headhunter', id as string),
    enabled: Boolean(art && id),
    staleTime: FRISCH,
  });
