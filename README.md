# SiMagang MVP v3 — Pre-Internship Work Simulation

SiMagang menyediakan proyek praktik pekerjaan individu dan kelompok. Peserta memilih proyek, mengerjakan tugas sesuai peran, melihat penilaian individual, lalu mengunduh laporan dan portofolio. Admin mengelola perusahaan, proyek, peran, tugas, dan mentor.

Katalog lokal memakai perusahaan ilustratif dan checkout demonstrasi tanpa pembayaran nyata. Mode `VITE_APP_MODE=demo` menyimpan data pada browser; mode `VITE_APP_MODE=supabase` memakai autentikasi dan penyimpanan Supabase. Sertifikat adalah bukti penyelesaian simulasi, bukan sertifikasi profesi.

## Ringkasan untuk publik

SiMagang adalah platform simulasi kerja untuk membantu mahasiswa mengenali peran sebelum magang. Peserta tidak hanya membaca materi: mereka memilih studi kasus, menyelesaikan tugas bertahap, menerima feedback, dan menghasilkan artefak yang dapat ditinjau kembali sebagai bukti latihan.

### Masalah yang diselesaikan

Mahasiswa sering memilih posisi magang tanpa memahami pekerjaan sehari-hari atau memiliki bukti kemampuan yang relevan. SiMagang menyediakan pengalaman kerja kecil yang terstruktur agar peserta dapat mencoba cara berpikir, melihat hasilnya, dan menentukan bidang yang ingin dipelajari.

### Fitur MVP yang dapat didemokan

- **Eksplorasi simulasi:** pilih System Analyst, Frontend Developer, atau Backend Engineer.
- **Tugas berbasis studi kasus:** kerjakan requirement, user story, API, data model, UI, atau quality gate sesuai peran.
- **Penilaian dan feedback:** jawaban terstruktur dinilai secara deterministik dengan rubrik yang transparan.
- **Progress bertahap:** tugas berikutnya terbuka setelah tugas sebelumnya dikirim.
- **Artefak portofolio:** hasil kerja, laporan, dan certificate of completion dapat ditinjau atau diunduh.
- **Chat mentor live:** peserta dapat membuka percakapan, mengirim balasan, dan menerima pembaruan pesan realtime; mode demo memakai sinkronisasi antar-tab browser, sedangkan mode Supabase memakai Realtime.
- **Simulasi kelompok:** Backend Engineer memperkenalkan pembagian peran API Developer, Database Engineer, dan QA/DevOps.
- **Mode demo offline:** dapat dicoba tanpa pembayaran nyata; data demo tersimpan di browser.
- **Mode Supabase development:** menyediakan autentikasi, persistence, katalog, mentoring, dan storage sebagai jalur integrasi backend.

## Tampilan fitur MVP

### Beranda — memahami nilai produk

<div align="center"><img src="docs/portfolio/screenshots/home.png" alt="Beranda SiMagang" width="1200" /></div>

### Eksplorasi — memilih simulasi kerja

<div align="center"><img src="docs/portfolio/screenshots/explore.png" alt="Katalog simulasi SiMagang" width="1200" /></div>

### Detail simulasi — melihat studi kasus dan tahapan tugas

<div align="center"><img src="docs/portfolio/screenshots/system-analyst-detail.png" alt="Detail simulasi System Analyst" width="1200" /></div>

### Chat mentor — komunikasi proyek

<div align="center"><img src="docs/portfolio/screenshots/chat.png" alt="Chat mentor SiMagang" width="1200" /></div>

### Sertifikat — bukti penyelesaian latihan

<div align="center"><img src="docs/portfolio/screenshots/certificate.png" alt="Sertifikat penyelesaian SiMagang" width="1200" /></div>

### Admin Studio — membuat soal

<div align="center"><img src="docs/portfolio/screenshots/admin-question-builder.png" alt="Admin Studio pembuat soal" width="1200" /></div>

## Menjalankan aplikasi dengan Supabase Auth

Membutuhkan **Node.js 20.19+ atau 22.12+** (disarankan Node 22).

Salin `.env.example` menjadi `.env`, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari Supabase Project Settings → API, lalu jalankan:

```bash
npm install
npm run demo
```

Buka `http://localhost:4173/#/auth` untuk masuk atau `http://localhost:4173/#/register` untuk membuat akun Supabase. `npm run dev` juga tersedia pada port 5173. Windows dapat menjalankan `start-demo-windows.bat`. Jangan buka `index.html` langsung menggunakan `file://`.

### Supabase development setup

Migration development berada di `supabase/migrations/`. Setelah login ke Supabase CLI dan memilih project development, jalankan:

```bash
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push --linked
npm run seed:supabase
```

`npm run seed:supabase` membutuhkan `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` hanya sebagai environment variable sementara di terminal tepercaya. Jangan menyimpan service-role key di `.env`, source code, atau Git. Seeder mengisi metadata perusahaan, simulasi, dan task normalized; aplikasi tetap memiliki fallback task lokal untuk demo.

## Pengembangan normal dengan Vite + Vanilla JS + Tailwind CSS v4

Jika akses ke npm registry tersedia:

```bash
npm install
npm run dev
npm run build
npm run preview
```

- `vite.config.js` mengaktifkan `@tailwindcss/vite`.
- `src/tailwind-entry.css` mengimpor Tailwind v4; `src/styles.css` menyimpan token dan komponen UI khusus agar jalur demo offline dapat dibuka tanpa build.
- JavaScript menggunakan native ES modules dan Vanilla JS, tanpa React.
- `npm run demo` berfungsi sebagai preview independen dari bundler Vite (Tailwind utilities tambahan hanya diproses dalam mode Vite; antarmuka utama sudah distyling melalui `styles.css`).

## Jalur demonstrasi

1. Beranda `#/home`: mulai dari **Coba Tugas Gratis**.
2. `#/free`: pilih tiga keputusan mengenai benturan ruang rapat → Submit.
3. `#/free-result`: lihat skor objektif, feedback, dan contoh deliverable premium.
4. `#/checkout/system-analyst`: form login demo otomatis jika belum masuk. Gunakan nama contoh + `andi@example.com` (tanpa password).
5. Checkout demo: pilih ilustrasi QRIS/E-Wallet/VA → **Aktifkan Akses Demo** (tidak ada transaksi).
6. Briefing supervisor `#/welcome`, tekan **Mulai Proyek**.
7. Kerjakan Tugas 1 `Requirement Identification` (termasuk memo analis minimal 25 karakter), kirim tugas, lalu lihat nilai dan feedback. Lanjutkan Tugas 2 dan 3 dengan cara sama; tulis user story sendiri (minimal 30 karakter) dan pertanyaan klarifikasi (minimal 25 karakter). Teks yang ditulis ikut masuk portofolio tetapi tidak dinilai otomatis.
8. `#/report` menampilkan nilai tiga tugas. `#/portfolio` menampilkan dan mengunduh artefak. `#/certificate` memberi sertifikat apabila rerata tertimbang **minimal 70** dan ketiga tugas selesai.

**Catatan:** Tinjau jawaban sebelum mengirim karena setiap tugas hanya dapat dikirim sekali dalam satu percobaan. Sertifikat tidak otomatis tersedia hanya karena checkout.

## Katalog

| Simulasi | Status |
|---|---|
| System Analyst — Requirement Analysis & Validation | Individu, tersedia |
| Frontend Developer — RuangKita | Individu, tersedia |
| Backend Engineer — OrderHub | Kelompok, tersedia |
| Data Analyst | Konten lokal, belum diaktifkan pada MVP |
| UI/UX Designer | Konten lokal, belum diaktifkan pada MVP |
| Digital Marketing | Konten lokal, belum diaktifkan pada MVP |

Panduan migrasi dan batasan pengujian fitur kelompok/mentor: [GROUP_AND_MENTORING.md](docs/GROUP_AND_MENTORING.md). Semua perusahaan pada katalog lokal adalah ilustratif. Laporan dan portofolio dapat diunduh sebagai Markdown (`.md`); lampiran tugas milik sendiri memerlukan Supabase Storage.

## Data dan reset

Data disimpan di `localStorage` dengan kunci `simagang:v3:demo`. Akses demo dikaitkan dengan email identitas simulasi (bukan verifikasi email sungguhan). Keadaan akan tersimpan setelah refresh pada browser yang sama. Tombol **Reset seluruh data demo** terdapat di Dashboard. Jangan gunakan email, kata sandi, atau informasi pribadi sensitif yang sungguhan pada demo.

## Penilaian dan kredensial

- Semua penilaian **deterministik dan client-side untuk demo**, bukan asesmen profesional, keamanan produksi, atau machine learning.
- Penilaian pilihan terstruktur berbeda dari **teks asli peserta**: peserta wajib menulis memo, user story dan pertanyaan klarifikasi. Ketiganya disimpan pada artefak, tetapi tidak dinilai otomatis.
- Setiap task memiliki rubrik dan bobot dari `src/data/systemAnalyst.js`.
- Setiap tugas dinilai sekali dengan rubrik `SA-DEMO-2026.1` setelah dikirim.
- Feedback tersedia setelah tugas dikirim; portofolio dan laporan tersedia setelah semua tugas selesai. Hasil lama dari alur sebelumnya tetap dapat dibaca.
- Sertifikat adalah **Certificate of Completion DEMO**, memiliki ID lokal yang **tidak dapat diverifikasi publik**.

## Quality checks

```bash
npm run check
npm test
npm run build
```

`npm run check` memeriksa file inti, sintaks, dan penanda alur. `npm test` menguji scoring, akses per akun, satu pengiriman tiap tugas, kelulusan, dan pembacaan hasil lama. Jalur UI visual dapat diuji secara manual memakai `docs/TESTING.md`.

Status verifikasi terakhir: `npm test` 33/33 lulus, `npm run check` lulus, dan `npm run build` lulus. Build masih menampilkan warning ukuran chunk JavaScript besar; warning ini tidak menggagalkan build.

## Peta dokumentasi

- `docs/USER_FLOW.md` — navigasi dan kondisi setiap langkah
- `docs/PAGE_SPECIFICATIONS.md` — halaman, aksi, dan empty/error cases
- `docs/UI_UX_GUIDELINES.md` — palet dan aturan desain
- `docs/SIMULATION_DESIGN.md` — case perusahaan dan spesifikasi tugas
- `docs/ASSESSMENT_RUBRIC.md` — bobot, aturan, validitas, sertifikat
- `docs/DATABASE_SCHEMA.md` — rancangan relasional PostgreSQL dan RLS
- `docs/API_CONTRACT.md` — interface service dan respons
- `docs/BACKEND_HANDOFF.md` — langkah migrasi Supabase serta keamanan
- `docs/BUSINESS_MODEL.md` — hipotesis pasar dan unit economics
- `docs/MONETIZATION_DEMO.md` — batasan transaksi demo
- `docs/TESTING.md` — manual & automated test plan
- `docs/DEMO_GUIDE.md` — skrip presentasi untuk dosen investor
- `docs/PROJECT_OVERVIEW.md` — tujuan dan batas MVP

## Teknologi

Vite · Vanilla JavaScript (ES Modules) · Tailwind CSS v4 · CSS Design System Custom · Supabase Auth/PostgreSQL/RLS sebagai backend development. Migration sudah tersambung ke project development; verifikasi RLS/storage dan seed metadata normalized tetap harus dilakukan secara terpisah dari demo baseline.
