// Dua belas latihan, dari mudah ke sulit. Semua usaha dan angka karangan.
// Sengaja tidak ada soal bunga atau dividen: standar akuntansi Indonesia untuk penggolongannya
// berubah untuk periode mulai 1 Januari 2027 (PSAK 118 beserta perubahan PSAK 207).

const MODAL = [['kas', 1000000], ['modal', 1000000]];
const NAIK = ['naik', 'turun', 'tetap'];
const JENIS = ['operasi', 'investasi', 'pendanaan', 'tidak ada kas'];
const t = (id, tanya, ambil, kunci) => ({ id, tanya, ambil, kunci });
const pilih = (id, tanya, ambil, kunci, pilihan = NAIK) => ({ id, tanya, ambil, kunci, pilihan });
const j = (ket, aktivitas, ...baris) => ({ ket, aktivitas, baris });

export const PETUNJUK_ANGKA = 'Ketik angka dalam Rupiah, titik boleh untuk ribuan. Kalau turun atau keluar, awali dengan tanda minus.';

export const SOAL = [
  {
    id: 'tunai', judul: 'Penjualan tunai', tingkat: 'Mudah',
    cerita: 'Kedai Kue Embun Pagi menjual kue Rp250.000. Pembeli langsung membayar tunai.',
    awal: MODAL,
    jurnal: [j('Jual tunai', 'operasi', ['kas', 250000, 0], ['pendapatan', 0, 250000])],
    tanya: [
      t('a', 'Berapa perubahan kas?', ['kas'], 250000),
      t('b', 'Berapa tambahan laba?', ['laba'], 250000),
      pilih('c', 'Arus kas ini masuk kelompok mana?', ['jenisKas', 0], 'operasi', JENIS),
    ],
    penjelasan: 'Uang diterima saat barang dijual, jadi kas dan laba naik sama besar. Arus kas operasi artinya uang dari kegiatan usaha sehari-hari.',
  },
  {
    id: 'kredit', judul: 'Penjualan kredit yang belum dibayar', tingkat: 'Mudah',
    cerita: 'Toko Alat Tulis Pena Biru menjual barang Rp100.000 secara kredit. Sampai akhir bulan pembeli belum membayar.',
    awal: MODAL,
    jurnal: [j('Jual kredit', null, ['piutang', 100000, 0], ['pendapatan', 0, 100000])],
    tanya: [
      t('a', 'Berapa perubahan piutang usaha?', ['mutasi', 'piutang'], 100000),
      t('b', 'Berapa perubahan kas dari transaksi ini?', ['kas'], 0),
      pilih('c', 'Laba naik, turun, atau tetap?', ['arah', ['laba']], 'naik'),
    ],
    penjelasan: 'Piutang adalah uang yang masih ditagih ke pelanggan. Pendapatan sudah diakui, tapi kas belum bergerak sama sekali.',
  },
  {
    id: 'tagih', judul: 'Menagih piutang', tingkat: 'Mudah',
    cerita: 'Bulan berikutnya, pelanggan Toko Pena Biru melunasi utangnya Rp100.000.',
    awal: [['kas', 1000000], ['piutang', 100000], ['modal', 1100000]],
    jurnal: [j('Terima pelunasan', 'operasi', ['kas', 100000, 0], ['piutang', 0, 100000])],
    tanya: [
      t('a', 'Berapa perubahan kas?', ['kas'], 100000),
      t('b', 'Berapa perubahan piutang usaha?', ['mutasi', 'piutang'], -100000),
      t('c', 'Berapa tambahan laba bulan ini?', ['laba'], 0),
    ],
    penjelasan: 'Laba sudah diakui waktu barang dijual. Sekarang piutang hanya berubah bentuk jadi kas.',
  },
  {
    id: 'stok', judul: 'Beli persediaan secara kredit', tingkat: 'Mudah',
    cerita: 'Warung Sumber Rezeki Baru mengambil beras Rp300.000 dari pemasok. Bayarnya bulan depan.',
    awal: MODAL,
    jurnal: [j('Beli stok kredit', null, ['persediaan', 300000, 0], ['utangUsaha', 0, 300000])],
    tanya: [
      t('a', 'Berapa perubahan persediaan?', ['mutasi', 'persediaan'], 300000),
      t('b', 'Berapa perubahan utang usaha?', ['mutasi', 'utangUsaha'], 300000),
      t('c', 'Berapa perubahan kas?', ['kas'], 0),
    ],
    penjelasan: 'Persediaan adalah barang yang belum terjual. Utang usaha adalah tagihan pemasok. Belum ada uang keluar.',
  },
  {
    id: 'pemasok', judul: 'Membayar pemasok', tingkat: 'Mudah',
    cerita: 'Warung Sumber Rezeki Baru membayar Rp200.000 dari utangnya yang Rp300.000.',
    awal: [['kas', 1000000], ['persediaan', 300000], ['utangUsaha', 300000], ['modal', 1000000]],
    jurnal: [j('Bayar pemasok', 'operasi', ['utangUsaha', 200000, 0], ['kas', 0, 200000])],
    tanya: [
      t('a', 'Berapa perubahan kas?', ['kas'], -200000),
      t('b', 'Berapa sisa utang usaha?', ['akhir', 'utangUsaha'], 100000),
      pilih('c', 'Laba naik, turun, atau tetap?', ['arah', ['laba']], 'tetap'),
    ],
    penjelasan: 'Membayar utang mengurangi kas dan utang sekaligus. Ini bukan beban baru, jadi laba tidak berubah.',
  },
  {
    id: 'sewa', judul: 'Sewa dibayar di muka', tingkat: 'Sedang',
    cerita: 'Salon Melati Jingga membayar sewa 12 bulan Rp1.200.000 di awal. Satu bulan sudah terpakai.',
    awal: [['kas', 2000000], ['modal', 2000000]],
    jurnal: [
      j('Bayar sewa setahun', 'operasi', ['sewaDimuka', 1200000, 0], ['kas', 0, 1200000]),
      j('Sewa satu bulan terpakai', null, ['bebanSewa', 100000, 0], ['sewaDimuka', 0, 100000]),
    ],
    tanya: [
      t('a', 'Berapa perubahan kas bulan ini?', ['kas'], -1200000),
      t('b', 'Berapa saldo sewa dibayar di muka di akhir bulan?', ['akhir', 'sewaDimuka'], 1100000),
      t('c', 'Berapa laba bulan ini (hanya dari kejadian ini)?', ['laba'], -100000),
    ],
    penjelasan: 'Kas keluar sekaligus, tapi beban dicatat sebulan demi sebulan. Sisanya masih jadi hak pakai, disebut sewa dibayar di muka.',
  },
  {
    id: 'muka', judul: 'Uang muka dari pelanggan', tingkat: 'Sedang',
    cerita: 'Katering Dapur Senja menerima uang muka Rp500.000. Baru pesanan senilai Rp200.000 yang sudah diantar.',
    awal: MODAL,
    jurnal: [
      j('Terima uang muka', 'operasi', ['kas', 500000, 0], ['uangMuka', 0, 500000]),
      j('Antar sebagian pesanan', null, ['uangMuka', 200000, 0], ['pendapatan', 0, 200000]),
    ],
    tanya: [
      t('a', 'Berapa perubahan kas?', ['kas'], 500000),
      t('b', 'Berapa sisa uang muka yang masih jadi kewajiban?', ['akhir', 'uangMuka'], 300000),
      t('c', 'Berapa tambahan laba (abaikan biaya masak)?', ['laba'], 200000),
    ],
    penjelasan: 'Uang muka belum boleh jadi pendapatan sebelum barang diserahkan. Selama itu ia kewajiban ke pelanggan.',
  },
  {
    id: 'susut', judul: 'Penyusutan', tingkat: 'Sedang',
    cerita: 'Bengkel Roda Cerah mencatat penyusutan peralatan Rp50.000 bulan ini.',
    awal: [['kas', 500000], ['peralatan', 1200000], ['modal', 1700000]],
    jurnal: [j('Catat penyusutan', null, ['bebanPenyusutan', 50000, 0], ['akumulasi', 0, 50000])],
    tanya: [
      t('a', 'Berapa laba bulan ini (hanya dari kejadian ini)?', ['laba'], -50000),
      t('b', 'Berapa perubahan kas?', ['kas'], 0),
      pilih('c', 'Arus kas ini masuk kelompok mana?', ['jenisKas', 0], 'tidak ada kas', JENIS),
    ],
    penjelasan: 'Penyusutan adalah harga alat yang dibagi ke masa pakainya. Ia beban non-kas: laba turun, tapi tidak ada uang keluar.',
  },
  {
    id: 'alat', judul: 'Membeli peralatan', tingkat: 'Sedang',
    cerita: 'Bengkel Roda Cerah membeli kompresor Rp800.000 secara tunai.',
    awal: MODAL,
    jurnal: [j('Beli kompresor', 'investasi', ['peralatan', 800000, 0], ['kas', 0, 800000])],
    tanya: [
      t('a', 'Berapa perubahan kas?', ['kas'], -800000),
      pilih('b', 'Arus kas ini masuk kelompok mana?', ['jenisKas', 0], 'investasi', JENIS),
      t('c', 'Berapa pengaruhnya ke laba saat dibeli?', ['laba'], 0),
    ],
    penjelasan: 'Membeli alat yang dipakai bertahun-tahun masuk arus kas investasi. Bebannya muncul pelan-pelan lewat penyusutan.',
  },
  {
    id: 'bank', judul: 'Pinjaman bank dan cicilan pokok', tingkat: 'Sedang',
    cerita: 'Percetakan Lembar Putih menerima pinjaman bank Rp5.000.000, lalu mengembalikan pokok Rp1.000.000. Bunga sengaja tidak dibahas di latihan ini.',
    awal: MODAL,
    jurnal: [
      j('Terima pinjaman', 'pendanaan', ['kas', 5000000, 0], ['utangBank', 0, 5000000]),
      j('Kembalikan pokok', 'pendanaan', ['utangBank', 1000000, 0], ['kas', 0, 1000000]),
    ],
    tanya: [
      t('a', 'Berapa arus kas pendanaan bersih?', ['aktivitas', 'pendanaan'], 4000000),
      t('b', 'Berapa saldo utang bank sekarang?', ['akhir', 'utangBank'], 4000000),
      t('c', 'Berapa pengaruh dua kejadian ini ke laba?', ['laba'], 0),
    ],
    penjelasan: 'Arus kas pendanaan adalah uang dari atau untuk pemberi modal dan pinjaman. Pinjaman bukan pendapatan, pengembalian pokok bukan beban.',
  },
  {
    id: 'untung', judul: 'Untung tapi kas operasi negatif', tingkat: 'Sulit',
    cerita: 'Grosir Lumbung Timur membeli stok Rp800.000 tunai. Barang berharga pokok Rp500.000 dijual Rp900.000 secara kredit dan belum dibayar. Gaji Rp100.000 dibayar tunai.',
    awal: MODAL,
    jurnal: [
      j('Beli stok tunai', 'operasi', ['persediaan', 800000, 0], ['kas', 0, 800000]),
      j('Jual kredit', null, ['piutang', 900000, 0], ['pendapatan', 0, 900000]),
      j('Keluarkan barang yang terjual', null, ['hpp', 500000, 0], ['persediaan', 0, 500000]),
      j('Bayar gaji', 'operasi', ['bebanGaji', 100000, 0], ['kas', 0, 100000]),
    ],
    tanya: [
      t('a', 'Berapa laba?', ['laba'], 300000),
      t('b', 'Berapa arus kas operasi?', ['aktivitas', 'operasi'], -900000),
      t('c', 'Berapa saldo kas di akhir?', ['akhir', 'kas'], 100000),
    ],
    penjelasan: 'Usaha untung Rp300.000, tapi uangnya tertahan di piutang dan sisa stok. Karena itu laba perlu dibaca bersama arus kas.',
  },
  {
    id: 'rekonsiliasi', judul: 'Dari laba ke kas (cara tidak langsung)', tingkat: 'Sulit',
    cerita: 'Studio Kayu Rimba, satu bulan. Kas awal Rp2.000.000. Penjualan kredit Rp1.500.000, sudah tertagih Rp900.000. Beli stok kredit Rp700.000, terpakai jadi beban pokok Rp600.000, pemasok dibayar Rp400.000. Gaji tunai Rp300.000. Penyusutan Rp100.000. Beli mesin tunai Rp500.000. Pinjam dari bank Rp1.000.000.',
    awal: [['kas', 2000000], ['peralatan', 1000000], ['modal', 3000000]],
    jurnal: [
      j('Jual kredit', null, ['piutang', 1500000, 0], ['pendapatan', 0, 1500000]),
      j('Terima tagihan', 'operasi', ['kas', 900000, 0], ['piutang', 0, 900000]),
      j('Beli stok kredit', null, ['persediaan', 700000, 0], ['utangUsaha', 0, 700000]),
      j('Barang terjual', null, ['hpp', 600000, 0], ['persediaan', 0, 600000]),
      j('Bayar pemasok', 'operasi', ['utangUsaha', 400000, 0], ['kas', 0, 400000]),
      j('Bayar gaji', 'operasi', ['bebanGaji', 300000, 0], ['kas', 0, 300000]),
      j('Penyusutan', null, ['bebanPenyusutan', 100000, 0], ['akumulasi', 0, 100000]),
      j('Beli mesin', 'investasi', ['peralatan', 500000, 0], ['kas', 0, 500000]),
      j('Pinjaman bank', 'pendanaan', ['kas', 1000000, 0], ['utangBank', 0, 1000000]),
    ],
    tanya: [
      t('a', 'Berapa laba?', ['laba'], 500000),
      t('b', 'Berapa kenaikan piutang usaha?', ['mutasi', 'piutang'], 600000),
      t('c', 'Berapa arus kas operasi? (laba + penyusutan - kenaikan piutang - kenaikan persediaan + kenaikan utang usaha)', ['aktivitas', 'operasi'], 200000),
      t('d', 'Berapa arus kas investasi?', ['aktivitas', 'investasi'], -500000),
      t('e', 'Berapa arus kas pendanaan?', ['aktivitas', 'pendanaan'], 1000000),
      t('f', 'Berapa kas akhir? (kas awal + operasi + investasi + pendanaan)', ['akhir', 'kas'], 2700000),
    ],
    penjelasan: 'Cara tidak langsung: 500.000 + 100.000 - 600.000 - 100.000 + 300.000 = 200.000. Lalu kas akhir 2.000.000 + 200.000 - 500.000 + 1.000.000 = 2.700.000.',
  },
];
