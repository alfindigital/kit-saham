// Kerangka aplikasi: rute, spanduk status, mulai.
import { h, fill, button, link, pageHead, toast, clearSheet } from './ui.js';
import { store, hooks, theme } from './ctx.js';
import * as naskah from './view-naskah.js';
import * as harga from './view-harga.js';
import * as dividen from './view-dividen.js';
import * as laporan from './view-laporan.js';
import * as latihan from './view-latihan.js';
import { viewHome, viewData, downloadBackup } from './view-home.js';

const main = document.getElementById('main');
const banners = document.getElementById('banners');
const TOOLS = { naskah, harga, dividen, laporan, latihan };

let currentHash = null;
let tool = '';
let cleanups = [];
hooks.cleanup = (fn) => cleanups.push(fn);

function render() {
  for (const fn of cleanups.splice(0)) fn();
  clearSheet();
  const [name, sub] = location.hash.replace(/^#\/?/, '').split('/');
  tool = TOOLS[name] ? name : '';
  const views = { '': viewHome, data: viewData, ...Object.fromEntries(Object.entries(TOOLS).map(([k, v]) => [k, v.view])) };
  const view = Object.hasOwn(views, name) ? views[name] : null;
  for (const a of document.querySelectorAll('[data-tab]')) {
    if (a.dataset.tab === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const first = currentHash === null; // saat pertama dibuka, fokus tetap di atas
  const moved = currentHash !== location.hash;
  currentHash = location.hash;
  const y = window.scrollY;
  const focused = document.activeElement?.id;
  fill(main, view ? view(sub) : [pageHead('Halaman tidak ada'), link('Ke beranda', '#/', 'btn--primary')]);
  renderBanners();
  document.getElementById('terang').hidden = name !== '';
  window.scrollTo(0, moved ? 0 : y);
  if (moved && !first) main.focus({ preventScroll: true });
  else if (!moved && focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

function renderBanners() {
  const list = [];
  if (tool && store.isSample(tool)) {
    const current = tool;
    list.push(h('div', { class: 'banner' }, h('span', {}, 'Ini isi contoh, semuanya karangan. Pekerjaan aslimu tidak tersentuh.'),
      button('Tutup contoh', () => { store.endSample(current); TOOLS[current].closeSample?.(); render(); toast('Contoh ditutup.'); }, 'btn--small')));
  }
  if (store.unsaved) {
    list.push(h('div', { class: 'banner banner--bad', role: 'alert' },
      h('span', {}, 'Perubahan terakhir BELUM tersimpan. Penyimpanan browser penuh atau diblokir. Unduh cadangan sebelum menutup halaman.'),
      button('Unduh cadangan', downloadBackup, 'btn--small')));
  }
  if (store.warning) list.push(h('div', { class: 'banner banner--bad', role: 'alert' }, h('span', {}, store.warning), link('Buka menu Data', '#/data', 'btn--small')));
  fill(banners, list);
}

hooks.render = render;
hooks.banners = renderBanners;
// sesudah pulihkan atau hapus semua: isi di memori ikut dilepas
hooks.reset = () => { for (const t of Object.values(TOOLS)) t.forget?.(); render(); };

document.getElementById('skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
theme.apply();
store.load();
window.addEventListener('hashchange', () => { const d = document.getElementById('dlg'); if (d.open) d.close(); render(); });
window.addEventListener('afterprint', clearSheet);
window.addEventListener('storage', (e) => {
  if (!e.key || !e.key.startsWith('kitsaham:')) return;
  if (e.key === 'kitsaham:tema') { theme.apply(); return; }
  if (store.unsaved || document.getElementById('dlg').open) return;
  store.load();
  render();
});
window.addEventListener('beforeunload', (e) => { if (store.unsaved) e.preventDefault(); });
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* mode offline itu bonus */ });
}
