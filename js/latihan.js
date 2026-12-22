// Mesin latihan arus kas. Semua kunci bisa dihitung ulang dari jurnal (debit dan kredit).
import * as D from './desimal.js';

export const AKUN = {
  kas: ['Kas', 'aset'], piutang: ['Piutang usaha', 'aset'], persediaan: ['Persediaan', 'aset'], sewaDimuka: ['Sewa dibayar di muka', 'aset'],
  peralatan: ['Peralatan', 'aset'], akumulasi: ['Akumulasi penyusutan', 'kontra'],
  utangUsaha: ['Utang usaha', 'utang'], uangMuka: ['Uang muka dari pelanggan', 'utang'], utangBank: ['Utang bank', 'utang'], modal: ['Modal pemilik', 'ekuitas'],
  pendapatan: ['Pendapatan', 'pendapatan'], hpp: ['Beban pokok penjualan', 'beban'], bebanSewa: ['Beban sewa', 'beban'],
  bebanPenyusutan: ['Beban penyusutan', 'beban'], bebanGaji: ['Beban gaji', 'beban'],
};
export const AKTIVITAS = { operasi: 'Operasi', investasi: 'Investasi', pendanaan: 'Pendanaan' };
const NORMAL_DEBIT = ['aset', 'beban'];

// perubahan saldo menurut jurnal, dalam arah normal akunnya
export function mutasi(soal, akun) {
  let v = 0n;
  for (const j of soal.jurnal) for (const [a, debit, kredit] of j.baris) if (a === akun) v += BigInt(debit) - BigInt(kredit);
  return NORMAL_DEBIT.includes(AKUN[akun][1]) ? v : -v;
}
export const saldoAwal = (soal, akun) => BigInt((soal.awal.find(([a]) => a === akun) || [0, 0])[1]);
export const kasJurnal = (j) => j.baris.reduce((s, [a, d, k]) => (a === 'kas' ? s + BigInt(d) - BigInt(k) : s), 0n);
export const kasAktivitas = (soal, jenis) => soal.jurnal.reduce((s, j) => (j.aktivitas === jenis ? s + kasJurnal(j) : s), 0n);
export const laba = (soal) => Object.entries(AKUN).reduce((s, [a, [, jenis]]) => (jenis === 'pendapatan' ? s + mutasi(soal, a) : jenis === 'beban' ? s - mutasi(soal, a) : s), 0n);

// Arus kas operasi cara tidak langsung: mulai dari laba, lalu sesuaikan.
export const operasiTidakLangsung = (soal) => laba(soal) + mutasi(soal, 'akumulasi')
  - mutasi(soal, 'piutang') - mutasi(soal, 'persediaan') - mutasi(soal, 'sewaDimuka')
  + mutasi(soal, 'utangUsaha') + mutasi(soal, 'uangMuka');

export function hitungKunci(soal, ambil) {
  const [jenis, x] = ambil;
  if (jenis === 'mutasi') return mutasi(soal, x);
  if (jenis === 'akhir') return saldoAwal(soal, x) + mutasi(soal, x);
  if (jenis === 'kas') return soal.jurnal.reduce((s, j) => s + kasJurnal(j), 0n);
  if (jenis === 'aktivitas') return kasAktivitas(soal, x);
  if (jenis === 'laba') return laba(soal);
  if (jenis === 'arah') { const v = hitungKunci(soal, x); return v > 0n ? 'naik' : v < 0n ? 'turun' : 'tetap'; }
  if (jenis === 'jenisKas') return soal.jurnal[x].aktivitas || 'tidak ada kas';
  throw new Error('Kunci tidak dikenal: ' + jenis);
}

// jawaban pengguna: { idPertanyaan: 'teks' }
export function nilaiSoal(soal, jawaban) {
  const butir = soal.tanya.map((t) => {
    const isi = String(jawaban[t.id] ?? '').trim();
    let benar = false;
    if (t.pilihan) benar = isi === t.kunci;
    else { const v = D.parseKetik(isi); benar = Boolean(v) && D.eq(v, D.dec(t.kunci)); }
    return { id: t.id, isi, benar };
  });
  return { butir, benar: butir.filter((b) => b.benar).length, total: butir.length };
}

export const teksKunci = (t) => (t.pilihan ? t.kunci : D.formatUang(D.dec(t.kunci), 'IDR'));

export function skor(daftar, jawaban) {
  let benar = 0;
  let total = 0;
  let selesai = 0;
  for (const s of daftar) {
    total += s.tanya.length;
    const j = jawaban[s.id];
    if (!j?.periksa) continue;
    selesai += 1;
    benar += nilaiSoal(s, j.isi).benar;
  }
  return { benar, total, selesai, soal: daftar.length };
}
