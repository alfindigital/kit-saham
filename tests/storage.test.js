// Cadangan, pemulihan, dan penyimpanan yang penuh, diblokir, atau rusak.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBackup, readState, emptyState, makeBackup } from '../js/backup.js';
import { KEY, DAMAGED_PREFIX } from '../js/store.js';
import { sampleNaskah, sampleDividen, sampleLaporan, sampleLatihan } from '../js/sample.js';
import { freshStore, memoryLocal, blockedLocal } from './helpers.js';

function filled() {
  const env = freshStore();
  Object.assign(env.store.data('naskah'), sampleNaskah());
  Object.assign(env.store.data('harga'), { ambang: '25', kodeTunggal: 'CTH9', peta: [{ lama: 'CTH2', baru: 'CTH5' }] });
  Object.assign(env.store.data('dividen'), sampleDividen());
  env.store.data('dividen').alokasi.m5 = [{ hakId: 'h4', jumlah: '12.000' }];
  Object.assign(env.store.data('laporan'), sampleLaporan());
  env.store.data('laporan').dasar.n1 = 'baru';
  Object.assign(env.store.data('latihan'), sampleLatihan());
  for (const t of env.store.tools) assert.ok(env.store.save(t));
  return env;
}
const all = (store) => store.tools.map((t) => store.data(t));

test('contoh lolos pemeriksaan bentuk data', () => {
  const state = { naskah: sampleNaskah(), harga: emptyState().harga, dividen: sampleDividen(), laporan: sampleLaporan(), latihan: sampleLatihan() };
  assert.deepEqual(readState(state).problems, []);
});

test('cadangan, hapus semua, pulihkan, muat ulang: kelima alat kembali', () => {
  const { store, local } = filled();
  const before = structuredClone(all(store));
  const text = store.backup();
  store.wipe();
  assert.equal(local.keys().length, 0);
  store.restore(text);
  assert.deepEqual(all(freshStore(local).store), before);
});

test('pemulihan menolak berkas rusak dan data sekarang tetap utuh', () => {
  const { store, local } = filled();
  const good = store.backup();
  const current = local.getItem(KEY);
  const change = (fn) => { const o = JSON.parse(good); fn(o); return JSON.stringify(o); };
  const bad = [
    'bukan json', '{}', 'null', change((o) => { o.app = 'studio-konten'; }), change((o) => { o.version = 2; }),
    change((o) => { delete o.data.latihan; }), change((o) => { o.data.naskah.teks = 5; }),
    change((o) => { o.data.naskah.catatan[0].sumber.skala = 'lusinan'; }), change((o) => { o.data.naskah.catatan[0].id = '__proto__'; }),
    change((o) => { o.data.harga.peta = [{ lama: 'A' }]; }), change((o) => { o.data.dividen.hak[0].satuan = 'gram'; }),
    change((o) => { o.data.dividen.alokasi = []; }), change((o) => { o.data.laporan.lama.items[0].kategori = '<img>'; }),
    change((o) => { o.data.latihan.jawaban.kredit.periksa = 'ya'; }), 'x'.repeat(9 * 1024 * 1024),
  ];
  for (const text of bad) {
    assert.throws(() => store.restore(text), Error, text.slice(0, 80));
    assert.equal(local.getItem(KEY), current);
  }
});

test('field asing tidak ikut dipulihkan', () => {
  const o = JSON.parse(makeBackup(emptyState()));
  o.data.naskah.jahat = 'x';
  assert.equal('jahat' in parseBackup(JSON.stringify(o)).naskah, false);
});

test('penyimpanan penuh: ditandai belum tersimpan, dicoba lagi, cadangan tetap berisi', () => {
  const { store, local } = filled();
  local.full = true;
  store.data('naskah').draf = 'baru';
  assert.equal(store.save('naskah'), false);
  assert.ok(store.unsaved);
  assert.match(store.backup(), /"draf":"baru"/);
  assert.throws(() => store.restore(makeBackup(emptyState())), /penuh atau diblokir/);
  assert.equal(store.data('naskah').draf, 'baru');
  local.full = false;
  assert.ok(store.save('harga'));
  assert.equal(store.unsaved, false);
  assert.equal(freshStore(local).store.data('naskah').draf, 'baru');
});

test('penyimpanan diblokir: aplikasi tetap jalan dan memberi tahu', () => {
  const { store } = freshStore(blockedLocal());
  assert.match(store.warning, /memblokir/);
  assert.equal(store.save('naskah'), false);
  store.wipe();
});

test('data rusak disisihkan, tidak dibuang', () => {
  for (const raw of ['{bukan json', JSON.stringify({ naskah: 5 })]) {
    const local = memoryLocal();
    local.setItem(KEY, raw);
    const { store } = freshStore(local);
    assert.match(store.warning, /tidak terbaca/);
    const [copy] = store.damagedKeys();
    assert.ok(copy.startsWith(DAMAGED_PREFIX));
    assert.equal(store.raw(copy), raw);
    assert.equal(local.getItem(KEY), raw);
  }
});

test('data rusak dan penyimpanan penuh: tidak ditimpa', () => {
  const local = memoryLocal();
  local.setItem(KEY, '{rusak');
  local.full = true;
  const { store } = freshStore(local);
  assert.ok(store.locked);
  local.full = false;
  assert.equal(store.save('naskah'), false);
  assert.equal(local.getItem(KEY), '{rusak');
});

test('dua tab: menyimpan satu alat tidak menimpa alat lain', () => {
  const local = memoryLocal();
  const a = freshStore(local).store;
  const b = freshStore(local).store;
  a.data('naskah').draf = 'dari tab A';
  a.save('naskah');
  b.data('harga').ambang = '33';
  b.save('harga');
  const c = freshStore(local).store;
  assert.equal(c.data('naskah').draf, 'dari tab A');
  assert.equal(c.data('harga').ambang, '33');
});

test('contoh hanya di memori dan tidak menimpa pekerjaan asli', () => {
  const { store, local } = freshStore();
  store.data('naskah').draf = 'asli';
  store.save('naskah');
  const before = local.getItem(KEY);
  store.startSample('naskah', sampleNaskah());
  store.data('naskah').draf = 'ubah contoh';
  assert.ok(store.save('naskah'));
  assert.equal(local.getItem(KEY), before);
  assert.doesNotMatch(store.backup(), /ubah contoh/);
  store.endSample('naskah');
  assert.equal(store.data('naskah').draf, 'asli');
});
