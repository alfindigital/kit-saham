// Halaman Beda Laporan Tahunan.
import { h, fill, button, hint, actions, pageHead, section, field, textArea, bound, choice, badge, toast, download, confirmDialog, printSheet, printTable } from './ui.js';
import { store, commit, hooks, say, sampleButton } from './ctx.js';
import * as L from './laporan.js';
import { csvFile } from './csv.js';
import { sampleLaporan } from './sample.js';
import { MAX_BUTIR } from './backup.js';

const TOOL = 'laporan';
const terbuka = new Set();
const dipilih = new Set();
export function forget() { terbuka.clear(); dipilih.clear(); }
export const closeSample = forget;

const SKALA = [['', 'Belum dipilih'], ['penuh', 'Penuh'], ['ribuan', 'Ribuan'], ['jutaan', 'Jutaan'], ['miliaran', 'Miliaran'], ['triliunan', 'Triliunan']];
const MATA = [['', 'Belum dipilih'], ['IDR', 'Rupiah'], ['USD', 'Dolar AS']];

export function view() {
  const data = store.data(TOOL);
  const simpan = () => commit(TOOL);
  const ulang = () => { simpan(); hooks.render(); };
  const hasilBox = h('div', {});
  const manualBox = h('div', {});
  const semua = () => [...data.lama.items, ...data.baru.items];

  function segarHasil() {
    const { baris, lebih } = L.banding(data);
    const kartu = (r) => {
      const nama = [r.lama.map((i) => i.nama || '(tanpa nama)').join(' + '), r.baru.map((i) => i.nama || '(tanpa nama)').join(' + ')];
      const judul = !r.lama.length ? nama[1] : !r.baru.length ? nama[0] : nama[0] === nama[1] ? nama[0] : `${nama[0]} lalu ${nama[1]}`;
      let dasar = null;
      if (r.disajikan) {
        const key = r.pasangan || r.baru[0].id;
        const el = h('select', { id: `dasar-${key}`, onchange: (e) => { data.dasar[key] = e.target.value; simpan(); segarHasil(); document.getElementById(`dasar-${key}`)?.focus(); } },
          [['', 'Pilih dulu'], ['asli', 'Angka di laporan lama (seperti dulu terbit)'], ['baru', 'Angka tahun lalu di laporan baru (disajikan kembali)']].map(([v, t]) => h('option', { value: v }, t)));
        el.value = data.dasar[key] || '';
        dasar = field('Bandingkan dengan', el);
      }
      const kutip = [...r.lama, ...r.baru].filter((i) => i.kutipan);
      return h('li', { class: 'card' },
        h('div', { class: 'card__head' }, h('h3', {}, judul), badge(L.STATUS[r.status])),
        h('p', { class: 'hint' }, `${L.KATEGORI[r.kategori]}, ${L.rujukan(r)}`),
        L.teksNilai(r) ? h('p', {}, L.teksNilai(r)) : null,
        r.catatan.map((c) => h('p', {}, c)),
        kutip.map((i) => h('p', { class: 'quote' }, `"${i.kutipan}" (hlm. ${i.halaman || '?'})`)),
        dasar,
        r.status === 'mungkin' ? actions(button('Ya, ini hal yang sama', () => { data.pasangan.push({ id: `p${(data.nomor += 1)}`, lama: [r.lama[0].id], baru: [r.baru[0].id] }); ulang(); }, 'btn--small', { 'aria-label': `Jadikan pasangan: ${judul}` })) : null,
        r.pasangan ? actions(button('Lepas pasangan', () => { data.pasangan = data.pasangan.filter((p) => p.id !== r.pasangan); delete data.dasar[r.pasangan]; ulang(); }, 'btn--small', { 'aria-label': `Lepas pasangan ${judul}` })) : null);
    };
    fill(hasilBox,
      lebih.map((t) => h('p', { class: 'problems-box' }, t)),
      baris.length ? h('ul', { class: 'cards' }, baris.map(kartu)) : h('p', { class: 'empty' }, 'Belum ada yang dibandingkan. Isi catatan di atas.'));
  }

  function segarManual() {
    const terpasang = new Set(data.pasangan.flatMap((p) => [...p.lama, ...p.baru]));
    const pilihan = (items, sisi) => h('fieldset', {}, h('legend', {}, `Laporan ${sisi}`),
      items.filter((i) => !terpasang.has(i.id) && i.nama).map((i) => {
        const el = h('input', { type: 'checkbox', checked: dipilih.has(i.id), onchange: () => (el.checked ? dipilih.add(i.id) : dipilih.delete(i.id)) });
        return h('label', { class: 'check' }, el, `${L.KATEGORI[i.kategori]}: ${i.nama}`);
      }));
    fill(manualBox, h('div', { class: 'pair' }, pilihan(data.lama.items, 'lama'), pilihan(data.baru.items, 'baru')),
      actions(button('Jadikan satu pasangan', () => {
        const a = data.lama.items.filter((i) => dipilih.has(i.id) && !terpasang.has(i.id));
        const b = data.baru.items.filter((i) => dipilih.has(i.id) && !terpasang.has(i.id));
        if (!a.length || !b.length) return toast('Centang minimal satu dari lama dan satu dari baru.');
        if (a.length > 1 && b.length > 1) return toast('Satu ke banyak atau banyak ke satu saja. Jangan banyak ke banyak.');
        if (new Set([...a, ...b].map((i) => i.kategori)).size > 1) return toast('Kategorinya harus sama.');
        data.pasangan.push({ id: `p${(data.nomor += 1)}`, lama: a.map((i) => i.id), baru: b.map((i) => i.id) });
        dipilih.clear();
        return ulang();
      }, '', { id: 'gabung' })));
  }

  const segar = () => { simpan(); segarHasil(); segarManual(); };

  const kartu = (sisi) => (x) => {
    const n = (k) => `${x.id}-${k}`;
    const judul = h('span', {});
    const setJudul = () => { judul.textContent = `${L.KATEGORI[x.kategori]}: ${x.nama || '(belum diberi nama)'}${x.halaman ? `, hlm. ${x.halaman}` : ''}`; };
    setJudul();
    const ubah = () => { setJudul(); segar(); };
    return h('li', { class: 'card' },
      h('details', { open: terbuka.has(x.id), ontoggle: (e) => (e.target.open ? terbuka.add(x.id) : terbuka.delete(x.id)) },
        h('summary', { id: n('sum') }, judul),
        h('div', { class: 'pair' },
          choice(x, 'kategori', 'Kategori', Object.entries(L.KATEGORI), ubah, { id: n('kat') }),
          bound(x, 'nama', 'Nama', ubah, { id: n('nama'), maxlength: 160 }),
          bound(x, 'nilai', 'Nilai (boleh kosong)', ubah, { id: n('nilai'), inputmode: 'decimal', maxlength: 30 }),
          choice(x, 'skala', 'Satuan nilai di tabel', SKALA, ubah, { id: n('skala') }),
          choice(x, 'mataUang', 'Mata uang', MATA, ubah, { id: n('mu') }),
          bound(x, 'porsi', 'Porsi % (boleh kosong)', ubah, { id: n('porsi'), inputmode: 'decimal', maxlength: 10 }),
          bound(x, 'halaman', 'Halaman', ubah, { id: n('hal'), maxlength: 20 }),
          sisi === 'baru' ? bound(x, 'lalu', 'Angka tahun lalu menurut laporan baru', ubah, { id: n('lalu'), inputmode: 'decimal', maxlength: 30 }, 'Laporan baru biasanya mencetak ulang angka tahun lalu. Isi dengan satuan yang sama.') : null),
        field('Kutipan pendek', textArea(x.kutipan, (v) => { x.kutipan = v; ubah(); }, { rows: '2', maxlength: 400, id: n('kutip') })),
        actions(button('Hapus catatan ini', () => confirmDialog('Hapus catatan?', `${x.nama || 'Catatan ini'} akan dihapus.`, 'Hapus', () => {
          data[sisi].items = data[sisi].items.filter((y) => y !== x);
          data.pasangan = data.pasangan.map((p) => ({ ...p, [sisi]: p[sisi].filter((id) => id !== x.id) })).filter((p) => p.lama.length && p.baru.length);
          delete data.dasar[x.id];
          ulang();
        }), 'btn--small btn--danger'))));
  };

  const kolom = (sisi, judul) => section(judul,
    bound(data[sisi], 'label', 'Nama dokumen', simpan, { id: `label-${sisi}`, maxlength: 60, placeholder: 'contoh: Laporan tahunan 2025' }),
    h('ul', { class: 'cards' }, data[sisi].items.map(kartu(sisi))),
    actions(button(`Tambah catatan ${sisi}`, () => {
      if (data[sisi].items.length >= MAX_BUTIR) return toast('Terlalu banyak catatan.');
      const id = `${sisi[0]}${(data.nomor += 1)}`;
      const last = data[sisi].items.at(-1);
      data[sisi].items.push({ id, ...L.itemKosong(), kategori: last?.kategori || 'segmen', skala: last?.skala || '', mataUang: last?.mataUang || '' });
      terbuka.add(id);
      ulang();
      return document.getElementById(`${id}-nama`)?.focus();
    }, '', { id: `tambah-${sisi}` })));

  const lembar = () => L.lembarLaporan(data);
  const kiri = kolom('lama', 'Laporan lama');
  const kanan = kolom('baru', 'Laporan baru');
  segarHasil();
  segarManual();
  return [
    pageHead('Beda Laporan Tahunan', sampleButton(TOOL, sampleLaporan, () => terbuka.clear())),
    h('p', {}, 'Catat butir dari dua laporan tahunan satu perusahaan, lengkap dengan halamannya. Aplikasi ini tidak membaca PDF: kamu yang membaca, aplikasi yang membandingkan.'),
    hint('Segmen = bagian usaha yang angkanya dilaporkan terpisah. Porsi = persentase dari total.'),
    bound(data, 'perusahaan', 'Nama perusahaan', simpan, { id: 'perusahaan', maxlength: 120 }),
    h('div', { class: 'two' }, kiri, kanan),
    section('Hasil banding', hasilBox),
    section('Pasangkan sendiri (dipecah, digabung, atau ganti nama)', hint('Untuk segmen yang dipecah: centang 1 butir lama dan beberapa butir baru. Jumlahnya yang dibandingkan.'), manualBox),
    section('Simpan hasil', actions(
      button('Unduh CSV', () => { if (!semua().length) return toast('Belum ada catatan.'); download('kit-saham-beda-laporan.csv', csvFile(lembar()), 'text/csv'); return say('CSV diunduh.'); }),
      button('Cetak', () => printSheet(h('h1', {}, 'Beda laporan tahunan'), printTable(lembar()))))),
  ];
}
