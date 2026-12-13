import test from "node:test";
import assert from "node:assert/strict";
import { mockApi as api } from "../src/services/mockAdapter.js";
import { simulations, getEnabledSimulations, getSimulationTasks, getSimulation, hydrateCatalog, isSimulationEnabled } from "../src/data/catalog.js";
import { HomePage, productCard } from "../src/pages/home.js";
import { DetailPage } from "../src/pages/detail.js";
import { WorkspacePage } from "../src/pages/workspace.js";
import { ProgressPage } from "../src/pages/progress.js";
import { ReportPage } from "../src/pages/report.js";
import { tasks as systemAnalystTasks } from "../src/data/systemAnalyst.js";

class LocalStorageStub {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
  clear() { this.values.clear(); }
}

globalThis.localStorage = new LocalStorageStub();

test("enabled catalog keeps the System Analyst journey discoverable", () => {
  assert.equal(isSimulationEnabled("system-analyst"), true);
  assert.ok(getEnabledSimulations().some((simulation) => simulation.id === "system-analyst"));
  assert.equal(systemAnalystTasks.length, 3);
});

const validAnswers = (task) => Object.fromEntries(task.fields.map((field) => {
  if (field.id === 'html') return [field.id, '<main><h1>RuangKita</h1><form id="cari"><label for="kapasitas">Kapasitas</label><input id="kapasitas" type="number"><button type="submit">Cari ruang</button></form><div id="hasil"></div></main>'];
  if (field.id === 'css') return [field.id, 'body{font-family:sans-serif;max-width:900px;margin:auto;padding:2rem}form{display:flex;gap:1rem}@media(max-width:600px){form{display:block}button{width:100%}}'];
  if (field.id === 'javascript') return [field.id, 'const ruang=[{nama:"Cendana",kapasitas:8}];document.querySelector("form").addEventListener("submit",event=>{event.preventDefault();const cocok=ruang.filter(item=>item.kapasitas>=Number(document.querySelector("input").value));document.querySelector("#hasil").textContent=cocok.map(item=>item.nama).join(", ")})'];
  if (Object.hasOwn(task.expected || {}, field.id)) return [field.id, structuredClone(task.expected[field.id])];
  if (field.type === "textarea") return [field.id, "Saya menyusun hasil pekerjaan berdasarkan brief, memeriksa kebutuhan pengguna, menguji setiap interaksi, dan mencatat keputusan teknis untuk tim produk. ".repeat(Math.ceil((field.minlength || 1) / 140) + 1)];
  if (field.type === "multi") return [field.id, field.options.slice(0, field.minSelections || 1).map(([value]) => value)];
  return [field.id, field.options.find(([value]) => value)?.[0] || "valid"];
}));

test("landing, catalog cards, and details render for every available role", () => {
  api.reset();
  assert.match(HomePage(), /Kenali pekerjaan/);
  for (const simulation of getEnabledSimulations()) {
    const card = productCard(simulation);
    assert.match(card, new RegExp(simulation.role.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(card, /Tersedia/);
    const detail = DetailPage(simulation.id);
    assert.match(detail, new RegExp(simulation.role.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(detail, /Pilih Batch &amp;?Daftar|Pilih Batch & Daftar/);
    assert.equal((detail.match(/class="syllabus-item simulation-task-item"/g) || []).length, getSimulationTasks(simulation).length);
  }
  api.reset();
});

test("workspace, report, and progress reflect every authored project stage", () => {
  api.reset();
  api.login("Peserta Uji", "peserta.uji@example.com");

  for (const simulation of simulations.filter(item => item.projectType !== 'group')) {
    const taskList = getSimulationTasks(simulation);
    assert.ok(taskList.length > 0, `${simulation.id} should have project stages`);
    api.checkout(simulation.id, "qris");
    const attempt = api.startAttempt(simulation.id);
    const workspace = WorkspacePage(taskList[0].id);
    assert.match(workspace, /workspace-shell/);
    assert.match(workspace, new RegExp(`${simulation.id === 'frontend-developer' ? 'Tahap' : 'Tugas'} 1 dari ${taskList.length}`));

    for (const task of taskList) {
      api.saveDraft(task.id, validAnswers(task));
      api.submitTask(task.id);
    }

    const progress = ProgressPage();
    assert.match(progress, new RegExp(`${simulation.role}[\\s\\S]*?${taskList.length} dari ${taskList.length} tugas dikirim`));
    assert.match(progress, /100%/);
    assert.match(progress, simulation.id === 'frontend-developer' ? /Menunggu penilaian mentor|Mengerjakan proyek/ : /score-pill/);
    assert.doesNotMatch(progress, /NaN/);

    const report = ReportPage(attempt.id);
    assert.match(report, new RegExp(`${taskList.length} dari ${taskList.length} tugas dikirim`));
    assert.doesNotMatch(report, /0 dari 0|NaN/);
  }

  api.reset();
});

test("catalog access state changes from available to active after demo checkout", () => {
  api.reset();
  api.login("Peserta Uji", "peserta.uji@example.com");
  const simulation = simulations.find((item) => item.id === "uiux-designer");
  assert.match(productCard(simulation), /Tersedia/);
  api.checkout(simulation.id, "qris");
  assert.match(productCard(simulation), /Simulasi Aktif/);
  api.reset();
});

test("a newly created simulation opens its authored task after demo access is activated", () => {
  const task = { id: "new-simulation-task-1", number: 1, title: "Analisis kebutuhan", duration: "20 menit",
    question: "Pilih jawaban yang tepat", deliverable: "Catatan analisis", fields: [{ id: "answer", label: "Jawaban soal", type: "textarea", minlength: 1 }] };
  hydrateCatalog([], [{ id: "new-simulation", company_id: "missing", role_name: ".", title: "Analisis Produk", price_idr: 19000, status: "ready", definition: { projectTasks: [task] } }], []);
  const simulation = getSimulation("new-simulation");
  assert.match(productCard(simulation), /Analisis Produk/);
  api.reset();
  api.login("Peserta Baru", "peserta-baru@example.com");
  api.checkout(simulation.id, "qris");
  api.startAttempt(simulation.id);
  const workspace = WorkspacePage(task.id);
  assert.match(workspace, /Analisis kebutuhan/);
  assert.match(workspace, /Jawaban soal/);
  assert.match(workspace, /task-work-form/);
});
