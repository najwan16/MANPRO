import { mockApi } from "./mockAdapter.js";
import { supabaseAdapter } from "./supabaseAdapter.js";
import { emptyState, readState, writeState } from "../utils/storage.js";

const viteEnv = import.meta.env || {};
export const isSupabase = viteEnv.VITE_APP_MODE === "supabase";
export const isDemo = !isSupabase;

const DEMO_CHAT_KEY = "simagang:v3:demo-chat";

function readDemoChat() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEMO_CHAT_KEY) || "null");
    return parsed && Array.isArray(parsed.assignments) && Array.isArray(parsed.requests) && Array.isArray(parsed.messages)
      ? parsed
      : { assignments: [], requests: [], messages: [], mentors: [], progress: [], chatRooms: [] };
  } catch {
    return { assignments: [], requests: [], messages: [], mentors: [], progress: [], chatRooms: [] };
  }
}

function writeDemoChat(data) {
  localStorage.setItem(DEMO_CHAT_KEY, JSON.stringify(data));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("simagang-demo-chat");
    channel.postMessage({ type: "chat-updated" });
    channel.close();
  }
  return data;
}

function ensureDemoChat() {
  const state = readState();
  const user = state.user;
  if (!user) return readDemoChat();
  const chat = readDemoChat();
  const assignmentId = `demo-assignment-${user.email}`;
  const hasAccess = (state.entitlements || []).some(item => item.userEmail === user.email);
  if (!hasAccess) return chat;
  if (!chat.assignments.some(item => item.id === assignmentId)) {
    chat.assignments.push({ id: assignmentId, mentor_user_id: "demo-mentor", simulation_id: "system-analyst", participant_user_id: user.email });
    chat.mentors = [{ user_id: "demo-mentor", name: "Rina Prameswari" }];
    chat.progress = [{ assignment_id: assignmentId, participant_email: user.email }];
    chat.chatRooms = [{ assignment_id: assignmentId, room_type: "individual", room_name: "System Analyst · Peserta demo", mentor_name: "Rina Prameswari" }];
    const requestId = `demo-request-${user.email}`;
    chat.requests.push({ id: requestId, assignment_id: assignmentId, author_user_id: "demo-mentor", title: "Selamat datang di ruang chat", status: "open", created_at: new Date().toISOString() });
    chat.messages.push({ id: `demo-message-${user.email}`, request_id: requestId, author_user_id: "demo-mentor", body: "Halo! Saya siap membantu meninjau keputusanmu pada simulasi ini.", created_at: new Date().toISOString() });
    writeDemoChat(chat);
  }
  return chat;
}

const demoAuthApi = {
  async getMentoringData() {
    const chat = ensureDemoChat();
    return { ...chat, currentUserId: readState().user?.email || null };
  },
  async openMentoringRequest(assignmentId, title, body) {
    const chat = ensureDemoChat();
    const requestId = `demo-request-${Date.now()}`;
    const now = new Date().toISOString();
    chat.requests.push({ id: requestId, assignment_id: assignmentId, author_user_id: readState().user.email, title: String(title).trim(), status: "open", created_at: now, updated_at: now });
    chat.messages.push({ id: `demo-message-${Date.now()}`, request_id: requestId, author_user_id: readState().user.email, body: String(body).trim(), created_at: now });
    writeDemoChat(chat);
    return requestId;
  },
  async replyMentoringRequest(requestId, body, close = false) {
    const chat = ensureDemoChat();
    const now = new Date().toISOString();
    chat.messages.push({ id: `demo-message-${Date.now()}`, request_id: requestId, author_user_id: readState().user.email, body: String(body).trim(), created_at: now });
    const request = chat.requests.find(item => item.id === requestId);
    if (request) { request.updated_at = now; if (close) request.status = "closed"; }
    writeDemoChat(chat);
  },
  async isCurrentUserAdmin() { return false; },
  async isCurrentUserMentor() { return false; },
  subscribeToMentoring(onChange) {
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("simagang-demo-chat") : null;
    const listener = () => onChange({ table: "mentoring_messages", payload: {} });
    channel?.addEventListener("message", listener);
    window.addEventListener("storage", listener);
    return { channel, listener };
  },
  removeMentoringSubscription(subscription) {
    if (!subscription) return Promise.resolve();
    subscription.channel?.removeEventListener("message", subscription.listener);
    subscription.channel?.close();
    window.removeEventListener("storage", subscription.listener);
    return Promise.resolve();
  },
};

export const authApi = isSupabase ? supabaseAdapter : demoAuthApi;

const persistedMutations = new Set([
  "login", "updateProfile", "checkout", "registerForProgram", "startAttempt", "newAttempt", "restartAttempt",
  "saveDraft", "submitTask", "startTaskTimer", "pauseTaskTimer", "saveFreeDraft", "restartFree",
  "submitFree", "expireFreeTask",
]);

const supabaseApi = {
  ...mockApi,
  async registerForProgram(simulationId, batchId) {
    if (!readState().user) throw new Error("Masuk terlebih dahulu untuk mendaftar.");
    const registration = await supabaseAdapter.registerForWorkshop(simulationId, batchId);
    // Keep the existing synchronous renderer in step with the normalized rows.
    const localRegistration = mockApi.registerForProgram.call(this, simulationId, batchId);
    return { ...localRegistration, id: registration?.id || localRegistration.id };
  },
  getGroupForSimulation(simulationId) {
    return (readState().groups || []).find(group => group.simulationId === simulationId) || null;
  },
  getGroupProgress(simulationId) {
    return this.getGroupForSimulation(simulationId)?.members.map(member => ({
      name: member.name, roleId: member.roleId, completed: member.completed, total: member.total,
    })) || null;
  },
  async refreshGroups() {
    const groups = await supabaseAdapter.getMyProjectGroups();
    writeState({ ...readState(), groups });
    return groups;
  },
  async createGroup(simulationId, name, roleId) {
    await supabaseAdapter.changeProjectGroup('create', simulationId, roleId, name);
    await this.refreshGroups();
    return this.getGroupForSimulation(simulationId);
  },
  async joinGroup(simulationId, inviteCode, roleId) {
    await supabaseAdapter.changeProjectGroup('join', simulationId, roleId, null, inviteCode);
    await this.refreshGroups();
    return this.getGroupForSimulation(simulationId);
  },
  async leaveGroup(simulationId) {
    await supabaseAdapter.changeProjectGroup('leave', simulationId);
    await this.refreshGroups();
  },
  async startGroup(simulationId) {
    await supabaseAdapter.changeProjectGroup('start', simulationId);
    await this.refreshGroups();
    return this.getGroupForSimulation(simulationId);
  },
  async getSharedArtifacts(simulationId) {
    return supabaseAdapter.getSharedArtifacts(simulationId);
  },
  async shareArtifact(simulationId, taskId, title = '') {
    const state = readState();
    const group = this.getGroupForSimulation(simulationId);
    const attempt = [...(state.attempts || [])].reverse().find(item => item.groupId === group?.id && item.owner === state.user?.email && item.status !== 'abandoned');
    const submission = attempt?.tasks?.[taskId]?.final;
    const file = Object.values(submission?.answers || {}).find(value => value?.storagePath);
    if (!submission || !attempt) throw new Error('Selesaikan tugas sebelum membagikan artefak.');
    const submissionId = await supabaseAdapter.getSubmissionId(attempt.id, taskId);
    if (!submissionId) throw new Error('Submission belum tersinkron ke Supabase. Kirim ulang setelah koneksi pulih.');
    await supabaseAdapter.shareArtifact(submissionId, title, file ? 'file' : 'submission', file?.storagePath || null);
    return supabaseAdapter.getSharedArtifacts(simulationId);
  },
  async unshareArtifact(simulationId, artifactId) {
    await supabaseAdapter.unshareArtifact(artifactId);
    return supabaseAdapter.getSharedArtifacts(simulationId);
  },
  async connectUser(authUser) {
    supabaseAdapter.setAuthenticatedUserId(authUser.id);
    // Establish the local identity before loading optional cloud state. This
    // lets the login flow render the dashboard immediately instead of waiting
    // for every persistence query to finish.
    const user = mockApi.login(authUser.user_metadata?.full_name || "Peserta SiMagang", authUser.email);
    const hydration = Promise.allSettled([
      supabaseAdapter.loadUserState(),
      supabaseAdapter.getPersistedEntitlements(),
      supabaseAdapter.getPersistedAttempts(),
    ]).then(([stateResult, entitlementsResult, attemptsResult]) => {
      // A missing/slow secondary table must not turn a successful login into a
      // permanent loading state. Keep the authenticated identity and hydrate
      // whichever datasets were available.
      const loadedState = stateResult.status === "fulfilled" ? stateResult.value : null;
      const persistedEntitlements = entitlementsResult.status === "fulfilled" ? entitlementsResult.value : [];
      const persistedAttempts = attemptsResult.status === "fulfilled" ? attemptsResult.value : new Map();
      const currentState = readState();
      // user_app_state contains application data, but it must never replace
      // the authenticated identity established by mockApi.login(). Writing a
      // cloud snapshot without this field makes a successful login look like
      // a logout as soon as hydration completes.
      const cloudState = {
        ...(loadedState || emptyState()),
        user: currentState.user,
      };
      cloudState.entitlements = persistedEntitlements.map((item) => ({ ...item, userEmail: authUser.email.toLowerCase() }));
      if (cloudState.attempts) {
        cloudState.attempts = cloudState.attempts.filter((attempt) => persistedAttempts.has(attempt.id));
        for (const attempt of cloudState.attempts) attempt.status = persistedAttempts.get(attempt.id);
        if (!cloudState.attempts.some((attempt) => attempt.id === cloudState.activeAttemptId && attempt.status !== "abandoned")) cloudState.activeAttemptId = null;
      }
      if (cloudState.attempts) {
        const idMap = new Map();
        for (const attempt of cloudState.attempts) {
          if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(attempt.id || "")) {
            idMap.set(attempt.id, globalThis.crypto.randomUUID());
            attempt.id = idMap.get(attempt.id);
          }
        }
        if (idMap.has(cloudState.activeAttemptId)) cloudState.activeAttemptId = idMap.get(cloudState.activeAttemptId);
        if (cloudState.taskTimers) for (const [oldAttemptId, newAttemptId] of idMap) for (const [key, timer] of Object.entries(cloudState.taskTimers)) {
          if (key.startsWith(`${oldAttemptId}:`)) {
            cloudState.taskTimers[`${newAttemptId}:${key.slice(oldAttemptId.length + 1)}`] = timer;
            delete cloudState.taskTimers[key];
          }
        }
      }
      if (supabaseAdapter.setAuthenticatedUserId && readState().user?.email === String(authUser.email || "").toLowerCase()) {
        writeState(cloudState);
        window.dispatchEvent(new CustomEvent("user-state-hydrated"));
      }
    });
    // These are secondary dashboard/mentor details. Hydrate them after the
    // first render and keep failures non-blocking for authentication.
    Promise.all([supabaseAdapter.getManualReviews(), supabaseAdapter.getMyProjectGroups()])
      .then(([manualReviews, groups]) => {
        const state = readState();
        for (const review of manualReviews) {
          const finalSubmission = state.attempts
            ?.find((attempt) => attempt.id === review.attempt_id)
            ?.tasks?.[review.task_id]?.final;
          if (!finalSubmission) continue;
          finalSubmission.reviewStatus = review.review_status;
          if (review.review_status === "reviewed") {
            finalSubmission.assessment = {
              score: review.manual_score,
              breakdown: [{
                fieldId: "manual-review",
                label: "Penilaian mentor",
                earned: review.manual_score,
                max: 100,
                correct: review.manual_score >= 70,
                feedback: review.manual_feedback,
              }],
              rubricVersion: "MENTOR-MANUAL-1",
              gradedAt: review.reviewed_at,
            };
          }
        }
        writeState({ ...state, groups });
        if (readState().user?.email === String(authUser.email || "").toLowerCase()) {
          window.dispatchEvent(new CustomEvent("user-state-hydrated"));
        }
      })
      .catch((error) => console.warn("Secondary user data could not be hydrated:", error.message));
    return user;
  },
  async refreshEntitlements() {
    const state = readState();
    if (!state.user) return false;
    const persisted = await supabaseAdapter.getPersistedEntitlements();
    const next = persisted.map((item) => ({ ...item, userEmail: state.user.email.toLowerCase() }));
    const signature = (items) => JSON.stringify(items
      .map(({ simulationId, status, userEmail }) => ({ simulationId, status, userEmail }))
      .sort((a, b) => a.simulationId.localeCompare(b.simulationId)));
    if (signature(state.entitlements || []) === signature(next)) return false;
    writeState({ ...state, entitlements: next });
    return true;
  },
  async disconnectUser() {
    mockApi.logout();
    writeState(emptyState());
    supabaseAdapter.setAuthenticatedUserId(null);
  },
  flushState() {
    return supabaseAdapter.flushUserState(readState);
  },
};

const demoApi = {
  ...mockApi,
  async flushState() {},
  async disconnectUser() { mockApi.logout(); },
};

export const api = isSupabase
  ? new Proxy(supabaseApi, {
      get(target, property, receiver) {
        const value = Reflect.get(target, property, receiver);
        if (typeof value !== "function" || !persistedMutations.has(property)) return value;
        return (...args) => {
          const result = value.apply(receiver, args);
          supabaseAdapter.scheduleUserStateSave(readState);
          return result;
        };
      },
    })
  : demoApi;
