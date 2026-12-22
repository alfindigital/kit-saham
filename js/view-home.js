// Beranda dan menu Data.
import { h, button, hint, actions, pageHead, section, field, select, fileInput, toast, download, confirmDialog } from './ui.js';
import { store, hooks, theme } from './ctx.js';
import { MAX_BACKUP_CHARS } from './backup.js';

const TOOLS = [
  ['naskah', 'Cek Angka Naskah', 'Cocokkan tiap angka di naskah atau takarir dengan angka di sumbernya.', 'Rp ?'],
  ['harga', 'Cek Data Harga', 'Cari baris kembar, bolong, dan janggal di berkas harga harian.', 'CSV'],
  ['dividen', 'Cocok Dividen', 'Hak dividen dibandingkan dengan uang yang benar-benar masuk.', '+Rp'],
  ['laporan', 'Beda Laporan Tahunan', 'Apa yang berubah antara laporan lama dan baru, lengkap dengan halamannya.', 'hlm.'],
  ['latihan', 'Latihan Arus Kas', 'Dua belas soal: kapan uang benar-benar bergerak.', '1-12'],
];

export function viewHome() {
  return [
    h('h1', { class: 'welcome' }, 'Periksa dulu angkanya, baru dibagikan'),
    h('p', {}, 'Alat untuk mengecek dan mencocokkan. Tidak memberi saran beli atau jual, tidak menilai saham, tidak meramal.'),
    h('ul', { class: 'ledger' }, TOOLS.map(([href, name, line, tag]) => h('li', {}, h('a', { href: '#/' + href },
      h('span', { class: 'col', 'aria-hidden': 'true' }, tag), h('strong', {}, name), h('span', {}, line))))),
    hint('Tanpa akun dan tanpa unggah. Isianmu tersimpan di browser ini saja. Semua tombol "Coba contoh" memakai usaha, kode, dan angka karangan.'),
  ];
}

export function downloadBackup() {
  download(`kit-saham-cadangan-${new Date().toISOString().slice(0, 10)}.json`, store.backup(), 'application/json');
  toast('Cadangan diunduh.');
}

function restore([file]) {
  if (file.size > MAX_BACKUP_CHARS) return toast('Berkas terlalu besar untuk cadangan Kit Saham.');
  return confirmDialog('Pulihkan cadangan?', 'Semua isian di browser ini diganti dengan isi berkas. Kalau pemulihan gagal, yang sekarang tetap utuh.', 'Pulihkan', async () => {
    try {
      store.restore(await file.text());
      hooks.reset();
      toast('Cadangan dipulihkan.');
    } catch (err) {
      toast(err.message);
    }
  });
}

export function viewData() {
  const damaged = store.damagedKeys();
  return [
    pageHead('Data'),
    section('Cadangan',
      h('p', {}, 'Satu berkas JSON berisi naskah, sumber angka, catatan dividen, catatan laporan, jawaban latihan, dan pengaturan. Berkas harga tidak ikut. Isi contoh juga tidak.'),
      actions(button('Unduh cadangan', downloadBackup, 'btn--primary')),
      fileInput('Pulihkan dari berkas cadangan', '.json,application/json', restore)),
    damaged.length ? section('Data yang tidak terbaca', actions(damaged.map((k) => button(`Unduh salinan ${k.split(':').slice(2).join(' ')}`, () => download('kit-saham-data-asli.txt', store.raw(k) || '', 'text/plain'))))) : null,
    section('Tampilan', field('Tema', select(theme.get(), [['', 'Ikut perangkat'], ['terang', 'Terang'], ['gelap', 'Gelap']], (v) => theme.set(v)))),
    section('Hapus semua',
      hint('Menghapus semua isian dan pengaturan Kit Saham di browser ini. Berkas yang sudah kamu unduh tidak tersentuh.'),
      actions(button('Hapus semua data', () => confirmDialog('Hapus semua data?', 'Tidak bisa dibatalkan. Unduh cadangan dulu kalau masih perlu.', 'Hapus semua', () => {
        store.wipe();
        hooks.reset();
        toast('Semua data dihapus.');
      }), 'btn--danger'))),
  ];
}
