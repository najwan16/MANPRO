import { mockApi } from "./mockAdapter.js";
import { supabaseAdapter } from "./supabaseAdapter.js";
import { emptyState, readState, writeState } from "../utils/storage.js";

const viteEnv = import.meta.env || {};
export const isSupabase = viteEnv.VITE_APP_MODE === "supabase";
export const isDemo = !isSupabase;

export const authApi = isSupabase ? supabaseAdapter : {};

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
