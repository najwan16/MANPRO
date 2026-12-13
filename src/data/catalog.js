import { tasks as systemAnalystTasks } from "./systemAnalyst.js";
import { tasksForRole } from "./projectModel.js";
import { frontendCompany, frontendCourse } from "./frontendCourse.js";

const defaultCompanies = [
  frontendCompany,
  { id: "nusa", name: "PT Nusa Digital Solusi", initials: "ND", desc: "Perusahaan teknologi ilustratif untuk studi kasus System Analyst.", color: "#e7efff" },
  { id: "sagara", name: "PT Sagara Teknologi", initials: "ST", desc: "Perusahaan SaaS ilustratif yang membangun platform operasional untuk bisnis Indonesia.", color: "#e9f3ff" },
  { id: "data", name: "PT Data Cakrawala", initials: "DC", desc: "Perusahaan ritel digital ilustratif yang menggunakan data untuk mengambil keputusan bisnis.", color: "#e8f5f3" },
  { id: "kreasi", name: "PT Kreasi Visual Nusantara", initials: "KV", desc: "Studio produk digital ilustratif yang merancang pengalaman untuk pengguna Indonesia.", color: "#f6ecff" },
  { id: "aksara", name: "PT Aksara Media Kreatif", initials: "AM", desc: "Agensi pemasaran ilustratif yang membantu brand menjangkau audiens digital.", color: "#fff2e5" },
];

const defaultSimulations = [
  frontendCourse,
  {
    id: "system-analyst", company: "nusa", category: "Teknologi Informasi", role: "System Analyst",
    title: "Requirement Analysis & Validation", level: "Pemula", duration: "90–120 menit", price: 19000, status: "ready",
    skills: ["Analisis Kebutuhan", "User Story", "Kriteria Penerimaan", "Validasi Kebutuhan"],
    tools: ["Ruang kerja kebutuhan terstruktur", "diagrams.net (opsional)"],
    teaser: "Ubah kebutuhan stakeholder menjadi spesifikasi yang bisa diuji.", icon: "workflow", tag: "Tersedia",
    summary: "Berperan sebagai Junior System Analyst: ubah keluhan pemesanan ruang rapat menjadi requirement, user story, dan validasi yang dapat ditindaklanjuti tim produk.",
    description: "Berperan sebagai Junior System Analyst untuk proyek sistem peminjaman ruang rapat. Identifikasi requirement, tulis user story, lalu validasi kebutuhan stakeholder.",
    about: "Kamu membantu tim produk memahami masalah operasional sebelum solusi dikembangkan. Fokus latihan adalah membuat kebutuhan yang jelas, punya prioritas, dan dapat diuji.",
    caseName: "Meeting Room Booking System",
    caseProblem: "Dua tim dapat memesan ruang rapat yang sama pada waktu bersamaan. Pencatatan melalui spreadsheet bersama membingungkan staf dan tidak konsisten.",
    deliverable: "Requirements Register, User Story & Acceptance Criteria, Validation Log",
  },
  {
    id: "data-analyst", company: "data", category: "Data dan Analitik", role: "Data Analyst",
    title: "Analisis Performa Penjualan", level: "Pemula", duration: "90 menit", price: 29000, status: "ready",
    skills: ["Pembersihan Data", "SQL", "Analisis Tren", "Pelaporan Temuan"], tools: ["Dataset latihan", "SQL", "Lembar kerja"],
    teaser: "Telusuri data penjualan dan komunikasikan temuan bisnis.", icon: "chart", tag: "Tersedia",
    summary: "Analisis data transaksi untuk menemukan penyebab perubahan penjualan dan menyampaikan rekomendasi yang bisa diuji oleh tim bisnis.",
    description: "Kamu menjadi Data Analyst di PT Data Cakrawala. Tim komersial meminta analisis atas penurunan penjualan pada beberapa kategori dan wilayah.",
    about: "Simulasi memperkenalkan alur kerja analisis data dari pemeriksaan kualitas data sampai rekomendasi. Kamu akan membedakan temuan berbasis data dari dugaan, lalu menjelaskan batasan analisis kepada stakeholder.",
    caseName: "Evaluasi Penjualan Kuartal Terakhir",
    caseProblem: "Penjualan keseluruhan tampak menurun, tetapi tim belum tahu apakah penyebabnya berasal dari kategori produk, wilayah, atau perubahan jumlah transaksi.",
    deliverable: "Catatan kualitas data, ringkasan analisis, dan rekomendasi bisnis",
    projectTasks: [
      { id: "data-cleaning", title: "Pemeriksaan dan pembersihan data", duration: "20 menit", question: "Pilih penanganan yang paling aman untuk tiap masalah kualitas data: tanggal kosong, transaksi duplikat, dan nilai penjualan yang tidak wajar.", deliverable: "Log pemeriksaan kualitas data",
        fields: [
          { id: "missing", label: "Tanggal transaksi kosong", type: "select", options: [["", "Pilih penanganan"], ["flag", "Tandai untuk ditelusuri; jangan menebak tanggal"], ["today", "Isi dengan tanggal hari ini"], ["delete", "Hapus semua baris tersebut"]] },
          { id: "duplicate", label: "Transaksi dengan ID duplikat", type: "select", options: [["", "Pilih penanganan"], ["validate", "Validasi ID dan pertahankan satu transaksi yang sah"], ["sum", "Jumlahkan semua baris duplikat"], ["keep", "Biarkan semua baris tanpa pemeriksaan"]] },
          { id: "outlier", label: "Nilai penjualan jauh di atas pola umum", type: "select", options: [["", "Pilih penanganan"], ["inspect", "Periksa sumber dan konteks sebelum memutuskan"], ["delete", "Hapus otomatis sebagai kesalahan"], ["replace", "Ganti dengan nilai rata-rata"]] },
        ], expected: { missing: "flag", duplicate: "validate", outlier: "inspect" }, weights: { missing: 34, duplicate: 33, outlier: 33 }, feedback: { missing: "Nilai yang hilang perlu ditandai dan diselidiki tanpa membuat data baru.", duplicate: "Validasi kunci transaksi sebelum menghapus duplikat agar transaksi sah tidak hilang.", outlier: "Nilai ekstrem perlu diperiksa ke sumber data sebelum dikoreksi atau dikecualikan." } },
      { id: "sales-analysis", title: "Analisis tren penjualan", duration: "35 menit", question: "Pilih dua dimensi yang paling membantu menemukan segmen penyumbang penurunan penjualan. Setelah memilih, jelaskan pola yang akan kamu bandingkan.", deliverable: "Ringkasan temuan analisis",
        fields: [{ id: "drivers", label: "Pilih tepat 2 dimensi analisis", type: "multi", minSelections: 2, maxSelections: 2, options: [["category", "Kategori produk"], ["region", "Wilayah penjualan"], ["font", "Jenis huruf pada situs"], ["color", "Warna kemasan"]] }, { id: "analysisNote", label: "Apa yang akan kamu bandingkan? (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { drivers: ["category", "region"] }, weights: { drivers: 100 }, feedback: { drivers: "Kategori dan wilayah membantu mengisolasi segmen bisnis yang terkait dengan perubahan penjualan." } },
      { id: "business-recommendation", title: "Rekomendasi untuk stakeholder", duration: "35 menit", question: "Pilih langkah awal yang paling tepat untuk menguji rekomendasi bisnis, lalu tulis rekomendasi dan metrik keberhasilannya.", deliverable: "Memo rekomendasi bisnis",
        fields: [{ id: "validation", label: "Langkah awal yang disarankan", type: "select", options: [["", "Pilih langkah"], ["pilot", "Uji coba terukur pada segmen yang teridentifikasi"], ["rollout", "Terapkan langsung ke semua wilayah"], ["ignore", "Abaikan temuan karena hanya data historis"]] }, { id: "memo", label: "Rekomendasi dan metrik keberhasilan (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { validation: "pilot" }, weights: { validation: 100 }, feedback: { validation: "Pilot terukur menguji dampak rekomendasi sebelum penerapan lebih luas." } },
    ],
  },
  {
    id: "uiux-designer", company: "kreasi", category: "Desain", role: "UI/UX Designer",
    title: "User Journey dan Wireframe", level: "Pemula", duration: "100 menit", price: 19000, status: "ready",
    skills: ["Riset Pengguna", "User Journey", "Arsitektur Informasi", "Wireframing", "Usability"], tools: ["Lembar kerja", "Figma (opsional)"],
    teaser: "Terjemahkan masalah pengguna menjadi alur dan wireframe.", icon: "pen", tag: "Tersedia",
    summary: "Rancang alur pemesanan konsultasi yang mudah dipahami dengan menghubungkan kebutuhan pengguna, struktur layar, dan rencana pengujian.",
    description: "Kamu menjadi UI/UX Designer di PT Kreasi Visual Nusantara. Tim ingin menyederhanakan pengalaman pengguna saat mencari dan memesan layanan konsultasi.",
    about: "Simulasi berfokus pada proses desain yang berangkat dari masalah pengguna, bukan sekadar tampilan visual. Kamu akan merumuskan kebutuhan, menyusun alur, membuat wireframe awal, dan menetapkan cara memvalidasinya.",
    caseName: "Platform Pemesanan Konsultasi",
    caseProblem: "Pengguna kesulitan menemukan layanan yang sesuai dan sering berhenti sebelum menyelesaikan pemesanan karena informasi jadwal serta biaya tersebar di beberapa halaman.",
    deliverable: "Ringkasan kebutuhan pengguna, user journey, wireframe, dan rencana usability test",
    projectTasks: [
      { id: "user-needs", title: "Sintesis kebutuhan pengguna", duration: "25 menit", question: "Pilih kebutuhan yang sebaiknya diprioritaskan dari masalah pencarian layanan dan pemesanan. Jelaskan alasan berdasarkan dampaknya pada pengguna.", deliverable: "Ringkasan kebutuhan dan prioritas",
        fields: [{ id: "priority", label: "Kebutuhan prioritas", type: "select", options: [["", "Pilih kebutuhan"], ["compare", "Membandingkan layanan, jadwal, dan biaya sebelum memesan"], ["animation", "Menambahkan animasi dekoratif"], ["profile", "Mengubah warna foto profil"]] }, { id: "reason", label: "Alasan prioritas (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { priority: "compare" }, weights: { priority: 100 }, feedback: { priority: "Informasi layanan, jadwal, dan biaya menjawab hambatan utama sebelum pemesanan." } },
      { id: "user-journey", title: "User journey dan struktur alur", duration: "30 menit", question: "Pilih tepat dua informasi yang harus terlihat sebelum pengguna mengonfirmasi pemesanan konsultasi.", deliverable: "User journey dan alur pemesanan",
        fields: [{ id: "information", label: "Pilih tepat 2 informasi", type: "multi", minSelections: 2, maxSelections: 2, options: [["schedule", "Jadwal konsultasi yang tersedia"], ["price", "Biaya layanan"], ["animation", "Animasi halaman pembuka"], ["admin", "Nama administrator situs"]] }, { id: "flow", label: "Sebutkan satu titik rawan kebingungan dan cara menguranginya (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { information: ["schedule", "price"] }, weights: { information: 100 }, feedback: { information: "Jadwal dan biaya merupakan informasi penting untuk keputusan pemesanan." } },
      { id: "wireframe-validation", title: "Wireframe dan validasi desain", duration: "45 menit", question: "Pilih metode validasi yang paling tepat untuk memeriksa apakah pengguna dapat menyelesaikan pemesanan melalui rancanganmu. Tambahkan contoh skenario uji.", deliverable: "Wireframe low-fidelity dan rencana usability test",
        fields: [{ id: "test", label: "Metode validasi", type: "select", options: [["", "Pilih metode"], ["usability", "Usability test berbasis tugas pemesanan"], ["colors", "Meminta tim memilih warna favorit"], ["impressions", "Mengukur jumlah animasi di layar"]] }, { id: "scenario", label: "Contoh skenario pengujian (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { test: "usability" }, weights: { test: 100 }, feedback: { test: "Usability test mengamati keberhasilan pengguna menyelesaikan tugas nyata." } },
    ],
  },
  {
    id: "digital-marketing", company: "aksara", category: "Pemasaran", role: "Digital Marketing",
    title: "Strategi Kampanye Digital", level: "Pemula", duration: "90 menit", price: 19000, status: "ready",
    skills: ["Strategi Kampanye", "Segmentasi Audiens", "Copywriting", "Metrik Digital"], tools: ["Lembar kerja kampanye", "Contoh data kanal"],
    teaser: "Susun kampanye digital berdasarkan tujuan bisnis.", icon: "megaphone", tag: "Tersedia",
    summary: "Buat rancangan kampanye peluncuran produk yang menghubungkan tujuan bisnis, audiens, pesan, kanal, dan metrik keberhasilan.",
    description: "Kamu menjadi Digital Marketer di PT Aksara Media Kreatif. Sebuah brand lokal akan meluncurkan produk baru dan membutuhkan kampanye digital yang terukur.",
    about: "Simulasi mengajakmu merancang kampanye dari brief hingga evaluasi. Setiap pilihan kanal dan pesan harus sesuai dengan audiens serta tujuan, dan keberhasilan kampanye diukur menggunakan metrik yang tepat.",
    caseName: "Kampanye Peluncuran Produk Lokal",
    caseProblem: "Brand memiliki anggaran terbatas dan ingin meningkatkan kunjungan ke halaman produk sekaligus memperoleh pembelian pertama dari audiens usia 18–30 tahun.",
    deliverable: "Brief kampanye, contoh copy, rencana kanal, dan dashboard metrik",
    projectTasks: [
      { id: "campaign-audience", title: "Tujuan dan segmentasi audiens", duration: "20 menit", question: "Pilih tujuan kampanye yang paling sesuai dengan brief peluncuran: meningkatkan kunjungan sekaligus mendorong pembelian pertama dari audiens usia 18–30 tahun.", deliverable: "Tujuan kampanye dan profil audiens",
        fields: [{ id: "objective", label: "Tujuan kampanye", type: "select", options: [["", "Pilih tujuan"], ["conversion", "Mendorong kunjungan berkualitas dan pembelian pertama"], ["followers", "Menambah pengikut tanpa target lanjutan"], ["awareness", "Meningkatkan impresi saja tanpa mengukur kunjungan"]] }, { id: "audience", label: "Insight kebutuhan audiens (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { objective: "conversion" }, weights: { objective: 100 }, feedback: { objective: "Tujuan ini mencakup kunjungan dan pembelian pertama yang diminta di brief." } },
      { id: "campaign-channels", title: "Pesan dan rencana kanal", duration: "35 menit", question: "Pilih tepat dua kanal yang paling masuk akal untuk menjangkau audiens dewasa muda dan mengarahkan mereka ke halaman produk.", deliverable: "Matriks kanal dan contoh copy",
        fields: [{ id: "channels", label: "Pilih tepat 2 kanal", type: "multi", minSelections: 2, maxSelections: 2, options: [["social", "Konten dan iklan media sosial"], ["creator", "Kolaborasi kreator yang relevan"], ["fax", "Pengiriman faks massal"], ["billboard", "Papan informasi internal kantor"]] }, { id: "copy", label: "Contoh pesan dan ajakan bertindak (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { channels: ["social", "creator"] }, weights: { channels: 100 }, feedback: { channels: "Media sosial dan kreator relevan dapat menjangkau audiens digital serta mengarahkan trafik." } },
      { id: "campaign-metrics", title: "Metrik dan evaluasi kampanye", duration: "35 menit", question: "Pilih dua metrik yang paling berguna untuk memantau kunjungan ke halaman produk dan hasil pembelian.", deliverable: "Rencana pengukuran dan optimasi",
        fields: [{ id: "metrics", label: "Pilih tepat 2 metrik", type: "multi", minSelections: 2, maxSelections: 2, options: [["ctr", "Click-through rate ke halaman produk"], ["conversion", "Conversion rate pembelian"], ["color", "Jumlah warna pada materi kampanye"], ["likes", "Jumlah suka tanpa konteks tujuan"]] }, { id: "action", label: "Tindakan optimasi jika hasil di bawah target (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { metrics: ["ctr", "conversion"] }, weights: { metrics: 100 }, feedback: { metrics: "CTR mengukur kunjungan dari iklan, sedangkan conversion rate mengukur pembelian." } },
    ],
  },
  {
    id: "backend-api-team", company: "sagara", category: "Teknologi Informasi", role: "Backend Engineer", title: "Bangun Layanan Backend OrderHub", level: "Pemula", duration: "150 menit", price: 29000, status: "ready",
    projectType: "group", maxMembers: 3, certificateScoreThreshold: 70, mentoringEnabled: true,
    roles: [
      { id: "api-developer", name: "Backend API Developer", description: "Merancang endpoint, validasi request, dan kontrak respons layanan.", skills: ["REST API", "Validasi", "HTTP"], capacity: 1 },
      { id: "database-engineer", name: "Database Engineer", description: "Menyusun model data, relasi, dan aturan integritas transaksi.", skills: ["SQL", "Data Modeling", "Integritas Data"], capacity: 1 },
      { id: "qa-devops", name: "QA & DevOps Engineer", description: "Menyiapkan pengujian API, observabilitas, dan rencana rilis yang aman.", skills: ["API Testing", "CI/CD", "Monitoring"], capacity: 1 },
    ],
    skills: ["REST API", "SQL", "Testing", "Deployment", "Dokumentasi Teknis"], tools: ["Lembar kerja API", "SQL", "Postman (opsional)", "Diagram arsitektur"],
    teaser: "Bangun fondasi backend layanan order secara kolaboratif dari kontrak API sampai rencana rilis.", icon: "server", tag: "Tersedia",
    summary: "Bekerja sebagai tim backend untuk merancang layanan order yang aman, konsisten, mudah diuji, dan siap dikembangkan.",
    description: "OrderHub membutuhkan backend terstruktur untuk menerima pesanan, menyimpan data pelanggan, dan memberi status proses yang konsisten kepada aplikasi klien.",
    about: "Setiap peserta memilih satu role dan menghasilkan artefak teknis sesuai tanggung jawabnya. Tugas kickoff dibaca bersama, sementara rancangan API, model database, dan quality gate dikerjakan oleh role masing-masing.",
    caseName: "OrderHub Service", caseProblem: "Pesanan sering memiliki status yang tidak konsisten karena aplikasi mencatat proses secara terpisah tanpa kontrak API, model data, dan pengujian yang jelas.",
    deliverable: "API contract, data model, test plan, dan release checklist",
    sharedArtifacts: ["Brief OrderHub: create order, idempotency, status lifecycle, dan batasan keamanan.", "Contoh referensi: gunakan status pending, confirmed, cancelled; validasi dilakukan di server."],
    projectTasks: [
      { id: "backend-kickoff", shared: true, title: "Pahami brief dan batasan layanan", duration: "20 menit", question: "Pilih tiga keputusan yang wajib disepakati seluruh tim sebelum backend dikembangkan.", deliverable: "Catatan kickoff bersama", fields: [{ id: "decisions", label: "Pilih tepat 3 keputusan", type: "multi", minSelections: 3, maxSelections: 3, options: [["contract", "Kontrak request dan response API"], ["status", "Siklus status order yang valid"], ["integrity", "Aturan integritas dan idempotensi"], ["color", "Warna tombol aplikasi"]] }], expected: { decisions: ["contract", "status", "integrity"] }, weights: { decisions: 100 }, feedback: { decisions: "Kontrak, lifecycle status, dan integritas menyatukan keputusan lintas role." } },
      { id: "backend-api-contract", roleId: "api-developer", title: "Rancang kontrak API order", duration: "35 menit", question: "Tentukan endpoint dan aturan validasi untuk membuat order agar klien dapat mengirim data secara konsisten.", deliverable: "API contract create order", fields: [{ id: "method", label: "HTTP method", type: "select", options: [["", "Pilih method"], ["post", "POST /orders"], ["get", "GET /orders untuk membuat data"], ["delete", "DELETE /orders untuk membuat data"]] }, { id: "validation", label: "Validasi server (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { method: "post" }, weights: { method: 50, validation: 50 }, feedback: { method: "POST digunakan untuk membuat resource baru, sedangkan validasi tetap dilakukan di server." }, sharedDependencies: [{ roleId: "database-engineer", fallback: "Gunakan field order_id, customer_id, items, total_amount, dan status sebagai referensi awal." }] },
      { id: "backend-data-model", roleId: "database-engineer", title: "Susun model data dan integritas", duration: "35 menit", question: "Pilih struktur yang menjaga order, pelanggan, dan item tetap konsisten ketika satu order memiliki beberapa produk.", deliverable: "Data model dan aturan integritas", fields: [{ id: "model", label: "Model data", type: "select", options: [["", "Pilih model"], ["normalized", "orders, customers, dan order_items dengan foreign key"], ["blob", "Simpan seluruh data dalam satu kolom teks"], ["duplicate", "Salin data pelanggan ke setiap item tanpa relasi"]] }, { id: "integrity", label: "Aturan integritas (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { model: "normalized" }, weights: { model: 50, integrity: 50 }, feedback: { model: "Tabel terpisah dengan foreign key menjaga relasi dan mencegah duplikasi data." }, sharedDependencies: [{ roleId: "api-developer", fallback: "Gunakan kontrak POST /orders dan idempotency key sebagai input layanan." }] },
      { id: "backend-quality-gate", roleId: "qa-devops", title: "Siapkan pengujian dan rencana rilis", duration: "35 menit", question: "Pilih quality gate yang perlu dilewati sebelum layanan order dirilis ke staging.", deliverable: "Test plan dan release checklist", fields: [{ id: "tests", label: "Pilih tepat 2 pengujian", type: "multi", minSelections: 2, maxSelections: 2, options: [["contract", "Contract test untuk request dan response"], ["idempotency", "Test pengiriman request ulang dengan idempotency key"], ["manual-color", "Memeriksa warna dashboard secara manual"], ["skip", "Melewati test agar rilis lebih cepat"]] }, { id: "observability", label: "Monitoring dan rollback (minimal 20 karakter)", type: "textarea", minlength: 20 }], expected: { tests: ["contract", "idempotency"] }, weights: { tests: 60, observability: 40 }, feedback: { tests: "Contract test dan idempotency test memeriksa risiko utama layanan order." }, sharedDependencies: [{ roleId: "api-developer", fallback: "Uji endpoint POST /orders dengan response 201, 400, dan 409." }] },
    ],
  },
  {
    id: "product-booking-team", company: "nusa", category: "Teknologi Informasi", role: "Tim Produk Digital",
    title: "Rancang Layanan Pemesanan Ruang", level: "Pemula", duration: "90 menit", price: 19000, status: "ready",
    projectType: "group", maxMembers: 3,
    roles: [
      { id: "analyst", name: "Analis Sistem", description: "Merumuskan kebutuhan dan aturan pemesanan.", skills: ["Analisis kebutuhan"], capacity: 2 },
      { id: "designer", name: "Desainer UI/UX", description: "Menyusun alur dan rancangan antarmuka.", skills: ["Alur pengguna"], capacity: 1 },
    ],
    skills: ["Analisis kebutuhan", "Rancangan pengalaman pengguna"], tools: ["Lembar kerja proyek"],
    teaser: "Kerjakan studi kasus produk bersama tim dengan peran yang jelas.", icon: "workflow", tag: "Tersedia",
    summary: "Bergabung dalam tim produk untuk merancang layanan pemesanan ruang. Pilih peran sesuai keahlianmu dan kerjakan kontribusimu sendiri.",
    description: "Tim produk diminta memperbaiki proses pemesanan ruang rapat yang sering bentrok.",
    about: "Setiap anggota memilih peran dan menyelesaikan tugasnya sendiri. Tim tetap dapat bekerja meski ada peran yang belum terisi.",
    caseName: "Sistem Pemesanan Ruang", caseProblem: "Jadwal ruangan sering bentrok karena pencatatan tersebar.",
    deliverable: "Ringkasan kebutuhan atau rancangan alur pemesanan sesuai peran",
    projectTasks: [
      { id: "booking-requirements", roleId: "analyst", title: "Tentukan kebutuhan utama", duration: "30 menit", question: "Tentukan kebutuhan yang paling penting untuk mencegah bentrokan jadwal.", deliverable: "Ringkasan kebutuhan", fields: [
        { id: "priority", label: "Kebutuhan utama", type: "select", options: [["", "Pilih kebutuhan"], ["availability", "Tampilkan ketersediaan ruang secara langsung"], ["color", "Ubah warna halaman utama"]] },
      ], expected: { priority: "availability" }, weights: { priority: 100 }, feedback: { priority: "Ketersediaan ruang membantu pengguna menghindari jadwal yang bentrok." } },
      { id: "booking-flow", roleId: "designer", title: "Susun alur pemesanan", duration: "30 menit", question: "Pilih informasi yang perlu dilihat pengguna sebelum mengonfirmasi pemesanan.", deliverable: "Rancangan alur", fields: [
        { id: "information", label: "Informasi penting", type: "select", options: [["", "Pilih informasi"], ["schedule", "Jadwal dan kapasitas ruang"], ["animation", "Animasi dekoratif"]] },
      ], expected: { information: "schedule" }, weights: { information: 100 }, feedback: { information: "Jadwal dan kapasitas membantu pengguna memilih ruang yang sesuai." } },
    ],
  },
];

export let companies = defaultCompanies;
export let simulations = defaultSimulations;
// MVP scope: publish the two finalized programs. Frontend is individual;
// Backend is a role-based group project. Other simulations remain internal
// until their content and operational flows are finalized.
// System Analyst is the original MVP journey and must remain discoverable in
// both demo mode and the Supabase-backed catalog.
export const ENABLED_SIMULATION_IDS = new Set(["system-analyst", "frontend-developer", "backend-api-team"]);
export const getEnabledSimulations = () => simulations.filter((simulation) => ENABLED_SIMULATION_IDS.has(simulation.id));
export const isSimulationEnabled = (id) => ENABLED_SIMULATION_IDS.has(id);

// In Supabase mode the database becomes the runtime catalog. Local definitions
// remain as a demo fallback and as the initial data source for the seed script.
export function hydrateCatalog(companyRows, simulationRows, taskRows) {
  if (!Array.isArray(simulationRows) || simulationRows.length === 0) return false;
  const mappedCompanies = (companyRows || []).map((row) => ({ ...row.definition, id: row.id, name: row.name }));
  if (!mappedCompanies.some((company) => company.id === frontendCompany.id)) mappedCompanies.unshift(frontendCompany);
  const mappedSimulations = simulationRows.map((row) => {
    // Authored local metadata is also shipped with the app because a Supabase
    // row may contain only identifiers, prices, and foreign-key data after a
    // partial migration or before the service-role catalog seed is run.
    const authored = defaultSimulations.find((simulation) => simulation.id === row.id);
    const definition = { ...(authored || {}), ...(row.id === frontendCourse.id ? frontendCourse : {}), ...(row.definition || {}) };
    const rowsForSimulation = (taskRows || []).filter((task) => task.simulation_id === row.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((task) => ({ ...task.definition, id: task.id }));
    // The admin editor also persists a task snapshot in definition. Prefer
    // normalized task rows, but use that snapshot if a deployment is missing
    // task rows (or its read policy hasn't been applied yet).
    const embeddedTasks = Array.isArray(definition.projectTasks) ? definition.projectTasks : [];
    // A bootstrap migration may create normalized Frontend task rows with an
    // empty definition only to satisfy entitlement/attempt foreign keys. Keep
    // the authored local workflow in that case instead of replacing it with
    // six empty task definitions.
    const frontendBootstrapRows = row.id === frontendCourse.id
      && rowsForSimulation.length > 0
      && rowsForSimulation.every((task) => Object.keys(task).length <= 1);
    const projectTasks = frontendBootstrapRows || (row.id === frontendCourse.id && !rowsForSimulation.length && !embeddedTasks.length)
      ? frontendCourse.projectTasks
      : rowsForSimulation.length ? rowsForSimulation : embeddedTasks;
    const clean = (value) => String(value || "").trim();
    const roleName = [row.role_name, definition.role_name, definition.role, row.title, definition.title]
      .map(clean).find((value) => /[\p{L}\p{N}]/u.test(value)) || "Simulasi pekerjaan";
    const title = clean(row.title) || clean(definition.title) || roleName;
    return { ...definition, id: row.id, company: row.company_id, role_name: roleName, role: roleName, title, status: row.status, price: row.price_idr, projectTasks };
  });
  if (!mappedSimulations.some((simulation) => simulation.id === frontendCourse.id)) mappedSimulations.unshift(frontendCourse);
  companies = mappedCompanies;
  simulations = mappedSimulations;
  return true;
}

export const getSimulation = (id) => simulations.find((simulation) => simulation.id === id);
export const getSimulationTasks = (simulation, roleId) => {
  if (!simulation) return [];
  const configured = Array.isArray(simulation.projectTasks) ? simulation.projectTasks : [];
  if (simulation.id === "system-analyst") {
    // System Analyst's three canonical stages predate the normalized catalog.
    // Use them when the remote catalog is missing or only partially seeded.
    const expectedIds = systemAnalystTasks.map((task) => task.id);
    const completeCatalog = expectedIds.every((id) => configured.some((task) => task.id === id));
    return tasksForRole(simulation, roleId, completeCatalog ? expectedIds.map((id) => configured.find((task) => task.id === id)) : systemAnalystTasks);
  }
  return tasksForRole(simulation, roleId, configured);
};
export const getProjectTask = (id) => {
  for (const simulation of simulations) {
    const task = getSimulationTasks(simulation).find((item) => item.id === id);
    if (task) return { ...task, simulationId: simulation.id };
  }
  return null;
};
export const getCompany = (id) => companies.find((company) => company.id === id);
export const rupiah = (amount) => "Rp" + Number(amount).toLocaleString("id-ID");
export const CASE = {
  name: "Meeting Room Booking System",
  pm: "Dina Prameswari",
  stakeholder: "Rani — Office Operations Lead",
  problem: "Saat ini dua tim dapat memesan ruang rapat yang sama pada jam yang sama. Proses pencatatan menggunakan spreadsheet bersama dan sering membingungkan staf.",
  mission: "Buat spesifikasi awal agar tim developer memahami kebutuhan yang terukur, dapat diuji, dan sesuai tujuan bisnis.",
};

