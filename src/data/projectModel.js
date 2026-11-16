// A missing type keeps published simulations compatible with the original flow.
export const projectType = simulation => simulation?.projectType === 'group' ? 'group' : 'individual';

export function projectRoles(simulation) {
  if (projectType(simulation) !== 'group') return [];
  return Array.isArray(simulation.roles) ? simulation.roles : [];
}

export function isSharedTask(task) {
  return task?.shared === true || task?.roleId === 'shared' || task?.roleId === 'common';
}

export function taskAppliesToRole(task, roleId) {
  if (isSharedTask(task)) return true;
  if (Array.isArray(task?.roleIds) && task.roleIds.includes(roleId)) return true;
  return task?.roleId === roleId;
}

export function tasksForRole(simulation, roleId, tasks) {
  if (projectType(simulation) !== 'group' || roleId === undefined) return tasks;
  return tasks.filter(task => taskAppliesToRole(task, roleId));
}

export function validateGroupDefinition(simulation, tasks) {
  if (projectType(simulation) !== 'group') return;
  const roles = projectRoles(simulation);
  if (!roles.length) throw Error('Proyek kelompok memerlukan setidaknya satu peran.');
  const roleIds = new Set();
  for (const role of roles) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(role.id || '') || roleIds.has(role.id)) throw Error('ID peran tidak valid atau duplikat.');
    if (!String(role.name || '').trim() || !String(role.description || '').trim()) throw Error('Nama dan deskripsi peran wajib diisi.');
    if (!Number.isInteger(Number(role.capacity)) || Number(role.capacity) < 1) throw Error('Kapasitas peran harus minimal satu peserta.');
    roleIds.add(role.id);
  }
  if (!Number.isInteger(Number(simulation.maxMembers)) || Number(simulation.maxMembers) < 1 || Number(simulation.maxMembers) > roles.reduce((sum, role) => sum + Number(role.capacity), 0)) throw Error('Batas anggota tidak sesuai kapasitas peran.');
  for (const task of tasks) {
    if (!isSharedTask(task) && !roleIds.has(task.roleId)) throw Error(`Tugas ${task.title || task.id} harus memiliki peran yang tersedia atau ditandai sebagai tugas bersama.`);
    for (const dependency of task.sharedDependencies || []) {
      if (!roleIds.has(dependency.roleId) || !String(dependency.fallback || '').trim()) throw Error(`Tugas ${task.title || task.id} memerlukan contoh referensi untuk peran yang mungkin kosong.`);
    }
  }
  for (const role of roles) if (!tasks.some(task => task.roleId === role.id || (Array.isArray(task.roleIds) && task.roleIds.includes(role.id)))) throw Error(`Peran ${role.name} belum memiliki tugas.`);
}
