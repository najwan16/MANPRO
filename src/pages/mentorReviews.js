import { esc, dated } from "../utils/helpers.js";

export function MentorReviewsPage(reviews = null) {
  if (!reviews) return `<section class="container page-pad"><div class="admin-loading">Memuat submission peserta…</div></section>`;
  const pending = reviews.filter((item) => item.review_status === "pending").length;
  const cards = reviews.map((review) => {
    const reviewed = review.review_status === "reviewed";
    const answers = Object.entries(review.answers || {}).filter(([, value]) => !value?.storagePath)
      .map(([key, value]) => `<li><b>${esc(key)}</b>: ${esc(Array.isArray(value) ? value.join(", ") : value)}</li>`).join("");
    const files = (review.files || []).map((file) => file.url
      ? `<a class="btn btn-light btn-sm" href="${esc(file.url)}" target="_blank" rel="noopener">Buka ${esc(file.name)}</a>`
      : `<span class="admin-empty">File tidak dapat dibuka.</span>`).join("");
    return `<article class="content-panel admin-review-card"><header class="admin-review-head"><div><div class="eyebrow">${esc(review.simulation_title)} · ${esc(review.task_title)}</div><h2>${esc(review.user_email || review.user_id)}</h2><p>Dikirim ${esc(new Date(review.submitted_at).toLocaleString("id-ID"))}</p></div><span class="pill ${reviewed ? "pill-green" : "pill-blue"}">${reviewed ? "Sudah dinilai" : "Menunggu penilaian"}</span></header><div class="admin-review-files">${files || `<span class="admin-empty">Tidak ada file terlampir.</span>`}</div>${answers ? `<ul class="admin-review-answers">${answers}</ul>` : ""}<form class="mentor-review-form" data-submission-id="${esc(review.submission_id)}"><label class="work-field"><span>Nilai mentor (0–100) *</span><input name="score" type="number" min="0" max="100" step="1" required value="${reviewed ? esc(review.manual_score) : ""}" placeholder="Masukkan nilai" /></label><label class="work-field"><span>Feedback perkembangan *</span><textarea name="feedback" rows="3" minlength="5" required placeholder="Jelaskan kekuatan hasil dan langkah perbaikan berikutnya.">${reviewed ? esc(review.manual_feedback) : ""}</textarea></label><button class="btn btn-primary" type="submit">${reviewed ? "Perbarui penilaian" : "Simpan penilaian"}</button></form></article>`;
  }).join("");
  return `<section class="container page-pad admin-page"><div class="breadcrumbs"><a href="#/mentor">Ruang Mentor</a><span> / Penilaian</span></div><header class="admin-header"><div><div class="eyebrow">PENILAIAN MENTOR</div><h1>Submission peserta</h1><p>${pending} menunggu penilaian · ${reviews.length} total submission yang ditugaskan kepadamu</p></div><a class="btn btn-light" href="#/mentor">Kembali ke Ruang Mentor</a></header><div class="admin-review-list">${cards || `<section class="content-panel admin-history-empty"><b>Belum ada submission untuk dinilai</b><span>Submission file, kode, atau jawaban manual peserta yang ditugaskan akan muncul di sini.</span></section>`}</div></section>`;
}
