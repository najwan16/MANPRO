import { api } from "../services/index.js";
import { ico, A, scoreTag } from "../components/ui.js";
import { esc, dated } from "../utils/helpers.js";
import { weightedScore, submittedTask, allSubmitted } from "../assessment/rubricEngine.js";
import { getSimulation, getSimulationTasks, getCompany, CASE } from "../data/catalog.js";
import { getBatch } from "../data/batches.js";

export function ProgressPage(mentoringData = null) {
  const followed = api.getMySimulations ? api.getMySimulations() : [];
  return `<section class="container page-pad progress-page"><div class="eyebrow">PROGRES SAYA</div><h1 class="page-title">Proyek yang kamu ikuti</h1><p class="page-intro">Semua proyek yang sudah kamu akses ada di sini. Buka isinya untuk melihat tahapan, melanjutkan pekerjaan, atau meninjau hasilnya.</p>
    ${followed.length === 0 ? `<div class="content-panel empty-state">${ico("workflow")}<h2>Belum ada proyek yang diikuti</h2><p>Pilih proyek di Eksplorasi untuk mulai membangun pengalaman kerjamu.</p>${A("explore", "Jelajahi Proyek", "primary")}</div>` : `<div class="progress-list">${followed.map((item) => {
      const simulation = getSimulation(item.simulationId);
      if (!simulation) return "";
      const attempt = item.attemptId ? api.getAttempt(item.attemptId) : null;
      const taskList = getSimulationTasks(simulation, attempt?.roleId);
      const finishedTasks = item.completedTasks || 0;
      const isComplete = item.status === "completed";
      const pendingReviewCount = taskList.filter((task) => submittedTask(attempt?.tasks?.[task.id])?.reviewStatus === "pending").length;
      const mentorAssigned = Boolean(mentoringData?.assignments?.some((assignment) => assignment.simulation_id === simulation.id && (!assignment.participant_user_id || assignment.participant_user_id === mentoringData.currentUserId)));
      const phase = isComplete ? "Selesai" : pendingReviewCount ? "Menunggu penilaian mentor" : item.status === "not-started" && !mentorAssigned ? "Menunggu mentor" : item.status === "not-started" ? "Mentor siap" : "Mengerjakan proyek";
      const score = attempt ? weightedScore(taskList, attempt) : null;
      const nextTask = item.nextTaskId ? taskList.find((task) => task.id === item.nextTaskId) : null;
      const company = getCompany(simulation.company);
      const registration = api.getMyRegistration?.(simulation.id);
      const batch = registration ? getBatch(registration.batchId) : null;
      const title = simulation.caseName || simulation.title || CASE.name;
      const continueRoute = isComplete ? `portfolio/${encodeURIComponent(item.attemptId)}` : pendingReviewCount && attempt && allSubmitted(taskList, attempt) ? `report/${encodeURIComponent(item.attemptId)}` : nextTask ? `workspace/${encodeURIComponent(nextTask.id)}` : `detail/${encodeURIComponent(simulation.id)}`;
      const percent = taskList.length ? Math.round((finishedTasks / taskList.length) * 100) : 0;
      const phaseText = item.status === "not-started" ? (mentorAssigned ? "Mentor siap membimbing. Buka detail simulasi untuk memulai." : "Akses aktif. Pengenalan dapat dipelajari sambil menunggu mentor.") : attempt ? `Pengerjaan dimulai ${dated(attempt.createdAt)}` : "";
      const actionRoute = isComplete ? continueRoute : item.status === "not-started" && !mentorAssigned ? `detail/${encodeURIComponent(simulation.id)}` : continueRoute;
      return `<article class="content-panel progress-card"><div class="progress-card-head"><div><span class="pill pill-${isComplete ? "green" : phase === "Menunggu mentor" ? "soft" : "blue"}">${phase}</span><h2>${esc(simulation.role || simulation.title)}</h2><p>${esc(title)} · ${esc(company?.name || "Proyek SiMagang")}</p>${batch ? `<small class="progress-batch">${esc(batch.name)} · ${esc(batch.startDate)}–${esc(batch.endDate)}</small>` : ""}</div>${score !== null ? scoreTag(score) : ""}</div>
      <div class="progress-card-body"><div class="dashboard-progress-meta"><span>${finishedTasks} dari ${taskList.length} tugas dikirim · ${finishedTasks} tahap selesai</span><span>${percent}%</span></div><div class="dashboard-progress-track" role="progressbar" aria-valuenow="${finishedTasks}" aria-valuemin="0" aria-valuemax="${taskList.length}"><span style="width:${percent}%"></span></div><small>${phaseText}</small><div class="progress-followed-tasks">${taskList.map((task, index) => { const done = submittedTask(attempt?.tasks?.[task.id]); return `<span class="${done ? "done" : ""}">${done ? ico("check") : String(index + 1).padStart(2, "0")} ${esc(task.title)}</span>`; }).join("")}</div></div>
      <div class="progress-card-foot">${A(actionRoute, isComplete ? `Lihat Hasil ${ico("arrow")}` : item.status === "not-started" && !mentorAssigned ? `Lihat Detail & Penempatan ${ico("arrow")}` : item.status === "not-started" ? `Mulai Proyek ${ico("arrow")}` : "Lanjutkan Pengerjaan " + ico("arrow"), "primary")}</div></article>`;
    }).join("")}</div>`}</section>`;
}
