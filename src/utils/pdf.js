import { jsPDF } from "jspdf";

function safe(value) { return String(value ?? "-"); }

function addWrapped(doc, text, x, y, maxWidth, lineHeight = 5) {
  const lines = doc.splitTextToSize(safe(text), maxWidth);
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function header(doc, title, subtitle) {
  doc.setFillColor(25, 55, 105);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text(title, 15, 13);
  doc.setFontSize(9);
  doc.text(subtitle, 15, 21);
  doc.setTextColor(25, 35, 55);
  return 38;
}

function newPageIfNeeded(doc, y, required = 16) {
  if (y + required > 282) { doc.addPage(); return 18; }
  return y;
}

export function downloadReportPdf({ name, position, project, group, score, status, tasks = [] }) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = header(doc, "Laporan Kinerja SiMagang", "Dokumen hasil simulasi dan penilaian peserta");
  doc.setFontSize(10);
  for (const [label, value] of [["Nama", name], ["Posisi", position], ["Proyek", project], ["Kelompok", group], ["Status", status], ["Skor akhir", score == null ? "Menunggu penilaian mentor" : `${score}/100`]]) {
    doc.setFont("helvetica", "bold"); doc.text(`${label}:`, 15, y);
    doc.setFont("helvetica", "normal"); y = addWrapped(doc, value, 48, y, 145) + 2;
  }
  y += 4;
  doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("Detail tugas", 15, y); y += 8;
  doc.setFontSize(10);
  for (const task of tasks) {
    y = newPageIfNeeded(doc, y, 24);
    doc.setFont("helvetica", "bold"); y = addWrapped(doc, task.title, 15, y, 180) + 1;
    doc.setFont("helvetica", "normal");
    y = addWrapped(doc, `Status: ${task.status} · Nilai: ${task.score == null ? "Menunggu" : `${task.score}/100`}`, 15, y, 180) + 1;
    if (task.feedback) y = addWrapped(doc, `Feedback: ${task.feedback}`, 15, y, 180) + 2;
  }
  doc.setFontSize(8); doc.setTextColor(100, 110, 125); doc.text("SiMagang · Hasil simulasi, bukan jaminan kesiapan kerja.", 15, 290);
  doc.save(`simagang-laporan-${safe(name).toLowerCase().replace(/[^a-z0-9]+/g, "-") || "peserta"}.pdf`);
}

export function downloadBatchReportPdf({ batch = {}, summary = {}, participants = [] }) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = header(doc, "Laporan Peserta SiMagang", "Ringkasan batch untuk kebutuhan admin dan partner instansi");
  doc.setFontSize(10);
  for (const [label, value] of [["Batch", batch.name || batch.id], ["Program", batch.simulationId], ["Periode", `${batch.startDate || "-"} s.d. ${batch.endDate || "-"}`], ["Total peserta", summary.registered || participants.length], ["Selesai", summary.completed || 0], ["Skor rata-rata", summary.averageScore ?? "-"]]) {
    doc.setFont("helvetica", "bold"); doc.text(`${label}:`, 15, y);
    doc.setFont("helvetica", "normal"); y = addWrapped(doc, value, 48, y, 145) + 2;
  }
  y += 5;
  doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text("Daftar peserta", 15, y); y += 7;
  doc.setFontSize(8);
  const columns = [15, 65, 112, 140, 166];
  doc.text("Nama", columns[0], y); doc.text("Email", columns[1], y); doc.text("Status", columns[2], y); doc.text("Skor", columns[3], y); doc.text("Hadir", columns[4], y); y += 4;
  doc.setDrawColor(210, 220, 235); doc.line(15, y, 195, y); y += 5;
  doc.setFont("helvetica", "normal");
  for (const row of participants) {
    y = newPageIfNeeded(doc, y, 10);
    const status = row.pendingReview > 0 ? "Menunggu review" : row.completed ? "Selesai" : row.submissions ? "Berjalan" : "Belum mulai";
    doc.text(safe(row.name).slice(0, 27), columns[0], y);
    doc.text(safe(row.email).slice(0, 26), columns[1], y);
    doc.text(status, columns[2], y);
    doc.text(safe(row.averageScore ?? "-"), columns[3], y);
    doc.text(safe(row.attendance ?? 0), columns[4], y);
    y += 6;
  }
  doc.setFontSize(8); doc.setTextColor(100, 110, 125); doc.text("SiMagang · Laporan dibuat oleh admin; instansi menerima hasil melalui kanal kerja sama.", 15, 290);
  doc.save(`simagang-${safe(batch.id || "batch")}-report.pdf`);
}
