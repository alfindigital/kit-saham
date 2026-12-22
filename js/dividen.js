// Cocok Dividen: hak dividen yang kamu catat dibandingkan dengan uang yang benar-benar masuk.
import * as D from './desimal.js';
import { parseCsv } from './csv.js';
import { tebakUrutan, buktiAngka, bacaTanggal, bacaAngka } from './harga.js';
import { parseKetikTanggal, tampil } from './tanggal.js';

export const MAX_BARIS = 3000;
export const LOT = 100;
export const STATUS = {
  lunas: ['Lunas', 'ok'], kurang: ['Kurang', 'bad'], lebih: ['Lebih', 'bad'], belum: ['Belum masuk', 'bad'],
  menunggu: ['Belum jatuh tempo', 'wait'], rusak: ['Isian belum lengkap', 'wait'],
};

export const hakKosong = () => ({ kode: '', tanggal: '', rekening: '', jumlah: '', satuan: 'lembar', dps: '', pajakMode: 'persen', pajak: '' });
export const masukKosong = () => ({ tanggal: '', rekening: '', ket: '', jumlah: '' });

export const kunciRek = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const kodeBaku = (v) => String(v ?? '').trim().toUpperCase();
const rupiah = (v) => D.formatUang(v, 'IDR');

// Hak bersih dihitung persis, lalu dibulatkan ke rupiah penuh (setengah ke atas).
export function hitungHak(h) {
  const jumlah = D.parseKetik(h.jumlah);
  const dps = D.parseKetik(h.dps);
  const galat = (pesan) => ({ ok: false, pesan });
  if (!kodeBaku(h.kode)) return galat('Isi kode.');
  if (!jumlah || D.sign(jumlah) <= 0 || jumlah.s !== 0) return galat('Jumlah lembar atau lot harus bilangan bulat di atas nol.');
  if (!dps || D.sign(dps) <= 0) return galat('Isi dividen per lembar, pakai koma untuk desimal.');
  const lembar = h.satuan === 'lot' ? D.mul(jumlah, D.dec(LOT)) : jumlah;
  const kotor = D.mul(lembar, dps);
  let pajak = D.ZERO;
  if (String(h.pajak).trim() !== '') {
    const p = D.parseKetik(h.pajak);
    if (!p || D.sign(p) < 0) return galat('Potongan pajak tidak terbaca.');
    if (h.pajakMode === 'persen') {
      if (D.cmp(p, D.dec(100)) > 0) return galat('Potongan persen tidak boleh di atas 100.');
      pajak = D.shift(D.mul(kotor, p), -2);
    } else pajak = p;
    if (D.cmp(pajak, kotor) > 0) return galat('Potongan lebih besar dari dividennya.');
  }
  return { ok: true, lembar, kotor, pajak, bersih: D.roundTo(D.sub(kotor, pajak), 0) };
}

export function cocokkan({ hak, masuk, alokasi = {} }, perTanggal) {
  const daftar = hak.map((h) => ({ h, ...hitungHak(h), diterima: D.ZERO, transfer: [] }));
  const byId = new Map(daftar.map((d) => [d.h.id, d]));
  const uang = masuk.map((m) => {
    const nilai = D.parseKetik(m.jumlah);
    return { m, nilai: nilai && D.sign(nilai) > 0 ? nilai : null, bagian: [], sisa: nilai && D.sign(nilai) > 0 ? nilai : D.ZERO, manual: Object.hasOwn(alokasi, m.id), kandidat: [], ragu: false, awal: false };
  });
  const taruh = (u, d, jumlah) => {
    u.bagian.push({ hakId: d.h.id, jumlah });
    u.sisa = D.sub(u.sisa, jumlah);
    d.diterima = D.add(d.diterima, jumlah);
    d.transfer.push({ masukId: u.m.id, tanggal: u.m.tanggal, jumlah });
  };
  // pilihan tangan dulu, lalu yang cuma punya satu kemungkinan
  for (const u of uang) {
    if (!u.manual || !u.nilai) continue;
    for (const a of alokasi[u.m.id]) {
      const d = byId.get(a.hakId);
      const j = D.parseKetik(a.jumlah);
      if (d && d.ok && j && D.sign(j) > 0 && kunciRek(d.h.rekening) === kunciRek(u.m.rekening)) taruh(u, d, D.min(j, u.sisa));
    }
  }
  const sebut = (ket) => new Set(String(ket).toUpperCase().split(/[^A-Z0-9]+/));
  for (const u of uang) {
    if (u.manual || !u.nilai) continue;
    const kata = sebut(u.m.ket);
    const cocok = daftar.filter((d) => d.ok && kunciRek(d.h.rekening) === kunciRek(u.m.rekening) && (kata.has(kodeBaku(d.h.kode)) || String(u.m.ket).toUpperCase().trim() === kodeBaku(d.h.kode)));
    // Dividen tidak mungkin masuk sebelum tanggal bayarnya: kemungkinan ini dividen lain dari kode yang sama.
    if (cocok.length === 1 && u.m.tanggal && cocok[0].h.tanggal && u.m.tanggal < cocok[0].h.tanggal) { u.kandidat = [cocok[0].h.id]; u.awal = true; } else if (cocok.length === 1) taruh(u, cocok[0], u.sisa);
    else if (cocok.length > 1) { u.kandidat = cocok.map((d) => d.h.id); u.ragu = true; }
  }
  for (const u of uang) {
    if (u.manual || !u.nilai || u.bagian.length || u.kandidat.length) continue;
    u.kandidat = daftar.filter((d) => d.ok && kunciRek(d.h.rekening) === kunciRek(u.m.rekening) && D.cmp(d.bersih, d.diterima) > 0).map((d) => d.h.id);
  }

  for (const d of daftar) {
    if (!d.ok) { d.status = 'rusak'; continue; }
    d.selisih = D.sub(d.diterima, d.bersih);
    if (D.cmp(D.abs(d.selisih), D.dec(1)) <= 0 && D.sign(d.diterima) > 0) { d.status = 'lunas'; d.pembulatan = !D.isZero(d.selisih); }
    else if (D.isZero(d.bersih)) d.status = 'lunas';
    else if (D.isZero(d.diterima)) d.status = d.h.tanggal && d.h.tanggal > perTanggal ? 'menunggu' : 'belum';
    else d.status = D.sign(d.selisih) < 0 ? 'kurang' : 'lebih';
    d.label = d.status === 'kurang' ? `Kurang ${rupiah(D.abs(d.selisih))}` : d.status === 'lebih' ? `Lebih ${rupiah(d.selisih)}` : d.pembulatan ? 'Lunas (pembulatan)' : STATUS[d.status][0];
  }

  // Ringkasan. Uang yang belum dipasangkan masuk "tanpa pasangan", jadi total selalu cocok.
  const kosong = () => ({ hak: D.ZERO, masuk: D.ZERO, dialokasikan: D.ZERO, tanpa: D.ZERO });
  const total = kosong();
  const perRekening = new Map();
  const perKode = new Map();
  const ember = (map, key, nama) => { if (!map.has(key)) map.set(key, { nama, ...kosong() }); return map.get(key); };
  const catat = (rek, namaRek, kode, isi) => {
    for (const t of [total, ember(perRekening, rek, namaRek), ember(perKode, kode, kode || '(tanpa kode)')]) {
      for (const [k, v] of Object.entries(isi)) t[k] = D.add(t[k], v);
    }
  };
  for (const d of daftar) if (d.ok) catat(kunciRek(d.h.rekening), d.h.rekening.trim(), kodeBaku(d.h.kode), { hak: d.bersih });
  const kodeAda = new Set(daftar.map((d) => kodeBaku(d.h.kode)));
  for (const u of uang) {
    if (!u.nilai) continue;
    const rek = kunciRek(u.m.rekening);
    for (const b of u.bagian) catat(rek, u.m.rekening.trim(), kodeBaku(byId.get(b.hakId).h.kode), { masuk: b.jumlah, dialokasikan: b.jumlah });
    if (D.sign(u.sisa) > 0) {
      const kode = [...sebut(u.m.ket)].find((k) => kodeAda.has(k)) || '';
      catat(rek, u.m.rekening.trim(), kode, { masuk: u.sisa, tanpa: u.sisa });
    }
  }
  return { hak: daftar, masuk: uang, total, perRekening: [...perRekening.values()], perKode: [...perKode.values()] };
}

// ---------- impor uang masuk ----------

const ALIAS = {
  tanggal: ['tanggal', 'date', 'tgl', 'tanggaltransaksi', 'transactiondate', 'valuedate'],
  rekening: ['rekening', 'akun', 'account', 'sekuritas', 'rdn'],
  ket: ['kode', 'keterangan', 'kodeketerangan', 'deskripsi', 'description', 'ticker', 'remark', 'berita'],
  jumlah: ['jumlah', 'amount', 'nominal', 'kredit', 'credit', 'masuk'],
};

export function bacaUangMasuk(text, rekeningBawaan = '') {
  const { rows } = parseCsv(text);
  const isi = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (isi.length < 2) return { galat: 'Berkas kosong. Baris pertama harus judul kolom.' };
  const nama = isi[0].map((v) => v.toLowerCase().replace(/[^a-z]/g, ''));
  const kol = {};
  for (const [k, list] of Object.entries(ALIAS)) kol[k] = nama.findIndex((n) => list.includes(n));
  if (kol.tanggal < 0 || kol.jumlah < 0 || kol.ket < 0) return { galat: 'Butuh kolom tanggal, kode atau keterangan, dan jumlah.' };
  if (kol.rekening < 0 && !rekeningBawaan.trim()) return { galat: 'Berkas tidak punya kolom rekening. Isi "Rekening untuk berkas ini" dulu.' };
  const data = isi.slice(1);
  if (data.length > MAX_BARIS) return { galat: `Lebih dari ${MAX_BARIS} baris.` };
  const urut = tebakUrutan(data.map((r) => r[kol.tanggal] || ''));
  const gaya = buktiAngka(data.map((r) => r[kol.jumlah] || '')).gaya || 'id';
  const out = [];
  const lewat = [];
  data.forEach((r, i) => {
    const t = r[kol.tanggal] || '';
    const tanggal = parseKetikTanggal(t) || bacaTanggal(t, urut.urutan || 'dmy');
    const teks = String(r[kol.jumlah] || '').trim().replace(/^rp\.?\s?/i, '');
    const n = bacaAngka(teks, gaya);
    const jumlah = typeof n === 'number' && n > 0 ? D.parseKetik(gaya === 'en' ? teks.replace(/,/g, '').replace('.', ',') : teks) : null;
    if (!tanggal || !jumlah) { lewat.push(i + 2); return; }
    out.push({ tanggal, rekening: (kol.rekening < 0 ? rekeningBawaan : r[kol.rekening] || rekeningBawaan).trim().slice(0, 60), ket: String(r[kol.ket] || '').trim().slice(0, 200), jumlah: D.formatId(jumlah) });
  });
  return { rows: out, lewat, gaya, urutanRagu: urut.tanya };
}

// Baris yang sudah ada tidak dimasukkan dua kali. Kembar di dalam satu berkas tetap dihitung semua.
export function gabungMasuk(ada, baru) {
  const k = (m) => JSON.stringify([m.tanggal, kunciRek(m.rekening), m.ket.trim().toLowerCase(), D.toPlain(D.parseKetik(m.jumlah) || D.ZERO)]);
  const stok = new Map();
  for (const m of ada) stok.set(k(m), (stok.get(k(m)) || 0) + 1);
  const tambah = [];
  let sama = 0;
  for (const m of baru) {
    const n = stok.get(k(m)) || 0;
    if (n > 0) { stok.set(k(m), n - 1); sama++; } else tambah.push(m);
  }
  return { tambah, sama };
}

export function lembarDividen(hasil, perTanggal) {
  const n = (v) => D.formatId(v, 2);
  const rows = [[`Cocok dividen per tanggal ${tampil(perTanggal)}`], [], ['Kode', 'Rekening', 'Tanggal bayar', 'Lembar', 'Dividen per lembar', 'Kotor', 'Potongan', 'Hak bersih', 'Diterima', 'Status']];
  for (const d of hasil.hak) {
    rows.push(d.ok
      ? [d.h.kode, d.h.rekening, d.h.tanggal, n(d.lembar), d.h.dps, n(d.kotor), n(d.pajak), n(d.bersih), n(d.diterima), d.label]
      : [d.h.kode, d.h.rekening, d.h.tanggal, d.h.jumlah, d.h.dps, '', '', '', '', d.pesan]);
  }
  rows.push([], ['Tanggal masuk', 'Rekening', 'Kode atau keterangan', 'Jumlah', 'Dipasangkan', 'Tanpa pasangan']);
  for (const u of hasil.masuk) if (u.nilai) rows.push([u.m.tanggal, u.m.rekening, u.m.ket, n(u.nilai), n(D.sub(u.nilai, u.sisa)), n(u.sisa)]);
  for (const [judul, list] of [['Rekening', hasil.perRekening], ['Kode', hasil.perKode]]) {
    rows.push([], [judul, 'Hak bersih', 'Total masuk', 'Dipasangkan', 'Tanpa pasangan']);
    for (const x of list) rows.push([x.nama, n(x.hak), n(x.masuk), n(x.dialokasikan), n(x.tanpa)]);
  }
  rows.push(['Total', n(hasil.total.hak), n(hasil.total.masuk), n(hasil.total.dialokasikan), n(hasil.total.tanpa)]);
  return rows;
}
