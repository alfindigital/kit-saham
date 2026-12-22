// Halaman Latihan Arus Kas.
import { h, button, link, hint, actions, pageHead, section, field, textInput, select, badge, toast, table, confirmDialog, printSheet } from './ui.js';
import { store, commit, hooks, sampleButton } from './ctx.js';
import * as A from './latihan.js';
import { SOAL, PETUNJUK_ANGKA } from './soal.js';
import { formatUang, dec } from './desimal.js';
import { sampleLatihan } from './sample.js';

const TOOL = 'latihan';
const rp = (v) => formatUang(dec(v), 'IDR');
const BATAS = 'Soal bunga dan dividen sengaja tidak ada: standar akuntansi Indonesia untuk penggolongannya berubah untuk periode mulai 1 Januari 2027 (PSAK 118 beserta perubahan PSAK 207).';

const saldoAwal = (s) => s.awal.map(([a, v]) => `${A.AKUN[a][0]} ${rp(v)}`).join(', ');
const jurnal = (s) => table('Jurnal (catatan debit dan kredit; jumlah keduanya selalu sama)', ['Kejadian', 'Akun', 'Debit', 'Kredit'],
  s.jurnal.flatMap((j) => j.baris.map(([a, d, k], i) => [i ? '' : j.ket, A.AKUN[a][0], d ? rp(d) : '', k ? rp(k) : ''])));

function cetak() {
  printSheet(
    h('h1', {}, 'Latihan arus kas'),
    h('p', {}, `Semua usaha karangan. ${PETUNJUK_ANGKA}`),
    SOAL.map((s, i) => h('div', { class: 'soal-cetak' }, h('h2', {}, `${i + 1}. ${s.judul}`), h('p', {}, s.cerita), h('p', {}, `Saldo awal: ${saldoAwal(s)}.`),
      h('ol', { type: 'a' }, s.tanya.map((t) => h('li', {}, t.tanya, t.pilihan ? ` (${t.pilihan.join(' / ')})` : '', h('div', { class: 'garis' })))))),
    h('div', { class: 'halaman-baru' }, h('h1', {}, 'Kunci jawaban'),
      SOAL.map((s, i) => h('div', { class: 'soal-cetak' }, h('h2', {}, `${i + 1}. ${s.judul}`),
        h('ol', { type: 'a' }, s.tanya.map((t) => h('li', {}, A.teksKunci(t)))), h('p', {}, s.penjelasan)))));
}

export function view(sub) {
  const data = store.data(TOOL);
  const simpan = () => commit(TOOL);
  const index = SOAL.findIndex((s) => s.id === sub);
  const nilai = A.skor(SOAL, data.jawaban);
  const papan = h('p', { class: 'tally', role: 'status' }, `Skor: ${nilai.benar} benar dari ${nilai.total} pertanyaan. ${nilai.selesai} dari ${nilai.soal} soal sudah diperiksa.`);
  const kepala = pageHead('Latihan Arus Kas', sampleButton(TOOL, sampleLatihan, () => { location.hash = '#/latihan/kredit'; }));

  if (index < 0) {
    return [
      kepala,
      h('p', {}, 'Arus kas = uang yang benar-benar masuk dan keluar. Jawab dengan mengetik angka atau memilih. Semua usaha karangan.'),
      hint(BATAS),
      papan,
      h('ol', { class: 'exercises' }, SOAL.map((s) => {
        const j = data.jawaban[s.id];
        const n = j?.periksa ? A.nilaiSoal(s, j.isi) : null;
        return h('li', {}, h('a', { href: `#/latihan/${s.id}` }, h('strong', {}, s.judul), h('span', { class: 'tag' }, s.tingkat)),
          n ? badge([`${n.benar}/${n.total}`, n.benar === n.total ? 'ok' : 'bad']) : h('span', { class: 'hint' }, 'belum'));
      })),
      section('Cetak dan ulang',
        actions(button('Cetak soal (kunci di halaman terpisah)', cetak, '', { id: 'cetak-soal' }),
          button('Hapus semua jawaban', () => confirmDialog('Hapus semua jawaban?', 'Skor kembali nol.', 'Hapus', () => { data.jawaban = {}; simpan(); hooks.render(); toast('Jawaban dihapus.'); }), 'btn--danger', { id: 'reset' }))),
    ];
  }

  const s = SOAL[index];
  const rekam = data.jawaban[s.id] || { isi: {}, periksa: false };
  const tulis = () => { data.jawaban[s.id] = rekam; simpan(); };
  const hasil = rekam.periksa ? A.nilaiSoal(s, rekam.isi) : null;
  const pertanyaan = s.tanya.map((t, i) => {
    const id = `q-${s.id}-${t.id}`;
    const ubah = (v) => { rekam.isi[t.id] = v; if (rekam.periksa) { rekam.periksa = false; tulis(); hooks.render(); } else tulis(); };
    const el = t.pilihan ? select(rekam.isi[t.id] || '', [['', 'Pilih'], ...t.pilihan.map((p) => [p, p])], ubah) : textInput(rekam.isi[t.id] || '', ubah, { inputmode: 'text', maxlength: 40 });
    el.id = id;
    const butir = hasil?.butir[i];
    return h('div', { class: 'question' }, field(`${String.fromCharCode(97 + i)}. ${t.tanya}`, el),
      butir ? h('p', { class: butir.benar ? 'ok' : 'field-msg' }, butir.benar ? 'Benar.' : `Belum tepat. Kunci: ${A.teksKunci(t)}.`) : null);
  });
  return [
    kepala,
    h('p', {}, link('Semua soal', '#/latihan', 'btn--small')),
    section(`${index + 1} dari ${SOAL.length}: ${s.judul}`,
      h('p', { class: 'story' }, s.cerita),
      h('p', { class: 'hint' }, `Saldo awal: ${saldoAwal(s)}.`),
      hint(PETUNJUK_ANGKA),
      h('form', { onsubmit: (e) => e.preventDefault() }, pertanyaan),
      actions(
        button('Periksa jawaban', () => {
          if (s.tanya.some((t) => !String(rekam.isi[t.id] || '').trim())) return toast('Jawab semua pertanyaan dulu.');
          rekam.periksa = true;
          tulis();
          hooks.render();
          return document.getElementById('hasil-soal')?.focus();
        }, 'btn--primary', { id: 'periksa-soal' }),
        button('Ulangi soal ini', () => { delete data.jawaban[s.id]; simpan(); hooks.render(); }, '', { id: 'ulang-soal' }))),
    hasil ? h('section', { class: 'block', id: 'hasil-soal', tabindex: '-1', 'aria-label': 'Penjelasan' },
      h('h2', {}, `${hasil.benar} dari ${hasil.total} benar`), h('p', {}, s.penjelasan), jurnal(s)) : null,
    papan,
    actions(
      index > 0 ? link('Soal sebelumnya', `#/latihan/${SOAL[index - 1].id}`) : null,
      index < SOAL.length - 1 ? link('Soal berikutnya', `#/latihan/${SOAL[index + 1].id}`, 'btn--primary') : null),
  ];
}
