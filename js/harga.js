// Cek Data Harga: baca CSV harga harian, temukan yang janggal, ekspor versi bersih. Tanpa DOM.
// Harga hanya dibandingkan, tidak pernah dijumlahkan.
import { decodeText, parseCsv, csvFile, toCsv, guard } from './csv.js';
import { iso, isWeekend, weekdaysBetween, tampil, BULAN } from './tanggal.js';

export const MAX_BYTES = 80 * 1024 * 1024;
export const KOLOM = ['tanggal', 'kode', 'open', 'high', 'low', 'close', 'volume'];
export const NAMA_KOLOM = { tanggal: 'Tanggal', kode: 'Kode', open: 'Open (harga buka)', high: 'High (tertinggi)', low: 'Low (terendah)', close: 'Close (harga tutup)', volume: 'Volume' };
const ALIAS = {
  tanggal: ['tanggal', 'date', 'tgl', 'tradedate', 'tradingdate', 'tanggaltransaksi', 'tanggalperdagangan', 'lasttradingdate', 'datetime', 'time', 'waktu'],
  kode: ['kode', 'ticker', 'code', 'symbol', 'simbol', 'kodesaham', 'stockcode', 'emiten', 'kodeemiten'],
  open: ['open', 'buka', 'pembukaan', 'hargabuka', 'hargapembukaan', 'openprice'],
  high: ['high', 'tertinggi', 'tinggi', 'hargatertinggi', 'highprice', 'max'],
  low: ['low', 'terendah', 'rendah', 'hargaterendah', 'lowprice', 'min'],
  close: ['close', 'tutup', 'penutupan', 'hargatutup', 'hargapenutupan', 'closeprice', 'closingprice', 'closing', 'last', 'adjclose', 'adjustedclose'],
  volume: ['volume', 'vol', 'volumetransaksi', 'volumeperdagangan', 'tradedvolume'],
};
export const TINGKAT = { pasti: 'Pasti salah', perlu: 'Perlu dicek', info: 'Info' };
export const JENIS = {
  tanggal_rusak: 'Tanggal tidak terbaca', angka_rusak: 'Angka tidak terbaca', kosong: 'Sel kosong', negatif: 'Angka negatif', nol: 'Harga nol',
  notasi_ilmiah: 'Angka dalam notasi ilmiah', akhir_pekan: 'Tanggal Sabtu atau Minggu', masa_depan: 'Tanggal di masa depan', duplikat_sama: 'Baris kembar identik', duplikat_beda: 'Kembar tapi isinya beda',
  high_low: 'High lebih kecil dari low', luar_rentang: 'Open atau close di luar low sampai high', bolong: 'Tanggal bolong', libur: 'Mungkin libur bursa',
  satuan: 'Satuan harga mirip tercampur', lot: 'Volume mirip pindah lot ke lembar', lompatan: 'Harga melompat', ganti_kode: 'Mirip ganti kode',
  peta_kode: 'Peta kode dipakai', volume_nol: 'Volume 0 (tidak diperdagangkan)', tanpa_transaksi: 'Open, high, low 0: tidak ada transaksi',
};
const PECAHAN = [2, 3, 4, 5, 8, 10, 15, 20, 25, 30, 40, 50, 100];

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

export function tebakKolom(headers) {
  const names = headers.map(norm);
  const out = {};
  for (const k of KOLOM) {
    out[k] = -1;
    for (const a of ALIAS[k]) {
      const i = names.indexOf(a);
      if (i !== -1) { out[k] = i; break; }
    }
  }
  return out;
}

export function bacaTabel(text, onProgress) {
  const { rows, delimiter } = parseCsv(text, undefined, onProgress);
  let headers = null;
  const data = [];
  const baris = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    let isi = false;
    for (let c = 0; c < r.length; c++) if (r[c] !== '' && r[c].trim() !== '') { isi = true; break; }
    if (!isi) continue;
    if (!headers) { headers = r; continue; }
    data.push(r);
    baris.push(i + 1);
  }
  return { headers: headers || [], rows: data, baris, delimiter, bom: false };
}

// ---------- tanggal ----------

const GARIS = /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d\d)(?:[ T].*)?$/;
const tahun = (y) => (y.length === 2 ? 2000 + Number(y) : Number(y));

export function bacaTanggal(text, urutan) {
  const s = String(text).trim();
  let m = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?:[ T].*)?$/.exec(s);
  if (m) return iso(+m[1], +m[3], +m[4]);
  m = /^(\d{4})(\d\d)(\d\d)$/.exec(s);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = GARIS.exec(s);
  if (m) {
    const a = +m[1];
    const b = +m[3];
    if (urutan === 'mdy') return iso(tahun(m[4]), a, b);
    if (urutan === 'dmy' || a === b) return iso(tahun(m[4]), b, a);
    return null;
  }
  m = /^(\d{1,2})[ -]([A-Za-z]+)\.?[ -](\d{4}|\d\d)$/.exec(s);
  if (m) return BULAN[m[2].toLowerCase()] ? iso(tahun(m[3]), BULAN[m[2].toLowerCase()], +m[1]) : null;
  m = /^([A-Za-z]+)\.? (\d{1,2}),? (\d{4})$/.exec(s);
  if (m) return BULAN[m[1].toLowerCase()] ? iso(+m[3], BULAN[m[1].toLowerCase()], +m[2]) : null;
  return null;
}

// urutan hari/bulan dilihat dari seluruh kolom: angka di atas 12 pasti hari.
export function tebakUrutan(values) {
  let ada = false;
  let depan = false;
  let belakang = false;
  let contoh = '';
  for (const v of values) {
    const m = GARIS.exec(v.trim());
    if (!m) continue;
    const a = +m[1];
    const b = +m[3];
    if (a !== b) { ada = true; contoh ||= v.trim(); }
    if (a > 12) depan = true;
    if (b > 12) belakang = true;
  }
  if (!ada) return { urutan: 'dmy', tanya: false };
  if (depan !== belakang) return { urutan: depan ? 'dmy' : 'mdy', tanya: false };
  return { urutan: null, tanya: true, contoh };
}

// ---------- angka ----------

// Gaya pemisah satu kolom: hanya nilai yang cuma punya satu arti yang jadi bukti.
export function buktiAngka(values) {
  let id = 0;
  let en = 0;
  let ragu = 0;
  let contoh = '';
  for (const v of values) {
    if (v.indexOf('.') === -1 && v.indexOf(',') === -1) continue;
    const s = v.trim().replace(/^[-+(]|\)$/g, '');
    const titik = s.lastIndexOf('.');
    const koma = s.lastIndexOf(',');
    if (titik !== -1 && koma !== -1) { if (koma > titik) id++; else en++; continue; }
    const sep = titik !== -1 ? '.' : ',';
    const bagian = s.split(sep);
    if (bagian.length > 2) { if (sep === '.') id++; else en++; } else if (bagian[1].length !== 3 || bagian[0] === '0' || bagian[0].length > 3) {
      if (sep === ',') id++; else en++;
    } else { ragu++; contoh ||= v.trim(); }
  }
  return { id, en, ragu, contoh, gaya: id > en ? 'id' : en > id ? 'en' : null };
}

const POLA_ANGKA = { id: /^(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/, en: /^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/ };

// Notasi ilmiah (2,86E+10) biasanya muncul sesudah berkas disimpan ulang lewat lembar kerja.
const ILMIAH = { id: /^\d(,\d+)?e\+?\d{1,2}$/i, en: /^\d(\.\d+)?e\+?\d{1,2}$/i };
export const notasiIlmiah = (text) => /^\s*\d([.,]\d+)?e\+?\d{1,2}\s*$/i.test(text);

// null = sel kosong, NaN = tidak terbaca
export function bacaAngka(text, gaya) {
  let s = text.trim();
  if (s === '') return null;
  if (/^\d+$/.test(s)) return Number(s);
  let neg = false;
  if (s.startsWith('(') && s.endsWith(')')) { neg = true; s = s.slice(1, -1); }
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1); }
  s = s.replace(/^rp\.?\s?/i, '').trim();
  if (/^\d+$/.test(s)) return neg ? -Number(s) : Number(s);
  if (ILMIAH[gaya || 'en'].test(s)) return Number(s.replace(',', '.')) * (neg ? -1 : 1);
  if (!gaya || !POLA_ANGKA[gaya].test(s)) return NaN;
  const n = Number(gaya === 'id' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''));
  return neg ? -n : n;
}

// ---------- menyiapkan baris ----------

const ANGKA = ['open', 'high', 'low', 'close', 'volume'];

export function siapkan(tabel, opsi, onProgress) {
  const { kolom } = opsi;
  if (kolom.tanggal < 0 || kolom.close < 0) return { galat: 'Kolom tanggal dan close wajib dipilih.' };
  const tunggal = String(opsi.kodeTunggal || '').trim().toUpperCase();
  if (kolom.kode < 0 && !tunggal) return { galat: 'Berkas ini tidak punya kolom kode. Ketik kodenya dulu.' };
  const isi = (i) => tabel.rows.map((r) => r[i] ?? '');
  const urut = tebakUrutan(isi(kolom.tanggal));
  const urutan = opsi.urutan || urut.urutan;

  const bukti = {};
  let semuaId = 0;
  let semuaEn = 0;
  for (const k of ANGKA) {
    if (kolom[k] < 0) continue;
    bukti[k] = buktiAngka(isi(kolom[k]));
    semuaId += bukti[k].id;
    semuaEn += bukti[k].en;
  }
  const lain = semuaId && !semuaEn ? 'id' : semuaEn && !semuaId ? 'en' : null;
  const gaya = {};
  let tanyaGaya = null;
  for (const [k, b] of Object.entries(bukti)) {
    gaya[k] = opsi.gaya || b.gaya || lain;
    if (!gaya[k] && (b.ragu || b.id)) tanyaGaya ||= b.contoh || tabel.rows.map((r) => r[kolom[k]] ?? '').find((v) => /[.,]/.test(v)) || '';
  }
  if (!urutan || tanyaGaya !== null) return { tanya: { urutan: urutan ? null : urut.contoh, gaya: tanyaGaya } };

  const peta = new Map();
  for (const { lama, baru } of opsi.peta || []) if (lama && baru && lama !== baru) peta.set(lama.toUpperCase(), baru.toUpperCase());
  const ganti = (kode) => {
    const lewat = new Set([kode]);
    while (peta.has(kode) && !lewat.has(peta.get(kode))) { kode = peta.get(kode); lewat.add(kode); }
    return kode;
  };

  const out = new Array(tabel.rows.length);
  const tanggalCache = new Map();
  for (let i = 0; i < tabel.rows.length; i++) {
    const r = tabel.rows[i];
    const teksTanggal = r[kolom.tanggal] ?? '';
    let date = tanggalCache.get(teksTanggal);
    if (date === undefined) { date = bacaTanggal(teksTanggal, urutan); tanggalCache.set(teksTanggal, date); }
    const asli = kolom.kode < 0 ? tunggal : String(r[kolom.kode] ?? '').trim().toUpperCase();
    const row = { i, line: tabel.baris[i], asli, code: peta.size ? ganti(asli) : asli, date, teksTanggal };
    for (const k of ANGKA) {
      const teks = kolom[k] < 0 ? undefined : r[kolom[k]] ?? '';
      row[k] = teks === undefined ? undefined : bacaAngka(teks, gaya[k]);
      if (teks !== undefined && (teks.indexOf('e') !== -1 || teks.indexOf('E') !== -1) && notasiIlmiah(teks)) row.ilmiah = true;
    }
    out[i] = row;
    if (onProgress && i % 20000 === 0) onProgress(i / tabel.rows.length);
  }
  return { rows: out, urutan, gaya };
}

// ---------- pemeriksaan ----------

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const id = (n) => (n === null || n === undefined || Number.isNaN(n) ? '' : String(n).replace('.', ',').replace(/^(-?\d+)/, (w) => w.replace(/\B(?=(\d{3})+(?!\d))/g, '.')));
export const angkaTampil = id;

export function periksa(rows, tabel, opsi, onProgress) {
  const hariIni = opsi.hariIni;
  const ambang = Number(opsi.ambang) || 40;
  const findings = [];
  const grup = new Map();
  const tambah = (type, severity, code, reason, row, extra) => {
    const f = { type, severity, code, reason, rows: [], dates: [], ...extra };
    findings.push(f);
    if (row) masuk(f, row);
    return f;
  };
  const masuk = (f, row) => { f.rows.push(row.line); if (row.date && f.dates[f.dates.length - 1] !== row.date) f.dates.push(row.date); };
  // satu temuan per jenis dan kode, supaya daftar tetap terbaca
  const kumpul = (type, severity, code, reason, row) => {
    const key = `${type}|${severity}|${code}`;
    let f = grup.get(key);
    if (!f) { f = tambah(type, severity, code, reason); grup.set(key, f); }
    masuk(f, row);
  };

  const seri = new Map();
  let dipetakan = 0;
  for (const row of rows) {
    const { code, date } = row;
    if (row.asli !== code) dipetakan++;
    if (!code) kumpul('kosong', 'pasti', '', 'Kolom kode kosong.', row);
    if (!date) {
      if (row.teksTanggal.trim() === '') kumpul('kosong', 'pasti', code, 'Ada sel kosong.', row);
      else kumpul('tanggal_rusak', 'pasti', code, 'Tulisan tanggalnya tidak bisa dibaca atau tidak ada di kalender.', row);
    } else if (date > hariIni) kumpul('masa_depan', 'pasti', code, `Tanggalnya sesudah hari ini (${tampil(hariIni)}).`, row);
    else if (isWeekend(date)) kumpul('akhir_pekan', 'pasti', code, 'Bursa tidak buka Sabtu dan Minggu.', row);

    const { open: o, high: h, low: l, close: c, volume: v } = row;
    if (row.ilmiah) kumpul('notasi_ilmiah', 'perlu', code, 'Angka ditulis seperti 2,86E+10. Angka belakangnya bisa sudah dibulatkan. Ambil ulang dari sumber kalau butuh angka persis.', row);
    let rusak = false;
    let kosong = false;
    let negatif = false;
    for (const x of [o, h, l, c, v]) {
      if (x === undefined) continue;
      if (x === null) kosong = true;
      else if (Number.isNaN(x)) rusak = true;
      else if (x < 0) negatif = true;
    }
    if (rusak) kumpul('angka_rusak', 'pasti', code, 'Ada sel yang bukan angka, atau pemisahnya tidak cocok dengan baris lain.', row);
    if (kosong) kumpul('kosong', c === null ? 'pasti' : 'perlu', code, 'Ada sel kosong.', row);
    if (negatif) kumpul('negatif', 'pasti', code, 'Harga dan volume tidak mungkin negatif.', row);
    if (c === 0) kumpul('nol', 'pasti', code, 'Close 0. Harga saham tidak pernah nol.', row);
    const adaNol = o === 0 || h === 0 || l === 0;
    if (adaNol) {
      if (!v) kumpul('tanpa_transaksi', 'info', '', 'Sebagian sumber menulis 0 kalau hari itu tidak ada transaksi. Bukan kesalahan.', row);
      else kumpul('nol', 'perlu', code, 'Open, high, atau low 0 padahal ada volume.', row);
    }
    if (v === 0 && c > 0) kumpul('volume_nol', 'info', '', 'Normal untuk saham yang tidak diperdagangkan hari itu. Bukan kesalahan.', row);
    if (h > 0 && l > 0) {
      if (h < l) kumpul('high_low', 'pasti', code, 'Harga tertinggi tidak mungkin di bawah harga terendah.', row);
      else if ((o > 0 && (o > h || o < l)) || (c > 0 && (c > h || c < l))) kumpul('luar_rentang', 'pasti', code, 'Open dan close harus berada di antara low dan high.', row);
    }
    if (code && date) {
      let s = seri.get(code);
      if (!s) seri.set(code, (s = []));
      s.push(row);
    }
  }
  onProgress?.(0.3);
  if (dipetakan) tambah('peta_kode', 'info', '', `${id(dipetakan)} baris memakai kode baru sesuai peta yang kamu isi. Berkas asli tidak berubah.`, null, { n: dipetakan });

  // kembar per kode dan tanggal
  const kalender = new Set();
  for (const [code, s] of seri) {
    s.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i));
    const unik = [];
    for (let i = 0; i < s.length;) {
      let j = i + 1;
      while (j < s.length && s[j].date === s[i].date) j++;
      unik.push(s[i]);
      if (j - i > 1) {
        const pertama = tabel.rows[s[i].i];
        const sama = (r) => { const x = tabel.rows[r.i]; return x.length === pertama.length && x.every((val, k) => (k === opsi.kolom.kode ? true : val === pertama[k])); };
        const identik = s.slice(i + 1, j).every(sama);
        for (let k = i; k < j; k++) {
          if (identik) kumpul('duplikat_sama', 'perlu', code, 'Kode dan tanggal sama, seluruh isinya sama. Di berkas bersih disisakan satu.', s[k]);
          else kumpul('duplikat_beda', 'pasti', code, 'Kode dan tanggal sama tapi isinya beda. Cek mana yang benar. Keduanya tidak dihapus.', s[k]);
        }
      }
      i = j;
    }
    seri.set(code, unik);
    for (const r of unik) if (r.date <= hariIni && !isWeekend(r.date)) kalender.add(r.date);
  }

  // tanggal bolong
  const hari = [...kalender].sort();
  const nomor = new Map(hari.map((d, i) => [d, i]));
  const rentang = (list) => (list.length > 1 ? `${tampil(list[0])} sampai ${tampil(list[list.length - 1])} (${list.length} hari)` : tampil(list[0]));
  if (seri.size > 1) {
    const catatan = seri.size < 5 ? ` Berkas ini cuma ${seri.size} kode, jadi tanggal yang hilang di semuanya tidak bisa dideteksi.` : '';
    for (const [code, s] of seri) {
      let sebelum = -1;
      for (const r of s) {
        const n = nomor.get(r.date);
        if (n === undefined) continue;
        if (sebelum !== -1 && n - sebelum > 1) {
          const hilang = hari.slice(sebelum + 1, n);
          tambah('bolong', 'perlu', code, `Tidak ada baris untuk ${rentang(hilang)}, padahal kode lain punya.${catatan}`, null, { dates: hilang, n: hilang.length });
        }
        sebelum = n;
      }
    }
    if (hari.length > 1) {
      const libur = weekdaysBetween(hari[0], hari[hari.length - 1]).filter((d) => !kalender.has(d));
      if (libur.length) tambah('libur', 'info', '', `${libur.length} hari kerja tanpa satu baris pun dari kode mana pun. Mungkin libur bursa.`, null, { dates: libur, n: libur.length });
    }
  } else if (hari.length > 1) {
    const celah = weekdaysBetween(hari[0], hari[hari.length - 1]).filter((d) => !kalender.has(d));
    const [code] = seri.keys();
    if (celah.length) tambah('libur', 'info', code, `${celah.length} hari kerja tanpa baris. Dengan satu kode, aplikasi tidak bisa membedakan libur bursa dengan data bolong.`, null, { dates: celah, n: celah.length });
  }
  onProgress?.(0.5);

  // per seri: satuan tercampur, lompatan, lot
  let ke = 0;
  for (const [code, s] of seri) {
    if (onProgress && ++ke % 100 === 0) onProgress(0.5 + (0.45 * ke) / seri.size);
    const p = s.filter((r) => r.close > 0);
    for (let i = 1; i < p.length; i++) {
      const lama = p[i - 1];
      const rasio = p[i].close / lama.close;
      if (rasio >= 50 || rasio <= 0.02) {
        let j = i + 1;
        while (j < p.length && j <= i + 5 && !(p[j].close / lama.close > 0.5 && p[j].close / lama.close < 2)) j++;
        if (j < p.length && j <= i + 5) {
          const besar = rasio > 1 ? rasio : 1 / rasio;
          const kira = besar >= 500 ? 1000 : 100;
          const f = tambah('satuan', 'perlu', code, `Harga ${rasio > 1 ? 'naik' : 'turun'} sekitar ${kira} kali (${id(lama.close)} ke ${id(p[i].close)}) lalu kembali. Mirip satuan tercampur.`, null);
          for (let k = i; k < j; k++) masuk(f, p[k]);
          i = j;
          continue;
        }
      }
      const c = p[i].close;
      if (Math.abs(c - lama.close) * 100 > ambang * lama.close) {
        const naik = c > lama.close;
        const x = naik ? c / lama.close : lama.close / c;
        const k = PECAHAN.find((n) => Math.abs(x - n) / n <= 0.08);
        const persen = Math.round((Math.abs(c - lama.close) * 1000) / lama.close) / 10;
        const petunjuk = x >= 50 ? ' Sekitar seratus kali atau lebih dan tidak kembali: mirip satuan harga berubah. Cek sumbernya.' : k ? ` Rasionya dekat 1:${k}, mirip ${naik ? 'penggabungan saham (reverse split)' : 'pemecahan saham (stock split)'}. Cek pengumuman resmi.` : ' Cek pengumuman resmi.';
        const f = tambah('lompatan', 'perlu', code, `Close ${naik ? 'naik' : 'turun'} ${id(persen)}% dari ${id(lama.close)} ke ${id(c)}.${petunjuk}`, null);
        masuk(f, p[i]);
      }
    }
    cekLot(code, s, tambah, masuk);
  }

  // ganti kode: satu kode berhenti, kode lain mulai di hari bursa berikutnya dengan harga hampir sama
  const mulai = new Map();
  for (const [code, s] of seri) {
    const n = nomor.get(s[0].date);
    if (n > 0 && s[0].close > 0) { if (!mulai.has(n)) mulai.set(n, []); mulai.get(n).push({ code, row: s[0] }); }
  }
  for (const [code, s] of seri) {
    const akhir = s[s.length - 1];
    const n = nomor.get(akhir.date);
    if (n === undefined || !(akhir.close > 0)) continue;
    for (const c of mulai.get(n + 1) || []) {
      const dekat = (x) => x > 0 && Math.abs(x - akhir.close) <= 0.02 * akhir.close;
      if (c.code !== code && (dekat(c.row.open) || dekat(c.row.close))) {
        const f = tambah('ganti_kode', 'info', code, `${code} berhenti ${tampil(akhir.date)}, ${c.code} mulai ${tampil(c.row.date)} dengan harga hampir sama. Cuma dugaan. Kalau benar, isi di peta kode.`, akhir, { kodeBaru: c.code });
        masuk(f, c.row);
      }
    }
  }

  const urutTingkat = { pasti: 0, perlu: 1, info: 2 };
  findings.sort((a, b) => urutTingkat[a.severity] - urutTingkat[b.severity] || (a.type < b.type ? -1 : a.type > b.type ? 1 : 0) || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  findings.forEach((f, i) => { f.id = i; f.n ??= f.rows.length; });
  return {
    findings,
    ringkasan: { baris: rows.length, kode: seri.size, hari: hari.length, awal: hari[0] || '', akhir: hari[hari.length - 1] || '' },
  };
}

// Volume dalam lot (1 lot = 100 lembar) biasanya bukan kelipatan 100, volume lembar hampir selalu kelipatan 100.
// Dua bukti harus cocok: median bergeser sekitar 100 kali, dan pola kelipatannya berubah.
function cekLot(code, s, tambah, masuk) {
  const p = s.filter((r) => r.volume > 0);
  const N = 8;
  if (p.length < N * 2) return;
  const bulat = p.map((r) => (r.volume % 100 === 0 ? 1 : 0));
  let kiri = 0;
  let kanan = 0;
  for (let i = 0; i < N; i++) { kiri += bulat[i]; kanan += bulat[N + i]; }
  for (let i = N; i + N <= p.length; i++) {
    const hi = Math.max(kiri, kanan);
    const lo = Math.min(kiri, kanan);
    if (hi >= N - 0 && lo <= N * 0.4 && bulat[i - 1] !== bulat[i]) {
      const a = median(p.slice(i - N, i).map((r) => r.volume));
      const b = median(p.slice(i, i + N).map((r) => r.volume));
      const r = Math.max(a, b) / Math.min(a, b);
      const besarBulat = a > b ? kiri === hi : kanan === hi;
      if (r >= 30 && r <= 300 && besarBulat) {
        const f = tambah('lot', 'perlu', code, `Sekitar ${tampil(p[i].date)} volume tipikal berubah kira-kira 100 kali (${id(Math.round(a))} ke ${id(Math.round(b))}) dan tidak kembali. Mirip satuan lot bercampur lembar (1 lot = 100 lembar).`, null);
        masuk(f, p[i]);
        i += N;
        kiri = 0;
        kanan = 0;
        for (let k = i - N; k < i; k++) kiri += bulat[k] || 0;
        for (let k = i; k < i + N; k++) kanan += bulat[k] || 0;
        continue;
      }
    }
    kiri += bulat[i] - bulat[i - N];
    kanan += (bulat[i + N] || 0) - bulat[i];
  }
}

// ---------- ekspor ----------

export function csvTemuan(findings) {
  const rows = [['Tingkat', 'Jenis', 'Kode', 'Tanggal', 'Jumlah', 'Baris di berkas', 'Penjelasan']];
  for (const f of findings) {
    const tgl = f.dates.length > 60 ? `${f.dates.slice(0, 60).join(' ')} ...` : f.dates.join(' ');
    // satu sel lembar kerja cuma muat sekitar 32.000 huruf, jadi daftar panjang dipecah
    for (let i = 0; i === 0 || i < f.rows.length; i += 2000) {
      rows.push([TINGKAT[f.severity], JENIS[f.type], f.code, tgl, String(f.n), f.rows.slice(i, i + 2000).join(' '), i ? `${f.reason} (lanjutan)` : f.reason]);
    }
  }
  return csvFile(rows);
}

// Hanya membuang baris yang persis kembar dan memakai peta kode. Teks sel lain dibiarkan.
export function bersihkan(tabel, rows, opsi) {
  const k = opsi.kolom.kode;
  const lihat = new Map();
  const keluar = [tabel.headers];
  const perubahan = [];
  for (let i = 0; i < tabel.rows.length; i++) {
    let r = tabel.rows[i];
    const row = rows[i];
    if (k >= 0 && row.asli !== row.code) {
      perubahan.push([String(row.line), `Kode ${r[k]} diganti ${row.code}`]);
      r = r.slice();
      r[k] = row.code;
    }
    const kunci = JSON.stringify(r);
    if (row.date && row.code && lihat.has(kunci)) { perubahan.push([String(row.line), `Dibuang: sama persis dengan baris ${lihat.get(kunci)}`]); continue; }
    lihat.set(kunci, row.line);
    for (const v of r) if (guard(v) !== v) perubahan.push([String(row.line), `Sel "${v.slice(0, 40)}" diberi tanda kutip tunggal supaya tidak dijalankan sebagai rumus`]);
    keluar.push(r);
  }
  for (const v of tabel.headers) if (guard(v) !== v) perubahan.push(['1', 'Judul kolom diberi tanda kutip tunggal supaya tidak dijalankan sebagai rumus']);
  return { text: (tabel.bom ? '\uFEFF' : '') + toCsv(keluar, tabel.delimiter), perubahan };
}

// ---------- sesi (dipakai pekerja latar dan tes) ----------

export const MAKS_BARIS_KIRIM = 100;

export function buatSesi(post) {
  let tabel = null;
  let hasil = null;
  let siap = null;
  let opsiPakai = null;
  const progres = (p, label) => post({ t: 'progres', p, label });
  return function terima(msg) {
    try {
      if (msg.t === 'muat') {
        hasil = null;
        siap = null;
        if (msg.buffer.byteLength > MAX_BYTES) throw new Error('Berkas lebih dari 80 MB. Potong dulu per tahun.');
        progres(0.05, 'Membaca berkas');
        const bytes = new Uint8Array(msg.buffer);
        tabel = bacaTabel(decodeText(bytes), (p) => progres(0.05 + p * 0.9, 'Membaca baris'));
        tabel.bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
        if (!tabel.headers.length || !tabel.rows.length) throw new Error('Tidak ada baris data di berkas ini.');
        post({ t: 'muat', headers: tabel.headers, kolom: tebakKolom(tabel.headers), contoh: tabel.rows.slice(0, 3), jumlah: tabel.rows.length });
      } else if (msg.t === 'cek') {
        if (!tabel) throw new Error('Muat berkas dulu.');
        const opsi = msg.opsi;
        const s = siapkan(tabel, opsi, (p) => progres(p * 0.4, 'Menafsirkan angka dan tanggal'));
        if (s.galat) throw new Error(s.galat);
        if (s.tanya) { post({ t: 'tanya', ...s.tanya }); return; }
        siap = s;
        opsiPakai = opsi;
        hasil = periksa(s.rows, tabel, opsi, (p) => progres(0.4 + p * 0.6, 'Memeriksa'));
        post({
          t: 'hasil', ringkasan: hasil.ringkasan,
          findings: hasil.findings.map((f) => ({ ...f, rows: f.rows.slice(0, MAKS_BARIS_KIRIM), nRows: f.rows.length, dates: f.dates.slice(0, MAKS_BARIS_KIRIM), nDates: f.dates.length })),
        });
      } else if (msg.t === 'ekspor') {
        if (!hasil) throw new Error('Periksa dulu.');
        if (msg.jenis === 'temuan') post({ t: 'ekspor', jenis: 'temuan', text: csvTemuan(hasil.findings) });
        else post({ t: 'ekspor', jenis: 'bersih', ...bersihkan(tabel, siap.rows, opsiPakai) });
      }
    } catch (err) {
      post({ t: 'galat', pesan: err.message || 'Gagal memproses berkas.' });
    }
  };
}
