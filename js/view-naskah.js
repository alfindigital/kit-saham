// Halaman Cek Angka Naskah.
import { h, fill, button, hint, actions, pageHead, section, field, select, textArea, bound, choice, badge, toast, download, printSheet, printTable } from './ui.js';
import { store, commit, hooks, say, sampleButton } from './ctx.js';
import * as N from './naskah.js';
import { csvFile } from './csv.js';
import { sampleNaskah } from './sample.js';
import { MAX_CATATAN } from './backup.js';
import { formatId } from './desimal.js';

const TOOL = 'naskah';
const SKALA_PILIHAN = [['penuh', 'Penuh (Rupiah utuh)'], ['ribuan', 'Dalam ribuan'], ['jutaan', 'Dalam jutaan'], ['miliaran', 'Dalam miliaran'], ['triliunan', 'Dalam triliunan']];
const GAYA_SUMBER = [['id', 'Indonesia: 1.250,5'], ['en', 'Inggris: 1,250.5']];
const MATA = [['', 'Tidak diisi'], ['IDR', 'Rupiah'], ['USD', 'Dolar AS']];

export function view() {
  const data = store.data(TOOL);
  const simpan = () => commit(TOOL);
  const ulang = () => { simpan(); hooks.render(); };
  const angka = N.ambilAngka(data.teks, data.gaya);
  const rekaman = (f) => data.catatan.find((c) => c.start === f.start && c.raw === f.raw);
  const buatRekaman = (f) => {
    let c = rekaman(f);
    if (!c) {
      c = { id: `c${(data.nomor += 1)}`, start: f.start, raw: f.raw, before: f.before, after: f.after, pilih: N.pilihKosong(), sumber: N.sumberKosong() };
      if (data.catatan.length >= MAX_CATATAN) toast(`Lebih dari ${MAX_CATATAN} angka berisi sumber. Bagi naskahnya.`);
      else data.catatan.push(c);
    }
    return c;
  };

  // Sekali memilih arti "T" atau "M", angka lain dengan huruf sama yang belum dipilih ikut. Tetap bisa diubah satu-satu.
  const samakanHuruf = (f, skala) => {
    const lain = skala === '' ? [] : angka.filter((x) => x !== f && x.huruf === f.huruf && N.ikutDicek(x, rekaman(x)?.pilih) && !rekaman(x)?.pilih.skala);
    if (!lain.length) return;
    for (const x of lain) buatRekaman(x).pilih.skala = skala;
    ulang();
    toast(`Arti "${f.huruf}" dipakai juga untuk ${lain.length} angka lain. Bisa diubah satu-satu.`);
  };

  const ringkasan = h('p', { role: 'status', class: 'tally' });
  const hitungRingkasan = () => {
    const jumlah = new Map();
    for (const f of angka) {
      const c = rekaman(f);
      if (!N.ikutDicek(f, c?.pilih)) continue;
      const s = N.periksa(f, c?.pilih || N.pilihKosong(), c?.sumber || N.sumberKosong()).status;
      jumlah.set(s, (jumlah.get(s) || 0) + 1);
    }
    fill(ringkasan, Object.keys(N.HASIL).filter((k) => jumlah.has(k)).map((k) => badge(N.HASIL[k], `${jumlah.get(k)} ${N.HASIL[k][0].toLowerCase()}`)));
  };

  const penyegar = [];
  const segarSemua = () => { hitungRingkasan(); for (const fn of penyegar) fn(); };

  const kutipan = (f) => {
    const i = f.kalimat.indexOf(f.raw);
    return h('p', { class: 'quote' }, i < 0 ? f.kalimat : [f.kalimat.slice(0, i), h('mark', {}, f.raw), f.kalimat.slice(i + f.raw.length)]);
  };

  function kartu(f) {
    const c = rekaman(f);
    const pilih = c ? { ...c.pilih } : N.pilihKosong();
    const sumber = c ? { ...c.sumber } : N.sumberKosong();
    const judul = `Angka ${f.no}: ${f.raw}`;
    if (!N.ikutDicek(f, pilih)) {
      return h('li', { class: 'card card--skip' }, h('span', {}, h('strong', {}, f.raw), ` dilewati: ${f.skip || 'kamu yang melewati'}`),
        button('Ikut cek', () => { buatRekaman(f).pilih.ikut = 'ya'; ulang(); }, 'btn--small', { id: `ikut-${f.no}`, 'aria-label': `Ikut cek ${f.raw}` }));
    }
    const hasil = h('div', { class: 'verdict', role: 'status' });
    const dibaca = h('p', { class: 'hint' });
    const segar = () => {
      const r = N.periksa(f, pilih, sumber);
      fill(hasil, badge(N.HASIL[r.status]), h('p', {}, r.alasan));
      const n = N.nilaiNaskah(f, pilih);
      const s = N.bacaSumber(sumber, !['persen', 'poin', 'bps', 'kali'].includes(f.jenis));
      dibaca.textContent = [n.perlu ? '' : `Naskah dibaca: ${formatId(n.nilai)}.`, s.nilai ? `Sumber dibaca: ${formatId(s.nilai)}.` : ''].filter(Boolean).join(' ');
    };
    const ubah = (target, key, value) => {
      target[key] = value;
      const rec = buatRekaman(f);
      rec.pilih = { ...pilih };
      rec.sumber = { ...sumber };
      simpan();
      segar();
      hitungRingkasan();
      for (const fn of penyegar) fn();
    };
    // objek perantara supaya rekaman baru dibuat hanya kalau benar-benar diisi
    const via = (target) => new Proxy(target, { set: (t, k, v) => { ubah(t, k, v); return true; } });
    const p = via(pilih);
    const s = via(sumber);
    const nama = (x) => `n${f.no}-${x}`;
    const persenan = ['persen', 'poin', 'bps', 'kali'].includes(f.jenis);
    const pilihan = [
      f.pilihanSkala ? choice(p, 'skala', `Arti huruf "${f.huruf}"`, [['', 'Pilih dulu'], ...f.pilihanSkala.map(([v, l]) => [String(v), l])], () => samakanHuruf(f, pilih.skala), { id: nama('skala') }) : null,
      f.pilihanAngka ? choice(p, 'angka', `Arti "${f.core}"`, [['', 'Pilih dulu'], ['ribuan', `ribuan: ${formatId({ v: BigInt(f.pilihanAngka.ribuan), s: 0 })}`], ['desimal', `desimal: ${f.pilihanAngka.desimal.replace('.', ',')}`]], () => {}, { id: nama('angka') }) : null,
      f.arah || f.tandaTulis ? choice(p, 'tanda', 'Tanda angka di naskah', [['', 'Ikut kalimat'], ['positif', 'Positif (laba atau naik)'], ['negatif', 'Negatif (rugi atau turun)']], () => {}, { id: nama('tanda') }) : null,
    ].filter(Boolean);
    const periode = bound(p, 'periode', 'Periode menurut naskah', () => {}, { id: nama('pn'), maxlength: 30, placeholder: f.labelPeriode || 'contoh: 9M25' });
    const li = h('li', { class: 'card', 'aria-label': judul },
      h('div', { class: 'card__head' }, h('h3', {}, judul), h('span', { class: 'tag' }, N.JENIS[f.jenis], f.mata ? ` ${f.mata}` : '')),
      kutipan(f),
      f.skip ? hint(`Biasanya dilewati (${f.skip}), tapi kamu minta dicek.`) : null,
      pilihan.length ? h('div', { class: 'pair' }, pilihan) : null,
      h('div', { class: 'pair' },
        bound(s, 'angka', 'Angka di sumber (persis seperti tercetak)', () => {}, { id: nama('sa'), maxlength: 40, inputmode: 'text' }),
        persenan ? null : choice(s, 'skala', 'Skala tabel sumber', SKALA_PILIHAN, () => {}, { id: nama('ss') })),
      dibaca, hasil,
      h('details', {}, h('summary', {}, 'Periode, halaman, dan rincian lain'),
        h('div', { class: 'pair' },
          periode,
          bound(s, 'periode', 'Periode di sumber', () => {}, { id: nama('ps'), maxlength: 30 }),
          f.mata ? choice(s, 'mataUang', 'Mata uang sumber', MATA, () => {}, { id: nama('mu') }) : null,
          bound(s, 'dokumen', 'Nama dokumen', () => {}, { id: nama('dok'), maxlength: 160 }),
          bound(s, 'halaman', 'Halaman', () => {}, { id: nama('hal'), maxlength: 20 }),
          choice(s, 'gaya', 'Gaya angka di sumber', GAYA_SUMBER, () => {}, { id: nama('gy') })),
        actions(button('Lewati angka ini', () => { buatRekaman(f).pilih.ikut = 'tidak'; ulang(); }, 'btn--small', { id: `lewat-${f.no}` }))));
    segar();
    return li;
  }

  function kartuLepas(c) {
    const sudah = new Set(data.catatan.map((x) => x.start));
    const calon = N.calonPasang(c, angka, sudah);
    const buang = () => { data.lepas = data.lepas.filter((x) => x !== c); ulang(); };
    return h('li', { class: 'card' },
      h('p', {}, 'Sumber untuk ', h('strong', {}, c.raw), ` (${c.sumber.angka || 'belum diisi'}) tidak bisa dipasang dengan pasti. Dulu letaknya: "...${c.before}`, h('mark', {}, c.raw), `${c.after}..."`),
      actions(calon.map((f) => button(`Pasang ke angka ${f.no}: ${f.raw} (${f.before.slice(-14)}...)`, () => {
        data.catatan.push({ ...N.tempel(c, f), pilih: { ...c.pilih, ikut: 'ya' } });
        data.lepas = data.lepas.filter((x) => x !== c);
        ulang();
      }, 'btn--small')), button('Buang sumber ini', buang, 'btn--small btn--danger')));
  }

  function kartuBanding(b, no) {
    const out = h('div', { class: 'verdict', role: 'status' });
    const klaim = () => {
      const c = data.catatan.find((x) => x.id === b.klaim);
      const f = c && angka.find((x) => x.start === c.start && x.raw === c.raw);
      return f ? [f, c.pilih] : [null, undefined];
    };
    const segar = () => {
      const [f, pilih] = klaim();
      const h_ = N.cekBanding(b, f, pilih);
      fill(out, h_.pesan ? h('p', {}, h_.pesan) : [
        h_.baris.map((t) => h('p', {}, t)),
        h_.peringatan.map((t) => h('p', { class: 'field-msg' }, t)),
        f && h_.cocok && !h_.peringatan.length ? badge(['Klaim cocok', 'ok'], `${f.raw} cocok dengan hitungan`) : null,
      ]);
    };
    penyegar.push(segar);
    const ubah = () => { simpan(); segar(); };
    const [terpilih] = klaim();
    const klaimSelect = select(terpilih ? String(terpilih.start) : '', [['', 'Tidak dihubungkan'], ...angka.filter((f) => N.ikutDicek(f, rekaman(f)?.pilih)).map((f) => [String(f.start), `Angka ${f.no}: ${f.raw}`])], (v) => {
      const f = angka.find((x) => String(x.start) === v);
      b.klaim = f ? buatRekaman(f).id : '';
      ubah();
    });
    klaimSelect.id = `b${no}-klaim`;
    const sisi = (key, label) => {
      const x = b[key];
      const berisi = angka.filter((f) => rekaman(f)?.sumber.angka);
      const ambil = select('', [['', 'Pilih kalau mau'], ...berisi.map((f) => [String(f.start), `Angka ${f.no}: ${rekaman(f).sumber.angka}`])], (v) => {
        const f = berisi.find((y) => String(y.start) === v);
        if (!f) return;
        const { angka: a, skala, gaya, mataUang } = rekaman(f).sumber;
        Object.assign(x, { angka: a, skala, gaya, mataUang });
        ulang();
      });
      ambil.id = `b${no}-${key}-ambil`;
      return h('fieldset', {}, h('legend', {}, label),
        bound(x, 'angka', `${label} (dari sumber)`, ubah, { id: `b${no}-${key}`, maxlength: 40 }),
        choice(x, 'skala', 'Skala', SKALA_PILIHAN, ubah, { id: `b${no}-${key}-s` }),
        berisi.length ? field('Ambil dari sumber yang sudah diisi', ambil) : null);
    };
    const li = h('li', { class: 'card' },
      h('div', { class: 'card__head' }, h('h3', {}, `Hitungan ${no}`), button('Hapus', () => { data.banding = data.banding.filter((x) => x !== b); ulang(); }, 'btn--small', { 'aria-label': `Hapus hitungan ${no}` })),
      h('div', { class: 'pair' }, field('Klaim di naskah yang diuji', klaimSelect), choice(b, 'jenisNilai', 'Yang dibandingkan', [['angka', 'Dua angka biasa'], ['persen', 'Dua angka persen']], ubah, { id: `b${no}-jenis` })),
      h('div', { class: 'pair' }, sisi('lama', 'Angka lama'), sisi('baru', 'Angka baru')),
      out);
    segar();
    return li;
  }

  const teks = textArea(data.draf, (v) => { data.draf = v; simpan(); basi.hidden = data.draf === data.teks; }, { rows: '8', maxlength: String(N.MAX_NASKAH), id: 'naskah' });
  const basi = h('p', { class: 'note', role: 'status' }, 'Naskah berubah. Tekan "Baca angka" lagi.');
  basi.hidden = data.draf === data.teks;
  const baca = () => {
    const hasil = N.pasangUlang(data.catatan, data.teks, data.draf, data.gaya);
    data.catatan = hasil.catatan;
    data.lepas = [...data.lepas, ...hasil.lepas.filter((c) => c.sumber.angka || c.sumber.dokumen)].slice(-MAX_CATATAN);
    data.teks = data.draf;
    // hitungan yang klaimnya hilang dilepas dari klaimnya
    const ada = new Set(data.catatan.map((c) => c.id));
    for (const b of data.banding) if (!ada.has(b.klaim)) b.klaim = '';
    ulang();
    if (!N.ambilAngka(data.teks).length) toast('Tidak ada angka di naskah.');
  };

  const nama = 'kit-saham-cek-angka';
  const lembar = () => N.lembarCek(angka, rekaman);
  const ikut = (f) => N.ikutDicek(f, rekaman(f)?.pilih);
  const daftar = angka.filter(ikut).map(kartu);
  const lewat = angka.filter((f) => !ikut(f)).map(kartu);
  const banding = data.banding.map((b, i) => kartuBanding(b, i + 1));
  hitungRingkasan();

  return [
    pageHead('Cek Angka Naskah', sampleButton(TOOL, sampleNaskah)),
    h('p', {}, 'Tempel naskah atau takarir. Semua angkanya didaftar. Untuk tiap angka, ketik angka yang tercetak di sumber, lalu lihat cocok atau tidak.'),
    field('Naskah atau takarir', teks),
    choice(data, 'gaya', 'Cara menulis angka di naskah', [['auto', 'Deteksi (kalau ragu, ditanya)'], ['id', 'Indonesia: 1.250 = seribu dua ratus lima puluh'], ['en', 'Inggris: 1,250 = seribu dua ratus lima puluh']], () => ulang(), { id: 'gaya' }),
    basi,
    actions(button('Baca angka', baca, 'btn--primary', { id: 'baca' })),
    data.lepas.length ? section('Sumber yang perlu kamu pastikan', h('ul', { class: 'cards' }, data.lepas.map(kartuLepas))) : null,
    angka.length ? section(`Angka di naskah (${angka.length})`, ringkasan, h('ul', { class: 'cards' }, daftar),
      lewat.length ? h('details', { id: 'dilewati' }, h('summary', {}, `${lewat.length} angka dilewati (tahun, tanggal, nomor, dan sejenisnya)`), h('ul', { class: 'cards' }, lewat)) : null) : null,
    angka.length ? section('Hitung perubahan (naik atau turun berapa persen)',
      hint('Untuk klaim seperti "laba naik 25%": isi angka lama dan baru dari sumber. Persen = selisih dibagi angka lama. Poin persen = selisih dua angka persen, misalnya margin 20% ke 22% itu naik 2 poin persen.'),
      h('ul', { class: 'cards' }, banding),
      actions(button('Tambah hitungan', () => {
        if (data.banding.length >= 50) return toast('Sudah 50 hitungan.');
        data.banding.push({ id: `b${(data.nomor += 1)}`, klaim: '', lama: N.bandingKosong(), baru: N.bandingKosong(), jenisNilai: 'angka' });
        return ulang();
      }, '', { id: 'tambah-hitung' }))) : null,
    angka.length ? section('Lembar cek', actions(
      button('Unduh CSV', () => { download(`${nama}.csv`, csvFile(lembar()), 'text/csv'); say('CSV diunduh.'); }),
      button('Cetak', () => printSheet(h('h1', {}, 'Lembar cek angka naskah'), h('p', { class: 'pre' }, data.teks), printTable(lembar()))))) : null,
  ];
}
