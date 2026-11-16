import test from "node:test";
import assert from "node:assert/strict";
import { mockApi as api } from "../src/services/mockAdapter.js";
import { tasks } from "../src/data/systemAnalyst.js";
import { ClassesPage, ClassDetailPage } from "../src/pages/classes.js";
import { formatPortfolio } from "../src/pages/portfolio.js";

class LocalStorageStub {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}
globalThis.localStorage = new LocalStorageStub();

test("kelas pertama mengalir dari daftar hingga proyek portofolio", () => {
  api.reset();
  assert.match(ClassesPage(), /Analisis Kebutuhan Produk Digital/);
  assert.match(ClassDetailPage("analisis-kebutuhan-produk"), /checkout\/system-analyst/);
  api.login("Nina Peserta", "nina.kelas@example.com");
  api.checkout("system-analyst", "qris");
  assert.match(ClassDetailPage("analisis-kebutuhan-produk"), /workspace\/requirements/);
  const attempt = api.startAttempt("system-analyst");
  for (const task of tasks) {
    const answers = Object.fromEntries([
      ...Object.entries(task.expected).map(([key, value]) => [key, structuredClone(value)]),
      ...task.fields.filter((field) => field.type === "textarea")
        .map((field) => [field.id, "Saya memeriksa kebutuhan pengguna dan merumuskan hasil yang dapat divalidasi bersama tim produk."]),
    ]);
    api.saveDraft(task.id, answers);
    api.submitTask(task.id);
  }
  const html = ClassDetailPage("analisis-kebutuhan-produk");
  assert.match(html, new RegExp(`portfolio/${attempt.id}`));
  assert.match(formatPortfolio(attempt.id), /Requirements Register/);
  api.reset();
});
