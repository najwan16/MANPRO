import { getEnabledSimulations, getCompany } from "../data/catalog.js";
import { productCard } from "./home.js";
import { ico } from "../components/ui.js";
import { esc } from "../utils/helpers.js";
import { projectType } from '../data/projectModel.js';

const catalogCategory = (p) => p.category || "Lainnya";

export function ExplorePage(filters) {
  const simulations = getEnabledSimulations();
  const categories = [...new Set(simulations.map(catalogCategory))].sort((a, b) => a.localeCompare(b, "id"));
  const companies = [...new Set(simulations.map(item => item.company))];
  return `<section class="container page-pad explore-page"><div class="eyebrow">PILIH PROYEK UNTUK DIKERJAKAN</div><h1 class="page-title">Eksplorasi</h1><p class="page-intro">Temukan pekerjaan yang ingin kamu pelajari, pahami studi kasusnya, lalu kerjakan proyeknya secara bertahap.</p><div class="filter-panel explore-filters"><label class="search-wrap">${ico("search")}<input id="catalog-search" type="search" placeholder="Cari posisi atau perusahaan..." value="${esc(filters.search)}" aria-label="Cari posisi atau perusahaan" /></label><label class="select-wrap">Bidang <select id="catalog-category"><option value="all">Semua</option>${categories.map((category) => `<option value="${esc(category)}" ${filters.category === category ? "selected" : ""}>${esc(category)}</option>`).join("")}</select></label><label class="select-wrap">Perusahaan <select id="catalog-company"><option value="all">Semua</option>${companies.map(id => `<option value="${esc(id)}" ${filters.company === id ? 'selected' : ''}>${esc(getCompany(id)?.name || id)}</option>`).join('')}</select></label><label class="select-wrap">Jenis proyek <select id="catalog-project-type"><option value="all">Semua</option><option value="individual" ${filters.projectType === 'individual' ? 'selected' : ''}>Individu</option><option value="group" ${filters.projectType === 'group' ? 'selected' : ''}>Kelompok</option></select></label></div><div id="catalog-container" aria-live="polite"></div></section>`;
}

export function renderCatalogList(filters) {
  const c = document.getElementById("catalog-container");
  if (!c) return;
  const query = filters.search.toLowerCase().trim();
  const list = getEnabledSimulations().filter(
    (p) =>
      (filters.category === "all" || catalogCategory(p) === filters.category) &&
      (filters.company === 'all' || !filters.company || p.company === filters.company) &&
      (filters.projectType === 'all' || !filters.projectType || projectType(p) === filters.projectType) &&
      [p.role, getCompany(p.company)?.name || "Perusahaan simulasi"]
        .join(" ")
        .toLowerCase()
        .includes(query)
  );
  c.innerHTML = `<div class="list-meta">${list.length} simulasi ditemukan</div>${list.length ? `<div class="cards-grid">${list.map(productCard).join("")}</div>` : `<div class="empty-state">${ico("search")}<h3>Simulasi tidak ditemukan.</h3><p>Coba gunakan kata kunci atau kategori lainnya.</p><button class="btn btn-light" data-act="reset-filter">Hapus filter</button></div>`}`;
}
