import { esc } from '../utils/helpers.js';
import { getSimulation } from '../data/catalog.js';
import { A, ico } from '../components/ui.js';

function formatTime(value) {
  return value ? new Date(value).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
}

export function ChatPage(data, requestId = null, isMentor = false) {
  if (!data) return '<section class="container page-pad"><h1>Memuat chat…</h1></section>';
  const { assignments = [], requests = [], messages = [], mentors = [], progress = [], currentUserId } = data;
  const visible = assignments.filter(item => isMentor
    ? item.mentor_user_id === currentUserId
    : (!item.participant_user_id || item.participant_user_id === currentUserId));
  const visibleIds = new Set(visible.map(item => item.id));
  const threads = requests.filter(item => visibleIds.has(item.assignment_id));
  const activeRequest = threads.find(item => item.id === requestId) || threads[0] || null;
  const activeAssignment = activeRequest ? visible.find(item => item.id === activeRequest.assignment_id) : null;
  const activeMentor = mentors.find(item => item.user_id === activeAssignment?.mentor_user_id);
  const activeMessages = activeRequest ? messages.filter(item => item.request_id === activeRequest.id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) : [];
  const participantLabel = (assignment) => {
    const item = progress.find(row => row.assignment_id === assignment.id);
    return item?.participant_email || (isMentor ? 'Peserta proyek' : activeMentor?.name || 'Mentor proyek');
  };
  const sidebar = threads.map(thread => {
    const assignment = visible.find(item => item.id === thread.assignment_id);
    const last = messages.filter(item => item.request_id === thread.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
    const selected = activeRequest?.id === thread.id;
    return `<a class="chat-thread-item ${selected ? 'is-active' : ''}" href="#/chat/${encodeURIComponent(thread.id)}"><span class="chat-avatar">${ico(isMentor ? 'user' : 'briefcase')}</span><span class="chat-thread-copy"><b>${esc(isMentor ? participantLabel(assignment) : (mentors.find(item => item.user_id === assignment?.mentor_user_id)?.name || 'Mentor proyek'))}</b><small>${esc(getSimulation(assignment?.simulation_id)?.role || assignment?.simulation_id || 'Simulasi')}</small><span>${esc(last?.body || thread.title)}</span></span><time>${formatTime(last?.created_at || thread.created_at)}</time></a>`;
  }).join('');
  const newChatForm = visible.length ? `<form id="mentoring-request-form" class="chat-new-form form-stack"><div class="chat-form-title"><b>Mulai percakapan baru</b><small>Pilih proyek lalu kirim topik pertama.</small></div><label class="work-field"><span>${isMentor ? 'Peserta / proyek' : 'Mentor proyek'}</span><select name="assignmentId" required>${visible.map(item => `<option value="${esc(item.id)}">${esc(getSimulation(item.simulation_id)?.caseName || item.simulation_id)} · ${esc(isMentor ? participantLabel(item) : mentors.find(m => m.user_id === item.mentor_user_id)?.name || 'Mentor')}</option>`).join('')}</select></label><label class="work-field"><span>Topik</span><input name="title" minlength="5" maxlength="160" required placeholder="Contoh: Tinjau progres tugas berikutnya"></label><label class="work-field"><span>Pesan pertama</span><textarea name="body" rows="3" maxlength="4000" required placeholder="Tulis pesan yang ingin dikirim..."></textarea></label><button class="btn btn-primary" type="submit">${ico('arrow')} Kirim pesan</button></form>` : '';
  const emptyState = visible.length ? `${ico('message')}<h2>Pilih percakapan</h2><p>Pilih chat di sebelah kiri atau mulai percakapan baru untuk berdiskusi.</p>` : `${ico('clock')}<h2>Menunggu penempatan mentor</h2><p>Chat akan tersedia setelah admin menempatkan mentor pada simulasi yang aktif.</p>${!isMentor ? A('progress', 'Lihat progres', 'light') : ''}`;
  const headerName = isMentor ? participantLabel(activeAssignment) : (activeMentor?.name || 'Mentor proyek');
  const conversation = activeRequest ? `<header class="chat-conversation-head"><span class="chat-avatar chat-avatar-large">${ico(isMentor ? 'user' : 'briefcase')}</span><div><h2>${esc(headerName)}</h2><small>${esc(getSimulation(activeAssignment?.simulation_id)?.caseName || activeAssignment?.simulation_id || 'Simulasi')} · <span class="realtime-status">● online realtime</span></small></div></header><div class="chat-messages" aria-live="polite">${activeMessages.map(message => `<div class="chat-bubble ${message.author_user_id === currentUserId ? 'is-self' : ''}"><p>${esc(message.body)}</p><time>${formatTime(message.created_at)}</time></div>`).join('') || '<p class="chat-empty-message">Belum ada balasan di percakapan ini.</p>'}</div>${activeRequest.status !== 'closed' ? `<form class="mentoring-reply-form chat-composer" data-request="${esc(activeRequest.id)}"><textarea name="body" rows="1" maxlength="4000" required placeholder="Ketik pesan..."></textarea><label class="chat-close-option"><input type="checkbox" name="close"> Tutup diskusi setelah mengirim</label><button class="btn btn-primary" type="submit">${ico('arrow')} Kirim</button></form>` : '<div class="chat-closed">Percakapan ini sudah ditutup.</div>'}` : `<div class="chat-welcome">${emptyState}</div>`;
  return `<section class="container page-pad chat-page"><div class="chat-page-top"><div><div class="eyebrow">KOMUNIKASI</div><h1 class="page-title">Chat ${isMentor ? 'mentor' : 'proyek'}</h1><p class="page-intro">Percakapan langsung dengan ${isMentor ? 'peserta yang kamu dampingi.' : 'mentor yang ditugaskan untukmu.'}</p></div>${A(isMentor ? 'mentor' : 'progress', isMentor ? 'Ruang mentor' : 'Lihat progres', 'light')}</div><div class="chat-shell"><aside class="chat-sidebar"><div class="chat-sidebar-head"><div><b>Percakapan</b><small>${threads.length} chat aktif</small></div><span class="realtime-status">● realtime</span></div><div class="chat-thread-list">${sidebar || '<p class="chat-sidebar-empty">Belum ada percakapan.</p>'}</div>${newChatForm}</aside><main class="chat-conversation">${conversation}</main></div></section>`;
}
