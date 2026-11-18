# Konfigurasi Implementasi SiMagang

Dokumen ini menjadi kontrak teknis implementasi setelah keputusan bisnis diklarifikasi.

## 1. Keputusan produk

- Instansi/perusahaan adalah partner eksternal, bukan pengguna aplikasi.
- Instansi tidak memiliki akun, tidak login, dan tidak mengakses dashboard.
- Pendaftaran batch produksi disimpan melalui `workshop_batches`, `workshop_registrations`, dan RPC `register_for_workshop`.
- Pengguna aplikasi hanya `participant`, `mentor`, dan `admin`.
- Admin menerima kebutuhan partner melalui kerja sama, lalu membuat program workshop/simulasi di aplikasi.
- Peserta mengikuti program tanpa pembayaran.
- Mentor membimbing dan menilai peserta.
- Admin mengelola partner, program, batch, sesi, peserta, mentor, dan laporan.
- Program final MVP yang dijual: Frontend Developer sebagai kelas individu dan Backend Engineer sebagai proyek kelompok berbasis role.
- Laporan partner dikirim oleh tim SiMagang di luar portal peserta; aplikasi hanya membantu admin menyiapkan data/laporan.
- Tidak ada ATS, payroll, kontrak kerja, atau jaminan placement pada versi ini.

## 2. Alur utama sederhana

```text
Landing
  -> Katalog Program
  -> Detail Program
  -> Daftar Program
  -> Login/Daftar Peserta
  -> Pengajuan Menunggu Verifikasi
  -> Peserta Masuk Batch
  -> Jadwal Workshop
  -> Presensi + Tugas
  -> Review Mentor
  -> Report + Portfolio
  -> Sertifikat Penyelesaian (jika memenuhi syarat)
```

Alur admin:

```text
Admin Login
  -> Partner Internal
  -> Program Workshop
  -> Batch
  -> Sesi
  -> Peserta
  -> Penugasan Mentor
  -> Review Submission
  -> Laporan Batch
```

## 3. Role dan batas akses

| Role | Boleh | Tidak boleh |
|---|---|---|
| `participant` | melihat program yang tersedia, mendaftar, melihat batch sendiri, presensi, mengerjakan tugas, melihat nilai dan portfolio | melihat data peserta lain, data partner internal, konfigurasi rubrik, semua submission peserta |
| `mentor` | melihat peserta yang ditugaskan, jadwal sesi, presensi, submission yang ditugaskan, memberi nilai dan feedback | mengubah katalog, melihat partner internal yang tidak terkait, melihat peserta di luar penugasan |
| `admin` | mengelola seluruh data internal dan laporan | tidak ada akses publik tanpa autentikasi |
| partner eksternal | tidak memiliki akses aplikasi | login, dashboard, shortlist, offer, dan pengubahan data sistem |

## 4. Entitas data minimum

Entitas baru yang diperlukan:

- `partners`: data internal instansi partner.
- `partner_requirements`: kebutuhan kompetensi yang diterima admin dari partner.
- `workshops`: program workshop yang dibuat admin.
- `workshop_batches`: pelaksanaan program pada periode tertentu.
- `workshop_sessions`: jadwal dan link setiap sesi.
- `participant_enrollments`: pendaftaran dan status peserta.
- `attendance`: presensi peserta per sesi.
- `mentor_assignments`: penugasan mentor ke batch atau peserta.
- `partner_reports`: laporan internal yang disiapkan untuk partner.

Entitas yang dipertahankan:

- `profiles`;
- `simulations`/katalog program;
- `tasks`;
- `simulation_attempts`;
- `simulation_submissions`;
- `assessments`;
- `certificates`;
- `mentor_profiles`;
- `mentoring_requests` dan `mentoring_messages`.

Entitas yang dikeluarkan dari alur bisnis:

- `orders`;
- pembayaran peserta;
- entitlement berbasis pembayaran;
- shortlist perusahaan;
- internship offer melalui aplikasi.

Untuk kompatibilitas demo lama, struktur order boleh tetap dibaca sementara, tetapi tidak boleh menjadi syarat pendaftaran program baru.

## 5. Status yang harus konsisten

### Pendaftaran peserta

```text
pending -> approved -> active -> completed
pending -> rejected
active -> cancelled
```

`approved` langsung berarti peserta sudah ditempatkan pada batch. Status
`enrolled` tidak digunakan agar alur MVP tidak memiliki status ganda untuk
kejadian yang sama.

### Batch

```text
draft -> open -> closed -> completed
```

`open` berarti pendaftaran tersedia, `closed` berarti pendaftaran ditutup,
dan `completed` berarti pelaksanaan batch selesai. Status yang lebih rinci
seperti `running` dan `archived` ditunda sampai operasional multi-periode
dibutuhkan.

### Sesi

```text
scheduled -> open -> completed
scheduled -> cancelled
```

### Submission

```text
draft -> submitted -> under_review -> reviewed
```

## 6. Route yang digunakan

Public:

- `#/home`
- `#/explore`
- `#/detail/:simulationId`
- `#/auth`
- `#/register`

Participant:

- `#/dashboard`
- `#/program/:simulationId/register`
- `#/progress`
- `#/schedule`
- `#/workspace/:taskId`
- `#/report/:attemptId`
- `#/portfolio/:attemptId`
- `#/certificate/:attemptId`
- `#/chat`

Mentor:

- `#/mentor`
- `#/mentor/schedule`
- `#/mentor/reviews`
- `#/chat`

Admin:

- `#/admin`
- `#/admin/partners`
- `#/admin/programs`
- `#/admin/batches`
- `#/admin/sessions`
- `#/admin/participants`
- `#/admin/mentors`
- `#/admin/reports`

Removed from the primary flow:

- `#/checkout/:simulationId`
- company login;
- company dashboard;
- company shortlist;
- company offer.

## 7. UI rules

- Satu halaman hanya memiliki satu tujuan utama.
- Peserta selalu melihat status program, status tugas, dan tombol langkah berikutnya.
- Admin menggunakan menu bertahap: Partner, Program, Batch, Peserta, Mentor, Laporan.
- Jangan menampilkan istilah “perusahaan pengguna”, “job offer”, atau “dashboard kandidat” kepada peserta.
- Gunakan istilah “partner industri” untuk konteks eksternal.
- Semua halaman harus memiliki empty state, loading state, error state, dan success feedback.
- Sertifikat wajib memiliki label “bukti penyelesaian workshop, bukan sertifikasi profesi”.

## 8. Aturan teknis anti-miss

- Semua status memakai konstanta tunggal, bukan string bebas di setiap halaman.
- Semua write operation divalidasi berdasarkan role dan ownership.
- Peserta hanya dapat membaca batch, sesi, submission, dan assessment miliknya.
- Mentor hanya dapat membaca data dari assignment aktifnya.
- Admin dapat membaca seluruh data internal.
- Submission final immutable; revisi dibuat sebagai versi baru.
- Presensi unik berdasarkan `(session_id, participant_id)`.
- Pendaftaran unik berdasarkan `(batch_id, participant_id)`.
- Task tidak dapat dilewati sebelum task sebelumnya selesai.
- Answer key dan rubrik sensitif tidak boleh dibaca katalog publik.
- Mode demo harus memakai adapter yang sama kontraknya dengan mode Supabase.
- Setiap fitur baru wajib memiliki unit test untuk happy path, role denial, duplicate submit, dan missing data.

## 9. Urutan implementasi

1. Perbarui route guard dan hilangkan checkout sebagai syarat akses.
2. Tambahkan pendaftaran peserta dan status enrollment.
3. Tambahkan partner internal dan partner requirement pada Admin Studio.
4. Tambahkan batch dan sesi workshop.
5. Tambahkan jadwal peserta dan presensi mentor.
6. Hubungkan task dan submission ke batch.
7. Pertahankan dan rapikan review mentor, report, portfolio, dan certificate.
8. Tambahkan laporan batch untuk admin.
9. Migrasikan adapter demo dan Supabase ke kontrak data yang sama.
10. Jalankan test, build, dan smoke test setiap tahap.

## 10. Acceptance criteria MVP baru

- Peserta dapat mendaftar tanpa membayar.
- Admin dapat menyetujui atau menolak pendaftaran.
- Admin dapat membuat batch dan sesi.
- Peserta yang disetujui dapat melihat jadwal batchnya.
- Mentor dapat mencatat presensi peserta yang ditugaskan.
- Peserta dapat mengerjakan task dan mengirim submission.
- Mentor dapat memberi nilai dan feedback.
- Peserta dapat melihat report dan portfolio miliknya.
- Admin dapat mengekspor ringkasan hasil batch untuk partner.
- Instansi tidak memiliki route login atau dashboard.
- Peserta tidak dapat mengakses data partner internal.
- Mentor tidak dapat menilai submission di luar assignment.
- Fitur lama checkout tidak memblokir program baru.
