import { api } from "../services/index.js";
import { classes, getClass } from "../data/classes.js";
import { getSimulation, getSimulationTasks, rupiah } from "../data/catalog.js";
import { submittedTask } from "../assessment/rubricEngine.js";
import { A, ico } from "../components/ui.js";
import { esc } from "../utils/helpers.js";

function classProgress(item) {
  const simulation = getSimulation(item.simulationId);
  const tasks = simulation ? getSimulationTasks(simulation) : [];
  const attempt = api.getActive(item.simulationId)
    || api.getAttempts().find((entry) => entry.simulationId === item.simulationId);
  const finished = tasks.filter((task) => submittedTask(attempt?.tasks?.[task.id])).length;
  const complete = Boolean(attempt && tasks.length && finished === tasks.length);
  const hasAccess = Boolean(api.state().user && api.hasAccess(item.simulationId));
  const nextTask = tasks.find((task) => !submittedTask(attempt?.tasks?.[task.id]));
  const route = complete ? `portfolio/${encodeURIComponent(attempt.id)}`
    : hasAccess && nextTask ? `workspace/${encodeURIComponent(nextTask.id)}`
      : `checkout/${encodeURIComponent(item.simulationId)}`;
  const label = complete ? "Lihat portofolio" : hasAccess ? "Lanjutkan kelas" : "Mulai kelas";
  return { simulation, tasks, attempt, finished, complete, hasAccess, route, label };
}

export function ClassesPage() {
  return `<section class="container page-pad classes-page"><div class="eyebrow">KELAS BERBASIS PROYEK</div><h1 class="page-title">Kelas yang menghasilkan karya.</h1><p class="page-intro">Pelajari alur pekerjaan melalui tugas bertahap. Setelah seluruh tahap selesai, simpan hasil proyek sebagai portofolio latihan.</p><div class="class-list">${classes.map((item) => {
    const progress = classProgress(item);
    const status = progress.complete ? "Selesai" : progress.hasAccess ? `${progress.finished} dari ${progress.tasks.length} tahap selesai` : "Belum diikuti";
    return `<article class="content-panel class-card"><div class="class-card-main"><span class="pill pill-blue">${esc(item.level)} · ${esc(item.duration)}</span><h2>${esc(item.title)}</h2><p>${esc(item.subtitle)}</p><div class="class-card-skills">${item.skills.map((skill) => `<span>${esc(skill)}</span>`).join("")}</div><div class="class-card-output"><span>${ico("file")}</span><div><b>Proyek akhir: ${esc(item.projectTitle)}</b><small>${esc(item.outcome)}</small></div></div></div><div class="class-card-side"><span class="class-status">${esc(status)}</span>${A(`class/${item.id}`, `Lihat kelas ${ico("arrow")}`, "primary")}</div></article>`;
  }).join("")}</div></section>`;
}

export function ClassDetailPage(id) {
  const item = getClass(id);
  if (!item) return `<section class="container page-pad empty-state"><h1>Kelas tidak ditemukan</h1>${A("classes", "Lihat daftar kelas", "primary")}</section>`;
  const progress = classProgress(item);
  const { simulation, tasks, attempt, finished, complete, hasAccess } = progress;
  const available = simulation?.status === "ready" && tasks.length > 0;
  return `<section class="container page-pad class-detail-page"><div class="breadcrumbs"><a href="#/classes">Daftar Kelas</a>${ico("chevron")}<span>${esc(item.title)}</span></div><div class="class-detail-hero"><div><div class="eyebrow">KELAS BERBASIS PROYEK · ${esc(item.level.toUpperCase())}</div><h1>${esc(item.title)}</h1><p>${esc(item.subtitle)}</p><div class="class-detail-meta"><span>${ico("clock")} ${esc(item.duration)}</span><span>${ico("clipboard")} ${tasks.length} tahap</span><span>${ico("file")} 1 proyek portofolio</span></div></div><div class="class-detail-action"><b>${complete ? "Proyek selesai" : hasAccess ? "Kelas sedang berjalan" : "Siap memulai proyek?"}</b><p>${complete ? "Hasil pekerjaanmu sudah tersedia sebagai dokumen portofolio." : hasAccess ? `${finished} dari ${tasks.length} tahap telah selesai.` : "Ikuti setiap tahap untuk menyusun dokumen proyekmu."}</p>${!hasAccess && simulation ? `<small class="class-access-price">Akses proyek: ${esc(rupiah(simulation.price))}</small>` : ""}${available ? A(progress.route, `${progress.label} ${ico("arrow")}`, "primary btn-block") : `<span class="class-unavailable">Kelas belum tersedia dalam katalog saat ini.</span>`}</div></div><div class="class-detail-grid"><div><section class="content-panel class-project-panel"><div class="eyebrow">PROYEK AKHIR</div><h2>${esc(item.projectTitle)}</h2><p>${esc(item.projectDescription)}</p><div class="class-outcome"><b>Hasil yang kamu bawa pulang</b><p>${esc(item.outcome)}</p></div></section><section class="content-panel class-syllabus"><div class="eyebrow">ALUR KELAS</div><h2>Bangun proyek secara bertahap</h2><div class="class-steps">${tasks.map((task, index) => {
    const done = Boolean(submittedTask(attempt?.tasks?.[task.id]));
    const unlocked = hasAccess && (index === 0 || Boolean(submittedTask(attempt?.tasks?.[tasks[index - 1].id])));
    const stage = item.stages[index];
    return `<article class="class-step"><span class="class-step-number">${done ? ico("check") : String(index + 1).padStart(2, "0")}</span><div><small>${done ? "SELESAI" : unlocked ? "SIAP DIKERJAKAN" : "TAHAP " + (index + 1)}</small><h3>${esc(stage?.title || task.title)}</h3><p>${esc(stage?.goal || task.question || "Kerjakan tugas sesuai arahan proyek.")}</p><p>Hasil tahap: ${esc(stage?.output || task.deliverable || task.title)}</p>${unlocked ? `<a href="#/workspace/${encodeURIComponent(task.id)}">${done ? "Tinjau tugas" : "Buka tugas"} ${ico("arrow")}</a>` : ""}</div></article>`;
  }).join("")}</div></section></div><aside class="content-panel class-benefits"><h2>Yang akan kamu pelajari</h2><ul>${item.skills.map((skill) => `<li>${ico("check-circle")} ${esc(skill)}</li>`).join("")}</ul><p>Portofolio disusun dari jawaban dan artefak yang benar-benar kamu kirim. Kamu dapat mengunduhnya setelah semua tahap selesai.</p>${complete ? A(`portfolio/${encodeURIComponent(attempt.id)}`, "Buka hasil proyek", "light btn-block") : ""}</aside></div></section>`;
}
