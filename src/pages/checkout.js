import { getSimulation, getSimulationTasks, getCompany, isSimulationEnabled } from "../data/catalog.js";
import { A, ico, logo } from "../components/ui.js";
import { esc } from "../utils/helpers.js";
import { getBatchesForSimulation } from "../data/batches.js";
import { api } from "../services/index.js";

// Compatibility route: this is participant registration, never a payment page.
export function CheckoutPage(id) {
  const simulation = getSimulation(id || "system-analyst");
  if (!simulation || !isSimulationEnabled(simulation.id) || simulation.status !== "ready") return `<section class="container page-pad empty-state"><h1>Program belum tersedia</h1><p>Saat ini hanya Frontend Developer dan Backend Engineer yang dibuka untuk peserta.</p>${A("explore", "Kembali ke Eksplorasi")}</section>`;
  const company = getCompany(simulation.company);
  const registration = api.getMyRegistration?.(simulation.id);
  if (registration?.status === "pending") return `<section class="container page-pad empty-state"><h1>Pendaftaran sedang diverifikasi</h1><p>Pendaftaranmu sudah diterima dan sedang diperiksa admin. Akses proyek terbuka setelah disetujui.</p>${A(`detail/${esc(simulation.id)}`, "Kembali ke detail program", "primary")}</section>`;
  const availableBatches = getBatchesForSimulation(simulation.id);
  const totalTasks = getSimulationTasks(simulation).length;
  const skills = Array.isArray(simulation.skills) ? simulation.skills : [];
  const items = [`${skills.length} keterampilan praktis`, `${totalTasks} tahapan proyek · ${simulation.duration || "durasi disesuaikan"}`, simulation.deliverable, "Pendampingan dan penilaian mentor"];
  const batchOptions = availableBatches.length ? availableBatches.map((item) => `<option value="${esc(item.id)}">${esc(item.name)} · ${esc(item.startDate)}–${esc(item.endDate)} · ${item.capacity} peserta</option>`).join("") : `<option value="">Belum ada batch terbuka</option>`;
  return `<section class="container page-pad checkout-page"><div class="breadcrumbs"><a href="#/detail/${esc(simulation.id)}">${esc(simulation.role)}</a>${ico("chevron")}<span>Pendaftaran program</span></div><div class="eyebrow">PENDAFTARAN PESERTA</div><h1 class="page-title">Daftar workshop tanpa pembayaran.</h1><p class="page-intro">Pilih satu batch. Setelah dikirim, admin memverifikasi pendaftaran sebelum akses dibuka. Instansi partner hanya menjalin kerja sama dan tidak perlu mengakses aplikasi.</p><div class="checkout-grid"><section class="content-panel"><div class="detail-company">${logo(company)}<span><b>${esc(company.name)}</b><small>Partner pendukung / konteks studi kasus</small></span></div><h2>${esc(simulation.role)} · ${esc(simulation.title)}</h2><p>${esc(simulation.caseName || "Program workshop")}: ${esc(simulation.caseProblem || simulation.description)}</p><ul class="check-list">${items.map((item) => `<li>${ico("check-circle")} ${esc(item)}</li>`).join("")}</ul><div class="checkout-demo-warning" role="note">${ico("info")}<span>Tidak ada pembayaran peserta. Untuk Backend, akses pembentukan kelompok terbuka setelah pendaftaran disetujui.</span></div></section><aside class="content-panel checkout-summary"><div class="eyebrow">RINGKASAN PENDAFTARAN</div><h2>${esc(simulation.role)}</h2><form id="checkout-form" data-simulation="${esc(simulation.id)}" class="form-stack"><label class="field-label" for="batch-id">Batch program<select id="batch-id" name="batchId" required ${availableBatches.length ? "" : "disabled"}>${batchOptions}</select></label><small>Tim SiMagang mengelola verifikasi, penempatan, jadwal, dan pendampingan.</small><button class="btn btn-primary btn-block" type="submit" ${availableBatches.length ? "" : "disabled"}>Kirim Pendaftaran ${ico("arrow")}</button></form><a class="offer-dismiss" href="#/detail/${esc(simulation.id)}">Kembali ke detail program</a></aside></div></section>`;
}
