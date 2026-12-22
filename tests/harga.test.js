import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../js/harga.js';
import { parseCsv, toCsv } from '../js/csv.js';
import { sampleHargaCsv } from '../js/sample.js';

function jalankan(teks, opsi = {}) {
  const semua = [];
  const sesi = H.buatSesi((m) => semua.push(m));
  sesi({ t: 'muat', buffer: new TextEncoder().encode(teks).buffer });
  const muat = semua.find((m) => m.t === 'muat');
  if (!muat) return { galat: semua.find((m) => m.t === 'galat')?.pesan };
  sesi({ t: 'cek', opsi: { kolom: muat.kolom, hariIni: '2026-12-22', ambang: 40, peta: [], ...opsi } });
  const akhir = semua.filter((m) => m.t !== 'progres').pop();
  return {
    ...akhir, muat, semua,
    ekspor(jenis) { sesi({ t: 'ekspor', jenis }); return semua[semua.length - 1]; },
  };
}
const jenis = (h, type) => h.findings.filter((f) => f.type === type);
const HEAD = 'date,ticker,open,high,low,close,volume';
const csv = (...baris) => [HEAD, ...baris].join('\n');
const r = (d, kode, c, v = 1000, o = c, hi = c, lo = c) => `${d},${kode},${o},${hi},${lo},${c},${v}`;

test('judul kolom Indonesia dan Inggris dipetakan otomatis', () => {
  assert.deepEqual(H.tebakKolom(['Tanggal', 'Kode Saham', 'Pembukaan', 'Tertinggi', 'Terendah', 'Penutupan', 'Volume']),
    { tanggal: 0, kode: 1, open: 2, high: 3, low: 4, close: 5, volume: 6 });
  assert.deepEqual(H.tebakKolom(['Date', 'Open', 'High', 'Low', 'Close', 'Adj Close', 'Volume']),
    { tanggal: 0, kode: -1, open: 1, high: 2, low: 3, close: 4, volume: 6 });
});

test('semua format tanggal terbaca; urutan yang tidak jelas ditanya', () => {
  for (const [teks, urutan] of [['2026-01-02', 'dmy'], ['02/01/2026', 'dmy'], ['01/02/2026', 'mdy'], ['20260102', 'dmy'], ['2 Jan 2026', 'dmy'], ['2 Januari 2026', 'dmy'], ['Jan 2, 2026', 'dmy'], ['2026-01-02 00:00:00', 'dmy'], ['2-Jan-26', 'dmy']]) {
    assert.equal(H.bacaTanggal(teks, urutan), '2026-01-02', teks);
  }
  assert.deepEqual(H.tebakUrutan(['13/01/2026', '01/02/2026']).urutan, 'dmy');
  assert.deepEqual(H.tebakUrutan(['01/13/2026', '01/02/2026']).urutan, 'mdy');
  const h = jalankan(csv(r('01/02/2026', 'CTH1', 100), r('02/02/2026', 'CTH1', 100)));
  assert.equal(h.t, 'tanya');
  assert.equal(h.urutan, '01/02/2026');
  assert.equal(jalankan(csv(r('01/02/2026', 'CTH1', 100)), { urutan: 'mdy' }).ringkasan.awal, '2026-01-02');
});

test('gaya angka diputuskan dari seluruh kolom, kalau tidak ada bukti ditanya', () => {
  const ragu = 'tanggal;kode;close\n2026-01-05;CTH1;1.250\n2026-01-06;CTH1;1.300\n';
  const h = jalankan(ragu);
  assert.equal(h.t, 'tanya');
  assert.equal(h.gaya, '1.250');
  assert.equal(jalankan(ragu, { gaya: 'id' }).t, 'hasil');
  const bukti = jalankan('tanggal;kode;close;volume\n2026-01-05;CTH1;1.250;1.250.000\n');
  assert.equal(bukti.t, 'hasil');
  assert.equal(jenis(bukti, 'angka_rusak').length, 0);
  assert.equal(H.bacaAngka('1.250', 'id'), 1250);
  assert.equal(H.bacaAngka('1.250', 'en'), 1.25);
  assert.equal(H.bacaAngka('2,86E+10', 'id'), 2.86e10);
});

test('titik koma, tab, BOM, kutip, CRLF, dan berkas satu kode tanpa kolom kode', () => {
  const teks = '\uFEFFTanggal\tTutup\tCatatan\r\n2026-01-05\t"1000"\t"a\tb"\r\n2026-01-06\t1010\t\r\n';
  const tanpa = jalankan(teks);
  assert.match(tanpa.pesan, /kode/);
  const h = jalankan(teks, { kodeTunggal: 'cth9' });
  assert.equal(h.t, 'hasil');
  assert.equal(h.ringkasan.kode, 1);
});

test('duplikat: identik, bertentangan, dan kode beda di tanggal sama tidak apa-apa', () => {
  const h = jalankan(csv(r('2026-01-05', 'CTH1', 100), r('2026-01-05', 'CTH1', 100), r('2026-01-05', 'CTH2', 100), r('2026-01-06', 'CTH2', 100), r('2026-01-06', 'CTH2', 101)));
  assert.deepEqual(jenis(h, 'duplikat_sama').map((f) => [f.code, f.rows]), [['CTH1', [2, 3]]]);
  assert.deepEqual(jenis(h, 'duplikat_beda').map((f) => [f.code, f.rows]), [['CTH2', [5, 6]]]);
});

test('tanggal bolong: digabung per rentang; libur bursa hanya info; satu kode tidak bisa memastikan', () => {
  const hari = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-13'];
  const rows = hari.map((d) => r(d, 'CTH1', 100)).concat([r(hari[0], 'CTH2', 50), r(hari[3], 'CTH2', 50), r(hari[5], 'CTH2', 50)]);
  const h = jalankan(csv(...rows));
  assert.deepEqual(jenis(h, 'bolong').map((f) => [f.code, f.dates]), [['CTH2', ['2026-01-06', '2026-01-07']], ['CTH2', ['2026-01-09']]]);
  assert.deepEqual(jenis(h, 'libur')[0].dates, ['2026-01-12']);
  assert.equal(jenis(h, 'libur')[0].severity, 'info');
  const satu = jalankan(csv(r('2026-01-05', 'CTH1', 100), r('2026-01-08', 'CTH1', 100)));
  assert.equal(jenis(satu, 'bolong').length, 0);
  assert.match(jenis(satu, 'libur')[0].reason, /tidak bisa membedakan/);
});

test('akhir pekan, masa depan, tidak terbaca, kosong, negatif, nol', () => {
  const h = jalankan(csv(
    r('2026-01-03', 'CTH1', 100), r('2027-01-04', 'CTH1', 100), r('31/02/2026', 'CTH1', 100), r('2026-01-05', 'CTH1', 'abc'),
    r('2026-01-06', 'CTH1', 100, ''), r('2026-01-07', 'CTH1', -5), r('2026-01-08', 'CTH1', 0, 10),
  ));
  for (const t of ['akhir_pekan', 'masa_depan', 'tanggal_rusak', 'angka_rusak', 'kosong', 'negatif', 'nol']) assert.ok(jenis(h, t).length, t);
});

test('OHLC; volume 0 normal; open high low 0 tanpa transaksi bukan kesalahan', () => {
  const h = jalankan(csv(
    r('2026-01-05', 'CTH1', 100, 10, 100, 90, 110), r('2026-01-06', 'CTH1', 120, 10, 100, 110, 90), r('2026-01-07', 'CTH1', 100, 0), r('2026-01-08', 'CTH1', 100, 0, 0, 0, 0),
  ));
  assert.equal(jenis(h, 'high_low').length, 1);
  assert.equal(jenis(h, 'luar_rentang').length, 1);
  assert.deepEqual(jenis(h, 'volume_nol').map((f) => [f.severity, f.n]), [['info', 2]]);
  assert.deepEqual(jenis(h, 'tanpa_transaksi').map((f) => [f.severity, f.n]), [['info', 1]]);
  assert.equal(jenis(h, 'nol').length, 0);
  assert.equal(jalankan(csv(r('2026-01-05', 'CTH1', 100, 10, 0, 0, 0))).findings[0].severity, 'perlu');
});

const deret = (kode, harga, volume = () => 1000) => {
  const hari = [];
  for (let d = 5; hari.length < harga.length; d += 1) {
    const s = new Date(Date.UTC(2026, 0, d)).toISOString().slice(0, 10);
    if (![0, 6].includes(new Date(Date.UTC(2026, 0, d)).getUTCDay())) hari.push(s);
  }
  return harga.map((c, i) => r(hari[i], kode, c, volume(i)));
};

test('satuan tercampur 100x atau 1000x yang kembali, bukan dilaporkan sebagai lompatan', () => {
  for (const x of [100, 1000]) {
    const h = jalankan(csv(...deret('CTH1', [500, 505, 505 * x, 510 * x, 510, 515])));
    assert.equal(jenis(h, 'satuan').length, 1);
    assert.equal(jenis(h, 'satuan')[0].rows.length, 2);
    assert.match(jenis(h, 'satuan')[0].reason, new RegExp(`${x} kali.*Mirip`));
    assert.equal(jenis(h, 'lompatan').length, 0);
  }
});

test('lompatan: ambang bisa diatur, rasio pecahan diberi petunjuk, harga tidak diubah', () => {
  const data = csv(...deret('CTH1', [1000, 1010, 202, 204]));
  const h = jalankan(data);
  assert.match(jenis(h, 'lompatan')[0].reason, /mirip pemecahan saham.*pengumuman resmi/);
  assert.equal(h.ekspor('bersih').text.trim().replace(/\r/g, ''), data);
  assert.equal(jenis(jalankan(data, { ambang: 85 }), 'lompatan').length, 0);
  assert.equal(jenis(jalankan(csv(...deret('CTH1', [100, 140]))), 'lompatan').length, 0, 'tepat 40% belum dilaporkan');
  assert.match(jenis(jalankan(csv(...deret('CTH1', [100, 500]))), 'lompatan')[0].reason, /penggabungan/);
});

test('volume lot tercampur lembar terdeteksi, lonjakan volume biasa tidak', () => {
  const harga = Array(30).fill(100);
  const lot = jalankan(csv(...deret('CTH1', harga, (i) => (i < 15 ? 100 * (5000 + i * 37) : 5000 + i * 37))));
  assert.equal(jenis(lot, 'lot').length, 1);
  assert.match(jenis(lot, 'lot')[0].reason, /Mirip/);
  const ramai = jalankan(csv(...deret('CTH1', harga, (i) => (i < 15 ? 1000 + i * 100 : 100 * (1000 + i * 100)))));
  assert.equal(jenis(ramai, 'lot').length, 0, 'sama-sama kelipatan 100: itu cuma ramai');
});

test('ganti kode hanya usulan; peta kode menyatukan seri', () => {
  const data = csv(...deret('CTH1', [100, 101, 102]), ...deret('CTH9', [1, 1, 1, 1, 1, 1]).map((x) => x.replace('CTH9', 'CTH8')), ...deret('CTH2', [0, 0, 0, 102, 103]).slice(3));
  const h = jalankan(data);
  assert.deepEqual(jenis(h, 'ganti_kode').map((f) => [f.code, f.kodeBaru, f.severity]), [['CTH1', 'CTH2', 'info']]);
  assert.equal(h.ringkasan.kode, 3);
  const k = jalankan(data, { peta: [{ lama: 'CTH1', baru: 'CTH2' }] });
  assert.equal(k.ringkasan.kode, 2);
  assert.equal(jenis(k, 'ganti_kode').length, 0);
  assert.equal(jenis(k, 'peta_kode')[0].n, 3);
});

test('ekspor bersih hanya membuang kembar identik dan memakai peta kode, teks asli dipertahankan', () => {
  const data = '\uFEFFTanggal;Kode;Close;Catatan\r\n05/01/2026;LAMA1;1.000,50;=1+1\r\n05/01/2026;LAMA1;1.000,50;=1+1\r\n13/01/2026;CTH2;-5;" x "\r\n14/01/2026;CTH2;1.000;a\r\n14/01/2026;CTH2;1000;a\r\n';
  const h = jalankan(data, { peta: [{ lama: 'LAMA1', baru: 'CTH1' }] });
  const e = h.ekspor('bersih');
  assert.equal(e.text, '\uFEFFTanggal;Kode;Close;Catatan\r\n05/01/2026;CTH1;1.000,50;\'=1+1\r\n13/01/2026;CTH2;-5;" x "\r\n14/01/2026;CTH2;1.000;a\r\n14/01/2026;CTH2;1000;a\r\n');
  assert.ok(e.perubahan.some(([, p]) => /Dibuang/.test(p)) && e.perubahan.some(([, p]) => /diganti CTH1/.test(p)) && e.perubahan.some(([, p]) => /kutip/.test(p)));
  assert.equal(jenis(h, 'duplikat_beda').length, 1, 'tulisan beda tidak dianggap identik');
  const t = h.ekspor('temuan').text;
  assert.ok(t.startsWith('\uFEFFTingkat,Jenis'));
});

test('data contoh: semua cacat yang ditanam ketemu, tidak lebih', () => {
  const h = jalankan(sampleHargaCsv());
  const ada = new Set(h.findings.map((f) => f.type));
  for (const t of ['duplikat_sama', 'duplikat_beda', 'bolong', 'akhir_pekan', 'high_low', 'satuan', 'lompatan', 'ganti_kode', 'angka_rusak', 'volume_nol', 'tanpa_transaksi', 'libur']) assert.ok(ada.has(t), t);
  assert.ok(h.findings.length <= 20, String(h.findings.length));
  assert.equal(parseCsv(h.ekspor('bersih').text).rows.length, parseCsv(sampleHargaCsv()).rows.length - 1);
  assert.equal(toCsv([['a']]), 'a\r\n');
});

test('baris yang dikirim ke layar dibatasi, ekspor tetap lengkap', () => {
  const h = jalankan(csv(...Array.from({ length: 500 }, (_, i) => r('2026-01-05', `CTH${i}`, 100, 0))));
  const f = jenis(h, 'volume_nol')[0];
  assert.equal(f.rows.length, H.MAKS_BARIS_KIRIM);
  assert.equal(f.nRows, 500);
  assert.match(h.ekspor('temuan').text, / 501,/);
});

test('berkas kosong atau kolom wajib tidak ada ditolak dengan alasan', () => {
  assert.match(jalankan('').galat, /Tidak ada baris/);
  assert.match(jalankan('a,b\n1,2').pesan, /tanggal dan close/);
});

test('lompatan sekitar 100 kali yang tidak kembali disebut mirip satuan berubah', () => {
  const h = jalankan(csv(...deret('CTH1', [500, 505, 50500, 50600, 50700, 50800, 50900, 51000, 51100])));
  assert.match(jenis(h, 'lompatan')[0].reason, /satuan harga berubah/);
  assert.equal(jenis(h, 'satuan').length, 0);
});

test('CSV temuan: daftar baris panjang dipecah supaya tiap sel muat di Excel', () => {
  const rows = Array.from({ length: 4500 }, (_, i) => i + 2);
  const teks = H.csvTemuan([{ severity: 'info', type: 'volume_nol', code: '', dates: [], rows, n: rows.length, reason: 'x' }]);
  const { rows: hasil } = parseCsv(teks);
  assert.equal(hasil.length, 4);
  assert.ok(hasil.every((r) => r.every((v) => v.length < 32000)));
  assert.deepEqual(hasil.slice(1).flatMap((r) => r[5].split(' ').map(Number)), rows);
});
