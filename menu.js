'use strict';
/* Project Geiko - Dashboard, Timeline, Jobdesk, Notulen, Kendala, Kompetitor, dan pelengkapnya. */

const STATUS_T = ['On Schedule', 'Selesai', 'Ditunda'];
const WARNA_T = { 'Selesai': 'ok', 'Berjalan': 'biru', 'Terlambat': 'bad', 'Belum mulai': '', 'Ditunda': 'mid', 'On Schedule': 'biru' };
const LABEL = ['Nama produk dan merek', 'Nomor BPOM', 'Logo halal', 'Isi bersih', 'Komposisi sesuai formula Final', 'Cara pakai', 'Peringatan bahan sensitif', 'Kode produksi dan kedaluwarsa', 'Nama dan alamat PT. Global Heksa Natura', 'Barcode'];
const KOP = `<header><svg viewBox="560 0 234 150" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path d="M794 0v150H560c40-20 44-58 84-74S700 40 706 0z" fill="#7cb9c6"/><path d="M794 60v90H650c36-10 40-40 72-48s52-20 72-42z" fill="#4d98a8"/><circle cx="640" cy="34" r="13" fill="#e7afb8"/><circle cx="602" cy="66" r="7" fill="#e7afb8"/></svg><img src="${GAMBAR.logo}" alt=""><div><strong>PT. Global Heksa Natura</strong><br>Jl. KH. Tubagus Abdullah No. 99, Sukaasih,<br>Kec. Purbaratu, Kota Tasikmalaya, Jawa Barat 46196<br>Telp. (0265) 7528370</div></header>`;

let jobSemua = null;        // Jobdesk: lihat semua orang atau hanya diri sendiri
let tlOrang = false;        // Timeline: per produk atau per orang
let tlBulan = false;        // Timeline: tampilan harian (4 minggu) atau bulanan
let tlGeser = 0;            // Timeline harian: geser berapa minggu dari sekarang
let kendalaSelesai = false;
let M = null;               // MOM yang sedang dibuka di layar
const fotoSimpanan = {};    // foto yang sudah diambil dari server

/* ==================== TUGAS: DATA TURUNAN ==================== */
const tugasHidup = () => D.tugas.filter((t) => t.terbit);
const picId = (t, id) => t.pic.includes('ALL') || t.pic.includes(id);
const milikSaya = (t) => picId(t, D.saya.id);
const sisa = (t) => t.tenggat ? selisih(hariIni(), t.tenggat) : null;
const sisaTeks = (n) => n === null ? 'Tanpa tenggat' : n < 0 ? `Terlambat ${-n} hari` : n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`;
const lewat = (t) => t.status === 'On Schedule' && t.tenggat && sisa(t) < 0;
const statusT = (t) => t.status !== 'On Schedule' ? t.status : lewat(t) ? 'Terlambat' : t.mulai > hariIni() ? 'Belum mulai' : 'Berjalan';
const chipSisa = (t) => { if (t.status !== 'On Schedule') return chip(t.status, WARNA_T[t.status]); const n = sisa(t); return chip(sisaTeks(n), n === null ? '' : n <= 0 ? 'bad' : n <= 3 ? 'mid' : ''); };
const urutTenggat = (a, b) => (a.tenggat || '9').localeCompare(b.tenggat || '9');
const baris1 = (s) => String(s || '').split('\n')[0];
const bolehStatusT = (t) => bolehUbah() && (admin() || !t.terbit || milikSaya(t));
const bolehTugas = (t) => bolehUbah() && (admin() || !t.terbit || t.staffId === D.saya.id || milikSaya(t) || D.mom.some((m) => m.staffId === D.saya.id && m.baris.includes(t.id)));
const namaKel = (k) => { const p = cari('produk', k); return p ? p.nama : k || 'Umum'; };
const picTeks = (pic, bagian) => pic.map((id) => { if (id === 'ALL') return 'ALL'; const s = cari('staff', id); return s ? nama(s) + (bagian && s.bagian[0] ? ` (${s.bagian[0]})` : '') : ''; }).filter(Boolean);
const orangAktif = () => D.staff.filter((s) => s.aktif);
const selStatus = (t, x = '') => `<select class="in ringkas s-${WARNA_T[lewat(t) ? 'Terlambat' : t.status] || 'biasa'}" aria-label="Status ${esc(baris1(t.judul))}" ${x}>${STATUS_T.map((s) => `<option value="${s}" ${s === t.status ? 'selected' : ''}>${s === 'On Schedule' && lewat(t) ? 'Terlambat' : s}</option>`).join('')}</select>`;
/** Pekerjaan yang ditandai "setelah Final", tetapi dijadwalkan sebelum formulanya Final. */
function peringatan(t) {
  const a = [];
  if (t.status === 'Selesai') return a;
  if (t.setelahFinal && cari('produk', t.kelompok)) {
    jalurDari(t.kelompok).forEach((j) => {
      const f = akhirDari(j.id);
      if (f && f.status === 'Final') return;
      if (!j.target) a.push(`target Final ${labelJ(j)} belum diisi`);
      else if (t.mulai && t.mulai <= j.target) a.push(`dijadwalkan mulai ${tgl(t.mulai)}, sebelum target Final ${labelJ(j)} ${tgl(j.target)}`);
    });
  }
  if (D.atur.launching && t.tenggat > D.atur.launching) a.push(`due date ${tgl(t.tenggat)} melewati target launching`);
  return a;
}

/* ==================== DASHBOARD ==================== */
function hDashboard() {
  const tunggu = menungguSaya(), T = tugasHidup(), prod = D.produk.slice().sort(urut), L = D.atur.launching, n = L ? selisih(hariIni(), L) : null;
  const fin = D.jalur.filter((j) => (akhirDari(j.id) || {}).status === 'Final').length;
  const saya = T.filter((t) => milikSaya(t) && t.status === 'On Schedule').sort(urutTenggat), telat = T.filter(lewat).sort(urutTenggat);
  const lanjut = D.formula.filter((f) => ['Direview', 'Menunggu pengesahan', 'Belum lolos'].includes(f.status) && akhirDari(f.jalurId).id === f.id);
  const izin = izinDekat(), kd = D.kendala.filter((k) => k.status !== 'Selesai');
  const angkaB = (h, i, w, a, b, c = '') => `<a class="kartu stat ${c}" href="#${h}"><span>${b}</span><i class="ic ${w}">${ikon(i, 19)}</i><strong>${a}</strong></a>`;
  const langkah = (j) => rel(j, cari('produk', j.produkId));
  return judul('Dashboard', tglPanjang(hariIni()), '<button class="btn" data-a="excel">Unduh Excel</button>')
    + `<section class="kartu peluncuran"><div><h2>${L ? (n > 0 ? `${n} hari lagi menuju launching` : n === 0 ? 'Hari ini launching!' : `Target launching sudah lewat ${-n} hari`) : 'Target launching belum diisi'}</h2><p>${L ? tglPanjang(L) : 'Isi kalau tanggalnya sudah disepakati.'}</p>${admin() ? '<button class="btn" data-a="aturLaunching">Atur target launching</button>' : ''}</div><img src="${GAMBAR[fin && fin === D.jalur.length ? 'senang' : 'halo']}" alt=""></section>`
    + (tunggu.length ? `<section class="kartu baris antara" style="background:#1f3f7d;color:#fff"><div><h2>${tunggu.length} formula menunggu pengesahan Anda</h2><p>${tunggu.map((f) => esc(labelJ(cari('jalur', f.jalurId)) + ' F' + f.no)).join(', ')}</p></div><a class="btn" href="#persetujuan">Buka persetujuan</a></section>` : '')
    + `<section class="grid4">${angkaB('produk', 'produk', 'i1', `${fin}<small>/${D.jalur.length}</small>`, 'Formula Final')}${angkaB('jobdesk', 'cek', 'i2', `${T.filter((t) => t.status === 'Selesai').length}<small>/${T.length}</small>`, 'Tugas selesai')}${angkaB('timeline', 'timeline', 'i3', telat.length, 'Tugas terlambat', telat.length ? 'merah' : '')}${angkaB('kendala', 'awas', 'i4', kd.length, 'Kendala terbuka')}</section>
    <h2 class="sub">Progres produk</h2>
    <section class="grid7">${prod.map((p) => `<a class="pk" style="--w:${esc(p.warna)}" href="#produk-${esc(p.id)}">${gbr(p, 'height:128px')}<div><strong style="font-size:16px;line-height:1.2">${esc(p.nama)}</strong>${p.status === 'Dihentikan' ? chip('Dihentikan', 'bad') : jalurDari(p.id).map((j) => `<span class="kecil">${j.nama === 'Utama' ? '' : `<strong>${esc(j.nama)}:</strong> `}${esc(statusJ(j))}${langkah(j)}</span>`).join('')}</div></a>`).join('')}</section>
    <section class="dua" style="align-items:start"><div class="kartu tumpuk"><div class="baris antara"><h2>Tugas saya</h2><a href="#jobdesk">Buka Jobdesk</a></div>${saya.slice(0, 6).map((t) => `<div class="bhn"><strong style="flex:1 1 180px">${esc(baris1(t.judul))}</strong>${chipSisa(t)}</div>`).join('') || '<p class="mut">Tidak ada tugas yang berjalan.</p>'}</div>
    <div class="kartu tumpuk"><h2>Formula yang perlu dilanjutkan</h2>${lanjut.map((f) => { const j = cari('jalur', f.jalurId); return `<a class="jalur" href="#produk-${esc(j.produkId)}" data-buka="${esc(j.id)}"><span class="baris antara"><strong>${esc(labelJ(j))} F${f.no}</strong>${chip(f.status)}</span><span class="kecil mut">${f.status === 'Direview' ? `Diserahkan ${selisih(f.tglSerah, hariIni())} hari lalu, ${reviewDari(f.id).length} review masuk` : f.status === 'Belum lolos' ? (f.no < D.aturan.maksFormula ? `Lanjutkan ke F${f.no + 1}` : 'Sudah F' + f.no + ', perlu keputusan arah produk') : `${suara(f).length} dari ${f.pengesah.length} sudah memutuskan`}</span></a>`; }).join('') || `<p class="mut">${D.formula.length ? 'Tidak ada yang tertunda.' : 'Belum ada formula. Mulai dengan membuat F1 di menu Produk.'}</p>`}</div>
    ${admin() && telat.length ? `<div class="kartu tumpuk"><h2>Terlambat di tim</h2>${telat.slice(0, 8).map((t) => `<div class="bhn"><strong style="flex:1 1 180px">${esc(baris1(t.judul))}<br><span class="kecil mut">${esc(picTeks(t.pic).join(', ') || 'Belum ada PIC')}</span></strong>${chipSisa(t)}</div>`).join('')}</div>` : ''}
    ${izin.length ? `<div class="kartu tumpuk"><h2>Izin hampir habis</h2>${izin.map((x) => `<a class="jalur" href="#produk-${esc(x.produkId)}"><span class="baris antara"><strong>${esc(namaKel(x.produkId))}, ${esc(x.jenis)}</strong>${chip(sisaTeks(selisih(hariIni(), x.berlaku)), 'bad')}</span></a>`).join('')}</div>` : ''}
    ${admin() ? `<div class="kartu tumpuk"><h2>Aktivitas terakhir</h2>${D.aktivitas.slice(0, 8).map((a) => `<div><strong>${esc(a.nama)}</strong> ${esc(a.aksi)}${a.rincian ? ', ' + esc(a.rincian) : ''}<br><span class="kecil mut">${waktu(a.waktu)}</span></div>`).join('') || '<p class="mut">Belum ada aktivitas.</p>'}</div>` : ''}</section>`;
}
const izinDekat = () => D.izin.filter((x) => x.berlaku && selisih(hariIni(), x.berlaku) <= 90).sort((a, b) => a.berlaku.localeCompare(b.berlaku));

/* ==================== TIMELINE ==================== */
function rentangFormula(j) {
  const fs = formulaDari(j.id); if (!fs.length) return null;
  const a = fs[fs.length - 1], fin = a.status === 'Final', akhir = fin ? a.tglPutus : j.target || [hariIni(), a.tglSerah, a.tglPutus, a.tglMinta].sort().pop();
  return { j, fs, fin, mulai: fs[0].tglMinta, akhir: akhir < fs[0].tglMinta ? fs[0].tglMinta : akhir, telat: !fin && !!j.target && j.target < hariIni() };
}
function hTimeline() {
  const T = tugasHidup(), L = D.atur.launching, F = D.jalur.map(rentangFormula).filter(Boolean);
  const semua = [hariIni(), L, ...T.flatMap((t) => [t.mulai, t.tenggat]), ...F.flatMap((f) => [f.mulai, f.akhir])].filter(Boolean).sort();
  const a = keTgl(semua[0]), z = keTgl(semua[semua.length - 1]);
  const kini = keTgl(hariIni()), senin = new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() - (kini.getDay() + 6) % 7 + tlGeser * 7);
  const awal = tlBulan ? new Date(a.getFullYear(), a.getMonth(), 1) : senin, jml = Math.min(36, Math.max(6, (z.getFullYear() - a.getFullYear()) * 12 + z.getMonth() - a.getMonth() + 1));
  const akhir = tlBulan ? new Date(a.getFullYear(), a.getMonth() + jml, 1) : new Date(awal.getFullYear(), awal.getMonth(), awal.getDate() + 28), hari = Math.round((akhir - awal) / 864e5);
  const px = (s) => Math.max(0, Math.min(100, Math.round((keTgl(s) - awal) / 864e5) / hari * 100));
  const dalam = (m, e) => keTgl(e) >= awal && keTgl(m) < akhir, setengah = tlBulan ? 0 : 50 / hari;
  const garis = `${dalam(hariIni(), hariIni()) ? `<i class="gr kini" style="left:${px(hariIni()) + setengah}%"></i>` : ''}${L && dalam(L, L) ? `<i class="gr" style="left:${px(L)}%"></i>` : ''}`;
  const lebar = (m, e) => Math.min(100 - px(m), px(e) - px(m) + 100 / hari);
  const btg = (m, e, k, isi, attr) => !dalam(m, e) ? `<span class="luar ${keTgl(e) < awal ? '' : 'kanan'}">${tgl(m, { day: 'numeric', month: 'short' })} sampai ${tgl(e, { day: 'numeric', month: 'short' })}</span>` : `<button class="btg ${k || 'abu'}" style="left:${px(m)}%;width:max(14px,${lebar(m, e).toFixed(3)}%)" ${attr}>${isi}</button>`;
  const bt = (t) => { const m = t.mulai || t.tenggat, e = t.tenggat && t.tenggat >= m ? t.tenggat : m, w = peringatan(t).length; return `<div class="tl"><div class="nm">${w ? `<span class="awas" title="Perlu diperiksa">${ikon('awas', 16)}</span>` : ''}<span>${esc(baris1(t.judul))}${tlOrang ? `<small>${esc(namaKel(t.kelompok))}</small>` : `<small>${esc(picTeks(t.pic).join(', ') || 'Belum ada PIC')}</small>`}</span></div><div class="jl">${garis}${btg(m, e, WARNA_T[statusT(t)], '', `data-a="tugasForm" data-id="${esc(t.id)}" aria-label="${esc(`${baris1(t.judul)}, ${statusT(t)}, ${tgl(m)} sampai ${tgl(e)}`)}"`)}</div></div>`; };
  const bf = (f) => { return `<div class="tl"><div class="nm"><span>${f.j.nama === 'Utama' ? 'Formula' : 'Formula ' + esc(f.j.nama)}<small>${f.fin ? 'Sudah Final' : f.j.target ? 'Target Final ' + tgl(f.j.target) : 'Target Final belum diisi'}</small></span></div><div class="jl">${garis}${btg(f.mulai, f.akhir, f.fin ? 'ok' : f.telat ? 'bad' : 'biru', f.fs.filter((x) => x.tglSerah && dalam(x.tglSerah, x.tglSerah)).map((x) => `<s style="left:${Math.max(0, Math.min(100, (px(x.tglSerah) + setengah - px(f.mulai)) / lebar(f.mulai, f.akhir) * 100))}%">F${x.no}</s>`).join(''), `data-a="jalurTarget" data-id="${esc(f.j.id)}" aria-label="${esc(labelJ(f.j))}, formula, ${tgl(f.mulai)} sampai ${tgl(f.akhir)}"`)}</div></div>`; };
  const kel = [], seri = (a, b) => (a.mulai || a.tenggat).localeCompare(b.mulai || b.tenggat);
  if (tlOrang) { orangAktif().forEach((s) => { const t = T.filter((x) => picId(x, s.id)); if (t.length) kel.push([nama(s), t.sort(seri).map(bt)]); }); const t = T.filter((x) => !x.pic.length); if (t.length) kel.push(['Belum ada PIC', t.map(bt)]); } else {
    D.produk.slice().sort(urut).forEach((p) => { const b = [...F.filter((f) => f.j.produkId === p.id).map(bf), ...T.filter((t) => t.kelompok === p.id).sort(seri).map(bt)]; if (b.length) kel.push([p.nama, b]); });
    [...new Set(T.filter((t) => !cari('produk', t.kelompok)).map((t) => namaKel(t.kelompok)))].forEach((k) => kel.push([k, T.filter((t) => !cari('produk', t.kelompok) && namaKel(t.kelompok) === k).sort(seri).map(bt)]));
  }
  const bln = Array.from({ length: jml }, (_, i) => new Date(awal.getFullYear(), awal.getMonth() + i, 1));
  const hr = Array.from({ length: 28 }, (_, i) => new Date(awal.getFullYear(), awal.getMonth(), awal.getDate() + i));
  const kepala = tlBulan ? '' : hr.map((d, i) => `<span class="hr ${d.getTime() === kini.getTime() ? 'ini' : ''}" style="left:${i / 28 * 100}%;width:${100 / 28}%">${i % 7 === 0 || d.getDate() === 1 ? `<em>${d.toLocaleDateString('id-ID', { month: 'short' })}</em>` : ''}<small>${'MSSRKJS'[d.getDay()]}</small>${d.getDate()}</span>`).join('');
  const w = T.map((t) => [t, peringatan(t)]).filter((x) => x[1].length);
  return judul('Timeline', L ? `Target launching ${tgl(L)}, ${sisaTeks(selisih(hariIni(), L)).toLowerCase()}.` : 'Target launching belum diisi.', `${admin() ? '<button class="btn" data-a="aturLaunching">Atur launching</button>' : ''}<button class="btn" data-a="excel">Unduh Excel</button>${bolehUbah() ? '<button class="btn p" data-a="tugasForm">+ Tambah pekerjaan</button>' : ''}`)
    + (w.length ? `<section class="kartu tumpuk" style="background:#fff3d8"><h2>Perlu diperiksa</h2>${w.map(([t, x]) => `<div><strong>${esc(baris1(t.judul))}</strong> (${esc(namaKel(t.kelompok))}): ${esc(x.join('; '))}.</div>`).join('')}</section>` : '')
    + `<div class="pilih"><button class="btn ${tlOrang ? '' : 'p'}" data-a="tlMode" data-m="" aria-pressed="${!tlOrang}">Per produk</button><button class="btn ${tlOrang ? 'p' : ''}" data-a="tlMode" data-m="1" aria-pressed="${tlOrang}">Per orang</button><i class="sp"></i><button class="btn ${tlBulan ? '' : 'p'}" data-a="tlSkala" data-m="" aria-pressed="${!tlBulan}">Harian</button><button class="btn ${tlBulan ? 'p' : ''}" data-a="tlSkala" data-m="1" aria-pressed="${tlBulan}">Bulanan</button>${tlBulan ? '' : `<button class="btn" data-a="tlGeser" data-n="-2">Mundur</button>${tlGeser ? '<button class="btn" data-a="tlGeser" data-n="0">Minggu ini</button>' : ''}<button class="btn" data-a="tlGeser" data-n="2">Maju</button>`}</div>`
    + (kel.length ? `<section class="kartu gantt ${tlBulan ? '' : 'harian'}"><div style="min-width:${tlBulan ? 230 + jml * 104 : 1070}px"><div class="tl kepala"><div class="nm"></div><div class="jl">${kepala || bln.map((b) => `<span style="left:${(b - awal) / 864e5 / hari * 100}%">${b.toLocaleDateString('id-ID', { month: 'short' })}${b.getMonth() === 0 || b === bln[0] ? ' ' + b.getFullYear() : ''}</span>`).join('')}</div></div>${kel.map(([k, b]) => `<h3>${esc(k)}</h3>${b.join('')}`).join('')}</div></section>
      <section class="tlhp tumpuk">${T.filter((t) => t.status !== 'Selesai').sort(urutTenggat).map((t) => kartuTugas(t, true)).join('') || '<div class="kartu">Tidak ada pekerjaan yang berjalan.</div>'}</section>
      <div class="baris kecil">${chip('Selesai', 'ok')}${chip('Berjalan', 'biru')}${chip('Terlambat', 'bad')}${chip('Belum mulai')}${chip('Ditunda', 'mid')}<span class="mut">Garis merah: hari ini.${L ? ' Garis putus-putus: launching.' : ''}</span></div>`
      : `<section class="kartu">${kosong('Timeline masih kosong', 'Pekerjaan muncul di sini setelah MOM diterbitkan, formula dibuat, atau ditambah langsung.', bolehUbah() ? '<div class="baris"><button class="btn p" data-a="tugasForm">+ Tambah pekerjaan</button>' + tombolContoh() + '</div>' : '')}</section>`);
}

/* ==================== JOBDESK ==================== */
function kartuTugas(t, pic) {
  const ubah = bolehTugas(t), asal = t.sumber === 'MOM' ? 'Dari MOM' : 'Dari Timeline';
  return `<article class="tj ${lewat(t) ? 'telat' : ''}"><div class="baris antara" style="align-items:flex-start"><strong style="flex:1 1 160px">${esc(baris1(t.judul))}</strong>${chipSisa(t)}</div>${t.judul.includes('\n') ? `<p class="kecil" style="white-space:pre-wrap">${esc(t.judul.split('\n').slice(1).join('\n'))}</p>` : ''}${t.keterangan ? `<p class="kecil" style="white-space:pre-wrap">${esc(t.keterangan)}</p>` : ''}
  <p class="kecil mut">${esc([t.tenggat ? 'Due date ' + tgl(t.tenggat) : 'Tanpa due date', pic ? picTeks(t.pic).join(', ') || 'Belum ada PIC' : '', namaKel(t.kelompok), asal].filter(Boolean).join(', '))}</p>
  ${ubah || bolehStatusT(t) ? `<div class="baris">${bolehStatusT(t) ? selStatus(t, `data-ts="${esc(t.id)}"`) : ''}${ubah ? `<button class="btn l" data-a="tugasForm" data-id="${esc(t.id)}">Ubah</button>` : ''}</div>` : ''}</article>`;
}
function hJobdesk() {
  if (jobSemua === null) jobSemua = admin() || !bolehUbah();
  const T = tugasHidup(), orang = jobSemua ? orangAktif() : orangAktif().filter((s) => s.id === D.saya.id), rutin = (cari('staff', D.saya.id) || {}).tugas || [];
  const tanpa = T.filter((t) => !t.pic.length && t.status !== 'Selesai');
  return judul('Jobdesk', 'Tugas dari MOM dan Timeline, dikelompokkan per orang.', bolehUbah() ? '<button class="btn p" data-a="tugasForm">+ Tambah pekerjaan</button>' : '')
    + `<div class="pilih"><button class="btn ${jobSemua ? '' : 'p'}" data-a="jobMode" data-m="" aria-pressed="${!jobSemua}">Tugas saya</button><button class="btn ${jobSemua ? 'p' : ''}" data-a="jobMode" data-m="1" aria-pressed="${jobSemua}">Semua orang</button></div>
    <section class="dua jobs">${orang.map((s) => { const t = T.filter((x) => picId(x, s.id)), jalan = t.filter((x) => x.status !== 'Selesai').sort(urutTenggat), sls = t.filter((x) => x.status === 'Selesai').sort((a, b) => b.selesai.localeCompare(a.selesai)); return `<div class="kartu tumpuk"><div class="baris">${av(s)}<div style="flex:1 1 200px"><h2>${esc(nama(s))}</h2><span class="kecil mut">${esc(s.bagian.join(', ') || 'Bagian belum dipilih')}. ${sls.length} dari ${t.length} selesai.</span></div>${jalan.length ? `<button class="btn l" data-a="waOrang" data-id="${esc(s.id)}">Salin ke WhatsApp</button>` : ''}</div>${jalan.map((x) => kartuTugas(x)).join('') || '<p class="mut">Tidak ada tugas yang berjalan.</p>'}${sls.length ? `<details><summary>${sls.length} tugas selesai</summary><div class="tumpuk" style="margin-top:10px">${sls.slice(0, 30).map((x) => kartuTugas(x)).join('')}</div></details>` : ''}</div>`; }).join('')}
    ${!jobSemua ? `<div class="kartu tumpuk"><h2>Uraian tugas rutin</h2>${rutin.map((t) => `<div class="tg"><i></i>${esc(t)}</div>`).join('') || '<p class="mut">Belum diisi. Admin bisa mengisinya di Manajemen Staff.</p>'}</div>` : ''}
    ${jobSemua && tanpa.length ? `<div class="kartu tumpuk"><h2>Belum ada PIC</h2>${tanpa.map((x) => kartuTugas(x)).join('')}</div>` : ''}</section>`;
}
const pilihPic = (pic) => `<fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:700;padding:0;margin-bottom:8px">PIC</legend><div class="pilih">${[['ALL', 'ALL'], ...D.staff.filter((s) => s.aktif || pic.includes(s.id)).map((s) => [s.id, nama(s)])].map(([v, t]) => `<label><input type="checkbox" name="pic" value="${esc(v)}" ${pic.includes(v) ? 'checked' : ''}>${esc(t)}</label>`).join('')}</div></fieldset>`;
const bacaPic = (f) => { const p = $$('[name=pic]:checked', f).map((x) => x.value); return p.includes('ALL') ? ['ALL'] : p; };
function pilihKel(k) {
  const lain = [...new Set(['Launching', 'Umum', ...D.tugas.map((t) => t.kelompok).filter((x) => x && !cari('produk', x)), ...(k && !cari('produk', k) ? [k] : [])])];
  return `<label class="f">Kelompok<select class="in" name="kelompok">${D.produk.slice().sort(urut).map((p) => `<option value="${esc(p.id)}" ${p.id === k ? 'selected' : ''}>${esc(p.nama)}</option>`).join('')}${lain.map((x) => `<option ${x === (k || 'Umum') ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="_baru">Kelompok baru</option></select></label>`;
}

/* ==================== DATA CONTOH ==================== */
/** Hanya muncul untuk Admin selama belum ada MOM. Menghapus MOM contohnya sekaligus menghapus semua tugasnya. */
const tombolContoh = () => admin() && !D.mom.length ? '<button class="btn" data-a="isiContoh">Isi contoh</button>' : '';
async function isiContoh() {
  if (sibuk || !confirm('Isi satu MOM contoh dengan 4 pekerjaan? Nanti bisa dihapus lewat tombol Hapus MOM.')) return;
  sibuk = true; kabar('Mengisi contoh. Tunggu beberapa detik…');
  try {
    const id = (n) => (D.staff.find((s) => s.aktif && s.nama.toLowerCase().startsWith(n)) || {}).id;
    let r = await kirim('mom.buat', { topik: 'CONTOH: Meeting General', tanggal: '2026-12-30' });
    const m = r.hasil.id, L = [
      ['Tentukan produk yang akan difixkan', '2026-12-30', '2026-12-30', ['himdi', 'nunu', 'anjas'], 'Selesai', 'Diputuskan di rapat'],
      ['Bahas revisi produk yang sampelnya sudah keluar', '2026-12-30', '2026-12-30', ['shinta'], 'Selesai', 'Catat revisi tiap produk'],
      ['Desain kemasan produk yang sudah fix', '2027-01-04', '2027-01-11', ['pikri'], 'On Schedule', 'Mulai 4 Januari'],
      ['Pembuatan sampel terbaru', '2027-01-05', '2027-01-07', ['nunu', 'shinta'], 'On Schedule', 'Sesuai hasil revisi']];
    const x = r.data.mom.find((y) => y.id === m);
    r = await kirim('mom.simpan', { id: m, diubah: x.diubah, kepala: { topik: x.topik, tanggal: x.tanggal, jam: '', lokasi: x.lokasi, hadir: D.staff.filter((s) => s.aktif).map((s) => s.id), tamu: '' }, baris: L.map(([judul, mulai, tenggat, pic, status, keterangan], i) => ({ id: 'baru' + i, ubah: { judul, mulai, tenggat, pic: pic.map(id).filter(Boolean), status, keterangan } })) });
    r = await kirim('mom.terbit', { id: m, diubah: r.hasil.diubah });
    D = r.data; diperbarui = new Date(); tlBulan = false; tlGeser = 0;
    kabar('Contoh sudah terisi.');
    if (rute() === 'timeline') gambar(); else location.hash = 'timeline';
  } catch (e) { kabar(e.message, true); } finally { sibuk = false; }
}

/* ==================== NOTULEN (MOM) ==================== */
const momMilik = (m) => bolehUbah() && (admin() || m.staffId === D.saya.id);
function hMom() {
  const L = D.mom.slice().sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.diubah.localeCompare(a.diubah));
  return judul('Notulen (MOM)', 'Diketik langsung di lembarnya, seperti hasil PDF.', bolehUbah() ? '<button class="btn p" data-a="momBaru">+ MOM baru</button>' : '')
    + (L.length ? `<section class="dua">${L.map((m) => { const t = m.baris.map((id) => cari('tugas', id)).filter(Boolean), s = t.filter((x) => x.status === 'Selesai').length; return `<a class="kartu tumpuk" style="text-decoration:none;color:var(--ink)" href="#mom-${esc(m.id)}"><div class="baris antara"><h2>${esc(m.topik)}</h2>${m.terbit ? chip('Terbit', 'ok') : chip('Draf', 'mid')}</div><p class="mut">${tglPanjang(m.tanggal)}${m.lokasi ? ', ' + esc(m.lokasi) : ''}</p><p>${t.length} poin, ${s} selesai${m.nomor ? `<br><span class="kecil mut">${esc(m.nomor)}</span>` : ''}</p></a>`; }).join('')}</section>`
      : `<section class="kartu">${kosong('Belum ada notulen', 'Buat MOM pertama, lalu ketik poin rapatnya baris demi baris.', bolehUbah() ? '<div class="baris"><button class="btn p" data-a="momBaru">+ MOM baru</button>' + tombolContoh() + '</div>' : '')}</section>`);
}
const KOLOM_B = ['judul', 'tenggat', 'pic', 'status', 'keterangan', 'kelompok', 'mulai', 'setelahFinal'];
const ringkasB = (t) => Object.fromEntries(KOLOM_B.map((k) => [k, k === 'pic' ? t.pic.slice() : k === 'setelahFinal' ? !!t[k] : t[k]]));
const barisBaru = (o = {}) => ({ id: 'baru' + Math.random().toString(36).slice(2, 10), judul: '', tenggat: '', pic: [], status: 'On Schedule', keterangan: '', kelompok: '', mulai: '', setelahFinal: false, terbit: '', ...o });
function bukaMom(m) {
  M = { id: m.id, diubah: m.diubah, kotor: false, versi: 0, kepala: { topik: m.topik, tanggal: m.tanggal, jam: m.jam, lokasi: m.lokasi, hadir: m.hadir.slice(), tamu: m.tamu }, baris: [], awal: {}, kabar: 'Semua perubahan tersimpan' };
  m.baris.map((id) => cari('tugas', id)).filter(Boolean).forEach((t) => { M.awal[t.id] = ringkasB(t); M.baris.push({ id: t.id, terbit: t.terbit, ...ringkasB(t) }); });
  if (momMilik(m) && !M.baris.length) M.baris.push(barisBaru());
}
function barisMom(b, i, ro) {
  const t = cari('tugas', b.id), isi = !ro && (!t || bolehTugas(t)), st = !ro && (!t || bolehStatusT(t)), mati = isi ? '' : 'disabled';
  const v = { ...b, terbit: b.terbit };
  return `<tr data-id="${esc(b.id)}"><td class="no">${i + 1}</td><td data-l="Topic"><textarea class="auto" rows="1" data-k="judul" aria-label="Topic baris ${i + 1}" placeholder="Ketik di sini" maxlength="1000" ${mati}>${esc(b.judul)}</textarea></td><td data-l="Due date"><input type="date" data-k="tenggat" aria-label="Due date baris ${i + 1}" value="${esc(b.tenggat)}" ${mati}></td><td data-l="PIC"><button type="button" class="pc" data-a="momPic" ${isi ? '' : 'disabled data-mati="1"'} aria-label="PIC baris ${i + 1}">${picTeks(b.pic, true).map(esc).join('<br>') || '<span class="mut">Pilih PIC</span>'}</button></td><td data-l="Status">${selStatus(v, `data-k="status" ${st ? '' : 'disabled'}`)}</td><td data-l="Keterangan"><textarea class="auto" rows="1" data-k="keterangan" aria-label="Keterangan baris ${i + 1}" placeholder="${ro ? '' : 'Boleh kosong'}" maxlength="1000" ${mati}>${esc(b.keterangan)}</textarea></td>${ro ? '' : `<td class="al"><button type="button" class="btn l mini" data-a="momOpsi" aria-label="Pilihan baris ${i + 1}" title="Kelompok, buat formula, atau hapus">${ikon('opsi')}</button></td>`}</tr>`;
}
function hMomIsi(m) {
  if (!M || M.id !== m.id) bukaMom(m);
  const ro = !momMilik(m), k = M.kepala, mati = ro ? 'disabled' : '', belum = !m.terbit || M.baris.some((b) => !b.terbit && (b.judul || b.keterangan));
  return `<div class="baris antara"><a href="#mom" style="font-weight:700">Kembali ke daftar MOM</a><div class="baris">${m.terbit ? chip('Terbit', 'ok') : chip('Draf', 'mid')}<span id="momKabar" class="kecil mut" role="status">${esc(ro ? 'Hanya notulis dan Admin yang bisa mengubah' : M.kabar)}</span></div></div>
  <div class="baris">${!ro && belum ? `<button class="btn g" data-a="momTerbit">${m.terbit ? 'Terbitkan baris baru' : 'Terbitkan MOM'}</button>` : ''}<button class="btn" data-a="momPdf">Ekspor PDF</button><button class="btn" data-a="momWa">Salin ke WhatsApp</button>${ro ? '' : '<button class="btn r" data-a="momHapus">Hapus MOM</button>'}</div>
  <section class="lembar" id="lembar"><div class="lbr">${KOP}<div class="badan"><h1>MINUTES OF MEETING</h1><p class="nomor">${m.nomor ? 'Nomor: ' + esc(m.nomor) : 'Nomor diisi otomatis saat diterbitkan'}</p>
  <table class="info"><tbody><tr><th scope="row">Topic</th><td><input data-h="topik" aria-label="Topic rapat" maxlength="160" value="${esc(k.topik)}" ${mati}></td></tr><tr><th scope="row">Date and time</th><td><div class="baris" style="gap:0"><input data-h="tanggal" type="date" aria-label="Tanggal rapat" style="width:160px" value="${esc(k.tanggal)}" ${mati}><input data-h="jam" type="time" aria-label="Jam rapat" style="width:130px" value="${esc(k.jam)}" ${mati}></div></td></tr><tr><th scope="row">Company</th><td class="tt1">PT. Global Heksa Natura</td></tr><tr><th scope="row">Project</th><td class="tt1">Project Geiko 2027</td></tr><tr><th scope="row">Location</th><td><input data-h="lokasi" aria-label="Lokasi" maxlength="160" value="${esc(k.lokasi)}" ${mati}></td></tr><tr><th scope="row">Attendees</th><td><button type="button" class="pc" data-a="momHadir" ${ro ? 'disabled data-mati="1"' : ''}>${esc(hadirTeks(k).join(', ')) || '<span class="mut">Pilih peserta rapat</span>'}</button></td></tr></tbody></table>
  <table class="mom"><colgroup><col style="width:44px"><col><col style="width:150px"><col style="width:160px"><col style="width:142px"><col style="width:23%">${ro ? '' : '<col style="width:56px">'}</colgroup><thead><tr><th>No</th><th>Topic point discussed</th><th>Due date</th><th>PIC</th><th>Status</th><th>Keterangan</th>${ro ? '' : '<th class="al"></th>'}</tr></thead><tbody id="mb">${M.baris.map((b, i) => barisMom(b, i, ro)).join('')}</tbody></table></div></div></section>
  ${ro ? '' : '<div class="baris"><button class="btn p" data-a="momTambah">+ Tambah baris</button><span class="kecil mut">Enter: baris baru. Shift + Enter: turun di kotak yang sama. Tempel beberapa baris dari Excel atau WhatsApp juga bisa.</span></div>'}`;
}
const hadirTeks = (k) => [...k.hadir.map((id) => nama(cari('staff', id))), ...k.tamu.split(',').map((x) => x.trim()).filter(Boolean)];
const pasFit = (a) => { a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; };
function gambarBaris(fokus, k = 'judul') {
  $('#mb').innerHTML = M.baris.map((b, i) => barisMom(b, i, false)).join('');
  $$('#mb textarea').forEach(pasFit);
  if (fokus) $(`#mb tr[data-id="${fokus}"] [data-k=${k}]`)?.focus();
}
const barisDari = (el) => M.baris.find((b) => b.id === el.closest('tr').dataset.id);
const kabarMom = (t) => { if (M) M.kabar = t; const e = $('#momKabar'); if (e) e.textContent = t; };
let jamMom;
function tandaiMom() {
  M.kotor = true; M.versi++; kabarMom('Belum tersimpan…');
  if (!$('[data-a=momTerbit]') && M.baris.some((b) => !b.terbit && b.judul)) $('[data-a=momPdf]').insertAdjacentHTML('beforebegin', '<button class="btn g" data-a="momTerbit">Terbitkan baris baru</button>');
  clearTimeout(jamMom); jamMom = setTimeout(simpanMom, 2000);
}
/** Simpan otomatis. Hanya kolom yang berubah yang dikirim. Hasilnya true kalau semuanya sudah tersimpan. */
async function simpanMom() {
  const m = M;
  clearTimeout(jamMom);
  if (!m) return true;
  if (m.jalan) await m.jalan;
  if (!m.kotor) return true;
  if (m.usang) { kabar('MOM ini diubah di tempat lain. Muat ulang dulu.', true); return false; }
  m.jalan = (async () => {
    const versi = m.versi, kirimB = m.baris.filter((b) => !b.id.startsWith('baru') || b.judul.trim() || b.keterangan.trim() || b.tenggat || b.pic.length), salinan = kirimB.map((b) => [b, ringkasB(b)]);
    if (M === m) kabarMom('Menyimpan…');
    try {
      const r = await kirim('mom.simpan', { id: m.id, diubah: m.diubah, kepala: m.kepala, baris: salinan.map(([b, s]) => { const a = m.awal[b.id]; return { id: b.id, ubah: a ? Object.fromEntries(KOLOM_B.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(s[k])).map((k) => [k, s[k]])) : s }; }) });
      if (!D) return false;
      D = r.data; diperbarui = new Date(); m.diubah = r.hasil.diubah;
      salinan.forEach(([b, s]) => { const id = r.hasil.peta[b.id]; if (id) { const tr = M === m && $(`#mb tr[data-id="${b.id}"]`); b.id = id; if (tr) tr.dataset.id = id; } m.awal[b.id] = s; });
      if (m.versi === versi) { m.kotor = false; if (M === m) kabarMom('Tersimpan ' + jamKini()); } else if (M === m) { clearTimeout(jamMom); jamMom = setTimeout(simpanMom, 800); }
      return true;
    } catch (e) {
      if (e.kode === 'SESI') { keluar('Sesi berakhir. Silakan masuk lagi.'); return false; }
      if (e.kode === 'USANG') m.usang = true;
      if (M === m) kabarMom('Belum tersimpan: ' + e.message);
      kabar(e.message, true);
      return false;
    }
  })();
  const ok = await m.jalan; m.jalan = null;
  return ok && (!m.kotor || simpanMom());
}
function cetakMom(m) {
  const t = m.baris.map((id) => cari('tugas', id)).filter(Boolean);
  cetakIsi(`MOM ${m.topik} ${m.tanggal}`, true, `<div class="lbr mendatar">${KOP}<div class="badan"><h1>MINUTES OF MEETING</h1><p class="nomor">${m.nomor ? 'Nomor: ' + esc(m.nomor) : 'DRAF, belum diterbitkan'}</p><table><tbody>${[['Topic', esc(m.topik)], ['Date and time', tglPanjang(m.tanggal) + (m.jam ? ', ' + m.jam.replace(':', '.') : '')], ['Company', 'PT. Global Heksa Natura'], ['Project', 'Project Geiko 2027'], ['Location', esc(m.lokasi)], ['Attendees', esc(hadirTeks(m).join(', '))]].map(([a, b]) => `<tr><th scope="row" style="width:16%">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>
  <table class="isi"><thead><tr><th style="width:5%">No</th><th>Topic point discussed</th><th style="width:12%">Due date</th><th style="width:17%">PIC</th><th style="width:11%">Status</th><th style="width:22%">Keterangan</th></tr></thead><tbody>${t.map((x, i) => `<tr><td>${i + 1}</td><td class="pre">${esc(x.judul)}</td><td>${tgl(x.tenggat)}</td><td>${picTeks(x.pic, true).map(esc).join('<br>')}</td><td><b class="s-${WARNA_T[lewat(x) ? 'Terlambat' : x.status]}">${lewat(x) ? 'Terlambat' : x.status}</b></td><td class="pre">${esc(x.keterangan)}</td></tr>`).join('')}</tbody></table></div><footer><span>Dokumen internal Project Geiko</span><span>Dicetak ${waktu(new Date().toISOString())}</span></footer></div>`);
}

/* ==================== KENDALA DAN KOMPETITOR ==================== */
function hKendala() {
  const L = D.kendala.filter((k) => (k.status === 'Selesai') === kendalaSelesai).sort((a, b) => ['Tinggi', 'Sedang', 'Rendah'].indexOf(a.dampak) - ['Tinggi', 'Sedang', 'Rendah'].indexOf(b.dampak) || a.tanggal.localeCompare(b.tanggal)), n = D.kendala.filter((k) => k.status !== 'Selesai').length;
  return judul('Kendala', `${n} kendala masih terbuka.`, bolehUbah() ? '<button class="btn p" data-a="kendalaForm">+ Catat kendala</button>' : '')
    + `<div class="pilih"><button class="btn ${kendalaSelesai ? '' : 'p'}" data-a="kendalaMode" data-m="" aria-pressed="${!kendalaSelesai}">Terbuka</button><button class="btn ${kendalaSelesai ? 'p' : ''}" data-a="kendalaMode" data-m="1" aria-pressed="${kendalaSelesai}">Selesai</button></div>`
    + (L.length ? `<section class="dua">${L.map((k) => `<article class="kartu tumpuk"><div class="baris antara" style="align-items:flex-start"><h2 style="flex:1 1 200px">${esc(k.judul)}</h2>${chip('Dampak ' + k.dampak.toLowerCase(), { Tinggi: 'bad', Sedang: 'mid', Rendah: '' }[k.dampak])}</div>${k.rincian ? `<p style="white-space:pre-wrap">${esc(k.rincian)}</p>` : ''}${k.solusi ? `<div class="bhn" style="display:block"><strong>Solusi</strong><p style="white-space:pre-wrap">${esc(k.solusi)}</p></div>` : ''}<p class="kecil mut">${esc([k.produkId ? namaKel(k.produkId) : 'Umum', picTeks(k.pic).join('') || 'Belum ada PIC', k.selesai ? `Selesai dalam ${selisih(k.tanggal, k.selesai)} hari` : `Terbuka ${selisih(k.tanggal, hariIni())} hari`].join(', '))}</p><div class="baris">${chip(k.status, { Terbuka: 'bad', Ditangani: 'mid', Selesai: 'ok' }[k.status])}${bolehUbah() ? `<button class="btn l" data-a="kendalaForm" data-id="${esc(k.id)}">Ubah</button>` : ''}</div></article>`).join('')}</section>`
      : `<section class="kartu">${kosong(kendalaSelesai ? 'Belum ada kendala yang selesai' : 'Tidak ada kendala', kendalaSelesai ? 'Kendala yang sudah ada solusinya muncul di sini.' : 'Catat di sini kalau ada yang menghambat, misalnya sampel terlambat.', '', kendalaSelesai ? 'baca' : 'senang')}</section>`);
}
const rupiah = (n) => 'Rp' + angka(n, 0);
function hKompetitor() {
  return judul('Kompetitor', 'Pembanding produk sejenis untuk tiap produk Geiko.', bolehUbah() ? '<button class="btn p" data-a="kompForm">+ Tambah kompetitor</button>' : '')
    + D.produk.slice().sort(urut).map((p) => { const L = D.kompetitor.filter((k) => k.produkId === p.id), h = L.map((k) => Number(k.harga)).filter(Boolean); return `<section class="kartu tumpuk"><div class="baris antara"><div class="baris" style="flex-wrap:nowrap">${gbr(p, 'width:52px;height:64px;border-radius:14px;flex:none')}<div><h2>${esc(p.nama)}</h2><span class="kecil mut">${[p.hpp ? 'HPP Geiko ' + rupiah(p.hpp) : 'HPP Geiko belum diisi', h.length ? `harga kompetitor ${rupiah(Math.min(...h))}${h.length > 1 ? ' sampai ' + rupiah(Math.max(...h)) : ''}` : ''].filter(Boolean).join(', ')}</span></div></div>${bolehUbah() ? `<button class="btn l" data-a="kompForm" data-p="${esc(p.id)}">+ Tambah</button>` : ''}</div>${L.length ? `<div class="gulir"><table class="t" style="min-width:820px"><thead><tr><th scope="col">Merek</th><th scope="col">Ukuran</th><th scope="col">Harga</th><th scope="col">Kelebihan</th><th scope="col">Kekurangan</th><th scope="col">Dicek</th><th></th></tr></thead><tbody>${L.map((k) => `<tr><th scope="row">${k.tautan && /^https?:\/\//i.test(k.tautan) ? `<a href="${esc(k.tautan)}" target="_blank" rel="noopener noreferrer">${esc(k.merek)}</a>` : esc(k.merek)}<br><span class="kecil mut">${esc(k.produk)}</span></th><td>${esc(k.ukuran)}</td><td>${k.harga ? rupiah(k.harga) : ''}</td><td>${esc(k.kelebihan)}</td><td>${esc(k.kekurangan)}</td><td>${tgl(k.tanggal)}</td><td>${bolehUbah() ? `<button class="btn l" data-a="kompForm" data-id="${esc(k.id)}">Ubah</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Belum ada pembanding.</p>'}</section>`; }).join('');
}

/* ==================== PELENGKAP HALAMAN FORMULA ==================== */
function pelengkap(p, j, f) {
  const tim = bolehUbah(), fin = jalurDari(p.id).some((x) => (akhirDari(x.id) || {}).status === 'Final'), izin = D.izin.filter((x) => x.produkId === p.id);
  const ft = f ? D.foto.filter((x) => x.formulaId === f.id) : [], ko = f ? D.komentar.filter((x) => x.formulaId === f.id) : [];
  return `<section class="dua">${f ? `<div class="kartu tumpuk"><div class="baris antara"><h2>Foto perkembangan F${f.no}</h2>${tim ? `<label class="btn l">+ Foto<input type="file" accept="image/*" data-foto="${esc(f.id)}" class="sr"></label>` : ''}</div>${ft.length ? `<div class="fotos">${ft.map((x) => `<button class="ft" data-a="fotoBuka" data-id="${esc(x.id)}" aria-label="Foto ${tgl(x.tanggal)} oleh ${esc(x.nama)}"><img data-muat="${esc(x.id)}" alt="${esc(x.catatan || 'Foto sampel')}" ${fotoSimpanan[x.id] ? `src="${fotoSimpanan[x.id]}"` : ''}><span>${tgl(x.tanggal)}</span></button>`).join('')}</div>` : '<p class="mut">Belum ada foto.</p>'}</div>
  ${D.saya.bolehKomposisi ? `<div class="kartu tumpuk"><h2>Komentar F${f.no}</h2>${ko.map((x) => `<div class="bhn" style="display:block"><div class="baris antara"><strong>${esc(x.nama)}</strong><span class="kecil mut">${waktu(x.waktu)}</span></div><p style="white-space:pre-wrap">${esc(x.isi)}</p>${admin() || x.staffId === D.saya.id ? `<button class="teks" data-a="komentarHapus" data-id="${esc(x.id)}">Hapus</button>` : ''}</div>`).join('') || '<p class="mut">Belum ada komentar.</p>'}${tim ? `<form id="fkom" class="baris" data-id="${esc(f.id)}"><input class="in" name="isi" style="flex:1 1 200px;width:auto" placeholder="Tulis komentar" aria-label="Tulis komentar" maxlength="1000"><button class="btn p">Kirim</button></form>` : ''}</div>` : ''}` : ''}
  <div class="kartu tumpuk"><h2>HPP dan izin</h2>${fin ? '' : '<p class="kecil mut">Biasanya diisi setelah formula Final.</p>'}${D.saya.bolehKomposisi ? `<div class="bhn"><strong>HPP</strong><b>${p.hpp ? rupiah(p.hpp) : 'Belum diisi'}</b>${tim ? `<button class="btn l" data-a="hppForm" data-id="${esc(p.id)}">Ubah</button>` : ''}</div>` : ''}${izin.map((x) => { const n = x.berlaku ? selisih(hariIni(), x.berlaku) : null; return `<div class="bhn"><strong>${esc(x.jenis)}</strong>${chip(x.status, { 'Terbit': 'ok', 'Diproses': 'mid' }[x.status] || '')}<span class="kecil mut" style="flex:1 1 140px">${esc([x.nomor, x.berlaku ? 'berlaku sampai ' + tgl(x.berlaku) : ''].filter(Boolean).join(', '))}</span>${n !== null && n <= 90 ? chip(sisaTeks(n), 'bad') : ''}${tim ? `<button class="btn l" data-a="izinForm" data-p="${esc(p.id)}" data-id="${esc(x.id)}">Ubah</button>` : ''}</div>`; }).join('') || '<p class="mut">Belum ada izin yang dicatat.</p>'}${tim ? `<div><button class="btn l" data-a="izinForm" data-p="${esc(p.id)}">+ Izin</button></div>` : ''}</div>
  <div class="kartu tumpuk"><div class="baris antara"><h2>Cek label sebelum cetak</h2>${chip(`${p.label.length} dari ${LABEL.length}`, p.label.length === LABEL.length ? 'ok' : 'mid')}</div>${p.label.length === LABEL.length ? '<p>Label siap dicetak.</p>' : '<p class="kecil mut">Jangan cetak kemasan sebelum semuanya tercentang.</p>'}<div class="ceks">${LABEL.map((t, i) => `<label><input type="checkbox" data-label="${i}" data-p="${esc(p.id)}" ${p.label.includes(i) ? 'checked' : ''} ${tim ? '' : 'disabled'}>${t}</label>`).join('')}</div></div></section>`;
}
async function muatFoto() {
  for (const g of $$('img[data-muat]:not([src])')) {
    const id = g.dataset.muat;
    try { if (!fotoSimpanan[id]) fotoSimpanan[id] = (await kirim('foto.ambil', { id })).gambar; if (g.isConnected) g.src = fotoSimpanan[id]; } catch { g.alt = 'Foto gagal dimuat'; }
  }
}
async function unggahFoto(inp) {
  const file = inp.files[0]; if (!file) return;
  try {
    const b = await createImageBitmap(file), s = Math.min(1, 1200 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    const g = c.toDataURL('image/jpeg', .8);
    dialog('Tambah foto', `<img src="${g}" alt="Pratinjau foto" style="max-height:46vh;max-width:100%;border-radius:16px;justify-self:center"><label class="f">Catatan (boleh kosong)<input class="in" name="catatan" maxlength="200"></label>`, 'Simpan foto', (f) => simpan('foto.simpan', { formulaId: inp.dataset.foto, gambar: g, catatan: f.catatan.value }, 'Foto tersimpan.', { tetapKotor: true }));
  } catch { kabar('Foto tidak terbaca. Pakai format JPG atau PNG.', true); }
  inp.value = '';
}

/* ==================== LONCENG ==================== */
const kunciLihat = () => 'geiko_lihat_' + D.saya.id;
function daftarNotif() {
  const lihat = bacaLokal(kunciLihat()) || new Date(Date.now() - 7 * 864e5).toISOString(), h = [], T = tugasHidup();
  menungguSaya().forEach((f) => h.push({ t: `${labelJ(cari('jalur', f.jalurId))} F${f.no} menunggu persetujuan Anda`, s: 'Persetujuan', h: 'persetujuan', p: 1 }));
  T.filter((t) => milikSaya(t) && t.status === 'On Schedule' && t.tenggat && sisa(t) <= 3).sort(urutTenggat).forEach((t) => h.push({ t: baris1(t.judul), s: sisaTeks(sisa(t)), h: 'jobdesk', p: 1, m: sisa(t) <= 0 }));
  T.filter((t) => milikSaya(t) && t.staffId !== D.saya.id && t.terbit > lihat && t.status === 'On Schedule' && !(t.tenggat && sisa(t) <= 3)).forEach((t) => h.push({ t: baris1(t.judul), s: 'Tugas baru' + (t.tenggat ? ', due date ' + tgl(t.tenggat) : ''), h: 'jobdesk', p: 1 }));
  D.kendala.filter((k) => k.status !== 'Selesai' && k.pic.includes(D.saya.id)).forEach((k) => h.push({ t: k.judul, s: 'Kendala yang Anda tangani', h: 'kendala' }));
  if (admin() || D.saya.bagian.includes('Perizinan')) izinDekat().forEach((x) => h.push({ t: `${namaKel(x.produkId)}, ${x.jenis}`, s: 'Masa berlaku ' + sisaTeks(selisih(hariIni(), x.berlaku)).toLowerCase(), h: 'produk-' + x.produkId, p: 1 }));
  D.komentar.filter((k) => k.waktu > lihat && k.staffId !== D.saya.id).forEach((k) => { const f = cari('formula', k.formulaId), j = f && cari('jalur', f.jalurId); if (j) h.push({ t: `${k.nama}: ${k.isi.slice(0, 80)}`, s: `Komentar di ${labelJ(j)} F${f.no}`, h: 'produk-' + j.produkId, j: j.id, n: f.no, p: 1 }); });
  if (admin()) { const n = T.filter((t) => lewat(t) && !milikSaya(t)).length; if (n) h.push({ t: `${n} tugas tim terlambat`, s: 'Lihat di Dashboard', h: 'dashboard', p: 1, m: 1 }); }
  return h;
}

/* ==================== WHATSAPP ==================== */
function dialogWa(judulnya, teks) {
  dialog(judulnya, `<textarea class="in" name="teks" rows="11" aria-label="Isi pesan">${esc(teks)}</textarea><p class="kecil mut">Buka WhatsApp, pilih kontak atau grupnya, lalu kirim.</p><div><button type="button" class="btn l" data-a="salinTeks">Salin saja</button></div>`, 'Buka WhatsApp', (f) => { open('https://wa.me/?text=' + encodeURIComponent(f.teks.value), '_blank', 'noopener'); $('#dlg').close(); }, 'g');
}
const waTugas = (t, i) => `${i + 1}. ${baris1(t.judul)}: ${sisaTeks(sisa(t)).toLowerCase()}${t.tenggat ? ` (${tgl(t.tenggat)})` : ''}`;

/* ==================== EXCEL ==================== */
/** Membuat berkas .xlsx sederhana tanpa pustaka tambahan. */
function buatXlsx(lembar) {
  const te = new TextEncoder(), X = (s) => esc(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), kol = (n) => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const kp = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns = 'http://schemas.openxmlformats.org/', isi = {};
  isi['[Content_Types].xml'] = `${kp}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lembar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
  isi['_rels/.rels'] = `${kp}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  isi['xl/workbook.xml'] = `${kp}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets>${lembar.map((l, i) => `<sheet name="${X(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
  isi['xl/_rels/workbook.xml.rels'] = `${kp}<Relationships xmlns="${ns}package/2006/relationships">${lembar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${lembar.length + 1}" Type="${ns}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  isi['xl/styles.xml'] = `${kp}<styleSheet xmlns="${ns}spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="d mmm yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9EEF1"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf></cellXfs></styleSheet>`;
  const sel = (v, r, c, kpl) => { const a = kol(c) + (r + 1); if (v === '' || v == null) return ''; if (typeof v === 'number') return `<c r="${a}"><v>${v}</v></c>`; if (!kpl && /^\d{4}-\d\d-\d\d$/.test(v)) return `<c r="${a}" s="2"><v>${Math.round(Date.parse(v) / 864e5) + 25569}</v></c>`; return `<c r="${a}" t="inlineStr"${kpl ? ' s="1"' : ''}><is><t xml:space="preserve">${X(v)}</t></is></c>`; };
  lembar.forEach((l, i) => { isi[`xl/worksheets/sheet${i + 1}.xml`] = `${kp}<worksheet xmlns="${ns}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${l.kolom.map(([, w], c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${[l.kolom.map((k) => k[0]), ...l.baris].map((b, r) => `<row r="${r + 1}">${b.map((v, c) => sel(v, r, c, r === 0)).join('')}</row>`).join('')}</sheetData></worksheet>`; });
  const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = tab[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const bag = [], pusat = []; let pos = 0;
  Object.entries(isi).forEach(([n, s]) => {
    const nm = te.encode(n), d = te.encode(s), h = new DataView(new ArrayBuffer(30)), p = new DataView(new ArrayBuffer(46)), c = crc(d);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 33, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
    p.setUint32(0, 0x02014b50, true); p.setUint16(4, 20, true); p.setUint16(6, 20, true); p.setUint16(8, 0x800, true); p.setUint16(14, 33, true); p.setUint32(16, c, true); p.setUint32(20, d.length, true); p.setUint32(24, d.length, true); p.setUint16(28, nm.length, true); p.setUint32(42, pos, true);
    bag.push(h, nm, d); pusat.push(p, nm); pos += 30 + nm.length + d.length;
  });
  const n = Object.keys(isi).length, uk = pusat.reduce((a, x) => a + x.byteLength, 0), z = new DataView(new ArrayBuffer(22));
  z.setUint32(0, 0x06054b50, true); z.setUint16(8, n, true); z.setUint16(10, n, true); z.setUint32(12, uk, true); z.setUint32(16, pos, true);
  return new Blob([...bag, ...pusat, z], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function unduhExcel() {
  const L = [{ nama: 'Pekerjaan', kolom: [['Kelompok', 20], ['Pekerjaan', 44], ['PIC', 26], ['Mulai', 14], ['Due date', 14], ['Status', 14], ['Keterangan', 36], ['Asal', 12]], baris: tugasHidup().sort(urutTenggat).map((t) => [namaKel(t.kelompok), t.judul, picTeks(t.pic).join(', '), t.mulai, t.tenggat, lewat(t) ? 'Terlambat' : t.status, t.keterangan, t.sumber]) },
    { nama: 'Formula', kolom: [['Produk', 24], ['Formula', 10], ['Status', 22], ['Dibuat oleh', 24], ['Revisi diminta', 16], ['Diserahkan RnD', 16], ['Ke konsumen', 16], ['Diputuskan', 16], ['Jumlah review', 14], ['Nilai rata-rata', 14], ['Alasan revisi', 36], ['Catatan hasil', 36]], baris: D.formula.slice().sort((a, b) => a.jalurId.localeCompare(b.jalurId) || a.no - b.no).map((f) => { const r = reviewDari(f.id), n = rata(r); return [labelJ(cari('jalur', f.jalurId)), 'F' + f.no, f.status, f.pembuat ? nama(cari('staff', f.pembuat)) : '', f.tglMinta, f.tglSerah, f.tglKonsumen, f.tglPutus, r.length, n === null ? '' : Math.round(n * 100) / 100, f.alasan, f.catatan]; }) }];
  if (D.saya.bolehKomposisi) L.push({ nama: 'Raw material', kolom: [['Produk', 24], ['Formula', 10], ['Raw material', 30], ['Fungsi', 24], ['Jumlah', 12], ['Satuan', 12], ['Sensitif', 10]], baris: D.formula.flatMap((f) => f.bahan.map((b) => [labelJ(cari('jalur', f.jalurId)), 'F' + f.no, b.nama, b.fungsi, b.jumlah, b.satuan, b.sensitif ? 'Ya' : ''])) });
  L.push({ nama: 'Izin', kolom: [['Produk', 24], ['Izin', 20], ['Nomor', 24], ['Status', 18], ['Berlaku sampai', 16]], baris: D.izin.map((x) => [namaKel(x.produkId), x.jenis, x.nomor, x.status, x.berlaku]) },
    { nama: 'Kendala', kolom: [['Tanggal', 14], ['Produk', 22], ['Kendala', 34], ['Rincian', 40], ['Dampak', 12], ['PIC', 22], ['Status', 14], ['Solusi', 40], ['Selesai', 14]], baris: D.kendala.map((k) => [k.tanggal, k.produkId ? namaKel(k.produkId) : 'Umum', k.judul, k.rincian, k.dampak, picTeks(k.pic).join(', '), k.status, k.solusi, k.selesai]) },
    { nama: 'Kompetitor', kolom: [['Produk Geiko', 22], ['Merek', 20], ['Produk', 28], ['Ukuran', 12], ['Harga', 12], ['Kelebihan', 36], ['Kekurangan', 36], ['Dicek', 14], ['Link', 40]], baris: D.kompetitor.map((k) => [namaKel(k.produkId), k.merek, k.produk, k.ukuran, k.harga ? Number(k.harga) : '', k.kelebihan, k.kekurangan, k.tanggal, k.tautan]) });
  const a = document.createElement('a'); a.href = URL.createObjectURL(buatXlsx(L)); a.download = `Project Geiko ${hariIni()}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  kabar('Excel diunduh.');
}

/* ==================== LOGIN ==================== */
const MATA = `<button type="button" data-a="lihatSandi" aria-label="Tampilkan password" title="Tampilkan password"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6"/></svg></button>`;
/** Musik kotak musik bayi, dibuat langsung oleh browser tanpa berkas suara. Hanya di halaman login. */
const Musik = {
  nada: [72, 76, 79, 0, 81, 79, 76, 0, 74, 77, 81, 0, 79, 0, 74, 0, 72, 79, 76, 84, 81, 0, 77, 0, 74, 79, 77, 71, 72, 0, 0, 0], bas: [60, 67, 62, 67, 60, 65, 55, 60],
  bunyi(n, t, v, d) { const A = this.ctx; [[1, v], [3, v * .18]].forEach(([h, x]) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 440 * 2 ** ((n - 69) / 12) * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(x, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d / h); o.connect(g).connect(this.keras); o.start(t); o.stop(t + d); }); },
  langkah() { if (!$('.lg')) return this.henti(); const t = this.ctx.currentTime + .05, n = this.nada[this.k % 32]; if (n) this.bunyi(n, t, .22, 1.1); if (this.k % 4 === 0) this.bunyi(this.bas[this.k / 4 % 8], t, .12, 1.6); this.k++; },
  putar() { if (this.jam) return; try { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); this.keras = this.ctx.createGain(); this.keras.gain.value = .5; this.keras.connect(this.ctx.destination); this.k = 0; this.jam = setInterval(() => this.langkah(), 230); this.langkah(); } catch { /* browser tanpa dukungan suara */ } this.tombol(); },
  henti() { clearInterval(this.jam); this.jam = 0; if (this.keras) this.keras.disconnect(); this.tombol(); },
  tombol() { const b = $('#bMusik'); if (!b) return; const t = this.jam ? 'Matikan musik' : 'Putar musik'; b.innerHTML = ikon(this.jam ? 'suara' : 'bisu', 21); b.setAttribute('aria-label', t); b.title = t; }
};
// Browser baru mengizinkan suara setelah klik atau ketikan pertama.
['pointerdown', 'keydown'].forEach((n) => document.addEventListener(n, (e) => { if ($('.lg') && !Musik.jam && !e.target.closest('#bMusik') && bacaLokal('geiko_musik') !== 'mati') Musik.putar(); }));
document.addEventListener('visibilitychange', () => { if (document.hidden && Musik.jam) Musik.henti(); });
function hMasuk() {
  return `<div class="lg" data-f="awal"><svg class="bukit" aria-hidden="true" viewBox="0 0 1440 300" preserveAspectRatio="none"><path d="M0 120C260 10 520 20 800 100s450 60 640-10v210H0z" fill="#aedadb"/><path d="M0 190c300-80 640-60 900 0s400 30 540-10v120H0z" fill="#fbdcd3"/></svg>
  <div class="adegan">${MAINAN.lebar}${MAINAN.sempit}<div class="lantai"><div class="balok" aria-hidden="true"><b>F3</b><div><b>F1</b><b>F2</b></div></div><div class="mk"><p id="sapa" aria-live="polite">Yuk, lanjut project!</p><img class="m-awal" src="${GAMBAR.susu}" alt="Maskot Geiko memegang botol susu"><img class="m-user" src="${GAMBAR.halo}" alt="Maskot Geiko melambaikan tangan"><img class="m-sandi" src="${GAMBAR.tidur}" alt="Maskot Geiko memejamkan mata"></div></div></div>
  <form id="fm"><div class="baris antara"><img src="${GAMBAR.logo}" alt="Geiko Mom and Baby Care"><button type="button" class="btn l mini" id="bMusik" data-a="musik"></button></div><div><h1>Project Geiko</h1><p class="mut" style="margin-top:6px">Dari formula pertama sampai launching.</p></div><label class="f">Username<input class="in" name="username" autocomplete="username" autocapitalize="none" required></label><div class="f"><label for="sandi">Password</label><div class="sandi"><input class="in" id="sandi" type="password" name="password" autocomplete="current-password" required>${MATA}</div></div><button class="btn p" id="bMasuk">Masuk</button><p class="mut kecil">Lupa password? Hubungi Admin.</p></form></div>`;
}
document.addEventListener('focusin', (e) => { const g = $('.lg'); if (!g || !e.target.closest('#fm')) return; const f = e.target.name === 'username' ? 'user' : e.target.name === 'password' ? 'sandi' : 'awal'; if (g.dataset.f === f) return; g.dataset.f = f; $('#sapa').textContent = { user: 'Halo! Siapa ini?', sandi: 'Aku merem, ya!', awal: 'Yuk, lanjut project!' }[f]; });

/* ==================== REVIEW LEWAT LINK ==================== */
let ulasSelesai = false;
async function gambarUlas() {
  const id = rute().slice(5), app = $('#app');
  if (ulasSelesai) { app.innerHTML = `<div class="muat"><img src="${GAMBAR.senang}" alt=""><h1 style="font-size:30px">Terima kasih!</h1><p>Penilaian Anda sudah kami terima.</p></div>`; return; }
  app.innerHTML = `<div class="muat"><img src="${GAMBAR.halo}" alt=""><p>Membuka form review…</p></div>`;
  try {
    const s = (await kirim('ulas.buka', { id })).sampel;
    app.innerHTML = `<div class="ulas"><form id="ful" class="kartu tumpuk" data-id="${esc(id)}" style="gap:18px" novalidate><div class="baris" style="flex-wrap:nowrap">${gbr({ bentuk: s.bentuk, warna: s.warna }, 'width:84px;height:110px;border-radius:20px;flex:none')}<div><img src="${GAMBAR.logo}" alt="Geiko Mom and Baby Care" style="width:110px;display:block"><h1 style="font-size:28px;margin-top:6px">${esc(s.nama)}</h1><p class="mut">Sampel F${esc(s.no)}</p></div></div><p>Setelah mencoba sampelnya, geser tiap penilaian. 1 berarti kurang sekali, 10 berarti sangat bagus.</p><label class="f">Inisial Anda<input class="in" name="reviewer" maxlength="20" placeholder="Contoh: Mrs. S"><small>Cukup inisial, tidak perlu nama lengkap.</small></label>${NILAI.map(([k, t]) => `<label class="f"><span class="baris antara">${t}<output>Geser</output></span><input type="range" min="1" max="10" step="1" value="5" name="${k}" oninput="this.dataset.ya=1;this.previousElementSibling.lastElementChild.value=this.value"></label>`).join('')}<label class="f">Catatan (boleh kosong)<textarea class="in" name="catatan" maxlength="500" placeholder="Contoh: aromanya enak, tetapi agak lengket"></textarea></label><button class="btn p">Kirim penilaian</button></form></div>`;
  } catch (e) { app.innerHTML = `<div class="muat"><img src="${GAMBAR.tidur}" alt=""><p style="max-width:380px;text-align:center">${esc(e.message)}</p></div>`; }
}

/* ==================== AKSI TOMBOL ==================== */
const AKSI2 = {
  lihatSandi: (b) => { const i = b.previousElementSibling, buka = i.type === 'password', t = buka ? 'Sembunyikan password' : 'Tampilkan password'; i.type = buka ? 'text' : 'password'; b.innerHTML = ikon(buka ? 'mataTutup' : 'mata', 22); b.setAttribute('aria-label', t); b.title = t; i.focus(); },
  musik: () => { const putar = !Musik.jam; simpanLokal('geiko_musik', putar ? null : 'mati'); putar ? Musik.putar() : Musik.henti(); },
  excel: unduhExcel,
  isiContoh,
  contohProduk: () => { if (confirm('Tambah 2 produk contoh, Sunscreen dan Toothpaste? Nanti bisa dihapus sekaligus.')) { kabar('Mengisi contoh. Tunggu beberapa detik…'); simpan('contoh.isi', {}, 'Produk contoh sudah ditambahkan.'); } },
  contohHapus: () => { if (confirm('Hapus Sunscreen (Contoh) dan Toothpaste (Contoh) beserta semua isinya? Produk lain tidak terpengaruh.')) { kabar('Menghapus contoh. Tunggu beberapa detik…'); simpan('contoh.hapus', {}, 'Produk contoh sudah dihapus.'); } },
  menuHp: () => { $('#dlg').innerHTML = `<div class="tumpuk"><h2 id="dlgJudul">Menu</h2><div class="menuhp">${MENU.map(([k, t]) => `<a href="#${k}" data-a="tutupMenu">${ikon(k)}${t}</a>`).join('')}</div><div class="baris antara"><button class="btn r" data-a="keluar">Keluar</button><button class="btn l" data-a="tutup">Tutup</button></div></div>`; $('#dlg').showModal(); },
  tutupMenu: () => $('#dlg').close(),
  lonceng: () => { const p = $('#hLonceng'), buka = p.hidden; p.hidden = !buka; $('[data-a=lonceng]').setAttribute('aria-expanded', buka); if (buka) { simpanLokal(kunciLihat(), new Date().toISOString()); } },
  aturLaunching: () => dialog('Target launching', `<p>Kosongkan kalau belum disepakati.</p><label class="f">Tanggal<input class="in" type="date" name="tanggal" value="${esc(D.atur.launching)}"></label>`, 'Simpan', (f) => simpan('pengaturan.simpan', { launching: f.tanggal.value, alamat: location.href.split('#')[0] }, 'Target launching tersimpan.')),
  tlMode: (b) => { tlOrang = !!b.dataset.m; gambar(); },
  tlSkala: (b) => { tlBulan = !!b.dataset.m; gambar(); },
  tlGeser: (b) => { const n = Number(b.dataset.n); tlGeser = n ? tlGeser + n : 0; gambar(); },
  jobMode: (b) => { jobSemua = !!b.dataset.m; gambar(); },
  kendalaMode: (b) => { kendalaSelesai = !!b.dataset.m; gambar(); },
  salinTeks: () => salin($('#dlg [name=teks]').value),
  waOrang: (b) => { const s = cari('staff', b.dataset.id), t = tugasHidup().filter((x) => picId(x, s.id) && x.status === 'On Schedule').sort(urutTenggat); if (!t.length) return kabar('Tidak ada tugas yang berjalan.', true); dialogWa('Kirim pengingat', `*Pengingat Project Geiko*\nHalo ${nama(s)}, ini tugas yang perlu diselesaikan:\n\n${t.map(waTugas).join('\n')}\n\nKalau sudah selesai, tolong ubah statusnya di aplikasi ya.\n${location.href.split('#')[0]}`); },

  tugasForm: (b) => {
    const t = cari('tugas', b.dataset.id) || { id: '', judul: '', keterangan: '', kelompok: 'Umum', mulai: hariIni(), tenggat: '', pic: [], status: 'On Schedule', setelahFinal: '', terbit: '' };
    if (t.id && !bolehTugas(t)) return dialog(esc(baris1(t.judul)), `<p style="white-space:pre-wrap">${esc(t.keterangan)}</p><p>${chipSisa(t)}</p><p class="mut">${esc(picTeks(t.pic).join(', ') || 'Belum ada PIC')}. ${tgl(t.mulai)}${t.tenggat ? ' sampai ' + tgl(t.tenggat) : ''}. Hanya PIC, pembuatnya, atau Admin yang bisa mengubah.</p>`);
    const st = !t.id || bolehStatusT(t);
    dialog(t.id ? 'Ubah pekerjaan' : 'Tambah pekerjaan', `<label class="f">Pekerjaan<textarea class="in" name="judul" rows="2" maxlength="1000">${esc(t.judul)}</textarea></label><div class="kol">${pilihKel(t.kelompok)}<label class="f">Status<select class="in" name="status" ${st ? '' : 'disabled'}>${STATUS_T.map((s) => `<option ${s === t.status ? 'selected' : ''}>${s}</option>`).join('')}</select>${st ? '' : '<small>Hanya PIC atau Admin.</small>'}</label></div><div class="kol"><label class="f">Tanggal mulai<input class="in" type="date" name="mulai" value="${esc(t.mulai)}"></label><label class="f">Due date<input class="in" type="date" name="tenggat" value="${esc(t.tenggat)}"></label></div>${pilihPic(t.pic)}<label class="f">Keterangan<textarea class="in" name="keterangan" maxlength="1000">${esc(t.keterangan)}</textarea></label><div class="pilih"><label><input type="checkbox" name="setelahFinal" ${t.setelahFinal ? 'checked' : ''}>Baru bisa dimulai setelah formula Final</label></div>${t.id && (admin() || t.staffId === D.saya.id) ? `<div><button type="button" class="btn r" data-a="tugasHapus" data-id="${esc(t.id)}">Hapus pekerjaan</button></div>` : ''}`, 'Simpan', (f) => {
      const baru = { judul: f.judul.value.trim(), keterangan: f.keterangan.value.trim(), kelompok: f.kelompok.value.trim(), mulai: f.mulai.value, tenggat: f.tenggat.value, pic: bacaPic(f), setelahFinal: f.setelahFinal.checked, ...(st ? { status: f.status.value } : {}) }, lama = { ...t, setelahFinal: !!t.setelahFinal };
      if (!baru.judul) return kabar('Isi nama pekerjaan.', true);
      simpan('tugas.simpan', { id: t.id, ubah: t.id ? Object.fromEntries(Object.entries(baru).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(lama[k]))) : baru }, 'Pekerjaan tersimpan.');
    });
  },
  tugasHapus: (b) => { const t = cari('tugas', b.dataset.id); if (confirm(`Hapus "${baris1(t.judul)}"? Pekerjaan ini juga hilang dari Jobdesk dan MOM.`)) simpan('tugas.hapus', { id: t.id }, 'Pekerjaan dihapus.'); },
  jalurTarget: (b) => { const j = cari('jalur', b.dataset.id); dialog(`Formula ${esc(labelJ(j))}`, `<p>${esc(statusJ(j))}. Tanggal F1, F2, dan seterusnya diubah dari halaman Produk.</p><label class="f">Target Final<input class="in" type="date" name="target" value="${esc(j.target)}" ${bolehUbah() ? '' : 'disabled'}></label><a href="#produk-${esc(j.produkId)}" data-buka="${esc(j.id)}">Buka halaman formula</a>`, bolehUbah() ? 'Simpan' : '', (f) => simpan('jalur.target', { id: j.id, target: f.target.value }, 'Target Final tersimpan.')); },

  momBaru: () => { const n = tugasHidup().filter((t) => t.sumber === 'MOM' && t.status !== 'Selesai').length; dialog('MOM baru', `<label class="f">Topic<input class="in" name="topik" maxlength="160" placeholder="Contoh: Meet Week II Progres Geiko"></label>${inTgl('Tanggal rapat')}${n ? `<div class="pilih"><label><input type="checkbox" name="bawa" checked>Bawa ${n} poin yang belum selesai</label></div>` : ''}`, 'Buat MOM', (f) => simpan('mom.buat', { topik: f.topik.value, tanggal: f.tanggal.value, bawa: !!(f.bawa && f.bawa.checked) }, 'MOM dibuat.', { lalu: (h) => { M = null; location.hash = 'mom-' + h.id; } })); },
  momTambah: () => { const b = barisBaru(); M.baris.push(b); gambarBaris(b.id); },
  momPic: (b) => { const x = barisDari(b); dialog('Pilih PIC', `<p>Tugasnya masuk ke Jobdesk orang yang dipilih setelah MOM diterbitkan.</p>${pilihPic(x.pic)}`, 'Pilih', (f) => { x.pic = bacaPic(f); $('#dlg').close(); tandaiMom(); gambarBaris(x.id, 'keterangan'); }); },
  momHadir: () => { const k = M.kepala; dialog('Peserta rapat', `<div class="pilih">${orangAktif().map((s) => `<label><input type="checkbox" name="hadir" value="${esc(s.id)}" ${k.hadir.includes(s.id) ? 'checked' : ''}>${esc(nama(s))}</label>`).join('')}</div><label class="f">Tamu lain<input class="in" name="tamu" maxlength="300" value="${esc(k.tamu)}" placeholder="Pisahkan dengan koma"></label>`, 'Pilih', (f) => { k.hadir = $$('[name=hadir]:checked', f).map((x) => x.value); k.tamu = f.tamu.value.trim(); $('#dlg').close(); tandaiMom(); gambar(); }); },
  momOpsi: (b) => {
    const x = barisDari(b), i = M.baris.indexOf(x), t = cari('tugas', x.id), isi = !t || bolehTugas(t), p = cari('produk', x.kelompok);
    const js = p ? jalurDari(p.id).filter((j) => { const a = akhirDari(j.id); return !a || (a.status === 'Belum lolos' && a.no < D.aturan.maksFormula); }) : [];
    dialog(`Baris ${i + 1}`, `${isi ? `${pilihKel(x.kelompok)}<label class="f">Tanggal mulai di Timeline<input class="in" type="date" name="mulai" value="${esc(x.mulai)}"><small>Kalau kosong, memakai tanggal rapat.</small></label><div class="pilih"><label><input type="checkbox" name="setelahFinal" ${x.setelahFinal ? 'checked' : ''}>Baru bisa dimulai setelah formula Final</label></div>` : ''}${js.length ? `<div class="baris">${js.map((j) => `<button type="button" class="btn g" data-a="momFormula" data-id="${esc(x.id)}" data-j="${esc(j.id)}">Buat ${esc(labelJ(j))} F${(akhirDari(j.id) || { no: 0 }).no + 1}</button>`).join('')}</div>` : isi && !p ? '<p class="kecil mut">Pilih produk di Kelompok, simpan, lalu buka lagi untuk membuat formula revisi dari baris ini.</p>' : ''}<div class="baris"><button type="button" class="btn l" data-a="momGeser" data-id="${esc(x.id)}" data-n="-1">Naikkan</button><button type="button" class="btn l" data-a="momGeser" data-id="${esc(x.id)}" data-n="1">Turunkan</button><button type="button" class="btn r" data-a="momBuang" data-id="${esc(x.id)}">Hapus baris</button></div>`, isi ? 'Simpan' : '', (f) => { x.kelompok = f.kelompok.value.trim(); x.mulai = f.mulai.value; x.setelahFinal = f.setelahFinal.checked; $('#dlg').close(); tandaiMom(); });
  },
  momGeser: (b) => { const i = M.baris.findIndex((x) => x.id === b.dataset.id), k = i + Number(b.dataset.n); $('#dlg').close(); if (k < 0 || k >= M.baris.length) return; const [x] = M.baris.splice(i, 1); M.baris.splice(k, 0, x); tandaiMom(); gambarBaris(x.id); },
  momBuang: (b) => { const x = M.baris.find((y) => y.id === b.dataset.id); if (x.terbit && !confirm('Hapus baris ini? Kalau tidak dibahas di MOM lain, tugasnya juga hilang dari Jobdesk PIC-nya.')) return; $('#dlg').close(); M.baris = M.baris.filter((y) => y !== x); if (!M.baris.length) M.baris.push(barisBaru()); tandaiMom(); gambarBaris(); },
  momFormula: async (b) => {
    const x = M.baris.find((y) => y.id === b.dataset.id), j = cari('jalur', b.dataset.j), a = akhirDari(j.id), n = a ? a.no + 1 : 1, t0 = M.kepala.tanggal, min = a ? a.tglPutus : '';
    if (!(await simpanMom())) return;
    dialog(`Buat ${esc(labelJ(j))} F${n}`, `${inTgl(n === 1 ? 'Tanggal mulai' : 'Tanggal revisi diminta', t0 < min ? min : t0)}<label class="f">${n === 1 ? 'Catatan awal' : 'Alasan revisi'}<textarea class="in" name="alasan" maxlength="1000">${esc([x.judul, x.keterangan].filter(Boolean).join('\n'))}</textarea></label>`, `Buat F${n}`, (f) => simpan('formula.buat', { jalurId: j.id, tglMinta: f.tanggal.value, alasan: f.alasan.value }, `F${n} dibuat. Isi komposisinya di sini.`, { lalu: () => { pilihF._j = j.id; pilihF[j.id] = n; location.hash = 'produk-' + j.produkId; } }));
  },
  momTerbit: async () => {
    if (!(await simpanMom())) return;
    const m = cari('mom', M.id), t = m.baris.map((id) => cari('tugas', id)).filter((x) => !x.terbit), p = t.filter((x) => x.pic.length).length, ks = t.filter((x) => !x.pic.length).length, td = t.filter((x) => x.pic.length && !x.tenggat).length;
    dialog(m.terbit ? 'Terbitkan baris baru' : 'Terbitkan MOM', `<p><strong>${p} poin</strong> masuk ke Jobdesk PIC-nya.${ks ? ` ${ks} poin tanpa PIC hanya dicatat di Timeline.` : ''}${td ? ` ${td} poin belum punya due date, jadi tidak ada pengingatnya.` : ''}</p>`, 'Terbitkan', () => simpan('mom.terbit', { id: m.id, diubah: m.diubah }, 'MOM terbit. Tugas sudah masuk Jobdesk.', { lalu: () => { M = null; } }), 'g');
  },
  momPdf: async () => { const id = M.id; if (await simpanMom()) cetakMom(cari('mom', id)); },
  momWa: async () => {
    const id = M.id; if (!(await simpanMom())) return;
    const m = cari('mom', id), t = m.baris.map((x) => cari('tugas', x)).filter(Boolean);
    dialogWa('Salin MOM ke WhatsApp', `*MOM: ${m.topik}*\n${tglPanjang(m.tanggal)}${m.jam ? ', ' + m.jam.replace(':', '.') : ''}${m.lokasi ? '\n' + m.lokasi : ''}\n\n${t.map((x, i) => `${i + 1}. ${x.judul}${x.pic.length ? `\n   PIC: ${picTeks(x.pic).join(', ')}` : ''}${x.tenggat ? `\n   Due date: ${tgl(x.tenggat)}` : ''}\n   Status: ${lewat(x) ? 'Terlambat' : x.status}${x.keterangan ? `\n   Ket: ${x.keterangan}` : ''}`).join('\n\n')}`);
  },
  momHapus: () => { const id = M.id; if (confirm('Hapus MOM ini? Tugas yang hanya dibahas di MOM ini juga hilang dari Jobdesk.')) { clearTimeout(jamMom); M = null; simpan('mom.hapus', { id }, 'MOM dihapus.', { lalu: () => { location.hash = 'mom'; } }); } },

  kendalaForm: (b) => {
    const k = cari('kendala', b.dataset.id) || { id: '', judul: '', rincian: '', solusi: '', dampak: 'Sedang', status: 'Terbuka', produkId: '', pic: [] }, op = (L, v) => L.map((x) => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
    dialog(k.id ? 'Ubah kendala' : 'Catat kendala', `<label class="f">Kendala<input class="in" name="judul" maxlength="160" value="${esc(k.judul)}"></label><label class="f">Rincian<textarea class="in" name="rincian" maxlength="1000">${esc(k.rincian)}</textarea></label><div class="kol"><label class="f">Produk<select class="in" name="produkId"><option value="">Umum</option>${D.produk.slice().sort(urut).map((p) => `<option value="${esc(p.id)}" ${p.id === k.produkId ? 'selected' : ''}>${esc(p.nama)}</option>`).join('')}</select></label><label class="f">PIC<select class="in" name="pic"><option value="">Belum ada</option>${orangAktif().map((s) => `<option value="${esc(s.id)}" ${k.pic.includes(s.id) ? 'selected' : ''}>${esc(nama(s))}</option>`).join('')}</select></label><label class="f">Dampak<select class="in" name="dampak">${op(['Rendah', 'Sedang', 'Tinggi'], k.dampak)}</select></label><label class="f">Status<select class="in" name="status">${op(['Terbuka', 'Ditangani', 'Selesai'], k.status)}</select></label></div><label class="f">Solusi<textarea class="in" name="solusi" maxlength="1000">${esc(k.solusi)}</textarea></label>${k.id && (admin() || k.staffId === D.saya.id) ? `<div><button type="button" class="btn r" data-a="hapusData" data-t="kendala" data-id="${esc(k.id)}">Hapus</button></div>` : ''}`, 'Simpan', (f) => simpan('kendala.simpan', { id: k.id, diubah: k.diubah, judul: f.judul.value, rincian: f.rincian.value, solusi: f.solusi.value, produkId: f.produkId.value, pic: f.pic.value, dampak: f.dampak.value, status: f.status.value }, 'Kendala tersimpan.'));
  },
  kompForm: (b) => {
    const k = cari('kompetitor', b.dataset.id) || { id: '', produkId: b.dataset.p || D.produk[0].id, merek: '', produk: '', ukuran: '', harga: '', kelebihan: '', kekurangan: '', tautan: '', tanggal: hariIni() }, i = (n, t, x = '') => `<label class="f">${t}<input class="in" name="${n}" value="${esc(k[n])}" ${x}></label>`;
    dialog(k.id ? 'Ubah kompetitor' : 'Tambah kompetitor', `<label class="f">Dibandingkan dengan<select class="in" name="produkId">${D.produk.slice().sort(urut).map((p) => `<option value="${esc(p.id)}" ${p.id === k.produkId ? 'selected' : ''}>${esc(p.nama)}</option>`).join('')}</select></label><div class="kol">${i('merek', 'Merek', 'maxlength="80"')}${i('produk', 'Nama produk', 'maxlength="120"')}${i('ukuran', 'Ukuran', 'maxlength="40" placeholder="Contoh: 60 ml"')}${i('harga', 'Harga (Rp)', 'inputmode="numeric"')}</div><label class="f">Kelebihan<textarea class="in" name="kelebihan" maxlength="500">${esc(k.kelebihan)}</textarea></label><label class="f">Kekurangan<textarea class="in" name="kekurangan" maxlength="500">${esc(k.kekurangan)}</textarea></label>${i('tautan', 'Link toko (boleh kosong)', 'maxlength="500" inputmode="url"')}${inTgl('Tanggal dicek', k.tanggal)}${k.id ? `<div><button type="button" class="btn r" data-a="hapusData" data-t="kompetitor" data-id="${esc(k.id)}">Hapus</button></div>` : ''}`, 'Simpan', (f) => simpan('kompetitor.simpan', { id: k.id, diubah: k.diubah, produkId: f.produkId.value, merek: f.merek.value, produk: f.produk.value, ukuran: f.ukuran.value, harga: rupiahKeAngka(f.harga.value), kelebihan: f.kelebihan.value, kekurangan: f.kekurangan.value, tautan: f.tautan.value.trim(), tanggal: f.tanggal.value }, 'Kompetitor tersimpan.'));
  },
  hapusData: (b) => { if (confirm('Hapus data ini? Tidak bisa dikembalikan.')) simpan(b.dataset.t + '.hapus', { id: b.dataset.id }, 'Data dihapus.', { tetapKotor: true }); },
  hppForm: (b) => { const p = cari('produk', b.dataset.id); dialog(`HPP ${esc(p.nama)}`, `<label class="f">HPP fix per produk (Rp)<input class="in" name="hpp" inputmode="numeric" value="${esc(p.hpp)}"></label>`, 'Simpan', (f) => simpan('produk.hpp', { id: p.id, hpp: rupiahKeAngka(f.hpp.value) }, 'HPP tersimpan.', { tetapKotor: true })); },
  izinForm: (b) => { const x = cari('izin', b.dataset.id) || { id: '', jenis: '', nomor: '', status: 'Belum diajukan', berlaku: '' }; dialog(x.id ? 'Ubah izin' : 'Tambah izin', `<label class="f">Jenis izin<input class="in" name="jenis" list="dIzin" maxlength="60" value="${esc(x.jenis)}"><datalist id="dIzin"><option>BPOM</option><option>Halal</option><option>HAKI merek</option></datalist></label><div class="kol"><label class="f">Nomor<input class="in" name="nomor" maxlength="80" value="${esc(x.nomor)}"></label><label class="f">Status<select class="in" name="status">${['Belum diajukan', 'Diproses', 'Terbit'].map((s) => `<option ${s === x.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div><label class="f">Berlaku sampai<input class="in" type="date" name="berlaku" value="${esc(x.berlaku)}"><small>Pengingat muncul mulai 90 hari sebelumnya.</small></label>${x.id ? `<div><button type="button" class="btn r" data-a="hapusData" data-t="izin" data-id="${esc(x.id)}">Hapus</button></div>` : ''}`, 'Simpan', (f) => simpan('izin.simpan', { id: x.id, produkId: b.dataset.p, jenis: f.jenis.value, nomor: f.nomor.value, status: f.status.value, berlaku: f.berlaku.value }, 'Izin tersimpan.', { tetapKotor: true })); },
  konsumenForm: () => { const f = formulaKini(); dialog('Diberikan ke konsumen', `<p>Tanggal sampel F${f.no} mulai dicoba konsumen. Kosongkan kalau hanya dicoba tim.</p><label class="f">Tanggal<input class="in" type="date" name="tanggal" value="${esc(f.tglKonsumen || hariIni())}"></label>`, 'Simpan', (x) => simpan('formula.konsumen', { id: f.id, tanggal: x.tanggal.value }, 'Tanggal tersimpan.')); },
  tautanForm: async () => {
    const f = formulaKini(), l = labelJ(cari('jalur', f.jalurId)) + ' F' + f.no;
    let t = D.tautan.find((x) => x.formulaId === f.id && x.sampai >= hariIni());
    if (!t) { const h = await simpan('tautan.buat', { formulaId: f.id }); if (!h) return; t = cari('tautan', h.id); }
    const u = location.href.split('#')[0] + '#ulas-' + t.id;
    dialog('Link review', `<p>Siapa pun yang punya link ini bisa menilai ${esc(l)} tanpa login. Komposisinya tidak terlihat. Berlaku sampai ${tgl(t.sampai)}.</p><textarea class="in" name="teks" rows="5" readonly aria-label="Pesan dan link">Halo, mohon bantu nilai sampel ${esc(l)} dari Geiko lewat link ini ya:\n${esc(u)}</textarea><div class="baris"><button type="button" class="btn l" data-a="salinTeks">Salin</button><button type="button" class="btn r" data-a="tautanTutup" data-id="${esc(t.id)}">Tutup link</button></div>`, 'Buka WhatsApp', (x) => { open('https://wa.me/?text=' + encodeURIComponent(x.teks.value), '_blank', 'noopener'); }, 'g');
  },
  tautanTutup: (b) => simpan('tautan.tutup', { id: b.dataset.id }, 'Link review ditutup.'),
  fotoBuka: (b) => { const x = cari('foto', b.dataset.id); dialog(tgl(x.tanggal), `<img src="${fotoSimpanan[x.id] || ''}" alt="${esc(x.catatan || 'Foto sampel')}" style="max-width:100%;max-height:60vh;border-radius:16px;justify-self:center"><p>${esc(x.catatan)}</p><p class="kecil mut">Diunggah ${esc(x.nama)}</p>${admin() || x.staffId === D.saya.id ? `<div><button type="button" class="btn r" data-a="hapusData" data-t="foto" data-id="${esc(x.id)}">Hapus foto</button></div>` : ''}`); },
  komentarHapus: (b) => { if (confirm('Hapus komentar ini?')) simpan('komentar.hapus', { id: b.dataset.id }, 'Komentar dihapus.', { tetapKotor: true }); }
};
const rupiahKeAngka = (s) => String(s).replace(/[^\d]/g, '');

/* ==================== PERISTIWA ==================== */
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.matches('textarea.auto')) pasFit(t);
  if (M && t.closest('#lembar')) {
    if (t.dataset.h) { if (t.dataset.h === 'tanggal' && !t.value) return; M.kepala[t.dataset.h] = t.value; tandaiMom(); }
    else if (t.dataset.k) {
      const b = barisDari(t); b[t.dataset.k] = t.value;
      if (t.dataset.k === 'tenggat' || t.dataset.k === 'status') { const s = $('[data-k=status]', t.closest('tr')); const w = document.createElement('div'); w.innerHTML = selStatus(b); s.className = w.firstChild.className; s.options[0].textContent = w.firstChild.options[0].textContent; }
      tandaiMom();
    }
  }
  if (t.name === 'kelompok' && t.value === '_baru') { const i = document.createElement('input'); i.className = 'in'; i.name = 'kelompok'; i.maxLength = 60; i.placeholder = 'Nama kelompok'; t.replaceWith(i); i.focus(); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.ts) simpan('tugas.status', { id: t.dataset.ts, status: t.value }, 'Status tersimpan.').then((h) => { if (!h && D) gambar(); });
  else if (t.dataset.foto) unggahFoto(t);
  else if (t.dataset.label) simpan('produk.label', { id: t.dataset.p, butir: Number(t.dataset.label), cek: t.checked }, '', { tetapKotor: true }).then((h) => { if (!h && D) gambar(); });
});
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (e.key === 'Escape' && $('#hLonceng') && !$('#hLonceng').hidden) { AKSI2.lonceng(); $('[data-a=lonceng]').focus(); }
  if (!M || !t.matches('#mb textarea') || e.isComposing) return;
  const b = barisDari(t), i = M.baris.indexOf(b);
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const n = barisBaru(); M.baris.splice(i + 1, 0, n); if (cari('tugas', b.id) || M.baris[i + 2]) tandaiMom(); gambarBaris(n.id); }
  else if (e.key === 'Backspace' && t.dataset.k === 'judul' && !t.value && !b.keterangan && !b.terbit && M.baris.length > 1) { e.preventDefault(); M.baris.splice(i, 1); tandaiMom(); gambarBaris(M.baris[Math.max(0, i - 1)].id); }
});
document.addEventListener('paste', (e) => {
  const t = e.target;
  if (!M || !t.matches || !t.matches('#mb textarea[data-k=judul]')) return;
  const L = e.clipboardData.getData('text').split(/\r?\n/).filter((x) => x.trim()).map((x) => { const k = x.split('\t').map((y) => y.trim()); if (k.length > 1 && /^\d+[.)]?$/.test(k[0])) k.shift(); return [k[0].replace(/^\d+[.)]\s+/, ''), k.slice(1).filter(Boolean).join(', ')]; });
  if (L.length < 2) return;
  e.preventDefault();
  const b = barisDari(t), i = M.baris.indexOf(b), baru = L.map(([j, k]) => barisBaru({ judul: j, keterangan: k }));
  if (!b.judul && b.id.startsWith('baru')) M.baris.splice(i, 1, ...baru); else M.baris.splice(i + 1, 0, ...baru);
  tandaiMom(); gambarBaris(baru[baru.length - 1].id); kabar(`${baru.length} poin ditambahkan.`);
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.id === 'fkom') { e.preventDefault(); if (f.isi.value.trim()) simpan('komentar.simpan', { formulaId: f.dataset.id, isi: f.isi.value }, 'Komentar terkirim.', { tetapKotor: true }); }
  if (f.id === 'ful') {
    e.preventDefault(); if (sibuk) return;
    if (!f.reviewer.value.trim()) { kabar('Isi inisial Anda.', true); return f.reviewer.focus(); }
    const belum = NILAI.find(([k]) => !f[k].dataset.ya); if (belum) { kabar(`Geser dulu penilaian ${belum[1].toLowerCase()}.`, true); return f[belum[0]].focus(); }
    sibuk = true; const b = $('button', f); b.disabled = true;
    try { await kirim('ulas.kirim', { id: f.dataset.id, reviewer: f.reviewer.value, catatan: f.catatan.value, ...Object.fromEntries(NILAI.map(([k]) => [k, f[k].value])) }); ulasSelesai = true; gambarUlas(); } catch (err) { kabar(/sudah menilai/.test(err.message) ? 'Inisial itu sudah dipakai. Tambahkan satu huruf lagi.' : err.message, true); b.disabled = false; }
    sibuk = false;
  }
});
