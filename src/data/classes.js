export const classes = [
  {
    id: 'proyek-frontend-ruangkita', simulationId: 'frontend-developer',
    title: 'Frontend Developer: Bangun Portal Pemesanan Ruang',
    subtitle: 'Rasakan pekerjaan tim frontend di PT Langit Digital Indonesia, dari brief hingga serah terima prototipe.',
    level: 'Pemula', duration: 'sekitar 6 jam',
    projectTitle: 'RuangKita — Portal Pemesanan Ruang',
    projectDescription: 'Bangun prototipe responsif untuk mencari ruang, menampilkan ketersediaan dari data contoh, dan mengonfirmasi permintaan. Tulis HTML, CSS, JavaScript, serta dokumentasi pengujian.',
    outcome: 'Portofolio berisi kode prototipe, catatan pengujian, dan dokumen serah terima proyek.',
    skills: ['Memahami brief produk', 'HTML semantik', 'CSS responsif', 'JavaScript interaktif', 'Aksesibilitas', 'Pengujian dan serah terima'],
    stages: [
      { title: 'Orientasi tim', goal: 'Pahami peran frontend, masalah pengguna, dan batas proyek.', output: 'Catatan brief' },
      { title: 'Rancang alur', goal: 'Petakan perjalanan pengguna dan komponen antarmuka.', output: 'Rancangan alur dan kriteria penerimaan' },
      { title: 'Bangun tampilan', goal: 'Tulis HTML dan CSS untuk layar ponsel serta desktop.', output: 'Prototipe visual' },
      { title: 'Tambahkan interaksi', goal: 'Implementasikan pencarian ruang dan konfirmasi dengan JavaScript.', output: 'Prototipe interaktif' },
      { title: 'Uji hasil', goal: 'Periksa alur, keyboard, layar kecil, dan keadaan kosong.', output: 'Catatan pengujian dan perbaikan' },
      { title: 'Serah terima', goal: 'Jelaskan fitur, keterbatasan, dan langkah integrasi berikutnya.', output: 'Dokumen serah terima' },
    ],
  },
  {
    id: "analisis-kebutuhan-produk",
    simulationId: "system-analyst",
    title: "Analisis Kebutuhan Produk Digital",
    subtitle: "Rancang spesifikasi sistem pemesanan ruang dari masalah hingga rencana validasi.",
    level: "Pemula",
    duration: "90–120 menit",
    projectTitle: "Rancangan Sistem Pemesanan Ruang",
    projectDescription: "Susun kebutuhan sistem, cerita pengguna, kriteria penerimaan, dan catatan validasi untuk menjawab masalah bentrokan pemesanan ruang.",
    outcome: "Dokumen proyek berisi daftar kebutuhan, cerita pengguna dan kriteria penerimaan, serta catatan validasi yang dapat diunduh sebagai portofolio latihan.",
    skills: ["Analisis kebutuhan", "Cerita pengguna", "Kriteria penerimaan", "Validasi solusi"],
    stages: [
      { title: "Identifikasi kebutuhan", goal: "Pahami masalah pemesanan ruang dan susun kebutuhan yang perlu diprioritaskan.", output: "Daftar kebutuhan sistem" },
      { title: "Cerita pengguna dan kriteria penerimaan", goal: "Ubah kebutuhan menjadi cerita pengguna dengan kriteria yang dapat diuji.", output: "Spesifikasi cerita pengguna" },
      { title: "Validasi kebutuhan", goal: "Periksa rancangan bersama konteks pemangku kepentingan dan catat keputusan.", output: "Catatan validasi kebutuhan" },
    ],
  },
];

export const getClass = (id) => classes.find((item) => item.id === id) || null;
