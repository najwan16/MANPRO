import { api, authApi, isSupabase } from "./services/index.js";
import { completion, allSubmitted, certificateEligible, submittedTask, certificateScoreThreshold } from "./assessment/rubricEngine.js";
import { frontendProjectIssues } from "./assessment/frontendProject.js";
import { tasks, taskById } from "./data/systemAnalyst.js";
import { getFreeTrial } from "./data/freeTrials.js";
import { getSimulation, getSimulationTasks, getProjectTask, hydrateCatalog } from "./data/catalog.js";
import { projectType } from "./data/projectModel.js";
import { downloadText } from "./utils/storage.js";
import { readForm, fieldName, esc } from "./utils/helpers.js";
import { Navbar } from "./components/navbar.js";
import { Footer } from "./components/footer.js";
import { toast, ico } from "./components/ui.js";
import { artifact } from "./components/artifacts.js";
import { frontendPreviewDocument } from "./components/frontendPreview.js";

// Halaman Modular
import { HomePage } from "./pages/home.js";
import { DashboardPage } from "./pages/dashboard.js";
import { WorkspacePage, genericArtifact } from "./pages/workspace.js";
import { ProfilePage } from "./pages/profile.js";
import { PortfolioPage, formatPortfolio } from "./pages/portfolio.js";
import { ReportPage, formatReport, getReportData } from "./pages/report.js";
import { CertificatePage, downloadCertificate } from "./pages/certificate.js";
import { InformationPage } from "./pages/information.js";
import { AuthPage } from "./pages/auth.js";
import { ExplorePage, renderCatalogList } from "./pages/explore.js";
import { DetailPage } from "./pages/detail.js";
import { GroupPage } from "./pages/group.js";
import { ProgressPage } from "./pages/progress.js";
import { FreePage, FreeResultPage } from "./pages/free.js";
import { CheckoutPage } from "./pages/checkout.js";
import { AdminPage, adminSimulationPayload, taskEditorHtml, collectTaskEditor } from "./pages/admin.js";
import { MentorReviewsPage } from "./pages/mentorReviews.js";
import { AdminMentorsPage } from './pages/adminMentors.js';
import { MentoringPage } from './pages/mentoring.js';
import { ChatPage } from './pages/chat.js';
import { AdminChatPage } from './pages/adminChat.js';
import { AdminWorkshopsPage } from './pages/adminWorkshops.js';
import { SchedulePage } from './pages/schedule.js';
import { MentorSchedulePage } from './pages/mentorSchedule.js';
import { downloadReportPdf, downloadBatchReportPdf } from './utils/pdf.js';

const app = document.getElementById("app");
const catalogFilters = { search: "", category: "all", company: "all", projectType: "all" };
let entitlementRefresh = null;
let adminAccess = false;
let mentorAccess = false;
// Prevent the initial Supabase bootstrap from clearing a session that was
// created while the user was completing the login or registration form.
let authFlowInProgress = false;
let pendingMentorCount = 0;
let mentoringData = null;
let mentoringLoading = false;
let mentoringError = '';
let mentoringPoll = null;
let mentoringRealtimeChannel = null;
let mentoringRealtimeRefreshTimer = null;
let appRealtimeChannel = null;
let liveRefreshTimer = null;
let liveRefreshInFlight = false;
let adminMentors = null;
let adminMentorsLoading = false;
let adminMentorsError = '';
let adminCatalog = null;
let adminWorkshopRows = null;
let adminWorkshopBatches = null;
let adminBatchReports = null;
let adminWorkshopMentors = null;
let adminWorkshopLoading = false;
let adminWorkshopError = '';
let workshopSchedule = null;
let workshopScheduleLoading = false;
let workshopScheduleError = '';
let mentorWorkshopRoster = null;
let mentorWorkshopRosterLoading = false;
let mentorWorkshopRosterError = '';
let adminCatalogLoading = false;
let mentorReviews = null;
let mentorReviewsLoading = false;
let mentorReviewsError = '';
let groupArtifacts = null;
let groupArtifactsLoading = false;
async function refreshMentorQueue() {
  if (!isSupabase || !adminAccess) return;
  const data = await authApi.getMentorsAndAssignments();
  const count = (data.enrollments || []).filter(item => !item.mentor_user_id).length;
  if (count !== pendingMentorCount) { pendingMentorCount = count; render(false); }
}
setInterval(() => { refreshMentorQueue().catch(() => {}); }, 30000);

function stopMentoringRealtime() {
  if (mentoringRealtimeRefreshTimer) {
    clearTimeout(mentoringRealtimeRefreshTimer);
    mentoringRealtimeRefreshTimer = null;
  }
  if (mentoringRealtimeChannel) {
    authApi.removeMentoringSubscription(mentoringRealtimeChannel).catch(() => {});
    mentoringRealtimeChannel = null;
  }
}

function startMentoringRealtime() {
  if (!isSupabase || !api.state().user || mentoringRealtimeChannel) return;
  mentoringRealtimeChannel = authApi.subscribeToMentoring(() => {
    if (mentoringRealtimeRefreshTimer) clearTimeout(mentoringRealtimeRefreshTimer);
    mentoringRealtimeRefreshTimer = setTimeout(async () => {
      mentoringRealtimeRefreshTimer = null;
      if (document.hidden || !['mentoring', 'mentor', 'chat', 'admin-chat', 'progress'].includes(route().split('/')[0])) return;
      try {
        mentoringData = await authApi.getMentoringData(adminAccess);
        mentoringError = '';
        render(false);
      } catch (error) {
        mentoringError = error.message;
        render(false);
      }
    }, 250);
  });
}

function stopAppRealtime() {
  if (appRealtimeChannel) {
    authApi.removeAppDataSubscription(appRealtimeChannel).catch(() => {});
    appRealtimeChannel = null;
  }
}

const dataSignature = value => JSON.stringify(value || null);

async function refreshLiveView() {
  if (!isSupabase || !api.state().user || document.hidden || liveRefreshInFlight) return;
  liveRefreshInFlight = true;
  const currentRoute = route();
  const [name] = currentRoute.split('/');
  let changed = false;
  try {
    if (['dashboard', 'explore', 'detail', 'progress'].includes(name)) {
      changed = await api.refreshEntitlements();
    }
    if (['detail', 'progress', 'group', 'mentoring', 'mentor', 'chat', 'admin-chat'].includes(name)) {
      const next = await authApi.getMentoringData(adminAccess);
      changed = dataSignature(next) !== dataSignature(mentoringData) || changed;
      mentoringData = next;
      mentoringError = '';
    } else if (name === 'admin') {
      const next = await authApi.getAdminCatalog();
      changed = dataSignature(next) !== dataSignature(adminCatalog);
      adminCatalog = next;
    } else if (name === 'admin-mentors') {
      const [next, catalog] = await Promise.all([authApi.getMentorsAndAssignments(), authApi.getAdminCatalog()]);
      changed = dataSignature(next) !== dataSignature(adminMentors) || dataSignature(catalog) !== dataSignature(adminCatalog);
      adminMentors = next;
      adminCatalog = catalog;
      pendingMentorCount = (next.enrollments || []).filter(item => !item.mentor_user_id).length;
    } else if (name === 'mentor-reviews') {
      const next = await authApi.getMentorSubmissionReviews();
      changed = dataSignature(next) !== dataSignature(mentorReviews);
      mentorReviews = next;
    } else if (name === 'group') {
      const simulationId = currentRoute.split('/')[1];
      const before = dataSignature({ group: api.getGroupForSimulation(simulationId), artifacts: groupArtifacts });
      await api.refreshGroups();
      if (typeof api.getSharedArtifacts === 'function') groupArtifacts = await api.getSharedArtifacts(simulationId);
      changed = before !== dataSignature({ group: api.getGroupForSimulation(simulationId), artifacts: groupArtifacts });
    }
    if (changed && route() === currentRoute) render(false);
  } catch (error) {
    console.warn('Automatic data refresh failed:', error.message);
  } finally {
    liveRefreshInFlight = false;
  }
}

function scheduleLiveViewRefresh(delay = 250) {
  if (liveRefreshTimer) clearTimeout(liveRefreshTimer);
  liveRefreshTimer = setTimeout(() => {
    liveRefreshTimer = null;
    refreshLiveView();
  }, delay);
}

function startAppRealtime() {
  if (!isSupabase || !api.state().user || appRealtimeChannel) return;
  appRealtimeChannel = authApi.subscribeToAppData(() => scheduleLiveViewRefresh());
}

setInterval(() => scheduleLiveViewRefresh(0), 20000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) scheduleLiveViewRefresh(0);
});
window.addEventListener('online', () => scheduleLiveViewRefresh(0));
const resolveTaskConfig = (id) => {
  const projectTask = getProjectTask(id);
  if (projectTask) return {
    ...projectTask,
    fields: projectTask.fields || [{ id: "response", label: "Jawaban dan langkah yang kamu rekomendasikan", type: "textarea", minlength: 20 }],
  };
  return taskById(id);
};

const route = () => {
  const raw = location.hash.replace(/^#\/?/, "").split("?")[0];
  if (!raw) return "home";

  // Decode path segments independently so an encoded character in an ID cannot
  // break the router, and normalize links with a trailing slash consistently.
  return raw.split("/").filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  }).join("/");
};

const go = (target) => {
  location.hash = "#/" + target;
  if (route() === target) render(true);
};

// Assigning the same hash does not emit a `hashchange` event. Keep navigation
// deterministic after authentication and for links that point to the current
// route.
const navigate = (target) => {
  const next = `#/${target}`;
  if (location.hash === next) render(true);
  else location.hash = next;
};

const withTimeout = (promise, timeoutMs, message) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error(message)), timeoutMs)),
]);

const pendingKey = "simagang:v3:pending";
const setPending = (target) => sessionStorage.setItem(pendingKey, target);
const takePending = () => {
  const x = sessionStorage.getItem(pendingKey);
  sessionStorage.removeItem(pendingKey);
  return x || "dashboard";
};
const authErrorMessage = (error) => {
  const message = String(error?.message || "").toLowerCase();
  const code = String(error?.code || "").toLowerCase();
  if (code === "invalid_credentials" || /invalid login credentials|invalid_credentials|wrong password/.test(message)) {
    return "Email atau kata sandi tidak sesuai.";
  }
  if (/email not confirmed|email_not_confirmed/.test(`${code} ${message}`)) {
    return "Email belum diverifikasi. Periksa kotak masuk lalu konfirmasi emailmu.";
  }
  if (/user already registered|email already registered|user_already_exists/.test(`${code} ${message}`)) {
    return "Email ini sudah terdaftar. Silakan masuk.";
  }
  if (/password should be at least|weak_password|password is too weak/.test(`${code} ${message}`)) {
    return "Kata sandi belum memenuhi persyaratan. Gunakan kata sandi yang lebih kuat.";
  }
  if (/fetch failed|failed to fetch|networkerror|network request failed/.test(message)) {
    return "Tidak dapat terhubung ke layanan autentikasi. Periksa koneksi internetmu.";
  }
  return error?.message || "Autentikasi gagal. Periksa kembali data akunmu.";
};
const syncAdminTasks = (form) => {
  let tasks = [];
  try { tasks = JSON.parse(form.elements.tasks.value || "[]"); } catch { tasks = []; }
  const current = collectTaskEditor(form);
  current.forEach((task) => { if (task.sequence - 1 < tasks.length) tasks[task.sequence - 1] = task; });
  form.elements.tasks.value = JSON.stringify(tasks);
  return tasks;
};
const showAdminStage = (form, stage) => {
  form.querySelectorAll("[data-builder-stage]").forEach((panel) => { panel.hidden = panel.dataset.builderStage !== stage; });
  document.querySelectorAll("[data-progress-step]").forEach((step) => step.classList.toggle("is-active", step.dataset.progressStep === stage));
  form.dataset.stage = stage;
};
const renderAdminTask = (form, index, taskData = null) => {
  const tasks = taskData || syncAdminTasks(form);
  const current = Math.max(0, Math.min(index, tasks.length - 1));
  form.dataset.currentTask = String(current);
  document.getElementById("admin-task-editor").innerHTML = taskEditorHtml([tasks[current]], current);
  if (form.elements.projectType?.value === 'group') {
    const card = document.querySelector('#admin-task-editor [data-task-card]');
    const roleOptions = String(form.elements.roles_config?.value || '').split('\n').map(line => line.trim()).filter(Boolean).map(line => {
      const [id, name] = line.split('|').map(part => part.trim());
      return `<option value="${esc(id)}" ${tasks[current]?.definition?.roleId === id ? 'selected' : ''}>${esc(name || id)}</option>`;
    }).join('');
    const sharedSelected = tasks[current]?.definition?.shared === true || tasks[current]?.definition?.roleId === 'shared' || tasks[current]?.definition?.roleId === 'common';
    const references = (tasks[current]?.definition?.sharedDependencies || []).map(item => `${item.roleId} | ${item.fallback}`).join('\n');
    card?.insertAdjacentHTML('afterbegin', `<label class="work-field"><span>Peran penanggung jawab tugas *</span><select data-task-field="roleId" required><option value="">Pilih peran</option><option value="__shared__" ${sharedSelected ? 'selected' : ''}>Tugas bersama untuk semua peran</option>${roleOptions}</select></label><label class="work-field"><span>Referensi untuk peran lain (opsional: id peran | contoh artefak)</span><textarea data-task-field="sharedDependencies" rows="2" placeholder="designer | Contoh alur pemesanan yang disiapkan admin">${esc(references)}</textarea></label>`);
  }
  const deliverableInput = document.querySelector('#admin-task-editor [data-task-field="deliverable"]');
  if (deliverableInput?.type === "hidden") {
    const deliverable = deliverableInput.value || "Hasil pekerjaan";
    deliverableInput.outerHTML = `<label class="work-field"><span>Hasil yang harus dikumpulkan *</span><input data-task-field="deliverable" required maxlength="180" value="${esc(deliverable)}" placeholder="Contoh: Laporan analisis kebutuhan"/></label>`;
  }
  form.querySelectorAll('[data-question-field="maxFileSizeMB"]').forEach((input) => { input.max = "50"; });
  const questionCards = [...form.querySelectorAll("[data-question-card]")];
  questionCards.forEach((question) => {
    const type = question.querySelector('[data-question-field="type"]')?.value;
    const rubric = question.querySelector("[data-question-rubric]");
    const correct = question.querySelector("[data-question-correct]");
    const manualReview = question.querySelector('[data-question-field="manualReview"]');
    const showRubric = ["essay", "code", "file"].includes(type) || Boolean(manualReview?.checked);
    if (rubric) {
      rubric.hidden = !showRubric;
      const rubricInput = rubric.querySelector("textarea");
      if (rubricInput) rubricInput.required = showRubric;
    }
    if (correct) correct.hidden = type !== "short_answer";
  });
  if (questionCards.length) {
    const totalHundredths = 10000;
    const base = Math.floor(totalHundredths / questionCards.length);
    const remainder = totalHundredths % questionCards.length;
    questionCards.forEach((question, i) => {
      const weight = question.querySelector('[data-question-field="weight"]');
      const value = (base + (i < remainder ? 1 : 0)) / 100;
      if (weight) weight.value = Number.isInteger(value) ? String(value) : value.toFixed(2);
    });
    syncAdminTasks(form);
  }
  const progress = document.getElementById("admin-task-progress");
  if (progress) progress.innerHTML = tasks.map((task, i) => `<button type="button" class="admin-task-progress-item ${i === current ? "is-active" : i < current ? "is-done" : ""}" data-act="admin-jump-task" data-task-index="${i}"><span>${String(i + 1).padStart(2, "0")}</span><b>${task.title || `Task ${i + 1}`}</b></button>`).join("");
  const previous = form.querySelector('[data-act="admin-prev-task"]');
  const next = form.querySelector('[data-act="admin-next-task"]');
  const finish = form.querySelector('[data-act="admin-finish-tasks"]');
  previous.disabled = current === 0;
  next.hidden = current === tasks.length - 1;
  finish.hidden = current !== tasks.length - 1;
  next.textContent = `Lanjut ke Task ${current + 2}`;
};
const slugAdminValue = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "simulasi-baru";
const ensureAdminMetadataFields = () => {
  const fields = document.querySelector('#admin-simulation-form [data-builder-stage="info"] .admin-fields');
  if (!fields || fields.dataset.completeMetadata === "true") return;
  fields.dataset.completeMetadata = "true";
  fields.insertAdjacentHTML("beforeend", `
    <label class="work-field"><span>Level *</span><select name="level" required><option value="Pemula">Pemula</option><option value="Menengah">Menengah</option><option value="Lanjutan">Lanjutan</option></select></label>
    <label class="work-field"><span>Estimasi durasi total *</span><input name="duration" required maxlength="80" placeholder="Contoh: 90–120 menit" /></label>
    <label class="work-field"><span>Kalimat singkat untuk kartu eksplorasi *</span><textarea name="teaser" rows="2" maxlength="220" required placeholder="Ringkas manfaat dan pekerjaan yang akan dilakukan peserta."></textarea></label>
    <label class="work-field"><span>Ikon kartu eksplorasi *</span><select name="icon" required>${["workflow", "chart", "pen", "megaphone", "file", "code", "target", "briefcase"].map((icon) => `<option value="${icon}">${icon}</option>`).join("")}</select></label>
    <label class="work-field"><span>Tentang simulasi *</span><textarea name="about" rows="3" required placeholder="Jelaskan tujuan, fokus, dan pengalaman belajar."></textarea></label>
    <label class="work-field"><span>Nama studi kasus *</span><input name="caseName" required maxlength="160" placeholder="Contoh: Platform Pemesanan Konsultasi" /></label>
    <label class="work-field"><span>Masalah / konteks kasus *</span><textarea name="caseProblem" rows="3" required placeholder="Jelaskan masalah yang harus diselesaikan peserta."></textarea></label>
    <label class="work-field"><span>Deliverable utama simulasi *</span><input name="deliverable" required maxlength="180" placeholder="Contoh: User journey dan rencana usability test" /></label>
    <label class="work-field"><span>Tools (satu per baris)</span><textarea name="tools" rows="2" placeholder="Contoh: Figma (opsional)"></textarea></label>
    <label class="work-field"><span>Referensi proyek bersama (satu per baris)</span><textarea name="sharedArtifacts" rows="2" placeholder="Contoh: Brief pemesanan ruang dari admin"></textarea></label>
    <label class="work-field"><span>Status publikasi *</span><select name="status" required><option value="draft">Draft (tidak tampil ke peserta)</option><option value="soon">Segera hadir</option><option value="ready">Tersedia di eksplorasi</option></select></label>
    <label class="work-field"><span>Jenis proyek</span><select name="projectType"><option value="individual">Individu</option><option value="group">Kelompok</option></select></label>
    <div class="admin-group-config" data-admin-group-config hidden><label class="work-field"><span>Peran (satu per baris: id | nama | kapasitas | deskripsi | kompetensi dipisah koma)</span><textarea name="roles_config" rows="5" placeholder="analyst | Analis Sistem | 1 | Merumuskan kebutuhan | Analisis kebutuhan"></textarea></label><label class="work-field"><span>Jumlah maksimal anggota</span><input name="maxMembers" type="number" min="1" max="50" value="3" /></label><p class="admin-help">Setiap peran wajib memiliki tugas. Tambahkan referensi dalam briefing bila tugas memerlukan hasil dari peran yang belum terisi.</p></div>
    <label class="work-field admin-manual-review-toggle"><input type="checkbox" name="mentoringEnabled"/> Sediakan pendampingan mentor</label>
    <label class="work-field"><span>Asal mentor</span><select name="mentorSource"><option value="simagang">SiMagang</option><option value="company">Perusahaan</option></select></label>
    <label class="work-field"><span>Inisial perusahaan *</span><input name="company_initials" required maxlength="4" placeholder="Contoh: ND" /></label>
    <label class="work-field"><span>Warna perusahaan *</span><input name="company_color" type="color" value="#e7efff" required /></label>
    <label class="work-field"><span>Deskripsi perusahaan *</span><textarea name="company_desc" rows="2" required placeholder="Ringkasan perusahaan yang tampil di halaman detail."></textarea></label>
    <label class="work-field"><span>Sumber konten studi kasus *</span><select name="content_source" required><option value="simagang_original">Dibuat oleh SiMagang</option><option value="company_provided">Disediakan perusahaan</option><option value="licensed">Berizin/lisensi</option></select></label>
    <label class="work-field"><span>Status verifikasi perusahaan *</span><select name="verification_status" required><option value="demo">Demo/fiktif</option><option value="unverified">Belum diverifikasi</option><option value="verified">Terverifikasi</option></select></label>
    <label class="work-field"><span>Nilai minimum certificate of completion</span><input name="certificateScoreThreshold" type="number" min="0" max="100" step="1" value="70" required /><small>Hanya berlaku untuk tugas wajib peserta yang sudah final dinilai.</small></label>
  `);
  document.querySelector('#admin-simulation-form [data-builder-stage="price"] .admin-form-actions')?.insertAdjacentHTML('beforebegin', '<button class="btn btn-light" type="button" data-act="admin-preview">Pratinjau pengalaman peserta</button><div id="admin-preview" class="content-panel" hidden></div>');
};
const ensureAdminCompany = async (form) => {
  const name = String(form.elements.company_name.value || "").trim();
  let company = (adminCatalog?.companies || []).find((item) => item.name.toLowerCase() === name.toLowerCase());
  const definition = {
    initials: String(form.elements.company_initials.value || name.split(/\s+/).map((word) => word[0]).join("").slice(0, 4)).trim().toUpperCase(),
    color: form.elements.company_color.value || "#e7efff",
    desc: String(form.elements.company_desc.value || "").trim(),
  };
  if (!company || JSON.stringify(company.definition) !== JSON.stringify(definition)) {
    const baseId = slugAdminValue(name);
    let id = baseId, suffix = 2;
    if (company) id = company.id;
    else while ((adminCatalog?.companies || []).some((item) => item.id === id)) id = `${baseId}-${suffix++}`;
    company = { id, name, definition };
    await authApi.saveAdminCompany(company);
    adminCatalog = await authApi.getAdminCatalog();
  }
  form.elements.company_id.value = company.id;
};

function frame(content, active = "home", options = {}) {
  const s = { ...api.state(), isAdmin: adminAccess, isMentor: mentorAccess, pendingMentorCount };
  const navigation = Navbar(active, s).replaceAll('>Mentor</a>', `>Mentor${pendingMentorCount ? ` <span class="pill pill-blue" aria-label="${pendingMentorCount} peserta menunggu mentor">${pendingMentorCount}</span>` : ''}</a>`);
  return `<a class="skip-link" href="#page-content">Lewati ke konten utama</a>${navigation}<main id="page-content" class="${options.full ? "main-full" : "main-content"}">${content}</main>${Footer(s)}<div id="toast" role="status" aria-live="polite"></div>`;
}

function render(scroll = false) {
  const value = route();
  const [name, id, subId] = value.split("/");
  if (isSupabase && api.state().user) startAppRealtime();
  else stopAppRealtime();
  if (isSupabase && ['mentoring', 'mentor', 'chat', 'admin-chat'].includes(name)) {
    startMentoringRealtime();
    if (!mentoringPoll) mentoringPoll = setInterval(async () => {
      if (document.hidden || !['mentoring', 'mentor', 'chat', 'admin-chat'].includes(route().split('/')[0])) return;
      try { mentoringData = await authApi.getMentoringData(); render(false); }
      catch (error) { mentoringError = error.message; render(false); }
    }, 15000);
  } else {
    stopMentoringRealtime();
    if (mentoringPoll) { clearInterval(mentoringPoll); mentoringPoll = null; }
  }
  if (["free", "free-result"].includes(name)) {
    const trialSimulationId = name === "free" && id === "start" ? subId || "system-analyst" : id || "system-analyst";
    toast("Akses gratis sudah dihentikan. Baca pengenalan pada detail simulasi, lalu aktifkan akses untuk mengikutinya.");
    go(`detail/${trialSimulationId}`);
    return;
  }
  if (isSupabase && ["detail", "explore", "dashboard", "progress"].includes(name) && api.state().user && !entitlementRefresh) {
    entitlementRefresh = api.refreshEntitlements()
      .then((changed) => { if (changed && route() === value) render(); })
      .catch((error) => window.dispatchEvent(new CustomEvent("supabase-sync-error", { detail: error })))
      .finally(() => { entitlementRefresh = null; });
  }
  const s = api.state();
  const signedDashboard = name === "dashboard" && !!s.user;
  const protectedRoutes = ["dashboard", "checkout", "welcome", "workspace", "report", "portfolio", "certificate", "profile", "restart", "schedule", "admin", "admin-mentors", "admin-workshops", "admin-chat", "mentor-schedule", "group", "mentoring", "mentor", "mentor-reviews", "chat"];

  if (name === "free" && id === "start") {
    const simulationId = subId || "system-analyst";
    toast("Akses gratis sudah dihentikan. Aktifkan simulasi untuk melanjutkan.");
    go(`detail/${simulationId}`);
    return;
  }

  // Keep old bookmarks working while the product uses one unified project flow.
  if (name === "classes") { go("explore"); return; }
  if (name === "class") { go(id ? `detail/${encodeURIComponent(id)}` : "explore"); return; }

  if (protectedRoutes.includes(name) && !s.user) {
    setPending(value);
    go("auth");
    return;
  }
  if (["admin", "admin-mentors", "admin-workshops", "admin-chat"].includes(name) && s.user && !adminAccess) {
    go("dashboard");
    toast(isSupabase ? "Akun ini belum memiliki akses admin." : "Ruang admin hanya tersedia melalui autentikasi Supabase.");
    return;
  }
  if (name === 'mentor' && s.user && !mentorAccess) { go('dashboard'); toast('Akun ini belum memiliki penugasan mentor.'); return; }
  if (name === 'mentor-schedule' && s.user && !mentorAccess && !adminAccess) { go('dashboard'); toast('Jadwal mentor hanya tersedia untuk mentor.'); return; }
  if (name === 'mentor-reviews' && s.user && !mentorAccess) { go('dashboard'); toast('Ruang penilaian hanya tersedia untuk mentor.'); return; }
  if (name === "checkout" && s.user && api.hasAccess(id || "system-analyst")) {
    const simulation = getSimulation(id || "system-analyst");
    if (projectType(simulation) === "group") { go(`group/${simulation.id}`); return; }
    go(`detail/${encodeURIComponent(simulation?.id || "system-analyst")}`);
    return;
  }
  if (name === "welcome") {
    if (!s.user) {
      setPending(value);
      go("auth");
      return;
    }
    if (api.hasAccess("system-analyst")) {
      const attempt = api.getActive() || api.startAttempt();
      const nextTask = tasks.find((task) => !attempt.tasks?.[task.id]?.final);
      go(nextTask ? `workspace/${nextTask.id}` : `report/${attempt.id}`);
    } else {
      go("detail/system-analyst");
    }
    return;
  }
  if (name === "restart") {
    if (projectType(getSimulation(id)) === "group") { go(`group/${id}`); return; }
    if (!window.confirm("Mengulangi simulasi akan menghapus progress dan submission simulasi ini. Apakah kamu yakin?")) {
      go(`detail/${id}`);
      return;
    }
    try {
      const attempt = api.restartAttempt(id);
      const simulation = getSimulation(id);
      const firstTask = getSimulationTasks(simulation)[0] || null;
      if (!firstTask) throw new Error("Tugas pertama simulasi tidak ditemukan.");
      go(`workspace/${firstTask.id}`);
    } catch (error) {
      toast(error.message || "Simulasi tidak dapat dimulai ulang.");
      go(`detail/${id}`);
    }
    return;
  }

  if (name === 'mentoring' && id && mentoringData) {
    const assignment = mentoringData.assignments?.find(item => item.simulation_id === id && (!item.participant_user_id || item.participant_user_id === mentoringData.currentUserId));
    if (assignment) { go(`chat/${encodeURIComponent(assignment.id)}`); return; }
  }

  let view;
  switch (name) {
    case "home":
      view = HomePage();
      break;
    case "dashboard":
      view = signedDashboard ? DashboardPage() : HomePage();
      break;
    case "explore":
      view = ExplorePage(catalogFilters);
      break;
    case "detail":
      view = DetailPage(id, mentoringData);
      if (!mentoringData && !mentoringLoading && !mentoringError && isSupabase) {
        mentoringLoading = true;
        authApi.getMentoringData().then(data => { mentoringData = data; if (route().split('/')[0] === 'detail') render(); })
          .catch(error => { mentoringError = error.message; }).finally(() => { mentoringLoading = false; });
      }
      break;
    case "group":
      view = GroupPage(id, { artifacts: groupArtifacts, mentoringData });
      if (!mentoringData && !mentoringLoading && !mentoringError && isSupabase) {
        mentoringLoading = true;
        authApi.getMentoringData().then(data => { mentoringData = data; if (route().split('/')[0] === 'group') render(); })
          .catch(error => { mentoringError = error.message; }).finally(() => { mentoringLoading = false; });
      }
      if (!groupArtifacts && !groupArtifactsLoading && isSupabase) {
        groupArtifactsLoading = true;
        authApi.getSharedArtifacts(id).then(data => { groupArtifacts = data; if (route().split('/')[0] === 'group') render(); })
          .catch(error => console.warn('Shared artifacts could not be loaded:', error.message))
          .finally(() => { groupArtifactsLoading = false; });
      }
      break;
    case 'mentoring':
    case 'mentor':
      view = mentoringError ? `<section class="container page-pad empty-state"><h1>Pendampingan belum dapat dibuka</h1><p>${esc(mentoringError)}</p></section>` : isSupabase ? MentoringPage(mentoringData, name === 'mentoring' ? id : null, name === 'mentor') : '<section class="container page-pad empty-state"><h1>Pendampingan belum tersedia</h1><p>Halaman mentor memerlukan koneksi Supabase dan penugasan oleh admin.</p></section>';
      if (!mentoringData && !mentoringLoading && !mentoringError && isSupabase) {
        mentoringLoading = true;
        authApi.getMentoringData().then(data => { mentoringData = data; if (['mentoring','mentor'].includes(route().split('/')[0])) render(); })
          .catch(error => { mentoringError = error.message; render(); }).finally(() => { mentoringLoading = false; });
      }
      break;
    case 'chat':
      view = mentoringError ? `<section class="container page-pad empty-state"><h1>Chat belum dapat dibuka</h1><p>${esc(mentoringError)}</p></section>` : isSupabase ? ChatPage(mentoringData, id || null, mentorAccess, adminAccess) : '<section class="container page-pad empty-state"><h1>Chat belum tersedia</h1><p>Chat mentor memerlukan koneksi Supabase.</p></section>';
      if (!mentoringData && !mentoringLoading && !mentoringError && isSupabase) {
        mentoringLoading = true;
        authApi.getMentoringData(adminAccess).then(data => { mentoringData = data; if (route().split('/')[0] === 'chat') render(); })
          .catch(error => { mentoringError = error.message; render(); }).finally(() => { mentoringLoading = false; });
      }
      break;
    case 'admin-chat':
      view = mentoringError ? `<section class="container page-pad empty-state"><h1>Ruang chat admin belum dapat dibuka</h1><p>${esc(mentoringError)}</p></section>` : isSupabase ? AdminChatPage(mentoringData) : '<section class="container page-pad empty-state"><h1>Ruang chat admin belum tersedia</h1><p>Ruang ini memerlukan koneksi Supabase.</p></section>';
      if (!mentoringData && !mentoringLoading && !mentoringError && isSupabase) {
        mentoringLoading = true;
        authApi.getMentoringData(true).then(data => { mentoringData = data; if (route().split('/')[0] === 'admin-chat') render(); })
          .catch(error => { mentoringError = error.message; render(); }).finally(() => { mentoringLoading = false; });
      }
      break;
    case "checkout":
      view = CheckoutPage(id);
      break;
    case "progress":
      view = ProgressPage(mentoringData);
      if (!mentoringData && !mentoringLoading && !mentoringError && isSupabase) {
        mentoringLoading = true;
        authApi.getMentoringData().then(data => { mentoringData = data; if (route().split('/')[0] === 'progress') render(); })
          .catch(error => { mentoringError = error.message; }).finally(() => { mentoringLoading = false; });
      }
      break;
    case "schedule":
      view = workshopScheduleError ? `<section class="container page-pad empty-state"><h1>Jadwal belum dapat dibuka</h1><p>${esc(workshopScheduleError)}</p></section>` : SchedulePage(workshopSchedule);
      if (!workshopSchedule && !workshopScheduleLoading && !workshopScheduleError) {
        workshopScheduleLoading = true;
        api.getMyWorkshopSchedule().then((data) => { workshopSchedule = data; if (route().split("/")[0] === "schedule") render(); })
          .catch((error) => { workshopScheduleError = error.message; if (route().split("/")[0] === "schedule") render(); })
          .finally(() => { workshopScheduleLoading = false; });
      }
      break;
    case "mentor-schedule":
      view = mentorWorkshopRosterError ? `<section class="container page-pad empty-state"><h1>Roster belum dapat dibuka</h1><p>${esc(mentorWorkshopRosterError)}</p></section>` : MentorSchedulePage(mentorWorkshopRoster);
      if (!mentorWorkshopRoster && !mentorWorkshopRosterLoading && !mentorWorkshopRosterError) {
        mentorWorkshopRosterLoading = true;
        authApi.getWorkshopRoster().then((data) => { mentorWorkshopRoster = data; if (route().split("/")[0] === "mentor-schedule") render(); })
          .catch((error) => { mentorWorkshopRosterError = error.message; if (route().split("/")[0] === "mentor-schedule") render(); })
          .finally(() => { mentorWorkshopRosterLoading = false; });
      }
      break;
    case "free":
      view = FreePage(id || "system-analyst");
      break;
    case "free-result":
      view = FreeResultPage(id || "system-analyst");
      break;
    case "workspace":
      view = WorkspacePage(id);
      break;
    case "profile":
      view = ProfilePage();
      break;
    case "auth":
      view = AuthPage("login", isSupabase);
      break;
    case "register":
      view = AuthPage("register", isSupabase);
      break;
    case "report":
      view = ReportPage(id);
      break;
    case "portfolio":
      view = PortfolioPage(id);
      break;
    case "certificate":
      view = CertificatePage(id);
      break;
    case "admin":
      view = AdminPage(adminCatalog ? { ...adminCatalog, demo: !isSupabase } : null);
      if (!adminCatalog && !adminCatalogLoading) {
        adminCatalogLoading = true;
        authApi.getAdminCatalog().then((data) => {
          adminCatalog = data;
          if (route().split("/")[0] === "admin") render();
        }).catch((error) => {
          console.error("Admin catalog load failed:", error);
          toast(error.message || "Katalog admin gagal dimuat.");
        }).finally(() => { adminCatalogLoading = false; });
      }
      break;
    case "admin-workshops":
      view = adminWorkshopError ? `<section class="container page-pad empty-state"><h1>Operasional workshop belum dapat dibuka</h1><p>${esc(adminWorkshopError)}</p></section>` : AdminWorkshopsPage(adminWorkshopRows ? { rows: adminWorkshopRows, batches: adminWorkshopBatches || [], reports: adminBatchReports || [], mentors: adminWorkshopMentors || [] } : null);
      if (!adminWorkshopRows && !adminWorkshopLoading && !adminWorkshopError) {
        adminWorkshopLoading = true;
        Promise.all([authApi.getWorkshopRegistrations(), authApi.getWorkshopBatches(), authApi.getBatchReports(), authApi.getMentorsAndAssignments()]).then(([rows, batches, reports, mentorData]) => { adminWorkshopRows = rows; adminWorkshopBatches = batches; adminBatchReports = reports; adminWorkshopMentors = mentorData?.mentors || []; if (route().split("/")[0] === "admin-workshops") render(); })
          .catch((error) => { adminWorkshopError = error.message; if (route().split("/")[0] === "admin-workshops") render(); })
          .finally(() => { adminWorkshopLoading = false; });
      }
      break;
    case "mentor-reviews":
      view = mentorReviewsError ? `<section class="container page-pad empty-state"><h1>Penilaian belum dapat dibuka</h1><p>${esc(mentorReviewsError)}</p></section>` : MentorReviewsPage(mentorReviews);
      if (!mentorReviews && !mentorReviewsLoading && !mentorReviewsError) {
        mentorReviewsLoading = true;
        authApi.getMentorSubmissionReviews().then((data) => {
          mentorReviews = data;
          if (route().split("/")[0] === "mentor-reviews") render();
        }).catch((error) => {
          mentorReviewsError = error.message;
          if (route().split("/")[0] === "mentor-reviews") render();
        }).finally(() => { mentorReviewsLoading = false; });
      }
      break;
    case 'admin-mentors':
      view = adminMentorsError ? `<section class="container page-pad empty-state"><h1>Data mentor belum dapat dibuka</h1><p>${esc(adminMentorsError)}</p></section>` : AdminMentorsPage(adminMentors, adminCatalog);
      if (!adminMentors && !adminMentorsLoading && !adminMentorsError) {
        adminMentorsLoading = true;
        Promise.all([authApi.getMentorsAndAssignments(), adminCatalog ? Promise.resolve(adminCatalog) : authApi.getAdminCatalog()])
          .then(([mentors, catalog]) => { adminMentors = mentors; adminCatalog = catalog; pendingMentorCount = (mentors.enrollments || []).filter(item => !item.mentor_user_id).length; if (route() === 'admin-mentors') render(); })
          .catch(error => { adminMentorsError = error.message; render(); }).finally(() => { adminMentorsLoading = false; });
      }
      break;
    case "about":
    case "help":
    case "privacy":
      view = InformationPage(name);
      break;
    default:
      view = `<section class="container page-pad empty-state"><h1>Halaman tidak ditemukan</h1></section>`;
  }

  app.innerHTML = frame(view, ["explore", "detail"].includes(name) ? "explore" : name, {
    full: !signedDashboard && ["home", "dashboard", "auth", "register", "free", "workspace"].includes(name),
  });
  if (name === "mentor-reviews") document.querySelector("[data-act='mentor-select-simulation']")?.click();

  if (name === "admin") ensureAdminMetadataFields();

  if (name === "explore") renderCatalogList(catalogFilters);

  if (scroll) window.scrollTo({ top: 0, behavior: "instant" });
}

let currentHashRoute = route();
window.addEventListener("hashchange", () => {
  const nextRoute = route();
  const [currentPage] = currentHashRoute.split("/");
  if (currentPage === "workspace" && nextRoute !== currentHashRoute) {
    const clock = document.getElementById("task-countdown");
    if (clock && !submittedTask(api.getActive(getProjectTask(clock.dataset.task)?.simulationId || 'system-analyst')?.tasks?.[clock.dataset.task])) {
      const shouldLeave = window.confirm("Yakin ingin keluar dari tugas ini? Timer akan dijeda dan dilanjutkan lagi saat kamu membuka tugas ini kembali.");
      if (!shouldLeave) {
        location.hash = `#/${currentHashRoute}`;
        return;
      }
      api.pauseTaskTimer(clock.dataset.attempt, clock.dataset.task);
    }
  }
  if (!nextRoute.startsWith('group/')) {
    groupArtifacts = null;
    groupArtifactsLoading = false;
  }
  currentHashRoute = nextRoute;
  render(true);
});

// Realtime Input & Draf
document.addEventListener("input", (e) => {
  if (e.target.matches('#admin-simulation-form [name="title"]')) {
    const form = e.target.form;
    if (form.dataset.isNew === "true") {
      const baseId = slugAdminValue(e.target.value);
      let id = baseId, suffix = 2;
      while ((adminCatalog?.simulations || []).some((item) => item.id === id)) id = `${baseId}-${suffix++}`;
      form.elements.id.value = id;
    }
  }
  if (e.target.closest("#admin-task-editor")) {
    const card = e.target.closest("[data-task-card]");
    if (card && (e.target.matches("[data-duration-range]") || e.target.matches("[data-duration-manual]"))) {
      const range = card.querySelector("[data-duration-range]");
      const manual = card.querySelector("[data-duration-manual]");
      if (e.target.matches("[data-duration-range]")) manual.value = range.value;
      else if (manual.value) range.value = String(Math.max(Number(range.min), Math.min(Number(range.max), Number(manual.value))));
      const display = card.querySelector("[data-duration-display]");
      if (display) display.textContent = `${manual.value || 0} menit`;
    }
    const form = document.getElementById("admin-simulation-form");
    if (form) syncAdminTasks(form);
  }
  if (e.target.id === "catalog-search") {
    catalogFilters.search = e.target.value;
    renderCatalogList(catalogFilters);
  }
  if (e.target.matches("[data-answer]") && e.target.closest("#task-work-form")) {
    const taskId = e.target.closest("form").dataset.task;
    const config = resolveTaskConfig(taskId);
    const form = e.target.closest("form");
    const answers = readForm(form, config);
    try {
      api.saveDraft(taskId, answers);
      const liveElem = document.getElementById("live-artifact");
      if (liveElem) liveElem.innerHTML = getProjectTask(taskId) ? genericArtifact(config, answers) : artifact(config, answers);
      const status = document.getElementById("autosave");
      if (status) status.innerHTML = `Draf disimpan`;
    } catch (err) {
      toast(err.message);
    }
  }
  if (e.target.matches("[data-answer]") && e.target.closest("#free-task-form")) {
    try {
      const form = e.target.closest("form");
      const simulationId = form.dataset.simulation || "system-analyst";
      api.saveFreeDraft(simulationId, readForm(form, getFreeTrial(simulationId).task));
    } catch (error) {
      toast(error.message);
    }
  }
});

document.addEventListener("change", (e) => {
  if (e.target.matches('[data-admin-chat-simulation]')) {
    const value = e.target.value;
    document.querySelectorAll('[data-chat-room-simulation]').forEach(card => { card.hidden = Boolean(value && card.dataset.chatRoomSimulation !== value); });
    return;
  }
  if (e.target.matches('[data-question-field="type"]')) {
    const form = document.getElementById("admin-simulation-form");
    if (form) {
      const card = e.target.closest("[data-question-card]");
      const tasks = syncAdminTasks(form);
      const taskIndex = Number(card.dataset.taskIndex);
      const questionIndex = Number(card.dataset.questionIndex);
      const question = tasks[taskIndex].definition.questions[questionIndex];
      question.type = e.target.value;
      if (["essay", "code", "file"].includes(question.type)) question.manualReview = true;
      if (["multiple_choice", "multiple_select"].includes(question.type) && !question.options) {
        const template = question.type === "multiple_select" ? "multiple_select" : "multiple_choice";
        Object.assign(question, { options: "Pilihan A\nPilihan B\nPilihan C", correct: template === "multiple_select" ? "Pilihan A, Pilihan B" : "Pilihan A" });
      }
      form.elements.tasks.value = JSON.stringify(tasks);
      renderAdminTask(form, taskIndex, tasks);
    }
  }
  if (e.target.matches('[data-question-field="manualReview"]')) {
    const form = document.getElementById("admin-simulation-form");
    if (form) {
      const card = e.target.closest("[data-question-card]");
      const taskIndex = Number(card.dataset.taskIndex);
      const tasks = syncAdminTasks(form);
      form.elements.tasks.value = JSON.stringify(tasks);
      renderAdminTask(form, taskIndex, tasks);
    }
  }
  if (e.target.matches('[data-act="admin-task-count"]')) {
    const form = document.getElementById("admin-simulation-form");
    if (form) {
      const tasks = syncAdminTasks(form);
      const count = Number(e.target.value);
      while (tasks.length < count) tasks.push({ id: `task-${tasks.length + 1}`, sequence: tasks.length + 1, title: `Task ${tasks.length + 1}`, definition: { duration: "30 menit", question: "", deliverable: "Hasil pekerjaan", questions: [] } });
      tasks.length = count;
      tasks.forEach((task, index) => { task.id = `task-${index + 1}`; task.sequence = index + 1; });
      form.elements.tasks.value = JSON.stringify(tasks);
      document.querySelectorAll('[data-act="admin-task-count-choice"]').forEach((button) => button.classList.toggle("is-selected", Number(button.dataset.count) === count));
      renderAdminTask(form, Math.min(Number(form.dataset.currentTask || 0), count - 1), tasks);
    }
  }
  if (e.target.id === "catalog-category") {
    catalogFilters.category = e.target.value;
    renderCatalogList(catalogFilters);
  }
  if (e.target.name === 'projectType' && e.target.closest('#admin-simulation-form')) {
    const form = e.target.form;
    form.querySelector('[data-admin-group-config]').hidden = e.target.value !== 'group';
    renderAdminTask(form, Number(form.dataset.currentTask || 0));
  }
  if (e.target.matches('#admin-task-editor [data-task-field="roleId"]')) syncAdminTasks(e.target.form);
  if (e.target.id === "catalog-company") { catalogFilters.company = e.target.value; renderCatalogList(catalogFilters); }
  if (e.target.id === "catalog-project-type") { catalogFilters.projectType = e.target.value; renderCatalogList(catalogFilters); }
  if (e.target.matches('input[type="checkbox"][data-max-selections]') && e.target.checked) {
    const maximum = Number(e.target.dataset.maxSelections);
    const group = e.target.closest("fieldset");
    if (maximum && group.querySelectorAll('input[type="checkbox"]:checked').length > maximum) {
      e.target.checked = false;
      toast(`Pilih maksimal ${maximum} jawaban.`);
    }
  }
});

// Submit Form Handler
document.addEventListener("submit", async (e) => {
  if (['admin-mentor-form','admin-mentor-assignment-form','admin-frontend-assignment-form','mentoring-request-form'].includes(e.target.id) || e.target.matches('.mentoring-reply-form')) {
    e.preventDefault();
    const form = e.target, values = new FormData(form);
    try {
      if (form.id === 'admin-mentor-form') {
        await authApi.provisionMentor(Object.fromEntries(values));
        adminMentors = await authApi.getMentorsAndAssignments();
      } else if (form.id === 'admin-mentor-assignment-form') {
        await authApi.assignMentor(values.get('mentorId'), values.get('simulationId'), values.get('groupId') || null);
        adminMentors = await authApi.getMentorsAndAssignments();
      } else if (form.id === 'admin-frontend-assignment-form') {
        await authApi.assignMentorToParticipant(values.get('participantUserId'), values.get('simulationId'), values.get('mentorId'));
        adminMentors = await authApi.getMentorsAndAssignments();
      } else if (form.id === 'mentoring-request-form') {
        const requestId = await authApi.openMentoringRequest(values.get('assignmentId'), values.get('title'), values.get('body'));
        mentoringData = await authApi.getMentoringData();
        if (requestId && route().split('/')[0] === 'chat') navigate(`chat/${encodeURIComponent(requestId)}`);
      } else {
        await authApi.replyMentoringRequest(form.dataset.request, values.get('body'), values.get('close') === 'on');
        mentoringData = await authApi.getMentoringData();
      }
      if (form.id === 'admin-frontend-assignment-form') pendingMentorCount = (adminMentors.enrollments || []).filter(item => !item.mentor_user_id).length;
      render(false); toast('Perubahan pendampingan tersimpan.');
    } catch (error) { toast(error.message); }
    return;
  }
  if (["group-create-form", "group-join-form"].includes(e.target.id)) {
    e.preventDefault();
    const form = e.target, values = new FormData(form);
    try {
      if (form.id === "group-create-form") await api.createGroup(form.dataset.simulation, values.get("name"), values.get("roleId"));
      else await api.joinGroup(form.dataset.simulation, values.get("inviteCode"), values.get("roleId"));
      await api.flushState(); render(false); toast("Kelompok berhasil diperbarui.");
    } catch (error) { toast(error.message); }
    return;
  }
  if (e.target.id === "checkout-form") {
    e.preventDefault();
    try {
      const form = e.target;
      const values = new FormData(form);
      if (!api.state().user) {
        setPending(`checkout/${form.dataset.simulation}`);
        navigate("auth");
        toast("Masuk terlebih dahulu untuk mengaktifkan simulasi.");
        return;
      }
      const simulation = getSimulation(form.dataset.simulation);
      const firstTask = getSimulationTasks(simulation)[0];
      if (!firstTask) throw new Error("Program belum memiliki task. Admin perlu memeriksa dan menyimpan task terlebih dahulu.");
      if (api.registerForProgram) await api.registerForProgram(form.dataset.simulation, values.get("batchId"));
      else api.checkout(form.dataset.simulation, "registration");
      await api.flushState();
      location.hash = `#/detail/${simulation.id}`;
      toast("Pendaftaran berhasil dikirim. Tunggu verifikasi admin sebelum memulai program.");
    } catch (error) {
      toast(error.message || "Akses simulasi gagal diaktifkan.");
    }
    return;
  }

  if (e.target.id === "free-task-form") {
    e.preventDefault();
    try {
      const simulationId = e.target.dataset.simulation || "system-analyst";
      const answers = readForm(e.target, getFreeTrial(simulationId).task);
      api.saveFreeDraft(simulationId, answers);
      api.submitFree(simulationId, answers);
      await api.flushState();
      location.hash = `#/free-result/${simulationId}`;
    } catch (error) {
      toast(error.message || "Tugas gratis gagal dikirim.");
    }
    return;
  }

  if (["auth-form", "register-form"].includes(e.target.id)) {
    e.preventDefault();
    const form = e.target;
    const values = new FormData(form);
    authFlowInProgress = true;
    try {
      if (!isSupabase) {
        if (form.id === 'register-form') api.registerDemo(String(values.get('name') || ''), String(values.get('email') || ''));
        else api.signInDemo(String(values.get('email') || ''));
        navigate(takePending());
        return;
      }
      if (form.id === "register-form") {
        const name = String(values.get("name") || "");
        const email = String(values.get("email") || "");
        const { user, session } = await authApi.signUp({ name, email, password: String(values.get("password") || "") });
        if (!session) {
          toast("Akun berhasil dibuat. Verifikasi emailmu, lalu masuk.");
          location.hash = "#/auth";
          return;
        }
        await api.connectUser(user);
      } else {
        const email = String(values.get("email") || "");
        const { user } = await authApi.signIn({ email, password: String(values.get("password") || "") });
        await api.connectUser(user);
      }
      const destination = takePending();
      navigate(destination);
      // Role checks are navigation metadata, not prerequisites for opening
      // the participant dashboard. Resolve them after the first render.
      Promise.all([
        authApi.isCurrentUserAdmin().catch(() => false),
        authApi.isCurrentUserMentor().catch(() => false),
      ]).then(([isAdmin, isMentor]) => {
        adminAccess = isAdmin;
        mentorAccess = isMentor;
        refreshMentorQueue().catch(() => {});
        render(false);
      });
    } catch (error) {
      toast(authErrorMessage(error));
    } finally {
      authFlowInProgress = false;
    }
    return;
  }

  if (e.target.id === "profile-form") {
    e.preventDefault();
    const values = new FormData(e.target);
    try {
      api.updateProfile({
        name: values.get("name"),
        email: values.get("email"),
        nickname: values.get("nickname"),
        city: values.get("city"),
        institution: values.get("institution"),
        major: values.get("major"),
        educationLevel: values.get("educationLevel"),
        interest: values.get("interest"),
        bio: values.get("bio"),
        avatarColor: values.get("avatarColor"),
      });
      await api.flushState();
      render(false);
      toast("Profil berhasil diperbarui.");
    } catch (error) {
      toast(error.message);
    }
    return;
  }

  if (e.target.id === "task-work-form") {
    e.preventDefault();
    const form = e.target;
    try {
      const id = form.dataset.task;
      const cfg = resolveTaskConfig(id);
      const answers = readForm(form, cfg);
      const projectIssues = frontendProjectIssues(id, answers);
      if (projectIssues.length) throw new Error(projectIssues[0]);

      const fileFields = (cfg.fields || []).filter((field) => field.type === "file");
      if (fileFields.length) {
        if (!isSupabase) throw new Error("Pengumpulan file memerlukan koneksi Supabase.");
        const attempt = api.getActive(cfg.simulationId || "system-analyst");
        if (!attempt) throw new Error("Percobaan simulasi tidak ditemukan. Muat ulang halaman lalu coba lagi.");
        for (const field of fileFields) {
          const file = form.elements[field.id]?.files?.[0];
          if (file) {
            const maxMB = Number(field.maxFileSizeMB) || 10;
            if (file.size > maxMB * 1024 * 1024) throw new Error(`Ukuran file maksimal ${maxMB} MB.`);
            answers[field.id] = await authApi.uploadSubmissionFile(file, attempt.id, id, field.id);
          } else if (!answers[field.id]?.storagePath) {
            throw new Error(`Pilih file untuk bagian "${field.label}" sebelum mengirim.`);
          }
        }
      }

      api.saveDraft(id, answers);
      const data = api.submitTask(id);

      await api.flushState();
      const attempt = api.getActive(cfg.simulationId || "system-analyst");
      const taskList = getSimulationTasks(getSimulation(attempt?.simulationId || cfg.simulationId || "system-analyst"), attempt?.roleId);
      if (attempt && allSubmitted(taskList, attempt)) {
        location.hash = `#/report/${encodeURIComponent(attempt.id)}`;
        toast(completion(taskList, attempt) && certificateEligible(taskList, attempt, { scoreThreshold: certificateScoreThreshold(getSimulation(attempt?.simulationId || cfg.simulationId)) })
          ? "Simulasi selesai! Portofolio dan sertifikatmu sudah tersedia."
          : completion(taskList, attempt) ? "Simulasi selesai! Portofolio dan laporanmu sudah tersedia." : "Semua tugas terkirim. Laporan menunggu penilaian mentor.");
      } else {
        render(false);
        toast(isSupabase ? "Tugas dinilai dan tersimpan di Supabase." : "Tugas dinilai dan tersimpan di perangkat ini.");
      }
    } catch (err) {
      toast(err.message);
    }
  }
});

// Click Action Handler
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const action = t.dataset.act;

  if (action === "mentor-select-simulation" || action === "mentor-select-participant") {
    const simulationId = t.dataset.simulationId;
    const participantKey = action === "mentor-select-participant" ? t.dataset.participantKey : null;
    document.querySelectorAll("[data-act='mentor-select-simulation']").forEach((button) => button.classList.toggle("active", button.dataset.simulationId === simulationId));
    if (action === "mentor-select-simulation") {
      const participants = [...new Map((mentorReviews || []).filter((item) => item.simulation_id === simulationId).map((item) => [item.group_id || item.user_id, item.group_name || item.user_email || item.user_id])).entries()];
      const list = document.querySelector("[data-mentor-participants]");
      if (list) list.innerHTML = participants.map(([key, label], index) => `<button type="button" class="mentor-participant-button ${index === 0 ? "active" : ""}" data-act="mentor-select-participant" data-simulation-id="${esc(simulationId)}" data-participant-key="${esc(key)}">${esc(label)}<small>${(mentorReviews || []).filter((item) => item.simulation_id === simulationId && (item.group_id || item.user_id) === key && item.review_status === "pending").length} task menunggu</small></button>`).join("");
    }
    const selectedParticipant = participantKey || document.querySelector(`[data-act='mentor-select-participant'][data-simulation-id='${CSS.escape(simulationId)}']`)?.dataset.participantKey;
    document.querySelectorAll(".mentor-review-card").forEach((card) => { card.hidden = !(card.dataset.simulationId === simulationId && (!selectedParticipant || card.dataset.participantKey === selectedParticipant)); });
    document.querySelectorAll("[data-act='mentor-select-participant']").forEach((button) => button.classList.toggle("active", button.dataset.simulationId === simulationId && button.dataset.participantKey === selectedParticipant));
    return;
  }
  switch (action) {
    case "download-batch-report": {
      const report = (adminBatchReports || []).find((item) => item.id === t.dataset.reportId);
      if (!report) { toast("Laporan tidak ditemukan."); break; }
      const summary = report.summary || {};
      const participants = summary.participants || [];
      const batch = summary.batch || {};
      const header = ["Nama", "Email", "Institusi", "Simulasi", "Batch", "Submission", "Progress", "Menunggu review", "Status hasil", "Nilai akhir", "Kehadiran"];
      const csv = [header, ...participants.map((row) => {
        const total = Number(row.taskCount || 0);
        const submitted = Number(row.submissions || 0);
        const progress = total ? `${Math.round((submitted / total) * 100)}%` : "0%";
        const status = row.pendingReview > 0 ? "Menunggu penilaian mentor" : row.completed ? "Selesai" : submitted ? "Sedang mengerjakan" : "Belum mulai";
        return [row.name, row.email, row.institution || "", batch.simulationId || "", batch.name || "", submitted, progress, row.pendingReview || 0, status, row.averageScore ?? "", row.attendance || 0];
      })]
        .map((line) => line.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
      if (String(t.textContent || "").includes("PDF")) downloadBatchReportPdf({ batch: summary.batch, summary: summary.summary, participants });
      else downloadText(`simagang-${summary.batch?.id || "batch"}-report.csv`, csv, "text/csv;charset=utf-8");
      break;
    }
    case "admin-review-registration":
      try {
        const decision = t.dataset.decision;
        const reason = decision === "rejected" ? window.prompt("Alasan penolakan (opsional):", "") || "" : "";
        await authApi.reviewWorkshopRegistration(t.dataset.registrationId, decision, reason);
        adminWorkshopRows = await authApi.getWorkshopRegistrations();
        render(false);
        toast(decision === "approved" ? "Peserta disetujui dan akses dibuka." : "Pendaftaran peserta ditolak.");
      } catch (error) { toast(error.message || "Pendaftaran gagal diproses."); }
      break;
    case "group-tab": {
      const tab = t.dataset.tab;
      document.querySelectorAll('[data-group-panel]').forEach(panel => { panel.hidden = panel.dataset.groupPanel !== tab; });
      document.querySelectorAll('[data-act="group-tab"]').forEach(button => { const active = button.dataset.tab === tab; button.classList.toggle('is-active', active); button.setAttribute('aria-selected', String(active)); });
      break;
    }
    case "copy-group-code":
      try { await navigator.clipboard.writeText(t.dataset.code || ''); toast('Kode undangan disalin.'); } catch { toast(`Kode undangan: ${t.dataset.code || '-'}`); }
      break;
    case "share-group-artifact":
      try {
        const artifacts = await api.shareArtifact(t.dataset.simulation, t.dataset.task);
        groupArtifacts = Array.isArray(artifacts) ? artifacts : await api.getSharedArtifacts(t.dataset.simulation);
        render(false); toast('Artefak dibagikan ke tim.');
      } catch (error) { toast(error.message || 'Artefak belum dapat dibagikan.'); }
      break;
    case "unshare-group-artifact":
      try {
        groupArtifacts = await api.unshareArtifact(t.dataset.simulation, t.dataset.artifact);
        render(false); toast('Artefak tidak lagi dibagikan.');
      } catch (error) { toast(error.message || 'Artefak belum dapat dibatalkan.'); }
      break;
    case 'refresh-mentoring':
      try { mentoringData = await authApi.getMentoringData(adminAccess); render(false); toast('Percakapan diperbarui.'); }
      catch (error) { toast(error.message || 'Percakapan belum dapat dimuat.'); }
      break;
    case "preview-frontend": {
      const panel = t.closest('.frontend-preview');
      const frame = panel?.querySelector('iframe');
      const form = t.closest('#live-artifact') ? document.getElementById('task-work-form') : null;
      const answers = form ? readForm(form, resolveTaskConfig(form.dataset.task)) : JSON.parse(t.dataset.previewAnswers || '{}');
      if (frame) frame.srcdoc = frontendPreviewDocument(answers);
      break;
    }
    case 'download-frontend': {
      const form = t.closest('#live-artifact') ? document.getElementById('task-work-form') : null;
      const answers = form ? readForm(form, resolveTaskConfig(form.dataset.task)) : JSON.parse(t.dataset.previewAnswers || '{}');
      downloadText('RuangKita-prototipe.html', frontendPreviewDocument(answers, { sandboxed: false }), 'text/html;charset=utf-8');
      break;
    }
    case 'download-submission-file':
      { const tab = window.open('about:blank', '_blank');
        try { const url = await authApi.getSubmissionFileUrl(t.dataset.path); if (tab) { tab.opener = null; tab.location.href = url; } else location.href = url; }
        catch (error) { tab?.close(); toast(error.message); }
      }
      break;
    case "start-group":
      try { await api.startGroup(t.dataset.simulation); await api.flushState(); render(false); toast("Proyek kelompok dimulai."); } catch (error) { toast(error.message); }
      break;
    case "leave-group":
      try { await api.leaveGroup(t.dataset.simulation); await api.flushState(); render(false); toast("Kamu keluar dari kelompok."); } catch (error) { toast(error.message); }
      break;
    case "daily-choice": {
      const feedback = document.getElementById("daily-feedback");
      if (!feedback) break;
      const correct = Number(t.dataset.choice) === Number(t.dataset.answer);
      feedback.hidden = false;
      feedback.textContent = `${correct ? "Pilihan yang kuat." : "Coba pikirkan dampaknya."} ${t.dataset.why}`;
      t.closest(".daily-challenge-options")?.querySelectorAll(".daily-choice").forEach((button) => {
        button.disabled = true;
        if (Number(button.dataset.choice) === Number(button.dataset.answer)) button.classList.add("is-answer");
        else if (button === t && !correct) button.classList.add("is-missed");
      });
      break;
    }
    case "reset-filter":
      catalogFilters.search = "";
      catalogFilters.category = "all";
      catalogFilters.company = "all";
      catalogFilters.projectType = "all";
      render(false);
      break;
    case "logout":
      try {
        if (isSupabase) await authApi.signOut();
      } catch (error) {
        toast(error.message || "Gagal keluar dari akun.");
        break;
      }
      await api.disconnectUser();
      adminAccess = false;
      mentorAccess = false;
      pendingMentorCount = 0;
      mentoringData = null;
      mentoringError = '';
      adminMentors = null;
      adminMentorsError = '';
      adminCatalog = null;
      go("dashboard");
      break;
    case "toggle-menu": {
      const el = document.getElementById("mobile-nav");
      if (el) el.hidden = !el.hidden;
      break;
    }
    case "download-current": {
      const config = taskById(t.dataset.task);
      const a = api.getActive();
      const answers = a?.tasks?.[config.id]?.draft || {};
      const content =
        `# ${config.deliverable} — DRAF SIMAGANG\n\n` +
        config.fields
          .map((f) => `- ${f.label}\n  ${fieldName(f, answers[f.id])}`)
          .join("\n") +
        "\n\nDokumen latihan dari Simulasi System Analyst.\n";
      downloadText(`SiMagang-${config.id}-Draft.md`, content, "text/markdown;charset=utf-8");
      toast("Draf artefak diunduh.");
      break;
    }
    case "download-report": {
      const attemptId = route().split("/")[1];
      downloadText("SiMagang-Report.md", formatReport(attemptId), "text/markdown;charset=utf-8");
      const result = getReportData(attemptId);
      if (result) {
        const user = api.state().user;
        const group = result.attempt.groupId ? api.getGroupForSimulation(result.simulation.id)?.name || "-" : "-";
        downloadReportPdf({
          name: user?.name,
          position: result.simulation.roles?.find(role => role.id === result.attempt.roleId)?.name || result.simulation.role,
          project: result.simulation.caseName || result.simulation.title,
          group,
          score: result.score,
          status: result.score == null ? "Menunggu penilaian mentor" : "Selesai",
          tasks: result.taskList.map(task => {
            const submission = submittedTask(result.attempt.tasks?.[task.id]);
            return { title: task.title, status: submission?.reviewStatus === "pending" ? "Menunggu penilaian mentor" : submission ? "Selesai" : "Belum dikirim", score: submission?.assessment?.score, feedback: submission?.assessment?.breakdown?.map(item => item.feedback).filter(Boolean).join(" ") };
          }),
        });
      }
      toast("Laporan Markdown dan PDF diunduh.");
      break;
    }
    case "download-portfolio":
      downloadText("SiMagang-Portfolio.md", formatPortfolio(route().split("/")[1]), "text/markdown;charset=utf-8");
      toast("Portofolio diunduh.");
      break;
    case "download-certificate":
      downloadCertificate(route().split("/")[1]);
      toast("Sertifikat SVG diunduh.");
      break;
    case "print":
      window.print();
      break;
    case "admin-save-company": {
      const form = document.getElementById("admin-company-form");
      if (!form?.reportValidity()) break;
      try {
        const values = new FormData(form);
        await authApi.saveAdminCompany({ id: String(values.get("id")).trim(), name: String(values.get("name")).trim(), definition: {
          initials: String(values.get("initials")).trim().toUpperCase(), color: values.get("color"), desc: String(values.get("desc")).trim(),
        } });
        adminCatalog = await authApi.getAdminCatalog();
        render();
        toast(isSupabase ? "Perusahaan berhasil disimpan." : "Perusahaan tersimpan di browser demo.");
      } catch (error) { toast(error.message || "Perusahaan gagal disimpan."); }
      break;
    }
    case "admin-save-simulation": {
      const form = document.getElementById("admin-simulation-form");
      const selectedPricingTier = form?.querySelector('input[name="pricing_tier"]:checked');
      if (!form || !selectedPricingTier) {
        toast("Pilih paket Standar atau Advanced.");
        break;
      }
      try {
        syncAdminTasks(form);
        await ensureAdminCompany(form);
        const payload = adminSimulationPayload(form, new FormData(form));
        await authApi.saveAdminSimulation(payload.simulation, payload.tasks);
        adminCatalog = await authApi.getAdminCatalog();
        render();
        toast(isSupabase ? "Simulasi dan task berhasil disimpan." : "Simulasi tersimpan lokal; katalog mahasiswa demo tidak berubah.");
      } catch (error) { toast(error.message || "Simulasi gagal disimpan."); }
      break;
    }
    case "admin-delete-simulation": {
      const simulationId = t.dataset.simulationId;
      const simulationTitle = t.dataset.simulationTitle || "simulasi ini";
      if (!simulationId || !window.confirm(`Hapus “${simulationTitle}” dari katalog? Simulasi akan diarsipkan agar riwayat pekerjaan peserta tetap tersimpan.`)) break;
      try {
        await authApi.archiveAdminSimulation(simulationId);
        adminCatalog = await authApi.getAdminCatalog();
        render();
        toast("Simulasi dihapus dari katalog dan diarsipkan.");
      } catch (error) {
        toast(error.message || "Simulasi gagal dihapus.");
      }
      break;
    }
    case "admin-new-simulation": {
      const form = document.getElementById("admin-simulation-form");
      if (!form) break;
      form.reset();
      form.querySelector('[data-admin-group-config]').hidden = true;
      form.querySelectorAll("[data-price-preview]").forEach((preview) => {
        const value = Number(form.elements[preview.dataset.pricePreview].value) || 0;
        preview.textContent = value ? `Rp${new Intl.NumberFormat("id-ID").format(value)}` : "Gratis";
      });
      form.dataset.isNew = "true";
      form.elements.id.readOnly = true;
      form.elements.task_count.value = "";
      const tasks = [{ id: "task-1", sequence: 1, title: "Task 1", definition: { duration: "30 menit", question: "", deliverable: "Hasil pekerjaan", questions: [] } }];
      form.elements.tasks.value = JSON.stringify(tasks);
      form.dataset.currentTask = "0";
      document.querySelectorAll('[data-act="admin-task-count-choice"]').forEach((button) => button.classList.remove("is-selected"));
      renderAdminTask(form, 0, tasks);
      showAdminStage(form, "info");
      document.getElementById("admin-editor").hidden = false;
      document.getElementById("admin-editor-title").textContent = "Buat soal baru";
      document.getElementById("admin-editor")?.scrollIntoView({ behavior: "smooth" });
      break;
    }
    case "admin-edit-simulation": {
      const form = document.getElementById("admin-simulation-form");
      if (!form) break;
      try {
        const payload = JSON.parse(t.dataset.payload);
        form.dataset.isNew = "false";
        for (const key of ["id", "role_name", "title"]) form.elements[key].value = payload.simulation[key] ?? "";
        form.elements.company_id.value = payload.simulation.company_id || "";
        form.elements.company_name.value = (adminCatalog?.companies || []).find((company) => company.id === payload.simulation.company_id)?.name || payload.simulation.company_id || "";
        form.elements.id.readOnly = true;
        const definition = payload.simulation.definition || {};
        const company = (adminCatalog?.companies || []).find((item) => item.id === payload.simulation.company_id);
        for (const [key, value] of Object.entries({ category: definition.category, level: definition.level, duration: definition.duration, teaser: definition.teaser, icon: definition.icon, summary: definition.summary, description: definition.description, about: definition.about, caseName: definition.caseName, caseProblem: definition.caseProblem, deliverable: definition.deliverable, status: payload.simulation.status, skills: (definition.skills || []).join(", "), tools: (definition.tools || []).join("\n"), sharedArtifacts: (definition.sharedArtifacts || []).join("\n"), content_source: definition.contentSource || 'simagang_original', verification_status: definition.verificationStatus || 'demo', certificateScoreThreshold: definition.certificateScoreThreshold ?? 70, company_initials: company?.definition?.initials, company_color: company?.definition?.color, company_desc: company?.definition?.desc })) {
          if (form.elements[key]) form.elements[key].value = value || "";
        }
        form.elements.projectType.value = definition.projectType || 'individual';
        form.elements.roles_config.value = (definition.roles || []).map(role => [role.id, role.name, role.capacity, role.description, (role.skills || []).join(', ')].join(' | ')).join('\n');
        form.elements.maxMembers.value = definition.maxMembers || 3;
        form.elements.mentoringEnabled.checked = Boolean(definition.mentoringEnabled);
        form.elements.mentorSource.value = definition.mentorSource || 'simagang';
        form.querySelector('[data-admin-group-config]').hidden = form.elements.projectType.value !== 'group';
        form.elements.task_count.value = String(payload.tasks.length);
        const selectedPricingTier = definition.selected_pricing_tier || (Number(payload.simulation.price_idr) === 29000 ? "advanced" : "standard");
        const pricingRadio = form.querySelector(`input[name="pricing_tier"][value="${selectedPricingTier}"]`);
        if (pricingRadio) pricingRadio.checked = true;
        form.elements.tasks.value = JSON.stringify(payload.tasks);
        form.dataset.currentTask = "0";
        document.querySelectorAll('[data-act="admin-task-count-choice"]').forEach((button) => button.classList.toggle("is-selected", Number(button.dataset.count) === payload.tasks.length));
        renderAdminTask(form, 0, payload.tasks);
        showAdminStage(form, "info");
        document.getElementById("admin-editor").hidden = false;
        document.getElementById("admin-editor-title").textContent = `Edit ${payload.simulation.role_name}`;
        document.getElementById("admin-editor")?.scrollIntoView({ behavior: "smooth" });
      } catch (error) { toast("Data simulasi gagal dibuka."); }
      break;
    }
    case "admin-add-question":
    case "admin-remove-question": {
      const form = document.getElementById("admin-simulation-form");
      if (!form) break;
      const tasks = syncAdminTasks(form);
      const taskIndex = Number(t.dataset.taskIndex ?? t.closest("[data-task-card]")?.dataset.taskIndex);
      const questions = tasks[taskIndex]?.definition?.questions || [];
      if (action === "admin-add-question") {
        const question = { prompt: "", type: t.dataset.questionType || "multiple_choice", options: "Pilihan A\nPilihan B\nPilihan C", correct: "", weight: "100", feedback: "", rubric: "Dinilai dari kelengkapan, ketepatan, dan alasan jawaban.", codeLanguage: "javascript", codeSnippet: "function contoh() {\n  // Tulis atau perbaiki kode di sini\n}", acceptedFiles: ".pdf,.doc,.docx,.zip,.png,.jpg", maxFileSizeMB: 10 };
        if (question.type === "multiple_choice") question.correct = "Pilihan A";
        if (question.type === "multiple_select") question.correct = "Pilihan A, Pilihan B";
        questions.push(question);
      }
      else if (questions.length) questions.splice(Number(t.dataset.questionIndex), 1);
      tasks[taskIndex].definition.questions = questions;
      form.elements.tasks.value = JSON.stringify(tasks);
      renderAdminTask(form, taskIndex, tasks);
      break;
    }
    case "admin-toggle-question-picker": {
      const picker = t.closest("[data-task-card]")?.querySelector("[data-question-picker]");
      if (picker) picker.hidden = !picker.hidden;
      break;
    }
    case "admin-add-option":
    case "admin-remove-option": {
      const form = document.getElementById("admin-simulation-form");
      const card = t.closest("[data-task-card]");
      const taskIndex = Number(card.dataset.taskIndex);
      const tasks = syncAdminTasks(form);
      const questionIndex = Number(t.closest("[data-question-card]").dataset.questionIndex);
      const question = tasks[taskIndex].definition.questions[questionIndex];
      const options = String(question.options || "").split("\n");
      if (action === "admin-add-option") options.push("");
      else if (options.length > 2) {
        const removed = options.splice(Number(t.dataset.optionIndex), 1)[0];
        question.correct = String(question.correct || "").split(",").map((answer) => answer.trim()).filter((answer) => answer !== removed).join(", ");
      }
      question.options = options.join("\n");
      form.elements.tasks.value = JSON.stringify(tasks);
      renderAdminTask(form, taskIndex, tasks);
      break;
    }
    case "admin-close-editor":
      document.getElementById("admin-editor").hidden = true;
      document.getElementById("admin-simulations")?.scrollIntoView({ behavior: "smooth" });
      break;
    case "admin-task-count-choice": {
      const form = document.getElementById("admin-simulation-form");
      form.elements.task_count.value = t.dataset.count;
      form.elements.task_count.dispatchEvent(new Event("change", { bubbles: true }));
      document.querySelectorAll('[data-act="admin-task-count-choice"]').forEach((button) => button.classList.toggle("is-selected", button === t));
      break;
    }
    case "admin-next-count": {
      const form = document.getElementById("admin-simulation-form");
      const invalidField = form.querySelector('[data-builder-stage="info"] :invalid');
      if (invalidField) { invalidField.reportValidity(); break; }
      showAdminStage(form, "count");
      form.querySelector('[data-builder-stage="count"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    }
    case "admin-prev-info": {
      const form = document.getElementById("admin-simulation-form");
      showAdminStage(form, "info");
      break;
    }
    case "admin-start-tasks": {
      const form = document.getElementById("admin-simulation-form");
      if (!form.elements.task_count.value) { toast("Pilih jumlah task terlebih dahulu."); break; }
      showAdminStage(form, "tasks"); renderAdminTask(form, 0);
      form.querySelector('[data-builder-stage="tasks"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    }
    case "admin-next-task": {
      const form = document.getElementById("admin-simulation-form");
      syncAdminTasks(form);
      const card = form.querySelector("[data-task-card]");
      if (!card?.querySelector("[data-question-card]")) {
        const picker = card?.querySelector("[data-question-picker]");
        if (picker) picker.hidden = false;
        toast("Tambahkan minimal satu soal sebelum lanjut.");
        break;
      }
      const invalidField = card?.querySelector(":invalid");
      if (invalidField) { invalidField.reportValidity(); break; }
      renderAdminTask(form, Number(form.dataset.currentTask || 0) + 1);
      form.querySelector('[data-builder-stage="tasks"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    }
    case "admin-finish-tasks": {
      const form = document.getElementById("admin-simulation-form");
      syncAdminTasks(form);
      const card = form.querySelector("[data-task-card]");
      if (!card?.querySelector("[data-question-card]")) {
        const picker = card?.querySelector("[data-question-picker]");
        if (picker) picker.hidden = false;
        toast("Tambahkan minimal satu soal sebelum menentukan harga.");
        break;
      }
      const invalidField = form.querySelector("[data-task-card] :invalid");
      if (invalidField) { invalidField.reportValidity(); break; }
      showAdminStage(form, "price");
      form.querySelector('[data-builder-stage="price"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    }
    case "admin-back-to-tasks": {
      const form = document.getElementById("admin-simulation-form");
      renderAdminTask(form, Number(form.dataset.currentTask || 0));
      showAdminStage(form, "tasks");
      form.querySelector('[data-builder-stage="tasks"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    }
    case "admin-prev-task": {
      const form = document.getElementById("admin-simulation-form");
      renderAdminTask(form, Number(form.dataset.currentTask || 0) - 1);
      break;
    }
    case "admin-jump-task": {
      const form = document.getElementById("admin-simulation-form");
      renderAdminTask(form, Number(t.dataset.taskIndex));
      break;
    }
    case "admin-preview": {
      const form = document.getElementById("admin-simulation-form");
      const preview = document.querySelector("#admin-preview");
      if (!form || !preview) break;
      const values = new FormData(form);
      preview.hidden = false;
      const tasks = syncAdminTasks(form);
      const roles = String(values.get('roles_config') || '').split('\n').map(line => line.trim()).filter(Boolean).map(line => { const [id, name] = line.split('|').map(value => value.trim()); return { id, name }; });
      const group = values.get('projectType') === 'group';
      preview.innerHTML = `<strong>${esc(String(values.get('title') || 'Proyek'))}</strong><p>${esc(String(values.get('summary') || 'Ringkasan proyek'))}</p><p>${group ? 'Proyek kelompok · Pilih satu peran. Setiap peserta dinilai dari tugas perannya sendiri.' : 'Proyek individu'}</p>${group ? `${roles.map(role => `<div class="group-role-line"><b>${esc(role.name)}</b><ol>${tasks.filter(task => task.definition.roleId === role.id || task.definition.shared === true).map(task => `<li>${esc(task.title)}${task.definition.shared ? ' · bersama' : ''}</li>`).join('') || '<li>Belum ada tugas untuk peran ini</li>'}</ol></div>`).join('')}` : `<ol>${tasks.map(task => `<li>${esc(task.title)}</li>`).join('')}</ol>`}`;
      break;
    }
    case "admin-reset-form":
      document.querySelector('[data-act="admin-new-simulation"]')?.click();
      break;
  }
});

document.addEventListener("submit", async (e) => {
  if (e.target.matches(".mentor-attendance-form")) {
    e.preventDefault();
    const form = e.target;
    try {
      const values = new FormData(form);
      await authApi.recordWorkshopAttendance(form.dataset.sessionId, form.dataset.userId, values.get("status"), values.get("note"));
      mentorWorkshopRoster = await authApi.getWorkshopRoster();
      render(false);
      toast("Absensi peserta berhasil disimpan.");
    } catch (error) { toast(error.message || "Absensi gagal disimpan."); }
    return;
  }
  if (e.target.matches(".mentor-review-form")) {
    e.preventDefault();
    const form = e.target;
    if (!form.reportValidity()) return;
    try {
      const values = new FormData(form);
      await authApi.saveMentorReview(form.dataset.submissionId, values.get("score"), values.get("feedback"));
      mentorReviews = await authApi.getMentorSubmissionReviews();
      render(false);
      toast("Penilaian mentor berhasil disimpan.");
    } catch (error) {
      toast(error.message || "Penilaian gagal disimpan.");
    }
    return;
  }
  if (e.target.id === "admin-company-form") {
    e.preventDefault();
    try {
      const values = new FormData(e.target);
      await authApi.saveAdminCompany({ id: String(values.get("id")).trim(), name: String(values.get("name")).trim(), definition: {
        initials: String(values.get("initials")).trim().toUpperCase(), color: values.get("color"), desc: String(values.get("desc")).trim(),
      } });
      adminCatalog = await authApi.getAdminCatalog();
      render();
      toast(isSupabase ? "Perusahaan disimpan ke Supabase." : "Perusahaan disimpan di penyimpanan demo browser ini.");
    } catch (error) { toast(error.message || "Perusahaan gagal disimpan."); }
    return;
  }
  if (e.target.id === "admin-workshop-batch-form") {
    e.preventDefault();
    try {
      const values = new FormData(e.target);
      await authApi.saveWorkshopBatch({
        id: String(values.get("id")).trim(), simulationId: String(values.get("simulationId")),
        name: String(values.get("name")).trim(), startDate: values.get("startDate"), endDate: values.get("endDate"),
        capacity: values.get("capacity"), groupRequired: values.get("groupRequired") === "on", status: String(values.get("status")),
      });
      adminWorkshopBatches = await authApi.getWorkshopBatches();
      render(false);
      toast("Batch workshop berhasil disimpan.");
    } catch (error) { toast(error.message || "Batch gagal disimpan."); }
    return;
  }
  if (e.target.id === "admin-workshop-session-form") {
    e.preventDefault();
    try {
      const values = new FormData(e.target);
      await authApi.saveWorkshopSession({
        id: String(values.get("id")).trim(), batchId: String(values.get("batchId")), title: String(values.get("title")).trim(),
        sessionDate: values.get("sessionDate"), startTime: values.get("startTime"), mode: String(values.get("mode")).trim(), meetingUrl: String(values.get("meetingUrl") || "").trim(), mentorUserId: String(values.get("mentorUserId") || "").trim() || null,
      });
      adminWorkshopBatches = await authApi.getWorkshopBatches();
      render(false);
      toast("Sesi workshop berhasil disimpan.");
    } catch (error) { toast(error.message || "Sesi gagal disimpan."); }
    return;
  }
  if (e.target.id === "admin-batch-report-form") {
    e.preventDefault();
    try {
      const values = new FormData(e.target);
      await authApi.generateBatchReport(String(values.get("batchId")));
      adminBatchReports = await authApi.getBatchReports();
      render(false);
      toast("Laporan batch berhasil dibuat dan siap diunduh.");
    } catch (error) { toast(error.message || "Laporan batch gagal dibuat."); }
    return;
  }
  if (e.target.id === "admin-simulation-form") {
    e.preventDefault();
    try {
      syncAdminTasks(e.target);
      await ensureAdminCompany(e.target);
      const payload = adminSimulationPayload(e.target, new FormData(e.target));
      await authApi.saveAdminSimulation(payload.simulation, payload.tasks);
      adminCatalog = await authApi.getAdminCatalog();
      render();
      toast(isSupabase ? "Simulasi dan tugas disimpan ke Supabase." : "Simulasi disimpan di penyimpanan demo browser ini; katalog mahasiswa tidak berubah.");
    } catch (error) { toast(error.message || "Simulasi gagal disimpan."); }
  }
});

async function bootApp() {
  if (isSupabase) {
    try {
      const catalog = await withTimeout(
        authApi.getCatalog(),
        8000,
        "Katalog Supabase terlalu lama merespons.",
      );
      if (!hydrateCatalog(catalog.companies, catalog.simulations, catalog.tasks)) {
        throw new Error("Katalog Supabase belum berisi simulasi. Jalankan seed katalog terlebih dahulu.");
      }
      const session = await withTimeout(
        authApi.getSession(),
        8000,
        "Sesi Supabase terlalu lama dipulihkan.",
      );
      if (session?.user?.email) {
        await api.connectUser(session.user);
        Promise.all([
          authApi.isCurrentUserAdmin().catch((error) => { console.warn("Admin role lookup failed:", error.message); return false; }),
          authApi.isCurrentUserMentor().catch((error) => { console.warn("Mentor role lookup failed:", error.message); return false; }),
        ]).then(([isAdmin, isMentor]) => {
          adminAccess = isAdmin;
          mentorAccess = isMentor;
          refreshMentorQueue().catch(() => {});
          render(false);
        });
      } else if (!authFlowInProgress && !api.state().user) {
        await api.disconnectUser();
      }
    } catch (error) {
      if (!authFlowInProgress && !api.state().user) await api.disconnectUser();
      console.error("Supabase bootstrap failed:", error.message);
      toast(`Data Supabase belum termuat: ${error.message}`);
    }
  }
  if (!isSupabase) adminAccess = false;
  render();
}

bootApp();

window.addEventListener("supabase-sync-error", (event) => {
  console.error("Supabase state sync failed:", event.detail?.message || event.detail);
  toast("Perubahan belum tersimpan ke Supabase. Periksa koneksi lalu coba lagi.");
});

window.addEventListener("user-state-hydrated", () => {
  if (api.state().user) render(false);
});

window.setInterval(() => {
  document.querySelectorAll(".dynamic-countdown").forEach((clock) => {
    const seconds = Math.max(0, Math.ceil((Number(clock.dataset.expires) - Date.now()) / 1000));
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    const label = seconds === 0 && clock.id === "task-countdown" ? "00:00 · Waktu habis" : `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;

    clock.innerHTML = `${ico("clock")} ${label}`;
    clock.classList.toggle("is-urgent", seconds <= 60);

    if (clock.id === "free-countdown" && seconds === 0 && !clock.dataset.submitted) {
      clock.dataset.submitted = "true";
      const simulationId = clock.dataset.simulation || "system-analyst";
      api.expireFreeTask(simulationId);
      location.hash = `#/free-result/${simulationId}`;
      toast("Waktu habis. Jawaban tersimpan dikirim otomatis untuk dinilai.");
    }
  });
}, 250);
