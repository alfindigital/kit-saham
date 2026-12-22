// Kasus penerimaan dari brief.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as N from '../js/naskah.js';
import { cocokkan } from '../js/dividen.js';
import { banding } from '../js/laporan.js';
import { SOAL } from '../js/soal.js';
import { mutasi, hitungKunci } from '../js/latihan.js';
import { sampleNaskah, sampleDividen, sampleLaporan, NASKAH_CONTOH } from '../js/sample.js';

const periksa = (teks, sumber, pilih = N.pilihKosong()) => N.periksa(N.ambilAngka(teks).find((f) => !f.skip), pilih, { ...N.sumberKosong(), ...sumber }).status;

test('Rp2 juta melawan Rp2 miliar = satuan beda', () => {
  assert.equal(periksa('Laba Rp2 juta', { angka: '2', skala: 'miliaran' }), 'satuan');
  assert.equal(periksa('Laba Rp2 miliar', { angka: '2.000.000' }), 'satuan');
});

test('hak Rp150.000 dengan transfer Rp60.000 dan Rp80.000 = kurang Rp10.000', () => {
  const d = cocokkan(sampleDividen(), '2026-04-01').hak[0];
  assert.equal(d.label, 'Kurang Rp10.000');
});

test('penjualan kredit Rp100.000 belum tertagih: piutang +100.000, kas 0', () => {
  const s = SOAL.find((x) => x.id === 'kredit');
  assert.equal(mutasi(s, 'piutang'), 100000n);
  assert.equal(hitungKunci(s, ['kas']), 0n);
});

test('contoh naskah memperlihatkan beberapa hasil yang berbeda', () => {
  const data = sampleNaskah();
  const status = new Set(N.ambilAngka(NASKAH_CONTOH).filter((f) => !f.skip).map((f) => {
    const c = data.catatan.find((x) => x.start === f.start);
    return N.periksa(f, c?.pilih || N.pilihKosong(), c?.sumber || N.sumberKosong()).status;
  }));
  for (const s of ['bulat', 'satuan', 'angka', 'cocok', 'kosong', 'pilih']) assert.ok(status.has(s), `${s} di ${[...status]}`);
});

test('contoh laporan memperlihatkan disajikan kembali, mungkin ganti nama, baru, dan hilang', () => {
  const status = banding(sampleLaporan()).baris.map((b) => b.status);
  for (const s of ['dasar', 'mungkin', 'baru', 'hilang', 'tetap']) assert.ok(status.includes(s), `${s} di ${status}`);
});

test('contoh dan README tidak memakai kode saham nyata: semua kode contoh berawalan CTH', () => {
  const teks = readFileSync(new URL('../js/sample.js', import.meta.url), 'utf8');
  for (const [, kode] of teks.matchAll(/'([A-Z]{3}[A-Z0-9])'/g)) assert.match(kode, /^CTH/);
});
