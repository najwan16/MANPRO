import { esc } from '../utils/helpers.js';
import { getSimulation, getCompany } from '../data/catalog.js';
import { A, ico } from '../components/ui.js';

export function MentoringPage(data, simulationId = null, isMentor = false) {
  if (!data) return '<section class="container page-pad"><h1>Memuat pendampingan…</h1></section>';
  const { assignments = [], requests = [], messages = [], mentors = [], progress = [], currentUserId } = data;
  const visible = assignments.filter(item =>
    (!simulationId || item.simulation_id === simulationId) &&
    (isMentor ? item.mentor_user_id === currentUserId : !item.participant_user_id || item.participant_user_id === currentUserId)
  );
  const assignedRequests = requests.filter(item => visible.some(assignment => assignment.id === item.assignment_id));
  const title = isMentor ? 'Ruang mentor' : 'Pendampingan proyek';
  const intro = isMentor
    ? 'Lihat perkembangan peserta yang kamu dampingi dan buka penilaian dari navigasi utama.'
    : 'Diskusikan keputusan desain, kendala teknis, dan hasil pekerjaan dengan mentormu.';
  const assignmentCards = visible.map(item => {
    const mentor = mentors.find(profile => profile.user_id === item.mentor_user_id);
    return `<article class="content-panel mentoring-assignment"><b>${esc(getSimulation(item.simulation_id)?.caseName || item.simulation_id)}</b><p>${esc(mentor?.name || 'Mentor')} · ${mentor?.source === 'company' ? 'Perusahaan' : 'SiMagang'}${mentor?.company_id ? ` · ${esc(getCompany(mentor.company_id)?.name || '')}` : ''}</p><small>${item.participant_user_id ? 'Pendampingan pribadi' : item.group_id ? 'Pendampingan kelompok' : 'Pendampingan proyek'}</small><div class="mentoring-assignment-status">${isMentor ? 'Pantau progres peserta dan berikan penilaian melalui menu Penilaian.' : 'Kirim pertanyaan dan terima arahan dari mentor.'}</div></article>`;
  }).join('');
  const progressCards = isMentor ? progress
    .filter(item => visible.some(assignment => assignment.id === item.assignment_id))
    .map(item => {
      const total = Number(item.total_tasks || 0);
      const completed = Number(item.completed_tasks || 0);
      const percent = total ? Math.min(100, Math.round((completed / total) * 100)) : 0;
      const status = item.attempt_status === 'completed' ? 'Selesai' : item.attempt_id ? 'Sedang berjalan' : 'Belum mulai';
      return `<article class="content-panel mentoring-progress-card"><div><span class="eyebrow">${esc(item.participant_email || item.participant_user_id || 'Peserta')}</span><h3>${esc(item.simulation_title || item.simulation_id)}</h3></div><span class="pill ${status === 'Selesai' ? 'pill-green' : 'pill-blue'}">${status}</span><div class="dashboard-progress-meta"><b>${completed} dari ${total} tugas selesai</b><span>${percent}%</span></div><div class="dashboard-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${completed}"><span style="width:${percent}%"></span></div><small>${item.last_activity ? `Aktivitas terakhir ${new Date(item.last_activity).toLocaleString('id-ID')}` : 'Belum ada aktivitas'}</small></article>`;
    }).join('') : '';
  const conversationForm = !isMentor && visible.length ? `<form id="mentoring-request-form" class="content-panel form-stack"><h2>Mulai percakapan</h2><p>Ceritakan tahap yang sedang dikerjakan dan pertanyaan spesifikmu.</p><label class="work-field"><span>Mentor proyek</span><select name="assignmentId" required>${visible.map(item => `<option value="${esc(item.id)}">${esc(getSimulation(item.simulation_id)?.caseName || item.simulation_id)} · ${esc(mentors.find(m => m.user_id === item.mentor_user_id)?.name || 'Mentor')}</option>`).join('')}</select></label><label class="work-field"><span>Topik</span><input name="title" minlength="5" maxlength="160" required placeholder="Contoh: Tinjau alur pencarian ruang"></label><label class="work-field"><span>Pesan untuk mentor</span><textarea name="body" rows="4" maxlength="4000" required placeholder="Jelaskan keputusanmu, apa yang sudah dicoba, dan bagian yang ingin didiskusikan."></textarea><small class="chat-hint">Pesan dikirim langsung ke ruang percakapan. Gunakan paragraf singkat agar mudah ditindaklanjuti.</small></label><button class="btn btn-primary" type="submit">Kirim pesan</button></form>` : '';
  const conversationSection = !isMentor ? `<h2>Percakapan proyek</h2><div class="mentoring-threads">${assignedRequests.map(request => {
    const assignment = visible.find(item => item.id === request.assignment_id);
    const thread = messages.filter(message => message.request_id === request.id);
    const status = request.status === 'open' ? 'Menunggu balasan mentor' : request.status === 'answered' ? 'Sudah dibalas' : 'Selesai';
    const canReply = request.author_user_id === currentUserId || assignment?.participant_user_id === currentUserId;
    return `<article class="content-panel mentoring-thread"><div class="mentoring-thread-head"><div><span class="pill pill-blue">${status}</span><h3>${esc(request.title)}</h3><small>${esc(getSimulation(assignment?.simulation_id)?.caseName || assignment?.simulation_id || 'Proyek')} · ${new Date(request.created_at).toLocaleString('id-ID')}</small></div></div><div class="mentoring-messages">${thread.map(message => `<div class="mentoring-message ${message.author_user_id === currentUserId ? 'message-self' : 'message-other'}"><b>${message.author_user_id === assignment?.mentor_user_id ? 'Mentor' : 'Peserta'}</b><p>${esc(message.body)}</p><small>${new Date(message.created_at).toLocaleString('id-ID')}</small></div>`).join('')}</div>${request.status !== 'closed' && canReply ? `<form class="mentoring-reply-form form-stack" data-request="${esc(request.id)}"><label class="work-field"><span>Balas mentor</span><textarea name="body" rows="3" maxlength="4000" required placeholder="Tulis balasan yang membantu langkah berikutnya."></textarea></label><label><input type="checkbox" name="close"> Tandai diskusi selesai setelah membalas</label><button class="btn btn-light" type="submit">Kirim balasan</button></form>` : ''}</article>`;
  }).join('') || '<div class="content-panel"><p>Belum ada percakapan. Mulai dengan menjelaskan tahap proyek yang sedang dikerjakan.</p></div>'}</div>` : '';
  const headerActions = isMentor
    ? A('mentor-reviews', 'Buka Penilaian Peserta', 'primary')
    : `<span class="realtime-status" role="status">● Chat realtime aktif</span><button type="button" class="btn btn-light" data-act="refresh-mentoring">${ico('refresh')} Perbarui percakapan</button>`;
  return `<section class="container page-pad mentoring-page"><div class="eyebrow">PENDAMPINGAN</div><div class="mentoring-title"><div><h1 class="page-title">${title}</h1><p class="page-intro">${intro}</p></div><div class="hero-cta">${headerActions}</div></div><h2>Proyek dan mentor</h2><div class="mentoring-assignments">${assignmentCards || `<div class="content-panel"><p>${isMentor ? 'Belum ada peserta yang ditugaskan.' : 'Admin sedang menyiapkan mentor untuk proyek ini. Kamu dapat mulai mengerjakan proyek dan kembali ke sini setelah penugasan selesai.'}</p>${!isMentor && simulationId ? A(`detail/${simulationId}`, 'Kembali ke proyek', 'light') : ''}</div>`}</div>${isMentor ? `<h2>Progres peserta</h2><div class="mentoring-progress-grid">${progressCards || '<div class="content-panel"><p>Belum ada progres peserta yang dapat ditampilkan.</p></div>'}</div>` : ''}${conversationForm}${conversationSection}</section>`;
}
