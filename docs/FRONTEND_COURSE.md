# Kelas proyek Frontend Developer

## Alur peserta

Kelas **Frontend Developer — RuangKita** tersedia di Eksplorasi dan Daftar Kelas. Peserta membaca konteks PT Langit Digital Indonesia, mengaktifkan akses, lalu mengerjakan enam tahap berurutan: orientasi tim, rancangan alur, HTML/CSS responsif, interaksi JavaScript, pengujian, dan serah terima proyek. Tahap implementasi menyediakan editor kode, pratinjau browser yang terisolasi, dan unduhan prototipe HTML. Draf tersimpan otomatis. HTML dan CSS dari tahap ketiga dibawa ke tahap keempat agar proyek berlanjut, bukan dimulai ulang.

Sertifikat penyelesaian tersedia setelah keenam tahap diserahkan. Sertifikat ini mencatat penyelesaian simulasi, bukan sertifikasi kompetensi profesi atau persetujuan kualitas kode oleh mentor. Pemeriksaan kode saat ini hanya memvalidasi unsur dasar seperti formulir berlabel, CSS responsif, dan interaksi JavaScript. Mutu proyek tetap perlu ditinjau manusia.

## Alur admin dan mentor

Dalam mode Supabase, aktivasi akses kelas muncul di antrean halaman Mentor milik admin. Admin dapat menunjuk satu mentor untuk satu peserta. Peserta kemudian membuka ruang percakapan, mengirim topik dan pesan, serta berdiskusi dengan mentor. Mentor masuk menggunakan akunnya sendiri dan hanya dapat melihat percakapan penugasan yang menjadi tanggung jawabnya. Pesan baru dimuat ulang berkala atau lewat tombol perbarui; ini belum komunikasi realtime.

## Menjalankan dengan Supabase

Jalankan migrasi Supabase yang sudah ada secara berurutan sampai `202611160005_frontend_mentor_enrollment.sql`. Setelah itu, jalankan seeder katalog dengan `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` **di lingkungan server lokal tepercaya** agar perusahaan, kelas, dan enam tahap muncul di katalog Supabase. Seeder menggunakan upsert; tinjau dampaknya pada katalog yang telah diedit sebelum dijalankan. Daftarkan akun mentor sebagai pengguna biasa, lalu admin menetapkan hak mentor berdasarkan alamat email pada halaman Mentor. Gunakan `VITE_APP_MODE=supabase` untuk aplikasi yang terhubung.

Checkout saat ini **demonstrasi**: tidak ada transaksi uang atau verifikasi pembayaran. Antrean admin menunjukkan aktivasi akses demo, bukan pembayaran sah. Untuk menerima pembayaran sungguhan, diperlukan penyedia pembayaran, endpoint/webhook server yang memverifikasi transaksi, dan pemberian akses dari server setelah status dibayar. Jangan menjadikan aktivasi akses dari browser sebagai bukti bayar. Migrasi dan alur lintas akun belum diuji di proyek Supabase live karena akses admin database dan service role tidak tersedia di lingkungan kerja ini.
