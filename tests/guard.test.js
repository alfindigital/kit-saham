// Aturan keras proyek, diperiksa otomatis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const list = (dir) => readdirSync(new URL(dir + '/', root)).map((f) => `${dir}/${f}`);
const js = list('js');
const all = [...js, ...list('css'), ...list('tests'), ...list('tools'), 'index.html', 'sw.js', 'manifest.webmanifest', '_headers', 'README.md', 'package.json', 'LICENSE'];
const LOGIC = ['desimal', 'tanggal', 'csv', 'naskah', 'harga', 'dividen', 'laporan', 'latihan', 'soal', 'sample', 'backup', 'store'];

test('tidak ada innerHTML, eval, penulisan HTML mentah, atau atribut style', () => {
  for (const f of js) assert.doesNotMatch(read(f), /innerHTML|outerHTML|insertAdjacentHTML|DOMParser|document\.write|\beval\(|new Function|[{,]\s*style:|setAttribute\(['"]style/, f);
});

test('tidak ada em dash di berkas mana pun', () => {
  for (const f of all) assert.ok(!read(f).includes('\u2014'), f);
});

test('tidak ada permintaan keluar, alamat luar, huruf luar, atau pelacak', () => {
  for (const f of [...js, ...list('css'), 'index.html', 'manifest.webmanifest']) {
    assert.deepEqual(read(f).match(/https?:\/\/[^\s'"`)]+/g) || [], [], f);
    assert.doesNotMatch(read(f), /XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bfetch\(|@import|url\(/, f);
  }
});

test('CSP ketat di halaman dan header', () => {
  const want = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
  assert.ok(read('index.html').includes(`content="${want}"`));
  assert.ok(read('_headers').includes(`Content-Security-Policy: ${want}; frame-ancestors 'none'`));
  assert.doesNotMatch(read('index.html'), /<script(?![^>]*src=)|\son\w+=|\sstyle=/);
});

test('service worker menyimpan semua berkas aplikasi', () => {
  const sw = read('sw.js');
  for (const f of [...js, 'css/style.css', 'index.html', 'manifest.webmanifest', ...list('icons')]) assert.ok(sw.includes(`'${f}'`), f);
});

test('logika murni tidak menyentuh halaman atau penyimpanan', () => {
  for (const f of LOGIC) assert.doesNotMatch(read(`js/${f}.js`), /\bdocument\.|\bwindow\.|\blocalStorage\.\w|from '\.\/(ui|ctx|view-)/, f);
});

test('tanggal tidak pernah dihitung dengan jam lokal, uang tidak pernah lewat parseFloat', () => {
  for (const f of LOGIC) assert.doesNotMatch(read(`js/${f}.js`), /\.getFullYear\(|\.getMonth\(|\.getDate\(|\.getDay\(|Date\.parse|new Date\(['"`0-9]/, f);
  for (const f of js) assert.doesNotMatch(read(f), /parseFloat|\.toFixed\(/, f);
});

test('berkas harga tidak pernah ditulis ke penyimpanan', () => {
  for (const f of js) {
    assert.doesNotMatch(read(f), /indexedDB|caches\.|sessionStorage/, f);
    if (f !== 'js/ctx.js') assert.doesNotMatch(read(f), /localStorage\.setItem/, f);
  }
});

test('pesan singkat tidak menutupi tombol di bawahnya', () => {
  assert.match(read('css/style.css'), /\.toast\s*\{[^}]*pointer-events: none/);
});
