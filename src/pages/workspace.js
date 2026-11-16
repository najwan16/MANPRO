import { api, isSupabase } from "../services/index.js";
import { ico, A, optionInput, feedbackList } from "../components/ui.js";
import { esc, fieldName } from "../utils/helpers.js";
import { tasks, taskById } from "../data/systemAnalyst.js";
import { submittedTask } from "../assessment/rubricEngine.js";
import { CASE, getSimulation, getSimulationTasks, getProjectTask, getCompany } from "../data/catalog.js";
import { artifact } from "../components/artifacts.js";
import { projectType, projectRoles } from '../data/projectModel.js';

function taskSidebar(active, attempt, taskList, simulation) {
  const group = attempt.groupId ? api.getGroupForSimulation(attempt.simulationId) : null;
  const team = group ? `<div class="work-team"><b>${esc(group.name)}</b><small>Peranmu: ${esc(projectRoles(simulation).find(role => role.id === attempt.roleId)?.name || attempt.roleId)}</small><a href="#/group/${esc(attempt.simulationId)}">Lihat anggota dan progres</a></div>` : '';
  const mentor = simulation.id === 'frontend-developer' ? `<div class="work-team"><b>Pendampingan mentor</b><small>${isSupabase ? 'Diskusikan brief, kode, dan hasil proyekmu setelah admin menugaskan mentor.' : 'Ruang percakapan mentor tersedia saat aplikasi terhubung dengan layanan peserta.'}</small>${isSupabase ? `<a href="#/mentoring/frontend-developer">Buka ruang percakapan ${ico('arrow')}</a>` : ''}</div>` : '';
  return `<aside class="work-sidebar"><div class="work-sidebar-intro"><div class="eyebrow">RUANG KERJA</div><h3>${esc(simulation.caseName || simulation.title)}</h3><p>${esc(simulation.companyName || "Simulasi pekerjaan")}</p></div>${team}${mentor}<div class="work-tasks-nav">${taskList.map((task, index) => {
    const done = Boolean(submittedTask(attempt.tasks[task.id]));
    const allowed = index === 0 || Boolean(submittedTask(attempt.tasks[taskList[index - 1].id]));
    const content = `<span class="work-num">${done ? ico("check") : index + 1}</span><span><b>${esc(task.title)}</b><small>${done ? "Selesai" : allowed ? "Siap dikerjakan" : "Terkunci"}</small></span>`;
    const classes = `work-nav-item ${active === task.id ? "active" : ""} ${done ? "done" : ""} ${!allowed ? "locked" : ""}`;
    return allowed ? `<a href="#/workspace/${task.id}" class="${classes}">${content}</a>` : `<div class="${classes}" aria-disabled="true">${content}</div>`;
  }).join("")}</div><div class="work-help">${ico("info")} <span>${simulation.id === 'frontend-developer' ? 'Hasil kerja tersimpan otomatis. Serahkan tiap tahap untuk membuka tahap berikutnya.' : 'Jawaban tersimpan otomatis. Kirim setiap tugas untuk melanjutkan ke tahap berikutnya.'}</span></div></aside>`;
}

function taskFeedback(config, snapshot) {
  return `<div class="task-feedback"><div class="task-feedback-header"><div><div class="eyebrow">RUBRIK EVALUASI · ${esc(snapshot.assessment.rubricVersion)}</div><h3>Hasil tugas: <span class="score-pill ${snapshot.assessment.score >= 70 ? "score-good" : snapshot.assessment.score >= 40 ? "score-mid" : "score-low"}">${snapshot.assessment.score}/100</span></h3><p>Penilaian dihitung dari jawaban yang kamu kirim. Baca masukan untuk memahami hasilnya.</p></div>${ico("clipboard")}</div>${feedbackList(snapshot.assessment)}</div>`;
}

export function genericArtifact(config, answers) {
  const preview = config.coursePreview ? `<div class="frontend-preview"><div class="frontend-preview-head"><div><b>Pratinjau prototipe</b><p>Jalankan kode di panel terpisah untuk memeriksa hasil di browser.</p></div><div class="frontend-preview-actions"><button type="button" class="btn btn-light" data-act="preview-frontend" data-preview-answers="${esc(JSON.stringify(answers))}">Jalankan pratinjau</button><button type="button" class="btn btn-light" data-act="download-frontend" data-preview-answers="${esc(JSON.stringify(answers))}">Unduh prototipe HTML</button></div></div><iframe title="Pratinjau proyek frontend" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer" loading="lazy"></iframe></div>` : '';
  return `<div class="artifact-doc"><div class="artifact-doc-title">${esc(config.deliverable)}</div>${config.fields.map((field) => `<div class="artifact-record"><b>${esc(field.label)}</b><p>${esc(fieldName(field, answers[field.id]))}</p></div>`).join("")}</div>${preview}`;
}

export function WorkspacePage(id) {
  const projectTask = getProjectTask(id);
  const systemTask = projectTask ? null : taskById(id);
  const simulationId = projectTask?.simulationId || "system-analyst";
  const simulation = getSimulation(simulationId);
  const group = projectType(simulation) === 'group' ? api.getGroupForSimulation(simulationId) : null;
  const attempt = api.getActive(simulationId) || (api.hasAccess(simulationId) && (!group || group.status === 'active') ? api.startAttempt(simulationId) : null);
  if (projectType(simulation) === 'group' && (!group || group.status !== 'active')) return `<section class="container page-pad empty-state"><h2>Siapkan kelompok terlebih dahulu</h2>${A(`group/${simulationId}`, 'Buka halaman kelompok', 'primary')}</section>`;
  const taskList = getSimulationTasks(simulation, attempt?.roleId);
  if (projectType(simulation) === 'group' && !taskList.some(task => task.id === id)) return `<section class="container page-pad empty-state"><h2>Tugas ini bukan tanggung jawab peranmu</h2>${A(`group/${simulationId}`, 'Kembali ke kelompok', 'primary')}</section>`;
  const taskIndex = taskList.findIndex((task) => task.id === id);
  const rawConfig = projectTask || systemTask || tasks[0];
  const config = systemTask ? rawConfig : {
    ...rawConfig,
    number: taskIndex + 1,
    kicker: projectRoles(simulation).find(role => role.id === attempt?.roleId)?.name || simulation.role,
    description: rawConfig.question || rawConfig.description,
    briefing: rawConfig.briefing || rawConfig.question,
    readTime: rawConfig.duration || rawConfig.readTime,
    fields: rawConfig.fields || [{ id: "response", label: "Jawaban dan langkah yang kamu rekomendasikan", type: "textarea", minlength: 20, placeholder: "Tuliskan analisismu, alasan, dan hasil yang diminta pada tugas ini..." }],
    expected: rawConfig.expected,
    weights: rawConfig.weights,
    feedback: rawConfig.feedback,
  };
  if (!attempt) return `<section class="container page-pad empty-state"><h2>Mulai simulasi terlebih dahulu</h2>${A(`detail/${simulationId}`, "Kembali ke detail simulasi")}</section>`;
  const previous = taskList[config.number - 2];
  if (previous && !submittedTask(attempt.tasks[previous.id])) return `<section class="container page-pad empty-state"><h2>Tugas belum terbuka</h2><p>Selesaikan tugas sebelumnya.</p>${A(`workspace/${taskList[0].id}`, "Kembali ke tugas awal")}</section>`;

  const data = attempt.tasks[id] || { draft: {} };
  const submission = submittedTask(data);
  const durationMinutes = Number(String(config.readTime).match(/\d+/)?.[0]) || 20;
  const isFrontendProject = simulationId === 'frontend-developer';
  const timer = submission || isFrontendProject ? null : api.startTaskTimer(attempt.id, config.id, durationMinutes);
  const remaining = timer ? Math.max(0, Math.ceil((timer.expiresAt - Date.now()) / 1000)) : 0;
  const timeLabel = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
  const draft = config.id === 'frontend-interaksi' && !Object.keys(data.draft || {}).length
    ? { html: attempt.tasks['frontend-bangun']?.final?.answers?.html || '', css: attempt.tasks['frontend-bangun']?.final?.answers?.css || '' }
    : data.draft || {};
  const next = taskList[config.number];
  const finished = taskList.filter((task) => submittedTask(attempt.tasks[task.id])).length;
  const company = getCompany(simulation?.company)?.name || 'Perusahaan simulasi';
  const companyCase = simulation?.caseName || CASE.name;
  const caseProblem = simulation?.caseProblem || CASE.problem;
  const artifactView = systemTask ? artifact(config, submission?.answers || draft) : genericArtifact(config, submission?.answers || draft);

  return `<section class="workspace-shell container-wide">${taskSidebar(config.id, attempt, taskList, { ...simulation, companyName: company })}<div class="work-main"><div class="breadcrumbs work-crumb"><a href="#/dashboard">Dashboard</a>${ico("chevron")}<a href="#/progress">Progres Saya</a>${ico("chevron")}<span>${isFrontendProject ? 'Tahap' : 'Tugas'} ${config.number} dari ${taskList.length}</span></div><div class="work-header"><div><div class="eyebrow">${isFrontendProject ? 'TAHAP' : 'TUGAS'} ${String(config.number).padStart(2, "0")} · ${esc(config.kicker.toUpperCase())}</div><h1>${esc(config.title)}</h1><p>${esc(config.description)}</p></div>${submission ? `<div class="work-duration">${ico("check-circle")} Selesai</div>` : isFrontendProject ? '' : `<div class="challenge-time dynamic-countdown work-countdown" id="task-countdown" data-attempt="${esc(attempt.id)}" data-task="${esc(config.id)}" data-expires="${timer.expiresAt}" role="timer" aria-live="polite">${ico("clock")} ${timeLabel}</div>`}</div><div class="workspace-progress"><div><b>Progres proyek</b><span>${finished} dari ${taskList.length} tugas selesai</span></div><div class="dashboard-progress-track" role="progressbar" aria-label="Progres tugas proyek" aria-valuenow="${finished}" aria-valuemin="0" aria-valuemax="${taskList.length}"><span style="width:${(finished / taskList.length) * 100}%"></span></div></div><div class="workspace-context">${simulation?.sharedArtifacts?.length ? `<div class="content-panel"><b>Referensi proyek dari admin</b>${simulation.sharedArtifacts.map(item => `<p>${esc(item)}</p>`).join("")}</div>` : ""}${(config.sharedDependencies || []).length ? `<div class="content-panel"><b>Referensi lintas peran</b>${config.sharedDependencies.map(item => `<p>${esc(item.fallback)}</p>`).join("")}</div>` : ""}<div class="pm-card compact-pm"><span class="avatar">${esc(getCompany(simulation?.company)?.initials || "SM")}</span><div><span class="pm-meta">PENGANTAR · ${esc(company.toUpperCase())}</span><p>${esc(config.briefing)}</p></div></div><div class="workspace-support"><b>Studi kasus</b><p>${esc(companyCase)}: ${esc(caseProblem)}</p><b>Hasil tugas</b><p>${esc(config.deliverable)}</p></div></div>
  ${submission ? `<div class="workspace-finished-note">${ico("check-circle")} ${isFrontendProject ? 'Tahap' : 'Tugas'} selesai · Hasil pengiriman tersimpan</div>${submission.assessment ? taskFeedback(config, submission) : `<div class="hint-card">${ico("info")}<span>${submission.reviewStatus === "pending" ? "Jawaban berhasil dikirim dan sedang menunggu pemeriksaan admin. Nilai serta feedback akan muncul setelah penilaian selesai." : "Jawaban tersimpan. Tinjau hasil tugas dan deliverable sebelum melanjutkan."}</span></div>`}<section class="content-panel artifact-preview" id="submitted-artifact"><div class="eyebrow">DOKUMEN HASIL KERJA</div><h2>${esc(config.deliverable)}</h2>${artifactView}</section><div class="work-complete-actions">${next ? A(`workspace/${next.id}`, `Lanjut ke ${isFrontendProject ? 'Tahap' : 'Tugas'} Berikutnya ${ico("arrow")}`, "primary btn-lg") : A(`detail/${simulationId}`, "Kembali ke Detail Simulasi", "primary btn-lg")}${A("progress", "Lihat Progres", "light")}</div>` : `<div class="content-panel work-editor"><div class="editor-head"><div><div class="eyebrow">RUANG KERJA · ${isFrontendProject ? 'TAHAP' : 'TUGAS'} ${config.number}</div><h2>${esc(config.deliverable)}</h2><p>${isFrontendProject ? 'Kerjakan hasil proyek ini, simpan draf, lalu serahkan untuk melanjutkan ke tahap berikutnya.' : 'Jawab soal, simpan draf otomatis, lalu kirim untuk membuka tugas berikutnya.'}</p></div><span class="autosave" id="autosave">${ico("check-circle")} Draf tersimpan otomatis</span></div><form id="task-work-form" data-task="${esc(config.id)}" class="form-stack">${config.fields.map((field) => optionInput(field, draft[field.id])).join("")}<div class="form-foot"><span>${ico("shield")} ${isFrontendProject ? 'Draf tersimpan otomatis selama kamu mengerjakan proyek.' : 'Timer berjalan selama tugas dibuka dan tetap tersimpan setelah refresh.'}</span><div class="workspace-form-actions"><button type="button" class="btn btn-light" data-act="save-work-draft" data-task="${esc(config.id)}">Simpan Draf</button><button type="submit" class="btn btn-primary">${isFrontendProject ? 'Serahkan Hasil' : 'Kirim Tugas'} ${ico("arrow")}</button></div></div></form></div><section class="content-panel artifact-preview"><div class="eyebrow">PRATINJAU DOKUMEN</div><h2>${esc(config.deliverable)}</h2><p>Dokumen berikut dibentuk dari jawabanmu.</p><div id="live-artifact">${artifactView}</div></section>`}</div></section>`;
}
