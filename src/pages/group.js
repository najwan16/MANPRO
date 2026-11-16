import { api } from '../services/index.js';
import { getSimulation, getSimulationTasks } from '../data/catalog.js';
import { projectRoles, projectType } from '../data/projectModel.js';
import { esc } from '../utils/helpers.js';
import { A, ico } from '../components/ui.js';
import { submittedTask } from '../assessment/rubricEngine.js';

const roleName = (simulation, roleId) => simulation?.roles?.find(role => role.id === roleId)?.name || roleId || 'Belum dipilih';

function taskCards(simulation, member, attempt) {
  const tasks = getSimulationTasks(simulation, member?.roleId);
  return tasks.map((task, index) => {
    const done = Boolean(submittedTask(attempt?.tasks?.[task.id]));
    return `<div class="group-task-row"><span class="group-task-index ${done ? 'done' : ''}">${done ? ico('check') : String(index + 1).padStart(2, '0')}</span><div><b>${esc(task.title)}</b><small>${esc(task.deliverable || 'Hasil pekerjaan')}${task.shared ? ' · Tugas bersama' : ''}</small></div>${done ? '<span class="pill pill-green">Selesai</span>' : A(`workspace/${encodeURIComponent(task.id)}`, 'Lanjutkan', 'light btn-sm')}</div>`;
  }).join('');
}

export function GroupPage(simulationId, liveData = null) {
  const simulation = getSimulation(simulationId);
  if (projectType(simulation) !== 'group') return `<section class="container page-pad empty-state"><h1>Proyek kelompok tidak ditemukan</h1>${A('explore', 'Kembali ke katalog')}</section>`;
  const state = api.state();
  const group = api.getGroupForSimulation(simulationId);
  const roles = projectRoles(simulation);
  const member = group?.members.find(item => item.isSelf || item.email === state.user?.email);
  const role = roles.find(item => item.id === member?.roleId);
  const ownAttempt = group && api.getAttempts().find(item => item.groupId === group.id && item.roleId === member?.roleId);
  const ownTasks = getSimulationTasks(simulation, member?.roleId);
  const ownComplete = Boolean(ownAttempt && ownTasks.length && ownTasks.every(task => submittedTask(ownAttempt.tasks?.[task.id])));
  const progress = group ? api.getGroupProgress(simulationId) || [] : [];
  const localArtifacts = typeof api.getSharedArtifacts === 'function' ? api.getSharedArtifacts(simulationId) : [];
  const artifacts = liveData?.artifacts || (Array.isArray(localArtifacts) ? localArtifacts : []);
  const references = typeof api.getReferenceArtifacts === 'function' ? api.getReferenceArtifacts(simulationId) : (simulation.sharedArtifacts || []).map((content, index) => ({ id: `reference-${index}`, title: `Referensi proyek ${index + 1}`, content, ownerLabel: 'Referensi Proyek' }));
  const availableRoles = roles.map(item => {
    const taken = group?.members.filter(groupMember => groupMember.roleId === item.id).length || 0;
    return `<option value="${esc(item.id)}" ${taken >= Number(item.capacity) ? 'disabled' : ''}>${esc(item.name)} · ${taken}/${Number(item.capacity)}</option>`;
  }).join('');
  const roleInfo = `<div class="group-role-grid">${roles.map(item => {
    const taken = group?.members.filter(groupMember => groupMember.roleId === item.id).length || 0;
    return `<article class="content-panel"><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p><small>${taken ? `${taken}/${Number(item.capacity)} slot terisi` : 'Belum ada anggota untuk role ini.'}</small></article>`;
  }).join('')}</div>`;
  const teamRows = roles.map(item => {
    const members = group?.members.filter(groupMember => groupMember.roleId === item.id) || [];
    const memberRows = members.map(groupMember => {
      const itemProgress = progress.find(progressItem => progressItem.roleId === groupMember.roleId && progressItem.name === groupMember.name);
      return `<div class="group-member"><b>${esc(groupMember.name)}${groupMember.email === state.user?.email ? ' (kamu)' : ''}</b><span>${itemProgress?.completed || 0} dari ${itemProgress?.total || 0} tugas</span></div>`;
    }).join('');
    return `<article class="content-panel group-team-role"><header><h3>${esc(item.name)}</h3><span class="pill ${members.length ? 'pill-blue' : 'pill-soft'}">${members.length}/${Number(item.capacity)}</span></header>${memberRows || '<p class="group-muted">Belum ada anggota untuk role ini.</p>'}</article>`;
  }).join('');
  const artifactCards = artifacts.map(artifact => `<article class="group-artifact-card"><div class="group-artifact-icon">${ico(artifact.artifact_type === 'file' || artifact.artifactType === 'file' ? 'file' : 'briefcase')}</div><div><b>${esc(artifact.title)}</b><small>${esc(roleName(simulation, artifact.owner_role_id || artifact.ownerRoleId))} · ${esc(artifact.owner_name || artifact.ownerName || 'Anggota tim')} · ${artifact.shared_at || artifact.sharedAt ? esc(new Date(artifact.shared_at || artifact.sharedAt).toLocaleString('id-ID')) : 'Baru dibagikan'}</small></div>${artifact.storage_path ? `<button class="btn btn-light btn-sm" data-act="download-submission-file" data-path="${esc(artifact.storage_path)}">Unduh</button>` : ''}${(artifact.owner_user_id === state.user?.id || artifact.ownerEmail === state.user?.email) ? `<button class="btn btn-light btn-sm" data-act="unshare-group-artifact" data-simulation="${esc(simulationId)}" data-artifact="${esc(artifact.id)}">Batalkan</button>` : ''}</article>`).join('');
  const referenceCards = references.map(reference => `<article class="group-artifact-card"><div class="group-artifact-icon">${ico('file')}</div><div><b>${esc(reference.title)}</b><small>Referensi proyek · Tidak diklaim sebagai hasil peserta</small><p>${esc(reference.content || '')}</p></div></article>`).join('');
  const shareable = ownAttempt ? ownTasks.filter(task => submittedTask(ownAttempt.tasks?.[task.id]) && !artifacts.some(artifact => artifact.source_task_id === task.id || artifact.sourceTaskId === task.id)) : [];
  const taskPanel = group ? `<section class="group-panel" data-group-panel="tasks"><div class="content-panel group-workspace-intro"><span class="eyebrow">MY TASKS</span><h2>Tugas sesuai role kamu</h2><p>${esc(role?.description || 'Pilih role dan mulai kontribusimu dalam proyek ini.')}</p><div class="dashboard-progress-meta"><b>${ownTasks.filter(task => submittedTask(ownAttempt?.tasks?.[task.id])).length} dari ${ownTasks.length} tugas selesai</b><span>${ownTasks.length ? Math.round(ownTasks.filter(task => submittedTask(ownAttempt?.tasks?.[task.id])).length / ownTasks.length * 100) : 0}%</span></div></div><div class="content-panel group-task-list">${taskCards(simulation, member, ownAttempt) || '<p class="group-muted">Belum ada tugas untuk role ini.</p>'}</div>${shareable.length ? `<div class="content-panel"><h3>Bagikan hasil ke tim</h3><p>Bagikan submission yang sudah selesai agar anggota lain dapat menggunakannya sebagai konteks proyek.</p><div class="group-share-list">${shareable.map(task => `<button class="btn btn-light" data-act="share-group-artifact" data-simulation="${esc(simulationId)}" data-task="${esc(task.id)}">${ico('share')} Bagikan ${esc(task.title)}</button>`).join('')}</div></div>` : ''}</section>` : '';
  const teamPanel = group ? `<section class="group-panel" data-group-panel="team" hidden><div class="content-panel"><span class="eyebrow">TEAM</span><h2>Anggota dan artefak tim</h2><p>Kode undangan: <strong>${esc(group.inviteCode)}</strong> <button class="btn btn-light btn-sm" data-act="copy-group-code" data-code="${esc(group.inviteCode)}">Salin kode</button></p></div><div class="group-team-grid">${teamRows}</div><div class="content-panel"><h3>Artefak yang dibagikan</h3><p>Anggota lain hanya dapat melihat artefak yang dibagikan, bukan mengubah submission aslinya.</p>${artifactCards || '<p class="group-muted">Belum ada artefak yang dibagikan ke tim.</p>'}${referenceCards ? `<h3 class="group-reference-heading">Referensi proyek</h3>${referenceCards}` : ''}</div></section>` : '';
  const mentorPanel = group ? `<section class="group-panel" data-group-panel="mentor" hidden><div class="content-panel"><span class="eyebrow">MENTOR</span><h2>Pendampingan proyek</h2><p>${simulation.mentoringEnabled === false ? 'Simulasi ini belum mengaktifkan pendampingan mentor.' : 'Mentor dapat memberi arahan dan meninjau submission sesuai assignment.'}</p>${simulation.mentoringEnabled === false ? '' : `${A(`mentoring/${encodeURIComponent(simulationId)}`, 'Buka pendampingan', 'primary')}${A('chat', 'Buka Chat', 'light')}`}</div></section>` : '';
  return `<section class="container page-pad group-page"><div class="breadcrumbs"><a href="#/detail/${esc(simulationId)}">Detail proyek</a>${ico('chevron')}<span>Group Workspace</span></div><div class="eyebrow">PROYEK KELOMPOK</div><h1 class="page-title">${esc(simulation.caseName || simulation.title)}</h1><p class="page-intro">Kerjakan kontribusi sesuai role, bagikan artefak yang relevan, dan selesaikan proyek secara individual.</p>
  ${group ? `<div class="content-panel group-summary"><div><span class="pill pill-blue">${group.status === 'active' ? 'Sedang dikerjakan' : 'Menunggu dimulai'}</span><h2>${esc(group.name)}</h2><p>Peranmu: <b>${esc(role?.name || member?.roleId)}</b></p><p>${ownComplete ? 'Tugas role kamu sudah selesai.' : 'Role kosong tidak menghambat pengerjaanmu.'}</p></div><div class="group-actions">${group.status === 'forming' && (group.ownerIsSelf || group.ownerEmail === state.user?.email) ? `<button class="btn btn-primary" data-act="start-group" data-simulation="${esc(simulationId)}">Mulai proyek</button>` : ''}${group.status === 'forming' ? `<button class="btn btn-light" data-act="leave-group" data-simulation="${esc(simulationId)}">Keluar dari kelompok</button>` : ''}${ownComplete ? A(`report/${ownAttempt.id}`, `Lihat hasil saya ${ico('arrow')}`, 'primary') : ''}</div></div><div class="group-tabs" role="tablist"><button class="btn btn-light is-active" type="button" data-act="group-tab" data-tab="tasks" aria-selected="true">My Tasks</button><button class="btn btn-light" type="button" data-act="group-tab" data-tab="team" aria-selected="false">Team</button><button class="btn btn-light" type="button" data-act="group-tab" data-tab="mentor" aria-selected="false">Mentor</button></div>${taskPanel}${teamPanel}${mentorPanel}` : `<div class="content-panel group-setup-intro"><h2>Siapkan kelompok</h2><p>Pilih satu role, buat atau gabung kelompok, lalu mulai proyek. Akses simulasi harus aktif sebelum bergabung.</p></div><div class="group-forms"><form id="group-create-form" class="content-panel form-stack" data-simulation="${esc(simulationId)}"><h2>Buat kelompok</h2><label class="work-field"><span>Nama kelompok</span><input name="name" minlength="3" maxlength="60" required placeholder="Contoh: Tim Merpati"></label><label class="work-field"><span>Peran saya</span><select name="roleId" required><option value="">Pilih peran</option>${availableRoles}</select></label><button class="btn btn-primary" type="submit">Buat kelompok</button></form><form id="group-join-form" class="content-panel form-stack" data-simulation="${esc(simulationId)}"><h2>Gabung dengan kode</h2><label class="work-field"><span>Kode undangan</span><input name="inviteCode" maxlength="12" required placeholder="Masukkan kode dari teman"></label><label class="work-field"><span>Peran saya</span><select name="roleId" required><option value="">Pilih peran</option>${availableRoles}</select></label><button class="btn btn-light" type="submit">Gabung kelompok</button></form></div>`}
  <h2>Role dalam proyek</h2>${roleInfo}</section>`;
}
