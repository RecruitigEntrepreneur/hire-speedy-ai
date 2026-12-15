// Prüft die Inhalts-JSONs (modul-1..8.json) und erzeugt die Importdatei der Ausbildung.
// Aufruf: node scripts/akademie/build_import.mjs [inhalte-ordner] [ziel.json]
//   Standard: scripts/akademie/inhalte → scripts/akademie/ausbildung-import.json
// Die Datei wird im Admin unter Akademie › „Inhalte importieren“ eingespielt (nicht per Migration,
// Lovable lässt keine Daten in Migrationen zu). Feste IDs: erneutes Einspielen aktualisiert Texte,
// statt Doppelte anzulegen. Die Datei enthält die Lösungen – nie in den App-Code übernehmen.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const [dir = 'scripts/akademie/inhalte', out = 'scripts/akademie/ausbildung-import.json'] = process.argv.slice(2);

const uuid = (key) => {
  const h = createHash('md5').update('matchunt-akademie/' + key).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const errors = [];
const warn = [];
const modules = [];
for (let n = 1; n <= 8; n++) {
  const f = join(dir, `modul-${n}.json`);
  if (!existsSync(f)) { errors.push(`fehlt: modul-${n}.json`); continue; }
  let m;
  try { m = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { errors.push(`modul-${n}.json kein JSON: ${e.message}`); continue; }
  if (m.sort !== n) warn.push(`modul-${n}: sort=${m.sort}, wird auf ${n} gesetzt`);
  m.sort = n;
  if (!m.title || !m.description) errors.push(`modul-${n}: title/description fehlt`);
  if (!Array.isArray(m.lessons) || m.lessons.length !== 3) errors.push(`modul-${n}: ${m.lessons?.length} Themen statt 3`);
  (m.lessons ?? []).forEach((l, li) => {
    const tag = `modul-${n}/thema-${li + 1}`;
    if (!l.title || !l.body || !l.learning_goal) errors.push(`${tag}: title/body/learning_goal fehlt`);
    const words = (l.body ?? '').split(/\s+/).filter(Boolean).length;
    if (words < 250) warn.push(`${tag}: Lerntext nur ${words} Wörter`);
    if (!Array.isArray(l.questions) || l.questions.length < 5) errors.push(`${tag}: nur ${l.questions?.length} Fragen`);
    (l.questions ?? []).forEach((x, qi) => {
      const t = `${tag}/frage-${qi + 1}`;
      if (!x.prompt || !x.explanation) errors.push(`${t}: prompt/explanation fehlt`);
      if (x.type === 'single' || x.type === 'multi') {
        const ids = (x.options ?? []).map((o) => o.id);
        if (ids.length < 2 || new Set(ids).size !== ids.length) errors.push(`${t}: Optionen ungültig`);
        const c = x.type === 'single' ? [x.correct] : x.correct;
        if (!Array.isArray(c) || !c.length || c.some((id) => !ids.includes(id))) errors.push(`${t}: correct passt nicht zu den Optionen`);
        if (x.type === 'single' && typeof x.correct !== 'string') errors.push(`${t}: single braucht correct als Text`);
      } else if (x.type === 'order') {
        const ids = (x.items ?? []).map((o) => o.id);
        if (ids.length < 3 || new Set(ids).size !== ids.length) errors.push(`${t}: order braucht ≥3 eindeutige Schritte`);
      } else if (x.type === 'match') {
        if (!Array.isArray(x.pairs) || x.pairs.length < 2 || x.pairs.some((p) => !p.left || !p.right)) errors.push(`${t}: match braucht ≥2 vollständige Paare`);
        const rights = (x.pairs ?? []).map((p) => p.right);
        if (new Set(rights).size !== rights.length) errors.push(`${t}: rechte Seite doppelt`);
      } else errors.push(`${t}: unbekannter Typ ${x.type}`);
    });
  });
  modules.push(m);
}

if (errors.length) { console.error('FEHLER:\n' + errors.join('\n')); process.exit(2); }

const course = {
  id: uuid('course/ausbildung'),
  slug: 'ausbildung',
  title: 'Ausbildung zum Headhunter',
  description: 'Acht Module vom Spielfeld bis zur Selbstständigkeit: lernen, abfragen, testen. Wer am Ende die Zulassung besteht, arbeitet an echten Stellen auf Matchunt.',
  level: 'beginner',
  is_premium: false,
  sort_order: 0,
};
const data = { format: 'matchunt-akademie-import', version: 1, erzeugt: new Date().toISOString(), course, modules: [], lessons: [], questions: [], keys: [] };

for (const m of modules) {
  const mid = uuid(`module/${m.sort}`);
  data.modules.push({
    id: mid, course_id: course.id, title: m.title, sort_order: m.sort, description: m.description,
    test_question_count: m.test_question_count ?? 15, test_pass_pct: m.test_pass_pct ?? 80, test_retry_minutes: 120,
  });
  m.lessons.forEach((l, li) => {
    const lid = uuid(`lesson/${m.sort}/${li + 1}`);
    data.lessons.push({
      id: lid, module_id: mid, title: l.title, content_type: 'text', body: l.body, duration_min: Number(l.duration_min) || 8,
      is_premium: false, sort_order: li + 1, learning_goal: l.learning_goal, vorlage_title: l.vorlage_title ?? null,
      vorlage_body: l.vorlage_body ?? null, quiz_question_count: 5,
    });
    l.questions.forEach((x, qi) => {
      const qid = uuid(`question/${m.sort}/${li + 1}/${qi + 1}`);
      // Reihenfolge/Zuordnen: Kennungen ohne Muster, sonst verrät die Kennung die Lösung.
      const oid = (k) => createHash('md5').update(`matchunt-akademie/opt/${qid}/${k}`).digest('hex').slice(0, 8);
      let options; let correct;
      if (x.type === 'single' || x.type === 'multi') { options = x.options; correct = x.correct; }
      else if (x.type === 'order') {
        options = x.items.map((it, i) => ({ id: oid(`s${i}`), text: it.text }));
        correct = options.map((o) => o.id);
      } else {
        const left = x.pairs.map((p, i) => ({ id: oid(`l${i}`), text: p.left }));
        const right = x.pairs.map((p, i) => ({ id: oid(`r${i}`), text: p.right }));
        options = { left, right };
        correct = Object.fromEntries(left.map((lf, i) => [lf.id, right[i].id]));
      }
      data.questions.push({ id: qid, lesson_id: lid, type: x.type, case_text: x.case || null, prompt: x.prompt, options, sort_order: qi + 1, active: true });
      data.keys.push({ question_id: qid, correct, explanation: x.explanation });
    });
  });
}

writeFileSync(out, JSON.stringify(data, null, 1) + '\n');
console.log(`OK: ${data.modules.length} Module, ${data.lessons.length} Themen, ${data.questions.length} Fragen → ${out}`);
if (warn.length) console.log('Hinweise:\n' + warn.join('\n'));
