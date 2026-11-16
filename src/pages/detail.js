import { api } from "../services/index.js";
import { ico, A, pill, logo } from "../components/ui.js";
import { esc } from "../utils/helpers.js";
import { getSimulation, getSimulationTasks, getCompany, rupiah } from "../data/catalog.js";
import { submittedTask } from "../assessment/rubricEngine.js";
import { getFreeTrial } from "../data/freeTrials.js";
import { projectType, projectRoles } from "../data/projectModel.js";

const workflowTaskList = (simulation) => getSimulationTasks(simulation);

export function DetailPage(id, mentoringData = null) {
  const simulation = getSimulation(id || "system-analyst");
  if (!simulation) {
    return `<section class="container page-pad empty-state"><h1>Simulasi tidak ditemukan</h1>${A("explore", "Kembali ke Katalog")}</section>`;
  }

  const company = getCompany(simulation.company) || { name: "Perusahaan simulasi", initials: "SM", color: "#e7efff", desc: "Konteks perusahaan untuk studi kasus simulasi." };
  const isGroup = projectType(simulation) === 'group';
  const activeAttempt = api.getActive(simulation.id);
  const taskList = getSimulationTasks(simulation, activeAttempt?.roleId);
  const completedAttempt = api.getAttempts().find((attempt) => attempt.simulationId === simulation.id && getSimulationTasks(simulation, attempt.roleId).every((task) => submittedTask(attempt.tasks[task.id])));
  const activeIsComplete = Boolean(activeAttempt && taskList.every((task) => submittedTask(activeAttempt.tasks[task.id])));
  const isCompleted = Boolean(completedAttempt && (!activeAttempt || activeIsComplete));
  const hasAccess = api.hasAccess(simulation.id);
  const mentorAssigned = Boolean(mentoringData?.assignments?.some((assignment) =>
    assignment.simulation_id === simulation.id && (!assignment.participant_user_id || assignment.participant_user_id === mentoringData.currentUserId)
  ));
  const mentorRequired = simulation.mentoringEnabled !== false && !isGroup;
  const mentorReady = !mentorRequired || mentorAssigned;
  const nextTask = activeAttempt && taskList.find((task) => !submittedTask(activeAttempt.tasks[task.id]));
  const firstTask = taskList[0];
  const projectRoute = isGroup && hasAccess ? `group/${simulation.id}` : activeAttempt
    ? nextTask ? `workspace/${nextTask.id}` : `report/${activeAttempt.id}`
    : hasAccess && firstTask && mentorReady ? `workspace/${firstTask.id}`
      : `checkout/${simulation.id}`;
  const isReady = simulation.status === "ready";
  // Access is intentionally paid for every simulation. The introduction is
  // public content on this page; there is no separate free-trial flow.
  const showFreeTrial = false;
  const workflow = getSimulationTasks(simulation).map((task) => ({
    ...task,
    title: task.title,
    duration: task.duration || task.readTime,
    question: task.question || task.briefing || task.description,
    deliverable: task.deliverable,
  }));
  const caseName = simulation.caseName || "Studi Kasus Proyek";
  const caseProblem = simulation.caseProblem || "Kasus peminjaman ruang rapat dari stakeholder.";
  const summary = simulation.summary || simulation.description;

  return `<section class="challenge-page detail-challenge-page"><div class="container challenge-container">
    <div class="breadcrumbs"><a href="#/explore">Eksplorasi</a>${ico("chevron")}<span>${esc(simulation.role)}</span></div>
    <header class="challenge-head detail-challenge-head"><div>${pill(isCompleted ? "Selesai" : simulation.tag || (isReady ? "Tersedia" : "Segera hadir"), isCompleted || isReady || simulation.tag === "Tersedia" ? "green" : "soft")}${simulation.level ? pill(simulation.level, "soft") : ""}<h1>${esc(simulation.role)}.</h1><p>${esc(summary)}</p></div><div class="challenge-time">${ico("clock")} ± ${esc(simulation.duration || "Durasi disesuaikan")}</div></header>
    <div class="challenge-layout detail-challenge-layout"><div class="challenge-main">
      <div class="pm-card"><span class="avatar">${esc(company?.initials || "SM")}</span><div><span class="pm-meta">${esc((company?.name || "Perusahaan simulasi").toUpperCase())} · PERUSAHAAN FIKTIF</span><b>${esc(simulation.title)}</b><p>${esc(company?.desc || "Konteks perusahaan untuk studi kasus simulasi.")}</p></div></div>
      <section class="content-panel challenge-form-card"><div class="eyebrow">TENTANG SIMULASI</div><h2>${esc(simulation.title)}</h2><p>${esc(simulation.about || simulation.description)}</p><div class="quoted-case"><b>${esc(caseName)}</b><br/>${esc(caseProblem)}</div><div class="eyebrow detail-section-label">CARA MENGIKUTI</div><div class="lifecycle-grid"><div><b>1. Pengenalan</b><span>Pahami konteks perusahaan, ruang lingkup, dan uji kemampuan awal sebelum membeli.</span></div><div><b>2. Akses aktif</b><span>Setelah membeli simulasi, materi pengenalan tetap dapat dipelajari sambil menunggu mentor.</span></div><div><b>3. Bimbingan mentor</b><span>Mentor membuka tahapan proyek, memberi arahan, dan menilai hasil pekerjaanmu.</span></div><div><b>4. Proyek & sertifikat</b><span>Selesaikan seluruh artefak proyek, revisi jika diperlukan, lalu dapatkan sertifikat.</span></div></div><div class="eyebrow detail-section-label">KETERAMPILAN YANG DILATIH</div><div class="chip-row">${(simulation.skills || []).map((skill) => `<span class="chip">${esc(skill)}</span>`).join("") || `<span class="chip">Keterampilan sesuai tugas</span>`}</div>${simulation.tools?.length ? `<div class="eyebrow detail-section-label">TOOLS</div><div class="chip-row">${simulation.tools.map((tool) => `<span class="chip">${esc(tool)}</span>`).join("")}</div>` : ""}</section>
      ${isGroup ? `<section class="content-panel"><div class="eyebrow">PILIH PERAN</div><h2>Peran dalam proyek</h2><p>Setiap anggota hanya mengerjakan tugas dan menerima penilaian untuk perannya sendiri. Kelompok dapat dimulai meski peran lain kosong.</p>${projectRoles(simulation).map((role) => `<article class="group-role-line"><b>${esc(role.name)}</b><p>${esc(role.description)}</p><small>${getSimulationTasks(simulation, role.id).length} tugas · kapasitas ${Number(role.capacity)} peserta</small></article>`).join('')}</section>` : ''}
      <section class="content-panel detail-syllabus"><div class="eyebrow">ALUR PENGERJAAN</div><h2>Rangkaian tugas simulasi</h2><p class="simulation-task-intro">${isGroup ? 'Tugas ditampilkan menurut peran yang kamu pilih.' : 'Selesaikan tugas secara berurutan. Setiap tahap menghasilkan artefak yang menjadi dasar tahap berikutnya.'}</p><div class="syllabus-list">${workflow.map((task, index) => `<article class="syllabus-item simulation-task-item"><span class="syll-num">${String(index + 1).padStart(2, "0")}</span><div><h3>${esc(task.title)}${isGroup ? ` · ${esc(task.shared ? 'Semua role' : projectRoles(simulation).find((role) => role.id === task.roleId)?.name || '')}` : ''}</h3><span class="simulation-task-duration">${ico("clock")} Waktu pengerjaan: ${esc(task.duration)}</span><p><b>Soal</b><br/>${esc(task.question || task.description)}</p><b>Hasil: ${esc(task.deliverable)}</b></div></article>`).join("")}</div></section>
    </div><aside class="side-help"><div class="help-card detail-access-card"><div class="eyebrow">AKSES SIMULASI</div><h2>${rupiah(simulation.price)}</h2><span class="availability-label ${isCompleted || hasAccess ? "available" : isReady ? "available" : "unavailable"}">${ico("check-circle")} ${isCompleted ? "Selesai" : hasAccess ? mentorReady ? "Mentor siap" : "Menunggu mentor" : "Tersedia"}</span><p>${isCompleted ? "Simulasi ini sudah kamu selesaikan. Kamu dapat meninjau laporan atau mengulang pengerjaan." : hasAccess && !mentorReady ? "Akses simulasi sudah aktif. Pelajari pengenalan, ruang lingkup, dan uji kemampuan sambil menunggu admin menempatkan mentor." : hasAccess ? "Mentor sudah ditugaskan. Ikuti arahan mentor untuk memulai tahapan proyek." : isReady ? "Baca pengenalan dan ruang lingkup simulasi, lalu aktifkan akses untuk masuk ke tahapan proyek bersama mentor." : "Simulasi tersedia. Lihat ringkasan, konteks kasus, durasi, dan rincian tugas pada halaman ini."}</p><ul class="check-list">${[`${workflow.length} tugas bertahap`, `Total waktu: ± ${simulation.duration}`, simulation.deliverable, "Penilaian mentor dan sertifikat setelah selesai"].map((item) => `<li>${ico("check-circle")} ${esc(item)}</li>`).join("")}</ul>${isCompleted ? `${A(`report/${encodeURIComponent(completedAttempt.id)}`, `Lihat Hasil ${ico("arrow")}`, "primary btn-block")}${isGroup ? A(`group/${simulation.id}`, `Lihat Kelompok ${ico("arrow")}`, "light btn-block") : A(`restart/${simulation.id}`, `Ulang Simulasi ${ico("refresh")}`, "light btn-block")}` : isReady ? `${A(hasAccess ? (mentorReady ? projectRoute : `progress`) : projectRoute, `${hasAccess ? activeAttempt ? "Lanjutkan Simulasi" : mentorReady ? "Mulai Proyek" : "Lihat Progres" : "Aktifkan Akses"} ${ico("arrow")}`, "primary btn-block")}${showFreeTrial ? A(`free/start/${simulation.id}`, `Mulai Pengenalan ${ico("arrow")}`, "light btn-block") : ""}` : `<button class="btn btn-primary btn-block" disabled aria-disabled="true">Tersedia</button>`}${mentorRequired && hasAccess ? A(`mentoring/${simulation.id}`, mentorReady ? "Buka Ruang Mentor" : "Lihat Status Penempatan Mentor", "light btn-block") : ""}<div class="detail-company detail-company-card">${logo(company)}<span><b>${esc(company.name)}</b><small>Studi kasus fiktif</small></span></div></div><div class="hint-card">${ico("info")}<span>Simulasi ini menghasilkan proyek portofolio. Sertifikat diberikan setelah seluruh tahapan dan penilaian mentor selesai.</span></div></aside></div>
  </div></section>`;
}
