# Proyek kelompok dan pendampingan

## Kondisi implementasi

Simulasi bertipe individu tetap berjalan jika `projectType` tidak ada. Katalog lokal menyediakan dua proyek kelompok: **Rancang Layanan Pemesanan Ruang** dan **Bangun Layanan Backend OrderHub**. Proyek backend memiliki role Backend API Developer, Database Engineer, dan QA & DevOps Engineer, satu tugas kickoff bersama, serta tugas kontrak API, model data, dan quality gate sesuai role. Setiap peserta tetap membutuhkan akses pribadi. Kelompok dibuat dengan kode undangan; pembuat kelompok dapat memulainya tanpa menunggu semua peran terisi. Tiap anggota mendapat attempt, tugas, progres, skor, laporan, dan portofolio berdasarkan perannya sendiri.

Admin Studio menyediakan jenis proyek, daftar peran dan kapasitas, batas anggota, peran untuk setiap tugas, referensi ketika peran lain kosong, pratinjau per peran, serta pengaturan ketersediaan pendampingan. Pengelolaan profil dan penugasan mentor berada di halaman Mentor milik admin. Mentor harus mendaftar sebagai pengguna biasa terlebih dahulu; admin memberi hak mentor berdasarkan email.

Pendampingan memakai pertanyaan dan balasan asinkron. Peserta hanya dapat membuat pertanyaan untuk penugasan proyek/kelompok yang bisa diaksesnya. Mentor hanya melihat percakapan dalam penugasannya. Ketiadaan mentor tidak menghalangi pengerjaan.

## Supabase

Jalankan migrasi berikut **setelah migrasi yang sudah ada**, sesuai urutan nama:

1. `202611160001_project_groups.sql` — kelompok, anggota, kapasitas, dan RPC keanggotaan.
2. `202611160002_group_sync.sql` — sinkronisasi attempt dan submission sesuai peran.
3. `202611160003_mentoring.sql` — profil mentor, penugasan, pertanyaan, pesan, dan RPC berizin.
4. `202611160004_validate_group_publication.sql` — validasi konfigurasi proyek kelompok saat dipublikasikan.

Selain migrasi di atas, gunakan `202611160014_role_scoped_rules.sql`, `202611160015_group_shared_artifacts.sql`, dan `202611160016_seed_backend_group.sql` untuk aturan tugas bersama, artefak tim, serta seed Backend Engineer. Setelah migrasi, jalankan seeder katalog jika ingin menyelaraskan seluruh katalog lokal ke `simulations` serta `simulation_tasks`. Seeder memakai *upsert* dan perlu ditinjau sebelum dijalankan pada data produksi yang telah diedit. Admin juga dapat memasukkan proyek melalui Studio tanpa seeder. Isi `.env` sesuai `ADMIN_SETUP.md` dan gunakan `VITE_APP_MODE=supabase` untuk mode Supabase.

## Batasan yang belum diverifikasi

Migrasi, RLS, autentikasi mentor, sinkronisasi file, dan alur lintas akun **belum diuji pada Supabase live** di lingkungan kerja ini. CLI Supabase dan `psql` tidak tersedia. Penilaian otomatis masih dihitung di browser, mengikuti arsitektur lama; skor tersebut belum layak dijadikan sumber nilai tepercaya tanpa grader server. Mode demo menyimpan data satu browser dan tidak menyediakan provisioning mentor. Mentoring memerlukan mode Supabase dan migrasi di atas.

Jangan menganggap checkout demonstrasi sebagai pembayaran sungguhan atau Certificate of Completion sebagai sertifikasi profesi.
