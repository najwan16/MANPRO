import { getSimulation, getSimulationTasks } from '../data/catalog.js';
import { projectRoles, projectType, validateGroupDefinition } from '../data/projectModel.js';
import { makeId, readState, updateState } from '../utils/storage.js';
import { submittedTask } from '../assessment/rubricEngine.js';

function context(simulationId) {
  const state = readState();
  const email = state.user?.email;
  const simulation = getSimulation(simulationId);
  if (!email) throw Error('Masuk terlebih dahulu.');
  if (projectType(simulation) !== 'group') throw Error('Proyek ini dikerjakan secara individu.');
  validateGroupDefinition(simulation, getSimulationTasks(simulation));
  if (!state.entitlements.some(item => item.simulationId === simulationId && item.userEmail === email)) throw Error('Aktifkan akses pribadimu sebelum bergabung ke kelompok.');
  return { state, email, simulation };
}

function membership(state, simulationId, email) {
  return (state.groups || []).find(group => group.simulationId === simulationId && group.members.some(member => member.isSelf || member.email === email));
}

function assertCapacity(group, simulation, roleId) {
  const role = projectRoles(simulation).find(item => item.id === roleId);
  if (!role) throw Error('Pilih peran yang tersedia.');
  if (group.members.length >= Number(simulation.maxMembers)) throw Error('Kelompok sudah penuh.');
  if (group.members.filter(member => member.roleId === roleId).length >= Number(role.capacity)) throw Error('Kapasitas peran ini sudah penuh.');
}

export const groupAdapter = {
  getGroupForSimulation(simulationId) {
    const state = readState();
    if (!state.user) return null;
    return membership(state, simulationId, state.user.email) || null;
  },
  createGroup(simulationId, name, roleId) {
    const { state, email, simulation } = context(simulationId);
    if (membership(state, simulationId, email)) throw Error('Kamu sudah bergabung ke kelompok proyek ini.');
    name = String(name || '').trim();
    if (name.length < 3 || name.length > 60) throw Error('Nama kelompok harus terdiri dari 3–60 karakter.');
    const group = { id: makeId('group'), simulationId, name, inviteCode: Math.random().toString(36).slice(2, 8).toUpperCase(), status: 'forming', ownerEmail: email, members: [] };
    assertCapacity(group, simulation, roleId);
    group.members.push({ email, name: state.user.name, roleId, joinedAt: new Date().toISOString() });
    updateState(next => { next.groups ??= []; next.groups.push(group); const access = next.entitlements.find(item => item.simulationId === simulationId && item.userEmail === email); Object.assign(access, { projectMode: 'group', selectedRoleId: roleId, groupId: group.id }); });
    return group;
  },
  joinGroup(simulationId, inviteCode, roleId) {
    const { state, email, simulation } = context(simulationId);
    if (membership(state, simulationId, email)) throw Error('Kamu sudah bergabung ke kelompok proyek ini.');
    const group = (state.groups || []).find(item => item.simulationId === simulationId && item.inviteCode === String(inviteCode || '').trim().toUpperCase());
    if (!group) throw Error('Kode undangan tidak ditemukan.');
    if (group.status !== 'forming') throw Error('Kelompok sudah memulai proyek.');
    assertCapacity(group, simulation, roleId);
    updateState(next => { next.groups.find(item => item.id === group.id).members.push({ email, name: state.user.name, roleId, joinedAt: new Date().toISOString() }); const access = next.entitlements.find(item => item.simulationId === simulationId && item.userEmail === email); Object.assign(access, { projectMode: 'group', selectedRoleId: roleId, groupId: group.id }); });
    return this.getGroupForSimulation(simulationId);
  },
  leaveGroup(simulationId) {
    const { state, email } = context(simulationId);
    const group = membership(state, simulationId, email);
    if (!group) throw Error('Kamu belum bergabung ke kelompok.');
    if (group.status !== 'forming') throw Error('Tidak bisa keluar setelah proyek dimulai.');
    updateState(next => {
      const current = next.groups.find(item => item.id === group.id);
      const access = next.entitlements.find(item => item.simulationId === simulationId && item.userEmail === email);
      if (access) Object.assign(access, { selectedRoleId: null, groupId: null });
      current.members = current.members.filter(member => member.email !== email);
      if (!current.members.length) next.groups = next.groups.filter(item => item.id !== group.id);
      else if (current.ownerEmail === email) current.ownerEmail = current.members[0].email;
    });
  },
  startGroup(simulationId) {
    const { state, email } = context(simulationId);
    const group = membership(state, simulationId, email);
    if (!group) throw Error('Bergabung ke kelompok terlebih dahulu.');
    if (group.ownerEmail !== email) throw Error('Hanya pembuat kelompok yang dapat memulai proyek.');
    if (group.status !== 'forming') return group;
    updateState(next => { next.groups.find(item => item.id === group.id).status = 'active'; });
    return this.getGroupForSimulation(simulationId);
  },
  getGroupProgress(simulationId) {
    const state = readState();
    const group = this.getGroupForSimulation(simulationId);
    if (!group) return null;
    const simulation = getSimulation(simulationId);
    return group.members.map(member => {
      const tasks = getSimulationTasks(simulation, member.roleId);
      const attempt = [...state.attempts].reverse().find(item => item.owner === member.email && item.groupId === group.id && item.status !== 'abandoned');
      return { name: member.name, roleId: member.roleId, completed: tasks.filter(task => submittedTask(attempt?.tasks?.[task.id])).length, total: tasks.length };
    });
  },
  getSharedArtifacts(simulationId) {
    const group = this.getGroupForSimulation(simulationId);
    if (!group) return [];
    const state = readState();
    return (state.sharedArtifacts || []).filter(artifact => artifact.groupId === group.id).sort((a, b) => Date.parse(a.sharedAt) - Date.parse(b.sharedAt));
  },
  getReferenceArtifacts(simulationId) {
    const simulation = getSimulation(simulationId);
    return (simulation?.sharedArtifacts || []).map((content, index) => ({
      id: `reference-${simulationId}-${index + 1}`,
      simulationId,
      title: `Referensi proyek ${index + 1}`,
      content,
      artifactType: 'reference',
      ownerLabel: 'Referensi Proyek',
    }));
  },
  shareArtifact(simulationId, taskId, title = '') {
    const { state, email, simulation } = context(simulationId);
    const group = membership(state, simulationId, email);
    if (!group || group.status !== 'active') throw Error('Mulai proyek kelompok sebelum membagikan artefak.');
    const attempt = [...state.attempts].reverse().find(item => item.owner === email && item.groupId === group.id && item.status !== 'abandoned');
    const submission = attempt?.tasks?.[taskId] && submittedTask(attempt.tasks[taskId]);
    const task = getSimulationTasks(simulation, attempt?.roleId).find(item => item.id === taskId);
    if (!attempt || !submission || !task) throw Error('Selesaikan tugas sebelum membagikan artefak.');
    const artifact = {
      id: makeId('artifact'), groupId: group.id, simulationId, sourceSubmissionId: `${attempt.id}:${taskId}`,
      sourceAttemptId: attempt.id, sourceTaskId: taskId, ownerEmail: email, ownerName: state.user.name,
      ownerRoleId: attempt.roleId, title: String(title || task.deliverable || task.title).trim(),
      artifactType: Object.values(submission.answers || {}).some(value => value?.storagePath) ? 'file' : 'submission',
      answers: structuredClone(submission.answers || {}), sharedAt: new Date().toISOString(), visibility: 'group',
    };
    updateState(next => { next.sharedArtifacts ??= []; const index = next.sharedArtifacts.findIndex(item => item.groupId === group.id && item.sourceSubmissionId === artifact.sourceSubmissionId); if (index >= 0) next.sharedArtifacts[index] = artifact; else next.sharedArtifacts.push(artifact); });
    return artifact;
  },
  unshareArtifact(simulationId, artifactId) {
    const { state, email } = context(simulationId);
    const artifact = (state.sharedArtifacts || []).find(item => item.id === artifactId && item.ownerEmail === email);
    if (!artifact) throw Error('Artefak tidak ditemukan atau bukan milikmu.');
    updateState(next => { next.sharedArtifacts = (next.sharedArtifacts || []).filter(item => item.id !== artifactId); });
  },
};
