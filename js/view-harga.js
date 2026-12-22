// Halaman Cek Data Harga. Berkas diproses di pekerja latar dan hanya ada di memori.
import { h, fill, button, hint, actions, pageHead, section, field, select, textArea, fileInput, bound, badge, toast, download, table } from './ui.js';
import { store, commit, hooks, sampleButton, hariIni } from './ctx.js';
import { KOLOM, NAMA_KOLOM, TINGKAT, JENIS, MAX_BYTES } from './harga.js';
import { tampil } from './tanggal.js';
import { csvFile } from './csv.js';
import { sampleHarga, sampleHargaCsv } from './sample.js';

const TOOL = 'harga';
const MAKS_KARTU = 100;
const KIND = { pasti: 'bad', perlu: 'wait', info: 'ok' };
const baru = () => ({ worker: null, nama: '', muat: null, hasil: null, tanya: null, sibuk: null, urutan: '', gaya: '', filter: { tingkat: '', jenis: '', kode: '' }, tempel: '' });
let asli = baru();
let contoh = null;
let panel = null; // bagian halaman yang menampilkan kemajuan

const aktif = () => (store.isSample(TOOL) ? (contoh ||= baru()) : asli);
const diHalaman = () => location.hash.startsWith('#/harga');
const matikan = (s) => { s?.worker?.terminate(); if (s) { s.worker = null; s.sibuk = null; } };
export function closeSample() { matikan(contoh); contoh = null; }
export function forget() { closeSample(); matikan(asli); asli = baru(); }

function pekerja(s) {
  if (s.worker) return s.worker;
  const w = new Worker(new URL('./harga-worker.js', import.meta.url), { type: 'module' });
  w.onerror = () => { matikan(s); toast('Pemroses berkas gagal dijalankan. Muat ulang halaman.'); if (diHalaman()) hooks.render(); };
  w.onmessage = (e) => terima(s, e.data);
  s.worker = w;
  return w;
}

function terima(s, m) {
  if (m.t === 'progres') {
    s.sibuk = m;
    if (panel && s === aktif()) { panel.bar.value = m.p; panel.label.textContent = `${m.label}... ${Math.round(m.p * 100)}%`; }
    return;
  }
  s.sibuk = null;
  if (m.t === 'galat') { toast(m.pesan); s.pesan = m.pesan; } else s.pesan = '';
  if (m.t === 'muat') {
    s.muat = m;
    s.hasil = null;
    s.tanya = null;
    periksa(s);
  } else if (m.t === 'tanya') { s.tanya = m; s.hasil = null; } else if (m.t === 'hasil') { s.hasil = m; s.tanya = null; } else if (m.t === 'ekspor') {
    if (m.jenis === 'temuan') download('kit-saham-temuan-harga.csv', m.text, 'text/csv');
    else {
      download('kit-saham-harga-bersih.csv', m.text, 'text/csv');
      if (m.perubahan.length) download('kit-saham-daftar-perubahan.csv', csvFile([['Baris di berkas asli', 'Perubahan'], ...m.perubahan]), 'text/csv');
      s.perubahan = m.perubahan;
    }
  }
  if (diHalaman() && s === aktif()) hooks.render();
}

function periksa(s) {
  if (!s.muat) return;
  const data = store.data(TOOL);
  const k = s.muat.kolom;
  if (k.tanggal < 0 || k.close < 0 || (k.kode < 0 && !data.kodeTunggal.trim())) return;
  s.sibuk = { p: 0, label: 'Memeriksa' };
  s.perubahan = null;
  pekerja(s).postMessage({ t: 'cek', opsi: { kolom: k, kodeTunggal: data.kodeTunggal, peta: data.peta, ambang: data.ambang.replace(',', '.'), hariIni: hariIni(), urutan: s.urutan, gaya: s.gaya } });
}

function muat(s, buffer, nama) {
  matikan(s);
  Object.assign(s, { nama, muat: null, hasil: null, tanya: null, urutan: '', gaya: '', pesan: '', filter: { tingkat: '', jenis: '', kode: '' }, perubahan: null, sibuk: { p: 0, label: 'Membaca berkas' } });
  pekerja(s).postMessage({ t: 'muat', buffer }, [buffer]);
  hooks.render();
}

export function view() {
  const s = aktif();
  const data = store.data(TOOL);
  const simpan = () => commit(TOOL);
  panel = null;
  if (store.isSample(TOOL) && !s.muat && !s.sibuk) {
    s.sibuk = { p: 0, label: 'Menyiapkan contoh' };
    s.nama = 'contoh karangan';
    const buffer = new TextEncoder().encode(sampleHargaCsv()).buffer;
    pekerja(s).postMessage({ t: 'muat', buffer }, [buffer]);
  }
  const out = [
    pageHead('Cek Data Harga', s.sibuk ? null : sampleButton(TOOL, sampleHarga)),
    h('p', {}, 'Muat berkas harga harian (CSV atau TSV): tanggal, kode, open (harga buka), high (tertinggi), low (terendah), close (harga tutup), volume. Berkasnya tidak disimpan dan tidak dikirim ke mana pun. Kalau halaman dimuat ulang, muat lagi.'),
  ];
  if (!store.isSample(TOOL)) {
    out.push(section('Muat data',
      fileInput('Berkas CSV atau TSV', '.csv,.tsv,.txt,text/csv,text/plain', async ([file]) => {
        if (file.size > MAX_BYTES) return toast('Berkas lebih dari 80 MB. Potong dulu per tahun.');
        return muat(s, await file.arrayBuffer(), file.name);
      }, { id: 'berkas' }),
      h('details', {}, h('summary', {}, 'Atau tempel isinya'),
        field('Isi CSV, baris pertama judul kolom', textArea(s.tempel, (v) => { s.tempel = v; }, { rows: '5', id: 'tempel' })),
        actions(button('Baca tempelan', () => (s.tempel.trim() ? muat(s, new TextEncoder().encode(s.tempel).buffer, 'tempelan') : toast('Kotaknya masih kosong.')), '', { id: 'baca-tempel' })))));
  }
  if (s.sibuk) {
    const bar = h('progress', { max: '1', 'aria-label': 'Kemajuan' });
    bar.value = s.sibuk.p;
    const label = h('p', { role: 'status' }, `${s.sibuk.label}...`);
    panel = { bar, label };
    out.push(section('Sedang diproses', bar, label, actions(button('Batal', () => { matikan(s); s.muat = null; s.hasil = null; if (store.isSample(TOOL)) { store.endSample(TOOL); closeSample(); } hooks.render(); toast('Dibatalkan.'); }, '', { id: 'batal' }))));
    return out;
  }
  if (s.pesan) out.push(h('p', { class: 'problems-box', role: 'alert' }, s.pesan));
  if (!s.muat) return out;

  const { headers, kolom, contoh: baris, jumlah } = s.muat;
  const pilihanKolom = [['-1', 'Tidak ada'], ...headers.map((x, i) => [String(i), x || `Kolom ${i + 1}`])];
  const atur = KOLOM.map((k) => {
    const el = select(String(kolom[k]), pilihanKolom, (v) => { kolom[k] = Number(v); s.hasil = null; hooks.render(); });
    el.id = `kolom-${k}`;
    return field(NAMA_KOLOM[k], el);
  });
  const siap = kolom.tanggal >= 0 && kolom.close >= 0;
  const tanya = [];
  if (s.tanya?.urutan) {
    const el = select(s.urutan, [['', 'Pilih dulu'], ['dmy', 'hari/bulan/tahun'], ['mdy', 'bulan/hari/tahun']], (v) => { s.urutan = v; periksa(s); hooks.render(); });
    el.id = 'urutan';
    tanya.push(field(`Urutan tanggal. Contoh di berkas: ${s.tanya.urutan}`, el, 'Semua tanggal di berkas ini bisa dibaca dua cara, jadi kamu yang menentukan.'));
  }
  if (s.tanya?.gaya != null) {
    const el = select(s.gaya, [['', 'Pilih dulu'], ['id', 'titik untuk ribuan (Indonesia)'], ['en', 'titik untuk desimal (Inggris)']], (v) => { s.gaya = v; periksa(s); hooks.render(); });
    el.id = 'gaya-angka';
    tanya.push(field(`Arti angka seperti "${s.tanya.gaya}"`, el, 'Tidak ada angka di berkas yang bisa memastikan.'));
  }
  if (tanya.length) out.push(section('Perlu kamu jawab dulu', tanya));

  const petaBaris = data.peta.map((p, i) => h('div', { class: 'row' },
    bound(p, 'lama', 'Kode lama', simpan, { id: `peta-l${i}`, maxlength: 20 }),
    bound(p, 'baru', 'Kode baru', simpan, { id: `peta-b${i}`, maxlength: 20 }),
    button('Hapus', () => { data.peta.splice(i, 1); simpan(); hooks.render(); }, 'btn--small', { 'aria-label': `Hapus peta baris ${i + 1}` })));
  out.push(section('Pengaturan cek',
    h('p', {}, `${s.nama}: ${jumlah.toLocaleString('id-ID')} baris.`),
    h('details', { open: !siap || (kolom.kode < 0 && !data.kodeTunggal) }, h('summary', {}, 'Kolom yang dipakai'),
      h('div', { class: 'pair' }, atur),
      table('Tiga baris pertama berkas', headers.map((x, i) => x || `Kolom ${i + 1}`), baris)),
    h('div', { class: 'pair' },
      kolom.kode < 0 ? bound(data, 'kodeTunggal', 'Kode saham berkas ini (tidak ada kolom kode)', simpan, { id: 'tunggal', maxlength: 20 }) : null,
      bound(data, 'ambang', 'Tandai lompatan harga di atas (%)', simpan, { id: 'ambang', inputmode: 'decimal', maxlength: 10 })),
    h('details', {}, h('summary', {}, `Peta kode lama ke kode baru (${data.peta.length})`),
      hint('Isi kalau kamu yakin satu saham ganti kode. Dua seri itu lalu dianggap satu, juga di berkas bersih.'),
      petaBaris,
      actions(button('Tambah baris peta', () => { if (data.peta.length >= 200) return; data.peta.push({ lama: '', baru: '' }); simpan(); hooks.render(); }, 'btn--small', { id: 'tambah-peta' }))),
    actions(button('Periksa', () => {
      if (!siap) return toast('Pilih kolom tanggal dan close dulu.');
      if (kolom.kode < 0 && !data.kodeTunggal.trim()) return toast('Ketik kode sahamnya dulu.');
      periksa(s);
      return hooks.render();
    }, s.hasil ? '' : 'btn--primary', { id: 'periksa' }))));
  if (s.hasil) out.push(...tampilHasil(s, data));
  return out;
}

function tampilHasil(s, data) {
  const { findings, ringkasan: r } = s.hasil;
  const masalah = findings.filter((f) => f.severity !== 'info').length;
  const perJenis = new Map();
  const perKode = new Map();
  for (const f of findings) {
    const j = perJenis.get(f.type) || { severity: f.severity, temuan: 0, baris: 0 };
    j.temuan += 1;
    j.baris += f.n;
    if (f.severity === 'pasti') j.severity = 'pasti';
    perJenis.set(f.type, j);
    if (f.code && f.severity !== 'info') perKode.set(f.code, (perKode.get(f.code) || 0) + 1);
  }
  const daftar = h('ul', { class: 'cards' });
  const sisa = h('p', { class: 'note', role: 'status' });
  const saring = () => {
    const kode = s.filter.kode.trim().toUpperCase();
    const lolos = findings.filter((f) => (!s.filter.tingkat || f.severity === s.filter.tingkat) && (!s.filter.jenis || f.type === s.filter.jenis) && (!kode || f.code.includes(kode)));
    fill(daftar, lolos.slice(0, MAKS_KARTU).map((f) => kartu(s, data, f)));
    sisa.textContent = lolos.length > MAKS_KARTU
      ? `Menampilkan ${MAKS_KARTU} dari ${lolos.length} temuan. ${lolos.length - MAKS_KARTU} disembunyikan. Saring per jenis atau kode, atau unduh CSV untuk semuanya.`
      : `${lolos.length} temuan ditampilkan.`;
  };
  const pilih = (key, label, options) => {
    const el = select(s.filter[key], options, (v) => { s.filter[key] = v; saring(); });
    el.id = `f-${key}`;
    return field(label, el);
  };
  const cari = h('input', { type: 'text', id: 'f-kode', autocomplete: 'off', value: s.filter.kode, maxlength: 20, oninput: (e) => { s.filter.kode = e.target.value; saring(); } });
  saring();
  const teratas = [...perKode].sort((a, b) => b[1] - a[1]).slice(0, 8);
  return [
    section('Hasil',
      h('p', { role: 'status' }, `${r.baris.toLocaleString('id-ID')} baris, ${r.kode.toLocaleString('id-ID')} kode, ${r.hari} hari bursa${r.awal ? `, ${tampil(r.awal)} sampai ${tampil(r.akhir)}` : ''}. ${masalah ? `${masalah} temuan yang perlu dilihat.` : 'Tidak ada temuan selain info.'}`),
      perJenis.size ? table('Ringkasan per jenis', ['Jenis', 'Tingkat', 'Temuan', 'Baris atau hari'], [...perJenis].map(([t, j]) => [
        button(JENIS[t], () => { s.filter = { tingkat: '', jenis: t, kode: '' }; hooks.render(); document.getElementById('f-jenis')?.focus(); }, 'btn--link'),
        badge([TINGKAT[j.severity], KIND[j.severity]]), j.temuan.toLocaleString('id-ID'), j.baris.toLocaleString('id-ID')])) : null,
      teratas.length ? h('p', {}, 'Kode dengan temuan terbanyak: ', teratas.map(([c, n], i) => [i ? ', ' : '', button(`${c} (${n})`, () => { s.filter = { tingkat: '', jenis: '', kode: c }; hooks.render(); }, 'btn--link')])) : null,
      actions(
        button('Unduh temuan (CSV)', () => s.worker.postMessage({ t: 'ekspor', jenis: 'temuan' }), '', { id: 'unduh-temuan' }),
        button('Unduh berkas bersih (CSV)', () => s.worker.postMessage({ t: 'ekspor', jenis: 'bersih' }), '', { id: 'unduh-bersih' })),
      hint('Berkas bersih hanya membuang baris yang persis kembar dan memakai peta kodemu. Harga tidak pernah diubah. Sel yang bisa terbaca sebagai rumus diberi tanda kutip tunggal. Daftar perubahan ikut diunduh.'),
      s.perubahan ? h('p', { class: 'note' }, s.perubahan.length ? `Berkas bersih dibuat dengan ${s.perubahan.length.toLocaleString('id-ID')} perubahan.` : 'Berkas bersih dibuat. Tidak ada yang perlu diubah.') : null),
    section('Daftar temuan',
      h('div', { class: 'pair' },
        pilih('tingkat', 'Tingkat', [['', 'Semua'], ...Object.entries(TINGKAT)]),
        pilih('jenis', 'Jenis', [['', 'Semua'], ...[...perJenis.keys()].map((t) => [t, JENIS[t]])]),
        field('Kode', cari)),
      sisa, daftar),
  ];
}

function kartu(s, data, f) {
  const sebut = (list, total, ubah) => list.slice(0, 8).map(ubah).join(', ') + (total > 8 ? `, dan ${(total - 8).toLocaleString('id-ID')} lagi` : '');
  return h('li', { class: `card card--${KIND[f.severity]}` },
    h('div', { class: 'card__head' }, h('h3', {}, f.code ? `${f.code}: ${JENIS[f.type]}` : JENIS[f.type]), badge([TINGKAT[f.severity], KIND[f.severity]])),
    h('p', {}, f.reason),
    f.nDates ? h('p', { class: 'hint' }, `Tanggal: ${sebut(f.dates, f.nDates, tampil)}`) : null,
    f.nRows ? h('p', { class: 'hint' }, `Baris di berkas: ${sebut(f.rows, f.nRows, String)}`) : null,
    f.kodeBaru ? actions(button(`Pakai di peta kode: ${f.code} ke ${f.kodeBaru}`, () => {
      data.peta.push({ lama: f.code, baru: f.kodeBaru });
      commit(TOOL);
      periksa(s);
      hooks.render();
    }, 'btn--small')) : null);
}
