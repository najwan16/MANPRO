import { esc } from '../utils/helpers.js';
import { getSimulation } from '../data/catalog.js';

export function AdminMentorsPage(data, catalog) {
  if (!data) return '<section class="container page-pad"><h1>Memuat mentor…</h1></section>';
  const companies = catalog?.companies || [];
  const pending = (data.enrollments || []).filter(item => !item.mentor_user_id);
  const pendingGroups = (data.groupCandidates || []).filter(item => !item.mentor_user_id && item.member_count >= item.required_members);
  return `<section class="container page-pad admin-page"><div class="breadcrumbs"><a href="#/admin">Admin Studio</a><span> / Mentor</span></div>
    <div class="eyebrow">ADMIN STUDIO</div><h1 class="page-title">Pengelolaan mentor</h1>
    <p class="page-intro">Tinjau peserta dengan akses proyek yang aktif, lalu tentukan mentor untuk mendampingi pengerjaannya.</p>
    <section class="content-panel"><h2>Peserta menunggu mentor ${pending.length ? `<span class="pill pill-blue">${pending.length}</span>` : ''}</h2>
      <p>Daftar ini muncul setelah akses proyek diaktifkan. Checkout saat ini merupakan demonstrasi, sehingga daftar ini belum menjadi bukti pembayaran.</p>
      ${pending.length ? pending.map(item => `<form id="admin-frontend-assignment-form" class="mentor-enrollment-row"><input type="hidden" name="participantUserId" value="${esc(item.participant_user_id)}"><input type="hidden" name="simulationId" value="${esc(item.simulation_id)}"><div><b>${esc(item.participant_email)}</b><small>${esc(item.simulation_title || item.simulation_id)} · ${new Date(item.activated_at).toLocaleDateString('id-ID')}</small></div><select name="mentorId" required aria-label="Pilih mentor untuk ${esc(item.participant_email)} pada ${esc(item.simulation_title || item.simulation_id)}"><option value="">Pilih mentor</option>${data.mentors.map(mentor => `<option value="${esc(mentor.user_id)}">${esc(mentor.name)}</option>`).join('')}</select><button class="btn btn-primary" type="submit">Tugaskan mentor</button></form>`).join('') : '<p>Belum ada peserta yang menunggu penugasan.</p>'}
    </section>
    <section class="content-panel"><h2>Kelompok lengkap menunggu mentor ${pendingGroups.length ? `<span class="pill pill-blue">${pendingGroups.length}</span>` : ''}</h2>
      <p>Setelah seluruh role terisi, pilih mentor untuk membuka proyek dan ruang chat kelompok.</p>
      ${pendingGroups.length ? pendingGroups.map(item => `<form id="admin-mentor-assignment-form" class="mentor-enrollment-row"><input type="hidden" name="groupId" value="${esc(item.group_id)}"><input type="hidden" name="simulationId" value="${esc(item.simulation_id)}"><div><b>${esc(item.group_name)}</b><small>${esc(item.simulation_title || item.simulation_id)} · ${item.member_count}/${item.required_members} anggota · Menunggu assignment mentor</small></div><select name="mentorId" required aria-label="Pilih mentor untuk ${esc(item.group_name)}"><option value="">Pilih mentor</option>${data.mentors.map(mentor => `<option value="${esc(mentor.user_id)}">${esc(mentor.name)}</option>`).join('')}</select><button class="btn btn-primary" type="submit">Tugaskan mentor</button></form>`).join('') : '<p>Belum ada kelompok lengkap yang menunggu penugasan.</p>'}
    </section>
    <div class="group-forms"><form id="admin-mentor-form" class="content-panel form-stack"><h2>Tambahkan mentor</h2><p>Mentor perlu membuat akun dan memverifikasi email terlebih dahulu.</p>
      <label class="work-field"><span>Email akun mentor</span><input type="email" name="email" required></label>
      <label class="work-field"><span>Nama</span><input name="name" required></label>
      <label class="work-field"><span>Asal</span><select name="source"><option value="simagang">SiMagang</option><option value="company">Perusahaan</option></select></label>
      <label class="work-field"><span>Perusahaan (jika mentor perusahaan)</span><select name="companyId"><option value="">Pilih perusahaan</option>${companies.map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('')}</select></label>
      <label class="work-field"><span>Keahlian</span><input name="expertise"></label>
      <label class="work-field"><span>Bio singkat</span><textarea name="bio" rows="3"></textarea></label>
      <button class="btn btn-primary" type="submit">Simpan mentor</button></form></div>
    <h2>Mentor dan penugasan</h2><div class="group-role-grid">${data.mentors.map(item => `<article class="content-panel"><h3>${esc(item.name)}</h3><p>${esc(item.expertise || 'Keahlian belum diisi')} · ${item.source === 'company' ? 'Perusahaan' : 'SiMagang'}</p><p>${esc(item.bio || '')}</p><small>${(data.enrollments || []).filter(enrollment => enrollment.mentor_user_id === item.user_id).map(enrollment => `${enrollment.participant_email} · ${enrollment.simulation_title || enrollment.simulation_id}`).join(', ') || data.assignments.filter(assignment => assignment.mentor_user_id === item.user_id).map(assignment => getSimulation(assignment.simulation_id)?.title || assignment.simulation_id).join(', ') || 'Belum ditugaskan'}</small></article>`).join('')}</div></section>`;
}
