// Pemeriksaan dasar prototipe, bukan pengganti tinjauan kode oleh mentor.
export function frontendProjectIssues(taskId, answers = {}) {
  if (!['frontend-bangun', 'frontend-interaksi'].includes(taskId)) return [];
  const html = String(answers.html || '');
  const css = String(answers.css || '');
  const javascript = String(answers.javascript || '');
  const issues = [];
  for (const [pattern, label] of [[/<form\b/i, 'formulir pencarian'], [/<label\b/i, 'label input'], [/<input\b/i, 'input pencarian'], [/<button\b/i, 'tombol aksi']]) {
    if (!pattern.test(html)) issues.push(`Tambahkan ${label} pada HTML.`);
  }
  if (!/@media\b/i.test(css)) issues.push('Tambahkan aturan @media untuk tampilan responsif pada CSS.');
  if (taskId === 'frontend-interaksi') {
    if (!/addEventListener\s*\(|\.on(?:submit|click|change)\s*=/i.test(javascript)) issues.push('Tambahkan penanganan interaksi pengguna pada JavaScript.');
    if (!/\.filter\s*\(|for\s*\(|forEach\s*\(/i.test(javascript)) issues.push('Gunakan data contoh untuk memilih ruang yang sesuai.');
    if (!/textContent|innerHTML|replaceChildren|appendChild|insertAdjacentHTML/i.test(javascript)) issues.push('Tampilkan hasil atau konfirmasi pada halaman.');
  }
  return issues;
}
