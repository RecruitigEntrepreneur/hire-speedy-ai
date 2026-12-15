// W15 · Daten der Video-Lektion (Migration 20261210150200_academy_video.sql):
// Kapitel, Transkript und Untertitel aus academy_lessons, Stand aus academy_video_progress,
// Notizen mit Zeitmarke in academy_notes (Spalte sekunde).
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { db, unwrap } from '../../lib/gruppe';

export interface Kapitel { sek: number; titel: string }
export interface Zeile { sek: number; text: string }
export interface VideoDaten { kapitel: Kapitel[]; transkript: Zeile[]; untertitel: string | null }
export interface ZeitNotiz { id: string; body: string; sekunde: number }

const aufsteigend = <T extends { sek: number }>(x: unknown): T[] =>
  Array.isArray(x) ? (x as T[]).filter((e) => typeof e?.sek === 'number').sort((a, b) => a.sek - b.sek) : [];

export function useVideoDaten(lessonId: string) {
  return useQuery({
    queryKey: ['academy', 'video', lessonId],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<VideoDaten> => {
      const { data, error } = await db.from('academy_lessons')
        .select('video_chapters,video_transcript,video_captions_url').eq('id', lessonId).maybeSingle();
      if (error) throw new Error(error.message);
      return {
        kapitel: aufsteigend<Kapitel>(data?.video_chapters),
        transkript: aufsteigend<Zeile>(data?.video_transcript),
        untertitel: data?.video_captions_url ?? null,
      };
    },
  });
}

export function useVideoStand(lessonId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'video-stand', user?.id, lessonId],
    enabled: !!user,
    staleTime: Infinity,
    queryFn: async (): Promise<{ sekunden: number; max_sekunden: number } | null> => {
      const { data, error } = await db.from('academy_video_progress').select('sekunden,max_sekunden').eq('lesson_id', lessonId).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
  });
}

export async function standMerken(lessonId: string, sekunden: number) {
  return unwrap<{ sekunden: number; max_sekunden: number }>(
    await db.rpc('academy_video_merken', { p_lesson: lessonId, p_sekunden: Math.floor(sekunden) }),
  );
}

export function useZeitNotizen(lessonId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['academy', 'notes', user?.id, 'video', lessonId],
    enabled: !!user,
    queryFn: async (): Promise<ZeitNotiz[]> => {
      const { data, error } = await db.from('academy_notes').select('id,body,sekunde')
        .eq('lesson_id', lessonId).not('sekunde', 'is', null).order('sekunde', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as ZeitNotiz[];
    },
  });
}

export async function zeitNotizAnlegen(lessonId: string, sekunde: number, body: string) {
  const { error } = await db.from('academy_notes').insert({ lesson_id: lessonId, quote: null, body: body.slice(0, 4000), sekunde: Math.floor(sekunde) });
  if (error) throw new Error(error.message);
}

export async function zeitNotizLoeschen(id: string) {
  const { error } = await db.from('academy_notes').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** 192 → „3:12“, 3725 → „1:02:05“ */
export function zeit(sek: number) {
  const s = Math.max(0, Math.floor(sek));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** Für Screenreader: „3 Minuten 12 Sekunden“ */
export function zeitGesprochen(sek: number) {
  const s = Math.max(0, Math.floor(sek));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return [m ? `${m} ${m === 1 ? 'Minute' : 'Minuten'}` : '', r || !m ? `${r} ${r === 1 ? 'Sekunde' : 'Sekunden'}` : ''].filter(Boolean).join(' ');
}
