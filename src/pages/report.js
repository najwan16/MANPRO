import { api } from "../services/index.js";
import { ico, A, scoreTag } from "../components/ui.js";
import { esc } from "../utils/helpers.js";
import { weightedScore, submittedTask, RUBRIC_VERSION, completion, allSubmitted, certificateEligible, certificateScoreThreshold } from "../assessment/rubricEngine.js";
import { getSimulation, getSimulationTasks, getCompany } from "../data/catalog.js";

export function getReportData(attemptId) {
  const attempt = attemptId ? api.getAttempt(attemptId) : api.getActive();
  if (!attempt) return null;
  const simulation = getSimulation(attempt.simulationId || "system-analyst");
  if (!simulation) return null;
  const taskList = getSimulationTasks(simulation, attempt.roleId);
  const submissions = taskList.map((task) => submittedTask(attempt.tasks?.[task.id])).filter(Boolean);
  return { attempt, simulation, taskList, submissions, score: weightedScore(taskList, attempt) };
}

export function formatReport(attemptId) {
  const result = getReportData(attemptId);
  if (!result) return "";
  const { attempt, simulation, taskList, score } = result;
  const user = api.state().user;
  let out = `# LAPORAN KINERJA SIMAGANG\n\nNama: ${user?.name || "-"}\nPosisi: ${simulation.roles?.find(role => role.id === attempt.roleId)?.name || simulation.role}\nProyek: ${simulation.caseName || simulation.title}\nKelompok: ${attempt.groupId ? api.getGroupForSimulation(simulation.id)?.name || "-" : "-"}\nRubrik: ${RUBRIC_VERSION}\nSkor rata-rata: ${score == null ? "Menunggu penilaian mentor" : `${score}/100`}\n\n`;
  for (const task of taskList) {
    const submission = submittedTask(attempt.tasks?.[task.id]);
    if (!submission) continue;
    out += `## ${task.title}\nBobot: ${task.weight || 0}%\nSkor: ${submission.assessment?.score ?? "Menunggu penilaian mentor"}/100\n`;
    for (const item of submission.assessment?.breakdown || []) out += `- ${item.label}: ${item.earned}/${item.max} — ${item.feedback}\n`;
    out += "\n";
  }
  return out;
}

export function ReportPage(attemptId) {
  const result = getReportData(attemptId);
  const suffix = attemptId ? `/${encodeURIComponent(attemptId)}` : "";
  if (!result) return `<section class="container page-pad empty-state">${ico("lock")}<h1>Laporan belum tersedia</h1><p>Selesaikan tugas simulasi untuk melihat hasilnya.</p>${A("progress", "Kembali ke Progres", "primary")}</section>`;
  const { attempt, simulation, taskList, submissions, score } = result;
  const company = getCompany(simulation.company);
  const completed = submissions.length;
  const isComplete = completion(taskList, attempt);
  const allTasksSubmitted = allSubmitted(taskList, attempt);
  const eligible = certificateEligible(taskList, attempt, { scoreThreshold: certificateScoreThreshold(simulation) });
  const pendingReviewCount = submissions.filter((submission) => submission.reviewStatus === "pending").length;
  const assessed = submissions.filter((submission) => submission.assessment);
  const completionMessage = pendingReviewCount ? "Tugas proyek sudah terkirim. Nilai akhir dan status selesai akan muncul setelah mentor memeriksa hasilnya." : eligible ? "Portofolio hasil kerja dan sertifikat penyelesaian sudah tersedia." : `Portofolio hasil kerja sudah tersedia. Skor ${score}/100 belum memenuhi ambang ${certificateScoreThreshold(simulation)} untuk sertifikat; kamu tetap dapat melihat dan mengunduh hasil kerjamu.`;
  const status = pendingReviewCount ? `${pendingReviewCount} tugas menunggu penilaian mentor` : isComplete ? "Selesai" : "Dalam Progres";
  return `<section class="container page-pad report-page"><div class="breadcrumbs"><a href="#/dashboard">Dashboard</a>${ico("chevron")}<span>Laporan Kinerja</span></div><div class="report-hero"><div><div class="eyebrow">LAPORAN KINERJA SIMAGANG</div><h1>Hasil kerja <span>proyekmu.</span></h1><p>${esc(simulation.caseName || simulation.title)} · ${esc(company?.name || "Perusahaan simulasi")} · Perusahaan fiktif${attempt.groupId ? ` · ${esc(api.getGroupForSimulation(simulation.id)?.name || "Kelompok")}` : ""}</p><span class="report-complete-status">${ico("check-circle")} ${status} · ${completed} dari ${taskList.length} tugas dikirim</span></div><div class="report-icon">${ico("chart")}</div></div><div class="report-summary"><div><span>RATA-RATA SKOR</span><strong>${pendingReviewCount ? "Menunggu" : assessed.length ? score : "—"}<small>${!pendingReviewCount && assessed.length ? "/100" : ""}</small></strong></div><div><span>TUGAS DIKIRIM</span><strong>${completed}<small>/${taskList.length}</small></strong></div></div><div class="report-actions">${isComplete ? A("portfolio" + suffix, `Buka Portofolio ${ico("file")}`, "primary") : ""}${eligible ? A("certificate" + suffix, `Lihat Sertifikat ${ico("award")}`, "outline") : ""}${A(`detail/${simulation.id}`, `Detail Simulasi ${ico("arrow")}`, "light")}${attempt.groupId ? "" : A(`restart/${simulation.id}`, `Ulang Simulasi ${ico("refresh")}`, "outline")}<button class="btn btn-light" data-act="download-report">${ico("download")} Unduh Laporan (.md)</button></div>${allTasksSubmitted ? `<div class="content-panel report-completion-card"><h2>${pendingReviewCount ? "Pengumpulan selesai, menunggu penilaian mentor." : eligible ? "Selamat, simulasi berhasil kamu selesaikan!" : "Simulasi selesai — portofoliomu siap."}</h2><p>${completionMessage}</p></div>` : ""}<div class="report-card-list">${taskList.map((task) => { const submission = submittedTask(attempt.tasks?.[task.id]); if (!submission) return `<article class="content-panel report-task"><div class="report-task-head"><div><div class="eyebrow">TUGAS ${task.number || ""}</div><h2>${esc(task.title)}</h2></div><span class="pill pill-soft">Belum dikirim</span></div></article>`; const assessment = submission.assessment; return `<article class="content-panel report-task"><div class="report-task-head"><div><div class="eyebrow">TUGAS ${task.number || ""} · ${esc((task.deliverable || "Hasil tugas").toUpperCase())}</div><h2>${esc(task.title)}</h2></div>${assessment ? scoreTag(assessment.score) : `<span class="pill ${submission.reviewStatus === "pending" ? "pill-blue" : "pill-green"}">${submission.reviewStatus === "pending" ? "Menunggu penilaian mentor" : "Selesai"}</span>`}</div>${assessment ? `<p class="report-task-intro">${assessment.rubricVersion === "MENTOR-1" ? "Penilaian mentor" : "Penilaian per aspek"}</p><ul class="report-rubric-list">${assessment.breakdown.map((item) => `<li><b>${esc(item.label)}</b><span>${item.earned}/${item.max}</span><p>${esc(item.feedback)}</p></li>`).join("")}</ul>` : `<p>${submission.reviewStatus === "pending" ? "Jawaban telah dikirim dan menunggu penilaian mentor." : "Tugas telah dikirim dan tersimpan pada attempt ini."}</p>`}</article>`; }).join("")}</div><div class="report-bottom-note">${ico("shield")} <span>Skor berasal dari jawaban yang dikirim dan rubrik ${esc(RUBRIC_VERSION)}. Hasil ini menggambarkan performa pada simulasi, bukan jaminan kesiapan kerja.</span></div></section>`;
}
