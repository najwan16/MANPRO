import test from 'node:test';
import assert from 'node:assert/strict';
import { mockApi as api } from '../src/services/mockAdapter.js';
import { getSimulation, getSimulationTasks } from '../src/data/catalog.js';
import { completion, weightedScore, certificateEligible } from '../src/assessment/rubricEngine.js';
import { validateGroupDefinition, tasksForRole } from '../src/data/projectModel.js';

class Storage { values = new Map(); getItem(key) { return this.values.get(key) ?? null; } setItem(key, value) { this.values.set(key, String(value)); } }
globalThis.localStorage = new Storage();

test('publikasi kelompok menolak tugas tanpa peran dan dependensi tanpa referensi', () => {
  const simulation = getSimulation('product-booking-team');
  const tasks = getSimulationTasks(simulation);
  assert.doesNotThrow(() => validateGroupDefinition(simulation, tasks));
  assert.throws(() => validateGroupDefinition(simulation, [{ ...tasks[0], roleId: 'unknown' }, tasks[1]]), /harus memiliki peran/);
  assert.throws(() => validateGroupDefinition(simulation, [{ ...tasks[0], sharedDependencies: [{ roleId: 'designer' }] }, tasks[1]]), /contoh referensi/);
  assert.doesNotThrow(() => validateGroupDefinition(simulation, [{ ...tasks[0], sharedDependencies: [{ roleId: 'designer', fallback: 'Contoh alur dari admin' }] }, tasks[1]]));
});

test('simulasi backend tersedia sebagai proyek kelompok lengkap', () => {
  const simulation = getSimulation('backend-api-team');
  const tasks = getSimulationTasks(simulation);
  assert.equal(simulation.projectType, 'group');
  assert.deepEqual(simulation.roles.map(role => role.id), ['api-developer', 'database-engineer', 'qa-devops']);
  assert.equal(simulation.maxMembers, 3);
  assert.equal(tasks.length, 4);
  assert.ok(tasks.some(task => task.shared));
  for (const role of simulation.roles) {
    assert.ok(getSimulationTasks(simulation, role.id).length >= 2, `${role.id} should receive the shared kickoff and its own task`);
  }
  assert.doesNotThrow(() => validateGroupDefinition(simulation, tasks));
});

test('tugas bersama masuk ke progres setiap role tanpa membuat role kosong menjadi nilai nol', () => {
  const simulation = { projectType: 'group', maxMembers: 2, roles: [
    { id: 'analyst', name: 'Analis', capacity: 1, description: 'Analisis' },
    { id: 'designer', name: 'Desainer', capacity: 1, description: 'Desain' },
  ] };
  const tasks = [
    { id: 'shared-brief', shared: true, title: 'Brief bersama', manualReview: false, weight: 50 },
    { id: 'analyst-task', roleId: 'analyst', title: 'Analisis', manualReview: false, weight: 50 },
    { id: 'designer-task', roleId: 'designer', title: 'Desain', manualReview: false, weight: 50 },
  ];
  assert.doesNotThrow(() => validateGroupDefinition(simulation, tasks));
  assert.deepEqual(tasksForRole(simulation, 'analyst', tasks).map(task => task.id), ['shared-brief', 'analyst-task']);
  assert.deepEqual(tasksForRole(simulation, 'designer', tasks).map(task => task.id), ['shared-brief', 'designer-task']);
});

test('ambang certificate mengikuti konfigurasi simulasi', () => {
  const tasks = [{ id: 'task', weight: 100, manualReview: false }];
  const attempt = { tasks: { task: { final: { assessment: { score: 75 } } } } };
  assert.equal(certificateEligible(tasks, attempt, { scoreThreshold: 80 }), false);
  assert.equal(certificateEligible(tasks, attempt, { scoreThreshold: 70 }), true);
});

test('anggota dapat membagikan submission miliknya ke tim dan membatalkannya', () => {
  const id = 'product-booking-team';
  api.reset();
  api.login('Dina', 'dina@example.com');
  api.checkout(id, 'qris');
  const group = api.createGroup(id, 'Tim Artefak', 'analyst');
  api.startGroup(id);
  const attempt = api.startAttempt(id);
  const task = getSimulationTasks(getSimulation(id), 'analyst')[0];
  api.saveDraft(task.id, { priority: 'availability' });
  api.submitTask(task.id);
  const shared = api.shareArtifact(id, task.id);
  assert.equal(shared.groupId, group.id);
  assert.equal(api.getSharedArtifacts(id).length, 1);
  api.unshareArtifact(id, shared.id);
  assert.equal(api.getSharedArtifacts(id).length, 0);
  assert.equal(api.getAttempt(attempt.id)?.tasks?.[task.id]?.final?.answers?.priority, 'availability');
  api.reset();
});

test('kelompok menjaga akses pribadi, kapasitas, dan penilaian sesuai peran meski peran lain kosong', () => {
  const id = 'product-booking-team';
  const simulation = getSimulation(id);
  api.reset();
  api.login('Alya', 'alya@example.com');
  assert.throws(() => api.createGroup(id, 'Tim Produk', 'analyst'), /Aktifkan akses/);
  api.checkout(id, 'qris');
  const group = api.createGroup(id, 'Tim Produk', 'analyst');
  assert.throws(() => api.createGroup(id, 'Lain', 'designer'), /sudah bergabung/);
  api.login('Bima', 'bima@example.com');
  api.checkout(id, 'qris');
  api.joinGroup(id, group.inviteCode, 'analyst');
  api.login('Citra', 'citra@example.com');
  assert.throws(() => api.joinGroup(id, group.inviteCode, 'designer'), /Aktifkan akses/);
  api.checkout(id, 'qris');
  assert.throws(() => api.joinGroup(id, group.inviteCode, 'analyst'), /penuh/);
  api.joinGroup(id, group.inviteCode, 'designer');
  api.leaveGroup(id);
  api.login('Alya', 'alya@example.com');
  api.startGroup(id);
  const attempt = api.startAttempt(id);
  assert.equal(attempt.roleId, 'analyst');
  assert.equal(attempt.groupId, group.id);
  const task = getSimulationTasks(simulation, 'analyst')[0];
  assert.throws(() => api.saveDraft('booking-flow', { information: 'schedule' }), /bukan tanggung jawab/);
  api.saveDraft(task.id, { priority: 'availability' });
  api.submitTask(task.id);
  assert.equal(completion(getSimulationTasks(simulation, 'analyst'), api.getActive(id)), true);
  assert.equal(weightedScore(getSimulationTasks(simulation, 'analyst'), api.getActive(id)), 100);
  assert.equal(api.getGroupProgress(id).length, 2);
  api.updateProfile({ name: 'Alya Baru', email: 'alya.baru@example.com', interest: '', avatarColor: 'navy' });
  assert.equal(api.getGroupForSimulation(id)?.ownerEmail, 'alya.baru@example.com');
  assert.equal(api.getAttempt(attempt.id)?.owner, 'alya.baru@example.com');
  api.reset();
});
