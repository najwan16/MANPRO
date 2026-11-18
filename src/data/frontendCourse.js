// Satu proyek utuh: peserta berperan sebagai Frontend Developer di tim produk.
export const frontendCompany = {
  id: 'langit', name: 'PT Langit Digital Indonesia', initials: 'LD', color: '#e7f3f4',
  desc: 'Tim produk digital yang mengembangkan perangkat kerja untuk operasional kantor.',
};

const choice = (id, label, options) => ({ id, label, type: 'select', options: [['', 'Pilih jawaban'], ...options] });
const codeExamples = {
  html: '<form id="cari-ruang"><label for="kapasitas">Kapasitas</label><input id="kapasitas" type="number"><button type="submit">Cari ruang</button></form><div id="hasil"></div>',
  css: 'form { display: flex; gap: 1rem; }\n@media (max-width: 600px) { form { flex-direction: column; } }',
  javascript: 'const ruang = [{ nama: "Cendana", kapasitas: 8 }];\ndocument.querySelector("form").addEventListener("submit", (event) => {\n  event.preventDefault();\n  // Saring ruang dan tampilkan hasil.\n});',
};
const writing = (id, label, minlength = 80, placeholder = 'Tuliskan hasil pekerjaanmu secara jelas.') =>
  ({ id, label, type: 'textarea', minlength, placeholder,
    ...(codeExamples[id] ? { codeLanguage: id, codeSnippet: codeExamples[id] } : {}) });

export const frontendCourse = {
  id: 'frontend-developer', company: 'langit', category: 'Teknologi Informasi',
  role: 'Frontend Developer', title: 'Bangun Portal Pemesanan Ruang',
  level: 'Pemula', duration: 'sekitar 6 jam', price: 29000, status: 'ready',
  freeTrialEnabled: false,
  mentoringEnabled: true, mentorSource: 'company', projectType: 'individual',
  skills: ['HTML semantik', 'CSS responsif', 'JavaScript', 'Aksesibilitas', 'Pengujian antarmuka', 'Serah terima proyek'],
  tools: ['Editor kode pilihanmu', 'Browser dan DevTools', 'Pratinjau langsung di ruang kerja'],
  teaser: 'Masuk ke tim frontend dan bangun antarmuka pemesanan ruang dari brief hingga serah terima.',
  icon: 'code', tag: 'Simulasi tersedia',
  summary: 'Berperan sebagai Frontend Developer di PT Langit Digital Indonesia. Terima brief produk, bangun antarmuka yang dapat digunakan, uji hasilnya, lalu serahkan proyek kepada tim.',
  description: 'Kamu bergabung dengan tim produk untuk memperbaiki cara karyawan memesan ruang rapat. Setiap tahap meniru pekerjaan frontend: membaca kebutuhan, merancang struktur, membuat antarmuka, menambahkan interaksi, menguji, dan menyerahkan hasil.',
  about: 'Kamu adalah Frontend Developer baru di tim Workplace Tools. Product Manager memberi kebutuhan, desainer memberi prinsip tampilan, dan mentor membantumu mengambil keputusan teknis. Tugasmu bukan sekadar menjawab soal: kamu menulis kode, meninjau hasilnya di browser, dan menyusun catatan serah terima.',
  caseName: 'RuangKita — Portal Pemesanan Ruang',
  caseProblem: 'Saat ini pemesanan dicatat di spreadsheet. Karyawan sulit melihat ruang yang tersedia, sering memilih jadwal yang bentrok, dan tidak mendapat konfirmasi yang jelas. Tim meminta prototipe frontend yang memungkinkan pencarian ruang dan pengajuan pemesanan tanpa backend.',
  deliverable: 'Brief implementasi, rancangan antarmuka, prototipe HTML/CSS/JavaScript, hasil pengujian, dan catatan serah terima',
  projectTasks: [
    {
      id: 'frontend-orientasi', title: 'Masuk ke tim dan pahami proyek', duration: '35 menit',
      question: 'Baca brief Product Manager. Tentukan batas pekerjaan frontend, kebutuhan pengguna, dan ukuran keberhasilan prototipe.',
      briefing: 'Halo! Saya Nara, Product Manager Workplace Tools. Karyawan perlu melihat pilihan ruang sebelum mengirim permintaan. Backend belum tersedia, jadi gunakan data contoh dan simpan pemesanan sementara di browser. Kita akan menilai kejelasan alur, bukan banyaknya fitur.',
      deliverable: 'Catatan pemahaman brief dan ruang lingkup',
      fields: [
        choice('scope', 'Tanggung jawab utama frontend pada fase ini', [['prototype', 'Membangun prototipe antarmuka dengan data contoh'], ['database', 'Membuat database produksi dan API pembayaran'], ['server', 'Mengelola server perusahaan']]),
        writing('brief', 'Ringkas masalah pengguna, tiga kebutuhan utama, dan batas prototipe (minimal 80 karakter)'),
      ], expected: { scope: 'prototype' }, weights: { scope: 100 }, feedback: { scope: 'Tim meminta antarmuka yang dapat dicoba dengan data contoh; layanan backend berada di luar cakupan fase ini.' },
    },
    {
      id: 'frontend-rancang', title: 'Rancang alur dan struktur halaman', duration: '50 menit',
      question: 'Susun alur dari memilih ruang sampai menerima konfirmasi. Tentukan komponen dan keadaan kosong atau kesalahan yang harus ditangani.',
      briefing: 'Desainer memberi panduan: pengguna harus bisa menemukan ruang berdasarkan kapasitas dan waktu, melihat ringkasan sebelum mengonfirmasi, serta memahami ketika tidak ada ruang yang cocok.',
      deliverable: 'Peta alur, struktur komponen, dan kriteria penerimaan',
      fields: [
        choice('flow', 'Urutan yang paling mudah dipahami pengguna', [['filter', 'Pilih tanggal dan kapasitas → lihat ruang → konfirmasi'], ['confirm', 'Konfirmasi lebih dulu → pilih ruang belakangan'], ['random', 'Tampilkan ruang acak tanpa filter']]),
        writing('wireframe', 'Jelaskan susunan layar, komponen, keadaan kosong, dan minimal tiga kriteria penerimaan', 120),
      ], expected: { flow: 'filter' }, weights: { flow: 100 }, feedback: { flow: 'Pengguna perlu memilih kebutuhan dan melihat ruang yang sesuai sebelum membuat keputusan.' },
    },
    {
      id: 'frontend-bangun', title: 'Bangun antarmuka awal', duration: '90 menit', manualReview: true,
      question: 'Tulis HTML semantik dan CSS responsif untuk pencarian ruang, daftar hasil, serta ringkasan pemesanan. Gunakan panel pratinjau untuk memeriksa tampilan.',
      briefing: 'Tech Lead meminta struktur HTML yang jelas, label pada setiap input, dan tampilan yang nyaman di ponsel. Mulailah dari konten dan interaksi inti sebelum merapikan visual.',
      deliverable: 'Prototipe HTML dan CSS yang responsif', coursePreview: true,
      fields: [
        choice('semantic', 'Elemen yang tepat untuk mengirim pilihan pencarian', [['form', 'Formulir dengan label dan tombol kirim'], ['div', 'Kumpulan div tanpa label'], ['image', 'Gambar formulir tanpa input']]),
        writing('html', 'Kode HTML halaman (minimal 120 karakter)', 120, 'Tulis struktur halaman dengan form, label, daftar ruang, dan area status.'),
        writing('css', 'Kode CSS responsif (minimal 80 karakter)', 80, 'Tulis gaya untuk layar ponsel dan desktop.'),
      ], expected: { semantic: 'form' }, weights: { semantic: 100 }, feedback: { semantic: 'Formulir semantik dengan label memudahkan penggunaan keyboard dan pembaca layar.' },
    },
    {
      id: 'frontend-interaksi', title: 'Tambahkan pencarian dan pemesanan', duration: '90 menit', manualReview: true,
      question: 'Lanjutkan prototipe dengan JavaScript: saring ruang berdasarkan kapasitas, tampilkan hasil, dan beri konfirmasi saat pengguna memilih ruang. Uji di panel pratinjau.',
      briefing: 'Product Manager menambahkan satu syarat: jika tidak ada ruang yang cocok, tampilkan pesan yang membantu pengguna mencoba pilihan lain. Jangan kirim data ke server; ini masih prototipe.',
      deliverable: 'Prototipe interaktif dengan data contoh', coursePreview: true,
      fields: [
        choice('empty', 'Ketika tidak ada ruang yang sesuai', [['message', 'Tampilkan pesan dan saran mengubah filter'], ['silent', 'Biarkan daftar kosong tanpa penjelasan'], ['fake', 'Tampilkan ruang yang sebenarnya tidak memenuhi syarat']]),
        writing('html', 'Kode HTML terbaru (minimal 120 karakter)', 120),
        writing('css', 'Kode CSS terbaru (minimal 80 karakter)', 80),
        writing('javascript', 'Kode JavaScript pencarian dan konfirmasi (minimal 120 karakter)', 120),
      ], expected: { empty: 'message' }, weights: { empty: 100 }, feedback: { empty: 'Keadaan kosong yang jelas membantu pengguna memahami hasil pencarian dan langkah berikutnya.' },
    },
    {
      id: 'frontend-uji', title: 'Uji dan perbaiki pengalaman', duration: '65 menit',
      question: 'Uji alur pada layar ponsel dan desktop, keyboard, hasil kosong, serta konfirmasi. Catat temuan dan perubahan yang kamu lakukan pada kode.',
      briefing: 'QA menemukan calon masalah: tombol tidak terlihat jelas di layar kecil dan pengguna mungkin bingung jika pencarian tidak menemukan hasil. Tunjukkan bagaimana kamu memverifikasi serta memperbaikinya.',
      deliverable: 'Daftar uji, temuan, dan perbaikan',
      fields: [
        choice('test', 'Pengujian yang paling relevan', [['journey', 'Coba alur lengkap, keyboard, ponsel, dan keadaan kosong'], ['screenshot', 'Hanya melihat satu tangkapan layar desktop'], ['color', 'Hanya menilai warna tombol']]),
        writing('qa', 'Tulis minimal empat skenario uji, hasilnya, serta dua perbaikan yang dilakukan', 140),
      ], expected: { test: 'journey' }, weights: { test: 100 }, feedback: { test: 'Prototipe perlu diuji melalui tugas pengguna nyata dan beberapa keadaan layar serta interaksi.' },
    },
    {
      id: 'frontend-serah-terima', title: 'Serahkan proyek ke tim produk', duration: '45 menit',
      question: 'Rangkum fitur yang selesai, keputusan teknis, cara menjalankan prototipe, keterbatasan tanpa backend, dan langkah berikutnya.',
      briefing: 'Tim akan memakai hasilmu untuk diskusi sprint berikutnya. Jelaskan apa yang benar-benar berfungsi, apa yang masih memakai data contoh, dan pertanyaan yang perlu dijawab sebelum integrasi backend.',
      deliverable: 'Dokumen serah terima proyek frontend',
      fields: [
        choice('handoff', 'Informasi penting dalam serah terima', [['honest', 'Fitur selesai, cara menjalankan, hasil uji, keterbatasan, dan tindak lanjut'], ['claim', 'Klaim siap produksi tanpa menjelaskan keterbatasan'], ['empty', 'Hanya judul proyek']]),
        writing('handoffNote', 'Susun catatan serah terima untuk Product Manager dan mentor (minimal 160 karakter)', 160),
      ], expected: { handoff: 'honest' }, weights: { handoff: 100 }, feedback: { handoff: 'Serah terima yang baik membedakan hasil prototipe dari fitur yang siap dipakai secara nyata.' },
    },
  ],
};
