import { esc } from '../utils/helpers.js';
import { getSimulation } from '../data/catalog.js';
import { A, ico } from '../components/ui.js';

function formatTime(value) {
  return value ? new Date(value).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
}

export function ChatPage(data, requestId = null, isMentor = false, isAdmin = false) {
  if (!data) return '<section class="container page-pad"><h1>Memuat chat…</h1></section>';
  const { assignments = [], requests = [], messages = [], mentors = [], progress = [], chatRooms = [], currentUserId } = data;
  const roomFor = assignment => chatRooms.find(room => room.assignment_id === assignment?.id);
  const visible = assignments.filter(item => isAdmin || (isMentor ? item.mentor_user_id === currentUserId : (!item.participant_user_id || item.participant_user_id === currentUserId)));
  const visibleIds = new Set(visible.map(item => item.id));
  const threads = requests.filter(item => visibleIds.has(item.assignment_id));
  const activeRequest = threads.find(item => item.id === requestId) || (!requestId ? threads[0] : null);
  const activeAssignment = activeRequest ? visible.find(item => item.id === activeRequest.assignment_id) : visible.find(item => item.id === requestId) || visible[0] || null;
  const activeRoom = roomFor(activeAssignment);
  const activeMentor = mentors.find(item => item.user_id === activeAssignment?.mentor_user_id);
  const activeMessages = activeRequest ? messages.filter(item => item.request_id === activeRequest.id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) : [];
  const participantLabel = assignment => progress.find(row => row.assignment_id === assignment?.id)?.participant_email || (isMentor ? 'Peserta proyek' : activeMentor?.name || 'Mentor proyek');
  const roomTitle = assignment => {
    const room = roomFor(assignment);
    if (isAdmin) return room?.room_name || 'Ruang peserta';
    if (isMentor) return participantLabel(assignment);
    return mentors.find(item => item.user_id === assignment?.mentor_user_id)?.name || 'Mentor proyek';
  };
  const sidebar = threads.map(thread => {
    const assignment = visible.find(item => item.id === thread.assignment_id);
    const room = roomFor(assignment);
    const last = messages.filter(item => item.request_id === thread.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
    const selected = activeRequest?.id === thread.id;
    return `<a class="chat-thread-item ${selected ? 'is-active' : ''}" href="#/chat/${encodeURIComponent(thread.id)}"><span class="chat-avatar">${ico(room?.room_type === 'group' ? 'users' : isMentor ? 'user' : 'briefcase')}</span><span class="chat-thread-copy"><b>${esc(roomTitle(assignment))}</b><small>${esc(getSimulation(assignment?.simulation_id)?.role || assignment?.simulation_id || 'Simulasi')}${room?.room_type === 'group' ? ` · ${room.member_count}/${room.required_members} anggota` : ''}</small><span>${esc(last?.body || thread.title)}</span></span><time>${formatTime(last?.created_at || thread.created_at)}</time></a>`;
  }).join('');
  const newChatForm = !isAdmin && visible.length ? `<form id="mentoring-request-form" class="chat-new-form form-stack"><div class="chat-form-title"><b>Mulai percakapan baru</b><small>${activeRoom?.room_type === 'group' ? 'Pesan masuk ke seluruh anggota kelompok dan mentor.' : 'Pesan masuk langsung ke mentor.'}</small></div><label class="work-field"><span>${isMentor ? 'Peserta / proyek' : 'Mentor proyek'}</span><select name="assignmentId" required>${visible.map(item => `<option value="${esc(item.id)}"${item.id === activeAssignment?.id ? ' selected' : ''}>${esc(roomFor(item)?.room_name || getSimulation(item.simulation_id)?.caseName || item.simulation_id)} · ${esc(isMentor ? participantLabel(item) : mentors.find(m => m.user_id === item.mentor_user_id)?.name || 'Mentor')}</option>`).join('')}</select></label><label class="work-field"><span>Topik</span><input name="title" minlength="5" maxlength="160" required placeholder="Contoh: Tinjau progres tugas berikutnya"></label><label class="work-field"><span>Pesan pertama</span><textarea name="body" rows="3" maxlength="4000" required placeholder="Tulis pesan yang ingin dikirim..."></textarea></label><button class="btn btn-primary" type="submit">${ico('arrow')} Kirim pesan</button></form>` : '';
  const emptyState = visible.length ? `${ico('message')}<h2>Pilih percakapan</h2><p>Pilih chat di sebelah kiri atau mulai percakapan baru.</p>` : `${ico('clock')}<h2>Menunggu penempatan mentor</h2><p>Chat akan tersedia setelah admin menempatkan mentor pada simulasi yang aktif.</p>${!isMentor && !isAdmin ? A('progress', 'Lihat progres', 'light') : ''}`;
  const headerMeta = activeRoom?.room_type === 'group' ? `Ruang kelompok · ${activeRoom.member_count}/${activeRoom.required_members} anggota · Mentor ${activeRoom.mentor_name || 'ditugaskan'}` : isAdmin ? `Peserta individu · Mentor ${activeRoom?.mentor_name || 'ditugaskan'}` : 'Ruang percakapan langsung';
  const conversation = activeAssignment ? `<header class="chat-conversation-head"><span class="chat-avatar chat-avatar-large">${ico(activeRoom?.room_type === 'group' ? 'users' : isMentor ? 'user' : 'briefcase')}</span><div><h2>${esc(roomTitle(activeAssignment))}</h2><small>${esc(getSimulation(activeAssignment.simulation_id)?.caseName || activeAssignment.simulation_id || 'Simulasi')} · ${esc(headerMeta)}</small></div></header>${activeRequest ? `<div class="chat-messages" aria-live="polite">${activeMessages.map(message => `<div class="chat-bubble ${message.author_user_id === currentUserId ? 'is-self' : ''}"><p>${esc(message.body)}</p><time>${formatTime(message.created_at)}</time></div>`).join('') || '<p class="chat-empty-message">Belum ada balasan di percakapan ini.</p>'}</div>${!isAdmin && activeRequest.status !== 'closed' ? `<form class="mentoring-reply-form chat-composer" data-request="${esc(activeRequest.id)}"><textarea name="body" rows="1" maxlength="4000" required placeholder="Ketik pesan..."></textarea><label class="chat-close-option"><input type="checkbox" name="close"> Tutup diskusi setelah mengirim</label><button class="btn btn-primary" type="submit">${ico('arrow')} Kirim</button></form>` : isAdmin ? '<div class="chat-closed">Mode admin: pantau percakapan tanpa mengirim pesan.</div>' : '<div class="chat-closed">Percakapan ini sudah ditutup.</div>'}` : `<div class="chat-welcome"><h2>Ruang chat siap digunakan</h2><p>Belum ada pesan. Gunakan formulir di sebelah kiri untuk memulai percakapan.</p></div>`}` : `<div class="chat-welcome">${emptyState}</div>`;
  return `<section class="container page-pad chat-page"><div class="chat-page-top"><div><div class="eyebrow">KOMUNIKASI</div><h1 class="page-title">${isAdmin ? 'Ruang chat' : `Chat ${isMentor ? 'mentor' : 'proyek'}`}</h1><p class="page-intro">${isAdmin ? 'Pantau ruang chat yang dipilih dari Admin Studio.' : isMentor ? 'Percakapan langsung dengan peserta yang kamu dampingi.' : activeRoom?.room_type === 'group' ? 'Satu ruang bersama untuk anggota kelompok dan mentor.' : 'Percakapan langsung dengan mentor yang ditugaskan untukmu.'}</p></div>${A(isAdmin ? 'admin-chat' : isMentor ? 'mentor' : 'progress', isAdmin ? 'Ganti ruang' : isMentor ? 'Ruang mentor' : 'Lihat progres', 'light')}</div><div class="chat-shell"><aside class="chat-sidebar"><div class="chat-sidebar-head"><div><b>Percakapan</b><small>${threads.length} chat aktif</small></div><span class="realtime-status">● realtime</span></div><div class="chat-thread-list">${sidebar || '<p class="chat-sidebar-empty">Belum ada percakapan.</p>'}</div>${newChatForm}</aside><main class="chat-conversation">${conversation}</main></div></section>`;
}
