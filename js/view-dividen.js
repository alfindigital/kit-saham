// Halaman Cocok Dividen.
import { h, fill, button, hint, actions, pageHead, section, field, textInput, textArea, fileInput, bound, choice, badge, toast, download, table, confirmDialog, printSheet, printTable } from './ui.js';
import { store, commit, hooks, say, sampleButton, hariIni } from './ctx.js';
import * as V from './dividen.js';
import * as D from './desimal.js';
import { csvFile, decodeText } from './csv.js';
import { tampil, isIso } from './tanggal.js';
import { sampleDividen } from './sample.js';

const TOOL = 'dividen';
const terbuka = new Set();
let impor = { rekening: '', tempel: '' };
export function forget() { impor = { rekening: '', tempel: '' }; terbuka.clear(); }

const rp = (v) => D.formatUang(v, 'IDR');

export function view() {
  const data = store.data(TOOL);
  const per = isIso(data.perTanggal) ? data.perTanggal : hariIni();
  const simpan = () => commit(TOOL);
  const ulang = () => { simpan(); hooks.render(); };
  const statusBox = new Map();
  const pasangBox = new Map();
  const ringkas = h('div', {});
  const namaHak = (d) => `${d.h.kode.toUpperCase() || '?'} ${d.h.rekening} (${d.bersih ? rp(d.bersih) : 'belum lengkap'}${d.h.tanggal ? `, ${tampil(d.h.tanggal)}` : ''})`;

  function segar() {
    const hasil = V.cocokkan(data, per);
    const byId = new Map(hasil.hak.map((d) => [d.h.id, d]));
    for (const d of hasil.hak) {
      const box = statusBox.get(d.h.id);
      if (!box) continue;
      if (!d.ok) { fill(box, badge(V.STATUS.rusak), h('p', {}, d.pesan)); continue; }
      fill(box, badge(V.STATUS[d.status], d.label),
        h('p', {}, `${D.formatId(d.lembar)} lembar x ${d.h.dps} = ${rp(d.kotor)}. Potongan ${rp(d.pajak)}. Hak bersih ${rp(d.bersih)}. Diterima ${rp(d.diterima)}.`),
        d.transfer.length ? h('p', { class: 'hint' }, 'Dari: ' + d.transfer.map((t) => `${tampil(t.tanggal) || '?'} ${rp(t.jumlah)}`).join(', ')) : null);
    }
    for (const u of hasil.masuk) {
      const box = pasangBox.get(u.m.id);
      if (box) fill(box, pasangan(u, byId, hasil));
    }
    const baris = (x, nama) => [nama, rp(x.hak), rp(x.masuk), rp(x.dialokasikan), rp(x.tanpa)];
    const head = ['', 'Hak bersih', 'Total masuk', 'Dipasangkan', 'Tanpa pasangan'];
    fill(ringkas,
      table('Per rekening', ['Rekening', ...head.slice(1)], [...hasil.perRekening.map((x) => baris(x, x.nama || '(tanpa nama)')), baris(hasil.total, 'Semua')]),
      table('Per kode', ['Kode', ...head.slice(1)], [...hasil.perKode.map((x) => baris(x, x.nama)), baris(hasil.total, 'Semua')]),
      hint('Total masuk selalu sama dengan dipasangkan ditambah tanpa pasangan.'));
  }

  const alokasiAsli = (u) => u.bagian.map((b) => ({ hakId: b.hakId, jumlah: D.formatId(b.jumlah) }));
  function pasangan(u, byId, hasil) {
    const id = u.m.id;
    if (!u.nilai) return h('p', { class: 'field-msg' }, 'Jumlah belum diisi atau tidak terbaca.');
    const sekarang = u.bagian.map((b) => h('li', {}, `${rp(b.jumlah)} untuk ${namaHak(byId.get(b.hakId))}`));
    const serekening = hasil.hak.filter((d) => d.ok && V.kunciRek(d.h.rekening) === V.kunciRek(u.m.rekening));
    const satukan = (d) => { data.alokasi[id] = [...alokasiAsli(u), { hakId: d.h.id, jumlah: D.formatId(u.sisa) }]; ulang(); };
    const manual = data.alokasi[id];
    const bagi = serekening.map((d) => {
      const lama = u.bagian.find((b) => b.hakId === d.h.id);
      const el = h('input', {
        type: 'text', inputmode: 'decimal', id: `bagi-${id}-${d.h.id}`, value: lama ? D.formatId(lama.jumlah) : '', maxlength: 30,
        onchange: (e) => {
          const lain = alokasiAsli(u).filter((a) => a.hakId !== d.h.id);
          const v = D.parseKetik(e.target.value);
          if (e.target.value.trim() && (!v || D.sign(v) < 0)) return toast('Jumlah tidak terbaca.');
          const terpakai = D.sum(lain.map((a) => D.parseKetik(a.jumlah)));
          if (v && D.cmp(D.add(terpakai, v), u.nilai) > 0) return toast(`Melebihi uang masuk. Sisa yang bisa dibagi ${rp(D.sub(u.nilai, terpakai))}.`);
          data.alokasi[id] = v && D.sign(v) > 0 ? [...lain, { hakId: d.h.id, jumlah: D.formatId(v) }] : lain;
          simpan();
          return segar();
        },
      });
      return field(`Bagian untuk ${namaHak(d)}`, el);
    });
    const perlu = D.sign(u.sisa) > 0;
    return [
      sekarang.length ? h('ul', {}, sekarang) : null,
      perlu ? h('p', { class: u.kandidat.length ? 'note' : 'hint' }, u.ragu
        ? `Perlu konfirmasi: ${u.kandidat.length} hak sama-sama cocok. Pilih salah satu atau bagi.`
        : u.awal ? 'Kodenya cocok, tapi uangnya masuk sebelum tanggal bayar. Mungkin dividen lain dari kode yang sama. Pasangkan hanya kalau kamu yakin.'
        : u.kandidat.length ? `${rp(u.sisa)} belum punya pasangan karena kodenya tidak jelas. Kalau ini dividen, pilih pasangannya.` : `Tanpa pasangan: ${rp(u.sisa)}.`) : null,
      perlu ? actions(u.kandidat.map((hid) => button(`Pasangkan ke ${namaHak(byId.get(hid))}`, () => satukan(byId.get(hid)), 'btn--small'))) : null,
      serekening.length ? h('details', { open: terbuka.has(id), ontoggle: (e) => (e.target.open ? terbuka.add(id) : terbuka.delete(id)) },
        h('summary', {}, 'Atur pasangan sendiri'), bagi,
        actions(
          button('Lepas semua pasangan', () => { data.alokasi[id] = []; ulang(); }, 'btn--small'),
          manual ? button('Kembali ke otomatis', () => { delete data.alokasi[id]; ulang(); }, 'btn--small') : null)) : null,
    ];
  }

  const kartuHak = (x, i) => {
    const box = h('div', { class: 'verdict', role: 'status' });
    statusBox.set(x.id, box);
    const n = (k) => `${x.id}-${k}`;
    const ubah = () => { simpan(); segar(); };
    return h('li', { class: 'card' },
      h('div', { class: 'card__head' }, h('h3', {}, `Hak ${i + 1}`), button('Hapus', () => confirmDialog('Hapus hak ini?', `${x.kode || 'Isian ini'} akan dihapus. Uang masuknya tetap ada.`, 'Hapus', () => { data.hak = data.hak.filter((y) => y !== x); ulang(); }), 'btn--small', { 'aria-label': `Hapus hak ${i + 1}` })),
      h('div', { class: 'pair' },
        bound(x, 'kode', 'Kode', ubah, { id: n('kode'), maxlength: 20 }),
        bound(x, 'tanggal', 'Tanggal bayar', ubah, { id: n('tgl'), type: 'date' }),
        bound(x, 'rekening', 'Rekening (nama panggilan)', ubah, { id: n('rek'), maxlength: 60 }),
        bound(x, 'jumlah', 'Jumlah yang dimiliki', ubah, { id: n('jml'), inputmode: 'numeric', maxlength: 20 }),
        choice(x, 'satuan', 'Dalam', [['lembar', 'lembar'], ['lot', 'lot (1 lot = 100 lembar)']], ubah, { id: n('sat') }),
        bound(x, 'dps', 'Dividen per lembar (Rp)', ubah, { id: n('dps'), inputmode: 'decimal', maxlength: 30 }),
        choice(x, 'pajakMode', 'Potongan pajak diisi dalam', [['persen', 'persen'], ['rupiah', 'Rupiah']], ubah, { id: n('pm') }),
        bound(x, 'pajak', 'Potongan pajak (kosong = 0)', ubah, { id: n('pjk'), inputmode: 'decimal', maxlength: 30 }, 'Isi sesuai bukti dari sekuritas.')),
      box);
  };

  const kartuMasuk = (m, i) => {
    const box = h('div', {});
    pasangBox.set(m.id, box);
    const n = (k) => `${m.id}-${k}`;
    const ubah = () => { delete data.alokasi[m.id]; simpan(); segar(); };
    return h('li', { class: 'card' },
      h('div', { class: 'card__head' }, h('h3', {}, `Masuk ${i + 1}`), button('Hapus', () => { data.masuk = data.masuk.filter((y) => y !== m); delete data.alokasi[m.id]; ulang(); }, 'btn--small', { 'aria-label': `Hapus uang masuk ${i + 1}` })),
      h('div', { class: 'pair' },
        bound(m, 'tanggal', 'Tanggal masuk', () => { simpan(); segar(); }, { id: n('tgl'), type: 'date' }),
        bound(m, 'rekening', 'Rekening', ubah, { id: n('rek'), maxlength: 60 }),
        bound(m, 'ket', 'Kode atau keterangan', ubah, { id: n('ket'), maxlength: 200 }),
        bound(m, 'jumlah', 'Jumlah (Rp)', ubah, { id: n('jml'), inputmode: 'decimal', maxlength: 30 })),
      box);
  };

  function baca(text) {
    const r = V.bacaUangMasuk(text, impor.rekening);
    if (r.galat) return toast(r.galat);
    const { tambah, sama } = V.gabungMasuk(data.masuk, r.rows);
    if (data.masuk.length + r.rows.length > V.MAX_BARIS) return toast(`Lebih dari ${V.MAX_BARIS} baris uang masuk.`);
    const masukkan = (list) => { data.masuk.push(...list.map((m) => ({ id: `m${(data.nomor += 1)}`, ...m }))); ulang(); toast(`${list.length} baris dimasukkan.`); };
    const semua = h('input', { type: 'checkbox' });
    return confirmDialog('Masukkan uang masuk?', h('div', {},
      h('p', {}, `${r.rows.length} baris terbaca${r.lewat.length ? `, ${r.lewat.length} dilewati karena tanggal atau jumlah tidak terbaca (baris ${r.lewat.slice(0, 10).join(', ')})` : ''}.`),
      r.rows.length ? h('p', {}, `Contoh: ${tampil(r.rows[0].tanggal)}, ${r.rows[0].rekening}, ${r.rows[0].ket}, Rp${r.rows[0].jumlah}.`) : null,
      r.urutanRagu ? h('p', { class: 'note' }, 'Tanggalnya dibaca hari/bulan/tahun. Kalau berkasmu bulan dulu, batalkan dan ubah berkasnya.') : null,
      sama ? h('label', { class: 'check' }, semua, `${sama} baris sama persis dengan yang sudah ada dan dilewati. Centang kalau mau tetap dimasukkan.`) : null),
    'Masukkan', () => masukkan(semua.checked ? r.rows : tambah));
  }

  const hak = data.hak.map(kartuHak);
  const masuk = data.masuk.map(kartuMasuk);
  segar();
  const lembar = () => V.lembarDividen(V.cocokkan(data, per), per);
  return [
    pageHead('Cocok Dividen', sampleButton(TOOL, sampleDividen)),
    h('p', {}, 'Catat dividen yang jadi hakmu, lalu catat uang yang benar-benar masuk. Aplikasi mencocokkan per rekening dan kode. Jangan ketik nomor rekening asli, cukup nama panggilan.'),
    field('Status dihitung per tanggal', textInput(per, (v) => { if (isIso(v)) { data.perTanggal = v; simpan(); segar(); } }, { type: 'date', id: 'per' })),
    hint('Hak bersih dibulatkan ke Rupiah penuh (setengah ke atas). Selisih sampai Rp1 dianggap pembulatan.'),
    section(`Hak dividen (${data.hak.length})`, h('ul', { class: 'cards' }, hak),
      actions(button('Tambah hak', () => {
        if (data.hak.length >= V.MAX_BARIS) return toast('Terlalu banyak.');
        data.hak.push({ id: `h${(data.nomor += 1)}`, ...V.hakKosong(), rekening: data.hak.at(-1)?.rekening || '' });
        ulang();
        return document.getElementById(`${data.hak.at(-1).id}-kode`)?.focus();
      }, 'btn--primary', { id: 'tambah-hak' }))),
    section(`Uang masuk (${data.masuk.length})`, h('ul', { class: 'cards' }, masuk),
      actions(button('Tambah uang masuk', () => {
        if (data.masuk.length >= V.MAX_BARIS) return toast('Terlalu banyak.');
        data.masuk.push({ id: `m${(data.nomor += 1)}`, ...V.masukKosong(), rekening: data.masuk.at(-1)?.rekening || data.hak.at(-1)?.rekening || '' });
        ulang();
        return document.getElementById(`${data.masuk.at(-1).id}-tgl`)?.focus();
      }, '', { id: 'tambah-masuk' })),
      h('details', {}, h('summary', {}, 'Impor uang masuk dari CSV'),
        hint('Baris pertama judul kolom: tanggal, rekening, kode (atau keterangan), jumlah.'),
        field('Rekening untuk berkas ini (kalau tidak ada kolomnya)', textInput(impor.rekening, (v) => { impor.rekening = v; }, { id: 'imp-rek', maxlength: 60 })),
        fileInput('Berkas CSV', '.csv,.tsv,.txt,text/csv,text/plain', async ([file]) => {
          if (file.size > 2 * 1024 * 1024) return toast('Berkas lebih dari 2 MB.');
          return baca(decodeText(await file.arrayBuffer()));
        }, { id: 'imp-berkas' }),
        field('Atau tempel isinya', textArea(impor.tempel, (v) => { impor.tempel = v; }, { rows: '4', id: 'imp-tempel' })),
        actions(button('Baca tempelan', () => baca(impor.tempel), '', { id: 'imp-baca' })))),
    section('Ringkasan', ringkas),
    section('Simpan hasil', actions(
      button('Unduh CSV', () => { download('kit-saham-cocok-dividen.csv', csvFile(lembar()), 'text/csv'); say('CSV diunduh.'); }),
      button('Cetak', () => printSheet(h('h1', {}, 'Cocok dividen'), printTable(lembar()))))),
  ];
}
