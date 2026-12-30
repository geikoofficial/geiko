'use strict';
/* Project Geiko - inti aplikasi, Produk, Persetujuan, dan Staff. Alamat server diisi di config.js, bukan di sini. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BAGIAN = {
  'Decision maker': ['Memutuskan formula Final', 'Menyetujui desain kemasan', 'Menetapkan HPP dan harga jual', 'Memutuskan tanggal launching'],
  'R&D': ['Mengevaluasi sampel F1 sampai F15', 'Mengumpulkan nilai reviewer', 'Menyusun catatan revisi', 'Mencatat produk kompetitor'],
  'Formulator': ['Menyusun komposisi', 'Menyesuaikan formula hasil revisi', 'Menandai bahan sensitif'],
  'Desain': ['Membuat label dan kemasan', 'Cek label sebelum cetak', 'Menyiapkan foto produk'],
  'Perizinan': ['Menyiapkan berkas BPOM', 'Mengurus sertifikat halal', 'Memantau masa berlaku izin'],
  'Operasional': ['Memesan sampel ke pabrik', 'Menyusun jadwal produksi', 'Menyiapkan stok awal'],
  'Advertising': ['Menyiapkan konten launching', 'Menyiapkan iklan', 'Menyiapkan toko online']
};
const SATUAN = ['persen', 'gram', 'kg', 'ml', 'tetes'];
const CHIP = { 'Draf': '', 'Direview': 'mid', 'Belum lolos': 'bad', 'Menunggu pengesahan': 'mid', 'Final': 'ok' };
const NILAI = [['visual', 'Visual'], ['tekstur', 'Tekstur'], ['aroma', 'Aroma'], ['performa', 'Performa']];
const IKON = {
  dashboard: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z', produk: 'M9 3h6v4l2 3v10H7V10l2-3zM7 14h10',
  persetujuan: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4', staff: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4 4-6 8-6s8 2 8 6',
  timeline: 'M4 6h9M8 12h10M6 18h8', jobdesk: 'M9 5h11M9 12h11M9 19h11M4 5h.1M4 12h.1M4 19h.1', mom: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3', kendala: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8v5M12 16v.1', kompetitor: 'M5 20V10M12 20V4M19 20v-7',
  mata: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', mataTutup: 'M3 3l18 18M10 5.200c.7-.1 1.300-.2 2-.2 4 0 7 2 10 7-.9 1.500-1.900 2.700-2.900 3.700M6.300 6.800C4.700 7.900 3.300 9.700 2 12c3 5 6 7 10 7 1.700 0 3.200-.4 4.600-1.100M10 10a3 3 0 0 0 4 4',
  suara: 'M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', bisu: 'M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5',
  keluar: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  menu: 'M4 7h16M4 12h16M4 17h16', lonceng: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', opsi: 'M5 12h.1M12 12h.1M19 12h.1',
  akun: 'M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6zM12 14v3', cek: 'M5 12l5 5L19 7', hapus: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', awas: 'M12 4l9 16H3zM12 10v4M12 17v.1', tutup: 'M6 6l12 12M18 6L6 18'
};
const ikon = (k, s = 20, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><path d="${IKON[k]}"/></svg>`;

let D = null;            // data dari server
let TOKEN = null;
let kotor = false;       // ada perubahan yang belum disimpan
let pilihF = {};         // nomor formula yang sedang dibuka, per jalur
let draf = null;         // isi form komposisi yang sedang diubah
let staffId = null;
let sibuk = false;
let ruteKini = '';
let diperbarui = null;   // kapan data terakhir diambil dari server

const simpanLokal = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* penyimpanan browser diblokir */ } };
const bacaLokal = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

/* ==================== TANGGAL DAN ANGKA ==================== */
const pad = (n) => String(n).padStart(2, '0');
const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const keTgl = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const tgl = (s, o) => s ? keTgl(s).toLocaleDateString('id-ID', o || { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const tglPanjang = (s) => tgl(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const waktu = (iso) => iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const jamKini = (d = new Date()) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
const selisih = (a, b) => Math.round((keTgl(b) - keTgl(a)) / 864e5);
const angka = (n, d = 4) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d });
const satuanTeks = (n, s) => s === 'persen' ? angka(n) + '%' : angka(n) + ' ' + s;

/* ==================== SERVER ==================== */
const kabar = (() => { let t; return (m, salah) => { const k = $('#kabar'); k.textContent = m; k.className = 'ada' + (salah ? ' salah' : ''); clearTimeout(t); t = setTimeout(() => { k.className = ''; }, salah ? 6000 : 3000); }; })();

async function kirim(aksi, data) {
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(GAS_URL) && !/^http:\/\/localhost/.test(GAS_URL)) throw new Error('Alamat server belum diisi di config.js.');
  const putus = new AbortController(), jam = setTimeout(() => putus.abort(), 60000);
  let r;
  try {
    const res = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aksi, token: TOKEN, data: data || {} }), signal: putus.signal });
    r = await res.json();
  } catch { throw new Error('Tidak bisa terhubung ke server. Periksa internet, lalu coba lagi.'); } finally { clearTimeout(jam); }
  if (!r.ok) { const e = new Error(r.pesan || 'Terjadi gangguan.'); e.kode = r.kode; throw e; }
  return r;
}

/** Menyimpan sesuatu ke server, lalu menggambar ulang dengan data terbaru. */
async function simpan(aksi, data, pesan, opsi = {}) {
  if (sibuk) return null;
  sibuk = true;
  $$('button').forEach((b) => { b.disabled = true; });
  try {
    const r = await kirim(aksi, data);
    if (r.hasil && r.hasil.token) { TOKEN = r.hasil.token; simpanLokal('geiko_token', TOKEN); }
    D = r.data; diperbarui = new Date();
    if (!opsi.tetapKotor) { kotor = false; draf = null; }
    if ($('#dlg').open) $('#dlg').close();
    if (opsi.lalu) opsi.lalu(r.hasil || {});
    gambar();
    if (pesan) kabar(pesan);
    return r.hasil || {};
  } catch (e) {
    if (e.kode === 'SESI') { keluar('Sesi berakhir. Silakan masuk lagi.'); return null; }
    kabar(e.message, true);
    return null;
  } finally {
    sibuk = false;
    $$('button').forEach((b) => { b.disabled = b.dataset.mati === '1'; });
  }
}

function keluar(pesan) {
  TOKEN = null; D = null; kotor = false; draf = null; staffId = null; pilihF = {}; M = null; jobSemua = null;
  simpanLokal('geiko_token', null);
  if ($('#dlg').open) $('#dlg').close();
  gambar();
  if (pesan) kabar(pesan);
}

/* ==================== DATA TURUNAN ==================== */
const cari = (t, id) => D[t].find((x) => x.id === id);
const nama = (s) => (s ? (s.sapaan ? s.sapaan + ' ' : '') + s.nama : 'Staff');
const urut = (a, b) => Number(a.urutan) - Number(b.urutan);
const jalurDari = (pid) => D.jalur.filter((j) => j.produkId === pid).sort(urut);
const formulaDari = (jid) => D.formula.filter((f) => f.jalurId === jid).sort((a, b) => a.no - b.no);
const akhirDari = (jid) => formulaDari(jid).pop();
const reviewDari = (fid) => D.review.filter((r) => r.formulaId === fid);
const suara = (f) => D.pengesahan.filter((x) => x.formulaId === f.id && x.diajukan === f.diajukan);
const rata = (r) => r.length ? r.reduce((a, x) => a + NILAI.reduce((s, [k]) => s + Number(x[k]), 0) / 4, 0) / r.length : null;
const bolehUbah = () => D.saya.akses !== 'Hanya melihat';
const admin = () => D.saya.akses === 'Admin';
const labelJ = (j) => { const p = cari('produk', j.produkId); return p.nama + (j.nama === 'Utama' ? '' : ' ' + j.nama); };
const menungguSaya = () => D.formula.filter((f) => f.status === 'Menunggu pengesahan' && f.pengesah.includes(D.saya.id) && !suara(f).some((x) => x.staffId === D.saya.id));

/* ==================== GAMBAR PRODUK ==================== */
const WARNA_AV = ['#2a5fc9', '#0f7266', '#b0432b', '#7a5200', '#8a3a6b', '#1d6b86', '#55606f'];
const av = (s) => { let h = 0; for (const c of s.id) h = (h * 31 + c.charCodeAt(0)) % 9973; return `<span class="av" aria-hidden="true" style="background:${WARNA_AV[h % 7]}">${esc((s.nama[0] || '?').toUpperCase())}</span>`; };
const muda = (w) => `color-mix(in srgb, ${esc(w)} 20%, #fff)`;
function botol(p) {
  const c = esc(p.warna), t = '#4fa3b0', g = (x, y, h) => `<image href="${GAMBAR.g}" x="${x}" y="${y}" width="${h * .75}" height="${h}"/>`;
  const b = {
    pompa: `<rect x="55" y="16" width="10" height="26" fill="${t}"/><path d="M34 12q0-6 6-6h30q6 0 6 6v5H46l-8 8q-6-4-4-13z" fill="${t}"/><rect x="44" y="38" width="32" height="16" rx="4" fill="${t}"/><rect x="22" y="52" width="76" height="122" rx="20" fill="#fff"/><path d="M22 122q20-16 40-4t36-6v42q0 20-20 20H42q-20 0-20-20z" fill="${c}"/>${g(46, 74, 36)}`,
    botol: `<rect x="42" y="10" width="36" height="32" rx="7" fill="${t}"/><path d="M30 64q0-18 16-22h28q16 4 16 22v92q0 18-18 18H48q-18 0-18-18z" fill="#fff"/><path d="M30 120q16-14 32-4t28-5v45q0 18-18 18H48q-18 0-18-18z" fill="${c}"/>${g(47, 68, 34)}`,
    tube: `<path d="M24 12h72l-10 134H34z" fill="#fff"/><path d="M30.500 98q16-14 32-4t27-5l-4 57H34z" fill="${c}"/><rect x="34" y="144" width="52" height="28" rx="7" fill="${t}"/>${g(46, 44, 36)}`,
    jar: `<rect x="16" y="62" width="88" height="34" rx="10" fill="${t}"/><path d="M20 98h80v52q0 22-22 22H42q-22 0-22-22z" fill="#fff"/><path d="M20 140q20-12 40-3t40-5v18q0 22-22 22H42q-22 0-22-22z" fill="${c}"/>${g(49, 103, 30)}`
  }[p.bentuk] || '';
  return `<svg viewBox="0 0 120 184" aria-hidden="true"><ellipse cx="60" cy="176" rx="44" ry="6" fill="#1c2c4c" opacity=".12"/>${b}</svg>`;
}
const gbr = (p, css = '') => `<div class="gbr" style="background:${muda(p.warna)};${css}">${botol(p)}</div>`;
const rel = (j, p) => { const fs = formulaDari(j.id), fin = fs.some((f) => f.status === 'Final'); return `<div class="lk" style="--w:${esc(p.warna)}" aria-hidden="true">${Array.from({ length: D.aturan.maksFormula }, (_, i) => `<i class="${fs[i] ? 'on' : ''}"></i>`).join('')}<i class="ak ${fin ? 'on' : ''}"></i></div>`; };
const chip = (t, k = CHIP[t] || '') => `<span class="chip ${k}">${esc(t)}</span>`;
const statusJ = (j) => { const f = akhirDari(j.id); return f ? (f.status === 'Final' ? 'Final' : `F${f.no} ${f.status.toLowerCase()}`) : 'Belum ada formula'; };
const chipJ = (j) => { const f = akhirDari(j.id); return chip(statusJ(j), f ? CHIP[f.status] : ''); };
const judul = (t, s, k = '') => `<div class="judul"><div><h1 class="sr">${t}</h1><p>${s}</p></div><div class="baris">${k}</div></div>`;
const kosong = (t, d, k = '', g = 'baca') => `<div class="kosong"><img src="${GAMBAR[g]}" alt=""><div><h3>${t}</h3><p>${d}</p>${k}</div></div>`;

/* ==================== HALAMAN ==================== */
function hProduk() {
  return judul('Produk', `${D.produk.length} produk. Klik formula untuk membuka F1 sampai Final.`, (admin() ? (D.produk.some((p) => p.contoh) ? '<button class="btn r" data-a="contohHapus">Hapus produk contoh</button>' : '<button class="btn" data-a="contohProduk">Isi produk contoh</button>') : '') + (bolehUbah() ? '<button class="btn p" data-a="produkForm">+ Tambah produk</button>' : ''))
    + `<section class="dua">${D.produk.slice().sort(urut).map((p) => `<article class="pr">${gbr(p)}<div><div class="baris antara"><div><h2 style="font-size:23px">${esc(p.nama)}</h2><span class="mut kecil">${esc(p.keterangan)}</span></div>${p.status === 'Dihentikan' ? chip('Dihentikan', 'bad') : ''}</div>
      ${p.varian ? `<span class="kecil"><span class="mut">Ukuran:</span> <strong>${esc(p.varian)}</strong></span>` : ''}
      ${jalurDari(p.id).map((j) => `<a class="jalur" href="#produk-${esc(p.id)}" data-buka="${esc(j.id)}"><span class="baris antara"><strong>${j.nama === 'Utama' ? 'Formula' : 'Formula ' + esc(j.nama)}</strong>${chipJ(j)}</span>${rel(j, p)}</a>`).join('')}
      ${bolehUbah() ? `<div class="baris"><button class="btn l" data-a="produkForm" data-id="${esc(p.id)}">Ubah</button><button class="btn l" data-a="jalurForm" data-p="${esc(p.id)}">+ Varian formula</button></div>` : ''}</div></article>`).join('')}</section>`;
}

function perubahan(f, lama) {
  if (!lama) return [];
  const k = (b) => b.nama.trim().toLowerCase(), hasil = [];
  f.bahan.forEach((b) => {
    const a = lama.bahan.find((x) => k(x) === k(b));
    if (!a) hasil.push(`${b.nama} ditambahkan ${satuanTeks(b.jumlah, b.satuan)}`);
    else if (a.satuan !== b.satuan) hasil.push(`${b.nama} dari ${satuanTeks(a.jumlah, a.satuan)} menjadi ${satuanTeks(b.jumlah, b.satuan)} (satuan berbeda)`);
    else if (a.jumlah !== b.jumlah) hasil.push(`${b.nama} ${b.jumlah > a.jumlah ? 'naik' : 'turun'} dari ${satuanTeks(a.jumlah, a.satuan)} ke ${satuanTeks(b.jumlah, b.satuan)}`);
  });
  lama.bahan.forEach((a) => { if (!f.bahan.some((b) => k(b) === k(a))) hasil.push(`${a.nama} dihapus`); });
  return hasil;
}
function totalTeks(bahan) {
  const t = {};
  bahan.forEach((b) => { const n = Number(String(b.jumlah).replace(',', '.')); if (n) t[b.satuan] = (t[b.satuan] || 0) + n; });
  return Object.entries(t).map(([s, n]) => satuanTeks(Math.round(n * 1e4) / 1e4, s)).join(' + ') || 'Belum diisi';
}
const setara = (b, f) => b.satuan === 'persen' && Number(f.batch) ? ` <span class="mut kecil" style="font-weight:500">${angka(Number(f.batch) * b.jumlah / 100, 3)} ${esc(f.batchSatuan)}</span>` : '';

function hDetail(p) {
  const js = jalurDari(p.id);
  if (!js.some((j) => j.id === pilihF._j)) pilihF._j = js[0].id;
  const j = cari('jalur', pilihF._j), fs = formulaDari(j.id), akhir = fs[fs.length - 1], maks = D.aturan.maksFormula;
  let n = pilihF[j.id]; if (n === undefined) n = akhir ? (akhir.status === 'Final' ? maks + 1 : akhir.no) : 1;
  const fin = fs.find((f) => f.status === 'Final');
  const f = n > maks ? fin : fs.find((x) => x.no === n);
  const kotak = (i, x, t) => `<button data-a="pilih" data-n="${i}" aria-pressed="${n === i}" class="${x ? 'ada' + (x.status === 'Final' ? ' fin' : x.status === 'Menunggu pengesahan' ? ' acc' : '') : ''}"><b>${i > maks ? 'Final' : 'F' + i}</b>${t ? `<span>${t}</span>` : ''}</button>`;
  const pendek = (d) => tgl(d, { day: 'numeric', month: 'short' });
  const tb = `<div class="f15">${Array.from({ length: maks }, (_, i) => { const x = fs[i]; return kotak(i + 1, x, x ? pendek(x.tglSerah || x.tglMinta) : ''); }).join('')}</div>${kotak(maks + 1, fin, fin ? pendek(fin.tglPutus) : 'Terkunci')}`;
  let isi;
  if (f) isi = f.status === 'Draf' && bolehUbah() && n <= maks ? formKomposisi(f, fs[f.no - 2]) : panelFormula(f, fs[f.no - 2], j);
  else if (n > maks) isi = kosong('Final belum terbuka', `Klik ACC sampel di F berapa pun yang sudah cocok, lalu disahkan ${D.aturan.jumlahPengesah} decision maker.`);
  else if (p.status === 'Dihentikan') isi = kosong('Produk sedang dihentikan', 'Lanjutkan produknya dulu untuk membuat formula baru.', '', 'tidur');
  else if (fin) isi = kosong(`F${n} tidak diperlukan`, `F${fin.no} sudah menjadi Final.`, '', 'senang');
  else if (n === (akhir ? akhir.no + 1 : 1) && (!akhir || akhir.status === 'Belum lolos')) isi = kosong(n === 1 ? 'Mulai dari F1' : `F${n} siap dibuat`, n === 1 ? 'Catat tanggal mulai, lalu isi raw material sampel pertama.' : `Raw material disalin dari F${n - 1}, jadi cukup ubah yang direvisi.`, bolehUbah() ? `<button class="btn p" data-a="formulaBuat">Buat F${n}</button>` : '');
  else isi = kosong(`F${n} belum dibuat`, `F${n} hanya dibuat kalau F${n - 1} belum lolos.`);
  const ringkas = `<span class="kecil">${fin ? `F${fin.no} sudah Final` : akhir ? `Sekarang di F${akhir.no}, ${akhir.status.toLowerCase()}` : 'Belum ada formula'}</span>`;
  return `<section class="pala" style="background:${muda(p.warna)}"><div class="baris" style="gap:22px;flex-wrap:nowrap">${gbr(p, 'background:none')}<div class="tumpuk" style="flex:1"><a href="#produk" style="font-weight:700;color:var(--ink)">Kembali ke produk</a><h1>${esc(p.nama)}</h1>${ringkas}<div class="baris">${js.length > 1 || js[0].nama !== 'Utama' ? js.map((x) => `<button class="btn ${x.id === j.id ? 'p' : ''}" data-a="jalur" data-id="${esc(x.id)}">${esc(x.nama)}</button>`).join('') : ''}${bolehUbah() && j.nama !== 'Utama' ? `<button class="btn" data-a="jalurForm" data-id="${esc(j.id)}" data-p="${esc(p.id)}">Ubah nama varian</button>` : ''}</div></div></div><div class="tahap">${tb}</div></section>
  <section class="detail"><div class="kartu tumpuk" style="gap:20px">${isi}</div><div class="tumpuk" style="gap:20px">${sampingFormula(f, j)}</div></section>${D.saya.bolehKomposisi && fs.some((x) => x.bahan.length) ? banding(fs) : ''}${pelengkap(p, j, f)}`;
}

function sampingFormula(f, j) {
  const A = D.aturan, r = f ? reviewDari(f.id) : [], nl = rata(r);
  const ck = (ok, t) => `<div class="cek ${ok ? 'ya' : ''}"><i>${ok ? ikon('cek', 14, 3.5) : ''}</i><span>${t}</span></div>`;
  const lolos = !!f && ['Menunggu pengesahan', 'Final'].includes(f.status);
  return `<div class="kartu" style="background:#fff3d8"><h2>Syarat menjadi Final</h2><div style="margin-top:8px">${ck(f && (f.totalPersen === null ? f.bahan.length || (!D.saya.bolehKomposisi && f.status !== 'Draf') : f.totalPersen === 100), 'Raw material lengkap')}${ck(f && f.tglSerah, 'Sampel diserahkan R&amp;D')}${ck(lolos, 'ACC sampel')}${ck(f && f.status === 'Final', `Disahkan ${A.jumlahPengesah} decision maker`)}</div>${f && f.status === 'Direview' ? `<p class="kecil" style="margin-top:8px">Review: ${r.length} dari ${A.minReview} yang disarankan${nl === null ? '' : `, nilai ${angka(nl, 1)}`}. ACC tetap bisa walaupun belum lengkap.</p>` : ''}</div>
  ${f && (f.status === 'Menunggu pengesahan' || f.status === 'Final') ? `<div class="kartu tumpuk"><h2>Pengesahan</h2>${f.pengesah.map((id) => { const s = cari('staff', id), v = suara(f).find((x) => x.staffId === id); return `<div class="baris antara"><strong>${esc(v ? v.nama : nama(s))}</strong>${v ? chip(v.keputusan, v.keputusan === 'Setuju' ? 'ok' : 'bad') : chip('Belum', '')}</div>`; }).join('')}<button class="btn l" data-a="cetak" data-id="${esc(f.id)}">Lembar pengesahan PDF</button></div>` : ''}`;
}

function tanggal4(f) {
  const x = (l, t, dari, wajib = 'Belum') => `<div><span class="kecil mut">${l}</span><strong>${tgl(t) || wajib}</strong>${t && dari ? `<span class="kecil">${selisih(dari, t)} hari</span>` : ''}</div>`;
  return `<div class="tgl">${x(f.no === 1 ? 'Mulai' : 'Revisi diminta', f.tglMinta)}${x('Diserahkan R&amp;D', f.tglSerah, f.tglMinta)}${x('Ke konsumen', f.tglKonsumen, f.tglSerah, 'Tidak diisi')}${x('Diputuskan', f.tglPutus, f.tglKonsumen || f.tglSerah)}</div>`;
}

function panelFormula(f, lama, j) {
  const ub = perubahan(f, lama), r = reviewDari(f.id), nl = rata(r), tim = bolehUbah(), lihat = D.saya.bolehKomposisi;
  const beda = (b) => { if (!lama) return false; const a = lama.bahan.find((x) => x.nama.trim().toLowerCase() === b.nama.trim().toLowerCase()); return !a || a.jumlah !== b.jumlah || a.satuan !== b.satuan; };
  let aksi = '';
  if (tim && f.status === 'Direview') aksi = `<button class="btn g" data-a="acc">ACC sampel F${f.no}</button><button class="btn r" data-a="putus">Belum lolos, revisi lagi</button><button class="btn l" data-a="konsumenForm">${f.tglKonsumen ? 'Ubah' : 'Isi'} tanggal ke konsumen</button>${r.length ? '' : '<button class="btn l" data-a="keDraf">Kembalikan ke draf</button>'}`;
  if (f.status === 'Menunggu pengesahan') aksi = '<a class="btn p" href="#persetujuan">Buka persetujuan</a>' + (tim ? '<button class="btn l" data-a="tarik">Batalkan ACC</button>' : '');
  if (tim && f.status === 'Belum lolos' && akhirDari(j.id).id === f.id) aksi = f.no < D.aturan.maksFormula ? `<button class="btn p" data-a="formulaBuat">Buat F${f.no + 1}</button>` : `<p><strong>F${f.no} belum lolos.</strong> Bahas dengan decision maker: ganti pabrik, buat varian formula baru, atau hentikan produk.</p>`;
  return `<div class="baris antara"><h2 style="font-size:28px">${esc(labelJ(j))} F${f.no}${f.pembuat ? `<br><span class="kecil mut" style="font-weight:500;letter-spacing:0">Dibuat oleh ${esc(nama(cari('staff', f.pembuat)))}</span>` : ''}</h2>${chip(f.status)}</div>${aksi ? `<div class="baris">${aksi}</div>` : ''}${tanggal4(f)}
  ${lihat ? `<div class="dua"><div class="tumpuk" style="gap:8px"><h3>Raw material</h3>${f.bahan.map((b) => `<div class="bhn ${beda(b) ? 'ubah' : ''}"><strong>${esc(b.nama)}</strong>${b.sensitif ? chip('Sensitif', 'bad') : ''}<b>${esc(satuanTeks(b.jumlah, b.satuan))}${setara(b, f)}</b>${b.fungsi ? `<span class="kecil mut" style="flex-basis:100%">${esc(b.fungsi)}</span>` : ''}</div>`).join('') || '<p class="mut">Belum diisi.</p>'}<div class="baris antara" style="padding:4px 16px"><strong>Total</strong><strong>${esc(totalTeks(f.bahan))}</strong></div></div>
  <div class="tumpuk" style="gap:16px">${lama ? `<div><h3>Yang direvisi dari F${lama.no}</h3><ul style="padding-left:20px;margin-top:6px">${ub.map((x) => `<li>${esc(x)}</li>`).join('') || '<li>Komposisi sama</li>'}</ul></div>` : ''}${f.alasan ? `<div><h3>${f.no === 1 ? 'Catatan awal' : 'Alasan revisi'}</h3><p style="white-space:pre-wrap">${esc(f.alasan)}</p></div>` : ''}${f.catatan ? `<div><h3>Catatan hasil</h3><p style="white-space:pre-wrap">${esc(f.catatan)}</p></div>` : ''}</div></div>` : '<p class="kosong">Komposisi hanya terlihat oleh tim dan decision maker.</p>'}
  <div class="tumpuk"><div class="baris antara"><h3>Review ${r.length ? `(${r.length})` : ''}</h3>${tim && f.status === 'Direview' ? '<div class="baris"><button class="btn l" data-a="tautanForm">Link review</button><button class="btn l" data-a="reviewForm">+ Tambah review</button></div>' : ''}</div>
  ${r.length ? `<div class="dua"><div class="tumpuk" style="gap:9px">${NILAI.map(([k, t]) => { const x = r.reduce((a, y) => a + Number(y[k]), 0) / r.length; return `<div class="nilai"><span>${t}</span><span><i style="width:${x * 10}%"></i></span><b>${angka(x, 1)}</b></div>`; }).join('')}<div class="baris antara"><strong>Rata-rata</strong><strong style="font-size:24px">${angka(nl, 1)}</strong></div></div>
  <div class="tumpuk" style="gap:8px">${r.map((x) => `<div class="bhn"><strong>${esc(x.reviewer)}</strong><span class="kecil mut">${tgl(x.tanggal)}</span><b>${angka(rata([x]), 1)}</b>${tim && f.status === 'Direview' ? `<button class="btn l" style="min-height:44px;padding:0 14px" data-a="reviewForm" data-id="${esc(x.id)}">Ubah</button>` : ''}${x.catatan ? `<span class="kecil" style="flex-basis:100%">${esc(x.catatan)}</span>` : ''}</div>`).join('')}</div></div>` : '<p class="mut">Belum ada review.</p>'}</div>`;
}

function barisRM(b = {}) {
  const lain = b.satuan && !SATUAN.includes(b.satuan);
  return `<div class="rm"><input class="in" data-k="nama" value="${esc(b.nama)}" placeholder="Nama raw material" aria-label="Nama raw material" maxlength="120"><input class="in" data-k="fungsi" value="${esc(b.fungsi)}" placeholder="Fungsi" aria-label="Fungsi" maxlength="120"><input class="in" data-k="jumlah" value="${esc(b.jumlah === undefined ? '' : String(b.jumlah).replace('.', ','))}" inputmode="decimal" placeholder="Jumlah" aria-label="Jumlah">${lain ? `<input class="in" data-k="satuan" value="${esc(b.satuan)}" aria-label="Satuan" maxlength="20">` : `<select class="in" data-k="satuan" aria-label="Satuan">${SATUAN.map((s) => `<option ${s === (b.satuan || 'persen') ? 'selected' : ''}>${s}</option>`).join('')}<option value="_lain">Satuan lain</option></select>`}<label title="Tandai bahan sensitif"><input type="checkbox" data-k="sensitif" ${b.sensitif ? 'checked' : ''} aria-label="Bahan sensitif">${ikon('awas', 19)}</label><button type="button" class="btn r mini" data-a="rmHapus" aria-label="Hapus baris">${ikon('hapus', 19)}</button></div>`;
}
function formKomposisi(f, lama) {
  const v = draf && draf.id === f.id ? draf : f;
  return `<form id="fk" class="tumpuk" style="gap:20px" data-id="${esc(f.id)}" data-diubah="${esc(v.diubah)}" novalidate><div class="baris antara"><h2 style="font-size:28px">F${f.no}</h2>${chip('Draf')}</div>
  <div class="kol"><label class="f">${f.no === 1 ? 'Tanggal mulai' : 'Tanggal revisi diminta'}<input class="in" type="date" name="tglMinta" value="${esc(v.tglMinta)}"></label><label class="f">Ukuran batch<input class="in" name="batch" inputmode="decimal" value="${esc(String(v.batch || '').replace('.', ','))}" placeholder="Contoh: 1000"></label><label class="f">Satuan batch<select class="in" name="batchSatuan">${['gram', 'kg', 'ml', 'liter'].map((s) => `<option ${s === v.batchSatuan ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label class="f">Dibuat oleh<select class="in" name="pembuat"><option value="">Belum dipilih</option>${D.staff.filter((s) => s.aktif || s.id === v.pembuat).map((s) => `<option value="${esc(s.id)}" ${s.id === v.pembuat ? 'selected' : ''}>${esc(nama(s))}</option>`).join('')}</select></label></div>
  <div class="tumpuk" style="gap:10px"><div><h3>Raw material</h3><p class="kecil mut">${lama ? `Disalin dari F${lama.no}. Ubah yang direvisi saja.` : 'Satu bahan per baris.'} Tanda segitiga menandai bahan sensitif.</p></div><div id="rmList" class="tumpuk" style="gap:10px">${(v.bahan.length ? v.bahan : [{}]).map(barisRM).join('')}</div><div class="baris antara"><button type="button" class="btn l" data-a="rmTambah">+ Tambah raw material</button><strong>Total: <span id="rmTotal">${esc(totalTeks(v.bahan))}</span></strong></div></div>
  <label class="f">${f.no === 1 ? 'Catatan awal' : 'Alasan revisi'}<textarea class="in" name="alasan" maxlength="1000" placeholder="${f.no === 1 ? 'Contoh: sampel pertama dari pabrik' : 'Contoh: aroma adas terlalu tajam, jadi dikurangi'}">${esc(v.alasan)}</textarea></label>
  <div class="baris"><button class="btn p">Simpan draf</button><button type="button" class="btn g" data-a="serahkan">Serahkan untuk direview</button></div></form>`;
}
function bacaKomposisi() {
  const fk = $('#fk'); if (!fk) return null;
  return { id: fk.dataset.id, diubah: fk.dataset.diubah, tglMinta: fk.tglMinta.value, batch: fk.batch.value.trim().replace(',', '.'), batchSatuan: fk.batchSatuan.value, alasan: fk.alasan.value, pembuat: fk.pembuat.value,
    bahan: $$('.rm', fk).map((r) => { const g = (k) => $(`[data-k=${k}]`, r); return { nama: g('nama').value.trim(), fungsi: g('fungsi').value.trim(), jumlah: g('jumlah').value.trim().replace(',', '.'), satuan: g('satuan').value.trim(), sensitif: g('sensitif').checked }; }) };
}
const bersih = (k) => ({ ...k, bahan: k.bahan.filter((b) => b.nama || b.jumlah || b.fungsi) });

function banding(fs) {
  const kunci = (b) => b.nama.trim().toLowerCase(), baris = new Map();
  fs.forEach((f) => f.bahan.forEach((b) => { if (!baris.has(kunci(b))) baris.set(kunci(b), b); }));
  const isi = (f, k) => f && f.bahan.find((b) => kunci(b) === k);
  const campur = [...baris.keys()].some((k) => new Set(fs.map((f) => isi(f, k)).filter(Boolean).map((b) => b.satuan)).size > 1);
  return `<section class="kartu tumpuk"><div><h2>Perbandingan ${fs.length > 1 ? `F1 sampai F${fs.length}` : 'formula'}</h2><p class="mut">Kotak kuning berarti berubah dari formula sebelumnya.${campur ? ' <strong>Ada bahan yang satuannya berbeda antar formula, jadi bandingkan dengan hati-hati.</strong>' : ''}</p></div><div class="gulir"><table class="t banding" style="min-width:${190 + fs.length * 92}px"><thead><tr><th scope="col">Raw material</th>${fs.map((f) => `<th scope="col">F${f.no}</th>`).join('')}</tr></thead><tbody>${[...baris].map(([k, b]) => `<tr><th scope="row">${esc(b.nama)}</th>${fs.map((f, i) => { const x = isi(f, k), a = i && isi(fs[i - 1], k); return `<td class="${i && JSON.stringify([x && x.jumlah, x && x.satuan]) !== JSON.stringify([a && a.jumlah, a && a.satuan]) ? 'ubah' : ''}">${x ? esc(satuanTeks(x.jumlah, x.satuan)) : 'Tidak ada'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}

function hPersetujuan() {
  const L = D.formula.filter((f) => f.status === 'Menunggu pengesahan').sort((a, b) => a.diajukan.localeCompare(b.diajukan));
  const log = D.pengesahan.slice().sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, 30);
  const F = D.formula.filter((f) => f.status === 'Final').sort((a, b) => b.tglPutus.localeCompare(a.tglPutus));
  return judul('Persetujuan', `Sampel yang di-ACC otomatis masuk ke sini. Menjadi Final kalau ${D.aturan.jumlahPengesah} decision maker setuju.`)
    + `<div class="baris"><h2>Draf pengesahan</h2>${chip(L.length + ' formula', L.length ? 'mid' : '')}</div>` + (L.map((f) => {
      const j = cari('jalur', f.jalurId), p = cari('produk', j.produkId), v = suara(f), bisa = menungguSaya().some((x) => x.id === f.id), r = reviewDari(f.id);
      return `<article class="pala" style="background:${muda(p.warna)}"><div class="baris" style="gap:22px;flex-wrap:nowrap">${gbr(p, 'background:none')}<div class="tumpuk" style="flex:1"><h2 style="font-size:28px">${esc(labelJ(j))} F${f.no}</h2><p>Di-ACC ${waktu(f.diajukan)}. ${r.length ? `Nilai ${angka(rata(r), 1)} dari ${r.length} review.` : 'Belum ada review.'}</p><div class="baris"><a class="btn" href="#produk-${esc(p.id)}" data-buka="${esc(j.id)}" data-n="${f.no}">Lihat komposisi</a>${bolehUbah() || bisa ? `<button class="btn" data-a="cetak" data-id="${esc(f.id)}">Lembar pengesahan PDF</button>` : ''}</div></div></div>
      <div class="ttd">${f.pengesah.map((id) => { const x = v.find((y) => y.staffId === id); return `<div><strong>${esc(x ? x.nama : nama(cari('staff', id)))}</strong>${x ? chip(x.keputusan, 'ok') + `<span class="kecil">${waktu(x.waktu)}</span>` : chip('Belum memutuskan', 'mid') + `<span class="kecil">Menunggu ${Math.max(0, Math.floor((Date.now() - new Date(f.diajukan)) / 864e5))} hari</span>`}</div>`; }).join('')}</div>
      ${bisa ? `<div class="baris"><button class="btn g" data-a="sahkan" data-id="${esc(f.id)}" data-k="Setuju">Setuju menjadi Final</button><button class="btn r" data-a="sahkan" data-id="${esc(f.id)}" data-k="Tolak">Tolak</button></div>` : ''}</article>`;
    }).join('') || `<section class="kartu">${kosong('Tidak ada yang menunggu', 'Klik ACC sampel di halaman formula, lalu drafnya muncul di sini.', '', 'tidur')}</section>`)
    + (F.length ? `<section class="kartu tumpuk"><div class="baris"><h2>Sudah disahkan</h2>${chip(F.length + ' Final', 'ok')}</div>${F.map((f) => { const j = cari('jalur', f.jalurId); return `<div class="bhn"><strong>${esc(labelJ(j))} F${f.no}</strong><span class="kecil mut">${tgl(f.tglPutus)}</span><span class="baris" style="margin-left:auto"><a class="btn l" href="#produk-${esc(j.produkId)}" data-buka="${esc(j.id)}" data-n="${f.no}">Lihat</a><button class="btn l" data-a="cetak" data-id="${esc(f.id)}">Lembar pengesahan PDF</button></span></div>`; }).join('')}</section>` : '')
    + `<section class="kartu tumpuk"><h2>Log keputusan</h2>${log.map((x) => { const f = cari('formula', x.formulaId), j = cari('jalur', f.jalurId); return `<div class="bhn"><strong>${esc(labelJ(j))} F${f.no}</strong>${chip(x.keputusan, x.keputusan === 'Setuju' ? 'ok' : 'bad')}<span style="margin-left:auto">${esc(x.nama)}, ${waktu(x.waktu)}</span>${x.alasan ? `<span style="flex-basis:100%">${esc(x.alasan)}</span>` : ''}</div>`; }).join('') || '<p class="mut">Belum ada keputusan.</p>'}</section>`;
}

function hStaff() {
  if (!admin()) return judul('Manajemen Staff', 'Hanya Admin yang bisa mengubah data staff.') + `<section class="kartu tumpuk">${D.staff.filter((s) => s.aktif).map((s) => `<div class="baris">${av(s)}<div><strong>${esc(nama(s))}</strong><br><span class="kecil mut">${esc(s.bagian.join(', ') || 'Bagian belum dipilih')}</span></div></div>`).join('')}</section>`;
  if (staffId !== 'baru' && !cari('staff', staffId)) staffId = D.staff[0].id;
  const s = staffId === 'baru' ? { id: '', sapaan: '', nama: '', username: '', email: '', bagian: [], tugas: [], akses: 'Tim', aktif: true } : cari('staff', staffId);
  const dm = D.staff.filter((x) => x.aktif && x.bagian.includes('Decision maker')).length;
  return judul('Manajemen Staff', `${D.staff.filter((x) => x.aktif).length} orang aktif. Decision maker: ${dm} dari ${D.aturan.jumlahPengesah}.`, '<button class="btn p" data-a="staffBaru">+ Tambah staff</button>')
    + `<section class="detail" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))"><div class="kartu" style="padding:14px">${D.staff.map((x) => `<button class="st" data-a="staffPilih" data-id="${esc(x.id)}" aria-pressed="${x.id === s.id}">${av(x)}<span style="flex:1"><strong>${esc(nama(x))}</strong><br><span class="kecil mut">${esc(x.bagian.join(', ') || 'Bagian belum dipilih')}</span></span>${x.aktif ? (x.punyaPassword ? '' : chip('Belum ada password', 'mid')) : chip('Nonaktif', 'bad')}</button>`).join('')}</div>
    <form id="fs" class="kartu tumpuk" style="gap:18px" data-id="${esc(s.id)}" novalidate><h2 style="font-size:28px">${s.id ? esc(nama(s)) : 'Staff baru'}</h2>
    <div class="kol"><label class="f">Sapaan<select class="in" name="sapaan"><option value="">Pilih</option>${['Bapak', 'Ibu', 'Kakak'].map((x) => `<option ${x === s.sapaan ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="f">Nama lengkap<input class="in" name="nama" value="${esc(s.nama)}" maxlength="80"></label></div>
    <div class="kol"><label class="f">Username<input class="in" name="username" value="${esc(s.username)}" autocapitalize="none" autocomplete="off" maxlength="30"></label><label class="f">Hak akses<select class="in" name="akses">${['Admin', 'Tim', 'Hanya melihat'].map((x) => `<option ${x === s.akses ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
    <label class="f">Email<input class="in" type="email" name="email" value="${esc(s.email)}" maxlength="120" autocomplete="off" placeholder="Boleh diisi nanti"><small>Untuk pengingat tenggat setiap pagi.</small></label>
    <fieldset style="border:0;padding:0;margin:0" class="tumpuk"><legend style="font-weight:700;padding:0;margin-bottom:8px">Bagian</legend><div class="pilih">${Object.keys(BAGIAN).map((b) => `<label><input type="checkbox" name="bagian" value="${esc(b)}" ${s.bagian.includes(b) ? 'checked' : ''}>${esc(b)}</label>`).join('')}</div></fieldset>
    <div class="tumpuk" style="gap:10px"><div class="baris antara"><h3>Uraian tugas</h3><div class="baris"><button type="button" class="btn l" data-a="tgSaran">Isi dari bagian</button><button type="button" class="btn l" data-a="tgTambah">+ Tugas</button></div></div><div id="tgList" class="tumpuk" style="gap:10px">${(s.tugas || []).map(barisTugas).join('')}</div><p class="mut kecil" id="tgKosong" ${(s.tugas || []).length ? 'hidden' : ''}>Masih kosong. Pilih bagian, lalu klik "Isi dari bagian".</p></div>
    <div class="pilih"><label><input type="checkbox" name="aktif" ${s.aktif ? 'checked' : ''}>Akun aktif</label></div>
    <div class="baris"><button class="btn p">Simpan</button>${s.id && s.id !== D.saya.id ? `<button type="button" class="btn l" data-a="staffPass">${s.punyaPassword ? 'Reset password' : 'Buat password'}</button>` : ''}</div></form></section>`;
}
const barisTugas = (t = '') => `<div class="tg"><i></i><input value="${esc(t)}" aria-label="Tugas" placeholder="Tulis tugas" maxlength="200"><button type="button" class="btn r mini" data-a="tgHapus" aria-label="Hapus tugas">${ikon('hapus', 19)}</button></div>`;

function formPassword(wajib) {
  return `<form id="fp" class="kartu tumpuk" style="max-width:520px;gap:16px"><h2 style="font-size:26px">${wajib ? 'Buat password baru' : 'Ganti password'}</h2><p class="mut">${wajib ? 'Password sementara hanya untuk masuk pertama kali.' : 'Perangkat lain yang masih masuk akan otomatis keluar.'}</p><div class="f"><label for="s_lama">${wajib ? 'Password sementara' : 'Password lama'}</label><div class="sandi"><input class="in" id="s_lama" type="password" name="lama" autocomplete="current-password" required>${MATA}</div></div><div class="f"><label for="s_baru">Password baru</label><div class="sandi"><input class="in" id="s_baru" type="password" name="baru" autocomplete="new-password" minlength="8" required>${MATA}</div><small>Minimal 8 karakter, berisi huruf dan angka.</small></div><div class="f"><label for="s_ulang">Ulangi password baru</label><div class="sandi"><input class="in" id="s_ulang" type="password" name="ulang" autocomplete="new-password" required>${MATA}</div></div><div class="baris"><button class="btn p">Simpan password</button></div></form>`;
}
const hAkun = () => judul('Akun saya', esc(nama(D.saya)) + ', ' + esc(D.saya.akses)) + formPassword(false) + '<div><button class="btn r" data-a="keluar">Keluar</button></div>';

/* ==================== KERANGKA ==================== */
const MENU = [['dashboard', 'Dashboard', hDashboard], ['produk', 'Produk', hProduk], ['timeline', 'Timeline', hTimeline], ['jobdesk', 'Jobdesk', hJobdesk], ['mom', 'Notulen (MOM)', hMom], ['persetujuan', 'Persetujuan', hPersetujuan], ['kendala', 'Kendala', hKendala], ['kompetitor', 'Kompetitor', hKompetitor], ['staff', 'Manajemen Staff', hStaff], ['akun', 'Akun', hAkun]];
const KELOMPOK = [['Utama', ['dashboard', 'produk', 'timeline', 'jobdesk']], ['Rapat dan keputusan', ['mom', 'persetujuan', 'kendala']], ['Data dan tim', ['kompetitor', 'staff', 'akun']]];
const rute = () => location.hash.slice(1) || 'dashboard';

function gambar() {
  const app = $('#app');
  if (rute().startsWith('ulas-')) return gambarUlas();
  if (!D) {
    app.innerHTML = hMasuk(); Musik.tombol();
    return;
  }
  if (D.saya.wajibGanti) { app.innerHTML = `<div class="masuk">${formPassword(true)}</div>`; return; }
  const r = rute(), m = MENU.find((x) => x[0] === r.split('-')[0]) || MENU[0], nt = menungguSaya().length;
  let isi;
  if (r.startsWith('produk-')) { const p = cari('produk', r.slice(7)); isi = p ? hDetail(p) : hProduk(); } else if (r.startsWith('mom-')) { const x = cari('mom', r.slice(4)); isi = x ? hMomIsi(x) : hMom(); } else isi = m[2]();
  const lon = daftarNotif(), lonN = lon.filter((x) => x.p).length, HP = ['dashboard', 'timeline', 'jobdesk', 'mom'];
  const nav = (pendek, k0) => MENU.filter((x) => pendek ? HP.includes(x[0]) : k0.includes(x[0])).map(([k, t]) => `<a href="#${k}" ${k === m[0] ? 'aria-current="page"' : ''}>${ikon(k)}${pendek && k === 'mom' ? 'MOM' : t}${k === 'persetujuan' && nt ? `<span class="titik">${nt}</span>` : ''}</a>`).join('') + (pendek ? `<button data-a="menuHp" ${HP.includes(m[0]) ? '' : 'aria-current="page"'}>${ikon('menu')}Menu${nt ? `<span class="titik">${nt}</span>` : ''}</button>` : '');
  const gulir = ruteKini === r ? scrollY : 0, fokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fokus : null;
  app.innerHTML = `<div class="kerangka"><aside class="samping"><img src="${GAMBAR.logo}" alt="Geiko Mom and Baby Care"><nav aria-label="Menu utama">${KELOMPOK.map(([t, k]) => `<p>${t}</p>${nav(false, k)}`).join('')}</nav><div class="kaki"><img src="${GAMBAR.manis}" alt=""><div class="pengguna">${av(D.saya)}<span>${esc(D.saya.nama)}<br><small>${esc(D.saya.bagian.join(', ') || D.saya.akses)}</small></span><button data-a="keluar" aria-label="Keluar" title="Keluar">${ikon('keluar', 19)}</button></div></div></aside><main><div class="atas"><strong class="hal">${m[1]}</strong><div class="cari"><input id="qCari" type="search" placeholder="Cari produk, bahan, tugas, atau staff" aria-label="Cari" autocomplete="off"><div class="hasil" id="hCari" hidden></div></div><span class="jamdata kecil mut">Diperbarui ${diperbarui ? jamKini(diperbarui) : ''}</span><button class="btn mini" data-a="segarkan" aria-label="Muat ulang data" title="Muat ulang data" style="width:48px;min-height:48px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg></button><div class="lon"><button class="btn mini" data-a="lonceng" aria-label="Notifikasi, ${lonN} perlu dilihat" aria-expanded="false" style="width:48px;min-height:48px">${ikon('lonceng')}${lonN ? `<span class="titik">${lonN}</span>` : ''}</button><div class="hasil" id="hLonceng" hidden><strong style="padding:6px 14px">Notifikasi</strong>${lon.map((x) => `<a href="#${esc(x.h)}" ${x.j ? `data-buka="${esc(x.j)}" data-n="${x.n}"` : ''} data-tl="1">${esc(x.t)}<small class="${x.m ? 'merah' : ''}">${esc(x.s)}</small></a>`).join('') || '<p style="padding:6px 14px 12px">Tidak ada yang perlu dilihat.</p>'}</div></div><a class="orang" href="#akun" aria-label="Akun saya">${av(D.saya)}</a></div><div class="konten">${isi}</div></main><nav class="bawah" aria-label="Menu bawah">${nav(true)}</nav></div>`;
  scrollTo({ top: gulir, behavior: 'instant' });
  ruteKini = r;
  $$('textarea.auto').forEach(pasFit);
  muatFoto();
  if (fokus) $(`[data-fokus="${fokus}"]`)?.focus();
}

/* ==================== DIALOG ==================== */
function dialog(judulnya, isi, tombol, kirimkan, kelas = 'p') {
  const d = $('#dlg');
  d.innerHTML = `<form novalidate><h2 id="dlgJudul">${judulnya}</h2>${isi}<div class="baris" style="justify-content:flex-end"><button type="button" class="btn l" data-a="tutup">Batal</button>${tombol ? `<button class="btn ${kelas}">${tombol}</button>` : ''}</div></form>`;
  $('form', d).onsubmit = (e) => { e.preventDefault(); if (!sibuk) kirimkan(e.target); };
  if (!d.open) d.showModal();
}
const inTgl = (label, v) => `<label class="f">${label}<input class="in" type="date" name="tanggal" value="${v || hariIni()}"></label>`;

function formulaKini() {
  const j = cari('jalur', pilihF._j), fs = formulaDari(j.id), maks = D.aturan.maksFormula;
  let n = pilihF[j.id]; const akhir = fs[fs.length - 1];
  if (n === undefined) n = akhir ? (akhir.status === 'Final' ? maks + 1 : akhir.no) : 1;
  return n > maks ? fs.find((f) => f.status === 'Final') : fs.find((f) => f.no === n);
}
const bolehPergi = () => !kotor || confirm('Ada perubahan yang belum disimpan. Tinggalkan?');
const lepas = () => { kotor = false; draf = null; };

/* ==================== AKSI TOMBOL ==================== */
const AKSI = {
  tutup: () => $('#dlg').close(),
  keluar: () => { if (bolehPergi()) keluar('Anda sudah keluar.'); },
  segarkan: async () => { if (!bolehPergi()) return; if (M && !M.usang && !(await simpanMom())) return; lepas(); M = null; await muat(); if (D) kabar('Data sudah terbaru.'); },
  pilih: (b) => { if (!bolehPergi()) return; lepas(); pilihF[pilihF._j] = Number(b.dataset.n); gambar(); },
  jalur: (b) => { if (!bolehPergi()) return; lepas(); pilihF._j = b.dataset.id; gambar(); },
  rmTambah: () => { $('#rmList').insertAdjacentHTML('beforeend', barisRM()); $('#rmList').lastElementChild.querySelector('input').focus(); },
  rmHapus: (b) => { b.closest('.rm').remove(); ubahKomposisi(); },
  tgTambah: () => { $('#tgList').insertAdjacentHTML('beforeend', barisTugas()); $('#tgKosong').hidden = true; $('#tgList').lastElementChild.querySelector('input').focus(); kotor = true; },
  tgHapus: (b) => { b.closest('.tg').remove(); kotor = true; },
  tgSaran: () => {
    const pil = $$('[name=bagian]:checked').map((x) => x.value);
    if (!pil.length) return kabar('Pilih bagian dulu.', true);
    const ada = $$('#tgList input').map((x) => x.value.trim());
    const baru = pil.flatMap((b) => BAGIAN[b]).filter((t) => !ada.includes(t));
    $('#tgList').insertAdjacentHTML('beforeend', baru.map(barisTugas).join('')); $('#tgKosong').hidden = true; kotor = true;
  },
  staffPilih: (b) => { if (!bolehPergi()) return; lepas(); staffId = b.dataset.id; gambar(); if (innerWidth < 900) $('#fs').scrollIntoView(); },
  staffBaru: () => { if (!bolehPergi()) return; lepas(); staffId = 'baru'; gambar(); $('#fs').nama.focus(); },
  staffPass: () => {
    if (kotor) return kabar('Simpan perubahannya dulu.', true);
    const s = cari('staff', staffId);
    dialog(s.punyaPassword ? 'Reset password' : 'Buat password', `<p>${esc(nama(s))} akan mendapat password sementara.${s.punyaPassword ? ' Password lamanya tidak berlaku lagi.' : ''}</p>`, 'Buat sekarang', async () => {
      const h = await simpan('staff.password', { id: s.id });
      if (!h) return;
      const teks = `Akun Project Geiko\nUsername: ${h.username}\nPassword sementara: ${h.password}\nBuka: ${location.href.split('#')[0]}`;
      dialog('Password sementara', `<p>Kirim ke ${esc(nama(s))} secara pribadi. Password ini hanya tampil sekali dan wajib diganti saat masuk.</p><div class="bhn" style="display:grid;gap:4px"><span>Username: <strong>${esc(h.username)}</strong></span><span>Password: <strong>${esc(h.password)}</strong></span></div>`, 'Salin', () => salin(teks));
    });
  },
  produkForm: (b) => {
    const p = cari('produk', b.dataset.id) || { nama: '', keterangan: '', varian: '', bentuk: 'botol', warna: '#17798a' };
    dialog(p.id ? 'Ubah produk' : 'Tambah produk', `<label class="f">Nama produk<input class="in" name="nama" value="${esc(p.nama)}" maxlength="80"></label><label class="f">Keterangan<input class="in" name="keterangan" value="${esc(p.keterangan)}" maxlength="120"></label><label class="f">Ukuran<input class="in" name="varian" value="${esc(p.varian)}" placeholder="Contoh: 60 ml, 100 ml" maxlength="200"></label><div class="kol"><label class="f">Bentuk kemasan<select class="in" name="bentuk">${[['pompa', 'Botol pompa'], ['botol', 'Botol'], ['tube', 'Tube'], ['jar', 'Jar']].map(([k, t]) => `<option value="${k}" ${k === p.bentuk ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="f">Warna<input class="in" type="color" name="warna" value="${esc(p.warna)}" style="padding:4px"></label></div>${p.id && admin() ? `<div><button type="button" class="btn ${p.status === 'Dihentikan' ? 'g' : 'r'}" data-a="produkStatus" data-id="${esc(p.id)}">${p.status === 'Dihentikan' ? 'Lanjutkan produk' : 'Hentikan produk'}</button></div>` : ''}`, 'Simpan', (f) => simpan('produk.simpan', { id: p.id, nama: f.nama.value, keterangan: f.keterangan.value, varian: f.varian.value, bentuk: f.bentuk.value, warna: f.warna.value }, 'Produk tersimpan.', { tetapKotor: true }));
  },
  produkStatus: (b) => { const p = cari('produk', b.dataset.id), henti = p.status !== 'Dihentikan'; if (!henti || confirm(`Hentikan ${p.nama}? Datanya tetap ada dan bisa dilanjutkan lagi.`)) simpan('produk.status', { id: p.id, status: henti ? 'Dihentikan' : 'Berjalan' }, henti ? 'Produk dihentikan.' : 'Produk dilanjutkan.'); },
  jalurForm: (b) => {
    const j = cari('jalur', b.dataset.id);
    dialog(j ? 'Ubah nama varian' : 'Tambah varian formula', `<p>Setiap varian punya F1 sampai Final sendiri. Pakai kalau bahannya berbeda, misalnya Oil dan Cream.</p><label class="f">Nama varian<input class="in" name="nama" value="${esc(j ? j.nama : '')}" maxlength="60"></label>`, 'Simpan', (f) => simpan('jalur.simpan', { id: j && j.id, produkId: b.dataset.p, nama: f.nama.value }, 'Varian tersimpan.', { tetapKotor: true }));
  },
  formulaBuat: () => {
    const j = cari('jalur', pilihF._j), a = akhirDari(j.id), n = a ? a.no + 1 : 1;
    dialog(`Buat ${esc(labelJ(j))} F${n}`, `${inTgl(n === 1 ? 'Tanggal mulai' : 'Tanggal revisi diminta', a && a.tglPutus)}<label class="f">${n === 1 ? 'Catatan awal' : 'Alasan revisi'}<textarea class="in" name="alasan" maxlength="1000">${esc(a ? a.catatan : '')}</textarea></label>`, `Buat F${n}`, (f) => simpan('formula.buat', { jalurId: j.id, tglMinta: f.tanggal.value, alasan: f.alasan.value }, `F${n} dibuat.`, { lalu: () => { pilihF[j.id] = n; } }));
  },
  serahkan: async () => {
    const k = bersih(bacaKomposisi());
    if (!k.bahan.length) return kabar('Isi raw material dulu.', true);
    const f0 = formulaKini();
    if (kotor || !f0.bahan.length) { draf = bacaKomposisi(); const h = await simpan('formula.simpan', k); if (!h) return; }
    const f = formulaKini();
    dialog(`Serahkan F${f.no} untuk direview`, `<p>Setelah diserahkan, komposisi tidak bisa diubah. Totalnya ${esc(totalTeks(f.bahan))}.</p>${inTgl('Tanggal diserahkan R&amp;D')}`, 'Serahkan', (x) => simpan('formula.serahkan', { id: f.id, diubah: f.diubah, tanggal: x.tanggal.value }, `F${f.no} siap direview.`), 'g');
  },
  keDraf: () => { const f = formulaKini(); if (confirm(`Kembalikan F${f.no} ke draf supaya komposisinya bisa diubah?`)) simpan('formula.draf', { id: f.id }, 'Kembali ke draf.'); },
  putus: () => {
    const f = formulaKini(), maks = D.aturan.maksFormula;
    dialog(`F${f.no} belum lolos`, `${inTgl('Tanggal diputuskan')}<label class="f">Kenapa belum lolos?<textarea class="in" name="catatan" maxlength="1000"></textarea></label>${f.no < maks ? `<p class="kecil mut">Setelah disimpan, langsung lanjut membuat F${f.no + 1}.</p>` : ''}`, 'Simpan', async (x) => {
      const h = await simpan('formula.putuskan', { id: f.id, tanggal: x.tanggal.value, catatan: x.catatan.value }, `F${f.no} belum lolos.`);
      if (h && f.no < maks) AKSI.formulaBuat();
    });
  },
  acc: () => {
    const f = formulaKini(), l = labelJ(cari('jalur', f.jalurId)) + ' F' + f.no, r = reviewDari(f.id), nl = rata(r), A = D.aturan, dm = D.staff.filter((s) => s.aktif && s.bagian.includes('Decision maker'));
    const kurang = r.length < A.minReview ? `Baru ada ${r.length} review dari ${A.minReview} yang disarankan.` : nl < A.minNilai ? `Nilai rata-ratanya ${angka(nl, 1)}, di bawah ${A.minNilai} yang disarankan.` : '';
    dialog(`ACC sampel F${f.no}`, `<p><strong>${esc(l)}</strong> langsung masuk daftar pengesahan untuk ${esc(dm.map(nama).join(', ') || 'decision maker')}.</p>${kurang ? `<p class="bhn ubah">${kurang}</p>` : ''}${inTgl('Tanggal ACC')}<label class="f">Catatan (boleh kosong)<textarea class="in" name="catatan" maxlength="1000"></textarea></label>`, 'ACC sampel', (x) => simpan('formula.acc', { id: f.id, tanggal: x.tanggal.value, catatan: x.catatan.value }, `F${f.no} di-ACC dan masuk daftar pengesahan.`, { lalu: () => { location.hash = 'persetujuan'; } }), 'g');
  },
  reviewForm: (b) => {
    const f = formulaKini(), r = cari('review', b.dataset.id) || { reviewer: '', visual: 7, tekstur: 7, aroma: 7, performa: 7, catatan: '', tanggal: hariIni() };
    dialog(r.id ? 'Ubah review' : `Tambah review F${f.no}`, `<div class="kol"><label class="f">Inisial reviewer<input class="in" name="reviewer" value="${esc(r.reviewer)}" maxlength="20" placeholder="Contoh: Mr. H"></label>${inTgl('Tanggal', r.tanggal)}</div>${NILAI.map(([k, t]) => `<label class="f"><span class="baris antara">${t}<output>${esc(r[k])}</output></span><input type="range" min="1" max="10" step="1" name="${k}" value="${esc(r[k])}" oninput="this.previousElementSibling.lastElementChild.value=this.value"></label>`).join('')}<label class="f">Catatan<textarea class="in" name="catatan" maxlength="500">${esc(r.catatan)}</textarea></label>${r.id ? `<div><button type="button" class="btn r" data-a="reviewHapus" data-id="${esc(r.id)}">Hapus review</button></div>` : ''}`, 'Simpan', (x) => simpan('review.simpan', { id: r.id, formulaId: f.id, reviewer: x.reviewer.value, tanggal: x.tanggal.value, catatan: x.catatan.value, ...Object.fromEntries(NILAI.map(([k]) => [k, x[k].value])) }, 'Review tersimpan.'));
  },
  reviewHapus: (b) => { if (confirm('Hapus review ini? Tidak bisa dikembalikan.')) simpan('review.hapus', { id: b.dataset.id }, 'Review dihapus.'); },
  tarik: () => { const f = formulaKini(); if (confirm('Batalkan ACC? Persetujuan yang sudah masuk tidak berlaku lagi.')) simpan('final.tarik', { id: f.id }, 'ACC dibatalkan. Formula kembali direview.'); },
  sahkan: (b) => {
    const f = cari('formula', b.dataset.id), k = b.dataset.k, l = labelJ(cari('jalur', f.jalurId)) + ' F' + f.no;
    dialog(k === 'Setuju' ? 'Setuju menjadi Final' : 'Tolak formula', `<p>${k === 'Setuju' ? `Anda menyetujui <strong>${esc(l)}</strong> menjadi formula Final. Nama, tanggal, dan jam Anda dicatat. Keputusan tidak bisa diubah.` : `<strong>${esc(l)}</strong> akan kembali direvisi.`}</p><label class="f">${k === 'Setuju' ? 'Catatan (boleh kosong)' : 'Alasan penolakan'}<textarea class="in" name="alasan" maxlength="1000"></textarea></label>`, k === 'Setuju' ? 'Ya, saya setuju' : 'Tolak', (x) => simpan('final.putuskan', { id: f.id, diajukan: f.diajukan, keputusan: k, alasan: x.alasan.value }, k === 'Setuju' ? 'Persetujuan Anda tercatat.' : 'Formula ditolak dan kembali direvisi.', { lalu: () => { delete pilihF[f.jalurId]; } }), k === 'Setuju' ? 'g' : 'p');
  },
  cetak: (b) => cetakLembar(cari('formula', b.dataset.id)),
  ...AKSI2
};

async function salin(t) {
  try { await navigator.clipboard.writeText(t); kabar('Tersalin.'); } catch { kabar('Browser menolak menyalin. Catat manual.', true); }
}

/* ==================== LEMBAR PENGESAHAN ==================== */
function cetakLembar(f) {
  const j = cari('jalur', f.jalurId), r = reviewDari(f.id), v = suara(f), l = labelJ(j), fin = f.status === 'Final';
  unduhPdf({ nama: `Pengesahan ${l} F${f.no}`, judul: 'LEMBAR PENGESAHAN FORMULA', bagian: [
    { info: [['Produk', l], ['Formula', 'F' + f.no + (fin ? ' (Final)' : '')], ['Status', f.status], ...(f.pembuat ? [['Dibuat oleh', nama(cari('staff', f.pembuat))]] : []), [f.no === 1 ? 'Tanggal mulai' : 'Revisi diminta', tglPanjang(f.tglMinta)], ['Diserahkan R&D', tglPanjang(f.tglSerah)], ...(f.tglKonsumen ? [['Diberikan ke konsumen', tglPanjang(f.tglKonsumen)]] : []), [fin ? 'Tanggal Final' : 'Tanggal ACC', tglPanjang(f.tglPutus)], ['Nilai review', r.length ? `${angka(rata(r), 1)} dari ${r.length} reviewer` : 'Tanpa review'], ...(f.batch ? [['Ukuran batch', angka(f.batch) + ' ' + f.batchSatuan]] : [])] },
    { sub: 'Raw material', kolom: ['No', 'Nama', 'Fungsi', 'Jumlah'], lebar: [0.07, 0, 0.3, 0.22], baris: [...f.bahan.map((b, i) => [i + 1, b.nama + (b.sensitif ? ' (bahan sensitif)' : ''), b.fungsi, satuanTeks(b.jumlah, b.satuan)]), ['', 'Total', '', totalTeks(f.bahan)]], gaya: (i, k) => (k === 1 || i === f.bahan.length ? { fontStyle: 'bold' } : null) },
    { sub: 'Disahkan oleh', ttd: f.pengesah.map((id) => { const x = v.find((y) => y.staffId === id); return { atas: 'Decision maker', nama: x ? x.nama : nama(cari('staff', id)), bawah: x ? `Disetujui di aplikasi\n${waktu(x.waktu)}` : 'Belum menyetujui di aplikasi' }; }) }
  ] });
}
/** Membuat PDF berkop lalu langsung mengunduhnya. Pembuat PDF dimuat sekali, saat pertama dipakai. */
let muatPdf, sibukPdf = false;
async function unduhPdf(isi) {
  if (sibukPdf) return;
  sibukPdf = true; kabar('Menyiapkan PDF…');
  try {
    muatPdf = muatPdf || new Promise((ya, tidak) => { const s = document.createElement('script'); s.src = 'pdf.js?v=6'; s.onload = ya; s.onerror = () => { s.remove(); muatPdf = null; tidak(new Error('Pembuat PDF gagal dimuat. Periksa internet, lalu klik lagi.')); }; document.head.append(s); });
    await muatPdf;
    const n = isi.nama.replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/ +/g, ' ').trim();
    const b = await buatPdf({ ...isi, nama: n, logo: GAMBAR.logo, kaki: 'Dibuat ' + waktu(new Date().toISOString()) });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n + '.pdf'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    kabar('PDF diunduh. Cek folder Download.');
  } catch (e) { kabar(e.message || 'PDF gagal dibuat.', true); }
  sibukPdf = false;
}

/* ==================== PERISTIWA ==================== */
function ubahKomposisi() { kotor = true; draf = bacaKomposisi(); $('#rmTotal').textContent = totalTeks(draf.bahan); }

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b) { if (!sibuk) AKSI[b.dataset.a]?.(b); return; }
  const l = e.target.closest('[data-buka]');
  if (l && !kotor) { pilihF._j = l.dataset.buka; if (l.dataset.n) pilihF[l.dataset.buka] = Number(l.dataset.n); else delete pilihF[l.dataset.buka]; }
  if (!e.target.closest('.cari') && $('#hCari')) $('#hCari').hidden = true;
  if ($('#hLonceng') && (!e.target.closest('.lon') || e.target.closest('[data-tl]'))) $('#hLonceng').hidden = true;
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'qCari') return cariCepat(e.target.value);
  if (e.target.closest('#fk')) {
    if (e.target.dataset.k === 'satuan' && e.target.value === '_lain') { const i = document.createElement('input'); i.className = 'in'; i.dataset.k = 'satuan'; i.maxLength = 20; i.placeholder = 'Tulis satuan'; i.setAttribute('aria-label', 'Satuan'); e.target.replaceWith(i); i.focus(); }
    ubahKomposisi();
  }
  if (e.target.closest('#fs')) kotor = true;
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.id === 'fm') {
    e.preventDefault(); if (sibuk) return; sibuk = true;
    const b = $('#bMasuk'); b.disabled = true; b.textContent = 'Memeriksa…';
    try { const r = await kirim('login', { username: f.username.value, password: f.password.value }); TOKEN = r.token; simpanLokal('geiko_token', TOKEN); D = r.data; diperbarui = new Date(); gambar(); } catch (err) { kabar(err.message, true); b.disabled = false; b.textContent = 'Masuk'; f.password.select(); }
    sibuk = false;
  } else if (f.id === 'fp') {
    e.preventDefault();
    if (f.baru.value !== f.ulang.value) return kabar('Ulangan password tidak sama.', true);
    simpan('password.ganti', { lama: f.lama.value, baru: f.baru.value }, 'Password sudah diganti.');
  } else if (f.id === 'fk') {
    e.preventDefault(); draf = bacaKomposisi(); simpan('formula.simpan', bersih(draf), 'Draf tersimpan.');
  } else if (f.id === 'fs') {
    e.preventDefault();
    simpan('staff.simpan', { id: f.dataset.id, sapaan: f.sapaan.value, nama: f.nama.value, username: f.username.value, email: f.email.value, akses: f.akses.value, aktif: f.aktif.checked, bagian: $$('[name=bagian]:checked', f).map((x) => x.value), tugas: $$('#tgList input', f).map((x) => x.value) }, 'Data staff tersimpan.', { lalu: (h) => { staffId = h.id; } });
  }
});
addEventListener('hashchange', () => {
  if (rute().startsWith('ulas-') || !D) return gambar();
  if (M && rute() !== 'mom-' + M.id) { const m = M; if (m.kotor) simpanMom().then((ok) => { if (!ok) kabar('MOM belum tersimpan. Buka lagi untuk memeriksa.', true); }); M = null; }
  if (kotor && rute() !== ruteKini) {
    if (!bolehPergi()) { history.replaceState(null, '', '#' + ruteKini); return; }
    lepas();
  }
  gambar();
});
addEventListener('beforeunload', (e) => { if (kotor || (M && M.kotor)) e.preventDefault(); });

function cariCepat(q) {
  const h = $('#hCari'), k = q.trim().toLowerCase();
  if (k.length < 2) { h.hidden = true; return; }
  const hasil = [];
  D.produk.forEach((p) => { if ((p.nama + ' ' + p.keterangan + ' ' + p.varian).toLowerCase().includes(k)) hasil.push(['produk-' + p.id, '', '', p.nama, 'Produk']); });
  D.formula.forEach((f) => { const j = cari('jalur', f.jalurId), b = f.bahan.filter((x) => x.nama.toLowerCase().includes(k)); if (b.length || (labelJ(j) + ' f' + f.no).toLowerCase().includes(k)) hasil.push(['produk-' + j.produkId, j.id, f.no, `${labelJ(j)} F${f.no}`, b.length ? b.map((x) => `${x.nama} ${satuanTeks(x.jumlah, x.satuan)}`).join(', ') : f.status]); });
  D.staff.forEach((s) => { if (s.nama.toLowerCase().includes(k)) hasil.push(['staff', '', '', nama(s), s.bagian.join(', ') || 'Staff']); });
  tugasHidup().forEach((t) => { if ((t.judul + ' ' + t.keterangan).toLowerCase().includes(k)) hasil.push(['jobdesk', '', '', baris1(t.judul), `Tugas ${picTeks(t.pic).join(', ')}, ${sisaTeks(sisa(t)).toLowerCase()}`]); });
  D.mom.forEach((m) => { if (m.topik.toLowerCase().includes(k)) hasil.push(['mom-' + m.id, '', '', m.topik, 'MOM ' + tgl(m.tanggal)]); });
  D.kendala.forEach((x) => { if ((x.judul + ' ' + x.rincian).toLowerCase().includes(k)) hasil.push(['kendala', '', '', x.judul, 'Kendala, ' + x.status.toLowerCase()]); });
  D.kompetitor.forEach((x) => { if ((x.merek + ' ' + x.produk).toLowerCase().includes(k)) hasil.push(['kompetitor', '', '', x.merek, 'Kompetitor ' + namaKel(x.produkId)]); });
  h.innerHTML = hasil.slice(0, 20).map(([r, j, n, t, s]) => `<a href="#${esc(r)}" ${j ? `data-buka="${esc(j)}" data-n="${n}"` : ''}>${esc(t)}<small>${esc(s)}</small></a>`).join('') || '<p style="padding:10px 14px">Tidak ditemukan.</p>';
  h.hidden = false;
}

/* ==================== MULAI ==================== */
async function muat() {
  try { D = (await kirim('muat')).data; diperbarui = new Date(); gambar(); } catch (e) {
    if (e.kode === 'SESI') return keluar('Sesi berakhir. Silakan masuk lagi.');
    if (D) return kabar(e.message, true);
    $('#app').innerHTML = `<div class="muat"><img src="${GAMBAR.tidur}" alt=""><p>${esc(e.message)}</p><button class="btn p" data-a="segarkan">Coba lagi</button></div>`;
  }
}
/** Data dimuat ulang sendiri tiap 4 menit, selama tidak sedang mengetik atau menyimpan. */
setInterval(async () => {
  const sedangKetik = document.activeElement && document.activeElement.matches('input,textarea,select');
  if (!D || D.saya.wajibGanti || sibuk || kotor || M || document.hidden || sedangKetik || $('#dlg').open || rute().startsWith('ulas-')) return;
  try { const r = await kirim('muat'); if (!sibuk && !kotor && !M && !$('#dlg').open && TOKEN) { D = r.data; diperbarui = new Date(); gambar(); } } catch (e) { if (e.kode === 'SESI') keluar('Sesi berakhir. Silakan masuk lagi.'); }
}, 240000);
TOKEN = bacaLokal('geiko_token');
if (rute().startsWith('ulas-')) gambarUlas(); else if (TOKEN) { $('#app').innerHTML = `<div class="muat"><img src="${GAMBAR.halo}" alt=""><p>Memuat Project Geiko…</p></div>`; muat(); } else gambar();
