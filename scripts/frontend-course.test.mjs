import test from 'node:test';
import assert from 'node:assert/strict';
import { mockApi as api } from '../src/services/mockAdapter.js';
import { getSimulation, getSimulationTasks } from '../src/data/catalog.js';
import { frontendPreviewDocument } from '../src/components/frontendPreview.js';
import { completion, certificateEligible, submittedTask } from '../src/assessment/rubricEngine.js';
import { writeState } from '../src/utils/storage.js';

class Storage { values = new Map(); getItem(key) { return this.values.get(key) ?? null; } setItem(key, value) { this.values.set(key, String(value)); } }
globalThis.localStorage = new Storage();

test('kelas Frontend menghasilkan proyek enam tahap dan sertifikat setelah seluruh tahap selesai', () => {
  const course = getSimulation('frontend-developer');
  const tasks = getSimulationTasks(course);
  assert.equal(tasks.length, 6);
  assert.equal(tasks.filter(task => task.coursePreview).length, 2);
  api.reset();
  api.login('Peserta Frontend', 'frontend@example.com');
  api.checkout(course.id, 'qris');
  const attempt = api.startAttempt(course.id);
  assert.equal(certificateEligible(tasks, attempt), false);
  for (const task of tasks) {
    const answers = Object.fromEntries(task.fields.map(field => [field.id,
      Object.hasOwn(task.expected, field.id) ? task.expected[field.id]
        : field.id === 'html' ? '<main><h1>RuangKita</h1><form><label for="kapasitas">Kapasitas</label><input id="kapasitas"><button type="submit">Cari</button></form><div id="hasil"></div></main>'
          : field.id === 'css' ? 'body{font-family:sans-serif;margin:auto;padding:2rem}form{display:flex;gap:1rem}@media(max-width:600px){form{display:block}button{width:100%}}'
            : field.id === 'javascript' ? 'const ruang=[{nama:"Cendana",kapasitas:8}];document.querySelector("form").addEventListener("submit",event=>{event.preventDefault();const cocok=ruang.filter(item=>item.kapasitas>=4);document.querySelector("#hasil").textContent=cocok.map(item=>item.nama).join(", ")})'
              : 'Hasil proyek: struktur halaman, implementasi interaksi, pengujian keyboard dan ponsel, serta catatan tindak lanjut untuk tim. '.repeat(3)]));
    api.saveDraft(task.id, answers);
    api.submitTask(task.id);
  }
  const pending = api.getAttempt(attempt.id);
  assert.equal(completion(tasks, pending), false);
  assert.equal(certificateEligible(tasks, pending), false);
  const state = api.state();
  const storedAttempt = state.attempts.find((item) => item.id === attempt.id);
  for (const task of tasks.filter((item) => item.manualReview)) {
    submittedTask(storedAttempt.tasks[task.id]).reviewStatus = 'reviewed';
    submittedTask(storedAttempt.tasks[task.id]).assessment = { score: 90, breakdown: [], rubricVersion: 'MENTOR-1' };
  }
  writeState(state);
  const completed = api.getAttempt(attempt.id);
  assert.equal(completion(tasks, completed), true);
  assert.equal(certificateEligible(tasks, completed), true);
  assert.match(completed.tasks['frontend-interaksi'].final.answers.javascript, /addEventListener/);
  api.reset();
});

test('pratinjau frontend memuat kode peserta tanpa dapat menutup tag script dan style lebih awal', () => {
  const doc = frontendPreviewDocument({ html: '<h1>RuangKita</h1>', css: 'body{color:teal}</style><script>bad()</script>', javascript: 'document.body.dataset.ready="yes";</script><script>bad()' });
  assert.match(doc, /<h1>RuangKita<\/h1>/);
  assert.match(doc, /<\\\/style>/);
  assert.match(doc, /<\\\/script>/);
  assert.match(doc, /Content-Security-Policy/);
  assert.match(doc, /connect-src 'none'/);
  assert.doesNotMatch(frontendPreviewDocument({ html: '<h1>RuangKita</h1>' }, { sandboxed: false }), /Content-Security-Policy/);
});
