import { A, ico } from '../components/ui.js';
import { esc } from '../utils/helpers.js';
import { getSimulation } from '../data/catalog.js';

export function AdminChatPage(data) {
  const rooms = data?.chatRooms || [];
  if (!data) return '<section class="container page-pad"><h1>Memuat ruang chat…</h1></section>';
  const simulations = [...new Map(rooms.map(room => [room.simulation_id, room])).values()];
  const cards = rooms.map(room => {
    const groupLabel = room.room_type === 'group'
      ? `Kelompok · ${room.member_count}/${room.required_members} anggota`
      : 'Peserta individu';
    return `<article class="content-panel admin-chat-room-card" data-chat-room-simulation="${esc(room.simulation_id)}"><div class="admin-chat-room-icon">${ico(room.room_type === 'group' ? 'users' : 'user')}</div><div class="admin-chat-room-main"><span class="eyebrow">${esc(getSimulation(room.simulation_id)?.role || room.simulation_id)}</span><h3>${esc(room.room_name || 'Ruang peserta')}</h3><p>${esc(groupLabel)} · Mentor ${esc(room.mentor_name || 'Belum diketahui')}</p></div><span class="pill ${room.room_ready ? 'pill-green' : 'pill-soft'}">${room.room_ready ? 'Siap dibuka' : 'Belum lengkap'}</span><a class="btn btn-light btn-sm" href="#/chat/${encodeURIComponent(room.assignment_id)}">Buka chat</a></article>`;
  }).join('');
  return `<section class="container page-pad admin-page"><div class="breadcrumbs"><a href="#/admin">Admin Studio</a><span> / Chat</span></div><header class="admin-header"><div><div class="eyebrow">ADMIN STUDIO</div><h1>Pilih ruang chat</h1><p>Pilih simulasi, lalu buka percakapan peserta individu atau kelompok dengan mentor yang sudah diarahkan.</p></div>${A('admin', `${ico('arrow')} Kembali ke Admin Studio`, 'light')}</header><section class="content-panel admin-chat-filter"><label class="work-field"><span>Simulasi</span><select data-admin-chat-simulation><option value="">Semua simulasi</option>${simulations.map(room => `<option value="${esc(room.simulation_id)}">${esc(getSimulation(room.simulation_id)?.role || room.simulation_id)}</option>`).join('')}</select></label></section><div class="admin-chat-room-list">${cards || '<section class="content-panel admin-history-empty"><b>Belum ada ruang chat</b><span>Ruang muncul setelah mentor ditugaskan ke peserta atau kelompok.</span></section>'}</div></section>`;
}
