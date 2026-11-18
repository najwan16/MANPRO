import { requireSupabase } from "./supabaseClient.js";

let authenticatedUserId = null;
let stateSaveTimer = null;
let stateSavePromise = Promise.resolve();

export const supabaseAdapter = {
  async getMyProjectGroups() {
    const { data, error } = await requireSupabase().rpc('my_project_groups');
    if (['PGRST202','42883'].includes(error?.code)) return [];
    if (error) throw error;
    return data || [];
  },
  async changeProjectGroup(action, simulationId, roleId = null, groupName = null, inviteCode = null) {
    const { data, error } = await requireSupabase().rpc('project_group_change', {
      p_action: action, p_simulation_id: simulationId, p_role_id: roleId,
      p_group_name: groupName, p_invite_code: inviteCode,
    });
    if (error) throw error;
    return data;
  },
  async getSharedArtifacts(simulationId) {
    const { data, error } = await requireSupabase().from('group_shared_artifacts')
      .select('id,group_id,source_submission_id,owner_user_id,owner_role_id,title,artifact_type,storage_path,visibility,shared_at,project_groups!inner(simulation_id)')
      .order('shared_at', { ascending: true });
    if (['42P01', 'PGRST202'].includes(error?.code)) return [];
    if (error) throw error;
    return (data || []).map(item => ({ ...item, simulation_id: item.project_groups?.simulation_id })).filter(item => !simulationId || item.simulation_id === simulationId);
  },
  async shareArtifact(submissionId, title, artifactType = 'submission', storagePath = null) {
    const { data, error } = await requireSupabase().rpc('share_group_artifact', {
      p_submission_id: submissionId, p_title: String(title || '').trim(),
      p_artifact_type: artifactType, p_storage_path: storagePath,
    });
    if (error) throw error;
    return data;
  },
  async getSubmissionId(attemptId, taskId) {
    const { data, error } = await requireSupabase().from('simulation_submissions')
      .select('id').eq('attempt_id', attemptId).eq('task_id', taskId).maybeSingle();
    if (error) throw error;
    return data?.id || null;
  },
  async unshareArtifact(artifactId) {
    const { error } = await requireSupabase().rpc('unshare_group_artifact', { p_artifact_id: artifactId });
    if (error) throw error;
  },
  async isCurrentUserMentor() {
    if (!authenticatedUserId) return false;
    const { data, error } = await requireSupabase().from('mentor_profiles').select('user_id').eq('user_id', authenticatedUserId).maybeSingle();
    if (error) throw error;
    return Boolean(data);
  },
  async getMentorsAndAssignments() {
    const client = requireSupabase();
    const [mentors, assignments, groupCandidates] = await Promise.all([
      client.from('mentor_profiles').select('user_id,name,source,company_id,expertise,bio').order('name'),
      client.from('mentor_assignments').select('id,mentor_user_id,simulation_id,group_id').order('created_at', { ascending: false }),
      client.rpc('admin_list_group_mentor_candidates'),
    ]);
    if (mentors.error) throw mentors.error;
    if (assignments.error) throw assignments.error;
    if (groupCandidates.error && !['PGRST202', '42883'].includes(groupCandidates.error.code)) throw groupCandidates.error;
    let enrollments = await client.rpc('admin_list_active_enrollments');
    if (enrollments.error?.code === 'PGRST202' || enrollments.error?.code === '42883') {
      enrollments = await client.rpc('admin_list_frontend_enrollments');
    }
    if (enrollments.error && !['PGRST202', '42883'].includes(enrollments.error.code)) throw enrollments.error;
    return { mentors: mentors.data || [], assignments: assignments.data || [], enrollments: enrollments.data || [], groupCandidates: groupCandidates.data || [] };
  },
  async assignMentorToParticipant(participantUserId, simulationId, mentorUserId) {
    let { error } = await requireSupabase().rpc('admin_assign_participant_mentor', {
      p_participant_user_id: participantUserId,
      p_simulation_id: simulationId,
      p_mentor_user_id: mentorUserId,
    });
    if (error?.code === 'PGRST202' || error?.code === '42883') {
      ({ error } = await requireSupabase().rpc('admin_assign_frontend_mentor', {
        p_participant_user_id: participantUserId,
        p_mentor_user_id: mentorUserId,
      }));
    }
    if (error) throw error;
  },
  async assignFrontendMentor(participantUserId, mentorUserId) {
    const { error } = await requireSupabase().rpc('admin_assign_frontend_mentor', {
      p_participant_user_id: participantUserId, p_mentor_user_id: mentorUserId,
    });
    if (error) throw error;
  },
  async provisionMentor(values) {
    const { data, error } = await requireSupabase().rpc('admin_provision_mentor', {
      p_email: values.email, p_name: values.name, p_source: values.source,
      p_company_id: values.companyId || null, p_expertise: values.expertise || '', p_bio: values.bio || '',
    });
    if (error) throw error;
    return data;
  },
  async assignMentor(mentorUserId, simulationId, groupId = null) {
    const { data, error } = await requireSupabase().rpc('admin_assign_mentor', {
      p_mentor_user_id: mentorUserId, p_simulation_id: simulationId, p_group_id: groupId,
    });
    if (error) throw error;
    return data;
  },
  async getMentoringData(includeAdminRooms = false) {
    const client = requireSupabase();
    const [assignments, requests, messages, mentors, progress, chatRooms] = await Promise.all([
      client.from('mentor_assignments').select('id,mentor_user_id,simulation_id,group_id,participant_user_id'),
      client.from('mentoring_requests').select('id,assignment_id,author_user_id,title,status,created_at,updated_at').order('created_at', { ascending: false }),
      client.from('mentoring_messages').select('id,request_id,author_user_id,body,created_at').order('created_at'),
      client.from('mentor_profiles').select('user_id,name,source,company_id,expertise,bio'),
      this.getMentorProgress(),
      includeAdminRooms ? this.getAdminChatRooms() : Promise.resolve([]),
    ]);
    if (assignments.error?.code === '42703') {
      const fallback = await client.from('mentor_assignments').select('id,mentor_user_id,simulation_id,group_id');
      assignments.data = fallback.data;
      assignments.error = fallback.error;
    }
    for (const result of [assignments, requests, messages, mentors]) if (result.error) throw result.error;
    return { assignments: assignments.data || [], requests: requests.data || [], messages: messages.data || [], mentors: mentors.data || [], progress: progress || [], chatRooms: chatRooms || [], currentUserId: authenticatedUserId };
  },
  async getAdminChatRooms() {
    const { data, error } = await requireSupabase().rpc('admin_list_chat_rooms');
    if (['42501', '42883', 'PGRST202'].includes(error?.code)) return [];
    if (error) throw error;
    return data || [];
  },
  async getMentorProgress() {
    const { data, error } = await requireSupabase().rpc('mentor_list_participant_progress');
    if (['42501', '42883', 'PGRST202'].includes(error?.code)) return [];
    if (error) throw error;
    return data || [];
  },
  async getMentorSubmissionReviews() {
    const { data, error } = await requireSupabase().rpc('mentor_list_submission_reviews');
    if (error) throw error;
    return Promise.all((data || []).map(async (review) => {
      const files = [];
      for (const answer of Object.values(review.answers || {})) {
        if (!answer?.storagePath) continue;
        const result = await requireSupabase().storage.from('simulation-submissions').createSignedUrl(answer.storagePath, 3600);
        files.push({ name: answer.name || 'Lampiran', url: result.data?.signedUrl || null });
      }
      return { ...review, files };
    }));
  },
  async saveMentorReview(submissionId, score, feedback) {
    const { error } = await requireSupabase().rpc('mentor_review_submission', {
      p_submission_id: submissionId, p_score: Number(score), p_feedback: String(feedback || ''),
    });
    if (error) throw error;
  },
  async openMentoringRequest(assignmentId, title, body) {
    const { data, error } = await requireSupabase().rpc('open_mentoring_request', { p_assignment_id: assignmentId, p_title: title, p_body: body });
    if (error) throw error;
    return data;
  },
  async replyMentoringRequest(requestId, body, close = false) {
    const { error } = await requireSupabase().rpc('reply_mentoring_request', { p_request_id: requestId, p_body: body, p_close: close });
    if (error) throw error;
  },
  subscribeToMentoring(onChange) {
    if (!authenticatedUserId) return null;
    const channel = requireSupabase()
      .channel(`mentoring-${authenticatedUserId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'mentoring_messages',
      }, payload => onChange({ table: 'mentoring_messages', payload }))
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'mentoring_requests',
      }, payload => onChange({ table: 'mentoring_requests', payload }))
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`Mentoring realtime ${status.toLowerCase()}.`);
        }
      });
    return channel;
  },
  removeMentoringSubscription(channel) {
    if (channel) return requireSupabase().removeChannel(channel);
    return Promise.resolve();
  },
  subscribeToAppData(onChange) {
    if (!authenticatedUserId) return null;
    const tables = [
      'simulation_entitlements', 'simulation_attempts', 'simulation_submissions',
      'user_app_state', 'project_groups', 'mentor_assignments',
      'simulation_companies', 'simulations', 'simulation_tasks',
    ];
    let channel = requireSupabase().channel(`app-data-${authenticatedUserId}`);
    for (const table of tables) {
      channel = channel.on('postgres_changes', {
        event: '*', schema: 'public', table,
      }, payload => onChange({ table, payload }));
    }
    return channel.subscribe(status => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn(`App realtime ${status.toLowerCase()}.`);
      }
    });
  },
  removeAppDataSubscription(channel) {
    if (channel) return requireSupabase().removeChannel(channel);
    return Promise.resolve();
  },
  setAuthenticatedUserId(id) {
    if (authenticatedUserId !== id) clearTimeout(stateSaveTimer);
    authenticatedUserId = id || null;
  },
  async loadUserState() {
    if (!authenticatedUserId) return null;
    const { data, error } = await requireSupabase().from("user_app_state")
      .select("state").eq("user_id", authenticatedUserId).maybeSingle();
    if (error) throw error;
    return data?.state || null;
  },
  async getPersistedAttempts() {
    if (!authenticatedUserId) return new Map();
    const { data, error } = await requireSupabase().from("simulation_attempts")
      .select("id,status");
    if (error) throw error;
    return new Map((data || []).map((attempt) => [attempt.id, attempt.status]));
  },
  async getPersistedEntitlements() {
    if (!authenticatedUserId) return [];
    let { data, error } = await requireSupabase().from("simulation_entitlements")
      .select("simulation_id,status,project_mode,selected_role_id,group_id").eq("status", "active");
    if (error?.code === '42703') ({ data, error } = await requireSupabase().from('simulation_entitlements').select('simulation_id,status').eq('status','active'));
    if (error) throw error;
    return (data || []).map((entitlement) => ({
      simulationId: entitlement.simulation_id,
      status: entitlement.status,
      projectMode: entitlement.project_mode,
      selectedRoleId: entitlement.selected_role_id,
      groupId: entitlement.group_id,
    }));
  },
  async registerForWorkshop(simulationId, batchId) {
    const { data, error } = await requireSupabase().rpc('register_for_workshop', {
      p_simulation_id: simulationId,
      p_batch_id: batchId,
    });
    if (error) throw error;
    return data;
  },
  async getWorkshopRegistrations() {
    const { data, error } = await requireSupabase().rpc('admin_list_workshop_registrations');
    if (error) throw error;
    return data || [];
  },
  async reviewWorkshopRegistration(registrationId, decision, reason = '') {
    const { data, error } = await requireSupabase().rpc('admin_review_workshop_registration', {
      p_registration_id: registrationId, p_decision: decision, p_reason: reason || null,
    });
    if (error) throw error;
    return data;
  },
  async recordWorkshopAttendance(sessionId, userId, status, note = '') {
    const { data, error } = await requireSupabase().rpc('mentor_record_workshop_attendance', {
      p_session_id: sessionId, p_user_id: userId, p_status: status, p_note: note || null,
    });
    if (error) throw error;
    return data;
  },
  async getWorkshopRoster() {
    const { data, error } = await requireSupabase().rpc('mentor_list_workshop_roster');
    if (error) throw error;
    return data || [];
  },
  async getWorkshopBatches() {
    const { data, error } = await requireSupabase().from('workshop_batches')
      .select('id,simulation_id,name,start_date,end_date,capacity,group_required,status,workshop_sessions(id,batch_id,title,session_date,start_time,mode,meeting_url,mentor_user_id)')
      .order('start_date', { ascending: true });
    if (error) throw error;
    return data || [];
  },
  async getMyWorkshopSchedule() {
    const { data, error } = await requireSupabase().from('workshop_sessions')
      .select('id,batch_id,title,session_date,start_time,mode,meeting_url,workshop_batches!inner(name,simulation_id,start_date,end_date)')
      .order('session_date', { ascending: true }).order('start_time', { ascending: true });
    if (error) throw error;
    return (data || []).map((session) => ({ ...session, batch: session.workshop_batches }));
  },
  async saveWorkshopBatch(values) {
    const { data, error } = await requireSupabase().rpc('admin_save_workshop_batch', {
      p_id: values.id, p_simulation_id: values.simulationId, p_name: values.name,
      p_start_date: values.startDate, p_end_date: values.endDate, p_capacity: Number(values.capacity),
      p_group_required: Boolean(values.groupRequired), p_status: values.status || 'open',
    });
    if (error) throw error;
    return data;
  },
  async saveWorkshopSession(values) {
    const { data, error } = await requireSupabase().rpc('admin_save_workshop_session', {
      p_id: values.id, p_batch_id: values.batchId, p_title: values.title,
      p_session_date: values.sessionDate, p_start_time: values.startTime,
      p_mode: values.mode || 'Online', p_meeting_url: values.meetingUrl || null,
      p_mentor_user_id: values.mentorUserId || null,
    });
    if (error) throw error;
    return data;
  },
  async getBatchReports() {
    const { data, error } = await requireSupabase().rpc('admin_list_batch_reports');
    if (error) throw error;
    return data || [];
  },
  async generateBatchReport(batchId) {
    const { data, error } = await requireSupabase().rpc('admin_generate_batch_report', { p_batch_id: batchId });
    if (error) throw error;
    return data;
  },
  async saveUserState(state, userId = authenticatedUserId) {
    if (!userId) throw new Error("Sesi Supabase tidak terhubung.");
    const { error } = await requireSupabase().rpc("sync_my_simulation_state", { p_state: state });
    if (error) throw error;
  },
  scheduleUserStateSave(readState) {
    if (!authenticatedUserId) return;
    clearTimeout(stateSaveTimer);
    const userId = authenticatedUserId;
    stateSaveTimer = setTimeout(() => {
      const snapshot = structuredClone(readState());
      stateSavePromise = stateSavePromise.catch(() => {}).then(() => this.saveUserState(snapshot, userId));
      stateSavePromise.catch((error) => window.dispatchEvent(new CustomEvent("supabase-sync-error", { detail: error })));
    }, 450);
  },
  async flushUserState(readState) {
    if (!authenticatedUserId) return;
    clearTimeout(stateSaveTimer);
    const userId = authenticatedUserId;
    const snapshot = structuredClone(readState());
    stateSavePromise = stateSavePromise.catch(() => {}).then(() => this.saveUserState(snapshot, userId));
    await stateSavePromise;
  },
  async getCatalog() {
    const client = requireSupabase();
    const [companies, simulations, tasks] = await Promise.all([
      client.from("simulation_companies").select("id,name,definition").order("name"),
      client.from("simulations").select("id,company_id,role_name,title,price_idr,status,definition").in("status", ["ready", "soon"]).order("role_name"),
      client.from("simulation_tasks").select("id,simulation_id,sequence,title,definition").order("sequence"),
    ]);
    for (const result of [companies, simulations, tasks]) if (result.error) throw result.error;
    return { companies: companies.data, simulations: simulations.data, tasks: tasks.data };
  },
  async isCurrentUserAdmin() {
    const { data, error } = await requireSupabase().rpc("is_current_user_admin");
    if (error) throw error;
    return data === true;
  },
  async getAdminCatalog() {
    const client = requireSupabase();
    const [companies, simulations, tasks] = await Promise.all([
      client.from("simulation_companies").select("id,name,definition,updated_at").order("name"),
      client.from("simulations").select("id,company_id,role_name,title,price_idr,status,definition,updated_at").order("role_name"),
      client.from("simulation_tasks").select("id,simulation_id,sequence,title,definition,updated_at").order("sequence"),
    ]);
    for (const result of [companies, simulations, tasks]) if (result.error) throw result.error;
    return { companies: companies.data || [], simulations: simulations.data || [], tasks: tasks.data || [] };
  },
  async uploadSubmissionFile(file, attemptId, taskId, fieldId) {
    if (!authenticatedUserId) throw new Error("Sesi masuk tidak ditemukan. Silakan masuk kembali.");
    const cleanName = String(file.name || "upload")
      .normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-120);
    const path = `${authenticatedUserId}/${attemptId}/${taskId}/${fieldId}-${crypto.randomUUID()}-${cleanName}`;
    const { error } = await requireSupabase().storage.from("simulation-submissions").upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (error) throw error;
    return { name: file.name, size: file.size, type: file.type, storagePath: path };
  },
  async getSubmissionFileUrl(storagePath) {
    if (!authenticatedUserId || !String(storagePath || '').trim()) throw Error('File tidak tersedia untuk akun ini.');
    const { data, error } = await requireSupabase().storage.from('simulation-submissions').createSignedUrl(storagePath, 60);
    if (error) throw error;
    return data.signedUrl;
  },
  async getManualReviews() {
    const { data, error } = await requireSupabase().from("simulation_submissions")
      .select("attempt_id,task_id,review_status,manual_score,manual_feedback,reviewed_at")
      .in("review_status", ["pending", "reviewed"]);
    if (error) throw error;
    return data || [];
  },
  async saveAdminCompany(company) {
    const { error } = await requireSupabase().from("simulation_companies").upsert({
      id: company.id, name: company.name, definition: company.definition, updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  },
  async saveAdminSimulation(simulation, tasks) {
    const { error } = await requireSupabase().rpc("admin_save_simulation", {
      p_simulation: simulation,
      p_tasks: tasks,
    });
    if (error) throw error;
  },
  async archiveAdminSimulation(simulationId) {
    const { error } = await requireSupabase().from("simulations")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", simulationId);
    if (error) throw error;
  },
  async getSession() {
    const { data, error } = await requireSupabase().auth.getSession();
    if (error) throw error;
    return data.session;
  },
  async signUp({ name, email, password }) {
    const { data, error } = await requireSupabase().auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: name.trim() } },
    });
    if (error) throw error;
    return data;
  },
  async signIn({ email, password }) {
    const { data, error } = await requireSupabase().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    return data;
  },
  async signOut() {
    const { error } = await requireSupabase().auth.signOut();
    if (error) throw error;
  },
};
