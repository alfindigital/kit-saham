import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../js/naskah.js';
import * as D from '../js/desimal.js';
import { formatId } from '../js/desimal.js';

const ambil = (t, g) => N.ambilAngka(t, g);
const satu = (t, g) => ambil(t, g).filter((f) => !f.skip)[0];
const src = (angka, extra = {}) => ({ ...N.sumberKosong(), angka, ...extra });
const pilih = (extra = {}) => ({ ...N.pilihKosong(), ...extra });
const nilai = (f, p) => formatId(N.nilaiNaskah(f, p || pilih()).nilai);
const hasil = (teks, sumber, p) => N.periksa(satu(teks), p || pilih(), sumber).status;

test('mengenali mata uang, skala, dan satuan', () => {
  const t = 'Rp1,5 ribu, Rp2 rb, IDR 3 juta, Rp4 jt, USD 5 miliar, US$ 6 milyar, 7 triliun, 8%, 9 persen, 2 poin persen, 3x, 4 kali, 5 lembar, 6 lot, 2,5 juta rupiah';
  const f = ambil(t).filter((x) => !x.skip);
  assert.deepEqual(f.map((x) => x.jenis), ['uang', 'uang', 'uang', 'uang', 'uang', 'uang', 'angka', 'persen', 'persen', 'poin', 'kali', 'kali', 'lembar', 'lot', 'uang']);
  assert.deepEqual(f.slice(0, 7).map((x) => nilai(x)), ['1.500', '2.000', '3.000.000', '4.000.000', '5.000.000.000', '6.000.000.000', '7.000.000.000.000']);
  assert.deepEqual(f.map((x) => x.mata).slice(0, 7), ['IDR', 'IDR', 'IDR', 'IDR', 'USD', 'USD', null]);
});

test('tahun, tanggal, label kuartal, nomor daftar, telepon, kode dilewati tapi tetap ditampilkan', () => {
  const t = '1. Pada 2025, 1Q25, 9M25, Q3 2026, FY25, 12/05/2026, 5 Januari 2026, pukul 09.00 WIB.\n2) Telepon 0812-3456-7890 atau +62 812 3456 7890. IDX30, 5G, HUT ke-81, thread 3/10';
  const f = ambil(t);
  assert.equal(f.filter((x) => !x.skip).length, 0, JSON.stringify(f.filter((x) => !x.skip).map((x) => x.raw)));
  const alasan = new Set(f.map((x) => x.skip));
  for (const a of ['nomor daftar', 'tahun', 'label periode', 'tanggal', 'jam', 'mirip nomor telepon', 'bagian dari kata atau kode', 'urutan', 'nomor urut']) assert.ok(alasan.has(a), a);
  const tahun = f.find((x) => x.raw === '2025');
  assert.equal(N.ikutDicek(tahun, pilih()), false);
  assert.equal(N.ikutDicek(tahun, pilih({ ikut: 'ya' })), true);
  assert.equal(nilai(tahun, pilih({ ikut: 'ya' })), '2.025');
});

test('M, T, B, K ambigu dan harus dipilih, tidak pernah ditebak', () => {
  for (const [teks, opsi] of [['laba Rp5 M', ['9', '6', '0']], ['omzet Rp5 T', ['12', '3', '0']], ['kas US$5 B', ['9', '0']], ['terjual 5K', ['3', '0']], ['Rp5 m', ['9', '6', '0']]]) {
    const f = satu(teks);
    assert.deepEqual(f.pilihanSkala.map((o) => String(o[0])), opsi, teks);
    assert.equal(N.periksa(f, pilih(), src('5')).status, 'pilih', teks);
  }
  assert.equal(nilai(satu('laba Rp5 M'), pilih({ skala: '6' })), '5.000.000');
  assert.equal(satu('jarak 5 m').huruf, null);
});

test('pemisah ribuan dan desimal: ikut bukti di naskah, kalau tidak ada ditanya', () => {
  assert.equal(nilai(satu('Rp1.250 naik 2,5%')), '1.250');
  assert.equal(nilai(satu('US$1,250 up 2.5%')), '1.250');
  const ragu = satu('harga Rp1.250 saja');
  assert.equal(ragu.plain, null);
  assert.equal(N.periksa(ragu, pilih(), src('1.250')).status, 'pilih');
  assert.equal(nilai(ragu, pilih({ angka: 'ribuan' })), '1.250');
  assert.equal(nilai(ragu, pilih({ angka: 'desimal' })), '1,25');
  assert.equal(nilai(satu('harga Rp1.250 saja', 'id')), '1.250');
  assert.equal(nilai(satu('Rp1.234.567,5')), '1.234.567,5');
  assert.equal(nilai(satu('$1,234,567.5')), '1.234.567,5');
});

test('hasil per angka: cocok, dibulatkan, satuan, angka, periode, mata uang, tanda, belum ada', () => {
  const juta = (a, extra) => src(a, { skala: 'jutaan', ...extra });
  assert.equal(hasil('laba Rp2 miliar', juta('2.000')), 'cocok');
  assert.equal(hasil('laba Rp1,2 miliar', juta('1.234')), 'bulat');
  assert.equal(hasil('laba Rp1,23 miliar', juta('1.234')), 'bulat');
  assert.equal(hasil('laba Rp1,24 miliar', juta('1.234')), 'angka');
  assert.equal(hasil('laba Rp2 miliar', juta('2')), 'satuan', 'Rp2 miliar vs Rp2 juta');
  assert.equal(hasil('laba Rp2 juta', src('2', { skala: 'miliaran' })), 'satuan', 'Rp2 juta vs Rp2 miliar');
  assert.equal(hasil('laba Rp1,2 juta', juta('1.234')), 'satuan');
  assert.match(N.periksa(satu('laba Rp2 juta'), pilih(), src('2', { skala: 'miliaran' })).alasan, /1\.000 kali lebih kecil/);
  assert.match(N.periksa(satu('laba Rp3 miliar'), pilih(), juta('2.000')).alasan, /Selisih 1\.000\.000\.000/);
  assert.equal(hasil('laba US$2 juta', juta('2', { mataUang: 'IDR' })), 'mata_uang');
  assert.equal(hasil('laba Rp2 miliar', juta('2.000', { periode: '9M2024' }), pilih({ periode: '9M25' })), 'periode');
  assert.equal(hasil('laba Rp2 miliar', juta('2.000', { periode: '9M 2025' }), pilih({ periode: '9M25' })), 'cocok');
  assert.equal(hasil('rugi Rp2 miliar', juta('2.000')), 'tanda');
  assert.equal(hasil('laba Rp2 miliar', juta('(2.000)')), 'tanda');
  assert.equal(hasil('rugi Rp2 miliar', juta('(2.000)')), 'cocok');
  assert.equal(hasil('laba (Rp2 miliar)', juta('-2.000')), 'pilih');
  assert.equal(hasil('laba (Rp2 miliar)', juta('-2.000'), pilih({ tanda: 'negatif' })), 'cocok');
  assert.equal(hasil('pendapatan turun 25%', src('(25,0)')), 'cocok');
  assert.equal(hasil('pendapatan turun 25%', src('25')), 'tanda');
  assert.equal(hasil('pendapatan turun jadi Rp5 miliar', juta('5.000')), 'cocok', 'kata turun tidak membuat nilai uang jadi negatif');
  assert.equal(hasil('laba Rp2 miliar', src('')), 'kosong');
  assert.equal(hasil('laba Rp2 miliar', src('2,000.5')), 'rusak');
  assert.equal(hasil('laba Rp2 miliar', src('2,000', { skala: 'jutaan', gaya: 'en' })), 'cocok');
});

test('perubahan persen: awal nol atau minus tidak diberi persentase', () => {
  const b = (lama, baru, jenisNilai = 'angka') => ({ lama: { ...N.bandingKosong(), angka: lama }, baru: { ...N.bandingKosong(), angka: baru }, jenisNilai });
  for (const awal of ['0', '-100']) {
    const h = N.cekBanding(b(awal, '50'));
    assert.equal(h.persen, null);
    assert.match(h.baris[1], /tidak bisa|menyesatkan/);
  }
  const naik = satu('laba naik 25%');
  assert.equal(N.cekBanding(b('100', '125'), naik).cocok, true);
  assert.match(N.cekBanding(b('100', '80'), naik).peringatan.join(), /bilang naik, padahal angkanya turun/);
  assert.match(N.cekBanding(b('100', '130'), satu('laba turun 30%')).peringatan.join(), /bilang turun, padahal angkanya naik/);
  assert.match(N.cekBanding(b('100', '130'), naik).peringatan.join(), /hitungannya 30%/);
  assert.match(N.cekBanding(b('20', '22', 'persen'), satu('margin naik 2%')).peringatan.join(), /poin persen, bukan persen/);
  assert.equal(N.cekBanding(b('20', '22', 'persen'), satu('margin naik 2 poin persen')).cocok, true);
  assert.equal(N.cekBanding(b('20', '22', 'persen'), satu('margin naik 10%')).cocok, true);
  assert.equal(N.cekBanding(b('100', '125')).peringatan.length, 0, 'tanpa klaim yang dihubungkan tidak ada peringatan arah');
});

const rekam = (teks, raw, n = 0) => {
  const f = ambil(teks).filter((x) => x.raw === raw)[n];
  return { id: `c${f.start}`, start: f.start, raw, before: f.before, after: f.after, pilih: pilih(), sumber: src('9') };
};

test('edit naskah: sumber tetap menempel pada angka yang tidak berubah', () => {
  const lama = 'Pendapatan Rp5 miliar. Laba Rp2 miliar, margin 40%.';
  const baru = 'Halo semua!\nPendapatan Rp5 miliar. Laba Rp3 miliar, margin 40%.';
  const c = [rekam(lama, 'Rp5 miliar'), rekam(lama, 'Rp2 miliar'), rekam(lama, '40%')];
  const h = N.pasangUlang(c, lama, baru);
  assert.deepEqual(h.catatan.map((x) => x.raw), ['Rp5 miliar', '40%']);
  for (const x of h.catatan) assert.equal(baru.slice(x.start, x.start + x.raw.length), x.raw);
  assert.deepEqual(h.lepas.map((x) => x.raw), ['Rp2 miliar']);
  const calon = N.calonPasang(h.lepas[0], ambil(baru), new Set(h.catatan.map((x) => x.start)));
  assert.equal(calon[0].raw, 'Rp3 miliar');
});

test('edit naskah: angka kembar yang tidak pasti dilepas, tidak ditebak', () => {
  const lama = 'Kas Rp5 miliar. Utang Rp5 miliar.';
  const hapus = 'Utang Rp5 miliar.';
  const h = N.pasangUlang([rekam(lama, 'Rp5 miliar', 0)], lama, hapus);
  assert.equal(h.catatan.length, 0, 'sumber kas tidak boleh pindah ke utang');
  assert.equal(h.lepas.length, 1);
  const utuh = N.pasangUlang([rekam(lama, 'Rp5 miliar', 1)], lama, 'Intro. ' + lama);
  assert.equal(utuh.catatan.length, 1);
  assert.equal(utuh.catatan[0].start, ('Intro. ' + lama).lastIndexOf('Rp5'));
  const ganda = 'a Rp5 a Rp5 a Rp5';
  const g = N.pasangUlang([rekam(ganda, 'Rp5', 1)], ganda, 'a Rp5 a Rp5');
  assert.equal(g.catatan.length, 0);
});

test('lembar cek memuat hanya angka yang dicek', () => {
  const t = 'Tahun 2025 laba Rp2 miliar.';
  const rows = N.lembarCek(ambil(t), () => null);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][3], 'Belum ada sumber');
});

test('periode dinormalkan', () => {
  for (const [a, b] of [['Q3 2026', '3Q26'], ['9M 2025', '9m25'], ['FY2025', 'FY25'], ['kuartal 3 2025', '3Q25'], ['semester 1 2025', '1H25']]) assert.equal(N.normalPeriode(a), N.normalPeriode(b), a);
});

test('tanda hubung daftar atau rentang bukan tanda minus', () => {
  for (const t of ['- Rp5 miliar kas', 'Rp4 miliar - Rp5 miliar', 'naik Rp4 miliar-Rp5 miliar', 'sekitar 10-12%', 'daftar:\n- 12%']) {
    for (const f of ambil(t)) assert.equal(f.tandaTulis, 0, `${t}: ${f.raw}`);
  }
  for (const t of ['-Rp5 miliar', 'Rp -5 miliar', 'margin -5%', '(Rp5 miliar)']) assert.equal(satu(t).tandaTulis, -1, t);
});

test('rentang memakai satuan ujungnya, kecuali angka depannya sudah utuh', () => {
  const baca = (t) => N.ambilAngka(t).filter((f) => !f.skip).map((f) => [D.toPlain(N.nilaiNaskah(f, { ...N.pilihKosong(), angka: 'ribuan' }).nilai), f.jenis]);
  assert.deepEqual(baca('laba Rp2-3 miliar'), [['2000000000', 'uang'], ['3000000000', 'uang']]);
  assert.deepEqual(baca('laba Rp2,5 sampai 3 triliun'), [['2500000000000', 'uang'], ['3000000000000', 'uang']]);
  assert.deepEqual(baca('margin 10-15%'), [['10', 'persen'], ['15', 'persen']]);
  assert.deepEqual(baca('harga Rp500.000 - 1 juta')[0], ['500000', 'uang']);
  assert.deepEqual(baca('dari Rp500 sampai 1 juta')[0], ['500', 'uang']);
  assert.deepEqual(baca('aset Rp1,5 ribu triliun'), [['1500000000000000', 'uang']]);
});

test('kurung di kalimat: arah dari kata terdekat, selain itu ditanyakan', () => {
  const n = (t) => N.nilaiNaskah(N.ambilAngka(t).filter((f) => !f.skip)[0]);
  assert.equal(D.toPlain(n('penjualan naik (25%)').nilai), '25');
  assert.equal(D.toPlain(n('penjualan turun (25%)').nilai), '-25');
  assert.equal(D.toPlain(n('rugi (Rp5 miliar)').nilai), '-5000000000');
  assert.match(n('laba (Rp5 miliar)').perlu, /tanda/);
  assert.match(n('margin (5,2%)').perlu, /tanda/);
});
