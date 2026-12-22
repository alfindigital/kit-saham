// Beda Laporan Tahunan: bandingkan catatanmu dari dua laporan tahunan satu perusahaan.
import * as D from './desimal.js';
import { SKALA } from './naskah.js';

export const KATEGORI = { segmen: 'Segmen', pelanggan: 'Pelanggan utama', risiko: 'Risiko', lainnya: 'Lainnya' };
export const STATUS = {
  tetap: ['Tetap', 'ok'], berubah: ['Nilai berubah', 'wait'], baru: ['Baru', 'wait'], hilang: ['Hilang', 'wait'],
  mungkin: ['Mungkin ganti nama', 'wait'], tak_bisa: ['Tidak bisa dihitung', 'bad'], dasar: ['Pilih angka pembanding', 'bad'],
};
export const itemKosong = () => ({ kategori: 'segmen', nama: '', nilai: '', skala: '', mataUang: '', porsi: '', halaman: '', kutipan: '', lalu: '' });

export const namaBaku = (s) => String(s).toLowerCase().replace(/[^a-z0-9\u00c0-\u024f]+/g, ' ').replace(/(^| )(pt|tbk)(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();

// Jumlah nilai beberapa butir, atau alasan kenapa tidak bisa.
export function nilaiGabung(items, field = 'nilai') {
  if (!items.length || items.every((i) => !String(i[field]).trim())) return { kosong: true };
  let total = D.ZERO;
  for (const i of items) {
    const v = D.parseKetik(i[field]);
    if (!String(i[field]).trim()) return { alasan: `"${i.nama}" belum ada nilainya.` };
    if (!v) return { alasan: `Nilai "${i.nama}" tidak terbaca.` };
    if (!i.skala) return { alasan: `Satuan "${i.nama}" belum dipilih (penuh, ribuan, jutaan, atau miliaran).` };
    if (!i.mataUang) return { alasan: `Mata uang "${i.nama}" belum dipilih.` };
    total = D.add(total, D.shift(v, SKALA[i.skala]));
  }
  if (new Set(items.map((i) => i.mataUang)).size > 1) return { alasan: 'Mata uangnya campur.' };
  return { nilai: total, mataUang: items[0].mataUang };
}

export function porsiGabung(items) {
  if (!items.length) return null;
  let total = D.ZERO;
  for (const i of items) {
    const v = D.parseKetik(String(i.porsi).replace('%', ''));
    if (!v) return null;
    total = D.add(total, v);
  }
  return total;
}

const kata = (s) => new Set(namaBaku(s).split(' ').filter((w) => w.length > 2));
function skor(a, b) {
  const x = kata(a.nama);
  const y = kata(b.nama);
  const irisan = [...x].filter((w) => y.has(w)).length;
  const gabung = new Set([...x, ...y]).size;
  let s = gabung ? irisan / gabung : 0;
  const lama = nilaiGabung([a]);
  const lalu = nilaiGabung([b], 'lalu');
  if (lama.nilai && lalu.nilai && lama.mataUang === lalu.mataUang && D.eq(lama.nilai, lalu.nilai)) s += 1;
  const pa = porsiGabung([a]);
  const pb = porsiGabung([b]);
  if (pa && pb && D.cmp(D.abs(D.sub(pa, pb)), D.dec(3)) <= 0) s += 0.2;
  return s;
}

function hitung(baris, pilihanDasar) {
  const { lama, baru } = baris;
  const a = nilaiGabung(lama);
  const b = nilaiGabung(baru);
  const lalu = nilaiGabung(baru, 'lalu');
  baris.porsiLama = porsiGabung(lama);
  baris.porsiBaru = porsiGabung(baru);
  if (baris.porsiLama && baris.porsiBaru) baris.poin = D.sub(baris.porsiBaru, baris.porsiLama);
  const porsiBeda = baris.poin && !D.isZero(baris.poin);
  if (a.kosong && b.kosong) { baris.status = porsiBeda ? 'berubah' : 'tetap'; return; }
  if (a.kosong || b.kosong) {
    baris.status = 'tak_bisa';
    baris.catatan.push(`Nilai hanya ada di laporan ${a.kosong ? 'baru' : 'lama'}.`);
    return;
  }
  if (a.alasan || b.alasan) { baris.status = 'tak_bisa'; baris.catatan.push(a.alasan || b.alasan); return; }
  if (a.mataUang !== b.mataUang) { baris.status = 'tak_bisa'; baris.catatan.push(`Mata uang beda (${a.mataUang} dan ${b.mataUang}). Tidak dihitung.`); return; }
  baris.mataUang = a.mataUang;
  baris.nilaiLama = a.nilai;
  baris.nilaiBaru = b.nilai;
  let dasar = a.nilai;
  if (lalu.alasan) baris.catatan.push(`Angka tahun lalu di laporan baru diabaikan: ${lalu.alasan}`);
  if (lalu.nilai) {
    baris.nilaiSajiUlang = lalu.nilai;
    if (!D.eq(lalu.nilai, a.nilai)) {
      baris.disajikan = true;
      baris.catatan.push('Disajikan kembali: angka tahun lalu di laporan baru beda dengan angka di laporan lama.');
      if (pilihanDasar !== 'asli' && pilihanDasar !== 'baru') { baris.status = 'dasar'; return; }
      if (pilihanDasar === 'baru') dasar = lalu.nilai;
      baris.dasar = pilihanDasar;
    }
  }
  baris.nilaiDasar = dasar;
  baris.selisih = D.sub(b.nilai, dasar);
  if (D.sign(dasar) > 0) baris.persen = D.div(D.shift(baris.selisih, 2), dasar, 12);
  else baris.catatan.push('Angka pembanding nol atau minus, jadi persentasenya tidak dihitung.');
  baris.status = D.isZero(baris.selisih) && !porsiBeda ? 'tetap' : 'berubah';
}

export function banding(data) {
  const lama = data.lama.items;
  const baru = data.baru.items;
  const dipakai = new Set();
  const out = [];
  const buat = (key, a, b, extra = {}) => {
    const row = { key, kategori: (a[0] || b[0]).kategori, lama: a, baru: b, catatan: [], ...extra };
    out.push(row);
    for (const i of [...a, ...b]) dipakai.add(i);
    return row;
  };
  // pasangan yang kamu tetapkan sendiri
  for (const p of data.pasangan) {
    const a = lama.filter((i) => p.lama.includes(i.id) && !dipakai.has(i));
    const b = baru.filter((i) => p.baru.includes(i.id) && !dipakai.has(i));
    if (!a.length || !b.length) continue;
    const row = buat(p.id, a, b, { pasangan: p.id });
    hitung(row, data.dasar[p.id]);
    if (a.length > 1 || b.length > 1) row.catatan.unshift(a.length > 1 ? `${a.length} butir lama digabung, jumlahnya yang dibandingkan.` : `1 butir lama dipecah jadi ${b.length}, jumlahnya yang dibandingkan.`);
  }
  // nama sama di kategori sama
  for (const i of lama) {
    if (dipakai.has(i)) continue;
    const j = baru.find((x) => !dipakai.has(x) && x.kategori === i.kategori && namaBaku(x.nama) === namaBaku(i.nama));
    if (j) hitung(buat(j.id, [i], [j]), data.dasar[j.id]);
  }
  // usulan ganti nama: hanya usulan, tidak ada perubahan yang dihitung
  const calon = [];
  for (const i of lama) {
    if (dipakai.has(i)) continue;
    for (const j of baru) {
      if (dipakai.has(j) || j.kategori !== i.kategori) continue;
      const s = skor(i, j);
      if (s >= 0.34) calon.push([s, i, j]);
    }
  }
  calon.sort((x, y) => y[0] - x[0]);
  for (const [, i, j] of calon) if (!dipakai.has(i) && !dipakai.has(j)) buat(`u-${i.id}-${j.id}`, [i], [j], { status: 'mungkin' });
  for (const i of lama) {
    if (!dipakai.has(i)) buat(i.id, [i], [], { status: 'hilang', catatan: [i.kategori === 'risiko' ? 'Tidak ada di catatanmu untuk laporan baru. Belum tentu perusahaan menghapusnya.' : 'Tidak ada di catatanmu untuk laporan baru.'] });
  }
  for (const j of baru) {
    if (!dipakai.has(j)) buat(j.id, [], [j], { status: 'baru', catatan: [j.kategori === 'risiko' ? 'Tidak ada di catatanmu untuk laporan lama.' : 'Belum ada di catatan laporan lama.'] });
  }
  const urut = Object.keys(KATEGORI);
  out.sort((a, b) => urut.indexOf(a.kategori) - urut.indexOf(b.kategori));

  const lebih = [];
  for (const [sisi, items] of [['lama', lama], ['baru', baru]]) {
    for (const k of urut) {
      const punya = items.filter((i) => i.kategori === k && String(i.porsi).trim());
      let total = D.ZERO;
      for (const i of punya) total = D.add(total, D.parseKetik(String(i.porsi).replace('%', '')) || D.ZERO);
      if (D.cmp(total, D.dec(100)) > 0) lebih.push(`Porsi ${KATEGORI[k].toLowerCase()} di laporan ${sisi} berjumlah ${D.formatId(total, 2)}%, lebih dari 100%. Cek angkanya.`);
    }
  }
  return { baris: out, lebih };
}

export const halaman = (items, sisi) => items.length ? `laporan ${sisi} hlm. ${items.map((i) => i.halaman || '?').join(', ')}` : '';
export const rujukan = (row) => [halaman(row.lama, 'lama'), halaman(row.baru, 'baru')].filter(Boolean).join(' / ');

export function teksNilai(row) {
  const u = (v) => D.formatUang(v, row.mataUang);
  const out = [];
  if (row.nilaiDasar !== undefined) out.push(`${u(row.nilaiDasar)} ke ${u(row.nilaiBaru)}, selisih ${u(row.selisih)}${row.persen ? ` (${D.formatId(row.persen, 2)}%)` : ''}`);
  else if (row.nilaiLama !== undefined) out.push(`Laporan lama ${u(row.nilaiLama)}, disajikan kembali ${u(row.nilaiSajiUlang)}, laporan baru ${u(row.nilaiBaru)}`);
  if (row.poin) out.push(`porsi ${D.formatId(row.porsiLama, 2)}% ke ${D.formatId(row.porsiBaru, 2)}% (${D.formatId(row.poin, 2)} poin persen)`);
  return out.join('; ');
}

export function lembarLaporan(data) {
  const { baris, lebih } = banding(data);
  const rows = [['Perusahaan', data.perusahaan], ['Laporan lama', data.lama.label], ['Laporan baru', data.baru.label], [],
    ['Kategori', 'Hasil', 'Nama di laporan lama', 'Nama di laporan baru', 'Angka', 'Halaman', 'Catatan', 'Kutipan lama', 'Kutipan baru']];
  for (const r of baris) {
    rows.push([KATEGORI[r.kategori], STATUS[r.status][0], r.lama.map((i) => i.nama).join(' + '), r.baru.map((i) => i.nama).join(' + '),
      teksNilai(r), rujukan(r), r.catatan.join(' '), r.lama.map((i) => i.kutipan).filter(Boolean).join(' | '), r.baru.map((i) => i.kutipan).filter(Boolean).join(' | ')]);
  }
  for (const l of lebih) rows.push(['Peringatan', l]);
  return rows;
}
