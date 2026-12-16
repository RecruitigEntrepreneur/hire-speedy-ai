import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertTriangle, CheckCircle2, FileUp, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const db = supabase as any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Importdatei aus scripts/akademie/build_import.mjs (Inhalte per Admin statt per Migration). */
interface ImportFile {
  format: string; version: number; erzeugt?: string;
  course: { id: string; slug: string; title: string; description: string; level: string; is_premium: boolean; sort_order: number };
  modules: { id: string; course_id: string; title: string }[];
  lessons: { id: string; module_id: string; title: string }[];
  questions: { id: string; lesson_id: string; type: string; prompt: string; options: unknown; active?: boolean }[];
  keys: { question_id: string; correct: unknown; explanation: string }[];
}

interface Preview {
  courseExists: boolean; coursePublished: boolean;
  modules: { neu: number; vorhanden: number };
  lessons: { neu: number; vorhanden: number };
  questions: { neu: number; vorhanden: number };
}

const TYPES = new Set(['single', 'multi', 'order', 'match']);

function check(d: ImportFile): string | null {
  if (d?.format !== 'matchunt-akademie-import' || d.version !== 1) return 'Das ist keine Importdatei der Akademie (erzeugt mit scripts/akademie/build_import.mjs).';
  if (!d.course?.id || !d.course.slug || !d.course.title) return 'Der Kurs in der Datei ist unvollständig.';
  const lists = [d.modules, d.lessons, d.questions, d.keys];
  if (lists.some((l) => !Array.isArray(l) || !l.length)) return 'Module, Themen, Fragen oder Lösungen fehlen in der Datei.';
  const moduleIds = new Set(d.modules.map((m) => m.id));
  const lessonIds = new Set(d.lessons.map((l) => l.id));
  const keyIds = new Set(d.keys.map((k) => k.question_id));
  if (d.modules.some((m) => m.course_id !== d.course.id)) return 'Ein Modul gehört nicht zum Kurs der Datei.';
  if (d.lessons.some((l) => !moduleIds.has(l.module_id))) return 'Ein Thema verweist auf ein Modul, das nicht in der Datei steht.';
  if (d.questions.some((q) => !lessonIds.has(q.lesson_id))) return 'Eine Frage verweist auf ein Thema, das nicht in der Datei steht.';
  if (d.questions.some((q) => !TYPES.has(q.type) || !q.prompt || !q.options)) return 'Eine Frage hat einen unbekannten Typ oder keinen Text.';
  if (d.questions.some((q) => !keyIds.has(q.id)) || d.keys.length !== d.questions.length) return 'Nicht zu jeder Frage gibt es genau eine Lösung.';
  if (d.keys.some((k) => !k.explanation?.trim())) return 'Bei einer Lösung fehlt die Begründung („Warum“).';
  return null;
}

/** IDs, die es in der Tabelle schon gibt (in Paketen, damit die Adresse kurz bleibt). */
async function existing(table: string, ids: string[]): Promise<Set<string>> {
  const found = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from(table).select('id').in('id', ids.slice(i, i + 100));
    if (error) throw new Error(error.message);
    (data ?? []).forEach((r: { id: string }) => found.add(r.id));
  }
  return found;
}

async function upsert(table: string, rows: object[], onConflict: string, step?: (done: number) => void) {
  for (let i = 0; i < rows.length; i += 50) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 50), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
    step?.(Math.min(i + 50, rows.length));
  }
}

const count = (ids: string[], have: Set<string>) => ({ neu: ids.filter((id) => !have.has(id)).length, vorhanden: ids.filter((id) => have.has(id)).length });

interface Props { open: boolean; onClose: () => void; onDone: () => void }

export function ContentImportDialog({ open, onClose, onDone }: Props) {
  const [file, setFile] = useState<ImportFile | null>(null);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [problem, setProblem] = useState('');
  const [checking, setChecking] = useState(false);
  const [running, setRunning] = useState('');
  const [done, setDone] = useState(false);

  const reset = () => { setFile(null); setFileName(''); setPreview(null); setProblem(''); setRunning(''); setDone(false); };
  const close = () => { if (running) return; reset(); onClose(); };

  const pick = async (f: File | undefined) => {
    reset();
    if (!f) return;
    setFileName(f.name);
    setChecking(true);
    try {
      let d: ImportFile;
      try { d = JSON.parse(await f.text()); } catch { throw new Error('Die Datei ist kein gültiges JSON.'); }
      const err = check(d);
      if (err) throw new Error(err);
      const { data: sameSlug, error } = await db.from('academy_courses').select('id,published').eq('slug', d.course.slug);
      if (error) throw new Error(error.message);
      const other = (sameSlug ?? []).find((c: { id: string }) => c.id !== d.course.id);
      if (other) throw new Error(`Es gibt schon einen anderen Kurs mit der Kurzadresse „${d.course.slug}“. Bitte den Kurs umbenennen oder löschen.`);
      const own: { published: boolean } | null = (sameSlug ?? []).find((c: { id: string }) => c.id === d.course.id)
        ?? (await db.from('academy_courses').select('id,published').eq('id', d.course.id).maybeSingle()).data;
      const [mods, less, qs] = await Promise.all([
        existing('academy_modules', d.modules.map((m) => m.id)),
        existing('academy_lessons', d.lessons.map((l) => l.id)),
        existing('academy_questions', d.questions.map((q) => q.id)),
      ]);
      setFile(d);
      setPreview({
        courseExists: !!own, coursePublished: !!own?.published,
        modules: count(d.modules.map((m) => m.id), mods),
        lessons: count(d.lessons.map((l) => l.id), less),
        questions: count(d.questions.map((q) => q.id), qs),
      });
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const run = async () => {
    if (!file) return;
    try {
      setRunning('Kurs …');
      // „Veröffentlicht“ bleibt, wie es ist: ein neuer Kurs startet unveröffentlicht.
      await upsert('academy_courses', [file.course], 'id');
      setRunning('Module …');
      await upsert('academy_modules', file.modules, 'id');
      setRunning('Themen …');
      await upsert('academy_lessons', file.lessons, 'id');
      // „Aktiv“ nicht überschreiben: im Admin abgeschaltete Fragen bleiben aus, neue sind aktiv.
      const questions = file.questions.map(({ active: _active, ...q }) => q);
      await upsert('academy_questions', questions, 'id', (n) => setRunning(`Fragen ${n} von ${questions.length} …`));
      await upsert('academy_question_keys', file.keys, 'question_id', (n) => setRunning(`Lösungen ${n} von ${file.keys.length} …`));
      setRunning('');
      setDone(true);
      toast.success('Inhalte eingespielt.');
      onDone();
    } catch (e) {
      setRunning('');
      setProblem(`Abgebrochen: ${(e as Error).message} Erneut einspielen ist gefahrlos, bereits Übernommenes wird nur aktualisiert.`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Inhalte importieren</DialogTitle>
          <DialogDescription>
            Spielt Kurs, Module, Themen und Fragenpool aus einer Importdatei ein. Die Datei erzeugt
            <code className="mx-1 rounded bg-muted px-1 text-xs">node scripts/akademie/build_import.mjs</code>
            im Projekt. Sie enthält die Lösungen – nicht weitergeben.
          </DialogDescription>
        </DialogHeader>

        {!done && (
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed p-4 hover:bg-muted/40">
            <FileUp className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm">{fileName || 'Importdatei auswählen (ausbildung-import.json)'}</span>
            <input type="file" accept="application/json,.json" className="sr-only" disabled={!!running} onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}

        {checking && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Datei wird geprüft …</p>}
        {problem && <p className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive" role="alert">{problem}</p>}

        {preview && file && !done && (
          <div className="space-y-3">
            <div className="rounded-lg border p-3 text-sm">
              <p className="font-medium">{file.course.title}</p>
              <p className="text-muted-foreground">
                {preview.courseExists ? `Kurs vorhanden, ${preview.coursePublished ? 'veröffentlicht' : 'nicht veröffentlicht'}` : 'Neuer Kurs, startet unveröffentlicht'}
              </p>
              <ul className="mt-2 space-y-0.5">
                {([['Module', preview.modules], ['Themen', preview.lessons], ['Fragen mit Lösung', preview.questions]] as const).map(([label, c]) => (
                  <li key={label}>{c.neu + c.vorhanden} {label} <span className="text-muted-foreground">({c.neu} neu, {c.vorhanden} werden aktualisiert)</span></li>
                ))}
              </ul>
            </div>
            {(preview.modules.vorhanden + preview.lessons.vorhanden + preview.questions.vorhanden > 0) && (
              <p className="flex gap-2 rounded-lg border border-warning/40 p-3 text-sm">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                Texte und Einstellungen aus der Datei überschreiben, was im Admin geändert wurde. Im Admin abgeschaltete Fragen
                bleiben aus; Fragen, die nicht in der Datei stehen, bleiben unverändert.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={close} disabled={!!running}>Abbrechen</Button>
              <Button onClick={run} disabled={!!running}>
                {running ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" /> {running}</> : 'Einspielen'}
              </Button>
            </div>
          </div>
        )}

        {done && file && (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-5 w-5 text-success" /> {file.questions.length} Fragen in {file.lessons.length} Themen eingespielt.</p>
            {!preview?.coursePublished && (
              <p className="text-sm text-muted-foreground">Der Kurs ist noch nicht veröffentlicht. Sobald alles stimmt, in der Kursliste den Schalter „Veröffentlicht“ umlegen.</p>
            )}
            <div className="flex justify-end"><Button onClick={close}>Schließen</Button></div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
