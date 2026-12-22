import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/desimal.js';
import * as C from '../js/csv.js';
import * as T from '../js/tanggal.js';
import * as V from '../js/dividen.js';
import * as L from '../js/laporan.js';
import * as A from '../js/latihan.js';
import { SOAL } from '../js/soal.js';
import { random } from './helpers.js';

test('desimal persis: tidak ada galat pecahan', () => {
  const a = D.parseKetik('0,1');
  assert.equal(D.toPlain(D.add(a, D.parseKetik('0,2'))), '0.3');
  assert.equal(D.formatId(D.parseKetik('1.234.567,891'), 2), '1.234.567,89');
  assert.equal(D.formatUang(D.parseKetik('-1.500,5')), '-Rp1.500,5');
  assert.equal(D.toPlain(D.roundTo(D.fromPlain('-2.5'), 0)), '-3');
  assert.equal(D.toPlain(D.div(D.dec(1), D.dec(3), 4)), '0.3333');
  for (const s of ['1,2,3', '1.25', 'abc', '', '1.2345,6']) assert.equal(D.parseKetik(s), null, s);
});

test('properti: jumlah uang sama dengan jumlah dalam sen', () => {
  const r = random(7);
  for (let k = 0; k < 200; k++) {
    let sen = 0n;
    const list = [];
    for (let i = r.int(1, 30); i > 0; i--) {
      const v = BigInt(r.int(-1e9, 1e9)) * 1000003n;
      sen += v;
      list.push({ v, s: 2 });
    }
    assert.equal(D.sum(list).v, sen);
    const total = D.sum(list);
    assert.ok(D.eq(D.parseKetik(D.formatId(total, 2)), total));
  }
});

test('tanggal kalender polos tidak tergantung zona waktu', () => {
  assert.equal(T.weekday('2026-03-07'), 6);
  assert.equal(T.weekday('2026-03-08'), 0);
  assert.equal(T.weekday('1970-01-01'), 4);
  assert.equal(T.iso(2026, 2, 29), null);
  assert.equal(T.iso(2028, 2, 29), '2028-02-29');
  assert.equal(T.fromDayNumber(T.dayNumber('2026-03-08') + 1), '2026-03-09');
  assert.equal(T.parseKetikTanggal('2 Jan 2026'), '2026-01-02');
  assert.equal(T.parseKetikTanggal('02/01/2026'), '2026-01-02');
});

test('properti: CSV bolak-balik utuh', () => {
  const r = random(11);
  const huruf = ['a', 'B', '1', ' ', ',', ';', '"', '\n', '\t', 'é', '.'];
  for (let k = 0; k < 300; k++) {
    const kolom = r.int(2, 5);
    const rows = Array.from({ length: r.int(1, 6) }, () => Array.from({ length: kolom }, () => Array.from({ length: r.int(0, 6) }, () => r.pick(huruf)).join('')));
    for (const delim of [',', ';', '\t']) {
      const parsed = C.parseCsv(C.toCsv(rows, delim), delim).rows;
      assert.deepEqual(parsed, rows.map((row) => row.map((v) => C.guard(v))));
    }
  }
});

test('CSV: BOM, CRLF, kutip, pemisah, dan rumus dinetralkan tanpa merusak angka negatif', () => {
  assert.deepEqual(C.parseCsv('\uFEFFa;b\r\n"x;y";2\r\n').rows, [['a', 'b'], ['x;y', '2']]);
  assert.equal(C.detectDelimiter('a\tb\n1\t2'), '\t');
  for (const v of ['=1+1', '+SUM(A1)', '@x', '-cmd|x', '=-2']) assert.equal(C.guard(v), "'" + v);
  for (const v of ['-5', '-1.250,5', '+3%', '-Rp2.000', '-2.86e+10', 'abc', '']) assert.equal(C.guard(v), v);
});

// ---------- dividen ----------

const hak = (id, kode, extra = {}) => ({ ...V.hakKosong(), id, kode, rekening: 'A', tanggal: '2026-03-10', jumlah: '1.000', dps: '150', ...extra });
const masuk = (id, ket, jumlah, extra = {}) => ({ ...V.masukKosong(), id, rekening: 'A', tanggal: '2026-03-10', ket, jumlah, ...extra });

test('penerimaan: hak Rp150.000, transfer Rp60.000 dan Rp80.000 menunjukkan kurang Rp10.000', () => {
  const h = V.cocokkan({ hak: [hak('h', 'CTH1')], masuk: [masuk('1', 'CTH1', '60.000'), masuk('2', 'dividen cth1', '80.000')] }, '2026-04-01');
  assert.equal(h.hak[0].status, 'kurang');
  assert.equal(h.hak[0].label, 'Kurang Rp10.000');
  assert.equal(D.toPlain(h.total.masuk), '140000');
});

test('status: lunas, pembulatan Rp1, lebih, belum masuk, belum jatuh tempo, pajak diisi pengguna', () => {
  const st = (h, uang, per = '2026-04-01') => V.cocokkan({ hak: [h], masuk: uang }, per).hak[0];
  assert.equal(st(hak('h', 'CTH1'), [masuk('1', 'CTH1', '150.000')]).status, 'lunas');
  assert.equal(st(hak('h', 'CTH1'), [masuk('1', 'CTH1', '149.999')]).label, 'Lunas (pembulatan)');
  assert.equal(st(hak('h', 'CTH1'), [masuk('1', 'CTH1', '149.998')]).status, 'kurang');
  assert.equal(st(hak('h', 'CTH1'), [masuk('1', 'CTH1', '151.000')]).label, 'Lebih Rp1.000');
  assert.equal(st(hak('h', 'CTH1'), []).status, 'belum');
  assert.equal(st(hak('h', 'CTH1'), [], '2026-03-09').status, 'menunggu');
  assert.equal(D.toPlain(st(hak('h', 'CTH1', { pajak: '10' }), []).bersih), '135000');
  assert.equal(D.toPlain(st(hak('h', 'CTH1', { pajak: '5.000', pajakMode: 'rupiah' }), []).bersih), '145000');
  assert.equal(D.toPlain(st(hak('h', 'CTH1', { satuan: 'lot', jumlah: '3', dps: '12,345' }), []).bersih), '3704');
  assert.equal(st(hak('h', 'CTH1', { dps: '1,2,3' }), []).status, 'rusak');
});

test('dua hak yang sama-sama cocok menunggu konfirmasi, tanpa kode juga', () => {
  const dua = [hak('i', 'CTH1'), hak('f', 'CTH1')];
  const h = V.cocokkan({ hak: dua, masuk: [masuk('1', 'CTH1', '150.000'), masuk('2', 'transfer', '150.000')] }, '2026-04-01');
  assert.deepEqual(h.masuk[0].kandidat, ['i', 'f']);
  assert.ok(h.hak.every((x) => D.isZero(x.diterima)));
  assert.deepEqual(h.masuk[1].kandidat, ['i', 'f']);
  assert.equal(D.toPlain(h.total.tanpa), '300000');
  const k = V.cocokkan({ hak: dua, masuk: [masuk('1', 'CTH1', '300.000')], alokasi: { 1: [{ hakId: 'i', jumlah: '150.000' }, { hakId: 'f', jumlah: '150.000' }] } }, '2026-04-01');
  assert.ok(k.hak.every((x) => x.status === 'lunas'));
});

test('uang yang masuk sebelum tanggal bayar tidak otomatis melunasi', () => {
  const hak = [{ ...V.hakKosong(), id: 'h1', kode: 'CONT', rekening: 'A', tanggal: '2026-06-10', jumlah: '1000', dps: '150' }];
  const masuk = (tanggal) => [{ id: 'm1', tanggal, rekening: 'A', ket: 'CONT', jumlah: '150.000' }];
  const dini = V.cocokkan({ hak, masuk: masuk('2026-06-09') }, '2026-06-30');
  assert.equal(dini.hak[0].status, 'belum');
  assert.deepEqual([dini.masuk[0].awal, dini.masuk[0].kandidat], [true, ['h1']]);
  assert.equal(V.cocokkan({ hak, masuk: masuk('2026-06-10') }, '2026-06-30').hak[0].status, 'lunas');
  assert.equal(V.cocokkan({ hak, masuk: masuk('2026-06-09'), alokasi: { m1: [{ hakId: 'h1', jumlah: '150.000' }] } }, '2026-06-30').hak[0].status, 'lunas');
});

test('satu transfer tidak pernah dihitung dua kali, rekening lain tidak boleh', () => {
  const data = { hak: [hak('i', 'CTH1'), hak('f', 'CTH2'), hak('z', 'CTH3', { rekening: 'B' })], masuk: [masuk('1', 'CTH1', '100.000')] };
  const h = V.cocokkan({ ...data, alokasi: { 1: [{ hakId: 'i', jumlah: '100.000' }, { hakId: 'f', jumlah: '100.000' }, { hakId: 'z', jumlah: '100.000' }] } }, '2026-04-01');
  assert.equal(D.toPlain(h.total.dialokasikan), '100000');
  assert.equal(D.toPlain(h.hak[1].diterima), '0');
  assert.equal(D.toPlain(h.hak[2].diterima), '0');
});

test('properti: total masuk = dialokasikan + tanpa pasangan, di total, per rekening, dan per kode', () => {
  const r = random(3);
  for (let k = 0; k < 150; k++) {
    const hs = Array.from({ length: r.int(1, 6) }, (_, i) => hak(`h${i}`, r.pick(['CTH1', 'CTH2']), { rekening: r.pick(['A', 'B']), dps: String(r.int(1, 90)) }));
    const ms = Array.from({ length: r.int(0, 8) }, (_, i) => masuk(`m${i}`, r.pick(['CTH1', 'CTH2', 'entah']), D.formatId(D.dec(r.int(1, 200000))), { rekening: r.pick(['A', 'B']) }));
    const alokasi = {};
    for (const m of ms) if (r() < 0.3) alokasi[m.id] = [{ hakId: r.pick(hs).id, jumlah: String(r.int(1, 100000)) }];
    const h = V.cocokkan({ hak: hs, masuk: ms, alokasi }, '2026-04-01');
    const semua = D.sum(ms.map((m) => D.parseKetik(m.jumlah)));
    assert.ok(D.eq(h.total.masuk, semua));
    for (const t of [h.total, ...h.perKode, ...h.perRekening]) assert.ok(D.eq(t.masuk, D.add(t.dialokasikan, t.tanpa)));
    for (const list of [h.perKode, h.perRekening]) assert.ok(D.eq(D.sum(list.map((x) => x.masuk)), semua));
    assert.ok(D.eq(D.sum(h.hak.map((x) => x.diterima)), h.total.dialokasikan));
  }
});

test('impor uang masuk: baca CSV, lewati baris rusak, tidak dobel', () => {
  const csv = 'Tanggal;Rekening;Keterangan;Jumlah\n10/03/2026;A;CTH1;60.000\n13/03/2026;A;CTH1;60.000\nx;A;CTH1;5\n';
  const h = V.bacaUangMasuk(csv);
  assert.deepEqual(h.rows.map((m) => [m.tanggal, m.jumlah]), [['2026-03-10', '60.000'], ['2026-03-13', '60.000']]);
  assert.deepEqual(h.lewat, [4]);
  assert.equal(V.gabungMasuk(h.rows, h.rows).tambah.length, 0);
  assert.equal(V.gabungMasuk([h.rows[0]], [h.rows[0], h.rows[0]]).tambah.length, 1);
  assert.match(V.bacaUangMasuk('tanggal,kode,jumlah\n2026-01-01,CTH1,5').galat, /rekening/);
  assert.equal(V.bacaUangMasuk('tanggal,kode,jumlah\n2026-01-01,CTH1,5', 'A').rows.length, 1);
});

// ---------- laporan ----------

const butir = (id, nama, nilai, extra = {}) => ({ ...L.itemKosong(), id, nama, nilai, skala: nilai ? 'jutaan' : '', mataUang: nilai ? 'IDR' : '', ...extra });
const lap = (lama, baru, extra = {}) => L.banding({ lama: { items: lama }, baru: { items: baru }, pasangan: [], dasar: {}, ...extra });
const status = (h) => h.baris.map((b) => b.status);

test('laporan: tetap, berubah, baru, hilang, dan risiko yang tidak dicatat', () => {
  const h = lap([butir('a', 'Ritel', '100'), butir('b', 'Grosir', '50'), butir('c', 'Kurs', '', { kategori: 'risiko' })],
    [butir('x', 'ritel', '100'), butir('y', 'Grosir', '60'), butir('z', 'Ekspor', '5')]);
  assert.deepEqual(status(h), ['tetap', 'berubah', 'baru', 'hilang']);
  assert.equal(L.teksNilai(h.baris[1]), 'Rp50.000.000 ke Rp60.000.000, selisih Rp10.000.000 (20%)');
  assert.match(h.baris[3].catatan[0], /Tidak ada di catatanmu/);
});

test('laporan: ganti nama hanya usulan sampai dikonfirmasi', () => {
  const lama = [butir('a', 'Toko Sinar Karang', '90')];
  const baru = [butir('x', 'Grup Sinar Karang', '96')];
  const h = lap(lama, baru);
  assert.deepEqual(status(h), ['mungkin']);
  assert.equal(h.baris[0].selisih, undefined);
  const k = lap(lama, baru, { pasangan: [{ id: 'p', lama: ['a'], baru: ['x'] }] });
  assert.deepEqual(status(k), ['berubah']);
  assert.equal(D.toPlain(k.baris[0].selisih), '6000000');
});

test('laporan: segmen dipecah dan digabung dibandingkan jumlahnya', () => {
  const pecah = lap([butir('a', 'Bahan', '210')], [butir('x', 'Bahan ritel', '150'), butir('y', 'Bahan proyek', '105')], { pasangan: [{ id: 'p', lama: ['a'], baru: ['x', 'y'] }] });
  assert.equal(D.toPlain(pecah.baris[0].selisih), '45000000');
  const gabung = lap([butir('a', 'A', '10'), butir('b', 'B', '20')], [butir('x', 'AB', '30')], { pasangan: [{ id: 'p', lama: ['a', 'b'], baru: ['x'] }] });
  assert.deepEqual(status(gabung), ['tetap']);
});

test('laporan: disajikan kembali meminta pilihan angka pembanding', () => {
  const lama = [butir('a', 'Ritel', '420')];
  const baru = [butir('x', 'Ritel', '505', { lalu: '400' })];
  const h = lap(lama, baru);
  assert.equal(h.baris[0].status, 'dasar');
  assert.ok(h.baris[0].disajikan);
  assert.equal(h.baris[0].selisih, undefined);
  assert.equal(D.toPlain(lap(lama, baru, { dasar: { x: 'asli' } }).baris[0].selisih), '85000000');
  assert.equal(D.toPlain(lap(lama, baru, { dasar: { x: 'baru' } }).baris[0].selisih), '105000000');
});

test('laporan: mata uang beda atau satuan kosong tidak dihitung, porsi di atas 100% ditandai', () => {
  const h = lap([butir('a', 'A', '10'), butir('b', 'B', '10', { skala: '' })], [butir('x', 'A', '10', { mataUang: 'USD' }), butir('y', 'B', '10')]);
  assert.deepEqual(status(h), ['tak_bisa', 'tak_bisa']);
  assert.ok(h.baris.every((b) => b.selisih === undefined && b.catatan.length));
  assert.match(lap([butir('a', 'A', '', { porsi: '70' }), butir('b', 'B', '', { porsi: '40,5' })], []).lebih[0], /110,5%/);
});

// ---------- latihan ----------

test('latihan: 12 soal, jurnal seimbang, persamaan akuntansi terjaga', () => {
  assert.equal(SOAL.length, 12);
  assert.equal(new Set(SOAL.map((s) => s.id)).size, 12);
  for (const s of SOAL) {
    const saldo = {};
    for (const [a, v] of s.awal) saldo[a] = BigInt(v);
    const seimbang = () => {
      const jumlah = (...jenis) => Object.entries(saldo).filter(([a]) => jenis.includes(A.AKUN[a][1])).reduce((n, [, v]) => n + v, 0n);
      assert.equal(jumlah('aset') - jumlah('kontra'), jumlah('utang', 'ekuitas', 'pendapatan') - jumlah('beban'), s.id);
    };
    seimbang();
    for (const j of s.jurnal) {
      assert.equal(j.baris.reduce((n, [, d]) => n + d, 0), j.baris.reduce((n, [, , k]) => n + k, 0), `${s.id}: ${j.ket}`);
      for (const [a, d, k] of j.baris) {
        const naikDebit = ['aset', 'beban'].includes(A.AKUN[a][1]);
        saldo[a] = (saldo[a] || 0n) + BigInt(naikDebit ? d - k : k - d);
      }
      seimbang();
      const adaKas = j.baris.some(([a]) => a === 'kas');
      assert.equal(Boolean(j.aktivitas), adaKas, `${s.id}: ${j.ket}`);
      if (adaKas) {
        const lawan = j.baris.map(([a]) => a).find((a) => a !== 'kas');
        assert.equal(j.aktivitas, lawan === 'peralatan' ? 'investasi' : ['utangBank', 'modal'].includes(lawan) ? 'pendanaan' : 'operasi', `${s.id}: ${j.ket}`);
      }
    }
    const perAktivitas = ['operasi', 'investasi', 'pendanaan'].reduce((n, x) => n + A.kasAktivitas(s, x), 0n);
    assert.equal(saldo.kas - A.saldoAwal(s, 'kas'), perAktivitas, `${s.id}: kas akhir = awal + tiga aktivitas`);
    assert.equal(A.operasiTidakLangsung(s), A.kasAktivitas(s, 'operasi'), `${s.id}: tidak langsung = langsung`);
  }
});

test('latihan: setiap kunci dihitung ulang dari jurnal', () => {
  for (const s of SOAL) {
    for (const t of s.tanya) {
      const hitung = A.hitungKunci(s, t.ambil);
      if (t.pilihan) { assert.equal(hitung, t.kunci, `${s.id}.${t.id}`); assert.ok(t.pilihan.includes(t.kunci)); } else assert.equal(hitung, BigInt(t.kunci), `${s.id}.${t.id}`);
    }
  }
});

test('latihan: penjualan kredit Rp100.000 yang belum dibayar, piutang +100.000 dan kas 0', () => {
  const s = SOAL.find((x) => x.id === 'kredit');
  assert.equal(A.mutasi(s, 'piutang'), 100000n);
  assert.equal(A.hitungKunci(s, ['kas']), 0n);
  assert.deepEqual(A.nilaiSoal(s, { a: '100.000', b: '0', c: 'naik' }).benar, 3);
  assert.equal(A.nilaiSoal(s, { a: '+100.000', b: '', c: 'turun' }).benar, 0);
});

test('latihan: cakupan topik dan tanpa bunga atau dividen', () => {
  const teks = JSON.stringify(SOAL).toLowerCase();
  for (const kata of ['tunai', 'piutang', 'kredit', 'pemasok', 'sewa', 'uang muka', 'penyusutan', 'membeli peralatan', 'pinjaman bank', 'untung tapi kas', 'tidak langsung', 'kas akhir']) assert.ok(teks.includes(kata), kata);
  assert.doesNotMatch(teks.replace('bunga sengaja tidak dibahas', ''), /bunga (bank|pinjaman)|dividen|beban bunga/);
});

test('latihan: skor hanya menghitung soal yang sudah diperiksa', () => {
  assert.deepEqual(A.skor(SOAL, {}), { benar: 0, total: SOAL.reduce((n, s) => n + s.tanya.length, 0), selesai: 0, soal: 12 });
  assert.equal(A.skor(SOAL, { kredit: { periksa: true, isi: { a: '100000', b: '0', c: 'naik' } }, tunai: { periksa: false, isi: { a: '250000' } } }).benar, 3);
});
