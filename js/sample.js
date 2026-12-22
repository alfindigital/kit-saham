// Semua isi contoh karangan: nama usaha, kode, angka, dan dokumennya tidak nyata.
import { ambilAngka, sumberKosong, pilihKosong, bandingKosong } from './naskah.js';
import { emptyTool } from './backup.js';
import { toCsv } from './csv.js';
import { dayNumber, fromDayNumber, isWeekend } from './tanggal.js';

export const NASKAH_CONTOH = `Ringkasan 9M25 PT Cahaya Rimba Contoh (kode karangan CTH1):
1. Pendapatan naik 25% jadi Rp1,25 triliun.
2. Laba bersih Rp210 miliar, naik dari rugi Rp15 M di periode sama tahun lalu.
3. Kas akhir periode Rp2 juta.
4. Margin laba kotor 31,5%, turun 2 poin persen.
Dividen Rp45 per lembar dibagikan 12/11/2025.`;

export function sampleNaskah() {
  const data = emptyTool.naskah();
  data.draf = NASKAH_CONTOH;
  data.teks = NASKAH_CONTOH;
  const angka = ambilAngka(NASKAH_CONTOH);
  const doc = 'Laporan keuangan 9M25 (karangan)';
  const isi = (raw, sumber, pilih = {}) => {
    const f = angka.find((x) => x.raw === raw);
    if (!f) return null;
    const c = { id: `c${(data.nomor += 1)}`, start: f.start, raw: f.raw, before: f.before, after: f.after, pilih: { ...pilihKosong(), ...pilih }, sumber: { ...sumberKosong(), dokumen: doc, ...sumber } };
    data.catatan.push(c);
    return c;
  };
  const klaim = isi('25%', { angka: '', dokumen: '' });
  isi('Rp1,25 triliun', { angka: '1.247.300', skala: 'jutaan', mataUang: 'IDR', halaman: '5' }, { periode: '9M25' });
  isi('Rp210 miliar', { angka: '201.450', skala: 'jutaan', mataUang: 'IDR', halaman: '5' });
  isi('Rp2 juta', { angka: '2.004', skala: 'jutaan', mataUang: 'IDR', halaman: '4' });
  isi('31,5%', { angka: '31,5', halaman: '7' });
  data.banding.push({ id: `b${(data.nomor += 1)}`, klaim: klaim ? klaim.id : '', lama: { ...bandingKosong(), angka: '1.020.000', skala: 'jutaan' }, baru: { ...bandingKosong(), angka: '1.247.300', skala: 'jutaan' }, jenisNilai: 'angka' });
  return data;
}

// Data harga karangan dengan beberapa cacat yang sengaja ditanam.
export function sampleHargaCsv() {
  const tanggal = [];
  for (let n = dayNumber('2026-03-02'); tanggal.length < 30; n += 1) {
    const d = fromDayNumber(n);
    if (!isWeekend(d) && d !== '2026-03-19') tanggal.push(d);
  }
  const rows = [['Tanggal', 'Kode', 'Open', 'High', 'Low', 'Close', 'Volume']];
  const baris = (d, kode, c, v) => [d, kode, String(c - 5), String(c + 10), String(c - 10), String(c), String(v)];
  tanggal.forEach((d, i) => {
    const naik = (i % 5) * 5;
    let a = baris(d, 'CTH1', 500 + naik, 120000 + i * 100);
    if (i === 6) a = [d, 'CTH1', '500', '495', '505', '500', '9000'];
    if (i === 12) a = [d, 'CTH1', '0', '0', '0', '505', '0'];
    rows.push(a);
    if (i === 9) rows.push(a.slice());
    if (i !== 8 && i !== 9 && i < 20) rows.push(baris(d, 'CTH2', 1200 + naik, 45000 + i * 100));
    if (i >= 20) rows.push(baris(d, 'CTH5', 1200 + (19 % 5) * 5, 47000 + i * 100));
    rows.push(baris(d, 'CTH3', i < 15 ? 2500 + naik : 500 + naik, 8000 + i * 100));
    rows.push(baris(d, 'CTH4', i === 17 ? 30000 : 300 + naik, i % 7 === 3 ? 0 : 61000 + i * 100));
    if (i === 22) rows.push(baris(d, 'CTH4', 320, 61000));
  });
  rows.push(baris('2026-03-07', 'CTH3', 2500, 100));
  rows.push(['2026-04-20', 'CTH1', '500', '510', '490', 'n/a', '100']);
  return toCsv(rows);
}
export const sampleHarga = () => ({ ambang: '40', kodeTunggal: '', peta: [] });

export function sampleDividen() {
  const h = (id, kode, tanggal, rekening, jumlah, satuan, dps, pajak) => ({ id, kode, tanggal, rekening, jumlah, satuan, dps, pajakMode: 'persen', pajak });
  const m = (id, tanggal, rekening, ket, jumlah) => ({ id, tanggal, rekening, ket, jumlah });
  return {
    hak: [
      h('h1', 'CTH1', '2026-03-10', 'Sekuritas A', '10', 'lot', '150', ''),
      h('h2', 'CTH2', '2026-03-12', 'Sekuritas A', '500', 'lembar', '42,5', '10'),
      h('h3', 'CTH3', '2026-03-20', 'Sekuritas B', '2.000', 'lembar', '25', ''),
      h('h4', 'CTH3', '2026-03-20', 'Sekuritas B', '2.000', 'lembar', '40', ''),
      h('h5', 'CTH4', '2026-12-30', 'Sekuritas A', '3', 'lot', '100', ''),
    ],
    masuk: [
      m('m1', '2026-03-10', 'Sekuritas A', 'DIVIDEN CTH1', '60.000'),
      m('m2', '2026-03-11', 'Sekuritas A', 'DIVIDEN CTH1', '80.000'),
      m('m3', '2026-03-12', 'Sekuritas A', 'DIVIDEN CTH2', '19.125'),
      m('m4', '2026-03-20', 'Sekuritas B', 'DIVIDEN CTH3', '80.000'),
      m('m5', '2026-03-21', 'Sekuritas B', 'transfer masuk', '12.000'),
    ],
    alokasi: {}, perTanggal: '2026-04-01', nomor: 10,
  };
}

export function sampleLaporan() {
  const b = (id, kategori, nama, nilai, porsi, halaman, extra = {}) => ({
    id, kategori, nama, nilai, skala: nilai ? 'jutaan' : '', mataUang: nilai ? 'IDR' : '', porsi, halaman, kutipan: '', lalu: '', ...extra,
  });
  return {
    perusahaan: 'PT Cahaya Rimba Contoh (karangan)',
    lama: {
      label: 'Laporan tahunan 2024 (karangan)',
      items: [
        b('l1', 'segmen', 'Perabot rumah', '420.000', '60', '34'),
        b('l2', 'segmen', 'Bahan bangunan', '210.000', '30', '34'),
        b('l3', 'segmen', 'Jasa pasang', '70.000', '10', '35'),
        b('l4', 'pelanggan', 'Toko Sinar Karang', '90.000', '13', '61'),
        b('l5', 'risiko', 'Harga kayu baku', '', '', '48', { kutipan: 'Harga kayu dapat naik tiba-tiba.' }),
        b('l6', 'risiko', 'Kurs mata uang asing', '', '', '49'),
      ],
    },
    baru: {
      label: 'Laporan tahunan 2025 (karangan)',
      items: [
        b('n1', 'segmen', 'Perabot rumah', '505.000', '63', '36', { lalu: '400.000' }),
        b('n2', 'segmen', 'Bahan bangunan ritel', '150.000', '19', '36'),
        b('n3', 'segmen', 'Bahan bangunan proyek', '105.000', '13', '36'),
        b('n4', 'segmen', 'Jasa pasang', '40.000', '5', '37', { lalu: '70.000' }),
        b('n5', 'pelanggan', 'Grup Sinar Karang', '96.000', '12', '64', { lalu: '90.000' }),
        b('n6', 'risiko', 'Harga kayu baku', '', '', '52'),
        b('n7', 'risiko', 'Gangguan sistem pesanan', '', '', '53'),
      ],
    },
    pasangan: [], dasar: {}, nomor: 20,
  };
}

export const sampleLatihan = () => ({ jawaban: { kredit: { isi: { a: '100.000', b: '100.000', c: 'naik' }, periksa: true } } });
